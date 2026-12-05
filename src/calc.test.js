// Run with: npm test   (node --test, no extra dependencies)
import test from 'node:test'
import assert from 'node:assert/strict'
import { calc, fifo, price, range } from './calc.js'
import { DISC, addDays, days, fm } from './data.js'

const D = () => ({
  f: { name: 'المصنع', days: 20, open: 5000 },
  cash: 1000,
  custs: [
    { name: 'أحمد', days: 15, open: 2000 },
    { name: 'سامي', days: 0, open: 0 },
  ],
  items: [
    { name: 'شاي', ppc: 24 },
    { name: 'سكر', ppc: 12 },
  ],
  prices: [
    { party: 'F', item: 'شاي', date: '2026-11-01', price: 600 },
    { party: 'F', item: 'شاي', date: '2026-11-20', price: 650 },
    { party: 'أحمد', item: 'شاي', date: '2026-11-01', price: 720 },
    { party: 'أحمد', item: 'شاي', date: '2026-11-25', price: 760 },
    { party: 'سامي', item: 'شاي', date: '2026-11-01', price: 700 },
    { party: 'F', item: 'سكر', date: '2026-11-01', price: 300 },
    { party: 'أحمد', item: 'سكر', date: '2026-11-01', price: 360 },
    { party: 'سامي', item: 'سكر', date: '2026-11-01', price: 350 },
  ],
  lines: [
    { id: 1, date: '2026-11-10', doc: 'D1', cust: 'أحمد', item: 'شاي', unit: 'كرتونة', qty: 10 },
    { id: 2, date: '2026-11-10', doc: 'D1', cust: 'أحمد', item: 'سكر', unit: 'كرتونة', qty: 5 },
    { id: 3, date: '2026-11-15', doc: 'D2', cust: 'سامي', item: 'شاي', unit: 'علبة', qty: 30 },
    { id: 4, date: '2026-11-22', doc: 'D3', cust: 'أحمد', item: 'شاي', unit: 'كرتونة', qty: 8 },
  ],
  pays: [
    { id: 11, date: '2026-11-12', party: 'F', amt: 3000, ref: 't1' },
    { id: 12, date: '2026-11-18', party: 'أحمد', amt: 4000, ref: '' },
    { id: 13, date: '2026-11-28', party: 'سامي', amt: 1000, ref: '' },
  ],
  adjs: [
    { id: 21, date: '2026-11-11', party: 'أحمد', type: DISC, doc: 'D1', amt: 200, note: '' },
    { id: 22, date: '2026-11-13', party: 'سامي', type: 'مرتجع', doc: '', amt: 150, note: 'x' },
    { id: 23, date: '2026-11-14', party: 'F', type: DISC, doc: 'D1', amt: 100, note: '' },
  ],
  exps: [{ id: 31, date: '2026-11-12', cat: 'نقل وشحن', amt: 250 }],
})

test('price is the latest row on or before the date, 0 when none', () => {
  const d = D()
  assert.equal(price(d, 'F', 'شاي', '2026-11-01'), 600)
  assert.equal(price(d, 'F', 'شاي', '2026-11-19'), 600)
  assert.equal(price(d, 'F', 'شاي', '2026-11-20'), 650)
  assert.equal(price(d, 'أحمد', 'شاي', '2026-11-30'), 760)
  assert.equal(price(d, 'أحمد', 'شاي', '2026-10-31'), 0)
  assert.equal(price(d, 'أحمد', 'غير موجود', '2026-11-30'), 0)
})

test('fifo leaves the open amount on the oldest invoices first', () => {
  const list = [{ netC: 1000 }, { netC: 500 }, { netC: 200 }]
  fifo(list, 300, 1200, 'netC', 'remC')
  assert.deepEqual(
    list.map((v) => v.remC),
    [100, 500, 200]
  )
  const list2 = [{ netC: 1000 }, { netC: 500 }]
  fifo(list2, 0, 0, 'netC', 'remC')
  assert.deepEqual(
    list2.map((v) => v.remC),
    [1000, 500]
  )
})

test('cartons and boxes convert with packs per carton', () => {
  const { L } = calc(D(), '2026-12-06')
  const byId = Object.fromEntries(L.map((l) => [l.id, l]))
  assert.equal(byId[1].ct, 10) // 10 cartons
  assert.equal(byId[3].ct, 30 / 24) // 30 boxes of tea, 24 per carton
  assert.equal(byId[1].cost, 6000)
  assert.equal(byId[1].sale, 7200)
  assert.equal(byId[3].cost, 750)
  assert.equal(byId[3].miss, false)
})

test('invoice totals, discounts and factory balance', () => {
  const C = calc(D(), '2026-12-06')
  const D1 = C.I.find((v) => v.doc === 'D1')
  assert.equal(D1.sale, 9000)
  assert.equal(D1.cost, 7500)
  assert.equal(D1.dC, 200) // customer discount on this invoice
  assert.equal(D1.dF, 100) // factory discount on this invoice
  assert.equal(D1.netC, 8800)
  assert.equal(D1.netF, 7400)
  assert.equal(D1.dueF, '2026-11-30') // invoice date + factory terms (20 days)
  assert.equal(C.fBal, 5000 + 13350 - 3000)
})

test('customer balances, overdue and profit', () => {
  const C = calc(D(), '2026-12-06')
  const a = C.cs.find((x) => x.c.name === 'أحمد')
  const s = C.cs.find((x) => x.c.name === 'سامي')
  assert.equal(a.bal, 2000 + 14560 - 4000)
  assert.equal(s.bal, 875 - 1000 - 150)
  assert.equal(a.over, 6800) // only the first invoice is past its 15-day term
  assert.equal(a.late, 11)
  assert.equal(s.over, 0) // sami is on cash terms and has overpaid
  assert.equal(a.profit, 14560 - 12600)
})

test('period ranges, week starting Saturday', () => {
  assert.deepEqual(range('اليوم', '2026-12-06'), ['2026-12-06', '2026-12-06'])
  assert.deepEqual(range('الأسبوع', '2026-12-06'), ['2026-12-05', '2026-12-06'])
  assert.deepEqual(range('الأسبوع', '2026-12-11'), ['2026-12-05', '2026-12-11'])
  assert.deepEqual(range('الشهر', '2026-12-06'), ['2026-12-01', '2026-12-06'])
  assert.deepEqual(range('السنة', '2026-12-06'), ['2026-01-01', '2026-12-06'])
  assert.deepEqual(range('الكل', '2026-12-06'), ['2000-01-01', '2026-12-06'])
})

test('date and number helpers', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  assert.equal(addDays('2026-03-01', -1), '2026-02-28')
  assert.equal(days('2026-11-30', '2026-12-06'), 6)
  assert.equal(fm(1234.567), '1,234.57')
  assert.equal(fm(0), '0')
})
