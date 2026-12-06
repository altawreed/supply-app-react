// مزامنة لكل صف: آخر كتابة بتغلب (LWW) على updated_at بتاع الجهاز.
// كل تغيير مقبول بياخد srv_seq من عدّاد المساحة، والسحب بيتم على srv_seq > since.

export const TABLES = {
  settings: { pk: 'workspace_id', single: true, cols: ['factory_name', 'factory_days', 'factory_open', 'opening_cash'] },
  customers: { pk: 'id', cols: ['name', 'days', 'opening'] },
  items: { pk: 'id', cols: ['name', 'ppc', 'opening'] },
  prices: { pk: 'id', cols: ['party', 'item', 'date', 'price'] },
  lines: { pk: 'id', cols: ['date', 'doc', 'customer', 'item', 'unit', 'qty'] },
  pays: { pk: 'id', cols: ['date', 'party', 'amount', 'ref'] },
  adjs: { pk: 'id', cols: ['date', 'party', 'type', 'doc', 'amount', 'note'] },
  exps: { pk: 'id', cols: ['date', 'category', 'amount'] },
}

const num = (v) => (typeof v === 'number' ? v : Number(v) || 0)
const str = (v) => (v == null ? '' : String(v))

// صف العميل → أعمدة D1 (أسماء الحقول مختلفة عن أسماء الأعمدة في بعض الجداول)
export function rowToCols(table, d) {
  const r = d || {}
  switch (table) {
    case 'settings':
      return { factory_name: str(r.factory_name) || 'المصنع', factory_days: Math.trunc(num(r.factory_days)), factory_open: num(r.factory_open), opening_cash: num(r.opening_cash) }
    case 'customers':
      return { name: str(r.name), days: Math.trunc(num(r.days)), opening: num(r.open) }
    case 'items':
      return { name: str(r.name), ppc: num(r.ppc), opening: num(r.open) }
    case 'prices':
      return { party: str(r.party), item: str(r.item), date: str(r.date), price: num(r.price) }
    case 'lines':
      return { date: str(r.date), doc: str(r.doc), customer: str(r.cust), item: str(r.item), unit: str(r.unit), qty: num(r.qty) }
    case 'pays':
      return { date: str(r.date), party: str(r.party), amount: num(r.amt), ref: str(r.ref) }
    case 'adjs':
      return { date: str(r.date), party: str(r.party), type: str(r.type), doc: str(r.doc), amount: num(r.amt), note: str(r.note) }
    case 'exps':
      return { date: str(r.date), category: str(r.cat), amount: num(r.amt) }
  }
  return null
}

// أعمدة D1 → صف العميل
export function colsToRow(table, c) {
  switch (table) {
    case 'settings':
      return { factory_name: c.factory_name, factory_days: c.factory_days, factory_open: num(c.factory_open), opening_cash: num(c.opening_cash) }
    case 'customers':
      return { id: c.id, name: c.name, days: c.days, open: num(c.opening) }
    case 'items':
      return { id: c.id, name: c.name, ppc: num(c.ppc), open: num(c.opening) }
    case 'prices':
      return { id: c.id, party: c.party, item: c.item, date: c.date, price: num(c.price) }
    case 'lines':
      return { id: c.id, date: c.date, doc: c.doc, cust: c.customer, item: c.item, unit: c.unit, qty: num(c.qty) }
    case 'pays':
      return { id: c.id, date: c.date, party: c.party, amt: num(c.amount), ref: c.ref || '' }
    case 'adjs':
      return { id: c.id, date: c.date, party: c.party, type: c.type, doc: c.doc || '', amt: num(c.amount), note: c.note || '' }
    case 'exps':
      return { id: c.id, date: c.date, cat: c.category, amt: num(c.amount) }
  }
  return null
}

const rowId = (t, c) => (TABLES[t].single ? 'main' : String(c.id))

