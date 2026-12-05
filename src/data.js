// Storage, formatting and date helpers. No React here so they stay testable.

export const K = 'sup1'
export const DISC = 'خصم على فاتورة'

export const defaultData = () => ({
  f: { name: 'المصنع', days: 20, open: 0 },
  cash: 0,
  custs: [],
  items: [],
  prices: [],
  lines: [],
  pays: [],
  adjs: [],
  exps: [],
})

export function loadData() {
  let d
  try {
    d = JSON.parse(localStorage.getItem(K))
  } catch (e) {}
  return d || defaultData()
}

export function saveData(D) {
  try {
    localStorage.setItem(K, JSON.stringify(D))
  } catch (e) {}
}

export const N = (x) => +x || 0
export const fm = (x) => N(x).toLocaleString('en-US', { maximumFractionDigits: 2 })
export const pad = (n) => String(n).padStart(2, '0')

export const today = () => {
  const d = new Date()
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
}

export const addDays = (d, n) => {
  const t = new Date(d + 'T12:00:00')
  t.setDate(t.getDate() + n)
  return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate())
}

export const days = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5)
export const sum = (a, k) => a.reduce((s, x) => s + N(x[k]), 0)
export const pn = (p, D) => (p == 'F' ? D.f.name : p)
