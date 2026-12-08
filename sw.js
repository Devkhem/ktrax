const CACHE = 'ktrax-v1'

async function cacheOk(cache, url) {
  try {
    const response = await fetch(url, { cache: 'reload' })
    if (response.ok) await cache.put(url, response)
  } catch {
    // A missing file should not abort installation.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      const urls = new Set([
        './',
        './index.html',
        './manifest.webmanifest',
        './icons/icon-192.png',
        './icons/icon-512.png',
        './icons/icon-maskable-512.png',
      ])
      try {
        const listed = await fetch(new URL('precache.json', self.location), { cache: 'reload' })
        if (listed.ok) {
          const files = await listed.json()
          if (Array.isArray(files)) {
            for (const file of files) {
              if (typeof file === 'string' && !file.endsWith('sw.js')) urls.add(file)
            }
          }
        }
      } catch {
        // Dev copies of this file have no build manifest.
      }
      await Promise.all([...urls].map((url) => cacheOk(cache, new URL(url, self.location))))
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (url.pathname.endsWith('/sw.js')) return

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request)
          try {
            const cache = await caches.open(CACHE)
            await cache.put(request, fresh.clone())
            await cache.put(new URL('./index.html', self.location), fresh.clone())
          } catch {
            // Keep the network response even if the cache rejects it.
          }
          return fresh
        } catch {
          const cached = (await caches.match(request)) || (await caches.match(new URL('./index.html', self.location)))
          return cached || new Response('ออฟไลน์ และยังไม่มีสำเนาของแอป', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          })
        }
      })(),
    )
    return
  }

  event.respondWith(
    (async () => {
      const cached = await caches.match(request)
      if (cached) return cached
      try {
        const fresh = await fetch(request)
        if (fresh.ok) {
          const cache = await caches.open(CACHE)
          await cache.put(request, fresh.clone())
        }
        return fresh
      } catch {
        return cached || new Response('', { status: 504 })
      }
    })(),
  )
})
