// MEMEMAN Surfer service worker v55 — offline after first load.
// Navigation: network-first (fresh game when online, cache when offline).
// Same-origin assets: stale-while-revalidate. Cross-origin (DexScreener
// price, fonts) always goes to network so the live price stays live.
var CACHE = 'mm-surfer-v65';
var CORE = ['./', 'index.html', 'manifest.webmanifest',
  'assets/coin.png', 'assets/poster.jpg', 'assets/back1.png', 'assets/back2.png',
  'assets/neon-runner.glb', 'assets/icon-192.png', 'assets/icon-512.png',
  'assets/icon-maskable-512.png', 'assets/apple-touch-icon.png'];
var CDN = ['https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://unpkg.com/three@0.128.0/examples/js/loaders/GLTFLoader.js'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(CORE).then(function () {
      // Best-effort CDN precache (opaque responses); game still installs if these fail.
      return Promise.all(CDN.map(function (u) {
        return fetch(u, { mode: 'no-cors' }).then(function (r) { return c.put(u, r); }).catch(function () {});
      }));
    });
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(function (r) {
      var copy = r.clone();
      caches.open(CACHE).then(function (c) { c.put('index.html', copy); });
      return r;
    }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  if (url.origin === self.location.origin) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(req).then(function (r) {
        if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
        return r;
      }).catch(function () { return hit; });
      return hit || net;
    }));
    return;
  }
  // CDN engine scripts: cache-first so offline play works; everything else
  // (DexScreener live price, Google Fonts) goes straight to the network.
  if (CDN.indexOf(req.url) >= 0) {
    e.respondWith(caches.match(req).then(function (hit) { return hit || fetch(req); }));
  }
});
