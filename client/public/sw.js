const CACHE_NAME = 'purvice-v5'; // Bumped for 24h activation push + silent 5-min pings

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

// ============================================
// PERIODIC BACKGROUND SYNC FOR LOCATION UPDATES
// ============================================
// Runs every 5-10 minutes (browser decides based on battery/connectivity)
// Automatically sends location without user interaction
// NOTE: Uses 'periodicsync' event (NOT 'sync') for Periodic Background Sync API
self.addEventListener('periodicsync', function(event) {
  console.log('[SW] Periodic background sync event:', event.tag);
  
  if (event.tag === 'periodic-location-update') {
    event.waitUntil(performPeriodicLocationUpdate());
  }
});

// Also handle one-off Background Sync (fallback for browsers without periodic sync)
self.addEventListener('sync', function(event) {
  console.log('[SW] One-off sync event:', event.tag);
  
  if (event.tag === 'location-update-oneoff') {
    event.waitUntil(performPeriodicLocationUpdate());
  }
});

async function performPeriodicLocationUpdate() {
  try {
    console.log('[SW-PeriodicSync] Starting periodic location update...');
    
    // Get all open clients (foreground or background)
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    
    if (clients.length === 0) {
      console.log('[SW-PeriodicSync] No clients found, skipping update');
      return;
    }
    
    // Request location update from all open clients
    let messagesSent = 0;
    for (const client of clients) {
      try {
        client.postMessage({
          type: 'PERIODIC_LOCATION_SYNC_REQUEST',
          reason: 'background_sync',
          timestamp: new Date().toISOString()
        });
        messagesSent++;
      } catch (error) {
        console.error('[SW-PeriodicSync] Failed to message client:', error);
      }
    }
    
    console.log(`[SW-PeriodicSync] ✅ Periodic sync complete - messaged ${messagesSent} client(s)`);
  } catch (error) {
    console.error('[SW-PeriodicSync] ❌ Error during periodic sync:', error);
  }
}

// Push notification handler
self.addEventListener('push', function(event) {
  console.log('[SW] Push notification received:', event);
  
  if (!event.data) {
    return;
  }

  let data;
  try {
    data = event.data.json();
  } catch (e) {
    console.error('[SW] Failed to parse push data:', e);
    return;
  }
  
  // Handle LOCATION_ACTIVATION - 24-hour activation push to wake everyone up
  // This ALWAYS shows a notification to remind users to open the app
  if (data.type === 'LOCATION_ACTIVATION') {
    console.log('[SW] LOCATION_ACTIVATION received (24h wake-up):', data);
    event.waitUntil(
      self.registration.showNotification(
        data.title || '📍 Location Sharing Active', 
        {
          body: data.body || 'Your location is being shared. Tap to open.',
          icon: '/icons/icon-192x192.png',
          badge: '/icons/icon-72x72.png',
          data: {
            ...data,
            action: 'open_location_sharing'
          },
          requireInteraction: false,
          tag: `location-activation-${data.sessionId}`,
          vibrate: [100, 50, 100] // Brief vibration to get attention
        }
      )
    );
    return;
  }
  
  // Handle LOCATION_PING - peer-to-peer location update request
  // This is triggered when another participant in the session requests location updates
  if (data.type === 'LOCATION_PING') {
    console.log('[SW] LOCATION_PING received from peer:', data);
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(function(clientList) {
          let messageSent = false;
          
          // Send message to all open tabs/windows
          for (const client of clientList) {
            client.postMessage({
              type: 'LOCATION_UPDATE_REQUEST',
              sessionId: data.sessionId,
              tripId: data.tripId,
              journeyId: data.journeyId,
              contextType: data.contextType,
              triggerUserId: data.triggerUserId,
              triggerUserName: data.triggerUserName,
              urgency: 'peer_ping',
              silent: true // Don't show toast, just update
            });
            messageSent = true;
          }
          
          // If tab is open (even in background), the message will wake it
          if (messageSent) {
            console.log('[SW] LOCATION_PING forwarded to', clientList.length, 'client(s)');
            return Promise.resolve();
          }
          
          // For silent auto-pings (from 5-min cron), DON'T show any notification
          // The update will happen when user opens the app next
          if (data.silent === true) {
            console.log('[SW] Silent auto-ping - no notification shown (app not open)');
            return Promise.resolve();
          }
          
          // Only show notification for NON-silent pings (user-initiated peer requests)
          // when NO clients are open at all
          return self.registration.showNotification(
            data.title || '📍 Location Update', 
            {
              body: data.body || `${data.triggerUserName || 'Someone'} is checking everyone's location`,
              icon: '/icons/icon-192x192.png',
              badge: '/icons/icon-72x72.png',
              data: {
                ...data,
                action: 'open_location_sharing'
              },
              requireInteraction: false,
              tag: `location-ping-${data.sessionId || data.tripId || data.journeyId}`,
              silent: true // Don't vibrate/sound for passive pings
            }
          );
        })
    );
    return;
  }
  
  // Handle location update request (staleness monitor - more urgent)
  if (data.type === 'location-update-request') {
    console.log('[SW] Location update request received (staleness check)');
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

  // Handle location sharing notification click
  if (event.notification.data?.action === 'open_location_sharing' || 
      event.notification.data?.type === 'LOCATION_ACTIVATION' ||
      event.notification.data?.type === 'LOCATION_PING' ||
      event.notification.data?.type === 'location-update-request' ||
      event.notification.data?.type === 'location_refresh_request') {
    
    const data = event.notification.data;
    let url = '/location-sharing';
    
    // Build URL with session context
    if (data.sessionId) {
      url = `/location-sharing?session=${data.sessionId}`;
    } else if (data.tripId) {
      url = `/location-sharing?trip=${data.tripId}`;
    } else if (data.journeyId) {
      url = `/location-sharing?journey=${data.journeyId}`;
    }
    
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(function(clientList) {
          // Check if location-sharing page is already open
          for (const client of clientList) {
            if (client.url.includes('/location-sharing') || client.url.includes('/location-map')) {
              // Focus existing tab and send update request
              client.postMessage({
                type: 'LOCATION_UPDATE_REQUEST',
                sessionId: data.sessionId,
                tripId: data.tripId,
                journeyId: data.journeyId,
                urgency: 'user_click'
              });
              return client.focus();
            }
          }
          
          // Open new tab with auto-share parameter
          const separator = url.includes('?') ? '&' : '?';
          return clients.openWindow(url + separator + 'autoShare=true');
        })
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
