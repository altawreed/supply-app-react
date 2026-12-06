// نظام التوريد — Worker API فوق D1 (مصدر الحقيقة) و KV (كاش المستند المحسوب)
// القراءة: استعلامات SQL على الجداول العلائقية ثم تجميع المستند.
// الكتابة: معاملة واحدة (DELETE + INSERT لكل الجداول) مع فحص rev، ثم إبطال الكاش.

import { applyChanges, readSince } from './sync.js'

const DEFAULT_DOC = {
  f: { name: 'المصنع', days: 20, open: 0 },
  cash: 0,
  custs: [],
  items: [],
  prices: [],
  lines: [],
  pays: [],
  adjs: [],
  exps: [],
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'content-type,x-app-key',
  'Access-Control-Max-Age': '86400',
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  })

const kvKey = (id) => `ws:${id}`
const TTL = 604800

const num = (v) => (typeof v === 'number' ? v : Number(v) || 0)
const str = (v) => (v == null ? '' : String(v))
const nid = (v, i) => (v == null || v === '' ? 'auto-' + i : String(v))

// ---- قراءة المستند من الجداول العلائقية ----
async function readDoc(env, id) {
  const [ws, st, cu, it, pr, ln, pa, aj, ex] = await env.DB.batch([
    env.DB.prepare('SELECT id, rev, updated_at FROM workspaces WHERE id = ?').bind(id),
    env.DB.prepare('SELECT * FROM settings WHERE workspace_id = ? AND deleted = 0').bind(id),
    env.DB.prepare('SELECT * FROM customers WHERE workspace_id = ? AND deleted = 0 ORDER BY rowid').bind(id),
    env.DB.prepare('SELECT * FROM items WHERE workspace_id = ? AND deleted = 0 ORDER BY rowid').bind(id),
    env.DB.prepare('SELECT * FROM prices WHERE workspace_id = ? AND deleted = 0 ORDER BY date, rowid').bind(id),
    env.DB.prepare('SELECT * FROM lines WHERE workspace_id = ? AND deleted = 0 ORDER BY date, rowid').bind(id),
    env.DB.prepare('SELECT * FROM pays WHERE workspace_id = ? AND deleted = 0 ORDER BY date, rowid').bind(id),
    env.DB.prepare('SELECT * FROM adjs WHERE workspace_id = ? AND deleted = 0 ORDER BY date, rowid').bind(id),
    env.DB.prepare('SELECT * FROM exps WHERE workspace_id = ? AND deleted = 0 ORDER BY date, rowid').bind(id),
  ])

  const head = ws.results && ws.results[0]
  if (!head) return null
  const s = (st.results && st.results[0]) || {}

  return {
    workspaceId: id,
    rev: head.rev,
    updatedAt: head.updated_at,
    doc: {
      f: { name: s.factory_name || DEFAULT_DOC.f.name, days: s.factory_days == null ? 20 : s.factory_days, open: num(s.factory_open) },
      cash: num(s.opening_cash),
      custs: (cu.results || []).map((r) => ({ id: r.id, name: r.name, days: r.days, open: num(r.opening) })),
      items: (it.results || []).map((r) => ({ id: r.id, name: r.name, ppc: num(r.ppc) })),
      prices: (pr.results || []).map((r) => ({ id: r.id, party: r.party, item: r.item, date: r.date, price: num(r.price) })),
      lines: (ln.results || []).map((r) => ({ id: r.id, date: r.date, doc: r.doc, cust: r.customer, item: r.item, unit: r.unit, qty: num(r.qty) })),
      pays: (pa.results || []).map((r) => ({ id: r.id, date: r.date, party: r.party, amt: num(r.amount), ref: r.ref || '' })),
      adjs: (aj.results || []).map((r) => ({ id: r.id, date: r.date, party: r.party, type: r.type, doc: r.doc || '', amt: num(r.amount), note: r.note || '' })),
      exps: (ex.results || []).map((r) => ({ id: r.id, date: r.date, cat: r.category, amt: num(r.amount) })),
    },
  }
}

