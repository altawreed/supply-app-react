// الاتصال بـ Worker API: D1 هو المصدر، KV كاش، localStorage كاش أوفلاين
const DEFAULT_BASE = 'https://supply-api.bodda7449.workers.dev'
const APP_KEY = 'f7b28fd0030ace36cb4a2b3d92c3c0b2'
export const WORKSPACE = 'main'

function base() {
  const q = new URLSearchParams(location.search).get('api')
  return (q || import.meta.env.VITE_API_URL || DEFAULT_BASE).replace(/\/+$/, '')
}

const url = () => base() + '/api/workspace/' + WORKSPACE

export async function getWorkspace() {
  const r = await fetch(url(), { headers: { 'x-app-key': APP_KEY }, cache: 'no-store' })
  if (!r.ok) throw new Error('http ' + r.status)
  return r.json()
}

export async function putWorkspace(doc, rev) {
  const r = await fetch(url(), {
    method: 'PUT',
    headers: { 'content-type': 'application/json', 'x-app-key': APP_KEY },
    body: JSON.stringify({ doc: doc, rev: rev }),
  })
  if (r.status === 409) return r.json()
  if (!r.ok) throw new Error('http ' + r.status)
  return r.json()
}
