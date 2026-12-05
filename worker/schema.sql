-- نظام التوريد: مستند مساحة عمل واحدة لكل صف.
-- المفتاح workspace id جاهز لإضافة مساحة ثانية لاحقًا بدون تغيير الشكل.
CREATE TABLE IF NOT EXISTS workspaces (
  id         TEXT PRIMARY KEY,
  doc        TEXT    NOT NULL,
  rev        INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT    NOT NULL
);