// ---- كتابة المستند: معاملة واحدة تستبدل صفوف المساحة ----
function writeStatements(env, id, doc, now, baseRev, seqVal) {
  const D = doc || {}
  const st = []
  const f = D.f || {}
  st.push(env.DB.prepare('INSERT INTO workspaces (id, rev, seq, updated_at) VALUES (?, 0, 0, ?) ON CONFLICT(id) DO NOTHING').bind(id, now))
  st.push(env.DB.prepare('DELETE FROM settings WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM customers WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM items WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM prices WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM lines WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM pays WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM adjs WHERE workspace_id = ?').bind(id))
  st.push(env.DB.prepare('DELETE FROM exps WHERE workspace_id = ?').bind(id))

  st.push(
    env.DB.prepare('INSERT INTO settings (workspace_id, factory_name, factory_days, factory_open, opening_cash, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(
      id,
      str(f.name) || DEFAULT_DOC.f.name,
      Math.trunc(num(f.days)),
      num(f.open),
      num(D.cash),
      now,
      seqVal
    )
  )

  const custs = Array.isArray(D.custs) ? D.custs : []
  custs.forEach((c, i) =>
    st.push(env.DB.prepare('INSERT OR REPLACE INTO customers (workspace_id, id, name, days, opening, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, nid(c.id, i), str(c.name), Math.trunc(num(c.days)), num(c.open), now, seqVal))
  )
  const items = Array.isArray(D.items) ? D.items : []
  items.forEach((c, i) => st.push(env.DB.prepare('INSERT OR REPLACE INTO items (workspace_id, id, name, ppc, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?)').bind(id, nid(c.id, i), str(c.name), num(c.ppc)), now, seqVal))
  const prices = Array.isArray(D.prices) ? D.prices : []
  prices.forEach((p, i) =>
    st.push(env.DB.prepare('INSERT OR REPLACE INTO prices (workspace_id, id, party, item, date, price, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, nid(p.id, i), str(p.party), str(p.item), str(p.date), num(p.price), now, seqVal))
  )
  const lines = Array.isArray(D.lines) ? D.lines : []
  lines.forEach((l, i) =>
    st.push(env.DB.prepare('INSERT INTO lines (workspace_id, id, date, doc, customer, item, unit, qty, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, nid(l.id, i), str(l.date), str(l.doc), str(l.cust), str(l.item), str(l.unit), num(l.qty), now, seqVal))
  )
  const pays = Array.isArray(D.pays) ? D.pays : []
  pays.forEach((p, i) => st.push(env.DB.prepare('INSERT INTO pays (workspace_id, id, date, party, amount, ref, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, nid(p.id, i), str(p.date), str(p.party), num(p.amt), str(p.ref)), now, seqVal))
  const adjs = Array.isArray(D.adjs) ? D.adjs : []
  adjs.forEach((a, i) =>
    st.push(env.DB.prepare('INSERT INTO adjs (workspace_id, id, date, party, type, doc, amount, note, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(id, nid(a.id, i), str(a.date), str(a.party), str(a.type), str(a.doc), num(a.amt), str(a.note), now, seqVal))
  )
  const exps = Array.isArray(D.exps) ? D.exps : []
  exps.forEach((x, i) => st.push(env.DB.prepare('INSERT INTO exps (workspace_id, id, date, category, amount, updated_at, srv_seq) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, nid(x.id, i), str(x.date), str(x.cat), num(x.amt)), now, seqVal))

  st.push(env.DB.prepare('UPDATE workspaces SET rev = rev + 1, seq = ?, updated_at = ? WHERE id = ? AND rev = ?').bind(seqVal, now, id, baseRev))
  return st
}

// ---- ملخص محسوب في SQL (أرصدة، إجماليات فترة) ----
async function summary(env, id) {
  const r = await env.DB.batch([
    env.DB.prepare('SELECT factory_name, factory_open FROM settings WHERE workspace_id = ?').bind(id),
    env.DB.prepare('SELECT COALESCE(SUM(amount),0) AS paid_factory FROM pays WHERE workspace_id = ? AND party = ?').bind(id, 'F'),
    env.DB.prepare('SELECT COALESCE(SUM(amount),0) AS collected FROM pays WHERE workspace_id = ? AND party <> ?').bind(id, 'F'),
    env.DB.prepare('SELECT COALESCE(SUM(amount),0) AS expenses FROM exps WHERE workspace_id = ?').bind(id),
    env.DB.prepare('SELECT COUNT(*) AS invoices, COALESCE(SUM(qty),0) AS qty FROM lines WHERE workspace_id = ?').bind(id),
    env.DB.prepare('SELECT COUNT(DISTINCT customer) AS customers FROM lines WHERE workspace_id = ?').bind(id),
  ])
  const g = (i) => (r[i].results && r[i].results[0]) || {}
  return {
    workspaceId: id,
    factory: { name: g(0).factory_name || '', opening: num(g(0).factory_open), paid: num(g(1).paid_factory) },
    collected: num(g(2).collected),
    expenses: num(g(3).expenses),
    lines: { count: num(g(4).invoices), qty: num(g(4).qty) },
    activeCustomers: num(g(5).customers),
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })

    if (url.pathname === '/api/health') {
      let db = false
      let kv = false
      let tables = 0
      try {
        const t = await env.DB.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf%'").first()
        tables = t ? t.n : 0
        db = tables >= 8
      } catch (e) {}
      try {
        await env.CACHE.get('health')
        kv = true
      } catch (e) {}
      return json({ ok: db && kv, db, kv, tables })
    }

    if (request.headers.get('x-app-key') !== env.APP_KEY) return json({ error: 'unauthorized' }, 401)

    const m = url.pathname.match(/^\/api\/(workspace|summary|sync)\/([A-Za-z0-9_-]{1,64})$/)
    if (!m) return json({ error: 'not_found' }, 404)
    const kind = m[1]
    const id = m[2]

    if (kind === 'summary' && request.method === 'GET') return json(await summary(env, id))

    // ---- مزامنة لكل صف ----
    if (kind === 'sync') {
      if (request.method === 'GET') {
        const since = Number(url.searchParams.get('since')) || 0
        const head = await env.DB.prepare('SELECT seq FROM workspaces WHERE id = ?').bind(id).first()
        return json({ seq: head ? Number(head.seq) || 0 : 0, changes: await readSince(env, id, since) })
      }
      if (request.method === 'POST') {
        let body
        try {
          body = await request.json()
        } catch (e) {
          return json({ error: 'bad_json' }, 400)
        }
        if (!body || !Array.isArray(body.changes)) return json({ error: 'bad_changes' }, 400)
        const res = await applyChanges(env, id, body)
        const changes = await readSince(env, id, Number(body.since) || 0)
        try {
          await env.CACHE.delete(kvKey(id))
        } catch (e) {}
        return json({ ...res, changes })
      }
      return json({ error: 'method_not_allowed' }, 405)
    }

    if (request.method === 'GET') {
      // KV موزَّع عالميًا وقد يتأخر تحديثه ثوانٍ؛ نقارن rev مع D1 قبل تقديم الكاش
      const head = await env.DB.prepare('SELECT rev FROM workspaces WHERE id = ?').bind(id).first()
      const cached = await env.CACHE.get(kvKey(id), 'json')
      if (cached && head && cached.rev === head.rev) return json({ ...cached, source: 'kv' })
      const fromDb = await readDoc(env, id)
      if (!fromDb) return json({ workspaceId: id, exists: false, doc: DEFAULT_DOC, rev: 0, updatedAt: null })
      await env.CACHE.put(kvKey(id), JSON.stringify(fromDb), { expirationTtl: TTL })
      return json({ ...fromDb, source: 'd1' })
    }

    if (request.method === 'PUT') {
      let body
      try {
        body = await request.json()
      } catch (e) {
        return json({ error: 'bad_json' }, 400)
      }
      if (!body || typeof body.doc !== 'object' || body.doc === null) return json({ error: 'bad_doc' }, 400)
      const baseRev = Number(body.rev) || 0
      const now = new Date().toISOString()

      const current = await env.DB.prepare('SELECT rev, seq FROM workspaces WHERE id = ?').bind(id).first()
      if (current && current.rev !== baseRev) {
        const server = await readDoc(env, id)
        await env.CACHE.put(kvKey(id), JSON.stringify(server), { expirationTtl: TTL })
        return json({ conflict: true, ...server }, 409)
      }

      try {
        await env.DB.batch(writeStatements(env, id, body.doc, now, baseRev, (Number(current && current.seq) || 0) + 1))
      } catch (e) {
        return json({ error: 'write_failed', detail: String(e && e.message ? e.message : e) }, 500)
      }

      const saved = await readDoc(env, id)
      if (!saved || saved.rev === baseRev) {
        const server = saved || (await readDoc(env, id))
        return json({ conflict: true, ...server }, 409)
      }
      await env.CACHE.put(kvKey(id), JSON.stringify(saved), { expirationTtl: TTL })
      return json(saved)
    }

    return json({ error: 'method_not_allowed' }, 405)
  },
}
