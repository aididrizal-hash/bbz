/* Offline support. Serves from cache first and refreshes the game's own files in the
 * background, so a redeploy shows up on the next launch. Bump VERSION to force a clean cache. */
const VERSION = 'bbz-v8';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';
const CORE = ['./', './styles.css', './menuData.js', './upgrades.js', './trophies.js', './decor.js', './opener.js', './openerItems.js', './install.js', './game.js', './manifest.json',
  './assets/logo.png', './assets/drip.png', './assets/zatil.jpg', './assets/zatil-face.jpg', './assets/aidid.jpg', './assets/aidid-zatil.jpg',
  './assets/icon-180.png', './assets/icon-192.png', './assets/icon-512.png', './assets/icon-maskable-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION)
    .then((c) => Promise.all([c.addAll(CORE.map((u) => new Request(u, { cache: 'reload' }))), c.add(new Request(THREE_URL, { mode: 'cors' }))]))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bbz-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e, url = new URL(request.url), own = url.origin === location.origin;
  if (request.method !== 'GET' || !(own || url.pathname.includes('/three@'))) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(request, { ignoreSearch: own, ignoreVary: true }) || (request.mode === 'navigate' && await cache.match('./'));
    if (hit && !own) return hit; // the pinned Three.js build never changes
    const net = fetch(request).then((r) => { if (r.ok) cache.put(own ? url.origin + url.pathname : request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
