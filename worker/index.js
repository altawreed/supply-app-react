// نظام التوريد — Worker API فوق D1 (المصدر) و KV (الكاش)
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
  'Access-Control-Allow-Methods': 'GET,PUT,OPTIONS',
  'Access-Control-Allow-Headers': 'content-type,x-app-key',
  'Access-Control-Max-Age': '86400',
}

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...CORS },
  })

const kvKey = (id) => `ws:${id}`

async function readDb(env, id) {
  const row = await env.DB.prepare('SELECT id, doc, rev, updated_at FROM workspaces WHERE id = ?').bind(id).first()
  if (!row) return null
  return { workspaceId: row.id, doc: JSON.parse(row.doc), rev: row.rev, updatedAt: row.updated_at }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS })

    if (url.pathname === '/api/health') {
      let db = false
      let kv = false
      try {
        await env.DB.prepare('SELECT 1 AS ok').first()
        db = true
      } catch (e) {}
      try {
        await env.CACHE.get('health')
        kv = true
      } catch (e) {}
      return json({ ok: db && kv, db, kv })
    }

    if (request.headers.get('x-app-key') !== env.APP_KEY) return json({ error: 'unauthorized' }, 401)

    const m = url.pathname.match(/^\/api\/workspace\/([A-Za-z0-9_-]{1,64})$/)
    if (!m) return json({ error: 'not_found' }, 404)
    const id = m[1]

    if (request.method === 'GET') {
      const cached = await env.CACHE.get(kvKey(id), 'json')
      if (cached) return json({ ...cached, source: 'kv' })
      const fromDb = await readDb(env, id)
      if (!fromDb) return json({ workspaceId: id, exists: false, doc: DEFAULT_DOC, rev: 0, updatedAt: null })
      await env.CACHE.put(kvKey(id), JSON.stringify(fromDb), { expirationTtl: 604800 })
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
      const doc = JSON.stringify(body.doc)

      const current = await env.DB.prepare('SELECT rev, doc, updated_at FROM workspaces WHERE id = ?').bind(id).first()
      if (!current) {
        await env.DB.prepare('INSERT INTO workspaces (id, doc, rev, updated_at) VALUES (?, ?, 1, ?)').bind(id, doc, now).run()
      } else if (current.rev !== baseRev) {
        const server = { workspaceId: id, doc: JSON.parse(current.doc), rev: current.rev, updatedAt: current.updated_at }
        await env.CACHE.put(kvKey(id), JSON.stringify(server), { expirationTtl: 604800 })
        return json({ conflict: true, ...server }, 409)
      } else {
        const res = await env.DB.prepare('UPDATE workspaces SET doc = ?, rev = rev + 1, updated_at = ? WHERE id = ? AND rev = ?')
          .bind(doc, now, id, baseRev)
          .run()
        if (!res.meta || res.meta.changes === 0) {
          const server = await readDb(env, id)
          return json({ conflict: true, ...server }, 409)
        }
      }

      const saved = await readDb(env, id)
      await env.CACHE.put(kvKey(id), JSON.stringify(saved), { expirationTtl: 604800 })
      return json(saved)
    }

    return json({ error: 'method_not_allowed' }, 405)
  },
}
