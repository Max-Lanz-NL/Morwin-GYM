const cacheName = 'gym-shell-__BUILD__'
self.addEventListener('install', (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName)
      const home = await fetch('/', { cache: 'reload' })
      if (!home.ok) throw Error('Home unavailable')
      const html = await home.clone().text()
      const paths = new Set(
        [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+?\.(?:css|js)(?:\?[^"]*)?)"/g)].map((m) =>
          m[1].replaceAll('&amp;', '&'),
        ),
      )
      if (!paths.size) throw Error('Offline files missing')
      await cache.addAll([
        ...paths,
        '/icon.svg',
        '/dumbbell.svg',
        '/gym-192.png',
        '/gym-512.png',
        '/apple-touch-icon.png',
        '/manifest.webmanifest',
      ])
      await cache.put('/', home)
    })(),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith('gym-shell-') && key !== cacheName) await caches.delete(key)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener('fetch', (event) => {
  const r = event.request,
    u = new URL(r.url)
  if (
    r.method !== 'GET' ||
    u.origin !== location.origin ||
    u.pathname.startsWith('/api/') ||
    r.headers.has('RSC')
  )
    return
  if (r.mode === 'navigate' && u.pathname === '/') {
    event.respondWith(
      fetch(r)
        .then((res) => {
          if (res.status >= 500) throw Error('Unavailable')
          return res
        })
        .catch(() => caches.match('/')),
    )
  } else if (u.pathname.startsWith('/_next/static/') || /\.(svg|png|webmanifest)$/.test(u.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(cacheName)
        const hit = await cache.match(r)
        if (hit) return hit
        const response = await fetch(r)
        if (response.ok && u.pathname.startsWith('/_next/static/')) await cache.put(r, response.clone())
        return response
      })(),
    )
  }
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(self.clients.openWindow('/'))
})

self.addEventListener('push', (event) => {
  let body = 'Open Morwin Gym voor je herinneringen.'
  try {
    body = event.data.json().text || body
  } catch {}
  event.waitUntil(
    self.registration.showNotification('Morwin Gym', { body, icon: '/gym-192.png', tag: 'gym-daily' }),
  )
})
