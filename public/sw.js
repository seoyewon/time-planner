// 화면 파일만 캐시한다. 기록 데이터는 IndexedDB에 있고 여기서 다루지 않는다.
const CACHE = 'time-planner-v1'
self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil((async () => {
    const c = await caches.open(CACHE)
    const html = await (await fetch('./', { cache: 'reload' })).text()
    const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1])
    await c.addAll(['./', ...files])
  })())
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  e.respondWith((async () => {
    const c = await caches.open(CACHE)
    const page = e.request.mode === 'navigate'
    const hit = await c.match(page ? './' : e.request)
    if (!page && hit && /\/(assets|fonts)\//.test(url.pathname)) return hit
    try {
      const res = await fetch(e.request)
      if (res.ok) c.put(page ? './' : e.request, res.clone())
      return res
    } catch (err) {
      if (hit) return hit
      throw err
    }
  })())
})
