const cacheName = 'laserverse-v1'
const files = [
  './',
  './index.html',
  './style.css',
  './manifest.webmanifest',
  './main.mjs',
  './camera.mjs',
  './game.mjs',
  './tracking.mjs',
  ...[
    '192.png',
    '512.png',
    'arena.webp',
    'rush.webp',
    'sheet.webp',
    'arcade.mp3',
    'exo-2.woff2',
    'space-grotesk.woff2',
    'orbitron.woff2',
  ].map((s) => './assets/' + s),
]
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  )
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((n) => n.startsWith('laserverse-') && n !== cacheName)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
self.onfetch = (e) => {
  if (e.request.method !== 'GET') return
  e.respondWith(
    caches.match(e.request).then(async (r) => {
      if (!r) return fetch(e.request)
      const range = e.request.headers.get('range')?.match(/^bytes=(\d+)-(\d*)$/)
      if (!range) return r
      const b = await r.blob(),
        a = +range[1],
        end = Math.min(b.size - 1, range[2] ? +range[2] : b.size - 1)
      return new Response(b.slice(a, end + 1, b.type), {
        status: 206,
        headers: {
          'Content-Range': 'bytes ' + a + '-' + end + '/' + b.size,
          'Content-Length': end - a + 1,
          'Content-Type': b.type,
        },
      })
    }),
  )
}
