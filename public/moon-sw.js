/* Network-only worker so installed apps pick up each deploy.
   Do not cache HTML, API responses, photos, or chat data. */
const SW_BUILD = '20261231-autoupdate';

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Cross-origin fonts/CSS must stay on the browser path. Intercepting them
  // turns the request into connect-src, which blocks Google Fonts.
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request, { cache: 'no-store' }));
});
