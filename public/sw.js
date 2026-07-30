// Service Worker בסיסי — מאפשר התקנה כ-PWA ומטמון של קליפת האפליקציה.
const CACHE = 'voice-reminders-v1';
const ASSETS = ['/', '/index.html', '/styles.css', '/app.js', '/manifest.webmanifest', '/icons/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // לא ממטמנים קריאות API — הן חייבות להגיע לשרת
  if (request.method !== 'GET' || new URL(request.url).pathname.startsWith('/api') || new URL(request.url).pathname.startsWith('/auth')) {
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => cached || fetch(request))
  );
});
