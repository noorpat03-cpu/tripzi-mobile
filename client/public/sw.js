const CACHE_NAME = 'purvice-v3';

self.addEventListener('install', function(event) {
  console.log('[SW] Service worker installing...');
  // Skip waiting to immediately take control
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  console.log('[SW] Service worker activating...');
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      // Take control of all pages immediately
      return clients.claim();
    })
  );
});

self.addEventListener('fetch', function(event) {
  // Network-first strategy for better reliability
  event.respondWith(
    fetch(event.request)
      .then(function(response) {
        // Cache successful responses for future use
        if (response.status === 200) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(function(cache) {
            cache.put(event.request, responseClone);
          });
        }
        return response;
      })
      .catch(function() {
        // Fallback to cache if network fails
        return caches.match(event.request);
      })
  );
});

// Push notification handler
self.addEventListener('push', function(event) {
  console.log('[SW] Push notification received:', event);
  
  if (!event.data) {
    return;
  }

  const data = event.data.json();
  const options = {
    body: data.body || data.message || 'New flight update',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'flight-alert',
    data: data,
    requireInteraction: data.severity === 'critical',
    actions: [
      { action: 'view', title: 'View Details' },
      { action: 'dismiss', title: 'Dismiss' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'Flight Alert', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', function(event) {
  console.log('[SW] Notification clicked:', event);
  
  event.notification.close();

  if (event.action === 'view') {
    // Open the app to view details
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});