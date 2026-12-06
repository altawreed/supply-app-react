import { useEffect, useRef, useState } from 'react'
import { CheckCircle, CloudUpload, CloudOff, Loader2, Download } from 'lucide-react'
import { K, loadData, saveData } from './data.js'
import { calc } from './calc.js'
import { buildRow } from './forms.js'
import { getWorkspace, putWorkspace } from './api.js'
import { downloadExcel, downloadJson } from './export.js'
import BottomNav from './components/BottomNav.jsx'
import HomeTab from './components/HomeTab.jsx'
import LinesTab from './components/LinesTab.jsx'
import PaysTab from './components/PaysTab.jsx'
import CustomersTab from './components/CustomersTab.jsx'
import MoreTab from './components/MoreTab.jsx'

const REV = K + '_rev'
const DIRTY = K + '_dirty'

const readRev = () => Number(localStorage.getItem(REV)) || 0
const isDirty = () => localStorage.getItem(DIRTY) === '1'
const markDirty = () => localStorage.setItem(DIRTY, '1')
const clearDirty = () => localStorage.removeItem(DIRTY)

function Status({ status, at }) {
  const map = {
    loading: [Loader2, 'جارٍ التحميل من السحابة…', 'b'],
    saving: [CloudUpload, 'جارٍ الحفظ على السحابة…', 'b'],
    synced: [CheckCircle, 'محفوظ على السحابة' + (at ? ' · ' + at : ''), 'g'],
    offline: [CloudOff, 'غير متصل — محفوظ على هذا الجهاز', 'y'],
  }
  const [Icon, text, tint] = map[status] || map.loading
  return (
    <div className="status">
      <Icon size={14} strokeWidth={2.2} className={tint} />
      <span>{text}</span>
    </div>
  )
}

export default function App() {
  const [D, setD] = useState(loadData)
  const [rev, setRev] = useState(readRev)
  const [status, setStatus] = useState('loading')
  const [at, setAt] = useState('')
  const [tab, setTab] = useState('home')
  const [sub, setSub] = useState('adjs')
  const [per, setPer] = useState('الشهر')
  const [pend, setPend] = useState(null)
  const [op, setOp] = useState(null)
  const [bak, setBak] = useState('')
  const [epoch, setEpoch] = useState(0)
  const [busy, setBusy] = useState(false)

  const latest = useRef({ D, rev })
  latest.current = { D, rev }
  const timer = useRef(null)
  const alive = useRef(true)

  const stamp = () => {
    const d = new Date()
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
  }

  const flush = async () => {
    if (!isDirty()) return
    const cur = latest.current
    setStatus('saving')
    try {
      let res = await putWorkspace(cur.D, cur.rev)
      if (res.conflict) res = await putWorkspace(cur.D, res.rev)
      if (res.conflict) {
        setD(res.doc)
        saveData(res.doc)
        setRev(res.rev)
        localStorage.setItem(REV, res.rev)
        clearDirty()
        setStatus('synced')
        setAt(stamp())
        return
      }
      setRev(res.rev)
      localStorage.setItem(REV, res.rev)
      clearDirty()
      setStatus('synced')
      setAt(stamp())
    } catch (e) {
      if (alive.current) setStatus('offline')
    }
  }

  const schedule = () => {
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 700)
  }

  const commit = (next) => {
    setD(next)
    saveData(next)
    markDirty()
    setStatus('saving')
    schedule()
  }

  useEffect(() => {
    alive.current = true
    const load = async () => {
      try {
        const r = await getWorkspace()
        if (!alive.current) return
        if (isDirty()) {
          await flush()
        } else if (r.exists === false) {
          setStatus('synced')
        } else {
          setD(r.doc)
          saveData(r.doc)
          setRev(r.rev)
          localStorage.setItem(REV, r.rev)
          setStatus('synced')
          setAt(stamp())
        }
      } catch (e) {
        if (alive.current) setStatus('offline')
      }
    }
    load()
    const on = () => {
      if (isDirty()) flush()
      else setStatus('synced')
    }
    const off = () => setStatus('offline')
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    const iv = setInterval(() => {
      if (isDirty() && navigator.onLine !== false) flush()
    }, 20000)
    return () => {
      alive.current = false
      clearInterval(iv)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
      clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = (kind, vals) => {
    const res = buildRow(D, kind, vals)
    if (res.error) return res.error
    commit({ ...D, [kind]: [...D[kind], res.row] })
    setPend(null)
    return null
  }

  const del = (kind, id) => {
    const key = kind + ':' + id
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
      let doc = D
      try {
        const r = await getWorkspace()
        if (r && r.doc) doc = r.doc
      } catch (e) {}
      await downloadExcel(doc)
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
  else if (tab == 'lines') body = <LinesTab D={D} C={C} submit={submit} pend={pend} del={del} />
  else if (tab == 'pays') body = <PaysTab D={D} C={C} submit={submit} pend={pend} del={del} />
  else if (tab == 'cust') body = <CustomersTab D={D} C={C} op={op} setOp={setOp} submit={submit} />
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
      />
    )

  return (
    <>
      <div id="app">
        <div className="topbar">
          <Status status={status} at={at} />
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
