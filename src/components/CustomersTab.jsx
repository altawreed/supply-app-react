import EntryForm from './EntryForm.jsx'
import { fm } from '../data.js'

function InvRows({ inv, rk, dk, lk }) {
  if (!inv.length) return <p className="m">لا فواتير</p>
  return (
    <>
      {inv
        .slice()
        .reverse()
        .map((v, i) => (
          <div className="row" key={i}>
            <span>
              {v.doc} <small>{v.date}</small>
            </span>
            <span>
              {fm(rk == 'remC' ? v.netC : v.netF)} ·{' '}
              <b className={v[rk] > 0 ? (v[lk] > 0 ? 'r' : '') : 'g'}>{v[rk] > 0 ? 'متبقي ' + fm(v[rk]) : 'مسدد'}</b>{' '}
              <small>{v[dk]}</small>
            </span>
          </div>
        ))}
    </>
  )
}

export default function CustomersTab({ D, C, op, setOp, submit, pend, del, onEdit, editing, onCancel }) {
  return (
    <>
      <h2>الأطراف</h2>
      <div className="card">
        <div className="row" onClick={() => setOp(op == 'F' ? null : 'F')}>
          <b>{D.f.name}</b>
          <b className={C.fBal > 0 ? 'r' : ''}>{fm(C.fBal)}</b>
        </div>
        <small>عليّ للمصنع</small>
        {op == 'F' ? <InvRows inv={C.I} rk="remF" dk="dueF" lk="lateF" /> : null}
      </div>
      {C.cs.map((x) => (
        <div className="card" key={x.c.name}>
          <div className="row" onClick={() => setOp(op == x.c.name ? null : x.c.name)}>
            <b>{x.c.name}</b>
            <span className="baldel">
              <b>{fm(x.bal)}</b>
              {onEdit && x.c.id ? (
                <button
                  className="e"
                  onClick={(e) => {
                    e.stopPropagation()
                    onEdit('custs', x.c)
                  }}
                >
                  تعديل
                </button>
              ) : null}
              {del && x.c.id ? (
                <button
                  className="d"
                  onClick={(e) => {
                    e.stopPropagation()
                    del('custs', x.c.id)
                  }}
                >
                  {pend == 'blocked:custs:' + x.c.id
                    ? 'عليه حركات — مش هينفع الحذف'
                    : pend == 'custs:' + x.c.id
                      ? 'تأكيد الحذف؟'
                      : 'حذف'}
                </button>
              ) : null}
            </span>
          </div>
          {x.over ? (
            <div className="r">
              متأخر {fm(x.over)} · {x.late} يوم
            </div>
          ) : (
            <small>
              مستحق لي · مدة {x.c.days} يوم
            </small>
          )}
          {op == x.c.name ? (
            <>
              <div className="m">
                محصَّل {fm(x.pays)} · ربح {fm(x.profit)}
              </div>
              <InvRows inv={x.inv} rk="remC" dk="due" lk="late" />
            </>
          ) : null}
        </div>
      ))}
      <EntryForm D={D} kind="custs" submit={submit} editing={editing} onCancel={onCancel} />
    </>
  )
}
