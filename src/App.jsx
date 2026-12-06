import { useEffect, useRef, useState } from 'react'
import { CheckCircle, CloudUpload, CloudOff, Loader2, Download, RefreshCw } from 'lucide-react'
import { K, saveData, defaultData } from './data.js'
import { calc } from './calc.js'
import { buildRow } from './forms.js'
import { downloadExcel, downloadJson } from './export.js'
import { loadLocal, commitLocal, syncNow, pullTick, subscribe, refreshPending, bootstrap, onRemote, state as syncState } from './sync.js'
import BottomNav from './components/BottomNav.jsx'
import HomeTab from './components/HomeTab.jsx'
import LinesTab from './components/LinesTab.jsx'
import PaysTab from './components/PaysTab.jsx'
import CustomersTab from './components/CustomersTab.jsx'
import MoreTab from './components/MoreTab.jsx'

function Status({ sync, onTap }) {
  const n = sync.pending || 0
  let Icon = CheckCircle
  let text = 'متزامن' + (sync.lastAt ? ' · ' + sync.lastAt : '')
  let tint = 'g'
  if (sync.downloading > 0) {
    Icon = Loader2
    text = 'جارٍ التنزيل… ' + sync.downloading
    tint = 'b'
  } else if (sync.busy) {
    Icon = Loader2
    text = 'جارٍ المزامنة…' + (n ? ' ' + n : '')
    tint = 'b'
  } else if (!sync.online) {
    Icon = CloudOff
    text = 'غير متصل · ' + n + ' معلّقة'
    tint = 'y'
  } else if (n > 0) {
    Icon = CloudUpload
    text = n + ' تغيير معلّق'
    tint = 'b'
  }
  return (
    <button className="status" onClick={onTap} title="اضغط للمزامنة الآن" aria-label="مزامنة">
      <Icon size={14} strokeWidth={2.2} className={tint + (sync.busy ? ' spin' : '')} />
      <span>{text}</span>
    </button>
  )
}

