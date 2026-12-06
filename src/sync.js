// طبقة المزامنة: IndexedDB هو المصدر، outbox بيتفضّى للسحابة لما النت يرجع.
// كل تغيير بيتسجل بصف مستقل (table, id) مع updatedAt — آخر كتابة بتغلب على السيرفر.
import { allRecs, putRecs, allOut, putOut, dropOut, outCount, metaGet, metaPut, clearRecs, commitTx } from './db.js'
import { getWorkspace } from './api.js'
import { defaultData, K } from './data.js'

const BASE = (import.meta.env.VITE_API_URL || 'https://supply-api.bodda7449.workers.dev').replace(/\/+$/, '')
const APP_KEY = 'f7b28fd0030ace36cb4a2b3d92c3c0b2'
const WS = 'main'
const LISTS = { custs: 'customers', items: 'items', prices: 'prices', lines: 'lines', pays: 'pays', adjs: 'adjs', exps: 'exps' }
const BACK = Object.fromEntries(Object.entries(LISTS).map(([a, b]) => [b, a]))

// مهلة للطلبات: شبكة مقطوعة أو بطيئة جدًا ما تسيبش المؤشر عالق على «جارٍ المزامنة»
const tf = (ms) => {
  try {
    return { signal: AbortSignal.timeout(ms) }
  } catch (e) {
    return {}
  }
}

const key = (t, id) => t + ':' + id
const now = () => new Date().toISOString()

let deviceId = null
async function dev() {
  if (deviceId) return deviceId
  const m = await metaGet('deviceId')
  if (m && m.v) return (deviceId = m.v)
  const id = (crypto.randomUUID ? crypto.randomUUID() : 'd' + Date.now() + Math.random().toString(16).slice(2))
  await metaPut('deviceId', id)
  return (deviceId = id)
}

/* ---------- تحويل الصفوف لشكل الشاشات ---------- */
export function docFromRecs(recs) {
  const D = defaultData()
  for (const r of recs) {
    if (r.deleted) continue
    if (r.table == 'settings') {
      const d = r.data || {}
      D.f = { name: d.factory_name ?? D.f.name, days: d.factory_days ?? D.f.days, open: d.factory_open ?? 0 }
      D.cash = d.opening_cash ?? 0
      continue
    }
    const t = BACK[r.table]
    if (t && Array.isArray(D[t])) D[t].push({ ...r.data })
  }
  return D
}

/* ---------- فرق بين نسختين من المستند ---------- */
function settingsOf(D) {
  return { factory_name: D.f?.name ?? 'المصنع', factory_days: D.f?.days ?? 20, factory_open: D.f?.open ?? 0, opening_cash: D.cash ?? 0 }
}

export function diffDoc(prev, next) {
  const out = []
  const t = now()
  const ps = settingsOf(prev || defaultData())
  const ns = settingsOf(next)
  if (JSON.stringify(ps) !== JSON.stringify(ns)) out.push({ table: 'settings', id: 'main', op: 'put', data: ns, updatedAt: t })
  for (const [local, table] of Object.entries(LISTS)) {
    const before = new Map((prev?.[local] || []).map((r) => [String(r.id), r]))
    const after = new Map((next?.[local] || []).map((r) => [String(r.id), r]))
    for (const [id, row] of after) {
      const old = before.get(id)
      if (!old || JSON.stringify(old) !== JSON.stringify(row)) out.push({ table, id, op: 'put', data: row, updatedAt: t })
    }
    for (const id of before.keys()) if (!after.has(id)) out.push({ table, id, op: 'del', data: null, updatedAt: t })
  }
  return out
}

/* ---------- تحميل أولي ---------- */
export async function loadLocal() {
  const recs = await allRecs()
  if (recs.length) return docFromRecs(recs)
  let legacy = null
  try {
    legacy = JSON.parse(localStorage.getItem(K) || 'null')
  } catch (e) {}
  if (legacy && (legacy.lines || legacy.custs)) {
    await commitLocal(defaultData(), legacy)
    return legacy
  }
  return null
}

