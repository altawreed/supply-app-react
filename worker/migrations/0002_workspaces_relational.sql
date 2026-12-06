-- ترقية قاعدة قائمة: الجدول القديم كان يخزّن المستند كـ JSON في عمود doc.
-- نُبقيه باسم workspaces_legacy كمسار ترحيل، ونُنشئ workspaces بالشكل العلائقي الجديد.
ALTER TABLE workspaces RENAME TO workspaces_legacy;
CREATE TABLE workspaces (
  id         TEXT PRIMARY KEY,
  rev        INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT    NOT NULL
);
INSERT INTO workspaces (id, rev, updated_at)
SELECT id, rev, updated_at FROM workspaces_legacy;
