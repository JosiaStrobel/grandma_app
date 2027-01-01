// Hält die Seite offline verfügbar. Die Tondateien liegen getrennt davon in der Datenbank der Seite.
const LAGER = 'bibel-hoeren-v1';
self.addEventListener('install', e => {
  e.waitUntil(caches.open(LAGER).then(c => c.addAll(['./', 'icon.png'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // Erst das Netz (damit Änderungen ankommen), ohne Netz die gespeicherte Fassung.
  e.respondWith(
    fetch(e.request, {signal: AbortSignal.timeout(4000)}).then(r => {
      if (r.ok) { const k = r.clone(); caches.open(LAGER).then(c => c.put(e.request, k)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error())))
  );
});
