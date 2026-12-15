const CACHE_NAME = 'star-finder-v12';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/styles.css',
  './js/app.js',
  './js/astronomy.js',
  './js/sensors.js',
  './js/renderer.js',
  './js/planet-webgl.js',
  './js/orbital-intel.js',
  './js/live-imagery.js',
  './js/space-travel.js',
  './js/data/stars.js',
  './js/data/constellations.js',
  './js/data/background-stars.js',
  './js/data/cosmos.js',
  './js/data/landmarks.js',
  './textures/sun.jpg',
  './textures/mercury.jpg',
  './textures/venus.jpg',
  './textures/earth.jpg',
  './textures/earth_night.jpg',
  './textures/moon.jpg',
  './textures/mars.jpg',
  './textures/jupiter.jpg',
  './textures/saturn.jpg',
  './textures/uranus.jpg',
  './textures/neptune.jpg',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  // Let live third-party space feeds (NASA, EUMETSAT, JMA/NICT, NOAA, WhereTheISS, TLE/CelesTrak) hit network directly
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      const networkFetch = fetch(event.request)
        .then(res => {
          if (res && res.status === 200 && res.type === 'basic') {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
