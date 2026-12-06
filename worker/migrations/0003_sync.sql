-- 0003: مزامنة لكل صف — updated_at (ساعة الجهاز)، حذف ناعم، وعدّاد سيرفر للسحب
-- كل جدول من جداول البيانات بياخد: updated_at + deleted + srv_seq، والمساحة بتاخد seq.
PRAGMA foreign_keys = ON;

ALTER TABLE workspaces ADD COLUMN seq INTEGER NOT NULL DEFAULT 0;

ALTER TABLE settings  ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE settings  ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE settings  ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE customers ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE customers ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE items     ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE items     ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE items     ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE prices    ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE prices    ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE prices    ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE lines     ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE lines     ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE lines     ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE pays      ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE pays      ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pays      ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE adjs      ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE adjs      ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE adjs      ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

ALTER TABLE exps      ADD COLUMN updated_at TEXT    NOT NULL DEFAULT '';
ALTER TABLE exps      ADD COLUMN deleted    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE exps      ADD COLUMN srv_seq    INTEGER NOT NULL DEFAULT 0;

-- القيود الفريدة بقت جزئية: الصف المحذوف ناعمًا مش بيمنع إضافة نفس الاسم/السعر تاني
DROP INDEX IF EXISTS ux_customers_name;
CREATE UNIQUE INDEX IF NOT EXISTS ux_customers_name ON customers(workspace_id, name) WHERE deleted = 0;

DROP INDEX IF EXISTS ux_items_name;
CREATE UNIQUE INDEX IF NOT EXISTS ux_items_name ON items(workspace_id, name) WHERE deleted = 0;

DROP INDEX IF EXISTS ux_prices_party_item_date;
CREATE UNIQUE INDEX IF NOT EXISTS ux_prices_party_item_date ON prices(workspace_id, party, item, date) WHERE deleted = 0;

-- فهارس السحب: srv_seq لكل جدول
CREATE INDEX IF NOT EXISTS ix_settings_seq  ON settings(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_customers_seq ON customers(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_items_seq     ON items(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_prices_seq    ON prices(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_lines_seq     ON lines(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_pays_seq      ON pays(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_adjs_seq      ON adjs(workspace_id, srv_seq);
CREATE INDEX IF NOT EXISTS ix_exps_seq      ON exps(workspace_id, srv_seq);
