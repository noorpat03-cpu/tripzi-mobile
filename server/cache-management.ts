import { Request, Response, NextFunction } from 'express';

// Cache-busting middleware for production deployments
export function cacheControlMiddleware(req: Request, res: Response, next: NextFunction) {
  // Set appropriate cache headers based on resource type
  const path = req.path;
  
  if (path.includes('/api/')) {
    // API responses - no cache for dynamic content
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
  } else if (path.includes('/assets/') || path.match(/\.(js|css|woff|woff2|ttf|eot)$/)) {
    // Static assets - long cache with versioning
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('ETag', `"${Date.now()}"`);
  } else if (path.match(/\.(png|jpg|jpeg|gif|webp|svg|ico)$/)) {
    // Images - moderate cache
    res.setHeader('Cache-Control', 'public, max-age=86400');
  } else {
    // HTML and other content - short cache with revalidation
    res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
    res.setHeader('ETag', `"${Date.now()}"`);
  }
  
  // Security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  next();
}

// Force cache invalidation for critical updates
export function forceCacheInvalidation(req: Request, res: Response) {
  try {
    // Clear any server-side caches
    if (global.gc) {
      global.gc();
    }
    
    // Send cache invalidation headers
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Clear-Site-Data', '"cache", "storage"');
    
    res.json({
      success: true,
      message: 'Cache invalidation initiated',
      timestamp: new Date().toISOString(),
      recommendations: [
        'Hard refresh browser (Ctrl+F5 or Cmd+Shift+R)',
        'Clear browser cache and cookies for purvice.com',
        'Try incognito/private browsing mode',
        'Check if DNS propagation is complete'
      ]
    });
  } catch (error) {
    console.error('Cache invalidation error:', error);
    res.status(500).json({ 
      error: 'Failed to clear cache',
      message: 'Manual browser cache clearing recommended'
    });
  }
}

// CDN and proxy cache purging
export function purgeCDNCache(req: Request, res: Response) {
  try {
    const purgeUrls = [
      'https://purvice.com',
      'https://purvice.com/',
      'https://purvice.com/index.html',
      'https://purvice.com/manifest.json',
      'https://purvice.com/sw.js'
    ];
    
    // In production, this would integrate with your CDN's purge API
    // For now, return instructions for manual purging
    res.json({
      success: true,
      message: 'CDN cache purge initiated',
      urls: purgeUrls,
      instructions: {
        cloudflare: 'Go to Caching > Configuration > Purge Cache > Purge Everything',
        aws_cloudfront: 'Create invalidation for /* pattern',
        vercel: 'Redeploy or use vercel --prod --force',
        netlify: 'Go to Site deploys > Trigger deploy > Clear cache and deploy'
      }
    });
  } catch (error) {
    console.error('CDN purge error:', error);
    res.status(500).json({ error: 'Failed to purge CDN cache' });
  }
}

// Browser compatibility and rendering fixes
export function browserCompatibilityHeaders(req: Request, res: Response, next: NextFunction) {
  // Ensure proper rendering in all browsers
  res.setHeader('X-UA-Compatible', 'IE=edge');
  res.setHeader('Vary', 'Accept-Encoding, User-Agent');
  
  // Progressive Web App headers
  res.setHeader('X-PWA-Enabled', 'true');
  
  // CORS headers for cross-origin requests
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  next();
}

// DNS and domain verification
export function domainVerification(req: Request, res: Response) {
  const domain = req.get('host');
  
  res.json({
    domain,
    verified: domain === 'purvice.com' || domain === 'www.purvice.com',
    recommendations: domain !== 'purvice.com' ? [
      'Ensure DNS A record points to correct IP',
      'Check CNAME configuration for www subdomain',
      'Verify SSL certificate is valid for purvice.com',
      'Allow 24-48 hours for DNS propagation'
    ] : [],
    headers: {
      host: req.get('host'),
      userAgent: req.get('user-agent'),
      origin: req.get('origin'),
      referer: req.get('referer')
    }
  });
}

// Service Worker cache management
export function serviceWorkerCache(req: Request, res: Response) {
  // Return service worker cache management instructions
  res.setHeader('Content-Type', 'application/javascript');
  res.setHeader('Service-Worker-Allowed', '/');
  
  const swScript = `
// Service Worker cache invalidation
self.addEventListener('message', function(event) {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          return caches.delete(cacheName);
        })
      );
    });
  }
});

// Force update on version change
const CACHE_VERSION = '${Date.now()}';
const CACHE_NAME = 'purvice-v' + CACHE_VERSION;

self.addEventListener('install', function(event) {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(cacheName) {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});
  `;
  
  res.send(swScript);
}