// سحب كل الصفوف اللي اتغيّرت بعد since
export async function readSince(env, id, since) {
  const out = []
  const names = Object.keys(TABLES)
  const stmts = names.map((t) =>
    env.DB.prepare(`SELECT * FROM ${t} WHERE workspace_id = ? AND srv_seq > ? ORDER BY srv_seq LIMIT 500`).bind(id, since)
  )
  const res = await env.DB.batch(stmts)
  names.forEach((t, i) => {
    const rows = (res[i] && res[i].results) || []
    for (const c of rows) {
      out.push({
        table: t,
        id: TABLES[t].single ? 'main' : c.id,
        op: c.deleted ? 'del' : 'put',
        updatedAt: c.updated_at || '',
        data: c.deleted ? null : colsToRow(t, c),
        srv: c.srv_seq,
      })
    }
  })
  out.sort((a, b) => (a.srv || 0) - (b.srv || 0))
  // المؤشر لازم يكون أقصى srv_seq اللي اتسلّم فعلًا (مش seq المساحة)، وإلا الصفحة اللي بعدها تقفز صفوف
  const max = out.reduce((m, c) => Math.max(m, c.srv || 0), 0)
  // صفحة فاضية لازم ترجّع نفس المؤشر اللي العميل بعته، مش صفر، وإلا العميل بيرجع لصفر
  // وبيعيد تنزيل كل حاجة في كل مرة (وبيغطي على أحدث نسخة محلية).
  const floor = Number(since) || 0
  return { changes: out.map(({ srv, ...c }) => c), max: Math.max(max, floor) }
}

// استقبال دفعة تغييرات
export async function applyChanges(env, id, body) {
  const now = new Date().toISOString()
  let head = await env.DB.prepare('SELECT id, rev, seq FROM workspaces WHERE id = ?').bind(id).first()
  const stmts = []
  if (!head) {
    stmts.push(env.DB.prepare('INSERT INTO workspaces (id, rev, seq, updated_at) VALUES (?, 0, 0, ?)').bind(id, now))
    head = { id, rev: 0, seq: 0 }
  }
  let seq = Number(head.seq) || 0
  const applied = []
  const rejected = []
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, 200) : []

  for (const c of changes) {
    const t = c && c.table
    const meta = TABLES[t]
    if (!meta) {
      rejected.push({ table: String(t), id: String(c && c.id), reason: 'bad_table' })
      continue
    }
    const rid = rowId(t, c)
    const cur = await env.DB.prepare(`SELECT * FROM ${t} WHERE workspace_id = ? AND ${meta.pk} = ?`).bind(id, rid).first()
    const incoming = String(c.updatedAt || '')
    const stored = cur ? String(cur.updated_at || '') : ''
    // آخر كتابة بتغلب: المساوي أو الأقدم بيترفض ويرجع نسخة السيرفر للعميل
    if (cur && !(incoming > stored)) {
      rejected.push({ table: t, id: rid, reason: 'stale', server: { op: cur.deleted ? 'del' : 'put', updatedAt: stored, data: cur.deleted ? null : colsToRow(t, cur) } })
      continue
    }
    seq += 1
    if (c.op === 'del') {
      if (cur) stmts.push(env.DB.prepare(`UPDATE ${t} SET deleted = 1, updated_at = ?, srv_seq = ? WHERE workspace_id = ? AND ${meta.pk} = ?`).bind(incoming, seq, id, rid))
    } else {
      const cols = rowToCols(t, c.data)
      if (!cols) {
        rejected.push({ table: t, id: rid, reason: 'bad_row' })
        seq -= 1
        continue
      }
      if (cur) {
        const sets = Object.keys(cols).map((k) => `${k} = ?`).join(', ')
        stmts.push(
          env.DB.prepare(`UPDATE ${t} SET ${sets}, deleted = 0, updated_at = ?, srv_seq = ? WHERE workspace_id = ? AND ${meta.pk} = ?`).bind(
            ...Object.values(cols),
            incoming,
            seq,
            id,
            rid
          )
        )
      } else {
        const keys = Object.keys(cols)
        const head = meta.single ? 'workspace_id' : `workspace_id, ${meta.pk}`
        const headVals = meta.single ? [id] : [id, rid]
        stmts.push(
          env.DB.prepare(`INSERT INTO ${t} (${head}, ${keys.join(', ')}, deleted, updated_at, srv_seq) VALUES (?, ${meta.single ? '' : '?, '}${keys.map(() => '?').join(', ')}, 0, ?, ?)`).bind(
            ...headVals,
            ...keys.map((k) => cols[k]),
            incoming,
            seq
          )
        )
      }
    }
    applied.push({ table: t, id: rid })
  }

  stmts.push(env.DB.prepare('UPDATE workspaces SET seq = ?, rev = rev + 1, updated_at = ? WHERE id = ?').bind(seq, now, id))
  await env.DB.batch(stmts)
  return { seq, applied, rejected }
}
