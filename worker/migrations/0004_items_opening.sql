-- رصيد افتتاحي للصنف (بالكرتونة) — بيظهر في شاشة المخزون
ALTER TABLE items ADD COLUMN opening REAL NOT NULL DEFAULT 0;
