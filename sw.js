var CACHE = 'mis-gastos-v22';
var FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
// Librería de Supabase (versión fija, ver index.html): se guarda para que la app
// pueda arrancar sin conexión. Si cambia la versión en index.html, cambiarla aquí.
var SUPABASE_JS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return Promise.all(FILES.map(function (f) {
        return c.add(f).catch(function () {});
      }).concat([c.add(new Request(SUPABASE_JS, { mode: 'cors' })).catch(function () {})]));
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  // supabase-js: como la versión es fija, primero la caché y si no, la red
  if (e.request.url === SUPABASE_JS) {
    e.respondWith(caches.match(SUPABASE_JS).then(function (hit) {
      return hit || fetch(e.request).then(function (res) {
        if (res && res.ok) { var copia = res.clone(); caches.open(CACHE).then(function (c) { c.put(SUPABASE_JS, copia); }); }
        return res;
      });
    }));
    return;
  }
  if (url.hostname === 'api.anthropic.com' || url.hostname.indexOf('googleapis.com') > -1 || url.hostname.indexOf('gstatic.com') > -1 || url.hostname.indexOf('supabase.co') > -1 || url.hostname.indexOf('jsdelivr.net') > -1) return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      if (res && res.status === 200 && res.type === 'basic') {
        var clone = res.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, clone); });
      }
      return res;
    }).catch(function () {
      return caches.match(e.request);
    })
  );
});
