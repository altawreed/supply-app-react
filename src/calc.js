// Pure calculation helpers, kept free of React so they can be tested directly.
import { N, addDays, days, sum, DISC, today } from './data.js'

// Per-party, per-item price in force on a date: the latest row on or before it.
export function price(D, p, i, d) {
  let b = null
  for (const x of D.prices)
    if (x.party == p && x.item == i && x.date <= d && (!b || x.date >= b.date)) b = x
  return b ? N(b.price) : 0
}

// Oldest-first allocation: what is still open on each invoice after credit.
export function fifo(list, open, credit, nk, rk) {
  let cum = open
  list.forEach((v) => {
    cum += N(v[nk])
    v[rk] = Math.max(0, Math.min(N(v[nk]), cum - credit))
  })
}

export function calc(D, t = today()) {
  const L = D.lines.map((l) => {
    const it = D.items.find((i) => i.name == l.item)
    const ppc = it ? N(it.ppc) : 0
    const ct = l.unit == 'علبة' ? (ppc ? N(l.qty) / ppc : 0) : N(l.qty)
    const pf = price(D, 'F', l.item, l.date)
    const pc = price(D, l.cust, l.item, l.date)
    return Object.assign({}, l, { ct, cost: ct * pf, sale: ct * pc, miss: !pf || !pc || !ct })
  })

  const m = {}
  L.forEach((l) => {
    const v = m[l.doc] || (m[l.doc] = { doc: l.doc, date: l.date, cust: l.cust, sale: 0, cost: 0 })
    v.sale += l.sale
    v.cost += l.cost
  })
  const I = Object.values(m).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))

  I.forEach((v) => {
    const dd = (p) => sum(D.adjs.filter((a) => a.type == DISC && a.doc == v.doc && a.party == p), 'amt')
    v.dF = dd('F')
    v.dC = dd(v.cust)
    v.netF = v.cost - v.dF
    v.netC = v.sale - v.dC
    v.dueF = addDays(v.date, N(D.f.days))
  })

  const fCred =
    sum(D.pays.filter((p) => p.party == 'F'), 'amt') +
    sum(D.adjs.filter((a) => a.party == 'F' && a.type != DISC), 'amt')
  fifo(I, N(D.f.open), fCred, 'netF', 'remF')
  I.forEach((v) => {
    v.lateF = v.remF > 0 ? Math.max(0, days(v.dueF, t)) : 0
  })
  const fBal = N(D.f.open) + sum(I, 'netF') - fCred

  const cs = D.custs.map((c) => {
    const inv = I.filter((v) => v.cust == c.name)
    const pays = sum(D.pays.filter((p) => p.party == c.name), 'amt')
    const adj = sum(D.adjs.filter((a) => a.party == c.name && a.type != DISC), 'amt')
    const cr = pays + adj
    fifo(inv, N(c.open), cr, 'netC', 'remC')
    inv.forEach((v) => {
      v.due = addDays(v.date, N(c.days))
      v.late = v.remC > 0 ? Math.max(0, days(v.due, t)) : 0
    })
    return {
      c,
      inv,
      pays,
      bal: N(c.open) + sum(inv, 'netC') - cr,
      over: sum(inv.filter((v) => v.late > 0), 'remC'),
      late: Math.max(0, ...inv.map((v) => v.late)),
      profit: sum(inv, 'netC') - sum(inv, 'netF') - adj,
    }
  })

  // المخزون لكل صنف: افتتاحي + وارد (توريد من المصنع) − صادر (توريد للعملاء)، بالكرتونة
  // الوارد = الرصيد الافتتاحي للصنف (التوريد من المصنع لسه مش مسجّل كحركة)، الصادر = توريد للعملاء
  const ST = D.items.map((it) => {
    const rows = L.filter((l) => l.item == it.name)
    const outC = rows.reduce((a, l) => a + l.ct, 0)
    const openC = N(it.open)
    return { item: it, openC, inC: openC, outC, avail: openC - outC, ppc: N(it.ppc) }
  })

  return { L, I, fBal, cs, ST }
}

// أرقام فترة واحدة: مبيعات، مشتريات، مصروفات، صافي الربح، الهامش
export function periodStats(D, C, per, t = today()) {
  const [f, e] = range(per, t)
  const inP = (d) => d >= f && d <= e
  const sales = sum(C.L.filter((l) => inP(l.date)), 'sale')
  const purchases = sum(C.L.filter((l) => inP(l.date)), 'cost')
  const ca = sum(D.adjs.filter((a) => inP(a.date) && a.party != 'F'), 'amt')
  const fa = sum(D.adjs.filter((a) => inP(a.date) && a.party == 'F'), 'amt')
  const gross = sales - ca - (purchases - fa)
  const expenses = sum(D.exps.filter((x) => inP(x.date)), 'amt')
  const net = gross - expenses
  return { per, from: f, to: e, sales, purchases, expenses, gross, net, margin: sales ? (net / sales) * 100 : 0 }
}

// أرصدة الأطراف بالاسم — بتظهر جنب الاسم في القوائم
export function balances(D, C) {
  const b = {}
  b[D.f.name] = C.fBal
  for (const x of C.cs) b[x.c.name] = x.bal
  return b
}

export const PERIODS = ['اليوم', 'الأسبوع', 'الشهر', 'السنة', 'الكل']

// Period filter bounds. Week starts on Saturday.
export function range(per, t = today()) {
  let f = '2000-01-01'
  if (per == 'اليوم') f = t
  else if (per == 'الأسبوع') f = addDays(t, -((new Date(t + 'T12:00:00').getDay() + 1) % 7))
  else if (per == 'الشهر') f = t.slice(0, 8) + '01'
  else if (per == 'السنة') f = t.slice(0, 5) + '01-01'
  return [f, t]
}
