import { forms } from '../forms.js'
import { fm, pn } from '../data.js'

function RowText({ D, C, kind, r }) {
  if (kind == 'pays')
    return (
      <>
        {r.date} · {r.party == 'F' ? 'دفع ل' : 'تحصيل من '}
        {pn(r.party, D)} · {fm(r.amt)}
      </>
    )
  if (kind == 'adjs')
    return (
      <>
        {r.date} · {pn(r.party, D)} · {r.type}
        {r.doc ? ' (' + r.doc + ')' : ''} · {fm(r.amt)}
      </>
    )
  if (kind == 'exps')
    return (
      <>
        {r.date} · {r.cat} · {fm(r.amt)}
      </>
    )
  if (kind == 'custs')
    return (
      <>
        {r.name} · {r.days} يوم
      </>
    )
  if (kind == 'items')
    return (
      <>
        {r.name} · {r.ppc} علبة/كرتونة
      </>
    )
  if (kind == 'prices')
    return (
      <>
        {pn(r.party, D)} · {r.item} · {fm(r.price)} من {r.date}
      </>
    )
  if (kind == 'lines') {
    const l = C.L.find((x) => x.id == r.id) || r
    return (
      <>
        {r.date} · {r.doc} · {r.cust} · {r.item} · {r.qty} {r.unit}
        <br />
        <small>
          بيع {fm(l.sale)} · شراء {fm(l.cost)}
        </small>
        {l.miss ? (
          <>
            {' '}
            <b className="r">⚠ سعر/وحدة ناقصة</b>
          </>
        ) : null}
      </>
    )
  }
  return null
}

export default function EntryList({ D, C, kind, pend, del, onEdit }) {
  const e = forms(D)[kind]
  const a = D[kind].slice().reverse().slice(0, 40)
  return (
    <div className="card">
      {a.length ? (
        a.map((r) => {
          const key = kind + ':' + r.id
          return (
            <div className="row" key={r.id}>
              <span>
                <RowText D={D} C={C} kind={kind} r={r} />
              </span>
              <span className="acts">
                {onEdit ? (
                  <button className="e" onClick={() => onEdit(kind, r)}>
                    تعديل
                  </button>
                ) : null}
                <button className="d" onClick={() => del(kind, r.id)}>
                  {pend == key ? 'تأكيد الحذف؟' : 'حذف'}
                </button>
              </span>
            </div>
          )
        })
      ) : (
        <p className="m">لا توجد بيانات بعد</p>
      )}
    </div>
  )
}
