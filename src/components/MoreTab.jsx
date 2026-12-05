import { useRef, useState } from 'react'
import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'
import Segmented from './Segmented.jsx'
import { N } from '../data.js'

const T = [
  ['adjs', 'تسويات'],
  ['exps', 'مصروفات'],
  ['items', 'أصناف'],
  ['prices', 'أسعار'],
  ['set', 'إعدادات'],
  ['bak', 'نسخة احتياطية'],
]

const SETTINGS = [
  ['f', 'name', 'اسم المصنع', 'text'],
  ['f', 'days', 'مدة سداد المصنع (أيام)', 'number'],
  ['f', 'open', 'الرصيد الافتتاحي للمصنع (عليّ)', 'number'],
  ['r', 'cash', 'رصيد المحفظة الافتتاحي', 'number'],
]

export default function MoreTab({ D, C, sub, setSub, submit, pend, del, bak, setBak, setField, restore, epoch }) {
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
        <p className="m">
          بياناتك محفوظة في متصفح هذا الجهاز فقط. انسخ النص أدناه واحفظه في ملاحظات أو أرسله لنفسك. للاسترجاع الصق النص ثم
          اضغط استرجاع.
        </p>
        <textarea ref={ta} rows={8} key={bak} defaultValue={bak} />
        <button
          className="p"
          onClick={() => {
            setMsg('')
            setBak(JSON.stringify(D))
          }}
        >
          إظهار نسخة بياناتي الحالية
        </button>
        <button
          className="p"
          onClick={() => {
            const el = ta.current
            el.select()
            try {
              document.execCommand('copy')
              setMsg('تم النسخ')
            } catch (_) {
              setMsg('حدد النص وانسخه يدويًا')
            }
          }}
        >
          نسخ
        </button>
        <button
          className="p"
          onClick={() => {
            const m = restore(ta.current ? ta.current.value : '')
            setMsg(m)
          }}
        >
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
