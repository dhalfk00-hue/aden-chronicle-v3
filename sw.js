// 아덴 크로니클 v3 — serves the game files unpacked into Cache Storage by the loader (index.html)
var CACHE_PREFIX = 'aden-game-';
self.addEventListener('install', function (e) { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function mime(p) {
  var ext = p.split('.').pop().toLowerCase();
  return { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', webp: 'image/webp', ogg: 'audio/ogg', ttf: 'font/ttf', txt: 'text/plain; charset=utf-8' }[ext] || 'application/octet-stream';
}

async function gameCache() {
  var keys = await caches.keys();
  var g = keys.filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0; });
  return g.length ? caches.open(g[g.length - 1]) : null;
}

async function ranged(resp, rangeHeader, path) {
  var buf = await resp.arrayBuffer();
  var m = /bytes=(\d*)-(\d*)/.exec(rangeHeader || '');
  var size = buf.byteLength;
  var start = m && m[1] !== '' ? parseInt(m[1], 10) : 0;
  var end = m && m[2] !== '' ? parseInt(m[2], 10) : size - 1;
  if (m && m[1] === '' && m[2] !== '') { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
  if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
  end = Math.min(end, size - 1);
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': mime(path), 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var scope = new URL(self.registration.scope);
  if (url.pathname.indexOf(scope.pathname) !== 0) return;
  event.respondWith((async function () {
    var cache = await gameCache();
    if (!cache) return fetch(req);
    var ready = await cache.match(scope.href + '__aden_ready__');
    if (!ready) return fetch(req);
    var path = url.pathname;
    var isNav = req.mode === 'navigate';
    var lookup = url.origin + path;
    if (isNav && (path === scope.pathname || path === scope.pathname + 'index.html')) lookup = scope.href + 'index.html';
    var hit = await cache.match(lookup);
    if (!hit) {
      if (isNav) return fetch(req);
      return fetch(req);
    }
    var range = req.headers.get('range');
    if (range) return ranged(hit, range, path);
    return hit;
  })());
});
