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
  
  // Handle location update request (silent notification)
  if (data.type === 'location-update-request') {
    console.log('[SW] Location update request received');
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(function(clientList) {
          // Send message to all open tabs
          for (const client of clientList) {
            client.postMessage({
              type: 'LOCATION_UPDATE_REQUEST',
              sessionId: data.sessionId,
              urgency: data.urgency
            });
          }
          
          // If no tabs are open, show notification to wake user
          if (clientList.length === 0) {
            return self.registration.showNotification(data.title || '📍 Location Update', {
              body: data.body || 'Open Tripzi to update your location',
              icon: '/icons/icon-192x192.png',
              badge: '/icons/icon-72x72.png',
              data: data,
              requireInteraction: data.urgency === 'urgent',
              tag: 'location-update'
            });
          }
        })
    );
    return;
  }
  
  // Handle regular flight alerts
  const options = {
    body: data.body || data.message || 'New flight update',
    icon: '/icons/icon-192x192.png',
    badge: '/icons/icon-72x72.png',
    vibrate: [200, 100, 200],
    tag: data.tag || 'flight-alert',
    data: data,
    requireInteraction: data.severity === 'critical',
    actions: data.tag === 'flight-24h-checkin' && data.checkInUrl
      ? [
          { action: 'checkin', title: '✈️ Check-in' },
          { action: 'view', title: 'View Trip' }
        ]
      : [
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

  // Handle check-in action - open airline check-in URL
  if (event.action === 'checkin' && event.notification.data?.checkInUrl) {
    event.waitUntil(
      clients.openWindow(event.notification.data.checkInUrl)
    );
    return;
  }

  // Handle view action or default click
  if (event.action === 'view' || !event.action) {
    // If there's a check-in URL, open it (for 24h check-in notifications)
    if (event.notification.data?.checkInUrl && event.notification.data?.tag === 'flight-24h-checkin') {
      event.waitUntil(
        clients.openWindow(event.notification.data.checkInUrl)
      );
    } else if (event.notification.data?.bookingId) {
      // Otherwise, open the trip page with the booking
      event.waitUntil(
        clients.openWindow(`/trips/${event.notification.data.tripId || ''}`)
      );
    } else {
      // Fallback to homepage
      event.waitUntil(
        clients.openWindow('/')
      );
    }
  }
});