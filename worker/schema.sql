-- نظام التوريد — مخطط D1 العلائقي (SQLite)
-- كل جدول يحمل workspace_id، والمساحة الواحدة = صف واحد في workspaces.
-- الوحدات: كل المبالغ والكميات REAL بالجنيه/الوحدة كما يدخلها المستخدم (بدون قروش مخزّنة كأعداد صحيحة).
-- المرجع بين السجلات والأطراف بالأسماء (party = 'F' للمصنع أو اسم العميل) كما في التطبيق،
-- والقيود الصارمة (FOREIGN KEY) على workspace_id فقط حتى لا يمنع حذف/تعديل اسم طرف كتابةً.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workspaces (
  id         TEXT PRIMARY KEY,
  rev        INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  workspace_id  TEXT PRIMARY KEY REFERENCES workspaces(id) ON DELETE CASCADE,
  factory_name  TEXT    NOT NULL DEFAULT 'المصنع',
  factory_days  INTEGER NOT NULL DEFAULT 20,
  factory_open  REAL    NOT NULL DEFAULT 0,
  opening_cash  REAL    NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS customers (
  workspace_id TEXT    NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT    NOT NULL,
  name         TEXT    NOT NULL,
  days         INTEGER NOT NULL DEFAULT 0,
  opening      REAL    NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_customers_name ON customers(workspace_id, name);

CREATE TABLE IF NOT EXISTS items (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  name         TEXT NOT NULL,
  ppc          REAL NOT NULL DEFAULT 0,
  opening      REAL NOT NULL DEFAULT 0,
  PRIMARY KEY (workspace_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_items_name ON items(workspace_id, name);

CREATE TABLE IF NOT EXISTS prices (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  party        TEXT NOT NULL,
  item         TEXT NOT NULL,
  date         TEXT NOT NULL,
  price        REAL NOT NULL,
  PRIMARY KEY (workspace_id, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_prices_party_item_date ON prices(workspace_id, party, item, date);
CREATE INDEX IF NOT EXISTS ix_prices_date ON prices(workspace_id, date);
CREATE INDEX IF NOT EXISTS ix_prices_item ON prices(workspace_id, item);

CREATE TABLE IF NOT EXISTS lines (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  date         TEXT NOT NULL,
  doc          TEXT NOT NULL,
  customer     TEXT NOT NULL,
  item         TEXT NOT NULL,
  unit         TEXT NOT NULL,
  qty          REAL NOT NULL,
  PRIMARY KEY (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS ix_lines_date     ON lines(workspace_id, date);
CREATE INDEX IF NOT EXISTS ix_lines_doc      ON lines(workspace_id, doc);
CREATE INDEX IF NOT EXISTS ix_lines_customer ON lines(workspace_id, customer);
CREATE INDEX IF NOT EXISTS ix_lines_item     ON lines(workspace_id, item);

CREATE TABLE IF NOT EXISTS pays (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  date         TEXT NOT NULL,
  party        TEXT NOT NULL,
  amount       REAL NOT NULL,
  ref          TEXT,
  PRIMARY KEY (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS ix_pays_date  ON pays(workspace_id, date);
CREATE INDEX IF NOT EXISTS ix_pays_party ON pays(workspace_id, party);

CREATE TABLE IF NOT EXISTS adjs (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  date         TEXT NOT NULL,
  party        TEXT NOT NULL,
  type         TEXT NOT NULL,
  doc          TEXT,
  amount       REAL NOT NULL,
  note         TEXT,
  PRIMARY KEY (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS ix_adjs_date  ON adjs(workspace_id, date);
CREATE INDEX IF NOT EXISTS ix_adjs_party ON adjs(workspace_id, party);
CREATE INDEX IF NOT EXISTS ix_adjs_doc   ON adjs(workspace_id, doc);

CREATE TABLE IF NOT EXISTS exps (
  workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  id           TEXT NOT NULL,
  date         TEXT NOT NULL,
  category     TEXT NOT NULL,
  amount       REAL NOT NULL,
  PRIMARY KEY (workspace_id, id)
);
CREATE INDEX IF NOT EXISTS ix_exps_date ON exps(workspace_id, date);
