// يبني dist/sw.js بعد البناء: precache لقشرة التطبيق وكل الأصول المُجزَّأة (hashed).
// النسخة بتتغير تلقائيًا مع كل بناء، فالـSW القديم بيتشال والكاش الجديد بيتحط.
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

const DIST = 'dist'
const html = readFileSync(join(DIST, 'index.html'), 'utf8')

const refs = new Set(['/', '/index.html'])
for (const m of html.matchAll(/(?:src|href)="(\/[^"]+)"/g)) refs.add(m[1])
const assetsDir = join(DIST, 'assets')
for (const f of readdirSync(assetsDir)) refs.add('/assets/' + f)

const list = [...refs].filter((u) => !u.endsWith('.map'))
const version = createHash('sha256')
  .update(list.join('|') + '|' + html.length)
  .digest('hex')
  .slice(0, 16)

const sw = `// مولّد آليًا من scripts/sw.mjs — متعدّلش الملف ده في dist
const VERSION = '${version}'
const CACHE = 'supply-' + VERSION
const ASSETS = ${JSON.stringify(list, null, 2)}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE)
      await Promise.all(
        ASSETS.map(async (u) => {
          try {
            const r = await fetch(new Request(u, { cache: 'reload' }))
            if (r && r.ok) await c.put(u, r)
          } catch (err) {}
        })
      )
      self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
      await self.clients.claim()
    })()
  )
})

// نفس الأصل بس: طلبات الـAPI (workers.dev) أصل تاني ومش بتعدي من هنا
self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    e.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req)
          const c = await caches.open(CACHE)
          c.put('/index.html', fresh.clone())
          return fresh
        } catch (err) {
          const c = await caches.open(CACHE)
          return (await c.match('/index.html')) || (await c.match('/')) || Response.error()
        }
      })()
    )
    return
  }

  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE)
      const hit = await c.match(req, { ignoreSearch: true })
      if (hit) return hit
      try {
        const r = await fetch(req)
        if (r && r.ok) c.put(req, r.clone())
        return r
      } catch (err) {
        return Response.error()
      }
    })()
  )
})
`
writeFileSync(join(DIST, 'sw.js'), sw)
console.log('sw.js: ' + list.length + ' أصل، نسخة ' + version)
