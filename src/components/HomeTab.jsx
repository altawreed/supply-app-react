import {
  Wallet,
  Factory,
  Users,
  Banknote,
  Scale,
  ShoppingCart,
  Truck,
  TrendingUp,
  ReceiptText,
  CircleDollarSign,
  Percent,
  HandCoins,
  CreditCard,
  UserX,
  AlertTriangle,
  CalendarClock,
  AlertOctagon,
  Bell,
} from 'lucide-react'
import KeyPoint from './KeyPoint.jsx'
import SectionTitle from './SectionTitle.jsx'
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
      <div className="card hint">
        <span className="ic y">
          <AlertTriangle size={16} />
        </span>
        <span>
          للبدء: من «المزيد» أضف الأصناف ثم العملاء ثم الأسعار، وأدخل الأرصدة الافتتاحية من «المزيد ← إعدادات».
        </span>
      </div>
    ) : null

  return (
    <>
      {hint}
      <SectionTitle icon={Wallet}>الأرصدة الآن</SectionTitle>
      <div className="grid">
        <KeyPoint icon={Factory} tint="r" label="مديونيتي للمصنع" value={fm(C.fBal)} cls={C.fBal > 0 ? 'r' : ''} />
        <KeyPoint icon={Users} tint="b" label="مستحقاتي لدى العملاء" value={fm(rec)} />
        <KeyPoint icon={Banknote} tint="g" label="النقدية المتاحة" value={fm(cash)} />
        <KeyPoint icon={Scale} tint="g" label="صافي المركز" value={fm(cash + rec - C.fBal)} cls="g" />
      </div>
      <SectionTitle icon={TrendingUp}>حركة الفترة</SectionTitle>
      <Segmented items={PERS} value={per} onPick={setPer} />
      <div className="grid">
        <KeyPoint icon={ShoppingCart} tint="b" label="المبيعات" value={fm(sales)} />
        <KeyPoint icon={Truck} tint="y" label="المشتريات" value={fm(cost)} />
        <KeyPoint icon={TrendingUp} tint="g" label="إجمالي الربح" value={fm(gross)} />
        <KeyPoint icon={ReceiptText} tint="r" label="المصروفات" value={fm(ex)} />
        <KeyPoint icon={CircleDollarSign} tint="g" label="صافي الربح" value={fm(gross - ex)} cls={gross - ex >= 0 ? 'g' : 'r'} />
        <KeyPoint icon={Percent} tint="b" label="هامش الربح" value={sales - ca ? fm(((gross - ex) / (sales - ca)) * 100) + '%' : '-'} />
        <KeyPoint icon={HandCoins} tint="g" label="التحصيلات" value={fm(col)} />
        <KeyPoint icon={CreditCard} tint="y" label="مدفوعات المصنع" value={fm(pf)} />
      </div>
      <SectionTitle icon={Bell}>تنبيهات</SectionTitle>
      <div className="grid">
        <KeyPoint icon={UserX} tint="r" label="عملاء متأخرون" value={late.length} cls={late.length ? 'r' : ''} />
        <KeyPoint icon={AlertTriangle} tint="r" label="مبلغ متأخر" value={fm(sum(late, 'over'))} cls={late.length ? 'r' : ''} />
        <KeyPoint icon={CalendarClock} tint="b" label="مستحق من عملاء خلال 7 أيام" value={fm(dueC)} />
        <KeyPoint icon={CalendarClock} tint="y" label="مستحق للمصنع خلال 7 أيام" value={fm(dueF)} />
        <KeyPoint icon={AlertOctagon} tint="r" label="متأخر للمصنع" value={fm(ovF)} cls={ovF ? 'r' : ''} />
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
