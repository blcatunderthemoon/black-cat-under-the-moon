/* Network-only worker so Android Chrome can offer install.
   Do not cache HTML, API responses, photos, or chat data. */
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Cross-origin fonts/CSS must stay on the browser path. Intercepting them
  // turns the request into connect-src, which blocks Google Fonts.
  if (new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request, { cache: 'no-store' }));
});
