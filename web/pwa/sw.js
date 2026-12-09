// Sewalah service worker. Pages: network first, cached copy when offline.
// Scripts too, so a page and its code always match after an update.
// Pictures and fonts: cached copy at once, refreshed in the background.
// Supabase and other sites are never cached.
const CACHE = 'sewalah-__VERSION__';

self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['Komuniti.html', 'Masuk.html', 'data.js', 'fx.js', 'runtime.js', 'config.js']).catch(() => {}))); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline</title>'
  + '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif;background:#F4F6F3;color:#0F1B1E;text-align:center;padding:24px">'
  + '<div><h1 style="font-size:22px">You are offline</h1><p style="color:#5A686B">Check your connection, then try again.</p>'
  + '<button onclick="location.reload()" style="height:48px;padding:0 22px;border:0;border-radius:12px;background:#FF6B4A;color:#2A0D06;font-weight:700;font-size:16px">Try again</button></div></body>';

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate' || /\.(js|css|webmanifest)$/.test(url.pathname)) {
    // no-cache: always ask the server (a cheap 304 when nothing changed), never the browser's 10-minute copy.
    const net = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' });
    e.respondWith(net.then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }) : Response.error()))));
    return;
  }
  e.respondWith(caches.open(CACHE).then((c) => c.match(req).then((hit) => {
    const fresh = fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || fresh;
  })));
});
