import { useRef, useState } from 'react'
import { SlidersHorizontal, ReceiptText, Package, Tags, Settings, DatabaseBackup, FileSpreadsheet, Eye, Copy, RotateCcw } from 'lucide-react'
import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'
import Segmented from './Segmented.jsx'
import { N } from '../data.js'

const T = [
  ['adjs', 'تسويات', SlidersHorizontal],
  ['exps', 'مصروفات', ReceiptText],
  ['items', 'أصناف', Package],
  ['prices', 'أسعار', Tags],
  ['set', 'إعدادات', Settings],
  ['bak', 'نسخة احتياطية', DatabaseBackup],
]

const SETTINGS = [
  ['f', 'name', 'اسم المصنع', 'text'],
  ['f', 'days', 'مدة سداد المصنع (أيام)', 'number'],
  ['f', 'open', 'الرصيد الافتتاحي للمصنع (عليّ)', 'number'],
  ['r', 'cash', 'رصيد المحفظة الافتتاحي', 'number'],
]

export default function MoreTab({ D, C, sub, setSub, submit, pend, del, bak, setBak, setField, restore, epoch, exportExcel, exportJson, busy }) {
  const ta = useRef(null)
  const [msg, setMsg] = useState('')

  let body
  if (sub == 'set')
    body = (
      <div className="card" key={epoch}>
        {SETTINGS.map(([o, k, l, ty]) => (
          <div key={o + k}>
            <label>{l}</label>
            <input
              type={ty}
              inputMode={ty == 'number' ? 'decimal' : undefined}
              step={ty == 'number' ? 'any' : undefined}
              defaultValue={o == 'f' ? D.f[k] : D[k]}
              onBlur={(e) => setField(o, k, e.target.type == 'number' ? N(e.target.value) : e.target.value)}
            />
          </div>
        ))}
      </div>
    )
  else if (sub == 'bak')
    body = (
      <div className="card">
        <button className="p" disabled={busy} onClick={async () => { setMsg(''); setMsg(await exportExcel()) }}>
          <FileSpreadsheet size={18} />
          {busy ? 'جارٍ تجهيز الملف…' : 'تحميل إكسل'}
        </button>
        <button onClick={() => exportJson && exportJson()}>
          <FileSpreadsheet size={16} /> تحميل نسخة JSON (كل البيانات)
        </button>
        <p className="m">ينزّل كل البيانات في ملف إكسل واحد، ورقة لكل جدول: توريد، دفعات، تسويات، مصروفات، العملاء، الأصناف، الأسعار، الإعدادات.</p>
        <textarea ref={ta} rows={6} key={bak} defaultValue={bak} />
        <button className="p" onClick={() => { setMsg(''); setBak(JSON.stringify(D)) }}>
          <Eye size={16} /> إظهار نسخة بياناتي الحالية
        </button>
        <button className="p" onClick={() => {
          const el = ta.current
          el.select()
          try { document.execCommand('copy'); setMsg('تم النسخ') } catch (_) { setMsg('حدد النص وانسخه يدويًا') }
        }}>
          <Copy size={16} /> نسخ
        </button>
        <button className="p" onClick={() => setMsg(restore(ta.current ? ta.current.value : ''))}>
          <RotateCcw size={16} />
          {pend == 'bk' ? 'تأكيد الاسترجاع؟ سيستبدل البيانات الحالية' : 'استرجاع من النص'}
        </button>
        <div className="err">{msg}</div>
      </div>
    )
  else
    body = (
      <>
        <EntryForm D={D} kind={sub} submit={submit} />
        <EntryList D={D} C={C} kind={sub} pend={pend} del={del} />
      </>
    )

  return (
    <>
      <Segmented items={T} value={sub} onPick={setSub} />
      {body}
    </>
  )
}
