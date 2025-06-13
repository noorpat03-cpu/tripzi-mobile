// Enhanced Service Worker for Purvice with Fallback Support
const CACHE_NAME = 'purvice-v2-' + Date.now();
const FALLBACK_PAGE = '/fallback.html';

const urlsToCache = [
  '/',
  '/fallback.html',
  '/diagnostic.html', 
  '/manifest.json',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png'
];

let appLoadFailures = 0;
const MAX_FAILURES = 2;

// Install event - cache resources including fallback
self.addEventListener('install', function(event) {
  console.log('Service Worker installing with fallback support...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function(cache) {
        console.log('Caching essential resources including fallback');
        return cache.addAll(urlsToCache);
      })
  );
  self.skipWaiting();
});

// Activate event - clean old caches
self.addEventListener('activate', function(event) {
  console.log('Service Worker activating...');
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Enhanced fetch handler with intelligent fallback
self.addEventListener('fetch', function(event) {
  const request = event.request;
  
  // Handle navigation requests (page loads)
  if (request.mode === 'navigate' && request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then(function(response) {
          if (response.ok) {
            // Reset failure counter on successful load
            appLoadFailures = 0;
            return response;
          }
          throw new Error('Main app response not ok: ' + response.status);
        })
        .catch(function(error) {
          console.warn('Main app loading failed:', error);
          appLoadFailures++;
          
          // If multiple failures, serve fallback immediately
          if (appLoadFailures >= MAX_FAILURES) {
            console.log('Serving fallback due to repeated failures');
            return caches.match(FALLBACK_PAGE);
          }
          
          // Try cached version first, then fallback
          return caches.match(request)
            .then(function(cachedResponse) {
              if (cachedResponse) {
                return cachedResponse;
              }
              console.log('No cached version, serving fallback');
              return caches.match(FALLBACK_PAGE);
            });
        })
    );
    return;
  }
  
  // Handle API requests - always try network, return error on failure
  if (request.url.includes('/api/')) {
    event.respondWith(
      fetch(request)
        .catch(function(error) {
          console.warn('API request failed:', error);
          return new Response(
            JSON.stringify({ 
              error: 'Network error', 
              offline: true,
              message: 'Please check your connection'
            }),
            { 
              status: 503, 
              headers: { 'Content-Type': 'application/json' }
            }
          );
        })
    );
    return;
  }
  
  // Skip caching for development files
  if (request.url.includes('hot-update') || 
      request.url.includes('@vite') ||
      request.method !== 'GET') {
    event.respondWith(fetch(request));
    return;
  }
  
  // Handle static assets with fallback
  event.respondWith(
    fetch(request)
      .then(function(response) {
        // Cache successful responses
        if (response.ok) {
          const responseClone = response.clone();
          caches.open(CACHE_NAME)
            .then(function(cache) {
              cache.put(request, responseClone);
            });
        }
        return response;
      })
      .catch(function(error) {
        console.warn('Asset loading failed:', error);
        
        // Try cache first
        return caches.match(request)
          .then(function(cachedResponse) {
            if (cachedResponse) {
              return cachedResponse;
            }
            
            // For critical JS/CSS failures, serve fallback page
            if (request.url.includes('.js') || 
                request.url.includes('.css') || 
                request.url.includes('.tsx')) {
              console.log('Critical asset failed, serving fallback');
              return caches.match(FALLBACK_PAGE);
            }
            
            // For other assets, throw the error
            throw error;
          });
      })
  );
});

// Enhanced message handling
self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    console.log('Clearing all caches...');
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          return caches.delete(cacheName);
        })
      );
    }).then(function() {
      // Reset failure counter
      appLoadFailures = 0;
      
      // Notify all clients
      self.clients.matchAll().then(function(clients) {
        clients.forEach(function(client) {
          client.postMessage({
            type: 'CACHE_CLEARED',
            timestamp: new Date().toISOString()
          });
        });
      });
    });
  }
  
  if (event.data && event.data.type === 'GET_STATUS') {
    event.ports[0].postMessage({
      failures: appLoadFailures,
      cacheReady: true,
      version: CACHE_NAME,
      fallbackAvailable: true
    });
  }
  
  if (event.data && event.data.type === 'FORCE_FALLBACK') {
    appLoadFailures = MAX_FAILURES;
    console.log('Forced fallback mode activated');
  }
});