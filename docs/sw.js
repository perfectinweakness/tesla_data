const CACHE = 'pdf-reader-v5';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL); }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  if (e.request.method !== 'GET') return;
  // The Kokoro voice model is large and cached by the ML library itself —
  // keep it out of the app shell cache.
  var host = new URL(e.request.url).hostname;
  if (host.indexOf('huggingface') !== -1 || host === 'cdn-lfs.huggingface.co' || host === 'cdn-lfs-us-1.huggingface.co') return;
  e.respondWith(
    fetch(e.request).then(function(r){
      const copy = r.clone();
      caches.open(CACHE).then(function(c){ c.put(e.request, copy); });
      return r;
    }).catch(function(){ return caches.match(e.request); })
  );
});
