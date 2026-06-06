const CACHE_NAME = 'jbs100-v1';

// App shell files to cache for offline use
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/app.html',
  '/css/main.css',
  '/css/components.css',
  '/css/dashboard.css',
  '/js/db.js',
  '/js/firebase.js',
  '/js/auth.js',
  '/js/members.js',
  '/js/savings.js',
  '/js/loans.js',
  '/js/collateral.js',
  '/js/expenses.js',
  '/js/collection.js',
  '/js/reports.js',
  '/js/settings.js',
  '/js/app.js',
  '/manifest.json'
];

// Install event - cache assets
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[ServiceWorker] Caching app shell');
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME) {
            console.log('[ServiceWorker] Removing old cache', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch event - Network first for API/Firebase, Cache first for static assets
self.addEventListener('fetch', event => {
  // Skip cross-origin requests, like those for Firebase, Google Fonts, CDN scripts
  if (!event.request.url.startsWith(self.location.origin)) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        // Return from cache, but update it in the background
        fetch(event.request).then(response => {
          if (response && response.status === 200) {
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, response);
            });
          }
        }).catch(() => {});
        return cachedResponse;
      }

      // Not in cache, try network
      return fetch(event.request).then(response => {
        // Don't cache if not a valid response
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }

        // Clone the response and cache it
        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseToCache);
        });

        return response;
      }).catch(() => {
        // If both cache and network fail, and it's a navigation request, show app.html
        if (event.request.mode === 'navigate') {
          return caches.match('/app.html');
        }
      });
    })
  );
});
