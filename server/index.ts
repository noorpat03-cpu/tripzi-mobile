import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { authenticDailyMarketingReporter } from "./authentic-daily-report";
import { marketingDailyAutomation } from "./marketing-daily-automation";
import { flightMonitoringCron } from "./flight-monitoring-cron";
import { visaRefreshCron } from "./visa-refresh-cron";
import { locationCleanupCron } from "./location-cleanup-cron";
import { systemMonitor } from "./system-monitor";
import { logProviderStatus, validateProviderEnvironment, getSetupRecommendations } from "./env-validation";
import { clearAllUnsplashCaches, clearCityPOICache } from "./providers/poi";
import path from "path";

const app = express();
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: false, limit: '5mb' }));

// Serve static files from server/public directory (receipts, etc.)
app.use(express.static(path.join(import.meta.dirname, 'public')));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      // Track performance metrics for system monitoring
      const isError = res.statusCode >= 400;
      systemMonitor.recordRequest(duration, isError);
      
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  // Admin endpoint to clear POI cache for testing (secured)
  app.post('/admin/clear-poi-cache', (req, res) => {
    try {
      // Security: Require admin key
      const adminKey = req.headers['x-admin-key'] || req.body.adminKey;
      const expectedKey = process.env.ADMIN_SECRET || 'dev-admin-secret-change-me';
      
      if (adminKey !== expectedKey) {
        return res.status(401).json({ success: false, error: 'Unauthorized: Invalid admin key' });
      }
      
      const { cityName, cityId } = req.body;
      
      if (cityName && cityId) {
        // Clear specific city cache
        clearCityPOICache(cityName, parseInt(cityId));
        res.json({ success: true, message: `Cleared POI cache for ${cityName} (ID: ${cityId})` });
      } else {
        // Clear all POI cache
        clearAllUnsplashCaches();
        res.json({ success: true, message: 'Cleared all POI and image caches' });
      }
    } catch (error) {
      console.error('[Admin] Error clearing POI cache:', error);
      res.status(500).json({ success: false, error: 'Failed to clear cache' });
    }
  });

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // Initialize WebSocket server for location sharing BEFORE Vite
  // This prevents WebSocket path conflicts with Vite's HMR
  const { locationWebSocketServer } = await import("./location-websocket-server");
  await locationWebSocketServer.initialize(server);

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  console.log('[DEBUG] Environment:', app.get("env"));
  if (app.get("env") === "development") {
    console.log('[DEBUG] Setting up Vite...');
    await setupVite(app, server);
    console.log('[DEBUG] Vite setup complete');
  } else {
    serveStatic(app);
  }
  
  // ALWAYS serve the app on port 5000
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = 5000;
  server.listen(port, "0.0.0.0", async () => {
    log(`serving on port ${port}`);
    
    // Start authentic daily status reporting
    authenticDailyMarketingReporter.startDailyReporting();
    log('Authentic daily status reporting system activated');
    
    // Start marketing progress automation
    marketingDailyAutomation.startDailyReporting();
    log('Marketing progress automation activated');
    
    // Start flight monitoring cron job
    flightMonitoringCron.start();
    log('Flight monitoring system activated');
    
    // Start flight tracking reconciliation service (safety net for orphaned flights)
    const { flightReconciliationService } = await import("./flight-reconciliation-cron");
    flightReconciliationService.start();
    log('🔄 Flight tracking reconciliation service activated (scans every 5 minutes)');
    
    // Start production health monitoring and alerting (every 5 minutes)
    const { productionMonitoringCron } = await import("./production-monitoring-cron");
    productionMonitoringCron.start();
    log('✅ Production monitoring activated (health checks every 5 minutes, email alerts enabled)');
    
    // Start database connection warmup to prevent Neon serverless cold starts
    const { startDatabaseWarmup } = await import("./db");
    startDatabaseWarmup();
    log('✅ Database warmup activated (prevents serverless cold starts)');
    
    // Initialize real-time FlightWatch service for immediate arrival notifications
    const { flightWatchService } = await import("./flight-watch.service");
    await flightWatchService.initialize();
    log('✈️ Real-time FlightWatch service activated (15-20 sec polling)');
    
    // Periodic check for new flights and cleanup (every 5 minutes)
    setInterval(async () => {
      await flightWatchService.checkForNewFlights();
      await flightWatchService.cleanup();
    }, 5 * 60 * 1000);
    
    // Start Rachel's proactive journey monitoring
    const { startJourneyMonitoring } = await import("./journey-monitoring-cron");
    startJourneyMonitoring();
    log('🗺️ Rachel proactive journey monitoring activated');
    
    // Start visa refresh cron job
    visaRefreshCron.start();
    log('Visa data refresh system activated');
    
    // Initialize Rachel's shared knowledge store with curated visa rules
    const { knowledgeStore } = await import("./knowledge-store");
    knowledgeStore.seedCuratedVisaRules().then(() => {
      log('📚 Rachel Knowledge Store: Seeded with curated visa rules');
    }).catch((err) => {
      console.error('📚 Knowledge Store seeding failed:', err);
    });
    
    // Start airport data refresh cron job
    const { airportRefreshCron } = await import("./airport-refresh-cron");
    airportRefreshCron.start();
    log('Airport data refresh system activated (29k+ airports, updates weekly)');
    
    // Start location history cleanup cron job (GDPR compliance)
    locationCleanupCron.start();
    log('Location history cleanup system activated (30-day retention)');
    
    // Start location auto-ping cron (automatic 24-hour background updates)
    const { locationAutoPingCron } = await import("./location-auto-ping-cron");
    locationAutoPingCron.start();
    log('📍 Location auto-ping system activated (ensures 24-hour sessions get automatic updates)');
    
    // Start location staleness monitoring (checks every 2 minutes)
    const { LocationStalenessMonitor } = await import("./location-staleness-monitor");
    setInterval(async () => {
      try {
        await LocationStalenessMonitor.runStalenessCheck();
      } catch (error) {
        console.error('[Cron] Location staleness check failed:', error);
      }
    }, 2 * 60 * 1000); // Every 2 minutes
    log('🔔 Location staleness monitoring system activated (checks every 2 minutes)');
    
    // Initialize Gmail Watch Service (Google Cloud Pub/Sub push notifications)
    const { gmailWatchService } = await import("./gmail-watch-service");
    const { googleCloudOAuth } = await import("./google-cloud-oauth");
    const { gmailPollingCron } = await import("./gmail-polling-cron");
    const { gmailTokenKeepaliveCron } = await import("./gmail-token-keepalive-cron");
    
    if (googleCloudOAuth.isConfigured()) {
      log('📧 Gmail API: OAuth configured, setting up watch...');
      await gmailWatchService.setupWatch();
      gmailWatchService.startAutoRenewal();
      log('✅ Gmail Watch: Real-time push notifications active');
      
      // Also start polling as backup (every 5 minutes)
      gmailPollingCron.start();
      log('✅ Gmail Polling: Backup polling system active (every 5 minutes)');
      
      // Start token keepalive to prevent expiration (every 3 days)
      gmailTokenKeepaliveCron.start();
      log('✅ Gmail Token Keepalive: Preventing token expiration (runs every 3 days)');
    } else {
      log('⚠️ Gmail API: Not configured. Visit /api/gmail/oauth/authorize to set up.');
      log('   Required secrets: GOOGLE_CLOUD_CLIENT_ID, GOOGLE_CLOUD_CLIENT_SECRET, GOOGLE_CLOUD_REFRESH_TOKEN');
      log('   📋 Setup guide: Check server logs for complete instructions');
    }
    
    // Initialize and validate provider system
    setTimeout(() => {
      log('\n=== Provider System Validation ===');
      logProviderStatus();
      
      const recommendations = getSetupRecommendations();
      if (recommendations.length > 0) {
        log('📋 Setup Recommendations:');
        recommendations.forEach(rec => log(`   • ${rec}`));
      }
      
      log('=== Provider System Ready ===\n');
    }, 1000); // Delay to ensure clean logging after other startup messages
  });
})();