/* ---------- حفظ محلي + تسجيل في الـoutbox ---------- */
export async function commitLocal(prev, next) {
  const changes = diffDoc(prev, next)
  if (!changes.length) return 0
  const rows = []
  const outs = []
  for (const c of changes) {
    if (c.op == 'put') rows.push({ k: key(c.table, c.id), table: c.table, id: c.id, data: c.data, updatedAt: c.updatedAt, deleted: 0 })
    else rows.push({ k: key(c.table, c.id), table: c.table, id: c.id, data: null, updatedAt: c.updatedAt, deleted: 1 })
    outs.push({ table: c.table, id: c.id, op: c.op, data: c.data, updatedAt: c.updatedAt, tries: 0, nextAt: 0 })
  }
  // نفس المعاملة: السجل والـoutbox مع بعض، قبل أي اتصال بالشبكة
  await commitTx(rows, outs)
  await refreshPending()
  return outs.length
}

/* ---------- حالة المزامنة ---------- */
export const state = { downloading: 0, pending: 0, online: typeof navigator == 'undefined' ? true : navigator.onLine !== false, busy: false, lastAt: '', error: '' }
const subs = new Set()
export function subscribe(fn) {
  subs.add(fn)
  fn({ ...state })
  return () => subs.delete(fn)
}
function emit(patch) {
  Object.assign(state, patch)
  subs.forEach((f) => f({ ...state }))
}
export async function refreshPending() {
  const n = await outCount()
  emit({ pending: n })
  return n
}

/* ---------- دفعات مع إعادة محاولة وbackoff ---------- */
export async function flushOutbox(force) {
  if (state.busy && !force) return
  const pending = await allOut()
  if (!pending.length) return refreshPending()
  emit({ busy: true })
  // لو الاتصال رجع أو المستخدم لمس المؤشر: منستناش الـbackoff
  const due = pending.filter((p) => force || !p.nextAt || p.nextAt <= Date.now()).slice(0, 200)
  if (!due.length) {
    emit({ busy: false })
    return refreshPending()
  }
  const cursor = (await metaGet('cursor'))?.v || 0
  let res
  try {
    const r = await fetch(BASE + '/api/sync/' + WS, {
      method: 'POST',
      headers: { 'x-app-key': APP_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        deviceId: await dev(),
        since: cursor,
        changes: due.map((c) => ({ table: c.table, id: c.id, op: c.op, updatedAt: c.updatedAt, data: c.data })),
      }),
      ...tf(10000),
    })
    if (!r.ok) throw new Error('http ' + r.status)
    res = await r.json()
  } catch (e) {
    // فشل شبكة: نفس الصفوف تفضل، وكل واحد ياخد backoff تصاعدي محفوظ على الجهاز
    for (const c of due) {
      const tries = (c.tries || 0) + 1
      const wait = Math.min(60000, 1000 * Math.pow(2, tries)) * (0.75 + Math.random() * 0.5)
      await putOut({ ...c, tries, nextAt: Date.now() + wait })
    }
    emit({ busy: false, online: false, error: 'شبكة' })
    return refreshPending()
  }
  // بنمسح بس الصفوف اللي السيرفر أكّدها (مقبولة أو مرفوضة)؛ الباقي يفضل للـretry
  const acked = new Set([...(res.applied || []), ...(res.rejected || [])].map((x) => x.table + ':' + x.id))
  for (const c of due) {
    if (acked.has(c.table + ':' + c.id)) await dropOut(c.seq)
    else {
      const tries = (c.tries || 0) + 1
      await putOut({ ...c, tries, nextAt: Date.now() + Math.min(60000, 1000 * Math.pow(2, tries)) })
    }
  }
  // التعارضات: بنحتفظ بأحدث 50 ونعدّ الباقي، عشان الذاكرة على جهاز صغير
  if ((res.rejected || []).length) {
    const prev = (await metaGet('conflicts'))?.v || []
    const all = [...prev, ...(res.rejected || []).map((x) => ({ ...x, at: now() }))]
    const dropped = Math.max(0, all.length - 50)
    const total = ((await metaGet('conflictsDropped'))?.v || 0) + dropped
    await metaPut('conflicts', all.slice(-50))
    await metaPut('conflictsDropped', total)
  }
  if (typeof res.seq == 'number') await metaPut('cursor', res.seq)
  await applyServer(res.changes || [])
  emit({ busy: false, online: true, error: '', lastAt: new Date().toTimeString().slice(0, 5) })
  return refreshPending()
}

/* ---------- سحب تغييرات السيرفر ---------- */
let remoteCb = null
export function onRemote(fn) {
  remoteCb = fn
}

