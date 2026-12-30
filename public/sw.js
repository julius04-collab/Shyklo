// Pages come from the network first, so updates arrive; built files are cached for offline use.
const CACHE = 'shyklo-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e =>
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const save = res => {
    if (res.ok && res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(request, copy))) }
    return res
  }
  e.respondWith(request.mode === 'navigate'
    ? fetch(request).then(save).catch(() => caches.match(request, { ignoreSearch: true }).then(r => r || Response.error()))
    : caches.match(request).then(hit => hit || fetch(request).then(save)))
})
