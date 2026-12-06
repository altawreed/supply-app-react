import { useRef, useState } from 'react'
import { SlidersHorizontal, ReceiptText, Package, Tags, Settings, DatabaseBackup, FileSpreadsheet, Eye, Copy, RotateCcw, TrendingUp } from 'lucide-react'
import { periodStats, PERIODS } from '../calc.js'
import EntryForm from './EntryForm.jsx'
import EntryList from './EntryList.jsx'
import Segmented from './Segmented.jsx'
import { N, fm } from '../data.js'

const T = [
  ['adjs', 'تسويات', SlidersHorizontal],
  ['exps', 'مصروفات', ReceiptText],
  ['items', 'أصناف', Package],
  ['prices', 'أسعار', Tags],
  ['stock', 'المخزون', Package],
  ['rep', 'تقرير أرباح', TrendingUp],
  ['set', 'إعدادات', Settings],
  ['bak', 'نسخة احتياطية', DatabaseBackup],
]

const SETTINGS = [
  ['f', 'name', 'اسم المصنع', 'text'],
  ['f', 'days', 'مدة سداد المصنع (أيام)', 'number'],
  ['f', 'open', 'الرصيد الافتتاحي للمصنع (عليّ)', 'number'],
  ['r', 'cash', 'رصيد المحفظة الافتتاحي', 'number'],
]

export default function MoreTab({ D, C, sub, setSub, submit, pend, del, onEdit, editing, onCancel, bak, setBak, setField, restore, epoch, exportExcel, exportJson, busy }) {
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
  else if (sub == 'rep') {
    const rows = PERIODS.map((p) => periodStats(D, C, p))
    body = (
      <div className="card">
        <b>تقرير أرباح بالفترة</b>
        <table className="tbl">
          <thead>
            <tr>
              <th>الفترة</th>
              <th>مبيعات</th>
              <th>مشتريات</th>
              <th>مصروفات</th>
              <th>صافي الربح</th>
              <th>الهامش</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.per}>
                <td>{r.per}</td>
                <td className="num">{fm(r.sales)}</td>
                <td className="num">{fm(r.purchases)}</td>
                <td className="num">{fm(r.expenses)}</td>
                <td className="num">
                  <b className={r.net >= 0 ? 'g' : 'r'}>{fm(r.net)}</b>
                </td>
                <td className="num">{r.sales ? r.margin.toFixed(1) + '%' : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="m">المبيعات من أسعار العملاء، المشتريات من أسعار المصنع، والمصروفات المسجلة في نفس الفترة.</p>
      </div>
    )
  } else if (sub == 'stock') {
    const st = C.ST || []
    body = (
      <div className="card">
        <b>المخزون لكل صنف (بالكرتونة)</b>
        {st.length ? (
          <table className="tbl">
            <thead>
              <tr>
                <th>الصنف</th>
                <th>افتتاحي</th>
                <th>صادر</th>
                <th>المتاح</th>
              </tr>
            </thead>
            <tbody>
              {st.map((x) => (
                <tr key={x.item.name}>
                  <td>{x.item.name}</td>
                  <td className="num">{fm(x.openC)}</td>
                  <td className="num">{fm(x.outC)}</td>
                  <td className="num">
                    <b>{fm(x.avail)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="m">لا أصناف بعد</p>
        )}
        <p className="m">المتاح = الافتتاحي − الصادر (توريد للعملاء)، والكرتونة بتتحول تلقائيًا: العلبة = 1 ÷ عدد العلب في الكرتونة.</p>
      </div>
    )
  } else
    body = (
      <>
        <EntryForm D={D} kind={sub} submit={submit} editing={editing} onCancel={onCancel} />
        <EntryList D={D} C={C} kind={sub} pend={pend} del={del} onEdit={onEdit} />
      </>
    )

  return (
    <>
      <Segmented items={T} value={sub} onPick={setSub} />
      {body}
    </>
  )
}
