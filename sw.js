// Service Worker: speichert die App für den Offline-Betrieb und nimmt geteilte PDFs an
const CACHE = 'dienstplan-20261218084234';
const SHARE_CACHE = 'dienstplan-share';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== SHARE_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Android: "Teilen → Dienstplan" schickt die PDF hierher. Sie wird nur lokal zwischengespeichert
  // und beim Öffnen der App sofort eingelesen und gelöscht – nichts verlässt das Gerät.
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')){
    e.respondWith((async () => {
      try {
        const fd = await e.request.formData();
        const c = await caches.open(SHARE_CACHE);
        let i = 0;
        for (const f of fd.getAll('pdf')){
          if (f && f.size) await c.put(new Request(new URL(`./shared/${i++}-${encodeURIComponent(f.name || 'dienstplan.pdf')}`, self.registration.scope)), new Response(f));
        }
      } catch (err) {}
      return Response.redirect(new URL('./index.html?shared=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET') return;
  // Netzwerk zuerst (für Updates), bei Offline aus dem Cache
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && url.origin === location.origin) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(r => r || caches.match('./index.html')))
  );
});
