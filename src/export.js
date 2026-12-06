// تصدير كل بيانات مساحة العمل إلى ملف إكسل واحد (ورقة لكل جدول)
import { calc, price } from './calc.js'
import { fm, N, pn, today } from './data.js'

const SHEETS = [
  ['توريد', 'lines'],
  ['دفعات', 'pays'],
  ['تسويات', 'adjs'],
  ['مصروفات', 'exps'],
  ['العملاء', 'custs'],
  ['الأصناف', 'items'],
  ['الأسعار', 'prices'],
  ['الإعدادات', 'set'],
]

function sheetFor(D, C, key) {
  if (key === 'lines')
    return [
      ['التاريخ', 'رقم الإذن/الفاتورة', 'العميل', 'الصنف', 'الوحدة', 'الكمية', 'بالكرتونة', 'سعر الشراء', 'سعر البيع', 'قيمة الشراء', 'قيمة البيع'],
      ...C.L.map((l) => [
        l.date,
        l.doc,
        l.cust,
        l.item,
        l.unit,
        N(l.qty),
        l.ct,
        price(D, 'F', l.item, l.date),
        price(D, l.cust, l.item, l.date),
        l.cost,
        l.sale,
      ]),
    ]
  if (key === 'pays')
    return [
      ['التاريخ', 'الطرف', 'النوع', 'المبلغ', 'رقم التحويل/الإيصال'],
      ...D.pays.map((p) => [p.date, pn(p.party, D), p.party == 'F' ? 'دفع للمصنع' : 'تحصيل من عميل', N(p.amt), p.ref || '']),
    ]
  if (key === 'adjs')
    return [
      ['التاريخ', 'الطرف', 'النوع', 'رقم الفاتورة', 'المبلغ', 'ملاحظة'],
      ...D.adjs.map((a) => [a.date, pn(a.party, D), a.type, a.doc || '', N(a.amt), a.note || '']),
    ]
  if (key === 'exps') return [['التاريخ', 'الفئة', 'المبلغ'], ...D.exps.map((x) => [x.date, x.cat, N(x.amt)])]
  if (key === 'custs')
    return [
      ['اسم العميل', 'مدة السداد (يوم)', 'رصيد افتتاحي', 'إجمالي المبيعات', 'إجمالي التكلفة', 'المحصَّل والتسويات', 'الرصيد الحالي', 'المتأخر', 'أيام التأخير', 'الربح'],
      ...C.cs.map((x) => [
        x.c.name,
        N(x.c.days),
        N(x.c.open),
        x.inv.reduce((s, v) => s + v.netC, 0),
        x.inv.reduce((s, v) => s + v.netF, 0),
        x.pays,
        x.bal,
        x.over,
        x.late,
        x.profit,
      ]),
    ]
  if (key === 'items') return [['اسم الصنف', 'عدد العلب في الكرتونة'], ...D.items.map((i) => [i.name, N(i.ppc)])]
  if (key === 'prices')
    return [['الطرف', 'الصنف', 'سارٍ من تاريخ', 'السعر'], ...D.prices.map((p) => [pn(p.party, D), p.item, p.date, N(p.price)])]
  return [
    ['البند', 'القيمة'],
    ['اسم المصنع', D.f.name],
    ['مدة سداد المصنع (أيام)', N(D.f.days)],
    ['الرصيد الافتتاحي للمصنع (عليّ)', N(D.f.open)],
    ['رصيد المحفظة الافتتاحي', N(D.cash)],
    ['مديونيتي للمصنع', C.fBal],
    ['مستحقاتي لدى العملاء', C.cs.reduce((s, x) => s + x.bal, 0)],
    ['تاريخ التصدير', today()],
  ]
}

export async function buildWorkbook(D, XLSX) {
  XLSX = XLSX || (await import('xlsx'))
  const C = calc(D)
  const wb = XLSX.utils.book_new()
  for (const [name, key] of SHEETS) {
    const rows = sheetFor(D, C, key)
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!views'] = [{ RTL: true }]
    const width = rows[0].length
    ws['!cols'] = Array.from({ length: width }, (_, i) => ({ wch: i == 0 ? 22 : 16 }))
    XLSX.utils.book_append_sheet(wb, ws, name)
  }
  return wb
}

// ترميز base64 على دفعات: String.fromCharCode.apply على المصفوفة كاملة بيرمي RangeError في الملفات الكبيرة
function toBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  const chunk = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  return btoa(binary)
}

// داخل تطبيق الأندرويد: بنسلّم البايتات للجسر مباشرة والـreturn هو التأكيد إن الملف اتكتب بالكامل.
// في المتصفح: blob URL + <a download> (نفس المسار اللي بيمسكه جسر الأندرويد لو موجود).
async function saveBlob(name, mime, blob) {
  const bridge = typeof window !== 'undefined' ? window.AndroidDownload : null
  if (bridge && typeof bridge.saveBase64 === 'function') {
    const type = mime || blob.type || 'application/octet-stream'
    let ok = false
    try {
      const buf = await blob.arrayBuffer()
      ok = bridge.saveBase64(name, type, toBase64(buf)) === true
    } catch (e) {
      ok = false
    }
    if (!ok && typeof bridge.notify === 'function') bridge.notify('تعذّر حفظ الملف')
    return ok
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  // المتصفح بيمسك الملف عند الكليك؛ بنسيب الرابط 10 ثواني قبل التنضيف
  setTimeout(() => {
    try {
      URL.revokeObjectURL(url)
    } catch (e) {}
    a.remove()
  }, 10000)
  return true
}

// الملفات باسم لاتيني حتى لا يغيّره متصفح الأندرويد
export const fileName = (ext) => 'Supply-' + today() + '.' + ext

export async function downloadExcel(D) {
  const XLSX = await import('xlsx')
  const wb = await buildWorkbook(D, XLSX)
  const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
  const name = fileName('xlsx')
  await saveBlob(name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
  return name
}

export async function downloadJson(D) {
  const out = new Blob([JSON.stringify(D, null, 2)], { type: 'application/json;charset=utf-8' })
  const name = fileName('json')
  await saveBlob(name, 'application/json;charset=utf-8', out)
  return name
}

export async function downloadCsv(D, C) {
  const rows = sheetFor(D, C, 'lines')
  const csv = rows
    .map((r) => r.map((c) => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(','))
    .join('\r\n')
  const name = fileName('csv')
  await saveBlob(name, 'text/csv;charset=utf-8', new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
  return name
}

export { SHEETS, sheetFor, fm }