export default function App() {
  const [D, setD] = useState(defaultData)
  const [ready, setReady] = useState(false)
  const [sync, setSync] = useState({ ...syncState })
  const [tab, setTab] = useState('home')
  const [sub, setSub] = useState('adjs')
  const [per, setPer] = useState('الشهر')
  const [pend, setPend] = useState(null)
  const [op, setOp] = useState(null)
  const [bak, setBak] = useState('')
  const [epoch, setEpoch] = useState(0)
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState(null)

  const latest = useRef({ D })
  latest.current = { D }
  const timer = useRef(null)
  const alive = useRef(true)

  const kick = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (navigator.onLine !== false) syncNow()
    }, 400)
  }

  // كل كتابة: تحديث الواجهة فورًا + حفظ محلي في نفس المعاملة + دفع للسحابة بعد شوية
  const commit = (next) => {
    const prev = latest.current.D
    setD(next)
    latest.current = { D: next }
    saveData(next)
    commitLocal(prev, next)
      .then(() => refreshPending())
      .catch(() => {})
    kick()
  }

  useEffect(() => {
    alive.current = true
    const unsub = subscribe((st) => alive.current && setSync({ ...st }))
    // تغيير جاي من السحابة: نقرأ المستند من IndexedDB ونعرضه فورًا
    onRemote(async () => {
      if (!alive.current) return
      try {
        const d = await loadLocal()
        if (d && alive.current) {
          setD(d)
          latest.current = { D: d }
          saveData(d)
        }
      } catch (e) {}
    })
    const boot = async () => {
      let d = null
      try {
        d = await loadLocal()
      } catch (e) {}
      if (!d) {
        try {
          d = await bootstrap()
        } catch (e) {}
      }
      if (d && alive.current) {
        setD(d)
        latest.current = { D: d }
        saveData(d)
      }
      setReady(true)
      await refreshPending()
      if (navigator.onLine !== false) syncNow()
    }
    boot()
    const on = () => {
      setSync((s) => ({ ...s, online: true }))
      syncNow()
    }
    const off = () => setSync((s) => ({ ...s, online: false }))
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    // لو في معلّق: محاولة كل 30 ثانية (الـbackoff لكل صف بيتحكم في التوقيت الفعلي)
    // سحب دوري دايم: كل 15 ثانية التطبيق بيسأل السحابة لو فيه جديد
    // (قبل كده كان بيسحب بس لو فيه حاجة معلّقة محليًا، فعمليات الجهاز التاني
    //  كانت بتستنى لحد ما التطبيق يتقفل ويتفتح)
    const iv = setInterval(() => {
      if (navigator.onLine === false) return
      if (document.visibilityState === 'hidden') return
      if (syncState.pending > 0) syncNow()
      else pullTick()
    }, 15000)
    // رجوع التطبيق للمقدمة (فتحه من الخلفية أو تبديل تبويب): مزامنة كاملة فورًا
    const wake = () => {
      if (document.visibilityState === 'hidden') return
      if (navigator.onLine !== false) syncNow()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('focus', wake)
    window.addEventListener('pageshow', wake)
    return () => {
      alive.current = false
      unsub()
      clearInterval(iv)
      clearTimeout(timer.current)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('focus', wake)
      window.removeEventListener('pageshow', wake)
    }
  }, [])

  // تعديل اسم عميل/صنف لازم يمشي على كل الصفوف المرتبطة بيه (فواتير، دفعات، أسعار، تسويات)
  const renameParty = (doc, from, to) => {
    if (!from || from == to) return doc
    return {
      ...doc,
      lines: doc.lines.map((r) => (r.cust == from ? { ...r, cust: to } : r)),
      pays: doc.pays.map((r) => (r.party == from ? { ...r, party: to } : r)),
      prices: doc.prices.map((r) => (r.party == from ? { ...r, party: to } : r)),
      adjs: doc.adjs.map((r) => (r.party == from ? { ...r, party: to } : r)),
    }
  }
  const renameItem = (doc, from, to) => {
    if (!from || from == to) return doc
    return {
      ...doc,
      lines: doc.lines.map((r) => (r.item == from ? { ...r, item: to } : r)),
      prices: doc.prices.map((r) => (r.item == from ? { ...r, item: to } : r)),
    }
  }

  const submit = (kind, vals, id) => {
    const res = buildRow(D, kind, vals, id)
    if (res.error) return res.error
    if (id != null) {
      const old = D[kind].find((r) => String(r.id) == String(id))
      const row = { ...res.row, id: old ? old.id : id }
      let next = { ...D, [kind]: D[kind].map((r) => (String(r.id) == String(id) ? row : r)) }
      if (kind == 'custs' && old) next = renameParty(next, old.name, row.name)
      if (kind == 'items' && old) next = renameItem(next, old.name, row.name)
      commit(next)
      setEdit(null)
      setPend(null)
      return null
    }
    commit({ ...D, [kind]: [...D[kind], res.row] })
    setPend(null)
    return null
  }

  const startEdit = (kind, row) => {
    setEdit({ kind, row })
    setPend(null)
    setOp(null)
    if (!['custs', 'items', 'lines', 'pays'].includes(kind)) setTab('more')
    if (typeof window !== 'undefined') scrollTo(0, 0)
  }
  const cancelEdit = () => setEdit(null)

  const del = (kind, id) => {
    const key = kind + ':' + id
    // عميل عليه فواتير أو دفعات أو تسويات: ممنوع الحذف (مفيش cascade)
    if (kind == 'custs') {
      const c = D.custs.find((r) => String(r.id) == String(id))
      const n = c ? c.name : ''
      const used =
        D.lines.some((l) => l.cust == n) ||
        D.pays.some((p) => p.party == n) ||
        D.adjs.some((a) => a.party == n) ||
        D.prices.some((p) => p.party == n)
      if (used) {
        setPend('blocked:' + key)
        return
      }
    }
    if (pend == key) {
      commit({ ...D, [kind]: D[kind].filter((r) => String(r.id) != id) })
      setPend(null)
    } else setPend(key)
  }

  const setField = (o, k, v) => {
    if (o == 'f') commit({ ...D, f: { ...D.f, [k]: v } })
    else commit({ ...D, [k]: v })
  }

  const restore = (text) => {
    if (pend != 'bk') {
      setPend('bk')
      return ''
    }
    try {
      const o = JSON.parse(text)
      if (!o.f || !o.lines) throw 0
      commit(o)
      setPend(null)
      setBak('')
      setEpoch((e) => e + 1)
      return ''
    } catch (_) {
      setPend(null)
      return 'النص غير صالح'
    }
  }

  const exportExcel = async () => {
    setBusy(true)
    try {
      await downloadExcel(D)
      return ''
    } catch (e) {
      return 'تعذر تجهيز الملف'
    } finally {
      setBusy(false)
    }
  }

  const go = (k) => {
    setTab(k)
    setPend(null)
    setOp(null)
    scrollTo(0, 0)
  }

  const pickSub = (k) => {
    setSub(k)
    setPend(null)
  }

  const C = calc(D)

  let body
  if (tab == 'home') body = <HomeTab D={D} C={C} per={per} setPer={setPer} />
  else if (tab == 'lines')
    body = (
      <LinesTab
        D={D}
        C={C}
        submit={submit}
        pend={pend}
        del={del}
        onEdit={startEdit}
        editing={edit && edit.kind == 'lines' ? edit.row : null}
        onCancel={cancelEdit}
      />
    )
  else if (tab == 'pays')
    body = (
      <PaysTab
        D={D}
        C={C}
        submit={submit}
        pend={pend}
        del={del}
        onEdit={startEdit}
        editing={edit && edit.kind == 'pays' ? edit.row : null}
        onCancel={cancelEdit}
      />
    )
  else if (tab == 'cust')
    body = (
      <CustomersTab
        D={D}
        C={C}
        op={op}
        setOp={setOp}
        submit={submit}
        pend={pend}
        del={del}
        onEdit={startEdit}
        editing={edit && edit.kind == 'custs' ? edit.row : null}
        onCancel={cancelEdit}
      />
    )
  else
    body = (
      <MoreTab
        D={D}
        C={C}
        sub={sub}
        setSub={pickSub}
        submit={submit}
        pend={pend}
        del={del}
        bak={bak}
        setBak={setBak}
        setField={setField}
        restore={restore}
        epoch={epoch}
        exportExcel={exportExcel}
        exportJson={() => downloadJson(D)}
        busy={busy}
        onEdit={startEdit}
        editing={edit && ['items', 'prices', 'adjs', 'exps'].includes(edit.kind) ? edit.row : null}
        onCancel={cancelEdit}
      />
    )

  return (
    <>
      <div id="app">
        <div className="topbar">
          <Status sync={sync} onTap={() => syncNow()} />
          <button
            className="refresh"
            title="تحديث من السحابة الآن"
            aria-label="تحديث من السحابة الآن"
            disabled={sync.busy}
            onClick={() => syncNow()}
          >
            <RefreshCw size={16} className={sync.busy ? 'spin' : ''} />
            <span>تحديث</span>
          </button>
          <button
            className="dl"
            title="تحميل البيانات (إكسل)"
            aria-label="تحميل البيانات"
            disabled={busy}
            onClick={async () => {
              setBusy(true)
              try {
                await exportExcel()
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? <Loader2 size={16} className="spin" /> : <Download size={16} />}
            <span>تحميل</span>
          </button>
        </div>
        {body}
      </div>
      <BottomNav tab={tab} onGo={go} />
    </>
  )
}
