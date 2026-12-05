import KeyPoint from './KeyPoint.jsx'
import Segmented from './Segmented.jsx'
import { range, PERIODS } from '../calc.js'
import { N, addDays, fm, sum } from '../data.js'

const PERS = PERIODS.map((p) => [p, p])

export default function HomeTab({ D, C, per, setPer }) {
  const [f, t] = range(per)
  const inP = (d) => d >= f && d <= t
  const soon = addDays(t, 7)

  const sales = sum(C.L.filter((l) => inP(l.date)), 'sale')
  const cost = sum(C.L.filter((l) => inP(l.date)), 'cost')
  const ca = sum(D.adjs.filter((a) => inP(a.date) && a.party != 'F'), 'amt')
  const fa = sum(D.adjs.filter((a) => inP(a.date) && a.party == 'F'), 'amt')
  const gross = sales - ca - (cost - fa)
  const ex = sum(D.exps.filter((x) => inP(x.date)), 'amt')
  const col = sum(D.pays.filter((p) => inP(p.date) && p.party != 'F'), 'amt')
  const pf = sum(D.pays.filter((p) => inP(p.date) && p.party == 'F'), 'amt')

  const rec = sum(C.cs, 'bal')
  const cash = N(D.cash) + sum(D.pays.filter((p) => p.party != 'F'), 'amt') - sum(D.pays.filter((p) => p.party == 'F'), 'amt') - sum(D.exps, 'amt')

  const late = C.cs.filter((x) => x.over > 0).sort((a, b) => b.over - a.over)
  const dueC = sum(C.I.filter((v) => v.remC > 0 && v.due >= t && v.due <= soon), 'remC')
  const dueF = sum(C.I.filter((v) => v.remF > 0 && v.dueF >= t && v.dueF <= soon), 'remF')
  const ovF = sum(C.I.filter((v) => v.lateF > 0), 'remF')

  const hint =
    !D.items.length || !D.custs.length ? (
      <div className="card">
        للبدء: من «المزيد» أضف الأصناف ثم العملاء ثم الأسعار، وأدخل الأرصدة الافتتاحية من «المزيد ← إعدادات».
      </div>
    ) : null

  return (
    <>
      {hint}
      <h2>الأرصدة الآن</h2>
      <div className="grid">
        <KeyPoint label="مديونيتي للمصنع" value={fm(C.fBal)} cls={C.fBal > 0 ? 'r' : ''} />
        <KeyPoint label="مستحقاتي لدى العملاء" value={fm(rec)} />
        <KeyPoint label="النقدية المتاحة" value={fm(cash)} />
        <KeyPoint label="صافي المركز" value={fm(cash + rec - C.fBal)} cls="g" />
      </div>
      <h2>حركة الفترة</h2>
      <Segmented items={PERS} value={per} onPick={setPer} />
      <div className="grid">
        <KeyPoint label="المبيعات" value={fm(sales)} />
        <KeyPoint label="المشتريات" value={fm(cost)} />
        <KeyPoint label="إجمالي الربح" value={fm(gross)} />
        <KeyPoint label="المصروفات" value={fm(ex)} />
        <KeyPoint label="صافي الربح" value={fm(gross - ex)} cls={gross - ex >= 0 ? 'g' : 'r'} />
        <KeyPoint label="هامش الربح" value={sales - ca ? fm(((gross - ex) / (sales - ca)) * 100) + '%' : '-'} />
        <KeyPoint label="التحصيلات" value={fm(col)} />
        <KeyPoint label="مدفوعات المصنع" value={fm(pf)} />
      </div>
      <h2>تنبيهات</h2>
      <div className="grid">
        <KeyPoint label="عملاء متأخرون" value={late.length} cls={late.length ? 'r' : ''} />
        <KeyPoint label="مبلغ متأخر" value={fm(sum(late, 'over'))} cls={late.length ? 'r' : ''} />
        <KeyPoint label="مستحق من عملاء خلال 7 أيام" value={fm(dueC)} />
        <KeyPoint label="مستحق للمصنع خلال 7 أيام" value={fm(dueF)} />
        <KeyPoint label="متأخر للمصنع" value={fm(ovF)} cls={ovF ? 'r' : ''} />
      </div>
      {late.length ? (
        <div className="card">
          <b>أكثر العملاء تأخرًا</b>
          {late.slice(0, 5).map((x) => (
            <div className="row" key={x.c.name}>
              <span>
                {x.c.name} <small>{x.late} يوم</small>
              </span>
              <b className="r">{fm(x.over)}</b>
            </div>
          ))}
        </div>
      ) : null}
    </>
  )
}