async function applyServer(changes) {
  if (!changes || !changes.length) return
  const pending = await allOut()
  const locked = new Set(pending.map((p) => p.table + ':' + p.id))
  const rows = []
  for (const c of changes) {
    if (locked.has(c.table + ':' + c.id)) continue
    rows.push({ k: key(c.table, c.id), table: c.table, id: c.id, data: c.data, updatedAt: c.updatedAt, deleted: c.op == 'del' ? 1 : 0 })
  }
  if (rows.length) {
    await putRecs(rows)
    // الشاشة لازم تعيد القراءة من IndexedDB بعد أي تغيير جاي من السحابة،
    // وإلا بتفضل شايفة النسخة القديمة لحد ما المستخدم يعمل reload.
    if (remoteCb) {
      try {
        await remoteCb()
      } catch (e) {}
    }
  }
}

export async function pullAll(progress) {
  // سحب مُصفَّح: كل نداء بيجيب لحد 500 صف لكل جدول، وبنلف لحد ما مفيش جديد.
  // مهم لجهاز على نت بطيء: الطلبات صغيرة والواجهة مش بتستنى.
  let total = 0
  let cursor = (await metaGet('cursor'))?.v || 0
  for (let page = 0; page < 200; page++) {
    const r = await fetch(BASE + '/api/sync/' + WS + '?since=' + cursor, { headers: { 'x-app-key': APP_KEY }, cache: 'no-store', ...tf(10000) })
    if (!r.ok) throw new Error('http ' + r.status)
    const j = await r.json()
    const changes = j.changes || []
    if (changes.length) {
      await applyServer(changes)
      total += changes.length
      if (progress) progress(total)
    }
    const next = typeof j.seq === 'number' ? j.seq : cursor
    if (!changes.length || next <= cursor) break
    cursor = next
    await metaPut('cursor', cursor)
  }
  await metaPut('cursor', cursor)
  return total
}

/* ---------- مزامنة كاملة: ادفع الأول وبعدين اسحب ---------- */
// لو المزامنة شغالة ووصل طلب جديد (المستخدم ضاف/حذف)، بنسجّله ونعمل جولة تانية
// فورًا بعد ما الحالية تخلص — بدل ما التغيير يستنى الـ30 ثانية.
let again = false

export async function syncNow() {
  if (state.busy) {
    again = true
    return
  }
  do {
    again = false
    emit({ busy: true })
    try {
      await flushOutbox(true)
      await pullAll()
      emit({ busy: false, online: true, error: '', lastAt: new Date().toTimeString().slice(0, 5) })
    } catch (e) {
      emit({ busy: false, online: false, error: 'شبكة' })
    }
    await refreshPending()
  } while (again)
}

/* ---------- سحب دوري صامت (من غير دفع) ---------- */
// بيشتغل طول ما التطبيق مفتوح: أي عملية من جهاز تاني تظهر لوحدها،
// من غير ما المستخدم يقفل ويفتح. مش بيلمس الـoutbox خالص، والـapplyServer
// بيتخطى أي صف لسه معلّق محليًا — فمفيش خطر على أي حاجة اتكتبت ولسه ماوصلتش.
let pulling = false
export async function pullTick() {
  if (pulling || state.busy) return 0
  pulling = true
  try {
    const n = await pullAll()
    emit({ online: true, error: '', lastAt: new Date().toTimeString().slice(0, 5) })
    return n
  } catch (e) {
    emit({ error: 'شبكة' })
    return 0
  } finally {
    pulling = false
  }
}

/* ---------- أول تشغيل على جهاز جديد: تنزيل مُصفَّح مع تقدم ---------- */
export async function bootstrap() {
  const recs = await allRecs()
  if (recs.length) return docFromRecs(recs)
  try {
    emit({ downloading: 0 })
    await pullAll((n) => emit({ downloading: n }))
    emit({ downloading: 0 })
    const got = await allRecs()
    if (got.length) return docFromRecs(got)
  } catch (e) {
    emit({ downloading: 0 })
  }
  // fallback: worker قديم مفيهوش /api/sync
  try {
    const r = await getWorkspace()
    if (r && r.doc) {
      await commitLocal(defaultData(), r.doc)
      const outs = await allOut()
      for (const o of outs) await dropOut(o.seq)
      return r.doc
    }
  } catch (e) {}
  return null
}

export async function hardReset(D) {
  await clearRecs()
  const outs = await allOut()
  for (const o of outs) await dropOut(o.seq)
  await metaPut('cursor', 0)
  await commitLocal(defaultData(), D || defaultData())
  return refreshPending()
}
