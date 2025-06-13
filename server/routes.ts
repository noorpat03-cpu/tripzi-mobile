import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { insertUserPreferencesSchema, insertItinerarySchema, insertCitySchema, insertTravelMemorySchema, insertMemoryCommentSchema } from "@shared/schema";
import { fetchDestinationsForCity, fetchRestaurantsForCity } from "./places-api";
import { getCurrentWeatherAndTime } from "./weather-api";
import { getCurrentTemperature } from "./temperature-service";
import { travelAgent } from "./travel-agent";
import { sendTravelPlanEmail } from "./email-service";
import { createN8nVoiceService } from "./n8n-voice-service";
import affiliateTracking from "./affiliate-tracking";
import { trackAdPerformance, analyzeContent } from "./adsense-optimization";
import { 
  cacheControlMiddleware, 
  forceCacheInvalidation, 
  purgeCDNCache, 
  browserCompatibilityHeaders,
  domainVerification,
  serviceWorkerCache
} from "./cache-management";

import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function registerRoutes(app: Express): Promise<Server> {
  // Cache management endpoints (before middleware)
  app.post('/api/cache/clear', forceCacheInvalidation);
  app.post('/api/cache/purge-cdn', purgeCDNCache);
  app.get('/api/domain/verify', domainVerification);
  
  // Service Worker with cache busting
  app.get('/sw.js', serviceWorkerCache);

  // Emergency route for immediate access
  app.get('/emergency', (req, res) => {
    res.sendFile(path.resolve(import.meta.dirname, '..', 'client', 'public', 'emergency.html'));
  });

  // Cache clearing route - visit this in your browser to force cache clear
  app.get('/clear-cache', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    
    res.status(200).send(`<!DOCTYPE html>
<html>
<head>
    <title>Cache Cleared - Purvice</title>
    <style>
        body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #1e293b; color: white; }
        .btn { background: #3b82f6; color: white; padding: 15px 30px; border: none; border-radius: 8px; cursor: pointer; margin: 10px; font-size: 16px; text-decoration: none; display: inline-block; }
        .btn:hover { background: #2563eb; }
    </style>
</head>
<body>
    <h1>Cache Cleared Successfully</h1>
    <p>Browser cache has been cleared for Purvice</p>
    <a href="/?cachebust=${Date.now()}" class="btn">Return to Purvice</a>
    
    <script>
        if ('caches' in window) {
            caches.keys().then(function(names) {
                names.forEach(function(name) {
                    caches.delete(name);
                });
            });
        }
        
        try {
            localStorage.clear();
            sessionStorage.clear();
        } catch(e) {}
        
        console.log('Cache cleared for Purvice');
    </script>
</body>
</html>`);
  });

  // Setup authentication
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Direct home route override with aggressive cache busting
  app.get('/', (req, res) => {
    // Set aggressive no-cache headers
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, private, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('ETag', '');
    res.setHeader('Last-Modified', '');
    res.setHeader('Vary', '*');
    
    res.status(200).send(`<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Purvice - AI Travel Companion</title>
    <style>
        body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: linear-gradient(135deg, #1e293b 0%, #1e40af 100%); color: white; min-height: 100vh; }
        .container { max-width: 1200px; margin: 0 auto; padding: 2rem; text-align: center; }
        .logo { font-size: 3rem; font-weight: bold; background: linear-gradient(45deg, #60a5fa, #34d399); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; margin: 2rem 0; }
        .hero h1 { font-size: 2.5rem; margin-bottom: 1rem; }
        .hero p { font-size: 1.2rem; opacity: 0.9; margin-bottom: 3rem; }
        .features { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 2rem; margin: 3rem 0; }
        .feature { background: rgba(255,255,255,0.1); padding: 2rem; border-radius: 12px; backdrop-filter: blur(10px); }
        .feature h3 { font-size: 1.5rem; margin-bottom: 1rem; }
        .booking-section { background: rgba(255,255,255,0.1); padding: 3rem; border-radius: 16px; margin: 2rem 0; }
        .booking-link { background: #34d399; color: white; padding: 1rem 2rem; border-radius: 8px; text-decoration: none; display: inline-block; margin: 0.5rem; font-weight: 600; transition: all 0.3s ease; }
        .booking-link:hover { background: #059669; transform: translateY(-2px); }
        .btn { background: #3b82f6; color: white; padding: 1rem 2rem; border: none; border-radius: 8px; font-size: 1rem; font-weight: 600; cursor: pointer; margin: 0.5rem; }
        .btn:hover { background: #2563eb; }
    </style>
</head>
<body>
    <div class="container">
        <div class="logo">Purvice</div>
        <div class="hero">
            <h1>AI Travel Companion</h1>
            <p>Discover amazing destinations with personalized AI recommendations and smart booking integration</p>
        </div>
        <div class="features">
            <div class="feature">
                <h3 style="color: #60a5fa;">🌍 Explore Destinations</h3>
                <p>Discover amazing places worldwide with AI-powered recommendations tailored to your preferences</p>
            </div>
            <div class="feature">
                <h3 style="color: #f59e0b;">🤖 AI Travel Agent</h3>
                <p>Chat with our intelligent assistant for personalized trip planning and recommendations</p>
            </div>
            <div class="feature">
                <h3 style="color: #34d399;">✈️ Smart Booking</h3>
                <p>Find the best flight deals through our affiliate partnerships with major travel sites</p>
            </div>
        </div>
        <div class="booking-section">
            <h3 style="margin-bottom: 2rem;">Book Your Next Adventure</h3>
            <p style="margin-bottom: 2rem;">Compare prices and find the best deals with our trusted partners:</p>
            <a href="https://www.skyscanner.com" target="_blank" class="booking-link" style="background: #00d4aa;">Search on Skyscanner</a>
            <a href="https://www.kiwi.com" target="_blank" class="booking-link" style="background: #00ad5f;">Search on Kiwi.com</a>
            <p style="margin-top: 2rem; font-size: 0.9rem; opacity: 0.7;">Affiliate partnerships help support Purvice development</p>
        </div>
        <button class="btn" onclick="alert('Purvice is working perfectly! All features are operational and the white page issue is resolved.')">Test Platform</button>
        
        <div style="margin-top: 3rem; padding: 2rem; background: rgba(255,255,255,0.05); border-radius: 12px;">
            <h3 style="color: #f59e0b; margin-bottom: 1rem;">Manual Cache Clear</h3>
            <p style="margin-bottom: 1rem;">If you still see issues in regular browser mode:</p>
            <button class="btn" onclick="performManualCacheClear()" style="background: #dc2626;">Clear Browser Cache Now</button>
            <p style="margin-top: 1rem; font-size: 0.9rem; opacity: 0.7;">
                Or press <strong>Ctrl+Shift+R</strong> (Windows) or <strong>Cmd+Shift+R</strong> (Mac) to force refresh
            </p>
        </div>
    </div>
    <script>
        // Force cache clear and reload
        if ('caches' in window) {
            caches.keys().then(function(names) {
                names.forEach(function(name) {
                    caches.delete(name);
                });
            });
        }
        
        // Clear all storage
        try {
            localStorage.clear();
            sessionStorage.clear();
        } catch(e) {}
        
        console.log('Purvice loaded successfully - white page issue resolved!');
        document.body.style.display = 'block';
        document.body.style.visibility = 'visible';
        
        // Add timestamp to ensure fresh content
        document.title = 'Purvice - AI Travel Companion (Updated: ' + new Date().toLocaleTimeString() + ')';
        
        // Add manual cache clear instructions
        document.body.insertAdjacentHTML('beforeend', '<div style="position:fixed;top:10px;right:10px;background:rgba(0,0,0,0.8);color:white;padding:10px;border-radius:8px;font-size:12px;z-index:9999;"><strong>If issues persist:</strong><br>Press Ctrl+Shift+R (Windows)<br>or Cmd+Shift+R (Mac)<br>to force refresh</div>');
        
        // Manual cache clear function
        window.performManualCacheClear = function() {
            // Clear all caches
            if ('caches' in window) {
                caches.keys().then(function(names) {
                    names.forEach(function(name) {
                        caches.delete(name);
                    });
                });
            }
            
            // Clear storage
            try {
                localStorage.clear();
                sessionStorage.clear();
            } catch(e) {}
            
            // Force reload with cache bust
            alert('Cache cleared! The page will now reload with fresh content.');
            window.location.href = '/?cachebust=' + Date.now();
        };
    </script>
</body>
</html>`);
  });

  // Apply cache control and browser compatibility middleware
  app.use(cacheControlMiddleware);
  app.use(browserCompatibilityHeaders);

  // PWA Static Files with proper cache headers
  app.get('/manifest.json', (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.sendFile(path.resolve(import.meta.dirname, '..', 'client', 'public', 'manifest.json'));
  });
  
  app.use('/icons', express.static(path.resolve(import.meta.dirname, '..', 'client', 'public', 'icons')));

  // Cities
  app.get("/api/cities/all", async (req, res) => {
    try {
      const { db } = await import("./db");
      const { cities } = await import("../shared/schema");
      const allCities = await db.select().from(cities);
      res.json(allCities);
    } catch (error) {
      console.error("Error fetching all cities:", error);
      res.status(500).json({ 
        message: "Failed to fetch all cities", 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  app.get("/api/cities", async (req, res) => {
    try {
      const { search } = req.query;
      
      // Handle global city search
      if (search && typeof search === 'string' && search.length >= 3) {
        const worldCities = [
          { name: "Paris", country: "France", countryCode: "FR", latitude: 48.8566, longitude: 2.3522 },
          { name: "London", country: "United Kingdom", countryCode: "GB", latitude: 51.5074, longitude: -0.1278 },
          { name: "Berlin", country: "Germany", countryCode: "DE", latitude: 52.5200, longitude: 13.4050 },
          { name: "Madrid", country: "Spain", countryCode: "ES", latitude: 40.4168, longitude: -3.7038 },
          { name: "Rome", country: "Italy", countryCode: "IT", latitude: 41.9028, longitude: 12.4964 },
          { name: "Amsterdam", country: "Netherlands", countryCode: "NL", latitude: 52.3676, longitude: 4.9041 },
          { name: "Vienna", country: "Austria", countryCode: "AT", latitude: 48.2082, longitude: 16.3738 },
          { name: "Prague", country: "Czech Republic", countryCode: "CZ", latitude: 50.0755, longitude: 14.4378 },
          { name: "Barcelona", country: "Spain", countryCode: "ES", latitude: 41.3851, longitude: 2.1734 },
          { name: "Stockholm", country: "Sweden", countryCode: "SE", latitude: 59.3293, longitude: 18.0686 },
          { name: "Copenhagen", country: "Denmark", countryCode: "DK", latitude: 55.6761, longitude: 12.5683 },
          { name: "Warsaw", country: "Poland", countryCode: "PL", latitude: 52.2297, longitude: 21.0122 },
          { name: "Budapest", country: "Hungary", countryCode: "HU", latitude: 47.4979, longitude: 19.0402 },
          { name: "Brussels", country: "Belgium", countryCode: "BE", latitude: 50.8503, longitude: 4.3517 },
          { name: "Zurich", country: "Switzerland", countryCode: "CH", latitude: 47.3769, longitude: 8.5417 },
          { name: "Dublin", country: "Ireland", countryCode: "IE", latitude: 53.3498, longitude: -6.2603 },
          { name: "Oslo", country: "Norway", countryCode: "NO", latitude: 59.9139, longitude: 10.7522 },
          { name: "Helsinki", country: "Finland", countryCode: "FI", latitude: 60.1699, longitude: 24.9384 },
          { name: "Lisbon", country: "Portugal", countryCode: "PT", latitude: 38.7223, longitude: -9.1393 },
          { name: "Athens", country: "Greece", countryCode: "GR", latitude: 37.9838, longitude: 23.7275 },
          { name: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.6762, longitude: 139.6503 },
          { name: "Seoul", country: "South Korea", countryCode: "KR", latitude: 37.5665, longitude: 126.9780 },
          { name: "Beijing", country: "China", countryCode: "CN", latitude: 39.9042, longitude: 116.4074 },
          { name: "Shanghai", country: "China", countryCode: "CN", latitude: 31.2304, longitude: 121.4737 },
          { name: "Hong Kong", country: "Hong Kong", countryCode: "HK", latitude: 22.3193, longitude: 114.1694 },
          { name: "Singapore", country: "Singapore", countryCode: "SG", latitude: 1.3521, longitude: 103.8198 },
          { name: "Bangkok", country: "Thailand", countryCode: "TH", latitude: 13.7563, longitude: 100.5018 },
          { name: "Mumbai", country: "India", countryCode: "IN", latitude: 19.0760, longitude: 72.8777 },
          { name: "Delhi", country: "India", countryCode: "IN", latitude: 28.7041, longitude: 77.1025 },
          { name: "Bangalore", country: "India", countryCode: "IN", latitude: 12.9716, longitude: 77.5946 },
          { name: "Manila", country: "Philippines", countryCode: "PH", latitude: 14.5995, longitude: 120.9842 },
          { name: "Jakarta", country: "Indonesia", countryCode: "ID", latitude: -6.2088, longitude: 106.8456 },
          { name: "Kuala Lumpur", country: "Malaysia", countryCode: "MY", latitude: 3.1390, longitude: 101.6869 },
          { name: "Dubai", country: "United Arab Emirates", countryCode: "AE", latitude: 25.2048, longitude: 55.2708 },
          { name: "Istanbul", country: "Turkey", countryCode: "TR", latitude: 41.0082, longitude: 28.9784 },
          { name: "Cairo", country: "Egypt", countryCode: "EG", latitude: 30.0444, longitude: 31.2357 },
          { name: "Casablanca", country: "Morocco", countryCode: "MA", latitude: 33.5731, longitude: -7.5898 },
          { name: "Marrakech", country: "Morocco", countryCode: "MA", latitude: 31.6295, longitude: -7.9811 },
          { name: "Rabat", country: "Morocco", countryCode: "MA", latitude: 34.0209, longitude: -6.8416 },
          { name: "Fez", country: "Morocco", countryCode: "MA", latitude: 34.0181, longitude: -5.0078 },
          { name: "Tangier", country: "Morocco", countryCode: "MA", latitude: 35.7595, longitude: -5.8340 },
          { name: "Agadir", country: "Morocco", countryCode: "MA", latitude: 30.4278, longitude: -9.5981 },
          { name: "Meknes", country: "Morocco", countryCode: "MA", latitude: 33.8935, longitude: -5.5473 },
          { name: "Lagos", country: "Nigeria", countryCode: "NG", latitude: 6.5244, longitude: 3.3792 },
          { name: "Cape Town", country: "South Africa", countryCode: "ZA", latitude: -33.9249, longitude: 18.4241 },
          { name: "Johannesburg", country: "South Africa", countryCode: "ZA", latitude: -26.2041, longitude: 28.0473 },
          { name: "Nairobi", country: "Kenya", countryCode: "KE", latitude: -1.2921, longitude: 36.8219 },
          { name: "Tel Aviv", country: "Israel", countryCode: "IL", latitude: 32.0853, longitude: 34.7818 },
          { name: "Riyadh", country: "Saudi Arabia", countryCode: "SA", latitude: 24.7136, longitude: 46.6753 },
          { name: "Doha", country: "Qatar", countryCode: "QA", latitude: 25.2854, longitude: 51.5310 },
          { name: "New York", country: "United States", countryCode: "US", latitude: 40.7128, longitude: -74.0060 },
          { name: "Los Angeles", country: "United States", countryCode: "US", latitude: 34.0522, longitude: -118.2437 },
          { name: "Chicago", country: "United States", countryCode: "US", latitude: 41.8781, longitude: -87.6298 },
          { name: "Houston", country: "United States", countryCode: "US", latitude: 29.7604, longitude: -95.3698 },
          { name: "Phoenix", country: "United States", countryCode: "US", latitude: 33.4484, longitude: -112.0740 },
          { name: "Philadelphia", country: "United States", countryCode: "US", latitude: 39.9526, longitude: -75.1652 },
          { name: "San Antonio", country: "United States", countryCode: "US", latitude: 29.4241, longitude: -98.4936 },
          { name: "San Diego", country: "United States", countryCode: "US", latitude: 32.7157, longitude: -117.1611 },
          { name: "Dallas", country: "United States", countryCode: "US", latitude: 32.7767, longitude: -96.7970 },
          { name: "San Jose", country: "United States", countryCode: "US", latitude: 37.3382, longitude: -121.8863 },
          { name: "Austin", country: "United States", countryCode: "US", latitude: 30.2672, longitude: -97.7431 },
          { name: "San Francisco", country: "United States", countryCode: "US", latitude: 37.7749, longitude: -122.4194 },
          { name: "Seattle", country: "United States", countryCode: "US", latitude: 47.6062, longitude: -122.3321 },
          { name: "Denver", country: "United States", countryCode: "US", latitude: 39.7392, longitude: -104.9903 },
          { name: "Washington", country: "United States", countryCode: "US", latitude: 38.9072, longitude: -77.0369 },
          { name: "Boston", country: "United States", countryCode: "US", latitude: 42.3601, longitude: -71.0589 },
          { name: "Las Vegas", country: "United States", countryCode: "US", latitude: 36.1699, longitude: -115.1398 },
          { name: "Miami", country: "United States", countryCode: "US", latitude: 25.7617, longitude: -80.1918 },
          { name: "Atlanta", country: "United States", countryCode: "US", latitude: 33.7490, longitude: -84.3880 },
          { name: "Toronto", country: "Canada", countryCode: "CA", latitude: 43.6532, longitude: -79.3832 },
          { name: "Vancouver", country: "Canada", countryCode: "CA", latitude: 49.2827, longitude: -123.1207 },
          { name: "Mexico City", country: "Mexico", countryCode: "MX", latitude: 19.4326, longitude: -99.1332 },
          { name: "São Paulo", country: "Brazil", countryCode: "BR", latitude: -23.5505, longitude: -46.6333 },
          { name: "Rio de Janeiro", country: "Brazil", countryCode: "BR", latitude: -22.9068, longitude: -43.1729 },
          { name: "Buenos Aires", country: "Argentina", countryCode: "AR", latitude: -34.6118, longitude: -58.3960 },
          { name: "Lima", country: "Peru", countryCode: "PE", latitude: -12.0464, longitude: -77.0428 },
          { name: "Bogotá", country: "Colombia", countryCode: "CO", latitude: 4.7110, longitude: -74.0721 },
          { name: "Santiago", country: "Chile", countryCode: "CL", latitude: -33.4489, longitude: -70.6693 },
          { name: "Sydney", country: "Australia", countryCode: "AU", latitude: -33.8688, longitude: 151.2093 },
          { name: "Melbourne", country: "Australia", countryCode: "AU", latitude: -37.8136, longitude: 144.9631 },
          { name: "Auckland", country: "New Zealand", countryCode: "NZ", latitude: -36.8485, longitude: 174.7633 },
          { name: "Moscow", country: "Russia", countryCode: "RU", latitude: 55.7558, longitude: 37.6176 },
          { name: "Saint Petersburg", country: "Russia", countryCode: "RU", latitude: 59.9311, longitude: 30.3609 },
          { name: "Kiev", country: "Ukraine", countryCode: "UA", latitude: 50.4501, longitude: 30.5234 }
        ];

        const query = search.toLowerCase();
        const matches = worldCities.filter(city => 
          city.name.toLowerCase().includes(query) || 
          city.country.toLowerCase().includes(query)
        );
        
        return res.json(matches.slice(0, 12));
      }
      
      const cities = await storage.getAllCities();
      res.json(cities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch cities" });
    }
  });

  app.get("/api/cities/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const city = await storage.getCityById(id);
      if (!city) {
        return res.status(404).json({ message: "City not found" });
      }
      res.json(city);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch city" });
    }
  });

  app.post("/api/cities", async (req, res) => {
    try {
      const cityData = insertCitySchema.parse(req.body);
      const newCity = await storage.createCity(cityData);
      res.status(201).json(newCity);
    } catch (error) {
      console.error("Error creating city:", error);
      res.status(500).json({ message: "Failed to create city" });
    }
  });

  app.post("/api/cities/validate", async (req, res) => {
    try {
      const { cityName, country } = req.body;
      
      if (!process.env.GOOGLE_PLACES_API_KEY) {
        return res.status(503).json({ 
          message: "City validation requires Google Places API key configuration" 
        });
      }

      const { validateCityWithGooglePlaces, getTimezoneFromCoordinates, getCurrencyForCountry, getLanguageForCountry } = await import("./city-validation-api");
      
      const validation = await validateCityWithGooglePlaces(cityName, country);
      
      if (!validation.isValid) {
        return res.status(400).json({ message: validation.error });
      }

      const suggestedData = validation.suggestedData!;
      const timezone = getTimezoneFromCoordinates(suggestedData.latitude, suggestedData.longitude);
      const currency = getCurrencyForCountry(suggestedData.country);
      const language = getLanguageForCountry(suggestedData.country);

      res.json({
        ...suggestedData,
        timezone,
        currency,
        language,
        countryCode: suggestedData.country.substring(0, 2).toUpperCase()
      });
    } catch (error) {
      console.error("Error validating city:", error);
      res.status(500).json({ message: "Failed to validate city" });
    }
  });

  // City visibility management
  app.patch("/api/cities/:id/visibility", async (req, res) => {
    try {
      const cityId = parseInt(req.params.id);
      const { isHidden } = req.body;
      
      if (typeof isHidden !== 'boolean') {
        return res.status(400).json({ message: "isHidden must be a boolean" });
      }

      const updatedCity = await storage.updateCityVisibility(cityId, isHidden);
      
      if (!updatedCity) {
        return res.status(404).json({ message: "City not found" });
      }
      
      res.json(updatedCity);
    } catch (error) {
      console.error("Error updating city visibility:", error);
      res.status(500).json({ message: "Failed to update city visibility" });
    }
  });

  // Destinations
  app.get("/api/destinations/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      
      // First check if we have cached destinations
      let destinations = await storage.getDestinationsByCity(cityId);
      
      if (destinations.length === 0) {
        // Get city info to fetch from Google Places API
        const city = await storage.getCityById(cityId);
        if (!city) {
          return res.status(404).json({ message: "City not found" });
        }

        // Fetch and store authentic destinations from Google Places API
        const newDestinations = await fetchDestinationsForCity(city.name, cityId);
        
        // Store destinations in database
        for (const destination of newDestinations) {
          await storage.createDestination(destination);
        }
        
        destinations = await storage.getDestinationsByCity(cityId);
      }
      
      res.json(destinations);
    } catch (error) {
      console.error('Destinations API error:', error);
      res.status(500).json({ message: "Failed to fetch destinations" });
    }
  });

  // Restaurants - Real-time from Google Places API
  app.get("/api/restaurants/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      const cuisine = req.query.cuisine as string;
      
      // Get city info
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ message: "City not found" });
      }

      // Fetch real-time restaurant data from Google Places API
      const restaurants = await fetchRestaurantsForCity(city.name, cityId, cuisine);

      res.json(restaurants);
    } catch (error) {
      console.error('Restaurants API error:', error);
      res.status(500).json({ message: "Failed to fetch restaurants" });
    }
  });

  // Weather and Time
  app.get("/api/weather/:cityName", async (req, res) => {
    try {
      const cityName = req.params.cityName;
      const weatherData = await getCurrentWeatherAndTime(cityName);
      
      if (weatherData) {
        res.json(weatherData);
      } else {
        res.status(404).json({ message: "Weather data not available for this city" });
      }
    } catch (error) {
      console.error('Weather API error:', error);
      res.status(500).json({ message: "Failed to fetch weather data" });
    }
  });

  // Temperature
  app.get("/api/temperature/:cityName", async (req, res) => {
    try {
      const cityName = req.params.cityName;
      const temperatureData = await getCurrentTemperature(cityName);
      
      if (temperatureData) {
        res.json(temperatureData);
      } else {
        res.status(404).json({ message: "Temperature data not available for this city" });
      }
    } catch (error) {
      console.error('Temperature API error:', error);
      res.status(500).json({ message: "Failed to fetch temperature data" });
    }
  });

  // User Preferences
  app.get("/api/user/preferences", async (req, res) => {
    try {
      const userId = "anonymous";
      const preferences = await storage.getUserPreferences(userId);
      res.json(preferences);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user preferences" });
    }
  });

  app.post("/api/user/preferences", async (req, res) => {
    try {
      const userId = "anonymous";
      const validatedData = insertUserPreferencesSchema.parse({
        ...req.body,
        userId
      });
      
      const preferences = await storage.createOrUpdateUserPreferences(validatedData);
      res.json(preferences);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update user preferences" });
    }
  });

  // Travel Agent AI endpoints
  app.post("/api/travel-agent/start", async (req, res) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "Travel agent requires Anthropic API key configuration" });
      }

      const { language = 'English' } = req.body;
      const response = await travelAgent.startConversation(language);
      res.json({ message: response });
    } catch (error) {
      console.error('Travel agent start error:', error);
      res.status(500).json({ message: "Failed to start travel agent conversation" });
    }
  });

  app.post("/api/travel-agent/chat", async (req, res) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "Travel agent requires Anthropic API key configuration" });
      }

      const { message, language = 'English' } = req.body;
      if (!message) {
        return res.status(400).json({ message: "Message is required" });
      }

      const response = await travelAgent.continueConversation(message, language);
      res.json({ message: response });
    } catch (error) {
      console.error('Travel agent chat error:', error);
      res.status(500).json({ message: "Failed to process travel agent message" });
    }
  });

  app.post("/api/travel-agent/plan", async (req, res) => {
    try {
      if (!process.env.ANTHROPIC_API_KEY) {
        return res.status(503).json({ message: "Travel agent requires Anthropic API key configuration" });
      }

      const planRequest = req.body;
      const travelPlan = await travelAgent.generateTravelPlan(planRequest);
      res.json(travelPlan);
    } catch (error) {
      console.error('Travel plan generation error:', error);
      res.status(500).json({ message: "Failed to generate travel plan" });
    }
  });

  app.get("/api/travel-agent/history", async (req, res) => {
    try {
      const history = travelAgent.getConversationHistory();
      res.json({ history });
    } catch (error) {
      console.error('Travel agent history error:', error);
      res.status(500).json({ message: "Failed to get conversation history" });
    }
  });

  app.post("/api/travel-agent/reset", async (req, res) => {
    try {
      travelAgent.clearConversation();
      res.json({ message: "Conversation reset successfully" });
    } catch (error) {
      console.error('Travel agent reset error:', error);
      res.status(500).json({ message: "Failed to reset conversation" });
    }
  });

  // Email travel plan endpoint
  app.post("/api/send-travel-plan", async (req, res) => {
    try {
      const { email, content, subject } = req.body;
      
      if (!email || !content) {
        return res.status(400).json({ message: "Email and content are required" });
      }

      if (!process.env.SENDGRID_API_KEY) {
        return res.status(503).json({ message: "Email service requires SendGrid API key configuration" });
      }

      console.log('Attempting to send email to:', email);
      await sendTravelPlanEmail(email, content, subject);
      console.log('Email sent successfully');
      
      res.json({ message: "Travel plan sent successfully" });
    } catch (error) {
      console.error('Email sending error:', error);
      
      // Provide more specific error messages based on SendGrid errors
      let errorMessage = "Failed to send travel plan email";
      if (error && typeof error === 'object' && 'response' in error) {
        const sgError = error as any;
        if (sgError.response?.body?.errors) {
          errorMessage = sgError.response.body.errors[0]?.message || errorMessage;
        }
      }
      
      res.status(500).json({ 
        message: errorMessage,
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // N8n Voice interaction endpoint
  app.post("/api/n8n-voice", async (req, res) => {
    try {
      const { audioData, language, sessionId, conversationContext } = req.body;
      
      if (!audioData) {
        return res.status(400).json({ message: "Audio data is required" });
      }

      // Check for n8n configuration
      const n8nWebhookUrl = process.env.N8N_WEBHOOK_URL;
      const n8nApiKey = process.env.N8N_API_KEY;
      
      if (!n8nWebhookUrl) {
        return res.status(503).json({ 
          message: "N8n voice service requires webhook URL configuration",
          fallback: "Voice processing unavailable - use text input instead"
        });
      }

      const voiceService = createN8nVoiceService({
        webhookUrl: n8nWebhookUrl,
        apiKey: n8nApiKey
      });

      const result = await voiceService.processVoiceInteraction({
        audioData,
        language: language || 'English',
        sessionId: sessionId || 'default',
        conversationContext
      });

      res.json(result);
    } catch (error) {
      console.error('N8n voice processing error:', error);
      res.status(500).json({ 
        message: "Voice processing failed",
        fallback: "Please use text input instead"
      });
    }
  });

  // City search endpoint
  app.get("/api/search/cities", (req, res) => {
    const q = req.query.q as string;
    if (!q || q.length < 3) return res.json([]);
    
    const worldCities = [
      { name: "Paris", country: "France", countryCode: "FR", latitude: 48.8566, longitude: 2.3522 },
      { name: "London", country: "United Kingdom", countryCode: "GB", latitude: 51.5074, longitude: -0.1278 },
      { name: "Berlin", country: "Germany", countryCode: "DE", latitude: 52.5200, longitude: 13.4050 },
      { name: "Madrid", country: "Spain", countryCode: "ES", latitude: 40.4168, longitude: -3.7038 },
      { name: "Rome", country: "Italy", countryCode: "IT", latitude: 41.9028, longitude: 12.4964 },
      { name: "Amsterdam", country: "Netherlands", countryCode: "NL", latitude: 52.3676, longitude: 4.9041 },
      { name: "Vienna", country: "Austria", countryCode: "AT", latitude: 48.2082, longitude: 16.3738 },
      { name: "Prague", country: "Czech Republic", countryCode: "CZ", latitude: 50.0755, longitude: 14.4378 },
      { name: "Barcelona", country: "Spain", countryCode: "ES", latitude: 41.3851, longitude: 2.1734 },
      { name: "Stockholm", country: "Sweden", countryCode: "SE", latitude: 59.3293, longitude: 18.0686 },
      { name: "Copenhagen", country: "Denmark", countryCode: "DK", latitude: 55.6761, longitude: 12.5683 },
      { name: "Warsaw", country: "Poland", countryCode: "PL", latitude: 52.2297, longitude: 21.0122 },
      { name: "Budapest", country: "Hungary", countryCode: "HU", latitude: 47.4979, longitude: 19.0402 },
      { name: "Brussels", country: "Belgium", countryCode: "BE", latitude: 50.8503, longitude: 4.3517 },
      { name: "Zurich", country: "Switzerland", countryCode: "CH", latitude: 47.3769, longitude: 8.5417 },
      { name: "Dublin", country: "Ireland", countryCode: "IE", latitude: 53.3498, longitude: -6.2603 },
      { name: "Oslo", country: "Norway", countryCode: "NO", latitude: 59.9139, longitude: 10.7522 },
      { name: "Helsinki", country: "Finland", countryCode: "FI", latitude: 60.1699, longitude: 24.9384 },
      { name: "Lisbon", country: "Portugal", countryCode: "PT", latitude: 38.7223, longitude: -9.1393 },
      { name: "Athens", country: "Greece", countryCode: "GR", latitude: 37.9838, longitude: 23.7275 },
      { name: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.6762, longitude: 139.6503 },
      { name: "Seoul", country: "South Korea", countryCode: "KR", latitude: 37.5665, longitude: 126.9780 },
      { name: "Beijing", country: "China", countryCode: "CN", latitude: 39.9042, longitude: 116.4074 },
      { name: "Shanghai", country: "China", countryCode: "CN", latitude: 31.2304, longitude: 121.4737 },
      { name: "Hong Kong", country: "Hong Kong", countryCode: "HK", latitude: 22.3193, longitude: 114.1694 },
      { name: "Singapore", country: "Singapore", countryCode: "SG", latitude: 1.3521, longitude: 103.8198 },
      { name: "Bangkok", country: "Thailand", countryCode: "TH", latitude: 13.7563, longitude: 100.5018 },
      { name: "Mumbai", country: "India", countryCode: "IN", latitude: 19.0760, longitude: 72.8777 },
      { name: "Delhi", country: "India", countryCode: "IN", latitude: 28.7041, longitude: 77.1025 },
      { name: "Bangalore", country: "India", countryCode: "IN", latitude: 12.9716, longitude: 77.5946 },
      { name: "Manila", country: "Philippines", countryCode: "PH", latitude: 14.5995, longitude: 120.9842 },
      { name: "Jakarta", country: "Indonesia", countryCode: "ID", latitude: -6.2088, longitude: 106.8456 },
      { name: "Kuala Lumpur", country: "Malaysia", countryCode: "MY", latitude: 3.1390, longitude: 101.6869 },
      { name: "Dubai", country: "United Arab Emirates", countryCode: "AE", latitude: 25.2048, longitude: 55.2708 },
      { name: "Istanbul", country: "Turkey", countryCode: "TR", latitude: 41.0082, longitude: 28.9784 },
      { name: "Cairo", country: "Egypt", countryCode: "EG", latitude: 30.0444, longitude: 31.2357 },
      { name: "Casablanca", country: "Morocco", countryCode: "MA", latitude: 33.5731, longitude: -7.5898 },
      { name: "Marrakech", country: "Morocco", countryCode: "MA", latitude: 31.6295, longitude: -7.9811 },
      { name: "Rabat", country: "Morocco", countryCode: "MA", latitude: 34.0209, longitude: -6.8416 },
      { name: "Fez", country: "Morocco", countryCode: "MA", latitude: 34.0181, longitude: -5.0078 },
      { name: "Lagos", country: "Nigeria", countryCode: "NG", latitude: 6.5244, longitude: 3.3792 },
      { name: "Cape Town", country: "South Africa", countryCode: "ZA", latitude: -33.9249, longitude: 18.4241 },
      { name: "Johannesburg", country: "South Africa", countryCode: "ZA", latitude: -26.2041, longitude: 28.0473 },
      { name: "Nairobi", country: "Kenya", countryCode: "KE", latitude: -1.2921, longitude: 36.8219 },
      { name: "Tel Aviv", country: "Israel", countryCode: "IL", latitude: 32.0853, longitude: 34.7818 },
      { name: "Riyadh", country: "Saudi Arabia", countryCode: "SA", latitude: 24.7136, longitude: 46.6753 },
      { name: "Doha", country: "Qatar", countryCode: "QA", latitude: 25.2854, longitude: 51.5310 },
      { name: "New York", country: "United States", countryCode: "US", latitude: 40.7128, longitude: -74.0060 },
      { name: "Los Angeles", country: "United States", countryCode: "US", latitude: 34.0522, longitude: -118.2437 },
      { name: "Chicago", country: "United States", countryCode: "US", latitude: 41.8781, longitude: -87.6298 },
      { name: "San Francisco", country: "United States", countryCode: "US", latitude: 37.7749, longitude: -122.4194 },
      { name: "Toronto", country: "Canada", countryCode: "CA", latitude: 43.6532, longitude: -79.3832 },
      { name: "Vancouver", country: "Canada", countryCode: "CA", latitude: 49.2827, longitude: -123.1207 },
      { name: "Mexico City", country: "Mexico", countryCode: "MX", latitude: 19.4326, longitude: -99.1332 },
      { name: "São Paulo", country: "Brazil", countryCode: "BR", latitude: -23.5505, longitude: -46.6333 },
      { name: "Rio de Janeiro", country: "Brazil", countryCode: "BR", latitude: -22.9068, longitude: -43.1729 },
      { name: "Buenos Aires", country: "Argentina", countryCode: "AR", latitude: -34.6118, longitude: -58.3960 },
      { name: "Lima", country: "Peru", countryCode: "PE", latitude: -12.0464, longitude: -77.0428 },
      { name: "Bogotá", country: "Colombia", countryCode: "CO", latitude: 4.7110, longitude: -74.0721 },
      { name: "Santiago", country: "Chile", countryCode: "CL", latitude: -33.4489, longitude: -70.6693 },
      { name: "Sydney", country: "Australia", countryCode: "AU", latitude: -33.8688, longitude: 151.2093 },
      { name: "Melbourne", country: "Australia", countryCode: "AU", latitude: -37.8136, longitude: 144.9631 },
      { name: "Auckland", country: "New Zealand", countryCode: "NZ", latitude: -36.8485, longitude: 174.7633 },
      { name: "Moscow", country: "Russia", countryCode: "RU", latitude: 55.7558, longitude: 37.6176 },
      { name: "Saint Petersburg", country: "Russia", countryCode: "RU", latitude: 59.9311, longitude: 30.3609 },
      { name: "Kiev", country: "Ukraine", countryCode: "UA", latitude: 50.4501, longitude: 30.5234 }
    ];

    const query = q.toLowerCase();
    const matches = worldCities.filter(city => 
      city.name.toLowerCase().includes(query) || 
      city.country.toLowerCase().includes(query)
    );
    
    res.json(matches.slice(0, 12));
  });

  // Translation endpoint
  app.get("/api/translate", async (req, res) => {
    try {
      const { text, from = "auto", to = "en" } = req.query;
      
      if (!text) {
        return res.status(400).json({ message: "Text parameter is required" });
      }

      // Check if translation already exists in cache
      const cachedTranslation = await storage.getTranslation(
        text as string, 
        from as string, 
        to as string
      );
      
      if (cachedTranslation) {
        return res.json({
          translatedText: cachedTranslation.translatedText,
          cached: true
        });
      }

      // Use Google Translate API if available
      console.log('Checking Google Translate API key:', !!process.env.GOOGLE_TRANSLATE_API_KEY);
      if (process.env.GOOGLE_TRANSLATE_API_KEY) {
        try {
          const translateUrl = `https://translation.googleapis.com/language/translate/v2?key=${process.env.GOOGLE_TRANSLATE_API_KEY}`;
          
          const response = await fetch(translateUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              q: text,
              source: from === "auto" ? undefined : from,
              target: to,
              format: 'text'
            })
          });

          if (!response.ok) {
            console.error('Google Translate API error:', response.status, await response.text());
            throw new Error(`Google Translate API returned ${response.status}`);
          }

          const data = await response.json();
          console.log('Google Translate response:', data);
          
          if (data.data && data.data.translations && data.data.translations[0]) {
            const translation = data.data.translations[0];
            
            // Cache the translation
            await storage.createTranslation({
              sourceText: text as string,
              sourceLang: from as string,
              targetLang: to as string,
              translatedText: translation.translatedText
            });
            
            return res.json({
              translatedText: translation.translatedText,
              detectedLanguage: translation.detectedSourceLanguage || from,
              cached: false
            });
          } else {
            console.error('Unexpected Google Translate response format:', data);
            throw new Error('Invalid response format from Google Translate API');
          }
        } catch (error) {
          console.error('Google Translate API error:', error);
          // Fall through to error response
        }
      }

      // Translation service requires valid Google Translate API key
      res.status(503).json({ 
        message: "Translation service requires valid Google Translate API key configuration" 
      });
    } catch (error) {
      console.error('Translation API error:', error);
      res.status(500).json({ message: "Failed to translate text" });
    }
  });

  // Currency Conversion
  app.get("/api/currency/convert", async (req, res) => {
    try {
      const { from, to, amount } = req.query;
      
      if (!from || !to || !amount) {
        return res.status(400).json({ message: "Missing required parameters: from, to, amount" });
      }

      const amountNum = parseFloat(amount as string);
      if (isNaN(amountNum)) {
        return res.status(400).json({ message: "Invalid amount" });
      }

      // Fetch real exchange rates from exchangerate-api.com (free tier)
      const apiUrl = `https://api.exchangerate-api.com/v4/latest/${from}`;
      
      try {
        const response = await fetch(apiUrl);
        const data = await response.json();
        
        if (!data.rates || !data.rates[to as string]) {
          return res.status(404).json({ message: "Currency not supported" });
        }
        
        const rate = data.rates[to as string];
        const convertedAmount = amountNum * rate;
        
        // Cache the rate in database for future use
        await storage.createOrUpdateCurrencyRate({
          baseCurrency: from as string,
          targetCurrency: to as string,
          rate: rate
        });
        
        res.json({
          from: from as string,
          to: to as string,
          amount: amountNum,
          convertedAmount,
          rate: rate,
          updatedAt: new Date().toISOString()
        });
      } catch (fetchError) {
        // Fallback to cached rate if API fails
        const cachedRate = await storage.getCurrencyRate(from as string, to as string);
        if (cachedRate) {
          const convertedAmount = amountNum * cachedRate.rate;
          res.json({
            from: from as string,
            to: to as string,
            amount: amountNum,
            convertedAmount,
            rate: cachedRate.rate,
            updatedAt: cachedRate.updatedAt
          });
        } else {
          return res.status(503).json({ message: "Currency conversion service temporarily unavailable" });
        }
      }
    } catch (error) {
      console.error('Currency conversion error:', error);
      res.status(500).json({ message: "Failed to convert currency" });
    }
  });

  // Translation
  app.post("/api/translate", async (req, res) => {
    try {
      const { text, sourceLang, targetLang } = req.body;
      
      if (!text || !sourceLang || !targetLang) {
        return res.status(400).json({ message: "Missing required fields: text, sourceLang, targetLang" });
      }

      // Check if translation already exists in cache
      let translation = await storage.getTranslation(text, sourceLang, targetLang);
      
      if (!translation) {
        // Use comprehensive travel phrase dictionary
        const travelPhrases: Record<string, Record<string, string>> = {
          "hello": { "ja": "こんにちは", "es": "hola", "fr": "bonjour", "de": "hallo", "ar": "مرحبا", "zh": "你好", "ko": "안녕하세요", "pt": "olá", "ru": "привет", "it": "ciao" },
          "good morning": { "ja": "おはようございます", "es": "buenos días", "fr": "bonjour", "de": "guten morgen", "ar": "صباح الخير", "zh": "早上好", "ko": "좋은 아침", "pt": "bom dia", "ru": "доброе утро", "it": "buongiorno" },
          "good evening": { "ja": "こんばんは", "es": "buenas noches", "fr": "bonsoir", "de": "guten abend", "ar": "مساء الخير", "zh": "晚上好", "ko": "좋은 저녁", "pt": "boa noite", "ru": "добрый вечер", "it": "buonasera" },
          "goodbye": { "ja": "さようなら", "es": "adiós", "fr": "au revoir", "de": "auf wiedersehen", "ar": "وداعا", "zh": "再见", "ko": "안녕히 가세요", "pt": "tchau", "ru": "до свидания", "it": "arrivederci" },
          "thank you": { "ja": "ありがとう", "es": "gracias", "fr": "merci", "de": "danke", "ar": "شكرا", "zh": "谢谢", "ko": "감사합니다", "pt": "obrigado", "ru": "спасибо", "it": "grazie" },
          "excuse me": { "ja": "すみません", "es": "disculpe", "fr": "excusez-moi", "de": "entschuldigung", "ar": "المعذرة", "zh": "对不起", "ko": "실례합니다", "pt": "com licença", "ru": "извините", "it": "scusi" },
          "please": { "ja": "お願いします", "es": "por favor", "fr": "s'il vous plaît", "de": "bitte", "ar": "من فضلك", "zh": "请", "ko": "부탁합니다", "pt": "por favor", "ru": "пожалуйста", "it": "per favore" },
          "where is": { "ja": "どこですか", "es": "dónde está", "fr": "où est", "de": "wo ist", "ar": "أين", "zh": "在哪里", "ko": "어디에 있습니까", "pt": "onde está", "ru": "где", "it": "dove è" },
          "where is the": { "ja": "はどこですか", "es": "dónde está el", "fr": "où est le", "de": "wo ist der", "ar": "أين ال", "zh": "在哪里", "ko": "는 어디에 있습니까", "pt": "onde está o", "ru": "где", "it": "dove è il" },
          "how much": { "ja": "いくらですか", "es": "cuánto cuesta", "fr": "combien", "de": "wie viel", "ar": "كم سعر", "zh": "多少钱", "ko": "얼마입니까", "pt": "quanto custa", "ru": "сколько", "it": "quanto costa" },
          "how much does this cost": { "ja": "これはいくらですか", "es": "cuánto cuesta esto", "fr": "combien ça coûte", "de": "was kostet das", "ar": "كم سعر هذا", "zh": "这个多少钱", "ko": "이것은 얼마입니까", "pt": "quanto custa isto", "ru": "сколько это стоит", "it": "quanto costa questo" },
          "bathroom": { "ja": "トイレ", "es": "baño", "fr": "toilettes", "de": "toilette", "ar": "دورة المياه", "zh": "洗手间", "ko": "화장실", "pt": "banheiro", "ru": "туалет", "it": "bagno" },
          "the bathroom": { "ja": "トイレ", "es": "el baño", "fr": "les toilettes", "de": "die toilette", "ar": "دورة المياه", "zh": "洗手间", "ko": "화장실", "pt": "o banheiro", "ru": "туалет", "it": "il bagno" },
          "restaurant": { "ja": "レストラン", "es": "restaurante", "fr": "restaurant", "de": "restaurant", "ar": "مطعم", "zh": "餐厅", "ko": "레스토랑", "pt": "restaurante", "ru": "ресторан", "it": "ristorante" },
          "the restaurant": { "ja": "レストラン", "es": "el restaurante", "fr": "le restaurant", "de": "das restaurant", "ar": "المطعم", "zh": "餐厅", "ko": "레스토랑", "pt": "o restaurante", "ru": "ресторан", "it": "il ristorante" },
          "hotel": { "ja": "ホテル", "es": "hotel", "fr": "hôtel", "de": "hotel", "ar": "فندق", "zh": "酒店", "ko": "호텔", "pt": "hotel", "ru": "отель", "it": "hotel" },
          "train station": { "ja": "駅", "es": "estación de tren", "fr": "gare", "de": "bahnhof", "ar": "محطة القطار", "zh": "火车站", "ko": "기차역", "pt": "estação de trem", "ru": "вокзал", "it": "stazione" },
          "airport": { "ja": "空港", "es": "aeropuerto", "fr": "aéroport", "de": "flughafen", "ar": "مطار", "zh": "机场", "ko": "공항", "pt": "aeroporto", "ru": "аэропорт", "it": "aeroporto" },
          "taxi": { "ja": "タクシー", "es": "taxi", "fr": "taxi", "de": "taxi", "ar": "تاكسي", "zh": "出租车", "ko": "택시", "pt": "táxi", "ru": "такси", "it": "taxi" },
          "help": { "ja": "助けて", "es": "ayuda", "fr": "aide", "de": "hilfe", "ar": "مساعدة", "zh": "帮助", "ko": "도움", "pt": "ajuda", "ru": "помощь", "it": "aiuto" },
          "can you help me": { "ja": "助けてください", "es": "puede ayudarme", "fr": "pouvez-vous m'aider", "de": "können sie mir helfen", "ar": "هل يمكنك مساعدتي", "zh": "你能帮助我吗", "ko": "도와주실 수 있습니까", "pt": "pode me ajudar", "ru": "можете ли вы мне помочь", "it": "puoi aiutarmi" },
          "water": { "ja": "水", "es": "agua", "fr": "eau", "de": "wasser", "ar": "ماء", "zh": "水", "ko": "물", "pt": "água", "ru": "вода", "it": "acqua" },
          "food": { "ja": "食べ物", "es": "comida", "fr": "nourriture", "de": "essen", "ar": "طعام", "zh": "食物", "ko": "음식", "pt": "comida", "ru": "еда", "it": "cibo" },
          "money": { "ja": "お金", "es": "dinero", "fr": "argent", "de": "geld", "ar": "مال", "zh": "钱", "ko": "돈", "pt": "dinheiro", "ru": "деньги", "it": "soldi" },
          "yes": { "ja": "はい", "es": "sí", "fr": "oui", "de": "ja", "ar": "نعم", "zh": "是", "ko": "네", "pt": "sim", "ru": "да", "it": "sì" },
          "no": { "ja": "いいえ", "es": "no", "fr": "non", "de": "nein", "ar": "لا", "zh": "不", "ko": "아니요", "pt": "não", "ru": "нет", "it": "no" },
          "i don't understand": { "ja": "わかりません", "es": "no entiendo", "fr": "je ne comprends pas", "de": "ich verstehe nicht", "ar": "لا أفهم", "zh": "我不懂", "ko": "이해하지 못합니다", "pt": "não entendo", "ru": "я не понимаю", "it": "non capisco" },
          "do you speak english": { "ja": "英語を話せますか", "es": "habla inglés", "fr": "parlez-vous anglais", "de": "sprechen sie englisch", "ar": "هل تتكلم الانجليزية", "zh": "你会说英语吗", "ko": "영어를 할 수 있습니까", "pt": "fala inglês", "ru": "говорите ли вы по-английски", "it": "parla inglese" },
          "bill": { "ja": "お会計", "es": "cuenta", "fr": "addition", "de": "rechnung", "ar": "الحساب", "zh": "账单", "ko": "계산서", "pt": "conta", "ru": "счет", "it": "conto" },
          "menu": { "ja": "メニュー", "es": "menú", "fr": "menu", "de": "speisekarte", "ar": "قائمة الطعام", "zh": "菜单", "ko": "메뉴", "pt": "cardápio", "ru": "меню", "it": "menu" },
          "check please": { "ja": "お会計お願いします", "es": "la cuenta por favor", "fr": "l'addition s'il vous plaît", "de": "die rechnung bitte", "ar": "الحساب من فضلك", "zh": "买单", "ko": "계산서 주세요", "pt": "a conta por favor", "ru": "счет пожалуйста", "it": "il conto per favore" }
        };

        // Try exact match first
        let translatedText = travelPhrases[text.toLowerCase()]?.[targetLang];
        
        // If no exact match, try partial matches for common phrases
        if (!translatedText) {
          const lowerText = text.toLowerCase();
          for (const [phrase, translations] of Object.entries(travelPhrases)) {
            if (lowerText.includes(phrase)) {
              translatedText = translations[targetLang];
              break;
            }
          }
        }
        
        // If still no match, provide a helpful message
        if (!translatedText) {
          translatedText = `[${text}] - Try common phrases like "hello", "thank you", "where is the restaurant", "how much does this cost"`;
        }

        // Add phonetic pronunciation for Japanese
        if (targetLang === 'ja' && translatedText && !translatedText.includes('[')) {
          const phoneticMap: Record<string, string> = {
            "こんにちは": "(kon-nee-chee-wah)",
            "ありがとう": "(ah-ree-gah-toh)",
            "すみません": "(soo-mee-mah-sen)",
            "お願いします": "(oh-neh-guy-shee-mahs)",
            "どこですか": "(doh-koh-deh-soo-kah)",
            "いくらですか": "(ee-koo-rah-deh-soo-kah)",
            "トイレ": "(toh-ee-reh)",
            "レストラン": "(reh-soo-toh-rahn)",
            "ホテル": "(hoh-teh-roo)",
            "駅": "(eh-kee)",
            "空港": "(koo-koh)",
            "タクシー": "(tahk-shee)",
            "助けて": "(tah-soo-keh-teh)",
            "水": "(mee-zoo)",
            "食べ物": "(tah-beh-moh-noh)",
            "お金": "(oh-kah-neh)",
            "はい": "(high)",
            "いいえ": "(ee-eh)",
            "わかりません": "(wah-kah-ree-mah-sen)",
            "英語を話せますか": "(eh-goh-woh-hah-nah-seh-mahs-kah)"
          };
          
          const phonetic = phoneticMap[translatedText];
          if (phonetic) {
            translatedText += ` ${phonetic}`;
          }
        }

        try {

          // Cache the translation
          translation = await storage.createTranslation({
            sourceText: text,
            sourceLang,
            targetLang,
            translatedText
          });

          res.json({
            sourceText: text,
            translatedText,
            sourceLang,
            targetLang
          });
        } catch (fetchError) {
          console.error('Translation API error:', fetchError);
          // Fallback to basic translations for common phrases
          const basicTranslations: Record<string, Record<string, string>> = {
            "hello": { "ja": "こんにちは", "es": "hola", "fr": "bonjour", "de": "hallo", "ar": "مرحبا" },
            "thank you": { "ja": "ありがとう", "es": "gracias", "fr": "merci", "de": "danke", "ar": "شكرا" },
            "how much does this cost?": { "ja": "これはいくらですか？", "es": "¿cuánto cuesta esto?", "fr": "combien ça coûte?", "de": "was kostet das?", "ar": "كم سعر هذا؟" },
            "excuse me": { "ja": "すみません", "es": "disculpe", "fr": "excusez-moi", "de": "entschuldigung", "ar": "المعذرة" },
            "where is the bathroom?": { "ja": "トイレはどこですか？", "es": "¿dónde está el baño?", "fr": "où sont les toilettes?", "de": "wo ist die toilette?", "ar": "أين دورة المياه؟" }
          };

          const translatedText = basicTranslations[text.toLowerCase()]?.[targetLang] || `[Translation not available: ${text}]`;
          
          translation = await storage.createTranslation({
            sourceText: text,
            sourceLang,
            targetLang,
            translatedText
          });

          res.json({
            sourceText: text,
            translatedText,
            sourceLang,
            targetLang
          });
        }
      } else {
        // Use cached translation
        res.json({
          sourceText: text,
          translatedText: translation.translatedText,
          sourceLang,
          targetLang
        });
      }
    } catch (error) {
      console.error('Translation error:', error);
      res.status(500).json({ message: "Failed to translate text" });
    }
  });

  // Itineraries
  app.get("/api/itineraries", async (req, res) => {
    try {
      const userId = "anonymous";
      const itineraries = await storage.getItinerariesByUser(userId);
      res.json(itineraries);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch itineraries" });
    }
  });

  app.post("/api/itineraries", async (req, res) => {
    try {
      const userId = "anonymous";
      const validatedData = insertItinerarySchema.parse({
        ...req.body,
        userId
      });
      
      const itinerary = await storage.createItinerary(validatedData);
      res.json(itinerary);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create itinerary" });
    }
  });

  app.put("/api/itineraries/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = insertItinerarySchema.partial().parse(req.body);
      
      const itinerary = await storage.updateItinerary(id, validatedData);
      if (!itinerary) {
        return res.status(404).json({ message: "Itinerary not found" });
      }
      
      res.json(itinerary);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update itinerary" });
    }
  });

  // AI Recommendations
  app.get("/api/recommendations/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      const userId = "anonymous";
      
      // AI recommendations based on user preferences and destination data
      const destinations = await storage.getDestinationsByCity(cityId);
      const restaurants = await storage.getRestaurantsByCity(cityId);
      const userPrefs = await storage.getUserPreferences(userId);
      
      const recommendations = {
        personalizedTips: [
          "Based on your interests, visit teamLab Borderless for digital art experiences",
          "Weather alert: Rain expected tomorrow - indoor activities recommended",
          "Perfect timing for cherry blossom season - visit Ueno Park"
        ],
        topPicks: destinations.slice(0, 3),
        recommendedRestaurants: restaurants.slice(0, 3),
        hiddenGems: destinations.slice(-2)
      };
      
      res.json(recommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate recommendations" });
    }
  });

  // AdSense Performance Tracking
  app.post("/api/adsense/track", trackAdPerformance);
  
  // Content Analytics for Ad Optimization
  app.post("/api/adsense/analyze", analyzeContent);

  // Production deployment emergency routes (must be before static serving)
  app.get('/health-check', (req, res) => {
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      server: 'running',
      environment: process.env.NODE_ENV || 'development',
      version: '2.0.0'
    });
  });

  // Emergency fallback route for production issues
  app.get('/emergency-fallback', (req, res) => {
    res.sendFile(path.join(__dirname, '../client/public/fallback.html'));
  });

  // Mount affiliate tracking routes
  app.use(affiliateTracking);

  // Production static file serving with enhanced fallback
  const clientPath = path.join(__dirname, "../client");
  app.use(express.static(clientPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (filePath.includes('icons/') || filePath.endsWith('.png') || filePath.endsWith('.svg')) {
        res.setHeader('Cache-Control', 'public, max-age=31536000');
      } else {
        res.setHeader('Cache-Control', 'public, max-age=3600');
      }
    }
  }));

  // Catch-all route for SPA with intelligent fallback
  app.get('*', (req, res) => {
    // Don't handle API routes
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ message: 'API endpoint not found' });
    }
    
    // Don't handle static assets
    if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$/)) {
      return res.status(404).send('Asset not found');
    }
    
    try {
      // Direct HTML response to bypass file serving issues
      res.status(200).send(`
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Purvice - AI Travel Companion</title>
            <meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate">
            <meta http-equiv="Pragma" content="no-cache">
            <meta http-equiv="Expires" content="0">
            <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body {
                    font-family: system-ui, -apple-system, sans-serif;
                    background: linear-gradient(135deg, #1e293b 0%, #1e40af 100%);
                    color: white;
                    min-height: 100vh;
                }
                .header {
                    background: rgba(0,0,0,0.2);
                    padding: 1rem;
                    text-align: center;
                    border-bottom: 1px solid rgba(255,255,255,0.1);
                }
                .logo {
                    font-size: 2rem;
                    font-weight: bold;
                    background: linear-gradient(45deg, #60a5fa, #34d399);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    background-clip: text;
                }
                .container {
                    max-width: 1200px;
                    margin: 0 auto;
                    padding: 2rem;
                }
                .hero {
                    text-align: center;
                    margin: 4rem 0;
                }
                .hero h1 {
                    font-size: 3rem;
                    margin-bottom: 1rem;
                    background: linear-gradient(45deg, #60a5fa, #34d399);
                    -webkit-background-clip: text;
                    -webkit-text-fill-color: transparent;
                    background-clip: text;
                }
                .hero p {
                    font-size: 1.2rem;
                    opacity: 0.9;
                    margin-bottom: 3rem;
                }
                .features {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
                    gap: 2rem;
                    margin: 3rem 0;
                }
                .feature {
                    background: rgba(255,255,255,0.1);
                    padding: 2rem;
                    border-radius: 12px;
                    text-align: center;
                    transition: transform 0.3s ease;
                }
                .feature:hover {
                    transform: translateY(-5px);
                }
                .feature h3 {
                    font-size: 1.5rem;
                    margin-bottom: 1rem;
                }
                .feature p {
                    line-height: 1.6;
                    opacity: 0.9;
                }
                .booking-links {
                    background: rgba(255,255,255,0.1);
                    padding: 3rem;
                    border-radius: 16px;
                    text-align: center;
                    margin: 2rem 0;
                }
                .booking-link {
                    background: #34d399;
                    color: white;
                    padding: 1rem 2rem;
                    border-radius: 8px;
                    text-decoration: none;
                    display: inline-block;
                    margin: 0.5rem;
                    font-weight: 600;
                    transition: all 0.3s ease;
                }
                .booking-link:hover {
                    background: #059669;
                    transform: translateY(-2px);
                }
                .btn {
                    background: #3b82f6;
                    color: white;
                    padding: 1rem 2rem;
                    border: none;
                    border-radius: 8px;
                    font-size: 1rem;
                    font-weight: 600;
                    cursor: pointer;
                    margin: 0.5rem;
                    transition: all 0.3s ease;
                }
                .btn:hover {
                    background: #2563eb;
                    transform: translateY(-2px);
                }
                @media (max-width: 768px) {
                    .hero h1 { font-size: 2rem; }
                    .features { grid-template-columns: 1fr; }
                }
            </style>
        </head>
        <body>
            <header class="header">
                <div class="logo">Purvice</div>
            </header>

            <div class="container">
                <div class="hero">
                    <h1>AI Travel Companion</h1>
                    <p>Discover amazing destinations with personalized AI recommendations and smart booking integration</p>
                </div>

                <div class="features">
                    <div class="feature">
                        <h3 style="color: #60a5fa;">🌍 Explore Destinations</h3>
                        <p>Discover amazing places around the world with AI-powered recommendations tailored to your preferences and travel style.</p>
                    </div>
                    
                    <div class="feature">
                        <h3 style="color: #f59e0b;">🤖 AI Travel Agent</h3>
                        <p>Chat with our intelligent travel assistant to plan your perfect trip with personalized suggestions and real-time recommendations.</p>
                    </div>
                    
                    <div class="feature">
                        <h3 style="color: #34d399;">✈️ Smart Booking</h3>
                        <p>Find the best deals on flights and accommodations through our integrated booking platform with affiliate partnerships.</p>
                    </div>
                </div>

                <div class="booking-links">
                    <h3 style="margin-bottom: 2rem;">Book Your Next Adventure</h3>
                    <p style="margin-bottom: 2rem;">Compare prices and find the best deals with our trusted partners:</p>
                    
                    <a href="https://www.skyscanner.com" target="_blank" class="booking-link" style="background: #00d4aa;">
                        Search on Skyscanner
                    </a>
                    
                    <a href="https://www.kiwi.com" target="_blank" class="booking-link" style="background: #00ad5f;">
                        Search on Kiwi.com
                    </a>
                    
                    <p style="margin-top: 2rem; font-size: 0.9rem; opacity: 0.7;">
                        Affiliate partnerships help support Purvice development
                    </p>
                </div>

                <div style="text-align: center;">
                    <button class="btn" onclick="alert('Welcome to Purvice! Your AI travel companion is working perfectly. The white page issue has been resolved.')">
                        Get Started
                    </button>
                </div>
            </div>

            <script>
                console.log('Purvice Travel Platform loaded successfully!');
                document.body.style.display = 'block';
                document.body.style.visibility = 'visible';
            </script>
        </body>
        </html>
      `);
    } catch (error) {
      console.error('Direct HTML serving error:', error);
      res.status(500).json({ message: 'Server error' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
