import { useState } from 'react'
import { loadData, saveData } from './data.js'
import { calc } from './calc.js'
import { buildRow } from './forms.js'
import BottomNav from './components/BottomNav.jsx'
import HomeTab from './components/HomeTab.jsx'
import LinesTab from './components/LinesTab.jsx'
import PaysTab from './components/PaysTab.jsx'
import CustomersTab from './components/CustomersTab.jsx'
import MoreTab from './components/MoreTab.jsx'

export default function App() {
  const [D, setD] = useState(loadData)
  const [tab, setTab] = useState('home')
  const [sub, setSub] = useState('adjs')
  const [per, setPer] = useState('الشهر')
  const [pend, setPend] = useState(null)
  const [op, setOp] = useState(null)
  const [bak, setBak] = useState('')
  const [epoch, setEpoch] = useState(0)

  const commit = (next) => {
    setD(next)
    saveData(next)
  }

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
      setD(o)
      saveData(o)
      setPend(null)
      setBak('')
      setEpoch((e) => e + 1)
      return ''
    } catch (_) {
      setPend(null)
      return 'النص غير صالح'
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
      />
    )

  return (
    <>
      <div id="app">{body}</div>
      <BottomNav tab={tab} onGo={go} />
    </>
  )
}
