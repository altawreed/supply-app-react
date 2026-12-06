# الباك اند (Cloudflare Worker + D1 + KV)

- المصدر: D1 بجداول علائقية (انظر `schema.sql`).
- الكاش: KV بمفتاح `ws:<workspace>` ويُبطَل عند أي كتابة.
- الترقية: `migrations/0001_init.sql` (تثبيت جديد) و`migrations/0002_workspaces_relational.sql` (ترقية قاعدة كانت تخزّن JSON).

## المسارات
- `GET /api/health` -> {ok, db, kv, tables}
- `GET /api/workspace/:id` -> المستند كامل + rev + updatedAt (من KV أو D1)
- `PUT /api/workspace/:id` بجسم {doc, rev} -> يكتب كل الجداول في معاملة واحدة، يرفع rev، ويبطل الكاش؛ rev قديم -> 409
- `GET /api/summary/:id` -> ملخص محسوب بـ SQL (مدفوع للمصنع، تحصيلات، مصروفات، عدد السطور، عملاء نشطون)
- كل المسارات تتطلب ترويسة x-app-key.

## الجداول
settings, customers, items, prices, lines, pays, adjs, exps — كلها تحمل workspace_id مع FK إلى workspaces، ومفاتيح أساسية مركّبة (workspace_id, id)، وفهارس على التاريخ/الطرف/الصنف/رقم الفاتورة، ومفتاح فريد على (workspace_id, party, item, date) في prices.
