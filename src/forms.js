// Field definitions for every entry form, plus the validation used when saving.
import { DISC } from './data.js'

export function forms(D) {
  const party = () => [['F', D.f.name]].concat(D.custs.map((c) => [c.name, c.name]))
  const custs = () => D.custs.map((c) => [c.name, c.name])
  const items = () => D.items.map((i) => [i.name, i.name])

  return {
    lines: {
      t: 'توريد جديد',
      f: [
        ['date', 'التاريخ', 'date'],
        ['doc', 'رقم إذن/فاتورة المصنع', 'text'],
        ['cust', 'العميل', 'sel', custs],
        ['item', 'الصنف', 'sel', items],
        ['unit', 'الوحدة', 'sel', [['كرتونة', 'كرتونة'], ['علبة', 'علبة']]],
        ['qty', 'الكمية', 'number'],
      ],
    },
    pays: {
      t: 'دفعة / تحصيل',
      f: [
        ['date', 'التاريخ', 'date'],
        ['party', 'الطرف (المصنع = دفع، عميل = تحصيل)', 'sel', party],
        ['amt', 'المبلغ', 'number'],
        ['ref', 'رقم التحويل/الإيصال', 'text'],
      ],
      opt: ['ref'],
    },
    adjs: {
      t: 'تسوية / خصم / مرتجع',
      f: [
        ['date', 'التاريخ', 'date'],
        ['party', 'الطرف', 'sel', party],
        ['type', 'النوع', 'sel', [[DISC, DISC], ['مرتجع', 'مرتجع'], ['فرق سعر', 'فرق سعر'], ['تسوية أخرى', 'تسوية أخرى']]],
        ['doc', 'رقم الفاتورة (للخصم)', 'text'],
        ['amt', 'المبلغ (يخفض المديونية)', 'number'],
        ['note', 'ملاحظة', 'text'],
      ],
      opt: ['doc', 'note'],
      chk: (r) => (r.type == DISC && !r.doc ? 'اكتب رقم الفاتورة للخصم' : ''),
    },
    exps: {
      t: 'مصروف',
      f: [
        ['date', 'التاريخ', 'date'],
        [
          'cat',
          'الفئة',
          'sel',
          [
            ['نقل وشحن', 'نقل وشحن'],
            ['تحميل وتنزيل', 'تحميل وتنزيل'],
            ['تخزين', 'تخزين'],
            ['عمالة', 'عمالة'],
            ['تحصيل', 'مصروفات تحصيل'],
            ['تشغيل', 'مصروفات تشغيل'],
            ['أخرى', 'أخرى'],
          ],
        ],
        ['amt', 'المبلغ', 'number'],
      ],
    },
    custs: {
      t: 'عميل جديد',
      f: [
        ['name', 'اسم العميل', 'text'],
        ['days', 'مدة السداد بالأيام (0 = كاش)', 'number'],
        ['open', 'رصيد افتتاحي (مستحق لي عليه)', 'number'],
      ],
      opt: ['open'],
      chk: (r) => (D.custs.some((c) => c.name == r.name) ? 'الاسم موجود' : ''),
    },
    items: {
      t: 'صنف جديد',
      f: [
        ['name', 'اسم الصنف', 'text'],
        ['ppc', 'عدد العلب في الكرتونة', 'number'],
      ],
      chk: (r) => (D.items.some((c) => c.name == r.name) ? 'الاسم موجود' : ''),
    },
    prices: {
      t: 'سعر (للكرتونة)',
      f: [
        ['party', 'الطرف', 'sel', party],
        ['item', 'الصنف', 'sel', items],
        ['date', 'سارٍ من تاريخ', 'date'],
        ['price', 'السعر', 'number'],
      ],
    },
  }
}

// Returns { row } on success or { error } with the message the form shows.
export function buildRow(D, kind, raw) {
  const e = forms(D)[kind]
  const r = {}
  for (const [id, lb, ty] of e.f) {
    const v = String(raw[id] == null ? '' : raw[id]).trim()
    if (!v && !(e.opt || []).includes(id)) return { error: 'املأ: ' + lb }
    if (ty == 'number' && v && isNaN(+v)) return { error: 'رقم غير صحيح: ' + lb }
    r[id] = ty == 'number' ? +v : v
  }
  const m = e.chk && e.chk(r)
  if (m) return { error: m }
  return { row: Object.assign({ id: Date.now() }, r) }
}
