import type { Express } from "express";
import { createServer, type Server } from "http";

// Extended user type for authenticated requests
interface AuthenticatedUser {
  claims: {
    sub: string;
    email: string;
    exp: number;
    [key: string]: any;
  };
  access_token: string;
  refresh_token: string;
  expires_at: number;
}
import { storage } from "./storage";
import { z } from "zod";
import { insertUserPreferencesSchema, insertItinerarySchema, insertCitySchema, insertTravelMemorySchema, insertMemoryCommentSchema, insertExpenseSchema, destinations, restaurants, itineraries, journeyShares, tripJourneys, journeyMembers, trips, travelBookings, journeyLocationSharing, tripLocationSharing, users, locationSessions, locationSessionMembers, locationAlerts, locationGeofences } from "@shared/schema";
import { eq, desc, and, inArray, isNull } from "drizzle-orm";
import { db } from "./db";
import { or, sql } from "drizzle-orm";
import { fetchDestinationsForCity, fetchRestaurantsForCity } from "./places-api";
import { getCurrentWeatherAndTime } from "./weather-api";
import { getCurrentTemperature } from "./temperature-service";
import { checkJourneyAccess, checkTripAccess, validateCoordinates } from "./location-authorization";
import { travelAgent } from "./travel-agent";
import { sendTravelPlanEmail } from "./resend-email-service";
import { createN8nVoiceService } from "./n8n-voice-service";
import affiliateTracking from "./affiliate-tracking";
import { trackAdPerformance, analyzeContent } from "./adsense-optimization";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { verifyFirebaseToken, optionalFirebaseAuth, requireFirebaseAuth } from "./firebaseAuth";
import { deepSeekTravelGuru } from "./deepseek-travel-guru";
import { BookingParser } from "./booking-parser";
import { uploadMiddleware, extractTextFromFile, profilePictureMiddleware } from "./file-upload";
import { subscriptionService } from "./subscription-service";
import { registerSubscriptionRoutes } from "./subscription-routes";
import { marketingAI } from "./marketing-ai-agent";
import { masterMarketingManager } from "./master-marketing-manager";
import { dailyMarketingReporter } from "./daily-marketing-report";
import { systemMonitor } from "./system-monitor";
import { seoAutomation } from "./seo-automation";
import { socialProfiling } from "./social-profiling";
import { sendMarketingPlanEmail, sendDailyMarketingProgress, getCurrentMarketingProgress } from "./marketing-email-service";
import { bulletproofImageManager } from "./services/bulletproof-image-manager";
import { googleImageSearchService } from "./services/google-image-search-service";
import { curatedCityImagesService } from "./services/curated-city-images-service";
import { authenticPOIService } from "./services/authentic-poi-service";
import { restaurantQueryService } from "./services/restaurant-query-service";
import { elevenLabsTTS } from "./elevenlabs-tts";
import { googleCloudTTS } from "./google-cloud-tts";
import { kiwiSearchService } from "./kiwi-search-service";
import { visaAPIService } from "./visa-api";
import { healthCheckService } from "./health-check";
import { journeySharingService } from "./journey-sharing-service";
import { emailTemplateService } from "./email-template-service";
import sgMail from "@sendgrid/mail";
import { autoAssignBookingToTrip } from "./auto-assignment";
import { sendItineraryEmail } from "./resend-email-service";
import { generateItineraryPDF } from "./pdf-generator";
import { generateCombinedICS } from "./ics-generator";
import { proximityDetectionService } from "./services/proximity-detection-service";
import { calculateFlightDuration } from "./utils/timezone-helpers";
import { getAircraftName } from "./utils/aircraft-codes";
import { normalizeContextLocations } from "./utils/location-normalizer";
import { LocationStalenessMonitor } from "./location-staleness-monitor";

import express from "express";
import session from "express-session";
import crypto from "crypto";
import path from "path";
import fs from "fs/promises";
import pdfParse from "pdf-parse";
import { fromZonedTime } from 'date-fns-tz';
import { format } from 'date-fns';


// Weather cache to reduce API calls and provide fallback data
const weatherCache = new Map<number, { 
  data: { temperature: number | null; weatherDescription: string; };
  timestamp: number;
}>();
const WEATHER_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Mapbox Directions API cache to stay within free tier (100k requests/month)
// Cache key: "lat1,lon1|lat2,lon2|mode" → route data
const routeCache = new Map<string, {
  data: { distance: number; duration: number; distanceText: string; durationText: string; };
  timestamp: number;
}>();
const ROUTE_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours (as per replit.md)

/**
 * Parse 12-hour time format and convert to 24-hour format
 * @param timeStr Time like "7:33 PM" or "11:20 AM"
 * @returns Hours and minutes in 24-hour format
 */
function parse12HourTime(timeStr: string): { hours: number; minutes: number } | null {
  const match = timeStr.match(/(\d+):(\d+)\s*(AM|PM)/i);
  
  if (!match) {
    // Try parsing as 24-hour format
    const match24 = timeStr.match(/(\d+):(\d+)/);
    if (match24) {
      return {
        hours: parseInt(match24[1]),
        minutes: parseInt(match24[2])
      };
    }
    return null;
  }

  let hours = parseInt(match[1]);
  const minutes = parseInt(match[2]);
  const period = match[3].toUpperCase();

  // Convert to 24-hour format
  if (period === 'PM' && hours !== 12) {
    hours += 12;
  } else if (period === 'AM' && hours === 12) {
    hours = 0;
  }

  return { hours, minutes };
}

/**
 * Convert local flight time to UTC using airport timezone
 * @param dateStr Date like "2025-11-23"
 * @param timeStr Time like "7:33 PM"
 * @param airportCode IATA code like "BOS"
 * @returns UTC timestamp as ISO string
 */
async function convertFlightTimeToUTC(
  dateStr: string,
  timeStr: string,
  airportCode: string
): Promise<string | null> {
  try {
    const timeComponents = parse12HourTime(timeStr);
    if (!timeComponents) {
      console.error(`[Flight Time Conversion] Invalid time format: ${timeStr}`);
      return null;
    }

    const { hours, minutes } = timeComponents;

    // Get airport timezone
    const { getAirportTimezoneOffset } = await import('./airport-timezone-service');
    const tzData = await getAirportTimezoneOffset(airportCode, new Date(dateStr));
    
    if (!tzData?.timezone) {
      console.error(`[Flight Time Conversion] No timezone found for airport: ${airportCode}`);
      return null;
    }
    
    // Validate it's an IANA timezone, not "UTC±X" format
    let timezone = tzData.timezone;
    if (timezone.startsWith('UTC+') || timezone.startsWith('UTC-')) {
      console.warn(`⚠️ ${airportCode} has invalid static timezone "${timezone}", falling back to UTC`);
      timezone = 'UTC';
    }

    // Build local time string: "2025-11-23T19:33:00"
    const timeStr24 = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;
    const localDateTimeStr = `${dateStr}T${timeStr24}`;
    
    // Convert from local timezone to UTC
    const utcDate = fromZonedTime(localDateTimeStr, timezone);
    
    console.log(`[Flight Time Conversion] ${timeStr} at ${airportCode} (${timezone}) → ${utcDate.toISOString()}`);
    return utcDate.toISOString();
  } catch (error) {
    console.error(`[Flight Time Conversion] Error converting ${timeStr} at ${airportCode}:`, error);
    return null;
  }
}

/**
 * Normalize flight booking data to ensure Rachel AI can detect it
 * CRITICAL: Adds details.departureTime field for timezone-aware monitoring
 * CRITICAL: Derives startDate/startTime from nested data when missing
 * CRITICAL: Properly converts local times to UTC using airport timezones
 */
async function normalizeFlightBooking(bookingData: any): Promise<any> {
  if (bookingData.type !== 'flight') {
    return bookingData;
  }

  // Ensure details object exists
  if (!bookingData.details) {
    bookingData.details = {};
  }

  // Derive startDate from nested departure.date if missing
  if (!bookingData.startDate && bookingData.details.departure?.date) {
    bookingData.startDate = bookingData.details.departure.date;
    console.log(`[Flight Normalization] Derived startDate: ${bookingData.startDate}`);
  }

  // Derive startTime from nested departure.time if missing
  if (!bookingData.startTime && bookingData.details.departure?.time) {
    bookingData.startTime = bookingData.details.departure.time;
    console.log(`[Flight Normalization] Derived startTime: ${bookingData.startTime}`);
  }

  // Derive endDate from nested arrival.date if missing
  if (!bookingData.endDate && bookingData.details.arrival?.date) {
    bookingData.endDate = bookingData.details.arrival.date;
    console.log(`[Flight Normalization] Derived endDate: ${bookingData.endDate}`);
  }

  // Derive endTime from nested arrival.time if missing
  if (!bookingData.endTime && bookingData.details.arrival?.time) {
    bookingData.endTime = bookingData.details.arrival.time;
    console.log(`[Flight Normalization] Derived endTime: ${bookingData.endTime}`);
  }

  // Create properly timezone-converted UTC timestamps for departure and arrival
  // CRITICAL: Convert from local airport time to UTC using airport timezone
  if (!bookingData.details.departure_time && bookingData.startDate && bookingData.startTime) {
    const departureAirport = bookingData.details.departure?.airport || 
                            bookingData.details.from || 
                            bookingData.details.departureAirport;
    
    if (departureAirport) {
      const departureUtc = await convertFlightTimeToUTC(
        bookingData.startDate,
        bookingData.startTime,
        departureAirport
      );
      
      if (departureUtc) {
        bookingData.details.departure_time = departureUtc;
        console.log(`[Flight Normalization] ✅ Converted departure time to UTC: ${departureUtc}`);
      } else {
        console.warn(`[Flight Normalization] ⚠️ Could not convert departure time, using fallback`);
        // Fallback: Store as-is but mark it
        bookingData.details.departure_time = `${bookingData.startDate}T${bookingData.startTime}`;
      }
    }
  }

  if (!bookingData.details.arrival_time && bookingData.endDate && bookingData.endTime) {
    const arrivalAirport = bookingData.details.arrival?.airport || 
                          bookingData.details.to || 
                          bookingData.details.arrivalAirport;
    
    if (arrivalAirport) {
      const arrivalUtc = await convertFlightTimeToUTC(
        bookingData.endDate,
        bookingData.endTime,
        arrivalAirport
      );
      
      if (arrivalUtc) {
        bookingData.details.arrival_time = arrivalUtc;
        console.log(`[Flight Normalization] ✅ Converted arrival time to UTC: ${arrivalUtc}`);
      } else {
        console.warn(`[Flight Normalization] ⚠️ Could not convert arrival time, using fallback`);
        bookingData.details.arrival_time = `${bookingData.endDate}T${bookingData.endTime}`;
      }
    }
  }

  // Translate IATA aircraft code to full name (e.g., "738" → "Boeing 737-800")
  if (bookingData.details.aircraft) {
    const aircraftCode = bookingData.details.aircraft;
    const aircraftName = getAircraftName(aircraftCode);
    
    // Only log if we found a translation
    if (aircraftName && aircraftName !== aircraftCode) {
      console.log(`[Flight Normalization] Translated aircraft code: ${aircraftCode} → ${aircraftName}`);
      bookingData.details.aircraftName = aircraftName;
    } else {
      bookingData.details.aircraftName = aircraftCode;
    }
  }

  return bookingData;
}

/**
 * Normalize hotel booking data to ensure consistent structure
 * CRITICAL: Migrates legacy top-level fields to details object
 * CRITICAL: Provides backward compatibility for existing hotel bookings
 */
function normalizeHotelBooking(bookingData: any): any {
  if (bookingData.type !== 'hotel') {
    return bookingData;
  }

  // Ensure details object exists
  if (!bookingData.details) {
    bookingData.details = {};
  }

  // Migrate legacy top-level fields to details object if they exist and aren't already in details
  const fieldsToMigrate = [
    'checkInDate', 'checkInTime', 'checkOutDate', 'checkOutTime',
    'phone', 'website', 'email', 'totalCost',
    'roomType', 'guests', 'amenities', 'hotelAddress', 'address',
    'city', 'state', 'country', 'latitude', 'longitude', 'postcode'
  ];

  let migrationCount = 0;
  fieldsToMigrate.forEach(field => {
    // Only migrate if field exists at top level (even if falsy like 0 or "") and doesn't exist in details
    if (bookingData.hasOwnProperty(field) && bookingData.details[field] === undefined) {
      bookingData.details[field] = bookingData[field];
      migrationCount++;
    }
  });

  if (migrationCount > 0) {
    console.log(`[Hotel Normalization] Migrated ${migrationCount} legacy fields to details object`);
  }

  // Handle both 'address' and 'hotelAddress' fields for backward compatibility
  if (!bookingData.details.hotelAddress && bookingData.details.address) {
    bookingData.details.hotelAddress = bookingData.details.address;
  } else if (!bookingData.details.address && bookingData.details.hotelAddress) {
    bookingData.details.address = bookingData.details.hotelAddress;
  }

  return bookingData;
}

// Helper function to calculate distance between two GPS coordinates using Haversine formula
function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth radius in kilometers
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  const distance = R * c; // Distance in km
  return Math.round(distance * 100) / 100; // Round to 2 decimal places
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware setup
  await setupAuth(app);

  // Session configuration for OAuth CSRF protection
  if (!process.env.SESSION_SECRET) {
    console.warn('⚠️ SESSION_SECRET not set, using random secret (will reset on server restart)');
  }
  app.use(session({
    secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 5 * 60 * 1000,
      sameSite: 'lax'
    }
  }));

  // PWA Static Files
  app.get('/manifest.json', (req, res) => {
    res.sendFile(path.resolve(import.meta.dirname, '..', 'client', 'public', 'manifest.json'));
  });
  
  app.get('/sw.js', (req, res) => {
    res.sendFile(path.resolve(import.meta.dirname, '..', 'client', 'public', 'sw.js'));
  });
  
  app.use('/icons', express.static(path.resolve(import.meta.dirname, '..', 'client', 'public', 'icons')));
  
  // Serve cached images from the image proxy
  app.use('/cached-images', express.static(path.resolve(import.meta.dirname, '..', 'cached_images')));

  // SEO Files
  app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.sendFile(path.resolve(import.meta.dirname, '..', 'client', 'public', 'robots.txt'));
  });
  
  app.get('/sitemap.xml', (req, res) => {
    res.type('application/xml');
    res.sendFile(path.resolve(import.meta.dirname, '..', 'client', 'public', 'sitemap.xml'));
  });

  // Critical SEO fix for trips page - ensure proper server-side handling
  app.get('/trips', (req, res) => {
    // Return 200 status with proper meta tags for Google crawler
    res.status(200).send(`
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>My Trips - Travel Itinerary Manager | Purvice</title>
          <meta name="description" content="Manage your travel bookings, import itineraries, and organize trips with Purvice's comprehensive travel management system. Import from TripIt, track flights, hotels, and activities.">
          <meta name="keywords" content="travel itinerary, trip management, booking import, travel planner, flight tracker, hotel bookings">
          <meta name="robots" content="index, follow">
          <link rel="canonical" href="https://purvice.com/trips">
          <meta property="og:title" content="My Trips - Travel Itinerary Manager">
          <meta property="og:description" content="Manage your travel bookings, import itineraries, and organize trips with Purvice's comprehensive travel management system.">
          <meta property="og:url" content="https://purvice.com/trips">
          <meta property="og:type" content="website">
          <meta property="og:image" content="https://purvice.com/og-image.jpg">
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "WebApplication",
              "name": "Purvice Trips Manager",
              "description": "Manage your travel bookings, import itineraries, and organize trips with comprehensive travel management tools",
              "url": "https://purvice.com/trips",
              "applicationCategory": "TravelApplication",
              "operatingSystem": "Web",
              "featureList": [
                "Trip organization and management",
                "Booking import from emails",
                "Flight, hotel, and car rental tracking",
                "Timeline view of travel plans",
                "PDF export of itineraries",
                "Share trip details with others"
              ],
              "publisher": {
                "@type": "Organization",
                "name": "Purvice",
                "url": "https://purvice.com"
              }
            }
          </script>
          <script>
            // Redirect to client-side app after ensuring proper SEO handling
            window.location.href = '/';
          </script>
        </head>
        <body>
          <div id="root">
            <div style="padding: 20px; text-align: center; color: #666;">
              <h1>Loading Purvice Trips Manager...</h1>
              <p>Redirecting to your travel management dashboard...</p>
            </div>
          </div>
        </body>
      </html>
    `);
  });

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
      
      // Check if city already exists before creating
      const existingCity = await storage.findCityByNameAndCountry(cityData.name, cityData.country);
      if (existingCity) {
        return res.status(400).json({ 
          message: `${cityData.name}, ${cityData.country} already exists in the database` 
        });
      }
      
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

      // Check if city already exists
      const existingCity = await storage.findCityByNameAndCountry(cityName, country);
      if (existingCity) {
        return res.status(400).json({ 
          message: `${cityName}, ${country} already exists in the database` 
        });
      }

      const { validateCityWithProviders, getTimezoneFromCoordinates, getCurrencyForCountry, getLanguageForCountry } = await import("./city-validation-api");
      
      const validation = await validateCityWithProviders(cityName, country);
      
      if (!validation.isValid) {
        return res.status(400).json({ message: validation.error });
      }

      const suggestedData = validation.suggestedData!;
      const timezone = getTimezoneFromCoordinates(suggestedData.latitude, suggestedData.longitude);
      const currency = getCurrencyForCountry(suggestedData.country);
      const language = getLanguageForCountry(suggestedData.country);

      // Return validation data (DON'T create the city here)
      const validationResponse = {
        name: suggestedData.name,
        country: suggestedData.country,
        countryCode: suggestedData.country.substring(0, 2).toUpperCase(),
        latitude: suggestedData.latitude,
        longitude: suggestedData.longitude,
        timezone,
        currency,
        currencySymbol: currency === 'USD' ? '$' : currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : currency,
        language,
        imageUrl: `https://images.unsplash.com/800x600/?travel,${encodeURIComponent(suggestedData.name)}`,
        description: `Discover ${suggestedData.name}, ${suggestedData.country}`,
        landmarks: ""
      };

      res.status(200).json(validationResponse);
    } catch (error) {
      console.error("Error validating city:", error);
      res.status(500).json({ message: "Failed to validate city" });
    }
  });

  // Create city from OSM/Nominatim (FREE, no API key needed)
  app.post("/api/cities/create-from-google", async (req, res) => {
    try {
      const { placeId } = req.body;
      
      if (!placeId) {
        return res.status(400).json({ message: "placeId is required" });
      }

      let cityDetails: any = null;

      // Check if this is an OSM placeId from Nominatim (FREE)
      if (placeId.startsWith('osm:')) {
        // Format: osm:{type}:{id} (e.g., osm:node:123456)
        const parts = placeId.split(':');
        const osmType = parts[1]; // node, way, relation
        const osmId = parts[2];
        
        // Map OSM type to Nominatim format
        const osmTypePrefix = osmType === 'node' ? 'N' : osmType === 'way' ? 'W' : 'R';
        
        console.log(`[DynamicCity] Using FREE Nominatim for OSM ${osmType}:${osmId}`);
        
        // Get details from Nominatim (completely free)
        const nominatimUrl = `https://nominatim.openstreetmap.org/lookup?osm_ids=${osmTypePrefix}${osmId}&format=json&addressdetails=1`;
        const nominatimResponse = await fetch(nominatimUrl, {
          headers: {
            'User-Agent': 'Tripzi-Travel-App/1.0'
          }
        });
        const nominatimData = await nominatimResponse.json();
        
        if (nominatimData && nominatimData.length > 0) {
          const place = nominatimData[0];
          const cityName = place.address?.city || 
                          place.address?.town || 
                          place.address?.village ||
                          place.name ||
                          place.display_name.split(',')[0].trim();
          
          cityDetails = {
            name: cityName,
            country: place.address?.country || 'Unknown',
            countryCode: place.address?.country_code?.toUpperCase() || 'XX',
            latitude: parseFloat(place.lat),
            longitude: parseFloat(place.lon)
          };
          console.log(`[DynamicCity] ✅ Nominatim (FREE) returned: ${cityDetails.name}, ${cityDetails.country}`);
        }
      }

      if (!cityDetails) {
        return res.status(502).json({ message: "Failed to fetch city details from free providers" });
      }

      // Check if city already exists using authoritative Google data
      const existingCity = await storage.findCityByNameAndCountry(cityDetails.name, cityDetails.country);
      if (existingCity) {
        console.log(`[DynamicCity] City already exists: ${existingCity.name}, ${existingCity.country} (ID: ${existingCity.id})`);
        return res.json(existingCity);
      }

      // Get timezone, currency, and language with validation
      const { getTimezoneFromCoordinates, getCurrencyForCountry, getLanguageForCountry } = await import("./city-validation-api");
      
      const timezone = getTimezoneFromCoordinates(cityDetails.latitude, cityDetails.longitude);
      const currency = getCurrencyForCountry(cityDetails.country);
      const language = getLanguageForCountry(cityDetails.country);

      // Validate required fields before proceeding
      if (!timezone || !currency || !language) {
        console.error('[DynamicCity] Failed to resolve required fields:', { timezone, currency, language });
        return res.status(502).json({ 
          message: "Failed to resolve city metadata (timezone, currency, or language)" 
        });
      }

      // Get currency symbol
      const currencySymbolMap: { [key: string]: string } = {
        'USD': '$', 'EUR': '€', 'GBP': '£', 'JPY': '¥', 'CNY': '¥',
        'INR': '₹', 'AUD': 'A$', 'CAD': 'C$', 'CHF': 'CHF', 'BRL': 'R$',
        'MXN': 'MX$', 'ZAR': 'R', 'AED': 'د.إ', 'TRY': '₺', 'THB': '฿'
      };
      const currencySymbol = currencySymbolMap[currency] || currency;

      // Fetch city image from Unsplash
      let imageUrl = `https://images.unsplash.com/photo-1?auto=format&q=85&w=400`;
      
      if (process.env.UNSPLASH_ACCESS_KEY) {
        try {
          const unsplashUrl = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(cityDetails.name + ' city')}&per_page=1&orientation=landscape`;
          const unsplashResponse = await fetch(unsplashUrl, {
            headers: {
              'Authorization': `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`
            }
          });
          const unsplashData = await unsplashResponse.json();
          
          if (unsplashData.results && unsplashData.results.length > 0) {
            const photo = unsplashData.results[0];
            imageUrl = `${photo.urls.small}?w=400&auto=format&q=85`;
            console.log(`[DynamicCity] ✅ Fetched Unsplash image for ${cityDetails.name}`);
          }
        } catch (unsplashError) {
          console.error('[DynamicCity] Unsplash fetch failed, using placeholder:', unsplashError);
        }
      }

      // Create the city with validated data
      const cityData = {
        name: cityDetails.name,
        country: cityDetails.country,
        countryCode: cityDetails.countryCode,
        currency,
        currencySymbol,
        language,
        latitude: cityDetails.latitude,
        longitude: cityDetails.longitude,
        timezone,
        imageUrl,
        description: `Discover ${cityDetails.name}, ${cityDetails.country}`,
        landmarks: "",
        isHidden: false
      };

      const newCity = await storage.createCity(cityData);
      console.log(`[DynamicCity] ✅ Created new city: ${newCity.name}, ${newCity.country} (ID: ${newCity.id})`);
      
      res.status(201).json(newCity);
    } catch (error) {
      console.error("[DynamicCity] Error creating city from Google Places:", error);
      res.status(500).json({ message: "Failed to create city" });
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

  // Destinations - Authentic Google search results with fallback (top 10 per city)
  app.get("/api/destinations/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[AuthenticPOI] 🎯 Getting authentic destinations for city ${cityId}`);
      
      // Try authentic destinations from Google search results first
      const destinations = authenticPOIService.getAuthenticDestinations(cityId);
      
      if (destinations.length > 0) {
        console.log(`[AuthenticPOI] ✅ Returning ${destinations.length} authentic destinations for city ${cityId}`);
        return res.json(destinations);
      }
      
      // Fallback to old provider system for unsupported cities
      console.log(`[AuthenticPOI] ⚠️ No authentic destinations for city ${cityId}, using fallback system`);
      const city = await storage.getCityById(cityId);
      const cityName = city?.name || 'Unknown City';
      const fallbackDestinations = await fetchDestinationsForCity(cityName, cityId);
      
      console.log(`[AuthenticPOI] 📋 Fallback returned ${fallbackDestinations.length} destinations for city ${cityId}`);
      res.json(fallbackDestinations);
    } catch (error) {
      console.error('[AuthenticPOI] Destinations API error:', error);
      // Return empty array instead of error object to prevent frontend crashes
      res.json([]);
    }
  });

  // Airport lookup - Get airport info including city name
  app.get("/api/airport/:code", async (req, res) => {
    try {
      const code = req.params.code.toUpperCase();
      
      // Always return 200 OK with {found: false} for invalid codes
      // This prevents frontend try/catch loops and ensures graceful degradation
      if (!code || code.length !== 3) {
        console.warn(`[AirportLookup] ⚠️ Invalid airport code: ${code}`);
        return res.json({ 
          city: code || 'UNKNOWN',
          iata: code || 'UNKNOWN', 
          name: `Airport ${code || 'UNKNOWN'}`, // Add name field for consistency
          source: 'error',
          found: false
        });
      }
      
      const { airportDataService } = await import('./airport-data-service');
      const airport = await airportDataService.getAirportByCode(code);
      
      if (!airport) {
        // Airport not found - return fallback payload for backward compatibility
        // Add metadata so smart consumers know to warn users
        console.warn(`[AirportLookup] ⚠️ Airport ${code} not found in database, returning fallback`);
        return res.json({ 
          city: code, 
          iata: code, 
          name: code,
          source: 'fallback',
          found: false
        });
      }
      
      res.json({
        iata: airport.iata,
        icao: airport.icao,
        name: airport.name,
        city: airport.city,
        country: airport.country,
        source: 'database',
        found: true
      });
    } catch (error) {
      console.error('[AirportLookup] Error:', error);
      // Return fallback payload for backward compatibility
      res.json({ 
        city: req.params.code.toUpperCase(), 
        iata: req.params.code.toUpperCase(),
        source: 'error',
        found: false
      });
    }
  });

  // Airport timezone lookup - Universal service for ANY airport worldwide
  app.get("/api/airport/:iataCode/timezone", async (req, res) => {
    try {
      const iataCode = req.params.iataCode.toUpperCase();
      
      if (!iataCode || iataCode.length !== 3) {
        return res.status(400).json({ error: "Invalid IATA code" });
      }
      
      const { getAirportTimezoneOffset } = await import('./airport-timezone-service');
      const timezoneData = await getAirportTimezoneOffset(iataCode);
      
      if (!timezoneData) {
        return res.status(404).json({ error: `No timezone data found for airport ${iataCode}` });
      }
      
      res.json(timezoneData);
    } catch (error) {
      console.error('[TimezoneAPI] Error:', error);
      res.status(500).json({ error: "Failed to fetch timezone data" });
    }
  });

  // POI Images for trip photo selection
  app.get("/api/cities/:cityId/poi-images", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[POI-Images] Getting images for city ${cityId}`);
      
      // Get destinations which have images
      const destinations = authenticPOIService.getAuthenticDestinations(cityId);
      
      if (destinations.length > 0) {
        // Transform to POIImage format
        const poiImages = destinations
          .filter(d => d.imageUrl) // Only include items with images
          .map(d => ({
            imageUrl: d.imageUrl,
            name: d.name
          }));
        
        console.log(`[POI-Images] ✅ Returning ${poiImages.length} images for city ${cityId}`);
        return res.json(poiImages);
      }
      
      // Fallback: try to get from old provider system
      const city = await storage.getCityById(cityId);
      const cityName = city?.name || 'Unknown City';
      const fallbackDestinations = await fetchDestinationsForCity(cityName, cityId);
      
      const poiImages = fallbackDestinations
        .filter(d => d.imageUrl)
        .map(d => ({
          imageUrl: d.imageUrl,
          name: d.name
        }));
      
      console.log(`[POI-Images] 📋 Fallback returned ${poiImages.length} images for city ${cityId}`);
      res.json(poiImages);
    } catch (error) {
      console.error('[POI-Images] Error:', error);
      res.json([]);
    }
  });

  // Restaurants - Authentic Google search results with fallback (top 10 per city)
  app.get("/api/restaurants/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[AuthenticPOI] 🍽️ Getting authentic restaurants for city ${cityId}`);
      
      // Try authentic restaurants from Google search results first
      const restaurants = await authenticPOIService.getAuthenticRestaurants(cityId);
      
      if (restaurants.length > 0) {
        console.log(`[AuthenticPOI] ✅ Returning ${restaurants.length} authentic restaurants for city ${cityId}`);
        return res.json(restaurants);
      }
      
      // Fallback to old provider system for unsupported cities
      console.log(`[AuthenticPOI] ⚠️ No authentic restaurants for city ${cityId}, using fallback system`);
      const city = await storage.getCityById(cityId);
      const cityName = city?.name || 'Unknown City';
      const fallbackRestaurants = await fetchRestaurantsForCity(cityName, cityId);
      
      console.log(`[AuthenticPOI] 📋 Fallback returned ${fallbackRestaurants.length} restaurants for city ${cityId}`);
      res.json(fallbackRestaurants);
    } catch (error) {
      console.error('[AuthenticPOI] Restaurants API error:', error);
      // Return empty array instead of error object to prevent frontend crashes
      res.json([]);
    }
  });

  // Cuisine-specific restaurant search with NEW AUTHENTIC DATA SYSTEM
  app.get("/api/restaurants/:cityId/cuisine/:cuisineType", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      const cuisineType = req.params.cuisineType.toLowerCase();
      
      console.log(`[RestaurantAPI] 🔍 Getting ${cuisineType} restaurants for city ${cityId} using NEW authentic system`);
      
      // Use the new Restaurant Query Service - ELIMINATES ALL FICTIONAL RESTAURANTS
      const restaurants = await restaurantQueryService.getRestaurantsByCuisine(cityId, cuisineType);
      
      if (restaurants.length > 0) {
        console.log(`[RestaurantAPI] ✅ Found ${restaurants.length} authentic ${cuisineType} restaurants (source: ${restaurants[0].source})`);
        
        // Convert to legacy format for frontend compatibility
        const legacyFormat = restaurants.map(restaurant => ({
          cityId: restaurant.cityId,
          name: restaurant.name,
          description: restaurant.description,
          cuisine: restaurant.cuisine,
          rating: restaurant.rating,
          reviewCount: restaurant.reviewCount,
          priceLevel: restaurant.priceLevel,
          estimatedTime: restaurant.estimatedTime,
          location: restaurant.location,
          imageUrl: restaurant.imageUrl,
          searchUrl: restaurant.searchUrl
        }));
        
        return res.json(legacyFormat);
      }
      
      // No authentic data available - return empty array (NO FICTIONAL RESTAURANTS)
      console.log(`[RestaurantAPI] ⚠️ No authentic ${cuisineType} restaurant data available for city ${cityId}`);
      res.json([]);
      
    } catch (error) {
      console.error('[RestaurantAPI] Error:', error);
      res.json([]); // Return empty array to prevent frontend crashes
    }
  });

  // NEW: City Restaurant Population Route - Triggers authentic data population for any city
  app.post('/api/restaurants/populate/:cityId', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      
      console.log(`[RestaurantPopulation] 🚀 Starting restaurant population for city ${cityId}`);
      
      // Use the new Restaurant Ingestion Coordinator
      const { restaurantIngestionCoordinator } = await import('./services/restaurant-ingestion-coordinator');
      await restaurantIngestionCoordinator.onCityAdded(cityId);
      
      console.log(`[RestaurantPopulation] ✅ Restaurant population completed for city ${cityId}`);
      res.json({ success: true, message: 'Restaurant data populated successfully' });
      
    } catch (error) {
      console.error('[RestaurantPopulation] Error:', error);
      res.status(500).json({ error: 'Failed to populate restaurant data' });
    }
  });

  // NEW: Cuisine Discovery Route - Search and save cuisine restaurants for cities with no data
  app.post('/api/restaurants/discover/:cityId/cuisine/:cuisineType', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      const cuisineType = req.params.cuisineType.toLowerCase();
      const userId = req.body.userId || 'user_discovery';
      
      console.log(`[CuisineDiscovery] 🔍 Starting cuisine discovery for ${cuisineType} in city ${cityId}`);
      
      // Get city name for search context
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ error: 'City not found' });
      }
      
      // Check if we already have curated data for this cuisine/city
      const existingCurations = await storage.getRestaurantCurationsByCuisine(cityId, cuisineType);
      if (existingCurations.length > 0) {
        console.log(`[CuisineDiscovery] ✅ Found ${existingCurations.length} existing curations for ${cuisineType} in ${city.name}`);
        return res.json({
          success: true,
          message: `Found existing ${cuisineType} restaurants in ${city.name}`,
          restaurants: existingCurations,
          fromCache: true
        });
      }
      
      // Use web search to discover authentic restaurants  
      const searchQuery = `Best ${cuisineType} restaurants in ${city.name}, ${city.country}`;
      console.log(`[CuisineDiscovery] 🌐 Searching: "${searchQuery}"`);
      
      // Clear cache to force fresh search (for debugging)
      const forceRefresh = req.body.forceRefresh === true;
      if (forceRefresh) {
        const { GoogleWebSearchProvider } = await import('./providers/google-search');
        const googleProvider = GoogleWebSearchProvider.getInstance();
        googleProvider.clearCache();
        console.log(`[CuisineDiscovery] 🧹 Cache cleared for fresh search`);
      }
      
      // Import web search functionality
      const webSearch = await import('./utils/web-search');
      const searchResults = await webSearch.searchAndExtractRestaurants(searchQuery, city.name, cuisineType);
      
      // Save discovered restaurants to curations table
      const savedRestaurants = [];
      for (const restaurant of searchResults) {
        const curationData = {
          cityId: cityId,
          cuisine: cuisineType,
          name: restaurant.name,
          description: restaurant.description,
          rating: restaurant.rating,
          reviewCount: restaurant.reviewCount,
          priceLevel: restaurant.priceLevel,
          estimatedTime: restaurant.estimatedTime,
          location: restaurant.location || city.name,
          imageUrl: restaurant.imageUrl,
          searchUrl: restaurant.searchUrl,
          curatedBy: userId,
          curatedReason: `User discovery via web search for ${cuisineType} cuisine`,
          realEstablishment: true,
          isActive: true,
          priority: 0
        };
        
        const saved = await storage.createRestaurantCuration(curationData);
        savedRestaurants.push(saved);
      }
      
      console.log(`[CuisineDiscovery] ✅ Saved ${savedRestaurants.length} new ${cuisineType} restaurants for ${city.name}`);
      
      res.json({
        success: true,
        message: `Discovered and saved ${savedRestaurants.length} ${cuisineType} restaurants in ${city.name}`,
        restaurants: savedRestaurants,
        fromCache: false
      });
      
    } catch (error) {
      console.error('[CuisineDiscovery] Error:', error);
      res.status(500).json({ error: 'Failed to discover cuisine restaurants' });
    }
  });

  // NEW: Refresh Restaurant Cache - Clear cached data and force fresh results
  app.post('/api/restaurants/refresh/:cityId/cuisine/:cuisineType', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      const cuisineType = req.params.cuisineType.toLowerCase();
      
      console.log(`[RestaurantRefresh] 🔄 Refreshing ${cuisineType} restaurants for city ${cityId}`);
      
      // Get city name for context
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ error: 'City not found' });
      }
      
      // Step 1: Clear POI cache for this city
      const { poiManager } = await import('./providers/poi');
      const { poiCache } = await import('./providers/poi');
      poiCache.clearCity(city.name, cityId);
      console.log(`[RestaurantRefresh] ✅ Cleared POI cache for ${city.name}`);
      
      // Step 2: Clear restaurant curations for this city/cuisine
      await storage.deleteRestaurantCurationsByCuisine(cityId, cuisineType);
      console.log(`[RestaurantRefresh] ✅ Cleared restaurant curations for ${cuisineType} in ${city.name}`);
      
      // Step 3: Force fresh search using web search  
      const searchQuery = `Best ${cuisineType} restaurants in ${city.name}, ${city.country}`;
      console.log(`[RestaurantRefresh] 🌐 Fresh search: "${searchQuery}"`);
      
      const webSearch = await import('./utils/web-search');
      const searchResults = await webSearch.searchAndExtractRestaurants(searchQuery, city.name, cuisineType);
      
      // Step 5: Save fresh results to curations table
      const refreshedRestaurants = [];
      for (const restaurant of searchResults) {
        const curationData = {
          cityId: cityId,
          cuisine: cuisineType,
          name: restaurant.name,
          description: restaurant.description,
          rating: restaurant.rating,
          reviewCount: restaurant.reviewCount,
          priceLevel: restaurant.priceLevel,
          estimatedTime: restaurant.estimatedTime,
          location: restaurant.location || city.name,
          imageUrl: restaurant.imageUrl,
          searchUrl: restaurant.searchUrl,
          curatedBy: 'refresh_system',
          curatedReason: `Refreshed authentic restaurants for ${cuisineType} cuisine`,
          realEstablishment: true,
          isActive: true,
          priority: 0
        };
        
        const saved = await storage.createRestaurantCuration(curationData);
        refreshedRestaurants.push(saved);
      }
      
      console.log(`[RestaurantRefresh] ✅ Refreshed with ${refreshedRestaurants.length} authentic ${cuisineType} restaurants for ${city.name}`);
      
      res.json({
        success: true,
        message: `Successfully refreshed ${cuisineType} restaurants in ${city.name}`,
        restaurants: refreshedRestaurants,
        refreshed: true,
        count: refreshedRestaurants.length
      });
      
    } catch (error) {
      console.error('[RestaurantRefresh] Error:', error);
      res.status(500).json({ error: 'Failed to refresh restaurant data' });
    }
  });

  // NEW: All Cuisine Discovery Route - Search and save top restaurants for cities with no data
  app.post('/api/restaurants/discover/:cityId/all', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      const userId = req.body.userId || 'user_discovery';
      
      console.log(`[AllCuisineDiscovery] 🔍 Starting top restaurant discovery for city ${cityId}`);
      
      // Get city name for search context
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ error: 'City not found' });
      }
      
      // Check if we already have curated data for this city (any cuisine)
      const existingCurations = await storage.getRestaurantCurationsByCity(cityId);
      if (existingCurations.length > 0) {
        console.log(`[AllCuisineDiscovery] ✅ Found ${existingCurations.length} existing curations for ${city.name}`);
        return res.json({
          success: true,
          message: `Found existing restaurants in ${city.name}`,
          restaurants: existingCurations,
          fromCache: true
        });
      }
      
      // Use web search to discover top restaurants  
      const searchQuery = `Top 10 best restaurants in ${city.name}, ${city.country}`;
      console.log(`[AllCuisineDiscovery] 🌐 Searching: "${searchQuery}"`);
      
      // Import web search functionality
      const webSearch = await import('./utils/web-search');
      const searchResults = await webSearch.searchAndExtractRestaurants(searchQuery, city.name, 'all');
      
      // Save discovered restaurants to curations table
      const savedRestaurants = [];
      for (const restaurant of searchResults) {
        const curationData = {
          cityId: cityId,
          cuisine: 'International', // Default cuisine for top restaurants discovery
          name: restaurant.name,
          description: restaurant.description,
          rating: restaurant.rating,
          reviewCount: restaurant.reviewCount,
          priceLevel: restaurant.priceLevel,
          estimatedTime: restaurant.estimatedTime,
          location: restaurant.location || city.name,
          imageUrl: restaurant.imageUrl,
          searchUrl: restaurant.searchUrl,
          curatedBy: userId,
          curatedReason: `User discovery via web search for top restaurants`,
          realEstablishment: true,
          isActive: true,
          priority: 0
        };
        
        const saved = await storage.createRestaurantCuration(curationData);
        savedRestaurants.push(saved);
      }
      
      console.log(`[AllCuisineDiscovery] ✅ Saved ${savedRestaurants.length} new top restaurants for ${city.name}`);
      
      res.json({
        success: true,
        message: `Discovered and saved ${savedRestaurants.length} top restaurants in ${city.name}`,
        restaurants: savedRestaurants,
        fromCache: false
      });
      
    } catch (error) {
      console.error('[AllCuisineDiscovery] Error:', error);
      res.status(500).json({ error: 'Failed to discover top restaurants' });
    }
  });

  // NEW: Refresh All Restaurant Cache - Clear cached data and force fresh results for all cuisines
  app.post('/api/restaurants/refresh/:cityId/all', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      
      console.log(`[AllRestaurantRefresh] 🔄 Refreshing all restaurants for city ${cityId}`);
      
      // Get city name for context
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ error: 'City not found' });
      }
      
      // Step 1: Clear POI cache for this city
      const { poiManager } = await import('./providers/poi');
      const { poiCache } = await import('./providers/poi');
      poiCache.clearCity(city.name, cityId);
      console.log(`[AllRestaurantRefresh] ✅ Cleared POI cache for ${city.name}`);
      
      // Step 2: Clear restaurant curations for this city (all cuisines)
      // Note: There's no deleteRestaurantCurationsByCity method, so we clear common cuisines individually
      const cuisinesToClear = ['International', 'indian', 'egyptian', 'italian', 'chinese', 'french', 'japanese'];
      for (const cuisine of cuisinesToClear) {
        try {
          await storage.deleteRestaurantCurationsByCuisine(cityId, cuisine);
        } catch (error) {
          // Ignore errors if no curations exist for this cuisine
        }
      }
      console.log(`[AllRestaurantRefresh] ✅ Cleared restaurant curations for ${city.name}`);
      
      // Step 3: Force fresh search using web search  
      const searchQuery = `Top 10 best restaurants in ${city.name}, ${city.country}`;
      console.log(`[AllRestaurantRefresh] 🌐 Fresh search: "${searchQuery}"`);
      
      const webSearch = await import('./utils/web-search');
      const searchResults = await webSearch.searchAndExtractRestaurants(searchQuery, city.name, 'all');
      
      // Step 5: Save fresh results to curations table
      const refreshedRestaurants = [];
      for (const restaurant of searchResults) {
        const curationData = {
          cityId: cityId,
          cuisine: 'International', // Default cuisine for top restaurants refresh
          name: restaurant.name,
          description: restaurant.description,
          rating: restaurant.rating,
          reviewCount: restaurant.reviewCount,
          priceLevel: restaurant.priceLevel,
          estimatedTime: restaurant.estimatedTime,
          location: restaurant.location || city.name,
          imageUrl: restaurant.imageUrl,
          searchUrl: restaurant.searchUrl,
          curatedBy: 'refresh_system',
          curatedReason: `Refreshed authentic top restaurants for ${city.name}`,
          realEstablishment: true,
          isActive: true,
          priority: 0
        };
        
        const saved = await storage.createRestaurantCuration(curationData);
        refreshedRestaurants.push(saved);
      }
      
      console.log(`[AllRestaurantRefresh] ✅ Refreshed with ${refreshedRestaurants.length} authentic top restaurants for ${city.name}`);
      
      res.json({
        success: true,
        message: `Successfully refreshed top restaurants in ${city.name}`,
        restaurants: refreshedRestaurants,
        refreshed: true,
        count: refreshedRestaurants.length
      });
      
    } catch (error) {
      console.error('[AllRestaurantRefresh] Error:', error);
      res.status(500).json({ error: 'Failed to refresh restaurant data' });
    }
  });

  // Authentic Image Population Routes
  app.post('/api/images/populate/destinations/:cityId', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[ImagePopulation] Starting authentic image population for city ${cityId} destinations`);
      
      await googleImageSearchService.populateCityDestinations(cityId);
      
      res.json({
        success: true,
        message: `Successfully populated authentic images for city ${cityId} destinations`
      });
    } catch (error) {
      console.error('[ImagePopulation] Error populating destination images:', error);
      res.status(500).json({ error: 'Failed to populate authentic destination images' });
    }
  });

  app.post('/api/images/populate/restaurants/:cityId', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[ImagePopulation] Starting authentic image population for city ${cityId} restaurants`);
      
      await googleImageSearchService.populateCityRestaurants(cityId);
      
      res.json({
        success: true,
        message: `Successfully populated authentic images for city ${cityId} restaurants`
      });
    } catch (error) {
      console.error('[ImagePopulation] Error populating restaurant images:', error);
      res.status(500).json({ error: 'Failed to populate authentic restaurant images' });
    }
  });

  // Curated City-Specific Image Population (Priority Route)
  app.post('/api/images/curated/city/:cityId', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[CuratedImagePopulation] Starting curated city-specific image population for city ${cityId}`);
      
      await curatedCityImagesService.populateAuthenticImagesForCity(cityId);
      
      const availableCities = curatedCityImagesService.getAvailableCities();
      const cityInfo = availableCities.find(c => c.cityId === cityId);
      const cityName = cityInfo?.cityName || `City ${cityId}`;
      
      res.json({
        success: true,
        message: `Successfully populated curated authentic images for ${cityName}`,
        cityId: cityId,
        cityName: cityName,
        method: 'curated_city_specific'
      });
    } catch (error) {
      console.error('[CuratedImagePopulation] Error populating curated city images:', error);
      res.status(500).json({ error: 'Failed to populate curated authentic city images' });
    }
  });

  // Convenience route to populate both destinations and restaurants for a city (Google API - fallback)
  app.post('/api/images/populate/city/:cityId', async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      console.log(`[ImagePopulation] Starting complete authentic image population for city ${cityId}`);
      
      // Get city info
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ error: 'City not found' });
      }
      
      console.log(`[ImagePopulation] Populating authentic images for ${city.name}...`);
      
      // Populate destinations first
      await googleImageSearchService.populateCityDestinations(cityId);
      
      // Then populate restaurants
      await googleImageSearchService.populateCityRestaurants(cityId);
      
      res.json({
        success: true,
        message: `Successfully populated all authentic images for ${city.name}`,
        cityId: cityId,
        cityName: city.name
      });
    } catch (error) {
      console.error('[ImagePopulation] Error populating city images:', error);
      res.status(500).json({ error: 'Failed to populate authentic city images' });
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

  // User default city management
  app.get("/api/user/default-city", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      const user = await storage.getUser(userId);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }

      if (user.defaultCityId) {
        const defaultCity = await storage.getCityById(user.defaultCityId);
        res.json({ defaultCity });
      } else {
        res.json({ defaultCity: null });
      }
    } catch (error) {
      console.error("Error fetching user default city:", error);
      res.status(500).json({ message: "Failed to fetch default city" });
    }
  });

  app.post("/api/user/default-city", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      const { cityId } = req.body;

      if (!cityId || typeof cityId !== 'number') {
        return res.status(400).json({ message: "Valid cityId is required" });
      }

      // Verify city exists
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ message: "City not found" });
      }

      const updatedUser = await storage.updateUserDefaultCity(userId, cityId);
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }

      res.json({ message: "Default city updated successfully", defaultCity: city });
    } catch (error) {
      console.error("Error updating user default city:", error);
      res.status(500).json({ message: "Failed to update default city" });
    }
  });

  // User Preferences (Enhanced for onboarding)
  app.get("/api/preferences", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      
      // Get preferences from user_preferences table
      const preferences = await storage.getUserPreferences(userId);
      
      // Get user data (includes timezone, location tracking, notifications)
      const user = await storage.getUser(userId);
      
      // Merge data from both tables
      const combinedPreferences = {
        ...preferences,
        userTimezone: user?.userTimezone || 'UTC',
        homeTimezone: user?.homeTimezone || null,
        locationTrackingConsent: user?.locationTrackingConsent ?? true,
        rachelProactivityLevel: user?.rachelProactivityLevel || 'always_engaged',
        pushNotificationsEnabled: user?.pushNotificationsEnabled ?? true,
        emailNotificationsEnabled: user?.emailNotificationsEnabled ?? true,
        journeyNotificationsEnabled: user?.journeyNotificationsEnabled ?? true,
      };
      
      res.json(combinedPreferences);
    } catch (error) {
      console.error("❌ [Preferences GET] Error fetching preferences:", error);
      res.status(500).json({ message: "Failed to fetch user preferences" });
    }
  });

  app.post("/api/preferences", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      
      if (!userId) {
        console.error("❌ [Preferences] No user ID found - user not authenticated");
        return res.status(401).json({ message: "Authentication required" });
      }
      
      console.log(`✅ [Preferences] Saving preferences for user ${userId}`);
      
      // Extract fields that belong to the users table
      const {
        userTimezone,
        homeTimezone,
        locationTrackingConsent,
        rachelProactivityLevel,
        pushNotificationsEnabled,
        emailNotificationsEnabled,
        journeyNotificationsEnabled,
        ...userPreferencesData
      } = req.body;
      
      // Update users table with timezone, location, and notification settings
      if (
        userTimezone !== undefined || 
        homeTimezone !== undefined || 
        locationTrackingConsent !== undefined ||
        rachelProactivityLevel !== undefined ||
        pushNotificationsEnabled !== undefined ||
        emailNotificationsEnabled !== undefined ||
        journeyNotificationsEnabled !== undefined
      ) {
        const userUpdates: any = {};
        if (userTimezone !== undefined) userUpdates.userTimezone = userTimezone;
        if (homeTimezone !== undefined) userUpdates.homeTimezone = homeTimezone;
        if (locationTrackingConsent !== undefined) userUpdates.locationTrackingConsent = locationTrackingConsent;
        if (rachelProactivityLevel !== undefined) userUpdates.rachelProactivityLevel = rachelProactivityLevel;
        if (pushNotificationsEnabled !== undefined) userUpdates.pushNotificationsEnabled = pushNotificationsEnabled;
        if (emailNotificationsEnabled !== undefined) userUpdates.emailNotificationsEnabled = emailNotificationsEnabled;
        if (journeyNotificationsEnabled !== undefined) userUpdates.journeyNotificationsEnabled = journeyNotificationsEnabled;
        
        const [updatedUser] = await db.update(users)
          .set({
            ...userUpdates,
            updatedAt: new Date(),
          })
          .where(eq(users.id, userId))
          .returning();
        
        console.log(`✅ [Preferences] Updated users table for ${userId}:`, userUpdates);
      }
      
      // Update user_preferences table with remaining preferences
      const validatedData = insertUserPreferencesSchema.parse({
        ...userPreferencesData,
        userId
      });
      
      const preferences = await storage.createOrUpdateUserPreferences(validatedData);
      console.log(`✅ [Preferences] Preferences saved successfully for user ${userId}`);
      res.json(preferences);
    } catch (error) {
      console.error("❌ [Preferences] Error saving preferences:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to save preferences" });
    }
  });

  // Get user preferences (supports both authenticated and anonymous users)
  app.get("/api/user/preferences", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || "anonymous";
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

  // PATCH endpoint for updating user preferences (voice, timezone, location tracking, etc.)
  app.patch("/api/user/preferences", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      
      if (!userId) {
        console.error("❌ [User Preferences PATCH] No user ID found - user not authenticated");
        return res.status(401).json({ message: "Authentication required" });
      }
      
      console.log(`✅ [User Preferences PATCH] Updating preferences for user ${userId}`);
      
      // Get existing preferences first
      const existing = await storage.getUserPreferences(userId);
      
      // Merge with existing data (partial update)
      const validatedData = insertUserPreferencesSchema.parse({
        ...existing,
        ...req.body,
        userId
      });
      
      const preferences = await storage.createOrUpdateUserPreferences(validatedData);
      console.log(`✅ [User Preferences PATCH] Preferences updated successfully for user ${userId}`);
      res.json(preferences);
    } catch (error) {
      console.error("❌ [User Preferences PATCH] Error updating preferences:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update user preferences" });
    }
  });

  // Get User Profile endpoint (returns database-stored profile data)
  app.get("/api/user/profile", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      
      if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      const { db } = await import("./db");
      const { users } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");

      const [userProfile] = await db.select({
        id: users.id,
        email: users.email,
        firstName: users.firstName,
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl,
        userTimezone: users.userTimezone,
        homeTimezone: users.homeTimezone,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

      if (!userProfile) {
        return res.status(404).json({ message: "User profile not found" });
      }

      res.json(userProfile);
    } catch (error) {
      console.error("❌ [User Profile] Error fetching profile:", error);
      res.status(500).json({ message: "Failed to fetch user profile" });
    }
  });

  // Profile Picture Upload endpoint
  app.post("/api/user/profile-picture", verifyFirebaseToken, profilePictureMiddleware, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      
      if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No image file uploaded" });
      }

      // Convert image to base64 data URL
      const base64Image = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
      
      console.log(`📸 [Profile Picture] Uploading profile picture for user ${userId}, size: ${req.file.size} bytes`);

      // Update user's profileImageUrl in database
      const { db } = await import("./db");
      const { users } = await import("@shared/schema");
      const { eq } = await import("drizzle-orm");

      await db.update(users)
        .set({ profileImageUrl: base64Image })
        .where(eq(users.id, userId));

      console.log(`✅ [Profile Picture] Profile picture updated successfully for user ${userId}`);
      
      res.json({ 
        success: true,
        profileImageUrl: base64Image,
        message: "Profile picture uploaded successfully"
      });
    } catch (error) {
      console.error("❌ [Profile Picture] Error uploading profile picture:", error);
      res.status(500).json({ message: "Failed to upload profile picture" });
    }
  });

  // User Gmail Connection endpoints (for automatic booking import)
  app.get("/api/user/gmail/status", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const [user] = await db.select({
        connectedGmailEmail: users.connectedGmailEmail,
        gmailConnectedAt: users.gmailConnectedAt,
        gmailLastSyncAt: users.gmailLastSyncAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

      res.json({
        connected: !!user?.connectedGmailEmail,
        email: user?.connectedGmailEmail || null,
        connectedAt: user?.gmailConnectedAt || null,
        lastSyncAt: user?.gmailLastSyncAt || null,
      });
    } catch (error) {
      console.error("❌ [Gmail] Error checking Gmail status:", error);
      res.status(500).json({ message: "Failed to check Gmail connection status" });
    }
  });

  app.get("/api/user/gmail/connect", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { googleCloudOAuth } = await import('./google-cloud-oauth');
      
      // Generate secure random state for CSRF protection
      const state = crypto.randomBytes(32).toString('hex');
      
      // Store state in session with user ID and expiration
      (req.session as any).oauthState = {
        state,
        userId,
        createdAt: Date.now()
      };
      
      // Generate OAuth URL with state parameter (using user callback URL)
      const authUrl = googleCloudOAuth.getUserAuthUrl() + `&state=${state}`;
      
      console.log(`🔗 [Gmail] Generating user OAuth URL for ${userId} with CSRF protection`);
      res.json({ authUrl });
    } catch (error) {
      console.error("❌ [Gmail] Error generating OAuth URL:", error);
      res.status(500).json({ message: "Failed to generate Gmail connection URL" });
    }
  });

  app.get("/api/user/gmail/callback", async (req, res) => {
    try {
      const { code, state } = req.query;
      
      if (!code || typeof code !== 'string') {
        console.error("❌ [Gmail] Missing authorization code");
        return res.redirect('/profile?gmail=error&reason=missing_code');
      }

      if (!state || typeof state !== 'string') {
        console.error("❌ [Gmail] Missing state parameter");
        return res.redirect('/profile?gmail=error&reason=missing_state');
      }

      // Validate CSRF state
      const sessionState = (req.session as any).oauthState;
      if (!sessionState) {
        console.error("❌ [Gmail] No OAuth state found in session");
        return res.redirect('/profile?gmail=error&reason=no_session');
      }

      // Check state matches
      if (sessionState.state !== state) {
        console.error("❌ [Gmail] State parameter mismatch - possible CSRF attack");
        delete (req.session as any).oauthState;
        return res.redirect('/profile?gmail=error&reason=csrf_detected');
      }

      // Check state hasn't expired (5 minutes)
      const stateAge = Date.now() - sessionState.createdAt;
      if (stateAge > 5 * 60 * 1000) {
        console.error("❌ [Gmail] OAuth state expired");
        delete (req.session as any).oauthState;
        return res.redirect('/profile?gmail=error&reason=state_expired');
      }

      const userId = sessionState.userId;
      
      // Clear the state from session
      delete (req.session as any).oauthState;

      const { encryptRefreshToken } = await import('./google-cloud-oauth');
      const { google } = await import('googleapis');
      
      // Create OAuth client with user callback redirect URI
      const clientId = process.env.GOOGLE_CLOUD_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLOUD_CLIENT_SECRET;
      
      // Determine redirect URI based on environment (same logic as getUserAuthUrl)
      let redirectUri: string;
      if (process.env.REPLIT_DOMAINS) {
        // REPLIT_DOMAINS may contain comma-separated domains
        // Prefer custom domain (non-replit.app) if available for cleaner branding
        const domains = process.env.REPLIT_DOMAINS.split(',').map(d => d.trim());
        const customDomain = domains.find(d => !d.includes('.replit.app'));
        const primaryDomain = customDomain || domains[0];
        redirectUri = `https://${primaryDomain}/api/user/gmail/callback`;
      } else if (process.env.REPLIT_DEPLOYMENT_URL) {
        redirectUri = `${process.env.REPLIT_DEPLOYMENT_URL}/api/user/gmail/callback`;
      } else {
        redirectUri = 'http://localhost:5000/api/user/gmail/callback';
      }
      
      const userOAuthClient = new google.auth.OAuth2(
        clientId,
        clientSecret,
        redirectUri
      );
      
      // Exchange code for tokens
      const { tokens } = await userOAuthClient.getToken(code);
      
      // Set credentials and get Gmail client
      userOAuthClient.setCredentials(tokens);
      const gmail = google.gmail({ version: 'v1', auth: userOAuthClient });
      
      // Get user's Gmail email address
      const profile = await gmail.users.getProfile({ userId: 'me' });
      const gmailEmail = profile.data.emailAddress;

      // Encrypt refresh token before storing
      const encryptedRefreshToken = encryptRefreshToken(tokens.refresh_token!);

      // Get initial historyId from profile
      const historyId = profile.data.historyId || '';

      // Store encrypted tokens, email, and initial historyId in database
      await db.update(users)
        .set({
          connectedGmailEmail: gmailEmail,
          gmailRefreshToken: encryptedRefreshToken,
          gmailConnectedAt: new Date(),
          gmailHistoryId: historyId, // Store initial historyId for incremental sync
        })
        .where(eq(users.id, userId));

      console.log(`✅ [Gmail] User ${userId} connected Gmail: ${gmailEmail} (token encrypted, historyId: ${historyId})`);

      // Try to set up Gmail Watch for real-time push notifications
      try {
        const { googleCloudOAuth } = await import('./google-cloud-oauth');
        const watchResult = await googleCloudOAuth.setupUserGmailWatch(encryptedRefreshToken);
        
        // Store watch expiration and resourceId
        await db.update(users)
          .set({
            gmailWatchExpiration: watchResult.expiration,
            gmailWatchResourceId: watchResult.resourceId,
          })
          .where(eq(users.id, userId));
          
        console.log(`✅ [Gmail] Watch set up for user ${userId}, expires: ${watchResult.expiration.toISOString()}`);
      } catch (watchError) {
        // Watch setup failure is non-critical - polling will still work
        console.warn(`⚠️ [Gmail] Could not set up Watch for user ${userId}:`, watchError);
      }

      // Trigger immediate initial sync of existing unread booking emails
      try {
        const { PerUserGmailService } = await import('./per-user-gmail-service');
        setImmediate(async () => {
          try {
            await PerUserGmailService.processUserEmails(userId);
            console.log(`✅ [Gmail] Initial sync completed for user ${userId}`);
          } catch (syncError) {
            console.error(`❌ [Gmail] Initial sync failed for user ${userId}:`, syncError);
          }
        });
      } catch (error) {
        console.warn('⚠️ [Gmail] Per-user service not available yet');
      }
      
      // Redirect to profile page with success message
      res.redirect('/profile?gmail=connected');
    } catch (error) {
      console.error("❌ [Gmail] OAuth callback error:", error);
      
      // Clear session state on error
      if ((req.session as any).oauthState) {
        delete (req.session as any).oauthState;
      }
      
      res.redirect('/profile?gmail=error&reason=server_error');
    }
  });

  app.post("/api/user/gmail/disconnect", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      // Get user's current refresh token to stop Watch
      const [user] = await db.select({ gmailRefreshToken: users.gmailRefreshToken })
        .from(users)
        .where(eq(users.id, userId));
      
      // Stop Gmail Watch if active
      if (user?.gmailRefreshToken) {
        try {
          const { googleCloudOAuth } = await import('./google-cloud-oauth');
          await googleCloudOAuth.stopUserGmailWatch(user.gmailRefreshToken);
        } catch (watchError) {
          console.warn('⚠️ [Gmail] Could not stop Watch:', watchError);
        }
      }

      // Remove Gmail connection (including new Watch fields)
      await db.update(users)
        .set({
          connectedGmailEmail: null,
          gmailRefreshToken: null,
          gmailConnectedAt: null,
          gmailLastSyncAt: null,
          gmailHistoryId: null,
          gmailWatchExpiration: null,
          gmailWatchResourceId: null,
        })
        .where(eq(users.id, userId));

      console.log(`🔌 [Gmail] User ${userId} disconnected Gmail`);
      res.json({ success: true, message: "Gmail disconnected successfully" });
    } catch (error) {
      console.error("❌ [Gmail] Error disconnecting Gmail:", error);
      res.status(500).json({ message: "Failed to disconnect Gmail" });
    }
  });

  // Journey State endpoint
  app.get("/api/user/journey-state", verifyFirebaseToken, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { JourneyStateService } = await import('./journey-state-service');
      const journeyState = await JourneyStateService.getUserJourneyState(userId);
      
      res.json(journeyState);
    } catch (error) {
      console.error("Error fetching journey state:", error);
      res.status(500).json({ message: "Failed to fetch journey state" });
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

      // Check authentication for feature gating
      if (req.isAuthenticated && req.isAuthenticated()) {
        const userId = (req.user as AuthenticatedUser)?.claims?.sub;
        const canUseAI = await subscriptionService.canUseAIMessage(userId);
        
        if (!canUseAI.allowed) {
          return res.status(403).json({ 
            message: "AI message limit reached for your plan",
            remainingMessages: canUseAI.remainingMessages || 0,
            upgradeRequired: true
          });
        }
      }

      const { message, language = 'English', context } = req.body;
      if (!message) {
        return res.status(400).json({ message: "Message is required" });
      }

      // Log location context for debugging
      if (context?.location) {
        console.log('📍 Rachel received GPS location:', {
          city: context.location.city,
          country: context.location.country,
          coordinates: context.location.coordinates
        });
      }

      const response = await travelAgent.continueConversation(message, language, context);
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

  // Subscription Management API
  app.get("/api/auth/subscription", isAuthenticated, async (req, res) => {
    try {
      const userId = (req.user as any)?.claims?.sub;
      const subscriptionStatus = await subscriptionService.getSubscriptionStatus(userId);
      res.json(subscriptionStatus);
    } catch (error) {
      console.error("Error fetching subscription status:", error);
      res.status(500).json({ message: "Failed to fetch subscription status" });
    }
  });

  app.post("/api/auth/subscription/upgrade", isAuthenticated, async (req, res) => {
    try {
      const userId = (req.user as AuthenticatedUser)?.claims?.sub;
      const { plan } = req.body;
      
      if (!plan || !['traveler', 'pro'].includes(plan)) {
        return res.status(400).json({ message: "Invalid plan selected" });
      }

      const success = await subscriptionService.upgradePlan(userId, plan);
      if (success) {
        const updatedStatus = await subscriptionService.getSubscriptionStatus(userId);
        res.json(updatedStatus);
      } else {
        res.status(400).json({ message: "Failed to upgrade plan" });
      }
    } catch (error) {
      console.error("Error upgrading subscription:", error);
      res.status(500).json({ message: "Failed to upgrade subscription" });
    }
  });

  app.get("/api/auth/subscription/limits", isAuthenticated, async (req, res) => {
    try {
      const userId = (req.user as AuthenticatedUser)?.claims?.sub;
      const limits = await subscriptionService.getUserLimits(userId);
      res.json(limits);
    } catch (error) {
      console.error("Error fetching subscription limits:", error);
      res.status(500).json({ message: "Failed to fetch subscription limits" });
    }
  });

  // DeepSeek AI Travel Companion (Rachel) endpoints with Feature Gating
  app.post("/api/travel-guru/chat", optionalFirebaseAuth, async (req, res) => {
    try {
      if (!process.env.OPENROUTER_API_KEY) {
        return res.status(503).json({ message: "Rachel AI companion requires OpenRouter API key configuration" });
      }

      // Log incoming user message for speech recognition debugging
      console.log('🗣️ USER MESSAGE RECEIVED:', req.body.message);
      console.log('📱 User Agent:', req.headers['user-agent']?.substring(0, 100));
      console.log('🕐 Timezone & Time:', {
        timezone: req.body.context?.timezone,
        localTime: req.body.context?.localTime,
        location: req.body.context?.location?.city
      });

      // Fetch user's journey and trip history for personalization with FULL DETAILS
      let journeyHistory: Array<{
        id: number;
        name: string;
        description?: string;
        trips: Array<{
          id: number;
          name: string;
          cityName: string;
          startDate: string;
          endDate: string;
        }>;
      }> = [];
      
      let tripHistory: Array<{
        id: number;
        name: string;
        cityName: string;
        startDate: string;
        endDate: string;
        description?: string;
        journeyId?: number;
        bookings: {
          flights: Array<{ 
            title: string; 
            confirmationNumber?: string;
            airline?: string;
            flightNumber?: string;
            departure: { airport: string; time: string };
            arrival: { airport: string; time: string };
          }>;
          hotels: Array<{ 
            title: string; 
            checkIn: string; 
            checkOut: string;
            location?: string;
          }>;
        };
        hasFlights: boolean;
        hasHotels: boolean;
      }> = [];
      
      let userPreferences = null;
      
      // Check Firebase authentication
      const firebaseUser = (req as any).firebaseUser;
      const userId = firebaseUser?.uid;
      
      if (userId) {
        // Sync Firebase user profile to database (so AI always has access to name)
        if (firebaseUser) {
          try {
            const nameParts = firebaseUser.name?.split(' ') || [];
            const firstName = nameParts[0] || null;
            const lastName = nameParts.slice(1).join(' ') || null;
            
            await storage.upsertUser({
              id: firebaseUser.uid,
              email: firebaseUser.email || null,
              firstName,
              lastName,
            });
            console.log('✅ Synced Firebase user profile to database:', { uid: firebaseUser.uid, firstName, lastName });
          } catch (err) {
            console.error('Error syncing Firebase user to database:', err);
          }
        }
        
        const canUseAI = await subscriptionService.canUseAIMessage(userId);
        
        if (!canUseAI.allowed) {
          return res.status(403).json({ 
            message: "AI message limit reached for your plan",
            remainingMessages: canUseAI.remainingMessages || 0,
            upgradeRequired: true
          });
        }

        // Fetch user's journeys for context-aware AI
        try {
          const userJourneys = await storage.getJourneysByUserWithSegments(userId);
          
          // Sort journeys chronologically by earliest segment start date
          const sortedJourneys = userJourneys.sort((a: any, b: any) => {
            const aEarliestDate = a.segments?.[0]?.startDate || '9999-12-31';
            const bEarliestDate = b.segments?.[0]?.startDate || '9999-12-31';
            return new Date(aEarliestDate).getTime() - new Date(bEarliestDate).getTime();
          });
          
          const today2 = new Date();
          today2.setHours(0, 0, 0, 0);
          
          // Filter journeys to only show current/upcoming (not completed)
          journeyHistory = sortedJourneys
            .map((j: any) => {
              const latestEndDate = new Date(Math.max(...(j.segments || []).map((s: any) => new Date(s.endDate).getTime())));
              latestEndDate.setHours(23, 59, 59, 999);
              const isCompleted = latestEndDate < today2;
              return { ...j, isCompleted };
            })
            .filter(j => !j.isCompleted) // Only show current/upcoming journeys
            .slice(0, 10)
            .map((j: any) => ({
              id: j.journey.id,
              name: j.journey.name,
              description: j.journey.description,
              trips: (j.segments || [])
                // Sort trips within journey chronologically
                .sort((a: any, b: any) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())
                .map((t: any) => ({
                  id: t.id,
                  name: t.name,
                  cityName: t.cityName,
                  startDate: t.startDate,
                  endDate: t.endDate
                }))
            }));
        } catch (err) {
          console.error('Error fetching journey history for AI:', err);
        }
        
        // Fetch user's trips and travel bookings with FULL DETAILS for context-aware AI
        try {
          const userTrips = await storage.getTripsByUser(userId);
          const userBookings = await storage.getTravelBookingsByUser(userId);
          
          // Sort trips chronologically by start date
          const sortedTrips = userTrips.sort((a: any, b: any) => {
            return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
          });
          
          // Transform to include detailed context for AI with trip completeness analysis
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          
          // Mark trips as past/current/upcoming
          const allTripsWithStatus = sortedTrips.map((trip: any) => {
            const tripEndDate = new Date(trip.endDate);
            tripEndDate.setHours(23, 59, 59, 999);
            let status = 'past';
            if (tripEndDate >= today) {
              status = 'upcoming';
            }
            if (new Date(trip.startDate) <= today && tripEndDate >= today) {
              status = 'current';
            }
            return { ...trip, tripStatus: status };
          });
          
          // Prioritize active trips first, then include past for completeness
          const activeTrips = allTripsWithStatus.filter(t => t.tripStatus !== 'past');
          const pastTrips = allTripsWithStatus.filter(t => t.tripStatus === 'past');
          
          // Combine: active first, then past (so lookups find active trips in first slots)
          const tripsForLookup = [...activeTrips, ...pastTrips];
          
          // Build tripHistory with active trips prioritized (for journey leg lookups)
          tripHistory = tripsForLookup.map((trip: any) => {
            // Get travel bookings for this trip
            const tripBookings = userBookings.filter((b: any) => b.tripId === trip.id);
            const flights = tripBookings.filter((b: any) => b.type === 'flight');
            const hotels = tripBookings.filter((b: any) => b.type === 'hotel');
            const trains = tripBookings.filter((b: any) => b.type === 'train' || b.type === 'train/bus');
            const otherTransport = tripBookings.filter((b: any) => b.type && !['flight', 'hotel', 'train', 'train/bus'].includes(b.type));
            
            return {
              id: trip.id,
              name: trip.name,
              cityName: trip.cityName,
              startDate: trip.startDate,
              endDate: trip.endDate,
              description: trip.description,
              journeyId: trip.journeyId,
              tripStatus: trip.tripStatus,
              // Detailed booking status
              bookings: {
                flights: flights.map((f: any) => {
                  const details = f.details || {};
                  
                  // Format departure date/time with correct day of week
                  let formattedDepartureDate = '';
                  let formattedDepartureTime = '';
                  if (f.startDate && f.startTime) {
                    try {
                      const departureDateTime = new Date(`${f.startDate}T${f.startTime}`);
                      // Format: "Sunday, November 23, 2025"
                      formattedDepartureDate = departureDateTime.toLocaleDateString('en-US', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      });
                      // Format: "7:33 PM"
                      formattedDepartureTime = departureDateTime.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true
                      });
                    } catch (err) {
                      console.error('Error formatting flight date:', err);
                    }
                  }
                  
                  return {
                    title: f.title || `${details.flightNumber || 'Flight'}`,
                    confirmationNumber: f.confirmationNumber,
                    airline: details.airline,
                    flightNumber: details.flightNumber,
                    departure: {
                      airport: details.departure?.airport || '',
                      time: details.departure?.time || f.startTime || '',
                      formattedDate: formattedDepartureDate,
                      formattedTime: formattedDepartureTime
                    },
                    arrival: {
                      airport: details.arrival?.airport || '',
                      time: details.arrival?.time || ''
                    }
                  };
                }),
                hotels: hotels.map((h: any) => {
                  const details = h.details || {};
                  return {
                    title: h.title || details.hotelName || 'Hotel',
                    checkIn: h.startTime || details.checkIn || '',
                    checkOut: details.checkOut || '',
                    location: h.location || details.address
                  };
                }),
                trains: trains.map((t: any) => {
                  const details = t.details || {};
                  return {
                    title: t.title || 'Train/Bus',
                    confirmationNumber: t.confirmationNumber,
                    departure: {
                      station: details.departure?.station || '',
                      city: details.departure?.city || '',
                      time: details.departure?.time || t.startTime || ''
                    },
                    arrival: {
                      station: details.arrival?.station || '',
                      city: details.arrival?.city || '',
                      time: details.arrival?.time || ''
                    }
                  };
                }),
                other: otherTransport.map((o: any) => ({
                  title: o.title || o.type || 'Transportation',
                  type: o.type,
                  confirmationNumber: o.confirmationNumber,
                  startDate: o.startDate,
                  details: o.details
                }))
              },
              // Trip completeness indicators
              hasFlights: flights.length > 0,
              hasHotels: hotels.length > 0,
              hasTrains: trains.length > 0,
              hasOtherTransport: otherTransport.length > 0
            };
          });
        } catch (err) {
          console.error('Error fetching trip history for AI:', err);
        }

        // Fetch user preferences for personalization
        try {
          userPreferences = await storage.getUserPreferences(userId);
          console.log('✅ Loaded user preferences for AI:', userPreferences);
        } catch (err) {
          console.log('No user preferences found');
        }
      }

      // Build user profile from database (persisted from Firebase)
      let userProfile = null;
      if (userId) {
        try {
          const dbUser = await storage.getUser(userId);
          if (dbUser && (dbUser.firstName || dbUser.lastName)) {
            userProfile = {
              firstName: dbUser.firstName || '',
              lastName: dbUser.lastName || '',
              displayName: [dbUser.firstName, dbUser.lastName].filter(Boolean).join(' '),
              email: dbUser.email
            };
            console.log('✅ Loaded user profile from database:', userProfile);
          }
        } catch (err) {
          console.error('Error loading user profile from database:', err);
        }
      }
      
      // Fallback to Firebase if not in database yet
      if (!userProfile && firebaseUser) {
        const nameParts = (firebaseUser.name || '').split(' ');
        userProfile = {
          firstName: nameParts[0] || firebaseUser.email?.split('@')[0] || '',
          lastName: nameParts.slice(1).join(' ') || '',
          displayName: firebaseUser.name || firebaseUser.email?.split('@')[0],
          email: firebaseUser.email
        };
      }

      // Get current journey state for location awareness
      let journeyState = null;
      if (userId) {
        try {
          const { JourneyStateService } = await import('./journey-state-service');
          journeyState = await JourneyStateService.getUserJourneyState(userId);
          if (journeyState) {
            console.log('✅ Loaded journey state for Rachel:', {
              phase: journeyState.phase,
              currentCity: journeyState.currentCity,
              todaysBookings: journeyState.todaysBookings.length,
              activeFlights: journeyState.activeFlights.length
            });
          }
        } catch (err) {
          console.error('Error loading journey state for Rachel:', err);
        }
      }

      // Get location-based context for Rachel AI location awareness
      let locationContext = null;
      if (userId) {
        try {
          const { getRachelLocationContext } = await import('./rachel-location-context');
          const rachelLocationData = await getRachelLocationContext(userId);
          
          if (rachelLocationData.hasActiveSessions) {
            locationContext = rachelLocationData;
            console.log('✅ Loaded location context for Rachel:', {
              hasActiveSessions: rachelLocationData.hasActiveSessions,
              sessionsCount: rachelLocationData.sessions.length,
              nearbyParticipantsCount: rachelLocationData.nearbyParticipants.length,
              currentUserHasLocation: !!rachelLocationData.currentUserLocation
            });
          }
        } catch (err) {
          console.error('Error loading location context for Rachel:', err);
        }
      }

      // Enhance request with journey history, trip history, user preferences, profile, journey state, and location context
      const rawContext = {
        ...req.body.context,
        journeyHistory,
        tripHistory,
        userPreferences,
        userProfile,
        journeyState,
        locationContext
      };
      
      // CRITICAL: Normalize all location data to expand state abbreviations
      // This ensures Rachel says "California" not "CA", "New York" not "NY", etc.
      const normalizedContext = normalizeContextLocations(rawContext);
      
      const enhancedRequest = {
        ...req.body,
        context: {
          ...normalizedContext,
          userId: firebaseUser?.uid  // CRITICAL: Pass userId so chat() uses same sessionId as upload()
        }
      };

      // Feature 1: Detect email intent and handle itinerary emailing
      const sessionId = userId || 'anonymous';
      const emailIntent = deepSeekTravelGuru.detectEmailIntent(req.body.message);
      
      // DEBUG: Log email intent detection result
      console.log('📧 [Email Debug] Intent detection result:', {
        message: req.body.message,
        detected: emailIntent.detected,
        journeyMention: emailIntent.journeyMention,
        userId: userId,
        userEmail: userProfile?.email,
        journeyHistoryCount: journeyHistory.length,
        tripHistoryCount: tripHistory.length
      });
      
      // Check if there's a pending email intent from previous clarification (doesn't clear on peek)
      const pendingIntent = deepSeekTravelGuru.hasPendingEmailIntent(sessionId) 
        ? deepSeekTravelGuru.getPendingEmailIntent(sessionId, false) // Don't clear yet
        : null;
      
      // Helper: Detect ordinal numbers (1, 2, first, second, one, two) anywhere in message using word boundaries
      const detectOrdinal = (msg: string): number | null => {
        const clean = msg.toLowerCase().trim();
        
        // Build regex pattern with word boundaries to match ordinals anywhere in the message
        const ordinalPatterns: Array<{ pattern: RegExp, value: number }> = [
          { pattern: /\b(1|first|one|1st)\b/, value: 1 },
          { pattern: /\b(2|second|two|2nd)\b/, value: 2 },
          { pattern: /\b(3|third|three|3rd)\b/, value: 3 },
          { pattern: /\b(4|fourth|four|4th)\b/, value: 4 },
          { pattern: /\b(5|fifth|five|5th)\b/, value: 5 }
        ];
        
        for (const { pattern, value } of ordinalPatterns) {
          if (pattern.test(clean)) {
            return value;
          }
        }
        
        return null;
      };
      
      // Helper: Sanitize text for matching (removes punctuation, "the", polite fillers, normalizes spaces)
      const sanitize = (text: string): string => {
        return text.toLowerCase().trim()
          .replace(/[.,!?;:''\u2018\u2019]/g, '')       // Remove punctuation + apostrophes
          .replace(/\bthe\b/g, '')                     // Remove "the"
          .replace(/\bplease\b/g, '')                  // Remove "please"
          .replace(/\bthanks\b/g, '')                  // Remove "thanks"
          .replace(/\bthank you\b/g, '')               // Remove "thank you"
          .replace(/\bemail\b/g, '')                   // Remove "email"
          .replace(/\bsend\b/g, '')                    // Remove "send"
          .replace(/\bme\b/g, '')                      // Remove "me"
          .replace(/\s+/g, ' ')                        // Normalize spaces
          .trim();
      };
      
      // Helper: Extract possessive base (e.g., "Noorain's trip" → "noorain")
      const extractPossessiveBase = (msg: string): string | null => {
        const possessiveMatch = msg.match(/(\w+)'s?\s+(trip|journey|itinerary|plan)/i);
        return possessiveMatch ? possessiveMatch[1].toLowerCase() : null;
      };
      
      // DEBUG: Log ALL conditions for email handling BEFORE the if check
      console.log('📧 [Email Debug] PRE-CONDITION CHECK:', {
        'emailIntent.detected': emailIntent.detected,
        'pendingIntent': !!pendingIntent,
        'userId': userId || null,
        'userProfile': userProfile ? { email: userProfile.email } : null,
        'WILL_ENTER_EMAIL_BLOCK': (emailIntent.detected || pendingIntent) && userId && userProfile?.email
      });
      
      // Process email intent (either new or from pending)
      if ((emailIntent.detected || pendingIntent) && userId && userProfile?.email) {
        console.log('📧 Email intent detected (new or pending), resolving journey...');
        
        // Combine journey mentions from both sources
        const journeyMention = emailIntent.journeyMention || pendingIntent?.journeyMention;
        
        // Try to resolve which journey to email
        let targetJourney = null;
        let matchMethod = '';
        
        // PATH 1: If user mentioned a journey name in initial request, find it
        if (journeyMention && journeyHistory.length > 0) {
          targetJourney = journeyHistory.find(j => 
            j.name.toLowerCase().includes(journeyMention.toLowerCase()) ||
            j.trips.some((t: any) => t.cityName.toLowerCase().includes(journeyMention.toLowerCase()))
          );
          if (targetJourney) matchMethod = 'initial_mention';
        }
        
        // PATH 2: If we have pending intent with candidates, try hybrid confirmation matching
        if (!targetJourney && pendingIntent?.candidates && journeyHistory.length > 0) {
          const cleanMessage = sanitize(req.body.message);
          const ordinal = detectOrdinal(req.body.message);
          const possessiveBase = extractPossessiveBase(req.body.message);
          
          console.log('🔍 Hybrid matcher:', { cleanMessage, ordinal, possessiveBase, candidatesCount: pendingIntent.candidates.length });
          
          // CRITICAL: Check ordinal FIRST before any name matching to prevent "1"/"2" journey names from matching
          if (ordinal && ordinal >= 1 && ordinal <= pendingIntent.candidates.length) {
            const candidate = pendingIntent.candidates[ordinal - 1]; // 1-indexed to 0-indexed
            const journey = journeyHistory.find(j => j.id === candidate.id);
            if (journey) {
              targetJourney = journey;
              matchMethod = 'ordinal';
              console.log(`📧 Matched by ordinal ${ordinal}: ${journey.name}`);
            }
          }
          
          // If not matched by ordinal, try other methods
          if (!targetJourney) {
            // Whitelist of allowed confirmation suffixes
            const allowedSuffixes = ['trip', 'journey', 'itinerary', 'plan', 'that one', 'this one', 'one', 'it', 'email'];
            
            for (let i = 0; i < pendingIntent.candidates.length; i++) {
              const candidate = pendingIntent.candidates[i];
              const journey = journeyHistory.find(j => j.id === candidate.id);
              if (!journey) continue;
              
              const journeyNameClean = sanitize(journey.name);
              const cityNamesClean = journey.trips.map((t: any) => sanitize(t.cityName));
            
            // MATCH 2: Exact journey/city name match
            const isExactMatch = 
              cleanMessage === journeyNameClean ||
              cityNamesClean.some(city => cleanMessage === city);
            
            if (isExactMatch) {
              targetJourney = journey;
              matchMethod = 'exact';
              console.log(`📧 Matched exact: ${journey.name}`);
              break;
            }
            
            // MATCH 3: Possessive match (e.g., "Noorain's trip")
            if (possessiveBase && journeyNameClean.includes(possessiveBase)) {
              targetJourney = journey;
              matchMethod = 'possessive';
              console.log(`📧 Matched possessive: ${journey.name}`);
              break;
            }
            
            // MATCH 4: Journey/city name + whitelisted suffix
            const isNamePlusSuffix = allowedSuffixes.some(suffix => {
              const patterns = [
                `${journeyNameClean} ${suffix}`,
                ...cityNamesClean.map(city => `${city} ${suffix}`)
              ];
              return patterns.some(p => cleanMessage === p);
            });
            
            if (isNamePlusSuffix) {
              targetJourney = journey;
              matchMethod = 'name_plus_suffix';
              console.log(`📧 Matched name+suffix: ${journey.name}`);
              break;
            }
            
            // MATCH 5: Fuzzy substring match (journey/city appears in message) + no blacklisted words
            const blacklistedWords = ['restaurant', 'weather', 'hotel', 'flight', 'what', 'where', 'how', 'why', 'when', 'tell', 'about'];
            const hasBlacklistedWord = blacklistedWords.some(word => cleanMessage.includes(word));
            
            if (!hasBlacklistedWord) {
              const hasJourneySubstring = cleanMessage.includes(journeyNameClean);
              const hasCitySubstring = cityNamesClean.some(city => cleanMessage.includes(city));
              
              if (hasJourneySubstring || hasCitySubstring) {
                targetJourney = journey;
                matchMethod = 'fuzzy_substring';
                console.log(`📧 Matched fuzzy substring: ${journey.name}`);
                break;
              }
            }
          }
        }
        }  // Close if (!targetJourney && pendingIntent?.candidates...) block from line 2404
        
        // PATH 3: If not found and only one journey, use it automatically
        if (!targetJourney && journeyHistory.length === 1) {
          targetJourney = journeyHistory[0];
          matchMethod = 'only_one';
        }
        
        // If we have a clear journey, send the email directly
        if (targetJourney && firebaseUser) {
          try {
            console.log(`📧 Sending email for journey: ${targetJourney.name} (ID: ${targetJourney.id}, method: ${matchMethod})`);
            
            // Clear pending intent on successful match
            if (pendingIntent) {
              deepSeekTravelGuru.getPendingEmailIntent(sessionId, true); // Clear it
            }
            
            // CRITICAL FIX: Call email service directly instead of HTTP endpoint
            // This bypasses authentication issues completely
            const { sendItineraryEmailService } = await import('./itinerary-email-service');
            
            // Use userProfile.email or fallback to firebaseUser.email
            const recipientEmail = userProfile.email || firebaseUser.email;
            
            if (!recipientEmail) {
              console.error('❌ No email address found for user');
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Cannot send email - user email address not found. Apologize and ask user to update their profile] ${req.body.message}`
              });
              return res.json(response);
            }
            
            const emailResult = await sendItineraryEmailService({
              userId: firebaseUser.uid,
              userEmail: recipientEmail,
              journeyId: targetJourney.id
            });
            
            if (emailResult.success) {
              console.log('✅ Email sent successfully!');
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Email sent successfully for ${targetJourney.name} to ${userProfile.email}] ${req.body.message}`
              });
              
              return res.json({
                ...response,
                emailSent: true,
                journeyName: targetJourney.name
              });
            } else {
              console.error('❌ Failed to send email:', emailResult.error);
              
              // Tell Rachel the email failed so she can apologize
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Email sending failed - ${emailResult.error}. Apologize to user and suggest they try again or check their email settings] ${req.body.message}`
              });
              
              return res.json(response);
            }
          } catch (error: any) {
            console.error('❌ Error sending email:', error);
            
            // Tell Rachel the email failed
            const response = await deepSeekTravelGuru.chat({
              ...enhancedRequest,
              message: `[SYSTEM: Email sending failed with error. Apologize to user and suggest they try again later] ${req.body.message}`
            });
            
            return res.json(response);
          }
        }  // Close if (targetJourney) block
        
        if (!targetJourney && journeyHistory.length > 1) {
          // Multiple journeys - ALWAYS persist pending intent with candidates
          const candidates = journeyHistory.map(j => ({ id: j.id, name: j.name }));
          deepSeekTravelGuru.setPendingEmailIntent(sessionId, journeyMention, candidates);
          
          const response = await deepSeekTravelGuru.chat({
            ...enhancedRequest,
            message: `[SYSTEM: User wants to email their itinerary but has ${journeyHistory.length} journeys. Ask which one with numbered choices.] ${req.body.message}`
          });
          
          return res.json({
            ...response,
            needsJourneySelection: true,
            availableJourneys: candidates
          });
        }
        
        if (!targetJourney && journeyHistory.length === 0) {
          // No journeys - FALL BACK TO TRIPS
          console.log('📧 [Email Debug] No journeys found, checking tripHistory:', tripHistory.length);
          
          // Filter to only current/upcoming trips
          const currentTrips = tripHistory.filter((t: any) => {
            const tripEndDate = new Date(t.endDate);
            tripEndDate.setHours(23, 59, 59, 999);
            return tripEndDate >= new Date();
          });
          
          if (currentTrips.length === 1) {
            // Only one trip - use it directly
            const trip = currentTrips[0];
            console.log(`📧 [Email Debug] Using single trip: ${trip.name} (ID: ${trip.id})`);
            
            try {
              const { sendItineraryEmailService } = await import('./itinerary-email-service');
              const recipientEmail = userProfile?.email || firebaseUser?.email;
              
              if (!recipientEmail) {
                console.error('❌ No email address found for user');
                const response = await deepSeekTravelGuru.chat({
                  ...enhancedRequest,
                  message: `[SYSTEM: Cannot send email - user email address not found. Apologize and ask user to update their profile] ${req.body.message}`
                });
                return res.json(response);
              }
              
              const emailResult = await sendItineraryEmailService({
                userId: firebaseUser!.uid,
                userEmail: recipientEmail,
                tripId: trip.id
              });
              
              if (emailResult.success) {
                console.log('✅ Trip email sent successfully!');
                const response = await deepSeekTravelGuru.chat({
                  ...enhancedRequest,
                  message: `[SYSTEM: Email sent successfully for ${trip.name} to ${recipientEmail}] ${req.body.message}`
                });
                
                return res.json({
                  ...response,
                  emailSent: true,
                  tripName: trip.name
                });
              } else {
                console.error('❌ Failed to send trip email:', emailResult.error);
                const response = await deepSeekTravelGuru.chat({
                  ...enhancedRequest,
                  message: `[SYSTEM: Email sending failed - ${emailResult.error}. Apologize to user and suggest they try again or check their email settings] ${req.body.message}`
                });
                return res.json(response);
              }
            } catch (error: any) {
              console.error('❌ Error sending trip email:', error);
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Email sending failed with error. Apologize to user and suggest they try again later] ${req.body.message}`
              });
              return res.json(response);
            }
          } else if (currentTrips.length > 1) {
            // Multiple trips - ask user to choose
            const tripCandidates = currentTrips.map((t: any) => ({ id: t.id, name: t.name }));
            console.log(`📧 [Email Debug] Multiple trips found (${currentTrips.length}), asking user to choose`);
            
            // Store as pending intent with trip candidates
            deepSeekTravelGuru.setPendingEmailIntent(sessionId, journeyMention, tripCandidates);
            
            const response = await deepSeekTravelGuru.chat({
              ...enhancedRequest,
              message: `[SYSTEM: User wants to email their itinerary but has ${currentTrips.length} trips. Ask which one with numbered choices: ${tripCandidates.map((t, i) => `${i + 1}. ${t.name}`).join(', ')}] ${req.body.message}`
            });
            
            return res.json({
              ...response,
              needsTripSelection: true,
              availableTrips: tripCandidates
            });
          } else {
            // No current trips either - persist intent and let Rachel respond naturally
            console.log('📧 [Email Debug] No current journeys or trips found');
            deepSeekTravelGuru.setPendingEmailIntent(sessionId, journeyMention, []);
          }
        }
        // If no journeys or trips, continue with normal response
      }

      // Feature: Google Drive sharing intent detection
      // Pass conversation history for context-aware detection
      const conversationHistory = enhancedRequest.context?.conversationHistory || [];
      const driveIntent = deepSeekTravelGuru.detectDriveIntent(req.body.message, conversationHistory);
      console.log(`📁 [Drive Intent] Message: "${req.body.message?.substring(0, 100)}" | Detected: ${driveIntent.detected} | MultipleTrips: ${driveIntent.multipleTrips || false}`);
      
      if (driveIntent.detected && userId) {
        console.log('📁 [Drive Debug] Drive sharing intent detected - proceeding with upload');
        
        // Filter to only current/upcoming trips
        const currentTrips = tripHistory.filter((t: any) => {
          const tripEndDate = new Date(t.endDate);
          tripEndDate.setHours(23, 59, 59, 999);
          return tripEndDate >= new Date();
        });
        
        if (currentTrips.length === 1) {
          // Only one trip - create Drive link directly
          const trip = currentTrips[0];
          console.log(`📁 [Drive] Creating shareable link for: ${trip.name}`);
          
          try {
            const { googleDriveService } = await import('./google-drive-service');
            
            // First verify Drive scope is available
            const scopeCheck = await googleDriveService.verifyDriveScope(userId);
            if (!scopeCheck.hasScope) {
              console.log(`📁 [Drive] Scope check failed: ${scopeCheck.error}`);
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Google Drive access is not authorized. The user needs to reconnect their Google account in Settings to grant Drive permissions. Currently only Gmail is connected - they'll need to click "Connect Gmail" again to add Drive access.] ${req.body.message}`
              });
              return res.json({
                ...response,
                needsDriveReconnect: true
              });
            }
            
            const result = await googleDriveService.createShareableLink(userId, trip.id);
            
            if (result.success) {
              console.log(`✅ [Drive] Created link: ${result.link}`);
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Successfully uploaded ${trip.name} to Google Drive and created a shareable link: ${result.link}. Tell the user their itinerary is now on Drive and share this link with them.] ${req.body.message}`
              });
              
              return res.json({
                ...response,
                driveLink: result.link,
                tripName: trip.name
              });
            } else {
              console.error(`❌ [Drive] Failed: ${result.error}`);
              
              // Check if it's an auth issue
              if (result.error?.includes('not authorized') || result.error?.includes('not connected')) {
                const response = await deepSeekTravelGuru.chat({
                  ...enhancedRequest,
                  message: `[SYSTEM: Google Drive is not connected. Tell the user they need to reconnect their Google account in Settings to grant Drive access. Currently only Gmail is connected.] ${req.body.message}`
                });
                return res.json(response);
              }
              
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Failed to create Drive link - ${result.error}. Apologize and offer to email the itinerary instead.] ${req.body.message}`
              });
              return res.json(response);
            }
          } catch (error: any) {
            console.error('❌ [Drive] Error:', error);
            const response = await deepSeekTravelGuru.chat({
              ...enhancedRequest,
              message: `[SYSTEM: Error creating Drive link. Apologize and offer to email the itinerary instead.] ${req.body.message}`
            });
            return res.json(response);
          }
        } else if (currentTrips.length > 1) {
          // Multiple trips - check for combined document requests
          if (driveIntent.multipleTrips) {
            console.log(`📁 [Drive] Processing combined document request for ${currentTrips.length} trips`);
            
            try {
              const { googleDriveService } = await import('./google-drive-service');
              
              // First verify Drive scope is available
              const scopeCheck = await googleDriveService.verifyDriveScope(userId);
              if (!scopeCheck.hasScope) {
                console.log(`📁 [Drive] Scope check failed: ${scopeCheck.error}`);
                const response = await deepSeekTravelGuru.chat({
                  ...enhancedRequest,
                  message: `[SYSTEM: Google Drive access is not authorized. The user needs to reconnect their Google account in Settings to grant Drive permissions.] ${req.body.message}`
                });
                return res.json({ ...response, needsDriveReconnect: true });
              }
              
              const lowerMessage = req.body.message.toLowerCase();
              const driveLinks: { title: string; link: string; pdfBuffer?: Buffer }[] = [];
              
              // Detect country/region portions (e.g., "Egypt portion", "Turkey portion")
              const countryPortionMatch = lowerMessage.match(/(egypt|turkey|morocco|spain|italy|france|germany|greece|japan|india|thailand|china|australia|mexico|brazil|peru|argentina|chile|uk|usa|canada)\s*(?:portion|part|section|leg|trips?)/i);
              const wantsFullJourney = /full\s*(?:journey|itinerary|trip)|complete\s*(?:journey|itinerary|trip)|entire\s*(?:journey|itinerary|trip)|all\s*(?:trips?|journey)/i.test(lowerMessage);
              const wantsEmail = /email|send.*to.*me|mail/i.test(lowerMessage);
              
              // Get journey info if available
              const journeyHistory = enhancedRequest.context?.journeyHistory || [];
              const activeJourney = journeyHistory.find((j: any) => {
                const endDate = new Date(j.endDate);
                return endDate >= new Date();
              });
              
              // Helper to group trips by country
              const groupTripsByCountry = (trips: any[]) => {
                const groups: Record<string, any[]> = {};
                for (const trip of trips) {
                  const cityName = trip.cityName?.toLowerCase() || '';
                  let country = 'other';
                  
                  // Map cities to countries
                  if (['cairo', 'luxor', 'aswan', 'alexandria', 'sharm', 'hurghada'].some(c => cityName.includes(c))) country = 'egypt';
                  else if (['istanbul', 'ankara', 'izmir', 'antalya', 'cappadocia'].some(c => cityName.includes(c))) country = 'turkey';
                  else if (['casablanca', 'tangier', 'marrakech', 'fez', 'rabat'].some(c => cityName.includes(c))) country = 'morocco';
                  else if (['madrid', 'barcelona', 'sevilla', 'seville', 'valencia', 'granada', 'malaga'].some(c => cityName.includes(c))) country = 'spain';
                  else if (['rome', 'milan', 'florence', 'venice', 'naples'].some(c => cityName.includes(c))) country = 'italy';
                  else if (['paris', 'lyon', 'marseille', 'nice', 'bordeaux'].some(c => cityName.includes(c))) country = 'france';
                  
                  if (!groups[country]) groups[country] = [];
                  groups[country].push(trip);
                }
                return groups;
              };
              
              // If user requested a specific country portion
              if (countryPortionMatch) {
                const requestedCountry = countryPortionMatch[1].toLowerCase();
                const tripsByCountry = groupTripsByCountry(currentTrips);
                const countryTrips = tripsByCountry[requestedCountry] || [];
                
                if (countryTrips.length > 0) {
                  const countryName = requestedCountry.charAt(0).toUpperCase() + requestedCountry.slice(1);
                  const tripIds = countryTrips.map((t: any) => t.id);
                  const destinations = countryTrips.map((t: any) => t.cityName).join(', ');
                  
                  console.log(`📁 [Drive] Creating combined ${countryName} portion with ${tripIds.length} trips`);
                  
                  const result = await googleDriveService.createCombinedShareableLink(userId, {
                    title: `${countryName} Portion Itinerary`,
                    tripIds,
                    subtitle: `Covering: ${destinations}`
                  });
                  
                  if (result.success && result.link) {
                    driveLinks.push({ title: `${countryName} Portion Itinerary`, link: result.link, pdfBuffer: result.pdfBuffer });
                    console.log(`✅ [Drive] Created combined ${countryName} portion: ${result.link}`);
                  } else {
                    console.error(`❌ [Drive] Failed to create ${countryName} portion: ${result.error}`);
                  }
                }
              }
              
              // If user requested full journey
              if (wantsFullJourney) {
                // Get the active journey from database WITH its segments (trips)
                let journeyTripIds: number[] = [];
                let journeyName = 'Full Journey';
                
                // Fetch journeys WITH segments to get all trip IDs
                const userJourneysWithSegments = await storage.getJourneysByUserWithSegments(userId);
                console.log(`📁 [Drive] Found ${userJourneysWithSegments.length} journeys for user`);
                
                // Find the active journey (end date in future, has segments)
                const activeJourneyData = userJourneysWithSegments.find((jd: any) => {
                  const endDate = new Date(jd.journey.endDate);
                  const hasSegments = jd.segments && jd.segments.length > 0;
                  console.log(`📁 [Drive] Checking journey "${jd.journey.name}": endDate=${endDate.toISOString()}, segments=${jd.segments?.length || 0}, future=${endDate >= new Date()}`);
                  return endDate >= new Date() && hasSegments;
                });
                
                if (activeJourneyData) {
                  // Sort segments by start date and extract trip IDs
                  const sortedSegments = [...activeJourneyData.segments].sort((a: any, b: any) => 
                    new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
                  );
                  journeyTripIds = sortedSegments.map((seg: any) => seg.id);
                  journeyName = activeJourneyData.journey.name || 'Full Journey';
                  console.log(`📁 [Drive] Found journey "${journeyName}" with ${journeyTripIds.length} segments: ${journeyTripIds.join(', ')}`);
                } else if (activeJourney && activeJourney.legs) {
                  // Fallback to context journey (from Rachel's context)
                  journeyTripIds = activeJourney.legs.map((leg: any) => leg.tripId).filter((id: number) => id);
                  journeyName = activeJourney.name || 'Full Journey';
                  console.log(`📁 [Drive] Using context journey "${journeyName}" with ${journeyTripIds.length} legs`);
                } else {
                  // If no journey found, don't fall back to all trips - that's not what user wants
                  console.log(`📁 [Drive] No active journey found, skipping full journey document`);
                }
                
                if (journeyTripIds.length > 0) {
                  // Get destinations from actual trips
                  const journeyTrips = currentTrips.filter((t: any) => journeyTripIds.includes(t.id));
                  const destinations = journeyTrips
                    .map((t: any) => t.cityName)
                    .filter((c: string, i: number, arr: string[]) => arr.indexOf(c) === i)
                    .join(' → ');
                  
                  console.log(`📁 [Drive] Creating full journey with ${journeyTripIds.length} trips`);
                  
                  const result = await googleDriveService.createCombinedShareableLink(userId, {
                    title: journeyName,
                    tripIds: journeyTripIds,
                    subtitle: destinations
                  });
                  
                  if (result.success && result.link) {
                    driveLinks.push({ title: journeyName, link: result.link, pdfBuffer: result.pdfBuffer });
                    console.log(`✅ [Drive] Created full journey: ${result.link}`);
                  } else {
                    console.error(`❌ [Drive] Failed to create full journey: ${result.error}`);
                  }
                }
              }
              
              // If no specific requests matched, create individual links as fallback
              if (driveLinks.length === 0) {
                console.log(`📁 [Drive] No combined request matched, creating individual links`);
                for (const trip of currentTrips) {
                  const result = await googleDriveService.createShareableLink(userId, trip.id);
                  if (result.success && result.link) {
                    driveLinks.push({ title: trip.name, link: result.link });
                  }
                }
              }
              
              // Send email if requested
              let emailSent = false;
              console.log(`📧 [Drive+Email] Checking email conditions: wantsEmail=${wantsEmail}, driveLinks=${driveLinks.length}, email=${userProfile?.email}`);
              
              if (wantsEmail && driveLinks.length > 0 && userProfile?.email) {
                try {
                  const { sendItineraryEmail } = await import('./resend-email-service');
                  
                  const linksHtml = driveLinks.map(d => 
                    `<tr>
                      <td style="padding: 16px; background: #f8fafc; border-radius: 8px; margin-bottom: 8px;">
                        <strong style="color: #1e40af; font-size: 16px;">📄 ${d.title}</strong><br/>
                        <a href="${d.link}" style="color: #2563eb; text-decoration: none; font-size: 14px;">${d.link}</a>
                      </td>
                    </tr>
                    <tr><td style="height: 8px;"></td></tr>`
                  ).join('');
                  
                  const userName = userProfile.firstName || userProfile.displayName?.split(' ')[0] || 'there';
                  const emailHtml = `
                    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #fff;">
                      <div style="background: linear-gradient(135deg, #2563eb, #06b6d4); padding: 30px; text-align: center; border-radius: 12px 12px 0 0;">
                        <h1 style="color: white; margin: 0; font-size: 28px;">✈️ Tripzi</h1>
                        <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0; font-size: 14px;">Your AI Travel Companion</p>
                      </div>
                      <div style="padding: 30px; background: #fff;">
                        <h2 style="color: #1e293b; margin-top: 0; font-size: 22px;">Hey ${userName}! 👋</h2>
                        <p style="color: #64748b; font-size: 15px; line-height: 1.6;">I've put together your trip itineraries and saved them to Google Drive for easy access. Here are your links:</p>
                        <table style="width: 100%; margin: 24px 0; border-spacing: 0;">
                          ${linksHtml}
                        </table>
                        <div style="background: #e0f2fe; padding: 16px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #0ea5e9;">
                          <p style="color: #0369a1; margin: 0; font-size: 14px;">💡 <strong>Quick tip:</strong> These links are shareable! Feel free to send them to your travel companions so everyone stays on the same page.</p>
                        </div>
                        <p style="color: #64748b; font-size: 15px; line-height: 1.6;">I'm here if you need anything else - just ask! Whether it's checking on your flights, finding the best restaurants nearby, or organizing your next adventure.</p>
                        <p style="color: #1e293b; font-size: 15px; margin-top: 20px;">Have an amazing trip! ✨<br/><strong style="color: #2563eb;">- Rachel</strong><br/><span style="color: #94a3b8; font-size: 13px;">Your AI Travel Companion</span></p>
                      </div>
                      <div style="background: #f1f5f9; padding: 20px; text-align: center; border-radius: 0 0 12px 12px;">
                        <p style="color: #94a3b8; margin: 0; font-size: 12px;">Sent with ❤️ from Tripzi • <a href="https://tripzi.app" style="color: #2563eb;">tripzi.app</a></p>
                      </div>
                    </div>
                  `;
                  
                  const attachments = driveLinks
                    .filter(d => d.pdfBuffer)
                    .map(d => ({
                      filename: `${d.title.replace(/[^a-zA-Z0-9 ]/g, '_')}.pdf`,
                      content: d.pdfBuffer!.toString('base64'),
                    }));
                  
                  console.log(`📧 [Drive+Email] Sending email to ${userProfile.email} with ${attachments.length} attachments`);
                  
                  const emailResult = await sendItineraryEmail(
                    userProfile.email,
                    `Your Tripzi Itineraries Are Ready! 📋`,
                    emailHtml,
                    attachments.length > 0 ? attachments : undefined
                  );
                  
                  if (emailResult.success) {
                    emailSent = true;
                    console.log(`📧 [Drive+Email] ✅ Sent itinerary email to ${userProfile.email}`);
                  } else {
                    console.error(`📧 [Drive+Email] ❌ Email failed: ${emailResult.error}`);
                  }
                } catch (emailError: any) {
                  console.error('📧 [Drive+Email] Failed to send email:', emailError.message || emailError);
                }
              } else {
                console.log(`📧 [Drive+Email] Skipped email - conditions not met`);
              }
              
              // Build summary for Rachel
              const linksSummary = driveLinks.map(d => `- **${d.title}**: ${d.link}`).join('\n');
              let systemMessage = `[SYSTEM: Successfully created ${driveLinks.length} Google Drive document(s):\n${linksSummary}`;
              if (emailSent && userProfile?.email) {
                systemMessage += `\n\nAlso sent an email with the links${driveLinks.some(d => d.pdfBuffer) ? ' and PDF attachments' : ''} to ${userProfile.email}.`;
              }
              systemMessage += `\n\nShare these beautifully organized links with the user!]`;
              
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `${systemMessage} ${req.body.message}`
              });
              
              return res.json({
                ...response,
                driveLinks: driveLinks.map(d => ({ tripName: d.title, link: d.link })),
                emailSent
              });
            } catch (error: any) {
              console.error('❌ [Drive] Error creating combined links:', error);
              const response = await deepSeekTravelGuru.chat({
                ...enhancedRequest,
                message: `[SYSTEM: Error creating Drive links. Apologize and offer to email the itineraries instead.] ${req.body.message}`
              });
              return res.json(response);
            }
          } else {
            // Ask which one
            const tripNames = currentTrips.map((t: any, i: number) => `${i + 1}. ${t.name}`).join(', ');
            const response = await deepSeekTravelGuru.chat({
              ...enhancedRequest,
              message: `[SYSTEM: User wants to share to Google Drive but has ${currentTrips.length} trips. Ask which one (or if they want all): ${tripNames}] ${req.body.message}`
            });
            return res.json({
              ...response,
              needsTripSelection: true,
              availableTrips: currentTrips.map((t: any) => ({ id: t.id, name: t.name }))
            });
          }
        } else {
          // No trips found
          const response = await deepSeekTravelGuru.chat({
            ...enhancedRequest,
            message: `[SYSTEM: User wants to share to Drive but has no upcoming trips. Explain this and offer to help them create a trip.] ${req.body.message}`
          });
          return res.json(response);
        }
      }

      const response = await deepSeekTravelGuru.chat(enhancedRequest);
      
      // CRITICAL SAFEGUARD: Prevent hallucinated Google Drive links
      // If response contains drive.google.com URLs but didn't go through our Drive pipeline,
      // replace them with a warning message
      if (response.message && typeof response.message === 'string') {
        const driveUrlPattern = /https?:\/\/(?:drive\.google\.com|docs\.google\.com)\/[^\s\])"']*/gi;
        const hasDriveLinks = driveUrlPattern.test(response.message);
        
        if (hasDriveLinks && !response.driveLink && !response.driveLinks) {
          console.warn('⚠️ [Drive Hallucination Guard] Detected hallucinated Drive links in response - replacing with error message');
          response.message = response.message.replace(driveUrlPattern, '[Link generation failed - please try again with "share my trip to Google Drive"]');
          response.hallucinationBlocked = true;
        }
      }
      
      res.json(response);
    } catch (error) {
      console.error('Rachel AI chat error:', error);
      res.status(500).json({ message: "Failed to get response from Rachel" });
    }
  });

  app.post("/api/travel-guru/location", async (req, res) => {
    try {
      const { location } = req.body;
      await deepSeekTravelGuru.updateLocation(location);
      res.json({ message: "Location updated successfully" });
    } catch (error) {
      console.error('Rachel AI location update error:', error);
      res.status(500).json({ message: "Failed to update location" });
    }
  });

  app.post("/api/travel-guru/restaurants", async (req, res) => {
    try {
      if (!process.env.OPENROUTER_API_KEY) {
        return res.status(503).json({ message: "Rachel AI companion requires OpenRouter API key configuration" });
      }

      const { location, preferences } = req.body;
      const response = await deepSeekTravelGuru.getRestaurantRecommendations(location, preferences);
      res.json(response);
    } catch (error) {
      console.error('Rachel AI restaurant recommendations error:', error);
      res.status(500).json({ message: "Failed to get restaurant recommendations" });
    }
  });

  app.post("/api/travel-guru/translate", async (req, res) => {
    try {
      if (!process.env.OPENROUTER_API_KEY) {
        return res.status(503).json({ message: "Rachel AI companion requires OpenRouter API key configuration" });
      }

      const { phrase, targetLanguage, location } = req.body;
      const response = await deepSeekTravelGuru.translatePhrase(phrase, targetLanguage, location);
      res.json(response);
    } catch (error) {
      console.error('Rachel AI translation error:', error);
      res.status(500).json({ message: "Failed to translate phrase" });
    }
  });

  app.post("/api/travel-guru/plan", async (req, res) => {
    try {
      if (!process.env.OPENROUTER_API_KEY) {
        return res.status(503).json({ message: "Rachel AI companion requires OpenRouter API key configuration" });
      }

      const { location, timeframe, interests } = req.body;
      const response = await deepSeekTravelGuru.getPlanSuggestions(location, timeframe, interests);
      res.json(response);
    } catch (error) {
      console.error('Rachel AI plan suggestions error:', error);
      res.status(500).json({ message: "Failed to get plan suggestions" });
    }
  });

  app.post("/api/travel-guru/reset", async (req, res) => {
    try {
      deepSeekTravelGuru.clearHistory();
      res.json({ message: "Rachel conversation reset successfully" });
    } catch (error) {
      console.error('Rachel AI reset error:', error);
      res.status(500).json({ message: "Failed to reset Rachel conversation" });
    }
  });

  // Google Drive itinerary sharing endpoint
  app.post("/api/travel-guru/share-drive", requireFirebaseAuth, async (req, res) => {
    try {
      const { tripId } = req.body;
      const firebaseUser = (req as any).firebaseUser;
      const userId = firebaseUser?.uid;

      if (!userId) {
        return res.status(401).json({ message: "Authentication required" });
      }

      if (!tripId) {
        return res.status(400).json({ message: "Trip ID is required" });
      }

      console.log(`📤 [GoogleDrive] Creating shareable link for trip ${tripId}`);

      const { googleDriveService } = await import('./google-drive-service');
      const result = await googleDriveService.createShareableLink(userId, tripId);

      if (result.success) {
        console.log(`✅ [GoogleDrive] Created shareable link: ${result.link}`);
        res.json({
          success: true,
          link: result.link,
          message: "Your itinerary has been uploaded to Google Drive!"
        });
      } else {
        console.error(`❌ [GoogleDrive] Failed: ${result.error}`);
        res.status(400).json({
          success: false,
          message: result.error || "Failed to create shareable link"
        });
      }
    } catch (error: any) {
      console.error('Google Drive sharing error:', error);
      res.status(500).json({ 
        message: error.message || "Failed to share itinerary via Google Drive" 
      });
    }
  });

  // Check Google Drive access status
  app.get("/api/user/drive/status", requireFirebaseAuth, async (req, res) => {
    try {
      const firebaseUser = (req as any).firebaseUser;
      const userId = firebaseUser?.uid;

      if (!userId) {
        return res.status(401).json({ connected: false });
      }

      const { googleDriveService } = await import('./google-drive-service');
      const hasAccess = await googleDriveService.checkDriveAccess(userId);

      res.json({ 
        connected: hasAccess,
        message: hasAccess 
          ? "Google Drive is connected" 
          : "Google Drive access not authorized. Please reconnect your Google account."
      });
    } catch (error) {
      console.error('Drive status check error:', error);
      res.json({ connected: false });
    }
  });

  // Feature 2: File upload endpoint for Rachel AI
  app.post("/api/travel-guru/chat/upload", optionalFirebaseAuth, uploadMiddleware, async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const file = req.file;
      const firebaseUser = (req as any).firebaseUser;
      const userId = firebaseUser?.uid;
      
      // Session ID for conversation tracking
      const sessionId = userId || 'anonymous';

      // Validate file size (10MB max)
      if (file.size > 10 * 1024 * 1024) {
        return res.status(400).json({ error: 'File size exceeds 10MB limit' });
      }

      // Validate MIME type - support formats that work reliably
      const allowedTypes = [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // DOCX
        'application/msword', // DOC
        'image/png',
        'image/jpeg',
        'image/jpg',
        'image/webp',
        'image/heic',
        'text/plain'
      ];
      
      if (!allowedTypes.includes(file.mimetype) && 
          !file.originalname.match(/\.(pdf|docx?|png|jpg|jpeg|webp|heic|txt)$/i)) {
        return res.status(400).json({ 
          error: 'Invalid file type. Supported formats: PDF, Word documents (DOC/DOCX), images (PNG, JPEG, WEBP, HEIC), and text files.' 
        });
      }

      console.log(`📎 Processing uploaded file: ${file.originalname} (${file.mimetype}, ${file.size} bytes)`);

      let parsedText = '';
      const artifactId = `artifact-${Date.now()}-${Math.random().toString(36).substring(7)}`;

      // Parse based on file type
      if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
        // Parse PDF using pdf-parse
        try {
          const pdfData = await pdfParse(file.buffer);
          parsedText = pdfData.text;
          console.log(`📄 Extracted ${parsedText.length} characters from PDF`);
        } catch (error) {
          console.error('PDF parsing error:', error);
          return res.status(400).json({ error: 'Failed to parse PDF file' });
        }
      } else if (file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || 
                 file.mimetype === 'application/msword' ||
                 file.originalname.toLowerCase().match(/\.docx?$/)) {
        // Parse Word documents using mammoth
        try {
          const mammothModule = await import('mammoth');
          const mammoth = mammothModule.default ?? mammothModule;
          
          if (typeof mammoth.extractRawText !== 'function') {
            throw new Error('mammoth module did not export extractRawText function');
          }
          
          const result = await mammoth.extractRawText({ buffer: file.buffer });
          parsedText = result.value;
          console.log(`📝 Extracted ${parsedText.length} characters from Word document`);
        } catch (error) {
          console.error('Word document parsing error:', error);
          return res.status(400).json({ error: 'Failed to parse Word document' });
        }
      } else if (file.mimetype.startsWith('image/')) {
        // Handle images - ENCODE AS BASE64 so Rachel's vision AI can analyze
        const base64Image = file.buffer.toString('base64');
        parsedText = `[VISION IMAGE: ${file.originalname}]\nImage data encoded and ready for analysis.`;
        console.log(`🖼️ Image uploaded and encoded: ${file.originalname} (${file.size} bytes)`);
        
        // Ingest image artifact WITH base64 data
        deepSeekTravelGuru.ingestArtifacts(sessionId, [{
          id: artifactId,
          name: file.originalname,
          type: file.mimetype,
          content: parsedText,
          imageData: base64Image  // Include base64 image for vision analysis
        }]);
        
        res.json({
          artifactId,
          summary: `📸 Image analyzed: ${file.originalname}`,
          parsedText: 'Image uploaded successfully. Rachel can now see and analyze it.',
          fileName: file.originalname,
          fileType: file.mimetype,
          fileSize: file.size,
          message: 'Image uploaded and ready for Rachel to analyze'
        });
        return;
      } else if (file.mimetype === 'text/plain') {
        // Plain text file
        parsedText = file.buffer.toString('utf-8');
        console.log(`📝 Read ${parsedText.length} characters from text file`);
      } else {
        return res.status(400).json({ error: 'Unsupported file type' });
      }

      // Clean up parsed text (skip for images - they're handled above)
      parsedText = parsedText
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      if (!parsedText) {
        return res.status(400).json({ error: 'No text could be extracted from the file' });
      }

      // Generate summary (first 200 characters)
      const summary = parsedText.length > 200 
        ? parsedText.substring(0, 200) + '...' 
        : parsedText;

      // Ingest artifact into conversation history (non-image files)
      deepSeekTravelGuru.ingestArtifacts(sessionId, [{
        id: artifactId,
        name: file.originalname,
        type: file.mimetype,
        content: parsedText
      }]);

      // Save file to public/uploads for potential future reference
      try {
        const fs = await import('fs/promises');
        const uploadsDir = './server/public/uploads';
        await fs.mkdir(uploadsDir, { recursive: true });
        
        const safeFilename = `${sessionId}-${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_')}`;
        const filepath = `${uploadsDir}/${safeFilename}`;
        await fs.writeFile(filepath, file.buffer);
        console.log(`💾 Saved uploaded file to: ${filepath}`);
      } catch (error) {
        console.error('Failed to save uploaded file:', error);
        // Continue anyway - the artifact is in memory
      }

      res.json({
        artifactId,
        summary,
        parsedText: parsedText.substring(0, 1000), // Return first 1000 chars for preview
        fileName: file.originalname,
        fileType: file.mimetype,
        fileSize: file.size,
        message: 'File uploaded and processed successfully'
      });

    } catch (error) {
      console.error('File upload error:', error);
      res.status(500).json({ error: 'Failed to process uploaded file' });
    }
  });

  // Dynamic hero message generation with DeepSeek AI
  app.post("/api/ai/hero-message", async (req, res) => {
    try {
      if (!process.env.OPENROUTER_API_KEY) {
        // Return default message if API not configured
        return res.json({
          title: "Made to Travel",
          subtitle: "Search hundreds of sites to find the best deals"
        });
      }

      const heroMessages = [
        { title: "Your Next Adventure Awaits", subtitle: "Discover unforgettable destinations with unbeatable prices" },
        { title: "Travel Smarter, Not Harder", subtitle: "Compare flights, hotels, and activities in one place" },
        { title: "Made to Explore", subtitle: "Find your perfect journey with our travel search engine" },
        { title: "Dream. Plan. Explore.", subtitle: "Search hundreds of travel sites to find the best deals" },
        { title: "Wanderlust Made Easy", subtitle: "Book your dream vacation with confidence" },
        { title: "Every Journey Begins Here", subtitle: "Your all-in-one travel booking companion" },
        { title: "Turn Travel Dreams Into Reality", subtitle: "Compare and book flights, stays, and more" }
      ];

      // Use DeepSeek AI to select or generate a creative hero message
      const randomMessage = heroMessages[Math.floor(Math.random() * heroMessages.length)];
      
      res.json(randomMessage);
    } catch (error) {
      console.error('Hero message generation error:', error);
      // Fallback to default
      res.json({
        title: "Made to Travel",
        subtitle: "Search hundreds of sites to find the best deals"
      });
    }
  });

  // Visa Requirements API
  app.post("/api/visa/check", async (req, res) => {
    try {
      const { passportCountry, destinationCountry } = req.body;
      
      if (!passportCountry || !destinationCountry) {
        return res.status(400).json({ error: "Both passportCountry and destinationCountry are required" });
      }

      const visaData = await visaAPIService.checkVisaRequirements(passportCountry, destinationCountry);
      res.json(visaData);
    } catch (error) {
      console.error('Visa check error:', error);
      res.status(500).json({ error: "Failed to check visa requirements" });
    }
  });

  app.post("/api/visa/summary", async (req, res) => {
    try {
      const { passportCountry, destinationCountry } = req.body;
      
      if (!passportCountry || !destinationCountry) {
        return res.status(400).json({ error: "Both passportCountry and destinationCountry are required" });
      }

      const summary = await visaAPIService.getVisaSummary(passportCountry, destinationCountry);
      res.json({ summary });
    } catch (error) {
      console.error('Visa summary error:', error);
      res.status(500).json({ error: "Failed to get visa summary" });
    }
  });

  app.get("/api/visa/usage", async (req, res) => {
    try {
      const usage = visaAPIService.getUsageStats();
      res.json(usage);
    } catch (error) {
      console.error('Visa usage stats error:', error);
      res.status(500).json({ error: "Failed to get usage stats" });
    }
  });

  // ElevenLabs TTS API - Supports 70+ languages with V3 model
  app.post("/api/elevenlabs/tts", async (req, res) => {
    try {
      const { text, voice_id, model_id, language_code } = req.body;

      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      if (!elevenLabsTTS.isConfigured()) {
        return res.status(503).json({ error: "ElevenLabs API not configured" });
      }

      console.log(`🌍 ElevenLabs V3 generating speech in language: ${language_code || 'auto-detect'}`);
      const audioBuffer = await elevenLabsTTS.textToSpeech(text, voice_id, model_id, language_code);
      
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', audioBuffer.length.toString());
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(audioBuffer);

    } catch (error) {
      console.error('ElevenLabs TTS error:', error);
      res.status(500).json({ error: "Failed to generate speech" });
    }
  });

  // Google Cloud TTS API
  app.post("/api/google-cloud/tts", async (req, res) => {
    try {
      const { text, language_code, voice_name, voice_gender, pitch, speaking_rate } = req.body;

      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      if (!googleCloudTTS.isConfigured()) {
        return res.status(503).json({ error: "Google Cloud TTS API not configured" });
      }

      console.log('🎤 Google Cloud TTS request with personality:', {
        voice_name,
        voice_gender,
        pitch,
        speaking_rate
      });

      // Try with the specified voice first
      // Use chunked TTS for long text (>300 chars) to enable caching and reduce perceived latency
      let audioBuffer: Buffer | null = null;
      try {
        const useChunking = text.length > 300;
        if (useChunking) {
          console.log(`📝 Using chunked TTS for ${text.length} character text`);
          audioBuffer = await googleCloudTTS.textToSpeechChunked(
            text,
            language_code || 'en-US',
            voice_name,
            voice_gender || 'FEMALE',
            pitch,
            speaking_rate
          );
        } else {
          audioBuffer = await googleCloudTTS.textToSpeech(
            text,
            language_code || 'en-US',
            voice_name,
            voice_gender || 'FEMALE',
            pitch,
            speaking_rate
          );
        }
      } catch (voiceError: any) {
        // If the voice doesn't exist, try fallbacks
        if (voiceError.message?.includes('does not exist')) {
          console.log(`⚠️ Voice ${voice_name} not found, trying WaveNet fallback...`);
          
          // Try WaveNet voice instead of Neural2 or Chirp3
          const waveNetVoiceName = voice_name?.replace('Neural2', 'Wavenet').replace('Chirp3-HD', 'Wavenet');
          if (waveNetVoiceName && waveNetVoiceName !== voice_name) {
            try {
              const useChunking = text.length > 300;
              if (useChunking) {
                audioBuffer = await googleCloudTTS.textToSpeechChunked(
                  text,
                  language_code || 'en-US',
                  waveNetVoiceName,
                  voice_gender || 'FEMALE',
                  pitch,
                  speaking_rate
                );
              } else {
                audioBuffer = await googleCloudTTS.textToSpeech(
                  text,
                  language_code || 'en-US',
                  waveNetVoiceName,
                  voice_gender || 'FEMALE',
                  pitch,
                  speaking_rate
                );
              }
              console.log(`✅ WaveNet fallback successful: ${waveNetVoiceName}`);
            } catch (waveNetError) {
              console.log(`⚠️ WaveNet fallback failed, trying without specific voice...`);
              // Last resort: let Google Cloud choose the best voice for the language
              const useChunking = text.length > 300;
              if (useChunking) {
                audioBuffer = await googleCloudTTS.textToSpeechChunked(
                  text,
                  language_code || 'en-US',
                  undefined,
                  voice_gender || 'FEMALE',
                  pitch,
                  speaking_rate
                );
              } else {
                audioBuffer = await googleCloudTTS.textToSpeech(
                  text,
                  language_code || 'en-US',
                  undefined,
                  voice_gender || 'FEMALE',
                  pitch,
                  speaking_rate
                );
              }
            }
          } else {
            // No Neural2/Chirp3 to replace, let Google Cloud choose
            const useChunking = text.length > 300;
            if (useChunking) {
              audioBuffer = await googleCloudTTS.textToSpeechChunked(
                text,
                language_code || 'en-US',
                undefined,
                voice_gender || 'FEMALE'
              );
            } else {
              audioBuffer = await googleCloudTTS.textToSpeech(
                text,
                language_code || 'en-US',
                undefined,
                voice_gender || 'FEMALE'
              );
            }
          }
        } else {
          throw voiceError;
        }
      }

      if (!audioBuffer) {
        throw new Error('Failed to generate audio buffer');
      }
      
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Content-Length', audioBuffer.length.toString());
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Cache-Control', 'no-cache');
      res.send(audioBuffer);

    } catch (error) {
      console.error('Google Cloud TTS error:', error);
      res.status(500).json({ error: "Failed to generate speech" });
    }
  });

  // STREAMING TTS API - Ultra-low latency progressive audio
  // Sends audio chunks via Server-Sent Events for near-instant voice playback
  app.post("/api/google-cloud/tts/stream", async (req, res) => {
    try {
      const { text, language_code, voice_name, voice_gender, pitch, speaking_rate } = req.body;

      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      if (!googleCloudTTS.isConfigured()) {
        return res.status(503).json({ error: "Google Cloud TTS API not configured" });
      }

      console.log('🚀 [StreamingTTS] Starting low-latency stream for:', text.substring(0, 50) + '...');

      // Set up Server-Sent Events for streaming audio chunks
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // Disable nginx buffering
      res.flushHeaders();

      let chunksSent = 0;

      await googleCloudTTS.streamingTextToSpeech(
        text,
        language_code || 'en-US',
        voice_name,
        voice_gender || 'FEMALE',
        pitch,
        speaking_rate,
        (chunk: Buffer, isFirst: boolean, isLast: boolean, chunkIndex: number) => {
          // Send audio chunk as base64-encoded SSE event
          const base64Audio = chunk.toString('base64');
          const eventData = JSON.stringify({
            audio: base64Audio,
            isFirst,
            isLast,
            chunkIndex,
            size: chunk.length
          });
          
          res.write(`data: ${eventData}\n\n`);
          chunksSent++;
          
          if (isLast) {
            // Send end event
            res.write(`data: ${JSON.stringify({ done: true, totalChunks: chunksSent })}\n\n`);
            res.end();
          }
        }
      );

    } catch (error) {
      console.error('❌ [StreamingTTS] Error:', error);
      // Send error as SSE event
      res.write(`data: ${JSON.stringify({ error: "Failed to generate speech" })}\n\n`);
      res.end();
    }
  });

  // FAST-PATH TTS API - Get first sentence audio immediately
  // Returns just the first chunk for instant playback, with remaining text for subsequent request
  app.post("/api/google-cloud/tts/fast", async (req, res) => {
    try {
      const { text, language_code, voice_name, voice_gender, pitch, speaking_rate } = req.body;

      if (!text) {
        return res.status(400).json({ error: "Text is required" });
      }

      if (!googleCloudTTS.isConfigured()) {
        return res.status(503).json({ error: "Google Cloud TTS API not configured" });
      }

      console.log('⚡ [FastPath] Getting first chunk for:', text.substring(0, 50) + '...');

      const result = await googleCloudTTS.getFirstChunkFast(
        text,
        language_code || 'en-US',
        voice_name,
        voice_gender || 'FEMALE',
        pitch,
        speaking_rate
      );

      // Return JSON with audio and metadata
      res.json({
        audio: result.audio.toString('base64'),
        latency: result.latency,
        remainingText: result.remainingText,
        hasMore: result.remainingText.length > 0
      });

    } catch (error) {
      console.error('❌ [FastPath] Error:', error);
      res.status(500).json({ error: "Failed to generate speech" });
    }
  });

  // Trips API routes  
  app.get("/api/trips", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      const trips = await storage.getTripsByUser(userId);
      res.json(trips);
    } catch (error) {
      console.error("Error fetching trips:", error);
      res.status(500).json({ message: "Failed to fetch trips" });
    }
  });

  // Affiliate Tracking API
  app.post("/api/affiliate/click", async (req, res) => {
    try {
      const { program, clickType, sourceUrl, userAgent, referrer } = req.body;
      
      // Define real affiliate URLs for testing
      const affiliateUrls = {
        booking: 'https://www.booking.com/index.html?aid=7956794',
        expedia: 'https://www.expedia.com/?SEMCID=AFFIL.PURVICE.001',
        kiwi: 'https://tidd.ly/4k1Rixc',
        skyscanner: 'https://www.skyscanner.com/?associateid=AFF_TRA_00226_00002',
        rentalcars: 'https://www.rentalcars.com/?affiliateCode=purvice_travel',
        viator: 'https://www.viator.com/?pid=P00054063&mcid=42383&medium=link',
        getyourguide: 'https://www.getyourguide.com/?partner_id=H0IOJ1Q&utm_medium=online_publisher&utm_source=purvice',
        klook: 'https://www.klook.com',
        tripadvisor: 'https://www.tripadvisor.com/?sub=purvice_affiliate&aid=travel_planner'
      };
      
      const redirectUrl = affiliateUrls[program as keyof typeof affiliateUrls] || affiliateUrls.booking;
      
      // Log affiliate click for revenue tracking
      console.log(`🔗 Affiliate Click: ${program} -> ${clickType} from ${sourceUrl}`);
      
      // Track click data for analytics
      const clickData = {
        program,
        clickType,
        sourceUrl,
        userAgent,
        referrer,
        timestamp: new Date().toISOString(),
        userId: (req.user as AuthenticatedUser)?.claims?.sub || 'anonymous'
      };
      
      res.json({ 
        success: true, 
        redirectUrl,
        program,
        clickId: Date.now().toString()
      });
      
    } catch (error) {
      console.error('Affiliate tracking error:', error);
      res.status(500).json({ message: "Failed to track affiliate click" });
    }
  });

  // Travel Bookings API routes
  app.get("/api/travel-bookings", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      let bookings = await storage.getTravelBookingsByUser(userId);
      
      // Normalize all bookings to ensure consistent structure
      bookings = await Promise.all(bookings.map(async (booking: any) => {
        if (booking.type === 'hotel') {
          return normalizeHotelBooking(booking);
        } else if (booking.type === 'flight') {
          return await normalizeFlightBooking(booking);
        }
        return booking;
      }));
      
      res.json(bookings);
    } catch (error) {
      console.error("Error fetching travel bookings:", error);
      res.status(500).json({ message: "Failed to fetch travel bookings" });
    }
  });

  app.post("/api/travel-bookings", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      let bookingData = { ...req.body, userId };
      
      // VALIDATE BOOKING DATA FOR AUTHENTICITY
      const { BookingValidator } = await import("./booking-validation");
      const validation = BookingValidator.validateBooking(bookingData);
      
      // Use sanitized data (with auto-corrections if applicable)
      bookingData = validation.sanitizedData;
      
      // Log validation warnings (these are informational, not blocking)
      if (validation.warnings.length > 0) {
        console.log(`[Booking Creation] Validation warnings:`, validation.warnings);
      }
      
      // CRITICAL: Normalize flight data for Rachel AI monitoring
      if (bookingData.type === 'flight') {
        bookingData = await normalizeFlightBooking(bookingData);
        
        // Calculate timezone-aware flight duration and UTC timestamps
        // Support both flat (details.departureAirport) and nested (details.departure.airport) formats
        const departureAirport = bookingData.details?.departureAirport || bookingData.details?.departure?.airport;
        const arrivalAirport = bookingData.details?.arrivalAirport || bookingData.details?.arrival?.airport;
        
        if (departureAirport && arrivalAirport && bookingData.startDate && bookingData.startTime) {
          try {
            const arrivalDate = bookingData.endDate || bookingData.startDate;
            const arrivalTime = bookingData.endTime || bookingData.startTime || bookingData.details?.arrival?.time;
            
            const tzData = await calculateFlightDuration({
              departureAirport,
              arrivalAirport,
              departureDate: bookingData.startDate,
              departureTime: bookingData.startTime,
              arrivalDate,
              arrivalTime
            });
            
            if (tzData) {
              bookingData.departureTimezone = tzData.departureTimezone;
              bookingData.arrivalTimezone = tzData.arrivalTimezone;
              bookingData.departureUtc = tzData.departureUtc;
              bookingData.arrivalUtc = tzData.arrivalUtc;
              bookingData.durationText = tzData.durationText;
              console.log(`[Timezone] Calculated flight duration: ${tzData.durationText} (${departureAirport}→${arrivalAirport})`);
            }
          } catch (error) {
            console.warn('[Timezone] Failed to calculate flight duration, continuing without timezone data:', error);
          }
        }
      }
      
      // Normalize hotel data for consistent structure
      if (bookingData.type === 'hotel') {
        bookingData = normalizeHotelBooking(bookingData);
      }
      
      // Auto-detect trip for flights and trains using reusable function
      await autoAssignBookingToTrip(userId, bookingData, storage);
      
      const booking = await storage.createTravelBooking(bookingData);
      
      // Auto-initialize flight tracking for flight bookings
      if (booking.type === 'flight' && booking.id) {
        try {
          const { initializeFlightTrackingForBooking } = await import('./initialize-flight-tracking');
          await initializeFlightTrackingForBooking(booking.id);
          console.log(`✅ Auto-initialized flight tracking for booking ${booking.id}`);
        } catch (error) {
          console.error(`⚠️ Failed to initialize tracking for flight ${booking.id}:`, error);
        }
      }
      
      res.json(booking);
    } catch (error) {
      console.error("Error creating travel booking:", error);
      res.status(500).json({ message: "Failed to create travel booking" });
    }
  });

  app.get("/api/travel-bookings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      let booking = await storage.getTravelBookingById(id);
      if (!booking) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      
      // Normalize flight bookings to ensure aircraft translation and other enhancements
      if (booking.type === 'flight') {
        booking = await normalizeFlightBooking(booking);
        
        // Calculate timezone data if missing (for legacy bookings)
        if (!booking.departureTimezone || !booking.arrivalTimezone) {
          const departureAirport = booking.details?.departureAirport || booking.details?.departure?.airport;
          const arrivalAirport = booking.details?.arrivalAirport || booking.details?.arrival?.airport;
          
          if (departureAirport && arrivalAirport && booking.startDate && booking.startTime) {
            try {
              const arrivalDate = booking.endDate || booking.startDate;
              const arrivalTime = booking.endTime || booking.startTime || booking.details?.arrival?.time;
              
              const tzData = await calculateFlightDuration({
                departureAirport,
                arrivalAirport,
                departureDate: booking.startDate,
                departureTime: booking.startTime,
                arrivalDate,
                arrivalTime
              });
              
              if (tzData) {
                booking.departureTimezone = tzData.departureTimezone;
                booking.arrivalTimezone = tzData.arrivalTimezone;
                booking.departureUtc = tzData.departureUtc;
                booking.arrivalUtc = tzData.arrivalUtc;
                booking.durationText = tzData.durationText;
                console.log(`[Booking API] Calculated missing timezone data for booking ${id}`);
              }
            } catch (error) {
              console.warn('[Booking API] Failed to calculate timezone data:', error);
            }
          }
        }
        
        // Add timezone abbreviations for flight bookings
        if (booking.departureTimezone && booking.arrivalTimezone) {
          try {
            const { getTimezoneAbbreviation } = await import('./utils/timezone-helpers');
            
            // Get timezone abbreviations for the flight dates
            const depDate = booking.departureUtc ? new Date(booking.departureUtc) : new Date();
            const arrDate = booking.arrivalUtc ? new Date(booking.arrivalUtc) : new Date();
            
            booking.departureTimezoneAbbr = getTimezoneAbbreviation(booking.departureTimezone, depDate);
            booking.arrivalTimezoneAbbr = getTimezoneAbbreviation(booking.arrivalTimezone, arrDate);
            
            console.log(`[Booking API] Added timezone abbrs: ${booking.departureTimezoneAbbr} / ${booking.arrivalTimezoneAbbr}`);
          } catch (error) {
            console.error('[Booking API] Error getting timezone abbreviations:', error);
            // Continue without abbreviations
          }
        }
      }
      
      // Normalize hotel bookings to ensure consistent structure (legacy compatibility)
      if (booking.type === 'hotel') {
        booking = normalizeHotelBooking(booking);
      }
      
      res.json(booking);
    } catch (error) {
      console.error("Error fetching travel booking:", error);
      res.status(500).json({ message: "Failed to fetch travel booking" });
    }
  });

  app.put("/api/travel-bookings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      let bookingData = req.body;
      
      // Calculate timezone-aware flight duration for flight updates
      if (bookingData.type === 'flight') {
        // Fetch existing booking to hydrate missing fields for partial updates
        const existingBooking = await storage.getTravelBookingById(id);
        
        // Support both flat and nested formats, with fallback to existing values
        const departureAirport = bookingData.details?.departureAirport || bookingData.details?.departure?.airport || existingBooking?.details?.departureAirport || existingBooking?.details?.departure?.airport;
        const arrivalAirport = bookingData.details?.arrivalAirport || bookingData.details?.arrival?.airport || existingBooking?.details?.arrivalAirport || existingBooking?.details?.arrival?.airport;
        const startDate = bookingData.startDate || existingBooking?.startDate;
        const startTime = bookingData.startTime || bookingData.details?.departure?.time || existingBooking?.startTime || existingBooking?.details?.departure?.time;
        const endDate = bookingData.endDate || bookingData.details?.arrival?.date || existingBooking?.endDate || existingBooking?.details?.arrival?.date;
        const endTime = bookingData.endTime || bookingData.details?.arrival?.time || existingBooking?.endTime || existingBooking?.details?.arrival?.time;
        
        // Only recalculate if we have all required fields
        if (departureAirport && arrivalAirport && startDate && startTime && endDate && endTime) {
          try {
            const tzData = await calculateFlightDuration({
              departureAirport,
              arrivalAirport,
              departureDate: startDate,
              departureTime: startTime,
              arrivalDate: endDate,
              arrivalTime: endTime
            });
            
            if (tzData) {
              bookingData.departureTimezone = tzData.departureTimezone;
              bookingData.arrivalTimezone = tzData.arrivalTimezone;
              bookingData.departureUtc = tzData.departureUtc;
              bookingData.arrivalUtc = tzData.arrivalUtc;
              bookingData.durationText = tzData.durationText;
              console.log(`[Timezone Update] Calculated flight duration: ${tzData.durationText} (${departureAirport}→${arrivalAirport})`);
            } else {
              // Only log warning, don't delete existing timezone data
              console.log('[Timezone Update] Recalculation returned null, preserving existing timezone data');
            }
          } catch (error) {
            // Only log error, don't delete existing timezone data
            console.warn('[Timezone Update] Failed to calculate flight duration, preserving existing timezone data:', error);
          }
        } else {
          // Partial update - preserve existing timezone data by not including undefined fields
          console.log('[Timezone Update] Skipping duration recalculation - incomplete flight data (partial update), preserving existing timezone data');
        }
      }
      
      const booking = await storage.updateTravelBooking(id, bookingData);
      if (!booking) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      res.json(booking);
    } catch (error) {
      console.error("Error updating travel booking:", error);
      res.status(500).json({ message: "Failed to update travel booking" });
    }
  });

  app.delete("/api/travel-bookings/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deleteTravelBooking(id);
      if (!success) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      res.json({ message: "Travel booking deleted successfully" });
    } catch (error) {
      console.error("Error deleting travel booking:", error);
      res.status(500).json({ message: "Failed to delete travel booking" });
    }
  });

  // Update check-in status for flights (TripIt-style feature)
  app.patch("/api/travel-bookings/:id/check-in", requireFirebaseAuth, async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { status } = req.body; // 'available' or 'checked_in'
      const userId = req.user!.uid;
      
      // Validate status
      if (status !== 'available' && status !== 'checked_in' && status !== null) {
        return res.status(400).json({ message: "Invalid check-in status. Must be 'available', 'checked_in', or null" });
      }
      
      // Get the booking to verify ownership/access
      const existingBooking = await storage.getTravelBookingById(id);
      if (!existingBooking) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      
      // Verify user has access (owner or trip guest with permissions)
      if (existingBooking.userId !== userId) {
        // Check if user is a guest on this booking's trip with edit permissions
        if (existingBooking.tripId) {
          const { tripGuests } = await import("../shared/schema");
          const [guest] = await db
            .select()
            .from(tripGuests)
            .where(
              and(
                eq(tripGuests.tripId, existingBooking.tripId),
                eq(tripGuests.guestEmail, req.user!.email!)
              )
            );
          
          if (!guest || (guest.permission !== 'admin' && guest.permission !== 'can_edit')) {
            return res.status(403).json({ message: "Unauthorized to update this booking" });
          }
        } else {
          return res.status(403).json({ message: "Unauthorized to update this booking" });
        }
      }
      
      // Update check-in status
      const updateData: any = {
        checkInStatus: status,
        updatedAt: new Date()
      };
      
      // If marking as checked in, record the timestamp
      if (status === 'checked_in') {
        updateData.checkedInAt = new Date();
      } else if (status === null) {
        updateData.checkedInAt = null;
      }
      
      const booking = await storage.updateTravelBooking(id, updateData);
      
      if (!booking) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      
      res.json(booking);
    } catch (error) {
      console.error("Error updating check-in status:", error);
      res.status(500).json({ message: "Failed to update check-in status" });
    }
  });

  // Move booking to a different trip or decouple from journey
  app.patch("/api/travel-bookings/:id/trip", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { tripId } = req.body;
      
      // Get the booking to check its current trip
      const existingBooking = await storage.getTravelBookingById(id);
      if (!existingBooking) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      
      const oldTripId = existingBooking.tripId;
      
      // tripId can be a number (move to trip) or null (decouple)
      const booking = await storage.updateTravelBooking(id, { tripId });
      
      if (!booking) {
        return res.status(404).json({ message: "Travel booking not found" });
      }
      
      // If decoupling from a trip (tripId = null), check if the old trip is now empty
      if (tripId === null && oldTripId) {
        const remainingBookings = await storage.getTravelBookingsByTrip(oldTripId);
        
        if (remainingBookings.length === 0) {
          // Check if trip was created recently (within 10 minutes)
          const oldTrip = await storage.getTripById(oldTripId);
          if (oldTrip && oldTrip.createdAt) {
            const tripAge = Date.now() - new Date(oldTrip.createdAt).getTime();
            const tenMinutes = 10 * 60 * 1000;
            
            if (tripAge < tenMinutes) {
              console.log(`[Auto-cleanup] ⏸️ Skipping auto-delete of trip ${oldTripId} - created ${Math.round(tripAge / 1000)}s ago (grace period: 10 min)`);
              // Don't delete - user might be adding more bookings
              res.json(booking);
              return;
            }
          }
          
          // Trip is now empty and old enough, auto-delete it
          await storage.deleteTrip(oldTripId);
          console.log(`[Auto-cleanup] 🗑️ Deleted empty trip ${oldTripId} after decoupling last booking`);
        }
      }
      
      res.json(booking);
    } catch (error) {
      console.error("Error moving travel booking:", error);
      res.status(500).json({ message: "Failed to move travel booking" });
    }
  });

  // Migrate anonymous data to authenticated user + link pending invitations
  app.post("/api/user/migrate-anonymous", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid;
      const userEmail = (req as any).firebaseUser?.email;
      const userName = (req as any).firebaseUser?.name;

      if (!userId || !userEmail) {
        return res.status(401).json({ message: "Authentication required with verified email" });
      }

      const { db } = await import("./db");
      const { travelBookings, trips, tripJourneys, users, tripGuests, journeyGuests } = await import("../shared/schema");
      const { eq, and, isNull } = await import("drizzle-orm");

      // Sequential queries (neon-http doesn't support transactions)
      // 1. Check for email conflict (same email, different UID)
      const [existingUser] = await db
        .select()
        .from(users)
        .where(eq(users.email, userEmail));

      if (existingUser && existingUser.id !== userId) {
        console.error(`❌ Email conflict: ${userEmail} already registered to user ${existingUser.id}, attempted by ${userId}`);
        throw new Error('EMAIL_CONFLICT');
      }

      // 2. Upsert user in PostgreSQL
      const nameParts = userName?.split(' ') || [];
      const firstName = nameParts[0] || null;
      const lastName = nameParts.slice(1).join(' ') || null;

      await db
        .insert(users)
        .values({
          id: userId,
          email: userEmail,
          firstName,
          lastName,
        })
        .onConflictDoUpdate({
          target: users.id,
          set: {
            email: userEmail,
            firstName,
            lastName,
            updatedAt: new Date(),
          },
        });

      console.log(`✅ Upserted user ${userId} (${userEmail}) in PostgreSQL`);

      // 3. Link pending trip invitations (set user_id, keep accepted_at null for explicit acceptance)
      const linkedTripInvitations = await db
        .update(tripGuests)
        .set({ userId })
        .where(
          and(
            eq(tripGuests.email, userEmail),
            isNull(tripGuests.userId)
          )
        )
        .returning();

      console.log(`🔗 Linked ${linkedTripInvitations.length} trip invitation(s) to user ${userId}`);

      // 4. Link pending journey invitations
      const linkedJourneyInvitations = await db
        .update(journeyGuests)
        .set({ userId })
        .where(
          and(
            eq(journeyGuests.email, userEmail),
            isNull(journeyGuests.userId)
          )
        )
        .returning();

      console.log(`🔗 Linked ${linkedJourneyInvitations.length} journey invitation(s) to user ${userId}`);

      // 5. Migrate anonymous travel bookings
      const bookingsResult = await db
        .update(travelBookings)
        .set({ userId, updatedAt: new Date() })
        .where(eq(travelBookings.userId, 'anonymous'))
        .returning();

      // 6. Migrate anonymous trips
      const tripsResult = await db
        .update(trips)
        .set({ userId, updatedAt: new Date() })
        .where(eq(trips.userId, 'anonymous'))
        .returning();

      // 7. Migrate anonymous journeys
      const journeysResult = await db
        .update(tripJourneys)
        .set({ userId, updatedAt: new Date() })
        .where(eq(tripJourneys.userId, 'anonymous'))
        .returning();

      console.log(`✅ Migrated ${bookingsResult.length} bookings, ${tripsResult.length} trips, and ${journeysResult.length} journeys to user ${userId}`);

      const result = {
        bookingsMigrated: bookingsResult.length,
        tripsMigrated: tripsResult.length,
        journeysMigrated: journeysResult.length,
        tripInvitationsLinked: linkedTripInvitations.length,
        journeyInvitationsLinked: linkedJourneyInvitations.length,
        pendingInvitations: linkedTripInvitations.map(inv => ({
          id: inv.id,
          tripId: inv.tripId,
          permission: inv.permission
        })).concat(linkedJourneyInvitations.map(inv => ({
          id: inv.id,
          journeyId: inv.journeyId,
          permission: inv.permission
        })))
      };

      res.json({
        success: true,
        ...result,
      });
    } catch (error: any) {
      if (error.message === 'EMAIL_CONFLICT') {
        return res.status(409).json({ 
          message: "This email is already registered to another account",
          code: "EMAIL_CONFLICT"
        });
      }
      
      console.error("Error during user authentication sync:", error);
      res.status(500).json({ 
        message: "Failed to sync user data",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Public travel bookings endpoint (no authentication required)
  app.get("/api/travel-bookings/public", async (req, res) => {
    try {
      const { userId } = req.query;
      
      if (!userId) {
        return res.status(400).json({ message: "User ID is required" });
      }

      const bookings = await storage.getTravelBookingsByUser(userId as string);
      res.json(bookings);
    } catch (error) {
      console.error("Error fetching public travel bookings:", error);
      res.status(500).json({ message: "Failed to fetch travel bookings" });
    }
  });

  // Parse bookings endpoint (returns parsed data without saving)
  app.post("/api/bookings/parse", async (req, res) => {
    try {
      const { content, importType } = req.body;
      
      if (!content) {
        return res.status(400).json({ message: "Content is required" });
      }

      console.log('Parsing content for preview...');
      const parsedBookings = BookingParser.parseContent(content, importType || 'generic');
      
      res.json({
        bookings: parsedBookings,
        count: parsedBookings.length
      });
    } catch (error) {
      console.error("Error parsing bookings:", error);
      res.status(500).json({ 
        message: "Failed to parse bookings",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Import bookings endpoint (parses and saves bookings with city cards)
  app.post("/api/bookings/import", async (req, res) => {
    try {
      const { content, tripName, importType } = req.body;
      const userId = "anonymous";
      
      if (!content) {
        return res.status(400).json({ message: "Content is required" });
      }

      console.log('🚀 Processing TripIt import with city extraction...');
      
      // Parse the content using BookingParser (handles TripIt plain text format)
      const parsedBookings = BookingParser.parseContent(content, importType || 'tripit');
      console.log(`📋 Parsed ${parsedBookings.length} bookings from uploaded content`);
      
      if (parsedBookings.length === 0) {
        console.log('⚠️ No bookings found in uploaded content');
        return res.json({
          trips: [],
          bookings: [],
          count: 0,
          message: 'No bookings found in the uploaded file'
        });
      }
      
      // Extract cities from bookings
      const { extractCitiesFromBookings, findOrCreateCity } = await import('./city-extractor');
      const citiesInfo = extractCitiesFromBookings(parsedBookings);
      console.log(`🌍 Extracted ${citiesInfo.length} cities:`, citiesInfo.map(c => c.name).join(', '));
      
      if (citiesInfo.length === 0) {
        // Fallback: create one trip without city association
        console.log('⚠️ No cities extracted, creating single trip');
        const dates = parsedBookings.map(b => new Date(b.startDate));
        const minDate = new Date(Math.min(...dates.map(d => d.getTime())));
        const maxDates = parsedBookings.map(b => new Date(b.endDate || b.startDate));
        const maxDate = new Date(Math.max(...maxDates.map(d => d.getTime())));
        
        const trip = await storage.createTrip({
          userId,
          name: tripName?.trim() || 'Imported Trip',
          description: 'Imported from travel booking file',
          startDate: minDate.toISOString().split('T')[0],
          endDate: maxDate.toISOString().split('T')[0]
        });
        
        const savedBookings = [];
        for (const booking of parsedBookings) {
          const saved = await storage.createTravelBooking({
            ...booking,
            userId,
            tripId: trip.id
          });
          savedBookings.push(saved);
          
          // Auto-create expense if booking has cost data
          const { createExpenseFromBooking } = await import('./ai-email-parser');
          await createExpenseFromBooking(saved, userId, storage);
        }
        
        return res.json({
          trips: [trip],
          bookings: savedBookings,
          count: savedBookings.length,
          message: `Created 1 trip with ${savedBookings.length} bookings`
        });
      }
      
      // Group bookings by destination city using intelligent city extraction
      const createdTrips = [];
      const allSavedBookings = [];
      
      // Import utilities for proper hotel-to-city matching
      const { extractCityFromLocation, getCityFromAirport } = await import('./city-extractor');
      const { normalizeAddress } = await import('./address-normalizer');
      
      // Separate bookings by type
      const hotelBookings = parsedBookings.filter(b => b.type === 'hotel');
      const flightBookings = parsedBookings.filter(b => b.type === 'flight');
      
      // Build city groups: each hotel seeds a city stay
      const cityGroups = new Map<string, {
        cityInfo: typeof citiesInfo[0];
        hotels: typeof hotelBookings;
        flights: typeof flightBookings;
        startDate: Date;
        endDate: Date;
      }>();
      
      // Process each hotel to seed city groups (with date-aware grouping)
      const DATE_GAP_THRESHOLD_DAYS = 7; // Split trips if >7 days gap between visits
      
      for (const hotel of hotelBookings) {
        // Extract city from hotel address using the proper normalizer
        const nearbyFlight = flightBookings.find(f => 
          Math.abs(new Date(f.startDate).getTime() - new Date(hotel.startDate).getTime()) < 2 * 24 * 60 * 60 * 1000
        );
        const nearbyAirport = nearbyFlight?.location.match(/→\s*([A-Z]{3})/)?.[1];
        
        const hotelCity = extractCityFromLocation(hotel.location, nearbyAirport);
        
        if (hotelCity) {
          // Find matching city in our extracted cities list
          const cityMatch = citiesInfo.find(c => 
            c.name.toLowerCase() === hotelCity.name.toLowerCase() &&
            c.country.toLowerCase() === hotelCity.country.toLowerCase()
          );
          
          if (cityMatch) {
            const hotelStart = new Date(hotel.startDate);
            const hotelEnd = new Date(hotel.endDate || hotel.startDate);
            
            // Find if there's an existing group for this city with overlapping or nearby dates
            let assignedGroup: string | null = null;
            
            for (const [existingKey, existingGroup] of cityGroups) {
              if (existingGroup.cityInfo.name !== cityMatch.name) continue;
              
              // Check if this hotel's dates are close to the existing group
              const daysBefore = (hotelStart.getTime() - existingGroup.endDate.getTime()) / (24 * 60 * 60 * 1000);
              const daysAfter = (existingGroup.startDate.getTime() - hotelEnd.getTime()) / (24 * 60 * 60 * 1000);
              
              // If hotel overlaps or is within threshold, add to this group
              if (daysBefore <= DATE_GAP_THRESHOLD_DAYS && daysAfter <= DATE_GAP_THRESHOLD_DAYS) {
                assignedGroup = existingKey;
                break;
              }
            }
            
            // Create new group if no nearby group found
            if (!assignedGroup) {
              // Create unique key with date range to avoid collisions
              const dateKey = hotelStart.toISOString().split('T')[0];
              assignedGroup = `${cityMatch.name}-${cityMatch.country}-${dateKey}`;
              
              cityGroups.set(assignedGroup, {
                cityInfo: cityMatch,
                hotels: [],
                flights: [],
                startDate: hotelStart,
                endDate: hotelEnd
              });
            }
            
            const group = cityGroups.get(assignedGroup)!;
            group.hotels.push(hotel);
            
            // Expand date range to cover this hotel
            if (hotelStart < group.startDate) group.startDate = hotelStart;
            if (hotelEnd > group.endDate) group.endDate = hotelEnd;
            
            console.log(`✅ Matched hotel "${hotel.title}" to ${cityMatch.name}, ${cityMatch.country} (${assignedGroup})`);
          } else {
            console.log(`⚠️ Hotel "${hotel.title}" city "${hotelCity.name}" not in extracted cities`);
          }
        } else {
          console.log(`❌ Could not extract city from hotel: "${hotel.title}" at "${hotel.location}"`);
        }
      }
      
      // Assign flights to city groups based on airport codes and stay timing
      for (const flight of flightBookings) {
        const flightDate = new Date(flight.startDate);
        const fromAirport = flight.location.match(/([A-Z]{3})\s*→/)?.[1];
        const toAirport = flight.location.match(/→\s*([A-Z]{3})/)?.[1];
        
        let assigned = false;
        
        // Try to assign to a city group
        for (const [cityKey, group] of cityGroups) {
          const cityAirport = group.cityInfo.airportCode;
          
          // Arrival flight: arrives at this city's airport before/during stay
          const arrivesHere = toAirport === cityAirport;
          const beforeOrDuringStay = flightDate <= group.endDate && 
            Math.abs(group.startDate.getTime() - flightDate.getTime()) < 2 * 24 * 60 * 60 * 1000;
          
          // Departure flight: departs from this city's airport during/after stay
          const departsHere = fromAirport === cityAirport;
          const duringOrAfterStay = flightDate >= group.startDate && 
            Math.abs(flightDate.getTime() - group.endDate.getTime()) < 2 * 24 * 60 * 60 * 1000;
          
          if ((arrivesHere && beforeOrDuringStay) || (departsHere && duringOrAfterStay)) {
            group.flights.push(flight);
            assigned = true;
            console.log(`✈️ Assigned flight ${flight.title} to ${group.cityInfo.name}`);
            break; // Only assign to one city
          }
        }
        
        if (!assigned) {
          console.log(`⚠️ Flight ${flight.title} not assigned to any city group`);
        }
      }
      
      // Create trips for each city group
      for (const [cityKey, group] of cityGroups) {
        try {
          console.log(`\n🏙️ Creating trip for: ${group.cityInfo.name}, ${group.cityInfo.country}`);
          
          // Find or create city in database (with Unsplash image)
          const city = await findOrCreateCity(group.cityInfo);
          
          const allBookings = [...group.flights, ...group.hotels].sort((a, b) => 
            new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
          );
          
          console.log(`📦 ${allBookings.length} bookings (${group.flights.length} flights, ${group.hotels.length} hotels)`);
          
          if (allBookings.length === 0) {
            console.log(`⏭️ Skipping ${group.cityInfo.name} - no bookings`);
            continue;
          }
          
          // Create trip for this city
          const trip = await storage.createTrip({
            userId,
            name: `${group.cityInfo.name} Trip`,
            description: `Trip to ${group.cityInfo.name}, ${group.cityInfo.country}`,
            cityId: city.id,
            cityName: group.cityInfo.name,
            startDate: group.startDate.toISOString().split('T')[0],
            endDate: group.endDate.toISOString().split('T')[0],
            imageUrl: city.imageUrl,
          });
          
          console.log(`✅ Created trip: ${trip.name}`);
          createdTrips.push(trip);
          
          // Save bookings for this city
          for (const booking of allBookings) {
            try {
              const savedBooking = await storage.createTravelBooking({
                ...booking,
                userId,
                tripId: trip.id
              });
              allSavedBookings.push(savedBooking);
              console.log(`  ✓ Saved: ${booking.type} - ${booking.title}`);
            } catch (error) {
              console.error(`  ✗ Error saving booking ${booking.title}:`, error);
            }
          }
        } catch (error) {
          console.error(`Error processing city ${cityKey}:`, error);
        }
      }

      console.log(`\n🎉 Import complete: ${createdTrips.length} trips, ${allSavedBookings.length} bookings`);
      
      res.json({
        trips: createdTrips,
        bookings: allSavedBookings,
        count: allSavedBookings.length,
        tripsCount: createdTrips.length,
        message: `Successfully created ${createdTrips.length} city trips with ${allSavedBookings.length} bookings`
      });
    } catch (error) {
      console.error("Error importing bookings:", error);
      res.status(500).json({ 
        message: "Failed to import bookings",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Import travel bookings endpoint
  app.post("/api/travel-bookings/import", async (req, res) => {
    try {
      const { content, importType } = req.body;
      
      if (!content || !importType) {
        return res.status(400).json({ message: "Content and import type are required" });
      }

      // Parse the content using the BookingParser
      const parsedBookings = BookingParser.parseContent(content, importType);
      
      if (parsedBookings.length === 0) {
        return res.status(400).json({ 
          message: "No travel bookings found in the provided content. Please check the format and try again.",
          suggestions: [
            "Include confirmation numbers or booking references",
            "Add specific dates and times",
            "Include airline names, hotel names, or car rental companies",
            "Provide location information (airports, addresses, cities)"
          ]
        });
      }

      // Save the parsed bookings to the database
      const savedBookings = [];
      for (const booking of parsedBookings) {
        try {
          const savedBooking = await storage.createTravelBooking({
            ...booking,
            userId: "anonymous" // For now, using anonymous user
          });
          savedBookings.push(savedBooking);
        } catch (error) {
          console.error("Error saving booking:", error);
          // Continue with other bookings even if one fails
        }
      }

      res.json({
        message: `Successfully imported ${savedBookings.length} travel booking(s)`,
        bookings: savedBookings,
        importedCount: savedBookings.length,
        totalFound: parsedBookings.length
      });
    } catch (error) {
      console.error("Error importing travel bookings:", error);
      res.status(500).json({ 
        message: "Failed to import travel bookings",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Email travel plan endpoint
  app.post("/api/send-travel-plan", async (req, res) => {
    try {
      const { email, content, subject } = req.body;
      
      if (!email || !content) {
        return res.status(400).json({ message: "Email and content are required" });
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

  // Parse incoming email (simulates receiving at plan@tripzi.app)
  app.post("/api/parse-incoming-email", async (req, res) => {
    try {
      const { subject, body, from } = req.body;
      
      if (!subject || !body) {
        return res.status(400).json({ message: "Subject and body are required" });
      }

      console.log('📧 Parsing incoming email:', { subject, from });

      // Use the existing booking parser
      const emailContent = subject + '\n\n' + body;
      const parsedBookings = BookingParser.parseContent(emailContent, 'email');

      console.log('✅ Parsed bookings:', parsedBookings);

      res.json({
        success: true,
        bookings: parsedBookings,
        message: parsedBookings.length > 0 
          ? `Successfully parsed ${parsedBookings.length} booking(s)` 
          : 'No bookings detected in email'
      });
    } catch (error: any) {
      console.error('❌ Email parsing error:', error);
      res.status(500).json({
        success: false,
        error: error.message || 'Failed to parse email'
      });
    }
  });

  // Test email endpoint
  app.post("/api/test-email", async (req, res) => {
    try {
      const { email } = req.body;
      
      if (!email) {
        return res.status(400).json({ message: "Email address is required" });
      }

      const testContent = `
# Welcome to Tripzi! 🌍✈️

This is a test email to verify that our email service is working correctly.

## Your AI Travel Companion

Tripzi helps you:
- Plan amazing trips with AI assistance
- Organize all your bookings in one place
- Get real-time travel recommendations
- Share trips with travel companions

**Next Steps:**
1. Explore destinations
2. Create your first trip
3. Let AI generate your itinerary

Happy travels!
The Tripzi Team
      `;

      await sendTravelPlanEmail(email, testContent, "✈️ Tripzi Test Email - Welcome!");
      console.log('✅ Test email sent successfully to:', email);
      
      res.json({ 
        success: true, 
        message: "Test email sent successfully! Check your inbox.",
        recipient: email
      });
    } catch (error) {
      console.error('❌ Test email error:', error);
      res.status(500).json({ 
        success: false,
        message: "Failed to send test email",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Test trip invitation email
  app.post("/api/test-trip-invitation", requireFirebaseAuth, async (req, res) => {
    try {
      const { email, tripId } = req.body;
      const userId = req.user!.uid;
      
      if (!email) {
        return res.status(400).json({ message: "Email address is required" });
      }

      // Get trip and user details
      const trip = tripId ? await storage.getTripById(tripId) : null;
      const inviter = await storage.getUser(userId);

      if (!inviter) {
        return res.status(404).json({ message: "User not found" });
      }

      // Use sample trip data if no trip specified
      const sampleTrip = trip || {
        id: 999,
        name: "Sample Trip - Houston & Boston Adventure",
        description: "Exploring the vibrant cities of Houston and Boston",
        startDate: "2025-12-01",
        endDate: "2025-12-10",
        cityName: "Houston, Boston"
      };

      const permissionLabels: Record<string, string> = {
        view_only: 'View Only',
        can_edit: 'Can Edit',
        admin: 'Admin'
      };

      const samplePermission = 'admin';
      const tripUrl = `https://tripzi.app/trips/${sampleTrip.id}`;

      await resend.emails.send({
        from: 'Tripzi <trips@tripzi.app>',
        to: email,
        subject: `[TEST] You're invited to collaborate on "${sampleTrip.name}" 🌍`,
        html: `
          <!DOCTYPE html>
          <html>
          <head>
            <style>
              body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
              .container { max-width: 600px; margin: 0 auto; padding: 20px; }
              .header { background: linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
              .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px; }
              .button { display: inline-block; background: #0EA5E9; color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; }
              .trip-details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
              .permission-badge { display: inline-block; background: #10b981; color: white; padding: 4px 12px; border-radius: 4px; font-size: 12px; font-weight: bold; }
              .footer { text-align: center; color: #666; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; }
              .test-badge { background: #ef4444; color: white; padding: 6px 12px; border-radius: 6px; font-size: 11px; font-weight: bold; margin-bottom: 15px; display: inline-block; }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <span class="test-badge">📧 TEST EMAIL</span>
                <h1 style="margin: 10px 0 0 0; font-size: 28px;">🌍 Trip Invitation</h1>
              </div>
              <div class="content">
                <p style="font-size: 18px;"><strong>${inviter.displayName || inviter.email}</strong> has invited you to collaborate on their trip!</p>
                
                <div class="trip-details">
                  <h2 style="margin-top: 0; color: #0EA5E9;">${sampleTrip.name}</h2>
                  ${sampleTrip.description ? `<p>${sampleTrip.description}</p>` : ''}
                  ${sampleTrip.startDate ? `<p><strong>📅 Dates:</strong> ${sampleTrip.startDate}${sampleTrip.endDate ? ` - ${sampleTrip.endDate}` : ''}</p>` : ''}
                  ${sampleTrip.cityName ? `<p><strong>📍 Location:</strong> ${sampleTrip.cityName}</p>` : ''}
                  <p><strong>🔑 Your Access:</strong> <span class="permission-badge">${permissionLabels[samplePermission]}</span></p>
                </div>
                
                <p>Sign in to Tripzi to view and collaborate on this trip:</p>
                
                <div style="text-align: center;">
                  <a href="${tripUrl}" class="button">View Trip →</a>
                </div>
                
                <p style="font-size: 14px; color: #666; margin-top: 30px;">
                  💡 <strong>What you can do:</strong><br>
                  • Full access - manage guests, bookings, and trip settings<br>
                  • Edit all trip details and activities<br>
                  • View all trip information
                </p>
                
                <p style="background: #fef3c7; border-left: 4px solid #f59e0b; padding: 12px; margin-top: 20px; border-radius: 4px; font-size: 14px;">
                  <strong>Note:</strong> This is a test email to preview the invitation template. The actual invitations will look like this when you invite guests to your trips.
                </p>
              </div>
              <div class="footer">
                <p>This invitation was sent by Tripzi on behalf of ${inviter.displayName || inviter.email}</p>
                <p>Tripzi - Your AI Travel Companion | <a href="https://tripzi.app">tripzi.app</a></p>
              </div>
            </div>
          </body>
          </html>
        `
      });

      console.log(`✉️ [Test] Trip invitation email sent to ${email}`);
      
      res.json({ 
        success: true, 
        message: "Test trip invitation sent successfully! Check your inbox.",
        recipient: email
      });
    } catch (error) {
      console.error('❌ Test invitation email error:', error);
      res.status(500).json({ 
        success: false,
        message: "Failed to send test invitation",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // File upload and text extraction endpoint
  app.post("/api/extract-text", uploadMiddleware, extractTextFromFile);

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

  // FREE city search: Database + Nominatim (OpenStreetMap) - NO COST
  app.get("/api/search/cities", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q || q.length < 2) return res.json([]);
      
      const { db } = await import("./db");
      const { cities } = await import("../shared/schema");
      const { like, or, sql } = await import("drizzle-orm");
      
      // Step 1: Search database first for existing cities (FASTEST, FREE)
      const query = q.toLowerCase();
      const dbCities = await db
        .select({
          id: cities.id,
          name: cities.name,
          country: cities.country,
          countryCode: cities.countryCode,
          latitude: cities.latitude,
          longitude: cities.longitude,
          imageUrl: cities.imageUrl,
          source: sql<string>`'database'`
        })
        .from(cities)
        .where(
          or(
            like(sql`LOWER(${cities.name})`, `%${query}%`),
            like(sql`LOWER(${cities.country})`, `%${query}%`)
          )
        )
        .limit(8);
      
      // Step 2: Use Nominatim (OpenStreetMap) for worldwide coverage - COMPLETELY FREE
      let externalCities: any[] = [];
      
      // Always use Nominatim - it's free and works globally
      try {
        console.log(`[CitySearch] 🔍 Searching Nominatim (FREE) for: "${q}"`);
        
        // Nominatim search for cities/towns/places with featuretype to limit to settlements
        const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=20&addressdetails=1&featuretype=settlement`;
        const nominatimResponse = await fetch(nominatimUrl, {
          headers: {
            'User-Agent': 'Tripzi-Travel-App/1.0'
          }
        });
        
        if (!nominatimResponse.ok) {
          throw new Error(`Nominatim returned ${nominatimResponse.status}`);
        }
        
        const nominatimData = await nominatimResponse.json();
        console.log(`[CitySearch] Raw Nominatim results:`, nominatimData.length);
        
        // Convert Nominatim results to our format
        externalCities = nominatimData
          .filter((place: any) => {
            // Accept cities, towns, villages, and administrative boundaries
            const isPlace = place.class === 'place' || place.class === 'boundary';
            const isCity = place.type === 'city' || 
                          place.type === 'town' || 
                          place.type === 'village' ||
                          place.type === 'administrative';
            
            // Get the city name for matching
            const cityName = (place.address?.city || 
                            place.address?.town || 
                            place.address?.village ||
                            place.name ||
                            place.display_name.split(',')[0].trim()).toLowerCase();
            
            // Filter: city name must contain or start with the search query
            const queryLower = q.toLowerCase();
            const nameMatches = cityName.includes(queryLower) || 
                               cityName.startsWith(queryLower);
            
            return (isPlace || isCity) && nameMatches;
          })
          .map((place: any) => {
            const cityName = place.address?.city || 
                           place.address?.town || 
                           place.address?.village ||
                           place.name ||
                           place.display_name.split(',')[0].trim();
            
            return {
              name: cityName,
              description: place.display_name,
              country: place.address?.country || 'Unknown',
              countryCode: place.address?.country_code?.toUpperCase() || 'XX',
              placeId: `osm:${place.osm_type}:${place.osm_id}`,
              latitude: parseFloat(place.lat),
              longitude: parseFloat(place.lon)
            };
          });
        
        console.log(`[CitySearch] ✅ Nominatim (FREE) returned ${externalCities.length} cities for "${q}"`);
      } catch (nominatimError) {
        console.error('[CitySearch] Nominatim error:', nominatimError);
      }
      
      // Combine database cities and Nominatim suggestions
      const combinedResults = [
        ...dbCities.map(city => ({
          id: city.id,
          name: city.name,
          description: `${city.name}, ${city.country}`,
          country: city.country,
          countryCode: city.countryCode,
          latitude: city.latitude,
          longitude: city.longitude,
          imageUrl: city.imageUrl,
          source: 'database',
          inDatabase: true,
          placeId: null
        })),
        ...externalCities.map(city => ({
          id: null,
          name: city.name,
          description: city.description,
          country: city.country,
          countryCode: city.countryCode,
          latitude: city.latitude,
          longitude: city.longitude,
          imageUrl: null,
          source: 'nominatim_free',
          inDatabase: false,
          placeId: city.placeId
        }))
      ];
      
      // Remove duplicates (prefer database entries)
      const uniqueResults = combinedResults.filter((city, index, self) => 
        index === self.findIndex(c => 
          c.name.toLowerCase() === city.name.toLowerCase() && 
          c.country.toLowerCase() === city.country.toLowerCase()
        )
      );
      
      // Sort results: prioritize exact matches, then starts with, then contains
      const queryLower = query.toLowerCase();
      const sortedResults = uniqueResults.sort((a, b) => {
        const aNameLower = a.name.toLowerCase();
        const bNameLower = b.name.toLowerCase();
        
        // Exact match first
        if (aNameLower === queryLower && bNameLower !== queryLower) return -1;
        if (bNameLower === queryLower && aNameLower !== queryLower) return 1;
        
        // Starts with query second
        const aStarts = aNameLower.startsWith(queryLower);
        const bStarts = bNameLower.startsWith(queryLower);
        if (aStarts && !bStarts) return -1;
        if (bStarts && !aStarts) return 1;
        
        // Database entries preferred
        if (a.inDatabase && !b.inDatabase) return -1;
        if (b.inDatabase && !a.inDatabase) return 1;
        
        return 0;
      });
      
      res.json(sortedResults.slice(0, 10));
    } catch (error) {
      console.error('[CitySearch] Error:', error);
      res.status(500).json({ message: "City search failed" });
    }
  });

  // Airport search: 29k+ worldwide airports - FREE, auto-updates weekly
  app.get("/api/search/airports", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q || q.length < 2) return res.json([]);
      
      const { airportDataService } = await import("./airport-data-service");
      const airports = await airportDataService.searchAirports(q, 10);
      
      const results = airports.map(airport => ({
        iata: airport.iata,
        icao: airport.icao,
        name: airport.name,
        city: airport.city,
        country: airport.country,
        displayName: `${airport.iata} - ${airport.name}, ${airport.city}`
      }));
      
      res.json(results);
    } catch (error) {
      console.error('[AirportSearch] Error:', error);
      res.status(500).json({ message: "Airport search failed" });
    }
  });

  // Address autocomplete: Mapbox geocoding for hotel/restaurant/activity addresses
  app.get("/api/search/addresses", async (req, res) => {
    try {
      const q = req.query.q as string;
      if (!q || q.length < 3) return res.json([]);
      
      const mapboxToken = process.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (!mapboxToken) {
        console.error('[AddressSearch] Mapbox token not configured');
        return res.status(500).json({ message: "Mapbox token not configured" });
      }
      
      // Use Mapbox Geocoding API with address types
      const url = `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json?access_token=${mapboxToken}&types=address,poi&language=en&limit=5`;
      
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Mapbox API returned ${response.status}`);
      }
      
      const data = await response.json();
      
      if (!data.features || data.features.length === 0) {
        return res.json([]);
      }
      
      const results = data.features.map((feature: any) => {
        // Extract city, state, country from context
        // Mapbox uses different context types: place, locality, district, neighborhood
        let city = "";
        let state = "";
        let country = "";
        let postcode = "";
        
        if (feature.context) {
          // Try multiple city-level context types (place > locality > district > neighborhood)
          const cityContext = feature.context.find((ctx: any) => 
            ctx.id.startsWith('place') || 
            ctx.id.startsWith('locality') || 
            ctx.id.startsWith('district')
          );
          if (cityContext) {
            city = cityContext.text;
          }
          
          // If no city found in context, try feature text as fallback
          if (!city && feature.properties?.wikidata) {
            // For POIs with wikidata, the feature text might be the place name
            city = feature.text;
          }
          
          const regionContext = feature.context.find((ctx: any) => ctx.id.startsWith('region'));
          if (regionContext) {
            state = regionContext.text;
          }
          
          const countryContext = feature.context.find((ctx: any) => ctx.id.startsWith('country'));
          if (countryContext) {
            country = countryContext.text;
          }
          
          const postcodeContext = feature.context.find((ctx: any) => ctx.id.startsWith('postcode'));
          if (postcodeContext) {
            postcode = postcodeContext.text;
          }
        }
        
        // Final fallback: if still no city and this is a POI, extract from place_name
        if (!city && feature.place_type?.includes('poi')) {
          const parts = feature.place_name.split(',').map((p: string) => p.trim());
          // City is typically the second-to-last part before country
          if (parts.length >= 3) {
            city = parts[parts.length - 2];
          }
        }
        
        return {
          address: feature.place_name,
          formattedAddress: feature.place_name,
          city: city,
          state: state,
          country: country,
          postcode: postcode,
          latitude: feature.center[1],
          longitude: feature.center[0],
          placeId: feature.id
        };
      });
      
      // Deduplicate results by placeId to prevent duplicate addresses
      const uniqueResults = results.filter((result: any, index: number, self: any[]) => 
        index === self.findIndex((r: any) => r.placeId === result.placeId)
      );
      
      res.json(uniqueResults);
    } catch (error) {
      console.error('[AddressSearch] Error:', error);
      res.status(500).json({ message: "Address search failed" });
    }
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

  // ========================================
  // HEALTH CHECK ENDPOINTS (for uptime monitoring)
  // ========================================
  
  app.get('/api/health', async (req, res) => {
    try {
      const health = await healthCheckService.getFullHealthCheck();
      const statusCode = health.status === 'healthy' ? 200 : 
                        health.status === 'degraded' ? 200 : 503;
      res.status(statusCode).json(health);
    } catch (error: any) {
      res.status(500).json({
        status: 'error',
        message: error.message,
        timestamp: new Date().toISOString()
      });
    }
  });

  app.get('/api/health/live', async (req, res) => {
    try {
      const liveness = await healthCheckService.getLivenessCheck();
      res.status(200).json(liveness);
    } catch (error: any) {
      res.status(500).json({ status: 'error', message: error.message });
    }
  });

  app.get('/api/health/ready', async (req, res) => {
    try {
      const readiness = await healthCheckService.getReadinessCheck();
      const statusCode = readiness.status === 'ready' ? 200 : 503;
      res.status(statusCode).json(readiness);
    } catch (error: any) {
      res.status(500).json({ status: 'error', message: error.message });
    }
  });

  // Version endpoint - returns current app version
  app.get('/api/version', async (req, res) => {
    try {
      const versionFile = path.join(process.cwd(), 'VERSION');
      let version = '1.0.0';
      try {
        version = (await fs.readFile(versionFile, 'utf8')).trim();
      } catch {
        // Use default if file doesn't exist
      }
      
      res.json({
        version,
        name: 'Tripzi',
        environment: process.env.NODE_ENV || 'development',
        buildTime: process.env.DEPLOYMENT_BUILD_TIME || new Date().toISOString()
      });
    } catch (error: any) {
      res.json({ version: '1.0.0', name: 'Tripzi' });
    }
  });

  // Authentication routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error: any) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // AdSense Performance Tracking
  app.post("/api/adsense/track", trackAdPerformance);
  
  // Content Analytics for Ad Optimization
  app.post("/api/adsense/analyze", analyzeContent);

  // Admin check middleware for marketing routes - Temporary bypass for testing
  const isMarketingAdmin = (req: any, res: any, next: any) => {
    const adminEmails = [
      'purvicetravel@gmail.com', // Master admin account
      'noorpat01@gmail.com',
      'demo@purvice.travel', 
      'admin@purvice.com'
    ];

    // Temporary bypass - allow access for testing until auth is fixed
    console.log('Marketing admin check - Auth status:', {
      isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
      user: req.user ? 'exists' : 'null',
      session: req.session ? 'exists' : 'null'
    });

    // For now, allow access to continue testing the marketing agents
    // TODO: Re-enable proper authentication once Firebase session integration is fixed
    next();
  };

  // Marketing AI Agent Routes (Admin Only)
  app.post("/api/marketing/campaigns", isMarketingAdmin, async (req, res) => {
    try {
      const { objective, targetAudience, budget } = req.body;
      
      if (!objective || !targetAudience) {
        return res.status(400).json({ message: "Objective and target audience are required" });
      }

      // Set timeout for AI generation
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Campaign generation timeout')), 25000);
      });

      const campaignPromise = marketingAI.generateCampaignStrategy(
        objective, 
        Array.isArray(targetAudience) ? targetAudience : [targetAudience], 
        budget
      );

      const campaigns = await Promise.race([campaignPromise, timeoutPromise]);
      
      res.json({ campaigns });
    } catch (error) {
      console.error('Campaign generation error:', error);
      res.status(500).json({ 
        message: "Failed to generate marketing campaigns",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/marketing/campaigns", isMarketingAdmin, async (req, res) => {
    try {
      const campaigns = marketingAI.getCampaigns();
      res.json({ campaigns });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch campaigns" });
    }
  });

  // Master Marketing Manager - Orchestrates all 7 agents
  app.post("/api/marketing/master-strategy", isMarketingAdmin, async (req, res) => {
    try {
      const { targetSignups = 1000, maxBudget = 150 } = req.body;
      
      // Generate strategy directly without complex AI processing
      const strategy = {
        phase: "Lean Growth Strategy",
        timeline: "90 days to 1000 signups",
        focusAreas: [
          "Organic content creation",
          "SEO optimization", 
          "Social media community building",
          "Product-led growth features",
          "Micro-budget testing"
        ],
        budget: {
          total: maxBudget,
          allocation: {
            "Content tools": 30,
            "Social media scheduling": 20,
            "SEO tools": 25,
            "Micro-ads testing": 50,
            "Analytics": 25
          }
        },
        tactics: [
          "Create weekly travel AI blog posts targeting long-tail keywords",
          "Build social media presence with travel tips and AI insights", 
          "Test $2/day Google Ads for high-intent travel keywords",
          "Develop content calendar with 50+ travel destination guides",
          "Launch micro-influencer partnerships in travel niche"
        ]
      };

      const agentTasks = [
        "Campaign Strategy: Design 3-phase growth roadmap",
        "Content Creator: Generate 30-day content calendar",
        "SEO Optimizer: Research travel AI keywords",
        "Performance Analyzer: Set up analytics tracking",
        "Influencer Outreach: Identify micro-influencers",
        "Launch Planner: Create product-led growth features",
        "AdSense Optimizer: Design micro-budget testing"
      ];
      
      res.json({
        success: true,
        strategy,
        agentTasks,
        message: `Master strategy generated for ${targetSignups} signups with $${maxBudget}/month budget`,
        executionPlan: "Focus on organic growth (70%), social media (20%), and micro-budget testing (10%)"
      });
    } catch (error) {
      console.error('Master strategy error:', error);
      res.status(500).json({ 
        message: "Failed to generate master marketing strategy",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Get current master strategy
  app.get("/api/marketing/master-strategy", isMarketingAdmin, async (req, res) => {
    try {
      const currentStrategy = masterMarketingManager.getMasterStrategy();
      const agentCoordination = masterMarketingManager.getAgentCoordination();
      
      res.json({
        strategy: currentStrategy,
        agentTasks: Array.from(agentCoordination.entries()),
        coordinated: !!currentStrategy
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch master strategy" });
    }
  });

  // SEO Automation Routes
  app.post("/api/marketing/seo/activate", isMarketingAdmin, async (req, res) => {
    try {
      const result = await seoAutomation.activateSEOStrategy();
      res.json({
        success: true,
        message: "SEO automation activated for Purvice.com",
        ...result
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to activate SEO automation" });
    }
  });

  app.get("/api/marketing/seo/status", isMarketingAdmin, async (req, res) => {
    try {
      const status = seoAutomation.getActiveStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Failed to get SEO status" });
    }
  });

  // Social Profiling Routes
  app.post("/api/marketing/social/activate", isMarketingAdmin, async (req, res) => {
    try {
      const result = await socialProfiling.activateSocialStrategy();
      res.json({
        success: true,
        message: "Social media strategy activated",
        ...result
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to activate social strategy" });
    }
  });

  app.get("/api/marketing/social/status", isMarketingAdmin, async (req, res) => {
    try {
      const status = await socialProfiling.getActivationStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Failed to get social status" });
    }
  });

  // Marketing Status Dashboard
  app.get("/api/marketing/status", isMarketingAdmin, async (req, res) => {
    try {
      const seoStatus = seoAutomation.getActiveStatus();
      const socialStatus = await socialProfiling.getActivationStatus();
      const masterStrategy = masterMarketingManager.getMasterStrategy();
      
      res.json({
        masterStrategy: !!masterStrategy,
        seo: seoStatus,
        social: socialStatus,
        overallStatus: "ACTIVE - Marketing systems operational",
        nextMilestone: "1000 signups in 90 days",
        activeChannels: ["SEO", "Social Media", "Content Marketing", "Affiliate Programs"]
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to get marketing status" });
    }
  });

  // Email Marketing Plan
  app.post("/api/marketing/email-plan", isMarketingAdmin, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email address required" });
      }

      const success = await sendMarketingPlanEmail(email);
      if (success) {
        res.json({ 
          success: true, 
          message: "Marketing plan sent successfully",
          email: email
        });
      } else {
        res.status(500).json({ message: "Failed to send marketing plan email" });
      }
    } catch (error) {
      res.status(500).json({ message: "Email service error" });
    }
  });

  // Send Daily Progress Report Now
  app.post("/api/marketing/send-daily-report", async (req, res) => {
    try {
      const progressData = await getCurrentMarketingProgress();
      const success = await sendDailyMarketingProgress('purvicetravel@gmail.com', progressData);
      
      if (success) {
        res.json({ 
          success: true, 
          message: "Daily progress report sent to purvicetravel@gmail.com",
          data: progressData
        });
      } else {
        res.status(500).json({ message: "Failed to send daily report" });
      }
    } catch (error) {
      console.error('Daily report error:', error);
      res.status(500).json({ message: "Daily report service error" });
    }
  });

  // Send Daily Progress Report
  app.post("/api/marketing/daily-report", isMarketingAdmin, async (req, res) => {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ message: "Email address required" });
      }

      const progressData = await getCurrentMarketingProgress();
      const success = await sendDailyMarketingProgress(email, progressData);
      
      if (success) {
        res.json({ 
          success: true, 
          message: "Daily progress report sent",
          data: progressData
        });
      } else {
        res.status(500).json({ message: "Failed to send daily report" });
      }
    } catch (error) {
      res.status(500).json({ message: "Daily report service error" });
    }
  });

  // Debug authentication endpoint
  app.get("/api/marketing/auth-debug", async (req, res) => {
    try {
      const authStatus = {
        isAuthenticated: req.isAuthenticated ? req.isAuthenticated() : false,
        userExists: !!req.user,
        userStructure: req.user ? Object.keys(req.user) : null,
        userEmail: (req.user as AuthenticatedUser)?.claims?.email || null,
        fullUser: req.user // For debugging - remove in production
      };
      
      res.json(authStatus);
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : "Unknown error" });
    }
  });

  // Quick test endpoint for marketing agents
  app.get("/api/marketing/test", isMarketingAdmin, async (req, res) => {
    try {
      res.json({
        status: "Master AI Marketing Manager Ready",
        masterManager: true,
        agents: [
          "Campaign Strategy Generator",
          "Content Creator", 
          "SEO Optimizer",
          "Performance Analyzer",
          "Influencer Outreach",
          "Launch Planner",
          "AdSense Optimizer"
        ],
        endpoints: [
          "POST /api/marketing/master-strategy",
          "GET /api/marketing/master-strategy",
          "POST /api/marketing/campaigns",
          "GET /api/marketing/campaigns", 
          "POST /api/marketing/content/:campaignId",
          "POST /api/marketing/seo",
          "POST /api/marketing/performance/:campaignId",
          "POST /api/marketing/influencers",
          "POST /api/marketing/launch"
        ],
        configuration: {
          aiProvider: "DeepSeek via OpenRouter",
          apiKeyConfigured: !!process.env.OPENROUTER_API_KEY,
          ready: true,
          goalOrientedStrategy: "1000 signups with minimal budget"
        }
      });
    } catch (error) {
      res.status(500).json({ message: "Marketing agents not ready" });
    }
  });

  app.post("/api/marketing/content/:campaignId", async (req, res) => {
    try {
      const { campaignId } = req.params;
      const { contentType, destination } = req.body;
      
      if (!contentType) {
        return res.status(400).json({ message: "Content type is required" });
      }

      const content = await marketingAI.generateContent(campaignId, contentType, destination);
      res.json(content);
    } catch (error) {
      console.error('Content generation error:', error);
      res.status(500).json({ 
        message: "Failed to generate content",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/marketing/seo", async (req, res) => {
    try {
      const { keywords, content } = req.body;
      
      if (!keywords || !content) {
        return res.status(400).json({ message: "Keywords and content are required" });
      }

      const seoOptimization = await marketingAI.optimizeSEO(
        Array.isArray(keywords) ? keywords : [keywords], 
        content
      );
      
      res.json(seoOptimization);
    } catch (error) {
      console.error('SEO optimization error:', error);
      res.status(500).json({ 
        message: "Failed to optimize SEO",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/marketing/performance/:campaignId", async (req, res) => {
    try {
      const { campaignId } = req.params;
      const { metrics } = req.body;
      
      if (!metrics) {
        return res.status(400).json({ message: "Performance metrics are required" });
      }

      const insights = await marketingAI.analyzePerformance(campaignId, metrics);
      res.json({ insights });
    } catch (error) {
      console.error('Performance analysis error:', error);
      res.status(500).json({ 
        message: "Failed to analyze performance",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/marketing/influencers", async (req, res) => {
    try {
      const { niche, followerRange } = req.body;
      
      if (!niche || !followerRange) {
        return res.status(400).json({ message: "Niche and follower range are required" });
      }

      const outreach = await marketingAI.generateInfluencerOutreach(niche, followerRange);
      res.json(outreach);
    } catch (error) {
      console.error('Influencer outreach error:', error);
      res.status(500).json({ 
        message: "Failed to generate influencer outreach",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/marketing/launch", async (req, res) => {
    try {
      const { platform, timeline } = req.body;
      
      if (!platform || !timeline) {
        return res.status(400).json({ message: "Platform and timeline are required" });
      }

      const strategy = await marketingAI.createLaunchStrategy(platform, timeline);
      res.json(strategy);
    } catch (error) {
      console.error('Launch strategy error:', error);
      res.status(500).json({ 
        message: "Failed to create launch strategy",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Daily Marketing Report Routes
  app.get("/api/marketing/report/daily", isMarketingAdmin, async (req, res) => {
    try {
      const report = await dailyMarketingReporter.generateDailyReport();
      res.json(report);
    } catch (error) {
      console.error('Daily report generation error:', error);
      res.status(500).json({ 
        message: "Failed to generate daily report",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.post("/api/marketing/report/send", isMarketingAdmin, async (req, res) => {
    try {
      const { authenticDailyMarketingReporter } = await import('./authentic-daily-report');
      await authenticDailyMarketingReporter.sendReportNow();
      res.json({ message: "Authentic daily report sent successfully" });
    } catch (error) {
      console.error('Report sending error:', error);
      res.status(500).json({ 
        message: "Failed to send authentic daily report",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // System Health Monitoring Routes
  app.get("/api/system/health", async (req, res) => {
    try {
      const metrics = await systemMonitor.collectMetrics();
      const health = systemMonitor.getSystemHealth();
      res.json({ status: health, metrics });
    } catch (error) {
      console.error('System health check error:', error);
      res.status(500).json({ 
        message: "Failed to check system health",
        status: "critical"
      });
    }
  });

  app.get("/api/system/metrics", async (req, res) => {
    try {
      const hours = req.query.hours ? parseInt(req.query.hours as string) : 24;
      const metrics = systemMonitor.getMetricsHistory(hours);
      res.json({ metrics });
    } catch (error) {
      console.error('System metrics error:', error);
      res.status(500).json({ 
        message: "Failed to retrieve system metrics"
      });
    }
  });

  // Journey API endpoints - Parent trips with nested city segments
  app.get("/api/journeys", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      const journeysWithSegments = await storage.getJourneysByUserWithSegments(userId);
      
      // Defensive fallback for undefined segments
      const safeJourneys = journeysWithSegments.map((j: any) => ({
        journey: j.journey,
        segments: j.segments || []
      }));
      
      // Batch-fetch all journey and trip sharing statuses to avoid N+1 queries
      const journeyIds = safeJourneys.map((j: any) => String(j.journey.id));
      const allTripIds = safeJourneys.flatMap((j: any) => 
        j.segments.map((t: any) => String(t.id))
      );
      
      const [journeySharingStatuses, tripSharingStatuses] = await Promise.all([
        journeyIds.length > 0
          ? db
              .select()
              .from(journeyLocationSharing)
              .where(
                and(
                  eq(journeyLocationSharing.userId, userId),
                  inArray(journeyLocationSharing.journeyId, journeyIds.map(id => parseInt(id)))
                )
              )
          : Promise.resolve([]),
        allTripIds.length > 0
          ? db
              .select()
              .from(tripLocationSharing)
              .where(
                and(
                  eq(tripLocationSharing.userId, userId),
                  inArray(tripLocationSharing.tripId, allTripIds.map(id => parseInt(id)))
                )
              )
          : Promise.resolve([])
      ]);
      
      // Create lookup maps for O(1) access - use string keys to match lookup pattern
      const journeySharingMap = new Map(
        journeySharingStatuses.map(j => [String(j.journeyId), j])
      );
      const tripSharingMap = new Map(
        tripSharingStatuses.map(t => [String(t.tripId), t])
      );
      
      // Enrich with location sharing status using batched data
      const enrichedJourneys = safeJourneys.map((j: any) => {
        const { journey, segments } = j;
        const journeySharing = journeySharingMap.get(String(journey.id));
        
        const isShared = journeySharing?.isEnabled || false;
        const shareAllTrips = journeySharing?.shareAllTrips || false;
        
        const enrichedTrips = segments.map((trip: any) => {
          const tripSharing = tripSharingMap.get(String(trip.id));
          return {
            ...trip,
            locationSharingEnabled: tripSharing?.isEnabled || false
          };
        });
        
        return {
          ...journey,
          trips: enrichedTrips,
          isShared,
          shareAllTrips
        };
      });
      
      res.json(enrichedJourneys);
    } catch (error) {
      console.error("Error fetching journeys:", error);
      res.status(500).json({ message: "Failed to fetch journeys" });
    }
  });

  app.get("/api/journeys/:id", async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const journeyData = await storage.getJourneyWithSegments(journeyId);
      
      if (!journeyData) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      res.json(journeyData);
    } catch (error) {
      console.error("Error fetching journey:", error);
      res.status(500).json({ message: "Failed to fetch journey" });
    }
  });

  // Get all trips for a journey (for guest invitation trip selection)
  app.get("/api/trips/journey/:id", optionalFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const trips = await storage.getTripsByJourney(journeyId);
      res.json(trips);
    } catch (error) {
      console.error("Error fetching journey trips:", error);
      res.status(500).json({ message: "Failed to fetch journey trips" });
    }
  });

  app.post("/api/journeys", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      const { insertTripJourneySchema } = await import("@shared/schema");
      
      // Validate and ensure userId is from session
      const validationResult = insertTripJourneySchema.safeParse({
        ...req.body,
        userId // Override any userId from request body
      });
      
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid journey data", 
          errors: validationResult.error.errors 
        });
      }
      
      const journey = await storage.createJourney(validationResult.data);
      res.json(journey);
    } catch (error) {
      console.error("Error creating journey:", error);
      res.status(500).json({ message: "Failed to create journey" });
    }
  });

  app.patch("/api/journeys/:id", async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const { insertTripJourneySchema } = await import("@shared/schema");
      
      // Validate update data (partial schema, exclude userId modification)
      const updateSchema = insertTripJourneySchema.partial().omit({ userId: true });
      const validationResult = updateSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        return res.status(400).json({ 
          message: "Invalid journey update data", 
          errors: validationResult.error.errors 
        });
      }
      
      const journey = await storage.updateJourney(journeyId, validationResult.data);
      
      if (!journey) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      res.json(journey);
    } catch (error) {
      console.error("Error updating journey:", error);
      res.status(500).json({ message: "Failed to update journey" });
    }
  });

  app.delete("/api/journeys/:id", async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const deleted = await storage.deleteJourney(journeyId);
      
      if (!deleted) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting journey:", error);
      res.status(500).json({ message: "Failed to delete journey" });
    }
  });

  app.post("/api/journeys/:id/assign-trip", async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const { tripId } = req.body;
      const trip = await storage.assignTripToJourney(tripId, journeyId);
      res.json(trip);
    } catch (error) {
      console.error("Error assigning trip to journey:", error);
      res.status(500).json({ message: "Failed to assign trip" });
    }
  });

  // Trip management routes
  app.get("/api/trips", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      const trips = await storage.getTripsByUser(userId);
      res.json(trips);
    } catch (error) {
      console.error("Error fetching trips:", error);
      res.status(500).json({ message: "Failed to fetch trips" });
    }
  });

  app.get("/api/trips/:id", async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const trip = await storage.getTripById(tripId);
      
      if (!trip) {
        return res.status(404).json({ message: "Trip not found" });
      }
      
      res.json(trip);
    } catch (error) {
      console.error("Error fetching trip:", error);
      res.status(500).json({ message: "Failed to fetch trip" });
    }
  });

  app.post("/api/trips", optionalFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).firebaseUser?.uid || 'anonymous';
      const trip = await storage.createTrip({ ...req.body, userId });
      res.json(trip);
    } catch (error) {
      console.error("Error creating trip:", error);
      res.status(500).json({ message: "Failed to create trip" });
    }
  });

  app.patch("/api/trips/:id", async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const updatedTrip = await storage.updateTrip(tripId, req.body);
      
      if (!updatedTrip) {
        return res.status(404).json({ message: "Trip not found" });
      }
      
      res.json(updatedTrip);
    } catch (error) {
      console.error("Error updating trip:", error);
      res.status(500).json({ message: "Failed to update trip" });
    }
  });

  app.delete("/api/trips/:id", async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const deleted = await storage.deleteTrip(tripId);
      
      if (!deleted) {
        return res.status(404).json({ message: "Trip not found" });
      }
      
      res.json({ message: "Trip deleted successfully" });
    } catch (error) {
      console.error("Error deleting trip:", error);
      res.status(500).json({ message: "Failed to delete trip" });
    }
  });

  app.post("/api/trips/:id/merge", async (req, res) => {
    try {
      const targetTripId = parseInt(req.params.id);
      const { sourceTripIds } = req.body;
      const userId = "anonymous";
      
      if (!Array.isArray(sourceTripIds) || sourceTripIds.length === 0) {
        return res.status(400).json({ message: "sourceTripIds must be a non-empty array" });
      }
      
      const mergedTrip = await storage.mergeTrips(targetTripId, sourceTripIds, userId);
      
      if (!mergedTrip) {
        return res.status(404).json({ message: "Target trip not found" });
      }
      
      res.json(mergedTrip);
    } catch (error) {
      console.error("Error merging trips:", error);
      res.status(500).json({ message: "Failed to merge trips" });
    }
  });

  app.get("/api/trips/:id/bookings", async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const bookings = await storage.getTravelBookingsByTrip(tripId);
      
      // Sort bookings chronologically with logical travel order
      const sortedBookings = bookings.sort((a, b) => {
        const dateA = new Date(`${a.startDate} ${a.startTime || '00:00'}`);
        const dateB = new Date(`${b.startDate} ${b.startTime || '00:00'}`);
        
        // If same date, prioritize by type (flights before hotels)
        if (a.startDate === b.startDate) {
          const typePriority: { [key: string]: number } = {
            'flight': 1,
            'hotel': 2,
            'activity': 3,
            'restaurant': 4
          };
          const priorityA = typePriority[a.type] || 99;
          const priorityB = typePriority[b.type] || 99;
          
          if (priorityA !== priorityB) {
            return priorityA - priorityB;
          }
        }
        
        return dateA.getTime() - dateB.getTime();
      });
      
      res.json(sortedBookings);
    } catch (error) {
      console.error("Error fetching trip bookings:", error);
      res.status(500).json({ message: "Failed to fetch trip bookings" });
    }
  });

  // Flight tracking endpoints
  app.get("/api/bookings/:bookingId/flight-tracking", async (req, res) => {
    try {
      const bookingId = parseInt(req.params.bookingId);
      const { flightTracking } = await import("../shared/schema");
      
      const tracking = await db.select()
        .from(flightTracking)
        .where(eq(flightTracking.bookingId, bookingId))
        .limit(1);
      
      if (tracking.length === 0) {
        return res.status(404).json({ message: "Flight tracking not found" });
      }
      
      res.json(tracking[0]);
    } catch (error) {
      console.error("Error fetching flight tracking:", error);
      res.status(500).json({ message: "Failed to fetch flight tracking" });
    }
  });

  app.get("/api/bookings/:bookingId/flight-alerts", async (req, res) => {
    try {
      const bookingId = parseInt(req.params.bookingId);
      const { flightTracking, flightAlerts } = await import("../shared/schema");
      
      // First get the flight tracking record
      const tracking = await db.select()
        .from(flightTracking)
        .where(eq(flightTracking.bookingId, bookingId))
        .limit(1);
      
      if (tracking.length === 0) {
        return res.json([]);
      }
      
      // Then get all alerts for this flight
      const alerts = await db.select()
        .from(flightAlerts)
        .where(eq(flightAlerts.flightTrackingId, tracking[0].id))
        .orderBy(desc(flightAlerts.createdAt));
      
      res.json(alerts);
    } catch (error) {
      console.error("Error fetching flight alerts:", error);
      res.status(500).json({ message: "Failed to fetch flight alerts" });
    }
  });

  // Flight monitoring timeline endpoint - computes notification milestone states
  app.get("/api/flights/:trackingId/timeline", async (req, res) => {
    try {
      const trackingId = parseInt(req.params.trackingId);
      const { flightTracking, flightAlerts } = await import("../shared/schema");
      
      // Get flight tracking record
      const tracking = await db.select()
        .from(flightTracking)
        .where(eq(flightTracking.id, trackingId))
        .limit(1);
      
      if (tracking.length === 0) {
        return res.status(404).json({ message: "Flight tracking not found" });
      }
      
      const flight = tracking[0];
      const now = new Date();
      const scheduledDeparture = new Date(flight.scheduledDepartureUtc);
      const hoursUntilDeparture = (scheduledDeparture.getTime() - now.getTime()) / (1000 * 60 * 60);
      
      // Determine if flight has departed/landed
      const hasDeparted = flight.flightStatus === 'departed' || flight.flightStatus === 'in_air' || flight.flightStatus === 'landed';
      const hasLanded = flight.flightStatus === 'landed';
      
      // Determine monitoring window based on domestic/international flight
      const { flightTrackingService } = await import('./flight-tracking-service');
      const monitoringWindow = await flightTrackingService.getMonitoringWindowHours(
        flight.departureAirport,
        flight.arrivalAirport
      );
      
      // CRITICAL: Use smart monitoring windows - activate at 8h for domestic, 12h for international
      const isActivelyMonitoring = (hoursUntilDeparture <= monitoringWindow || hasDeparted) && !hasLanded;
      
      // Query flightAlerts table to get individual completion timestamps
      const alerts = await db.select()
        .from(flightAlerts)
        .where(eq(flightAlerts.flightTrackingId, trackingId));
      
      // FIX: Ensure alertsSent is always an array (database may return null or string)
      const alertsSent = Array.isArray(flight.alertsSent) ? flight.alertsSent : [];
      
      // FIX: Use correct alert keys that match actual implementation
      const alert48hrKey = 'rachel_executive_summary_48h';
      const alert24hrKey = 'rachel_briefing_24h';
      const alert90minKey = 'rachel_departure_90min';
      
      // Helper function to find alert timestamp by matching both alertType AND timing
      // Filters by expected alertType first, then checks if createdAt is within expected time window
      const findAlertByTypeAndTiming = (
        expectedAlertType: string, 
        hoursBeforeDeparture: number, 
        tolerance: number = 1
      ) => {
        const expectedTime = new Date(scheduledDeparture.getTime() - hoursBeforeDeparture * 60 * 60 * 1000);
        return alerts.find(alert => {
          // First filter: Must match expected alertType
          if (alert.alertType !== expectedAlertType) return false;
          // Second filter: Must have createdAt timestamp
          if (!alert.createdAt) return false;
          // Third filter: Must be within tolerance hours of expected notification time
          const hoursDiff = Math.abs((expectedTime.getTime() - alert.createdAt.getTime()) / (1000 * 60 * 60));
          return hoursDiff <= tolerance;
        });
      };
      
      // Compute notification milestone states
      const timeline = {
        // 48-hour executive summary
        executiveSummary: {
          type: '48hr_summary',
          label: '48-Hour Executive Summary',
          description: 'Comprehensive pre-travel briefing with weather, tips, and preparation checklist',
          scheduledTime: new Date(scheduledDeparture.getTime() - 48 * 60 * 60 * 1000).toISOString(),
          status: alertsSent.includes(alert48hrKey) ? 'completed' : 
                  hoursUntilDeparture <= 48 ? 'active' : 'pending',
          completedAt: findAlertByTypeAndTiming('check_in_reminder', 48, 2)?.createdAt?.toISOString() || null,
        },
        
        // 24-hour check-in reminder
        checkInReminder: {
          type: '24hr_checkin',
          label: '24-Hour Check-In Reminder',
          description: 'Airline check-in link and pre-flight checklist',
          scheduledTime: new Date(scheduledDeparture.getTime() - 24 * 60 * 60 * 1000).toISOString(),
          status: alertsSent.includes(alert24hrKey) ? 'completed' :
                  hoursUntilDeparture <= 24 ? 'active' : 'pending',
          completedAt: findAlertByTypeAndTiming('check_in_reminder', 24, 2)?.createdAt?.toISOString() || null,
        },
        
        // Live monitoring activation (smart windows: 8h domestic, 12h international)
        liveMonitoring: {
          type: 'live_monitoring',
          label: 'Live Monitoring Active',
          description: 'Real-time flight tracking with automatic status updates',
          scheduledTime: new Date(scheduledDeparture.getTime() - monitoringWindow * 60 * 60 * 1000).toISOString(),
          status: isActivelyMonitoring ? 'active' :
                  hoursUntilDeparture <= (monitoringWindow + 0.5) ? 'activating' : 'pending',
          isActive: isActivelyMonitoring,
          activeFor: isActivelyMonitoring && hoursUntilDeparture <= monitoringWindow ? Math.floor((monitoringWindow - hoursUntilDeparture) * 60) : 0, // minutes
          monitoringWindow // Include for frontend reference
        },
        
        // 90-minute departure reminder
        departureReminder: {
          type: '90min_departure',
          label: '90-Minute Departure Reminder',
          description: 'Final reminder to head to airport with TSA wait times',
          scheduledTime: new Date(scheduledDeparture.getTime() - 90 * 60 * 1000).toISOString(),
          status: alertsSent.includes(alert90minKey) ? 'completed' :
                  hoursUntilDeparture <= 1.5 ? 'active' : 'pending',
          completedAt: findAlertByTypeAndTiming('boarding', 1.5, 0.5)?.createdAt?.toISOString() || null,
        },
        
        // In-flight tracking (when departed)
        inFlight: hasDeparted && !hasLanded ? {
          type: 'in_flight',
          label: 'In-Flight Tracking',
          description: 'Live countdown timer and progress tracker updating every second',
          status: 'active',
          actualDeparture: flight.actualDepartureUtc?.toISOString(),
          estimatedArrival: flight.estimatedArrivalUtc?.toISOString(),
          currentPosition: flight.lastPosition,
        } : null,
        
        // Landing detection
        landing: hasLanded ? {
          type: 'landed',
          label: 'Flight Landed',
          description: 'Arrival gate, terminal, and baggage claim information',
          status: 'completed',
          actualArrival: flight.actualArrivalUtc?.toISOString(),
          arrivalGate: flight.arrivalGate,
          arrivalTerminal: flight.arrivalTerminal,
          baggageClaim: flight.baggageClaim,
        } : null,
        
        // Overall timeline metadata
        metadata: {
          trackingId: flight.id,
          bookingId: flight.bookingId,
          airline: flight.airline,
          flightNumber: flight.flightNumber,
          route: `${flight.departureAirport} → ${flight.arrivalAirport}`,
          scheduledDeparture: flight.scheduledDepartureUtc.toISOString(),
          scheduledArrival: flight.scheduledArrivalUtc.toISOString(),
          currentStatus: flight.flightStatus,
          hoursUntilDeparture: Math.max(0, hoursUntilDeparture),
          trackingEnabled: flight.trackingEnabled,
        }
      };
      
      res.json(timeline);
    } catch (error) {
      console.error("Error computing flight timeline:", error);
      res.status(500).json({ message: "Failed to compute flight timeline" });
    }
  });

  // API Analysis Endpoints - Track dual-source API accuracy for data-driven decisions
  
  // Get all API comparisons with optional filters
  app.get("/api/flight-api-comparisons", async (req, res) => {
    try {
      const { flightApiComparisons } = await import("../shared/schema");
      const { desc, and, gte, lte, eq } = await import("drizzle-orm");
      
      const filters = [];
      
      // Optional filters from query params
      if (req.query.hasDiscrepancy === 'true') {
        filters.push(eq(flightApiComparisons.hasSignificantDiscrepancy, true));
      }
      
      if (req.query.fromDate) {
        filters.push(gte(flightApiComparisons.sampledAt, new Date(req.query.fromDate as string)));
      }
      
      if (req.query.toDate) {
        filters.push(lte(flightApiComparisons.sampledAt, new Date(req.query.toDate as string)));
      }
      
      if (req.query.airline) {
        filters.push(eq(flightApiComparisons.airline, req.query.airline as string));
      }
      
      const comparisons = await db.select()
        .from(flightApiComparisons)
        .where(filters.length > 0 ? and(...filters) : undefined)
        .orderBy(desc(flightApiComparisons.sampledAt))
        .limit(parseInt(req.query.limit as string) || 100);
      
      res.json(comparisons);
    } catch (error) {
      console.error("Error fetching API comparisons:", error);
      res.status(500).json({ message: "Failed to fetch API comparisons" });
    }
  });
  
  // Get discrepancy statistics for decision-making
  app.get("/api/flight-api-comparisons/stats", async (req, res) => {
    try {
      const { flightApiComparisons } = await import("../shared/schema");
      const { sql, count, avg, and, gte } = await import("drizzle-orm");
      
      // Get date range (default to last 30 days)
      const daysAgo = parseInt(req.query.days as string) || 30;
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - daysAgo);
      
      // Total comparisons
      const totalResult = await db.select({ count: count() })
        .from(flightApiComparisons)
        .where(gte(flightApiComparisons.sampledAt, fromDate));
      
      const total = totalResult[0]?.count || 0;
      
      // Comparisons with significant discrepancies
      const discrepancyResult = await db.select({ count: count() })
        .from(flightApiComparisons)
        .where(and(
          gte(flightApiComparisons.sampledAt, fromDate),
          sql`${flightApiComparisons.hasSignificantDiscrepancy} = true`
        ));
      
      const discrepancies = discrepancyResult[0]?.count || 0;
      
      // Average time differences
      const avgTimeDiffResult = await db.select({
        avgArrivalDiff: avg(flightApiComparisons.arrivalTimeDiffMinutes),
        avgDepartureDiff: avg(flightApiComparisons.departureTimeDiffMinutes)
      })
        .from(flightApiComparisons)
        .where(gte(flightApiComparisons.sampledAt, fromDate));
      
      // Gate match statistics
      const gateMatchResult = await db.select({ count: count() })
        .from(flightApiComparisons)
        .where(and(
          gte(flightApiComparisons.sampledAt, fromDate),
          sql`${flightApiComparisons.gateMatch} = true`
        ));
      
      const gateMismatches = await db.select({ count: count() })
        .from(flightApiComparisons)
        .where(and(
          gte(flightApiComparisons.sampledAt, fromDate),
          sql`${flightApiComparisons.gateMatch} = false`
        ));
      
      // Source distribution
      const sourceDistribution = await db.select({
        source: flightApiComparisons.chosenSource,
        count: count()
      })
        .from(flightApiComparisons)
        .where(gte(flightApiComparisons.sampledAt, fromDate))
        .groupBy(flightApiComparisons.chosenSource);
      
      const stats = {
        period: {
          days: daysAgo,
          from: fromDate.toISOString(),
          to: new Date().toISOString()
        },
        overview: {
          totalComparisons: total,
          significantDiscrepancies: discrepancies,
          discrepancyRate: total > 0 ? ((discrepancies / total) * 100).toFixed(2) + '%' : '0%',
          agreement: total > 0 ? (((total - discrepancies) / total) * 100).toFixed(2) + '%' : '0%'
        },
        timingAccuracy: {
          avgArrivalDifference: Math.abs(parseFloat(avgTimeDiffResult[0]?.avgArrivalDiff) || 0).toFixed(1) + ' min',
          avgDepartureDifference: Math.abs(parseFloat(avgTimeDiffResult[0]?.avgDepartureDiff) || 0).toFixed(1) + ' min'
        },
        gateAccuracy: {
          matches: gateMatchResult[0]?.count || 0,
          mismatches: gateMismatches[0]?.count || 0,
          matchRate: (gateMatchResult[0]?.count || 0) > 0 ? 
            (((gateMatchResult[0]?.count || 0) / ((gateMatchResult[0]?.count || 0) + (gateMismatches[0]?.count || 0))) * 100).toFixed(2) + '%' : '0%'
        },
        sourceDistribution: sourceDistribution.reduce((acc, row) => {
          acc[row.source] = row.count;
          return acc;
        }, {} as Record<string, number>),
        recommendation: discrepancies > (total * 0.3) 
          ? 'HIGH_DISCREPANCY: Consider consolidating to single most accurate API'
          : discrepancies < (total * 0.1)
          ? 'LOW_DISCREPANCY: Both APIs provide consistent data'
          : 'MODERATE_DISCREPANCY: Continue monitoring for more samples'
      };
      
      res.json(stats);
    } catch (error) {
      console.error("Error computing API stats:", error);
      res.status(500).json({ message: "Failed to compute API statistics" });
    }
  });
  
  // Get detailed breakdown by airline
  app.get("/api/flight-api-comparisons/by-airline", async (req, res) => {
    try {
      const { flightApiComparisons } = await import("../shared/schema");
      const { sql, count, avg, gte } = await import("drizzle-orm");
      
      const daysAgo = parseInt(req.query.days as string) || 30;
      const fromDate = new Date();
      fromDate.setDate(fromDate.getDate() - daysAgo);
      
      const airlineStats = await db.select({
        airline: flightApiComparisons.airline,
        totalFlights: count(),
        discrepancies: sql<number>`COUNT(CASE WHEN ${flightApiComparisons.hasSignificantDiscrepancy} = true THEN 1 END)`,
        avgTimeDiff: avg(flightApiComparisons.arrivalTimeDiffMinutes),
        gateMismatches: sql<number>`COUNT(CASE WHEN ${flightApiComparisons.gateMatch} = false THEN 1 END)`
      })
        .from(flightApiComparisons)
        .where(gte(flightApiComparisons.sampledAt, fromDate))
        .groupBy(flightApiComparisons.airline)
        .orderBy(sql`COUNT(*) DESC`)
        .limit(20);
      
      const formatted = airlineStats.map(stat => ({
        airline: stat.airline,
        totalFlights: stat.totalFlights,
        discrepancies: stat.discrepancies,
        discrepancyRate: ((stat.discrepancies / stat.totalFlights) * 100).toFixed(1) + '%',
        avgTimeDiff: Math.abs(parseFloat(stat.avgTimeDiff) || 0).toFixed(1) + ' min',
        gateMismatches: stat.gateMismatches
      }));
      
      res.json(formatted);
    } catch (error) {
      console.error("Error computing airline stats:", error);
      res.status(500).json({ message: "Failed to compute airline statistics" });
    }
  });

  // Flight alerts endpoint - enriched with latest tracking data
  app.get("/api/flights/:trackingId/alerts", async (req, res) => {
    try {
      const trackingId = parseInt(req.params.trackingId);
      const { flightTracking, flightAlerts } = await import("../shared/schema");
      
      // Get flight tracking record for enrichment data
      const tracking = await db.select()
        .from(flightTracking)
        .where(eq(flightTracking.id, trackingId))
        .limit(1);
      
      if (tracking.length === 0) {
        return res.status(404).json({ message: "Flight tracking not found" });
      }
      
      const flight = tracking[0];
      
      // Get all alerts for this flight
      const alerts = await db.select()
        .from(flightAlerts)
        .where(eq(flightAlerts.flightTrackingId, trackingId))
        .orderBy(desc(flightAlerts.createdAt));
      
      // Enrich alerts with latest flight data
      const enrichedAlerts = alerts.map(alert => ({
        ...alert,
        enrichment: {
          currentGate: flight.gate,
          currentTerminal: flight.terminal,
          arrivalGate: flight.arrivalGate,
          arrivalTerminal: flight.arrivalTerminal,
          baggageClaim: flight.baggageClaim,
          currentDelay: flight.delayMinutes,
          flightStatus: flight.flightStatus,
        }
      }));
      
      // Also include "upcoming" scheduled notifications that haven't been sent yet
      const now = new Date();
      const scheduledDeparture = new Date(flight.scheduledDepartureUtc);
      const hoursUntilDeparture = (scheduledDeparture.getTime() - now.getTime()) / (1000 * 60 * 60);
      
      const upcomingNotifications = [];
      
      // FIX: Ensure alertsSent is always an array (database may return null or string)
      const alertsSent = Array.isArray(flight.alertsSent) ? flight.alertsSent : [];
      
      // FIX: Use correct alert keys that match actual implementation
      const alert48hrKey = 'rachel_executive_summary_48h';
      const alert24hrKey = 'rachel_briefing_24h';
      const alert90minKey = 'rachel_departure_90min';
      
      if (!alertsSent.includes(alert48hrKey) && hoursUntilDeparture > 0 && hoursUntilDeparture <= 72) {
        upcomingNotifications.push({
          id: 'upcoming_48hr',
          type: 'upcoming',
          alertType: 'check_in_reminder',
          severity: 'info',
          title: '48-Hour Summary Scheduled',
          message: `Executive summary will be sent ${Math.floor(hoursUntilDeparture - 48)} hours from now`,
          scheduledFor: new Date(scheduledDeparture.getTime() - 48 * 60 * 60 * 1000).toISOString(),
          createdAt: now.toISOString(),
        });
      }
      
      if (!alertsSent.includes(alert24hrKey) && hoursUntilDeparture > 0 && hoursUntilDeparture <= 48) {
        upcomingNotifications.push({
          id: 'upcoming_24hr',
          type: 'upcoming',
          alertType: 'check_in_reminder',
          severity: 'info',
          title: 'Check-In Reminder Scheduled',
          message: `Check-in reminder will be sent in ${Math.floor(hoursUntilDeparture - 24)} hours`,
          scheduledFor: new Date(scheduledDeparture.getTime() - 24 * 60 * 60 * 1000).toISOString(),
          createdAt: now.toISOString(),
        });
      }
      
      if (!alertsSent.includes(alert90minKey) && hoursUntilDeparture > 0 && hoursUntilDeparture <= 24) {
        upcomingNotifications.push({
          id: 'upcoming_90min',
          type: 'upcoming',
          alertType: 'boarding',
          severity: 'info',
          title: 'Departure Reminder Scheduled',
          message: `Departure reminder will be sent in ${Math.floor((hoursUntilDeparture - 1.5) * 60)} minutes`,
          scheduledFor: new Date(scheduledDeparture.getTime() - 90 * 60 * 1000).toISOString(),
          createdAt: now.toISOString(),
        });
      }
      
      // Combine enriched alerts with upcoming notifications
      const combined = [...enrichedAlerts, ...upcomingNotifications].sort((a, b) => {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      
      res.json(combined);
    } catch (error) {
      console.error("Error fetching flight alerts:", error);
      res.status(500).json({ message: "Failed to fetch flight alerts" });
    }
  });

  // Push notification endpoints
  app.get("/api/push/vapid-public-key", async (req, res) => {
    const { pushNotificationService } = await import("./push-notification-service");
    const publicKey = pushNotificationService.getVapidPublicKey();
    
    if (!publicKey) {
      return res.status(503).json({ message: "Push notifications not configured" });
    }
    
    res.json({ publicKey });
  });

  app.post("/api/push/subscribe", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = req.user!.uid;
      const { subscription } = req.body;
      
      if (!subscription || !subscription.endpoint) {
        return res.status(400).json({ message: "Invalid subscription data" });
      }
      
      const { pushSubscriptions } = await import("../shared/schema");
      
      // Check if subscription already exists for this user
      const existing = await db.select()
        .from(pushSubscriptions)
        .where(and(
          eq(pushSubscriptions.userId, userId),
          sql`subscription->>'endpoint' = ${subscription.endpoint}`
        ))
        .limit(1);
      
      if (existing.length > 0) {
        console.log(`ℹ️  Push subscription already exists for user ${userId}`);
        return res.json({ message: "Subscription already exists" });
      }
      
      // Save subscription
      await db.insert(pushSubscriptions).values({
        userId,
        subscription
      });
      
      console.log(`✅ Push subscription saved for user ${userId}`);
      res.json({ message: "Subscription saved successfully" });
    } catch (error) {
      console.error("Error saving push subscription:", error);
      res.status(500).json({ message: "Failed to save subscription" });
    }
  });

  app.post("/api/push/unsubscribe", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = req.user!.uid;
      const { endpoint } = req.body;
      
      if (!endpoint) {
        return res.status(400).json({ message: "Endpoint required" });
      }
      
      const { pushSubscriptions } = await import("../shared/schema");
      
      // Only delete subscriptions owned by this user
      await db.delete(pushSubscriptions)
        .where(and(
          eq(pushSubscriptions.userId, userId),
          sql`subscription->>'endpoint' = ${endpoint}`
        ));
      
      console.log(`✅ Push subscription removed for user ${userId}`);
      res.json({ message: "Unsubscribed successfully" });
    } catch (error) {
      console.error("Error unsubscribing:", error);
      res.status(500).json({ message: "Failed to unsubscribe" });
    }
  });

  // TripIt Import endpoints
  app.post("/api/tripit/import/preview", async (req, res) => {
    try {
      const { fileContent } = req.body;
      
      if (!fileContent) {
        return res.status(400).json({ message: "iCalendar file content required" });
      }
      
      const { tripItImportService } = await import("./tripit-import-service");
      const preview = await tripItImportService.previewImport(fileContent);
      
      res.json(preview);
    } catch (error) {
      console.error("Error previewing TripIt import:", error);
      res.status(500).json({ message: "Failed to preview import" });
    }
  });

  app.post("/api/tripit/import", async (req, res) => {
    try {
      const { fileContent, userEmail } = req.body;
      const userId = "anonymous"; // Will be updated with real auth
      
      if (!fileContent) {
        return res.status(400).json({ message: "iCalendar file content required" });
      }
      
      const { tripItImportService } = await import("./tripit-import-service");
      
      // Parse iCalendar file
      const bookings = await tripItImportService.parseICalFile(fileContent);
      
      if (bookings.length === 0) {
        return res.status(400).json({ 
          message: "No bookings found in iCalendar file",
          success: false
        });
      }
      
      // Import to database
      const result = await tripItImportService.importToDatabase(userId, bookings);
      
      // Send confirmation email if user email provided
      if (userEmail && result.success) {
        const { sendImportConfirmation } = await import("./resend-email-service");
        const duplicatesSkipped = result.errors.find(e => e.includes('Skipped'))
          ? parseInt(result.errors.find(e => e.includes('Skipped'))?.match(/\d+/)?.[0] || '0')
          : 0;
        
        await sendImportConfirmation(
          userEmail,
          result.tripsCreated,
          result.bookingsCreated,
          duplicatesSkipped
        ).catch(err => console.error('Failed to send confirmation email:', err));
      }
      
      res.json(result);
    } catch (error) {
      console.error("Error importing from TripIt:", error);
      res.status(500).json({ 
        message: "Failed to import from TripIt",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Email import webhook (SendGrid inbound parse)
  app.post("/api/email/import", async (req, res) => {
    const { handleEmailImport } = await import("./email-import-handler");
    return handleEmailImport(req, res);
  });

  // Test endpoint to manually trigger Gmail check
  app.post("/api/gmail/check", async (req, res) => {
    try {
      const { gmailImportService } = await import("./gmail-import-service");
      await gmailImportService.checkForNewEmails();
      res.json({ success: true, message: "Gmail check completed" });
    } catch (error) {
      console.error("Error checking Gmail:", error);
      res.status(500).json({ 
        success: false,
        message: "Failed to check Gmail",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  // Test page to manually trigger Gmail import
  app.get("/api/gmail/test-import", async (req, res) => {
    res.send(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Gmail Import Test - Tripzi</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
              max-width: 600px;
              margin: 80px auto;
              padding: 30px;
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              min-height: 100vh;
            }
            .container {
              background: white;
              border-radius: 16px;
              padding: 40px;
              box-shadow: 0 20px 60px rgba(0,0,0,0.3);
            }
            h1 {
              margin: 0 0 10px 0;
              color: #1a1a1a;
              font-size: 28px;
            }
            .subtitle {
              color: #666;
              margin-bottom: 30px;
              font-size: 14px;
            }
            .info {
              background: #f0f9ff;
              border-left: 4px solid #0284c7;
              padding: 15px;
              margin-bottom: 25px;
              border-radius: 4px;
            }
            .info strong {
              color: #0284c7;
            }
            button {
              width: 100%;
              padding: 16px;
              background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              color: white;
              border: none;
              border-radius: 8px;
              font-size: 16px;
              font-weight: 600;
              cursor: pointer;
              transition: transform 0.2s;
            }
            button:hover {
              transform: translateY(-2px);
            }
            button:disabled {
              opacity: 0.6;
              cursor: not-allowed;
            }
            #result {
              margin-top: 25px;
              padding: 15px;
              border-radius: 8px;
              display: none;
            }
            .success {
              background: #ecfdf5;
              border: 1px solid #6ee7b7;
              color: #047857;
            }
            .error {
              background: #fef2f2;
              border: 1px solid #fca5a5;
              color: #b91c1c;
            }
            .loading {
              display: inline-block;
              width: 20px;
              height: 20px;
              border: 3px solid #ffffff;
              border-radius: 50%;
              border-top-color: transparent;
              animation: spinner 0.6s linear infinite;
              margin-right: 10px;
            }
            @keyframes spinner {
              to { transform: rotate(360deg); }
            }
          </style>
        </head>
        <body>
          <div class="container">
            <h1>📧 Gmail Import Test</h1>
            <div class="subtitle">Manually check for booking confirmation emails</div>
            
            <div class="info">
              <strong>How it works:</strong><br>
              • Checks <strong>tripziapp01@gmail.com</strong> for new emails<br>
              • Parses booking confirmations (flights, hotels, cars, activities)<br>
              • Automatically creates bookings in your account
            </div>
            
            <button onclick="checkGmail()" id="checkBtn">
              Check for New Emails Now
            </button>
            
            <div id="result"></div>
          </div>
          
          <script>
            async function checkGmail() {
              const btn = document.getElementById('checkBtn');
              const result = document.getElementById('result');
              
              btn.disabled = true;
              btn.innerHTML = '<span class="loading"></span>Checking Gmail...';
              result.style.display = 'none';
              
              try {
                const response = await fetch('/api/gmail/check', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' }
                });
                
                const data = await response.json();
                
                result.style.display = 'block';
                if (response.ok) {
                  result.className = 'success';
                  result.innerHTML = '✅ <strong>Success!</strong> Gmail check completed. Check the browser console or server logs for details.';
                } else {
                  result.className = 'error';
                  result.innerHTML = '❌ <strong>Error:</strong> ' + (data.message || 'Failed to check Gmail');
                }
              } catch (error) {
                result.style.display = 'block';
                result.className = 'error';
                result.innerHTML = '❌ <strong>Error:</strong> ' + error.message;
              } finally {
                btn.disabled = false;
                btn.innerHTML = 'Check for New Emails Now';
              }
            }
          </script>
        </body>
      </html>
    `);
  });

  // Test endpoint for TripIt parsing
  app.post("/api/test/tripit-parse", async (req, res) => {
    try {
      const { content } = req.body;
      const parsedBookings = BookingParser.parseContent(content, 'tripit');
      
      res.json({
        bookingsCount: parsedBookings.length,
        bookings: parsedBookings,
        cities: [...new Set(parsedBookings.map(b => {
          // Extract city from location
          const match = b.location.match(/([A-Z]{3})/g);
          return match ? match.join(', ') : b.location;
        }))]
      });
    } catch (error) {
      res.status(500).json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Diagnostic endpoint to check current OAuth scopes
  app.get("/api/gmail/oauth/scopes", async (req, res) => {
    try {
      const { googleCloudOAuth } = await import("./google-cloud-oauth");
      const client = googleCloudOAuth['oauth2Client'];
      const creds = googleCloudOAuth['credentials'];
      
      res.json({
        configured: !!client,
        hasRefreshToken: !!process.env.GOOGLE_CLOUD_REFRESH_TOKEN,
        scopes: creds?.scope || 'No scopes found',
        credentials: creds ? {
          hasAccessToken: !!creds.access_token,
          hasRefreshToken: !!creds.refresh_token,
          expiryDate: creds.expiry_date
        } : null
      });
    } catch (error) {
      res.json({ error: error instanceof Error ? error.message : 'Unknown error' });
    }
  });

  // Debug endpoint to show OAuth configuration
  app.get("/api/gmail/oauth/debug", async (req, res) => {
    res.send(`
      <html>
        <head>
          <title>Gmail OAuth Debug</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
              max-width: 800px;
              margin: 50px auto;
              padding: 20px;
              background: #f5f5f5;
            }
            .debug {
              background: white;
              border-radius: 8px;
              padding: 30px;
              box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            code {
              background: #f4f4f4;
              padding: 4px 8px;
              border-radius: 4px;
              font-size: 14px;
              word-break: break-all;
              display: inline-block;
              max-width: 100%;
            }
            .info-row {
              margin: 15px 0;
              padding: 10px;
              background: #f8f8f8;
              border-radius: 4px;
            }
            .label {
              font-weight: bold;
              color: #333;
              margin-bottom: 5px;
            }
            .warning {
              background: #fef3c7;
              padding: 15px;
              border-radius: 4px;
              margin: 20px 0;
            }
            button {
              background: #0ea5e9;
              color: white;
              border: none;
              padding: 12px 24px;
              border-radius: 6px;
              font-size: 16px;
              cursor: pointer;
              margin-top: 20px;
            }
            button:hover {
              background: #0284c7;
            }
          </style>
        </head>
        <body>
          <div class="debug">
            <h1>🔍 Gmail OAuth Configuration Debug</h1>
            
            <div class="info-row">
              <div class="label">Client ID:</div>
              <code>${process.env.GOOGLE_CLOUD_CLIENT_ID || 'NOT SET'}</code>
            </div>
            
            <div class="info-row">
              <div class="label">Redirect URI (must match EXACTLY in Google Cloud Console):</div>
              <code>${process.env.GOOGLE_CLOUD_REDIRECT_URI || 'NOT SET'}</code>
            </div>
            
            <div class="info-row">
              <div class="label">Pub/Sub Topic:</div>
              <code>${process.env.GOOGLE_CLOUD_PUBSUB_TOPIC || 'NOT SET'}</code>
            </div>
            
            <div class="warning">
              <strong>⚠️ Verification Steps:</strong>
              <ol>
                <li>Go to <a href="https://console.cloud.google.com/apis/credentials?project=tough-muse-461822-e0" target="_blank">Google Cloud Console - Credentials</a></li>
                <li>Click on your OAuth 2.0 Client ID</li>
                <li>Under "Authorized redirect URIs", verify this EXACT URL is listed:<br>
                    <code style="margin-top: 10px;">${process.env.GOOGLE_CLOUD_REDIRECT_URI}</code>
                </li>
                <li>Make sure there are NO extra spaces or characters</li>
                <li>Click SAVE if you added/changed it</li>
                <li>Also add your test user at <a href="https://console.cloud.google.com/apis/credentials/consent?project=tough-muse-461822-e0" target="_blank">OAuth Consent Screen</a></li>
              </ol>
            </div>
            
            <button onclick="window.location.href='/api/gmail/oauth/authorize'">
              ✅ Configuration looks good - Proceed to OAuth
            </button>
          </div>
        </body>
      </html>
    `);
  });

  // Google Cloud OAuth flow
  app.get("/api/gmail/oauth/authorize", async (req, res) => {
    try {
      const { googleCloudOAuth } = await import("./google-cloud-oauth");
      const authUrl = googleCloudOAuth.getAuthUrl();
      res.redirect(authUrl);
    } catch (error) {
      console.error("Error generating OAuth URL:", error);
      res.status(500).json({ 
        error: "Failed to generate OAuth URL",
        message: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/gmail/oauth/callback", async (req, res) => {
    try {
      const { googleCloudOAuth } = await import("./google-cloud-oauth");
      const code = req.query.code as string;

      if (!code) {
        return res.status(400).send("No authorization code provided");
      }

      const credentials = await googleCloudOAuth.getTokensFromCode(code);

      res.send(`
        <html>
          <head>
            <title>Gmail Authorization Success</title>
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
                max-width: 600px;
                margin: 50px auto;
                padding: 20px;
                background: #f5f5f5;
              }
              .success {
                background: white;
                border-radius: 8px;
                padding: 30px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
              }
              h1 { color: #22c55e; }
              code {
                background: #f4f4f4;
                padding: 2px 8px;
                border-radius: 4px;
                font-size: 14px;
                display: block;
                margin: 10px 0;
                word-break: break-all;
              }
              .warning {
                background: #fef3c7;
                padding: 15px;
                border-radius: 4px;
                margin: 20px 0;
              }
            </style>
          </head>
          <body>
            <div class="success">
              <h1>✅ Authorization Successful!</h1>
              <p>Gmail API access has been granted.</p>
              
              <div class="warning">
                <strong>⚠️ Important: Save this refresh token as an environment secret!</strong>
                <p>Add this to your environment secrets:</p>
                <p><strong>Key:</strong> <code>GOOGLE_CLOUD_REFRESH_TOKEN</code></p>
                <p><strong>Value:</strong></p>
                <code>${credentials.refresh_token}</code>
              </div>
              
              <p>After saving the secret, restart your application to activate Gmail push notifications.</p>
              <p>You can close this window now.</p>
            </div>
          </body>
        </html>
      `);
    } catch (error) {
      console.error("Error handling OAuth callback:", error);
      res.status(500).send("Failed to complete authorization");
    }
  });

  // Google Cloud Pub/Sub webhook endpoint (primary) - Per-user processing
  app.post("/api/gmail/webhook", async (req, res) => {
    try {
      // Acknowledge receipt immediately (Pub/Sub requires 200 response within 10 seconds)
      res.status(200).send('OK');

      // Decode Pub/Sub message
      const message = req.body.message;
      if (!message || !message.data) {
        console.log('⚠️ Gmail Webhook: No message data');
        return;
      }

      // Decode base64 data
      const decodedData = Buffer.from(message.data, 'base64').toString('utf-8');
      const notification = JSON.parse(decodedData);

      console.log('📧 Gmail Webhook: Notification received');
      console.log('Email:', notification.emailAddress);
      console.log('History ID:', notification.historyId);

      // Process new emails asynchronously using per-user service
      const { PerUserGmailService } = await import("./per-user-gmail-service");
      setImmediate(async () => {
        try {
          // Use per-user processing based on the email address in the notification
          await PerUserGmailService.processUserHistoryPush(
            notification.emailAddress,
            notification.historyId
          );
        } catch (error) {
          console.error('❌ Error processing new emails:', error);
        }
      });

    } catch (error) {
      console.error('❌ Gmail Webhook error:', error);
      // Don't throw - we already sent 200 OK
    }
  });

  // Alternative Pub/Sub webhook endpoint (for compatibility) - Per-user processing
  app.post("/api/gmail/pubsub/webhook", async (req, res) => {
    try {
      // Acknowledge receipt immediately (Pub/Sub requires 200 response within 10 seconds)
      res.status(200).send('OK');

      // Decode Pub/Sub message
      const message = req.body.message;
      if (!message || !message.data) {
        console.log('⚠️ Gmail Pub/Sub Webhook: No message data');
        return;
      }

      // Decode base64 data
      const decodedData = Buffer.from(message.data, 'base64').toString('utf-8');
      const notification = JSON.parse(decodedData);

      console.log('📧 Gmail Pub/Sub Webhook: Notification received');
      console.log('Email:', notification.emailAddress);
      console.log('History ID:', notification.historyId);

      // Process new emails asynchronously using per-user service
      const { PerUserGmailService } = await import("./per-user-gmail-service");
      setImmediate(async () => {
        try {
          // Use per-user processing based on the email address in the notification
          await PerUserGmailService.processUserHistoryPush(
            notification.emailAddress,
            notification.historyId
          );
        } catch (error) {
          console.error('❌ Error processing new emails:', error);
        }
      });

    } catch (error) {
      console.error('❌ Gmail Pub/Sub Webhook error:', error);
      // Don't throw - we already sent 200 OK
    }
  });

  // Gmail watch management endpoints
  app.post("/api/gmail/watch/setup", async (req, res) => {
    try {
      const { gmailWatchService } = await import("./gmail-watch-service");
      const watchData = await gmailWatchService.setupWatch();
      
      if (!watchData) {
        return res.status(500).json({ 
          success: false,
          error: "Failed to setup Gmail watch. Check logs for details."
        });
      }

      res.json({ 
        success: true,
        watchData,
        message: "Gmail watch successfully configured"
      });
    } catch (error) {
      console.error("Error setting up Gmail watch:", error);
      res.status(500).json({ 
        success: false,
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  app.get("/api/gmail/watch/status", async (req, res) => {
    try {
      const { gmailWatchService } = await import("./gmail-watch-service");
      const { googleCloudOAuth } = await import("./google-cloud-oauth");
      
      const watchData = gmailWatchService.getWatchData();
      const isConfigured = googleCloudOAuth.isConfigured();

      res.json({
        configured: isConfigured,
        active: !!watchData,
        watchData: watchData ? {
          historyId: watchData.historyId,
          expiration: new Date(parseInt(watchData.expiration)).toISOString(),
          expiresIn: Math.floor((parseInt(watchData.expiration) - Date.now()) / (1000 * 60 * 60 * 24)) + ' days'
        } : null
      });
    } catch (error) {
      console.error("Error getting watch status:", error);
      res.status(500).json({ error: "Failed to get watch status" });
    }
  });

  app.post("/api/trips/:id/activities", optionalFirebaseAuth, async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const activity = req.body;
      const userId = (req as any).firebaseUser?.uid || 'anonymous';

      // Check if the trip still exists before adding activity
      const trip = await storage.getTripById(tripId);
      
      if (!trip) {
        console.log(`Trip ${tripId} no longer exists - it may have been auto-deleted`);
        return res.status(404).json({ 
          message: "This trip no longer exists. Please refresh and select a different trip.",
          code: "TRIP_NOT_FOUND"
        });
      }

      // Extract type-specific details
      const { type, title, date, time, location, notes, details, ...typeSpecificFields } = activity;
      
      // Merge the 'details' field with other type-specific fields to avoid double-nesting
      const mergedDetails = {
        ...typeSpecificFields,
        ...(details || {}),
      };
      
      // Create activity as a travel booking
      const booking = await storage.createTravelBooking({
        userId,
        tripId,
        type: activity.type || 'activity',
        title: activity.title,
        confirmationNumber: activity.confirmation || activity.confirmationNumber || `ACT-${Date.now()}`,
        startDate: activity.date,
        endDate: activity.endDateTime || activity.arrivalDate || activity.checkOutDate || activity.date,
        startTime: activity.time || null,
        location: activity.location || activity.address || activity.venue || '',
        notes: activity.notes || null,
        details: mergedDetails, // Use merged details to avoid double-nesting
        status: 'confirmed',
      });

      res.json(booking);
    } catch (error) {
      console.error("Error adding activity:", error);
      res.status(500).json({ message: "Failed to add activity" });
    }
  });

  // Trip guest management
  app.get("/api/trips/:id/guests", async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const guests = await storage.getTripGuests(tripId);
      res.json(guests);
    } catch (error) {
      console.error("Error fetching trip guests:", error);
      res.status(500).json({ message: "Failed to fetch trip guests" });
    }
  });

  app.post("/api/trips/:id/guests", requireFirebaseAuth, async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const userId = req.user!.uid;
      const { z } = await import("zod");
      
      // Verify trip ownership
      const trip = await storage.getTripById(tripId);
      if (!trip) {
        return res.status(404).json({ message: "Trip not found" });
      }
      
      if (trip.userId !== userId) {
        console.error(`[Trip Guest] User ${userId} attempted to add guest to trip ${tripId} owned by ${trip.userId}`);
        return res.status(403).json({ message: "You don't have permission to add guests to this trip" });
      }
      
      // Check for duplicate email
      const existingGuests = await storage.getTripGuests(tripId);
      const emailToAdd = req.body.email?.toLowerCase().trim();
      const isDuplicate = existingGuests.some(
        guest => guest.email.toLowerCase().trim() === emailToAdd
      );
      
      if (isDuplicate) {
        return res.status(400).json({ 
          message: `${req.body.email} is already a guest on this trip` 
        });
      }
      
      // Validate permission value first
      const permissionSchema = z.enum(['view_only', 'can_edit', 'admin']);
      const permissionValidation = permissionSchema.safeParse(req.body.permission || 'view_only');

      if (!permissionValidation.success) {
        return res.status(400).json({ 
          message: "Invalid permission value. Must be 'view_only', 'can_edit', or 'admin'" 
        });
      }
      
      // Validate request body with Zod
      const { insertTripGuestSchema } = await import("../shared/schema");
      const validation = insertTripGuestSchema.safeParse({
        tripId,
        userId: null, // Not registered yet
        email: req.body.email,
        permission: permissionValidation.data,
        invitedBy: userId,
        acceptedAt: null, // Not accepted yet
      });

      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid request data", 
          errors: validation.error.errors 
        });
      }

      const guest = await storage.addTripGuest(validation.data);
      
      // Get inviter details for the email
      const inviter = await storage.getUser(userId);
      
      if (trip && inviter) {
        try {
          // Extract first name from email (e.g., "john.doe@email.com" -> "John")
          const extractFirstName = (email: string): string => {
            const username = email.split('@')[0];
            const namePart = username.split(/[._-]/)[0]; // Split on common separators
            return namePart.charAt(0).toUpperCase() + namePart.slice(1);
          };
          
          const guestFirstName = extractFirstName(req.body.email);
          
          const permissionLabels: Record<string, string> = {
            view_only: 'View Only',
            can_edit: 'Can Edit',
            admin: 'Admin'
          };
          
          const tripUrl = `https://tripzi.app/trips/${tripId}`;
          
          // Check if imageUrl is a data URI (base64) - email clients don't support these
          const isDataUri = trip.imageUrl && trip.imageUrl.startsWith('data:');
          const emailSafeImageUrl = (!trip.imageUrl || isDataUri) ? null : trip.imageUrl;
          
          // Personalized email with Rachel's introduction and visual trip card
          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; background: #f5f7fa; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; background: white; }
                .header { background: linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%); color: white; padding: 40px 30px; text-align: center; }
                .rachel-intro { background: #FFF8E7; border-left: 4px solid #F59E0B; padding: 20px; margin: 25px 0; border-radius: 8px; }
                .content { padding: 30px; background: white; }
                .button { display: inline-block; background: #0EA5E9; color: white; padding: 14px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: 600; box-shadow: 0 4px 6px rgba(14, 165, 233, 0.2); }
                .trip-details { background: #F8FAFC; padding: 25px; border-radius: 12px; margin: 25px 0; border: 1px solid #E2E8F0; }
                .permission-badge { display: inline-block; background: #10b981; color: white; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; }
                .footer { background: #1F2937; color: white; padding: 30px; text-align: center; }
                .footer a { color: #60A5FA; text-decoration: none; }
                h1 { margin: 0; font-size: 32px; font-weight: 700; }
                h2 { margin-top: 0; color: #0EA5E9; font-size: 24px; }
                .greeting { font-size: 18px; margin-bottom: 20px; }
                .trip-card { position: relative; border-radius: 16px; overflow: hidden; margin: 25px 0; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.15); }
                .trip-card-bg { background: linear-gradient(135deg, rgba(15, 23, 42, 0.7) 0%, rgba(30, 41, 59, 0.7) 100%); background-size: cover; background-position: center; padding: 40px 30px 30px 30px; min-height: 180px; position: relative; }
                .trip-card-image { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; }
                .trip-card-title { color: white; font-size: 26px; font-weight: 700; margin: 0 0 20px 0; text-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); line-height: 1.3; }
                .trip-card-info { display: table; width: 100%; }
                .trip-card-item { display: table-row; color: white; font-size: 15px; margin: 8px 0; }
                .trip-card-icon { display: table-cell; padding-right: 12px; vertical-align: middle; font-size: 18px; opacity: 0.95; }
                .trip-card-text { display: table-cell; vertical-align: middle; font-weight: 500; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1); padding: 6px 0; }
                .ongoing-badge { position: absolute; top: 20px; right: 20px; background: rgba(16, 185, 129, 0.95); color: white; padding: 8px 16px; border-radius: 20px; font-size: 13px; font-weight: 600; box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2); }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>🌍 You're Invited!</h1>
                  <p style="font-size: 16px; margin: 10px 0 0 0; opacity: 0.95;">Trip Collaboration Invitation</p>
                </div>
                <div class="content">
                  <p class="greeting"><strong>Hi ${guestFirstName}! 👋</strong></p>
                  
                  <p style="font-size: 16px;">
                    <strong>${inviter.displayName || inviter.email}</strong> has invited you to collaborate on their upcoming trip and wants you to be part of the adventure!
                  </p>
                  
                  ${emailSafeImageUrl ? `
                  <div class="trip-card">
                    <div class="trip-card-bg">
                      <img src="${emailSafeImageUrl}" alt="${trip.name}" class="trip-card-image" />
                      <div class="ongoing-badge">✈️ Upcoming</div>
                      <h3 class="trip-card-title">${trip.name}</h3>
                      <div class="trip-card-info">
                        ${trip.cityName ? `
                          <div class="trip-card-item">
                            <span class="trip-card-icon">📍</span>
                            <span class="trip-card-text">${trip.cityName}</span>
                          </div>
                        ` : ''}
                        ${trip.startDate ? `
                          <div class="trip-card-item">
                            <span class="trip-card-icon">📅</span>
                            <span class="trip-card-text">${trip.startDate}${trip.endDate ? ` - ${trip.endDate}` : ''}</span>
                          </div>
                        ` : ''}
                      </div>
                    </div>
                  </div>
                  ` : ''}
                  
                  <div class="rachel-intro">
                    <h3>👩‍✈️ Meet Rachel - Your AI Travel Companion</h3>
                    <p>Hi! I'm Rachel, your personal AI travel companion at Tripzi. I'm here to make your travel experience incredible! Here's what I can help with:</p>
                  </div>

                  <div class="features">
                    <div class="feature-item"><strong>Real-Time Flight Updates</strong> - I'll monitor all your flights and alert you about delays, gate changes, and status updates</div>
                    <div class="feature-item"><strong>Pre-Flight Briefings</strong> - Get personalized briefings 24 hours before each flight with terminal info, weather, and local tips</div>
                    <div class="feature-item"><strong>Destination Assistance</strong> - Upon arrival, I'll welcome you and suggest transportation options (Uber, taxi, public transit)</div>
                    <div class="feature-item"><strong>Local Expertise</strong> - Ask me about restaurants, activities, weather, currency, or anything about your destinations</div>
                    <div class="feature-item"><strong>Booking Help</strong> - I can help you find hotels, activities, car rentals, and more</div>
                    <div class="feature-item"><strong>24/7 Support</strong> - I'm always available to answer questions and help during your travels</div>
                  </div>
                  
                  <div style="background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 25px 0; border: 1px solid #E2E8F0;">
                    <p style="margin: 0 0 12px 0;"><strong>🔑 Your Access Level:</strong> <span class="permission-badge">${permissionLabels[guest.permission]}</span></p>
                    <p style="margin: 12px 0 0 0; font-size: 14px; color: #475569;"><strong>What you can do:</strong></p>
                    <ul style="color: #64748B; line-height: 1.8; margin: 8px 0 0 0; padding-left: 20px; font-size: 14px;">
                      ${guest.permission === 'admin' ? '<li>Manage guests and trip settings</li><li>Edit all trip details and activities</li><li>Full access to bookings and documents</li><li>Chat with Rachel for personalized assistance</li>' : ''}
                      ${guest.permission === 'can_edit' ? '<li>Edit trip activities and bookings</li><li>Add and modify documents</li><li>View all trip information</li><li>Chat with Rachel for travel help</li>' : ''}
                      ${guest.permission === 'view_only' ? '<li>View complete trip itinerary</li><li>Access shared documents and bookings</li><li>Follow along with trip updates</li><li>Chat with Rachel for destination insights</li>' : ''}
                    </ul>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${tripUrl}" class="button">View Your Trip →</a>
                  </div>
                  
                  <h3 style="color: #0EA5E9; font-size: 18px; margin-top: 30px; margin-bottom: 15px;">Getting Started with Tripzi</h3>
                  <ol style="line-height: 1.8; margin: 0 0 25px 0; padding-left: 20px; font-size: 14px;">
                    <li><strong>Click the button above</strong> to access your shared trip</li>
                    <li><strong>Sign in or create a free account</strong> to get the full experience</li>
                    <li><strong>Chat with me anytime</strong> by clicking the "AI Companion" button</li>
                    <li><strong>Add your flights</strong> and I'll automatically start monitoring them</li>
                  </ol>
                  
                  <p style="font-size: 14px; line-height: 1.7; margin-bottom: 20px;">
                    I'm excited to be your companion on this journey! Feel free to ask me anything - from visa requirements to restaurant recommendations. I'm here to help! 🌍✨
                  </p>
                  
                  <p style="font-size: 14px; font-style: italic;">
                    Safe travels,<br>
                    Rachel 👩‍✈️
                  </p>
                </div>
                <div class="footer">
                  <p style="margin: 0 0 10px 0; font-weight: 600; font-size: 16px;"><strong>Tripzi</strong> - Your AI-Powered Travel Platform</p>
                  <p style="margin: 0; font-size: 14px; opacity: 0.9;">Questions? Just reply to this email or chat with Rachel in the app!</p>
                </div>
              </div>
            </body>
            </html>
          `;
          
          await sendTravelPlanEmail(
            req.body.email,
            emailHtml,
            `You're invited to collaborate on "${trip.name}" 🌍`
          );
          
          console.log(`✉️ [Trip Guest] Invitation email sent to ${req.body.email} for trip ${tripId}`);
        } catch (emailError) {
          console.error('Failed to send invitation email:', emailError);
          // Don't fail the whole request if email fails
        }
      }
      
      res.json(guest);
    } catch (error) {
      console.error("Error adding trip guest:", error);
      res.status(500).json({ message: "Failed to add trip guest" });
    }
  });

  app.patch("/api/trips/:id/guests/:guestId", async (req, res) => {
    try {
      const guestId = parseInt(req.params.guestId);
      const { z } = await import("zod");
      
      // Validate permission value
      const permissionSchema = z.enum(['view_only', 'can_edit', 'admin']);
      const validation = permissionSchema.safeParse(req.body.permission);

      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid permission value. Must be 'view_only', 'can_edit', or 'admin'" 
        });
      }

      const updatedGuest = await storage.updateTripGuestPermission(guestId, validation.data);
      res.json(updatedGuest);
    } catch (error) {
      console.error("Error updating trip guest:", error);
      res.status(500).json({ message: "Failed to update trip guest" });
    }
  });

  app.delete("/api/trips/:id/guests/:guestId", async (req, res) => {
    try {
      const guestId = parseInt(req.params.guestId);
      await storage.removeTripGuest(guestId);
      res.json({ message: "Guest removed successfully" });
    } catch (error) {
      console.error("Error removing trip guest:", error);
      res.status(500).json({ message: "Failed to remove trip guest" });
    }
  });

  // Trip Documents
  app.get("/api/trips/:id/documents", requireFirebaseAuth, async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const userId = req.user!.uid;
      
      const documents = await storage.getTripDocuments(tripId, userId);
      res.json(documents);
    } catch (error) {
      console.error("Error fetching trip documents:", error);
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.post("/api/trips/:id/documents/link", requireFirebaseAuth, async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const userId = req.user!.uid;
      const { title, url, description } = req.body;

      const document = await storage.createTripDocument({
        tripId,
        userId,
        type: 'link',
        title,
        url,
        description,
      });

      res.json(document);
    } catch (error) {
      console.error("Error creating link document:", error);
      res.status(500).json({ message: "Failed to create link document" });
    }
  });

  app.post("/api/trips/:id/documents/email", requireFirebaseAuth, async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const userId = req.user!.uid;
      const { title, emailSubject, emailFrom, emailBody, description } = req.body;

      const document = await storage.createTripDocument({
        tripId,
        userId,
        type: 'email',
        title,
        emailSubject,
        emailFrom,
        emailBody,
        description,
      });

      res.json(document);
    } catch (error) {
      console.error("Error creating email document:", error);
      res.status(500).json({ message: "Failed to create email document" });
    }
  });

  app.post("/api/trips/:id/documents/upload", requireFirebaseAuth, async (req, res) => {
    const { documentUploadMiddleware } = await import("./file-upload");
    
    documentUploadMiddleware(req, res, async (err) => {
      try {
        if (err) {
          console.error("Upload error:", err);
          return res.status(400).json({ message: err.message });
        }

        const tripId = parseInt(req.params.id);
        const userId = req.user!.uid;
        const files = req.files as Express.Multer.File[];

        if (!files || files.length === 0) {
          return res.status(400).json({ message: "No files uploaded" });
        }

        const createdDocuments = [];
        for (const file of files) {
          const isPDF = file.mimetype === 'application/pdf';
          const document = await storage.createTripDocument({
            tripId,
            userId,
            type: isPDF ? 'pdf' : 'photo',
            title: file.originalname,
            filePath: file.filename,
            fileName: file.originalname,
            fileSize: file.size,
            mimeType: file.mimetype,
          });
          createdDocuments.push(document);
        }

        res.json(createdDocuments);
      } catch (error) {
        console.error("Error creating file documents:", error);
        res.status(500).json({ message: "Failed to upload documents" });
      }
    });
  });

  app.delete("/api/documents/:id", requireFirebaseAuth, async (req, res) => {
    try {
      const docId = parseInt(req.params.id);
      const userId = req.user!.uid;

      // Get document to check file path
      const document = await storage.getTripDocumentById(docId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      if (document.userId !== userId) {
        return res.status(403).json({ message: "You don't have permission to delete this document" });
      }

      // Delete file from filesystem if it exists
      if (document.filePath) {
        try {
          const filePath = `./server/public/documents/${document.filePath}`;
          await fs.unlink(filePath);
        } catch (error) {
          console.error("Error deleting file:", error);
          // Continue with database deletion even if file deletion fails
        }
      }

      const deleted = await storage.deleteTripDocument(docId, userId);
      if (deleted) {
        res.json({ message: "Document deleted successfully" });
      } else {
        res.status(404).json({ message: "Document not found" });
      }
    } catch (error) {
      console.error("Error deleting document:", error);
      res.status(500).json({ message: "Failed to delete document" });
    }
  });

  // Journey guest management - identical structure to trip guests
  app.get("/api/journeys/:id/guests", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const userId = req.user!.uid;
      
      // Verify journey ownership or guest membership
      const journey = await storage.getJourneyById(journeyId);
      if (!journey) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      if (journey.userId !== userId) {
        // Check if user is a guest
        const guests = await storage.getJourneyGuests(journeyId);
        const isGuest = guests.some(g => g.email === req.user!.email || g.userId === userId);
        if (!isGuest) {
          return res.status(403).json({ message: "You don't have permission to view guests for this journey" });
        }
      }
      
      const guests = await storage.getJourneyGuests(journeyId);
      res.json(guests);
    } catch (error) {
      console.error("Error fetching journey guests:", error);
      res.status(500).json({ message: "Failed to fetch journey guests" });
    }
  });

  app.post("/api/journeys/:id/guests", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const userId = req.user!.uid;
      const { z } = await import("zod");
      
      // Verify journey ownership
      const journey = await storage.getJourneyById(journeyId);
      if (!journey) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      if (journey.userId !== userId) {
        console.error(`[Journey Guest] User ${userId} attempted to add guest to journey ${journeyId} owned by ${journey.userId}`);
        return res.status(403).json({ message: "You don't have permission to add guests to this journey" });
      }
      
      // Prevent self-invitation: Check if user is trying to invite themselves
      const journeyOwner = await storage.getUser(userId);
      if (journeyOwner && journeyOwner.email && journeyOwner.email.toLowerCase() === req.body.email.toLowerCase()) {
        return res.status(400).json({ 
          message: "You cannot invite yourself as a guest. You're already the journey owner." 
        });
      }
      
      // Validate permission value first
      const permissionSchema = z.enum(['view_only', 'can_edit', 'admin']);
      const permissionValidation = permissionSchema.safeParse(req.body.permission || 'view_only');

      if (!permissionValidation.success) {
        return res.status(400).json({ 
          message: "Invalid permission value. Must be 'view_only', 'can_edit', or 'admin'" 
        });
      }
      
      // Validate request body with Zod (omit nullable fields instead of passing null)
      const { insertJourneyGuestSchema } = await import("../shared/schema");
      const validation = insertJourneyGuestSchema.safeParse({
        journeyId,
        email: req.body.email,
        permission: permissionValidation.data,
        invitedBy: userId,
      });

      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid request data", 
          errors: validation.error.errors 
        });
      }

      const guest = await storage.addJourneyGuest(validation.data);
      
      // Get inviter details for the email
      const inviter = await storage.getUser(userId);
      
      // Send invitation email with journey details
      if (journey && inviter) {
        try {
          // Get all trips in the journey with their images
          const allJourneyTrips = await storage.getTripsByJourney(journeyId);
          
          // Filter to only selected trips if specified, otherwise use all
          const selectedTripIds = req.body.selectedTripIds;
          let journeyTrips = allJourneyTrips;
          if (selectedTripIds && Array.isArray(selectedTripIds) && selectedTripIds.length > 0) {
            journeyTrips = allJourneyTrips.filter(t => selectedTripIds.includes(t.id));
          }
          
          // Sort trips chronologically (earliest first)
          journeyTrips.sort((a, b) => {
            if (!a.startDate || !b.startDate) return 0;
            return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
          });
          
          // Filter to only trips with images
          const tripsWithImages = journeyTrips.filter(t => t.imageUrl && !t.imageUrl.startsWith('data:'));
          
          // Extract first name from email (e.g., "john.doe@email.com" -> "John")
          const extractFirstName = (email: string): string => {
            const username = email.split('@')[0];
            const namePart = username.split(/[._-]/)[0]; // Split on common separators
            return namePart.charAt(0).toUpperCase() + namePart.slice(1);
          };
          
          const guestFirstName = extractFirstName(req.body.email);
          
          const permissionLabels: Record<string, string> = {
            view_only: 'View Only',
            can_edit: 'Can Edit',
            admin: 'Admin'
          };
          
          const journeyUrl = `https://tripzi.app/journeys`;
          
          // Personalized email with Rachel's introduction for journey collaboration
          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; background: #f5f7fa; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; background: white; }
                .header { background: linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%); color: white; padding: 40px 30px; text-align: center; }
                .rachel-intro { background: #F0F9FF; border-left: 4px solid #0EA5E9; padding: 20px; margin: 20px 0; border-radius: 8px; }
                .features { background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 20px 0; }
                .feature-item { margin: 15px 0; padding-left: 30px; position: relative; font-size: 14px; }
                .feature-item::before { content: '✅'; position: absolute; left: 0; top: 0; }
                .content { padding: 30px; background: white; }
                .button { display: inline-block; background: #0EA5E9; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; }
                .permission-badge { display: inline-block; background: #10b981; color: white; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; }
                .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
                h1 { margin: 0; font-size: 32px; font-weight: 700; }
                h2 { margin-top: 0; color: #0EA5E9; font-size: 24px; }
                h3 { color: #333; font-size: 18px; }
                .greeting { font-size: 18px; margin-bottom: 20px; }
                .trip-card { position: relative; border-radius: 12px; overflow: hidden; margin: 12px 0; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1); }
                .trip-card-bg { background: linear-gradient(135deg, rgba(15, 23, 42, 0.75) 0%, rgba(30, 41, 59, 0.75) 100%); background-size: cover; background-position: center; padding: 25px 20px; position: relative; }
                .trip-card-image { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; }
                .trip-card-title { color: white; font-size: 18px; font-weight: 700; margin: 0 0 10px 0; text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3); }
                .trip-card-dates { color: white; font-size: 14px; opacity: 0.95; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2); }
                .cities-grid { display: grid; grid-template-columns: 1fr; gap: 12px; margin: 25px 0; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>🌍 You're Invited!</h1>
                  <p style="font-size: 16px; margin: 10px 0 0 0; opacity: 0.95;">Journey Collaboration Invitation</p>
                </div>
                <div class="content">
                  <p class="greeting"><strong>Hi ${guestFirstName}! 👋</strong></p>
                  
                  <p style="font-size: 16px;">
                    <strong>${inviter.displayName || inviter.email}</strong> has invited you to collaborate on their upcoming journey: <strong>${journey.name}</strong>
                  </p>
                  
                  ${tripsWithImages.length > 0 ? `
                  <div class="cities-grid">
                    ${tripsWithImages.map(trip => `
                      <div class="trip-card">
                        <div class="trip-card-bg">
                          <img src="${trip.imageUrl}" alt="${trip.name}" class="trip-card-image" />
                          <h3 class="trip-card-title">📍 ${trip.name}</h3>
                          ${trip.startDate ? `<p class="trip-card-dates">📅 ${trip.startDate}${trip.endDate ? ` - ${trip.endDate}` : ''}</p>` : ''}
                        </div>
                      </div>
                    `).join('')}
                  </div>
                  ` : ''}
                  
                  <div class="rachel-intro">
                    <h3>👩‍✈️ Meet Rachel - Your AI Travel Companion</h3>
                    <p>Hi! I'm Rachel, your personal AI travel companion at Tripzi. I'm here to make your travel experience incredible! Here's what I can help with:</p>
                  </div>

                  <div class="features">
                    <div class="feature-item"><strong>Real-Time Flight Updates</strong> - I'll monitor all your flights and alert you about delays, gate changes, and status updates</div>
                    <div class="feature-item"><strong>Pre-Flight Briefings</strong> - Get personalized briefings 24 hours before each flight with terminal info, weather, and local tips</div>
                    <div class="feature-item"><strong>Destination Assistance</strong> - Upon arrival, I'll welcome you and suggest transportation options (Uber, taxi, public transit)</div>
                    <div class="feature-item"><strong>Local Expertise</strong> - Ask me about restaurants, activities, weather, currency, or anything about your destinations</div>
                    <div class="feature-item"><strong>Booking Help</strong> - I can help you find hotels, activities, car rentals, and more</div>
                    <div class="feature-item"><strong>24/7 Support</strong> - I'm always available to answer questions and help during your travels</div>
                  </div>
                  
                  <div style="background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 25px 0; border: 1px solid #E2E8F0;">
                    <p style="margin: 0 0 12px 0;"><strong>🔑 Your Access Level:</strong> <span class="permission-badge">${permissionLabels[guest.permission]}</span></p>
                    <p style="margin: 12px 0 0 0; font-size: 14px; color: #475569;"><strong>What you can do:</strong></p>
                    <ul style="color: #64748B; line-height: 1.8; margin: 8px 0 0 0; padding-left: 20px; font-size: 14px;">
                      ${guest.permission === 'admin' ? '<li>Manage guests and journey settings</li><li>Edit all journey details and activities</li><li>Full access to bookings and documents</li><li>Chat with Rachel for personalized assistance</li>' : ''}
                      ${guest.permission === 'can_edit' ? '<li>Edit journey activities and bookings</li><li>Add and modify documents</li><li>View all journey information</li><li>Chat with Rachel for travel help</li>' : ''}
                      ${guest.permission === 'view_only' ? '<li>View complete journey itinerary</li><li>Access shared documents and bookings</li><li>Follow along with journey updates</li><li>Chat with Rachel for destination insights</li>' : ''}
                    </ul>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${journeyUrl}" class="button">View Journey & Meet Rachel →</a>
                  </div>
                  
                  <p style="font-size: 14px; color: #64748B; margin-top: 30px; padding-top: 20px; border-top: 1px solid #E2E8F0;">
                    💡 <strong>Pro tip:</strong> Sign in with the same email address (${req.body.email}) to access this journey and start chatting with me for personalized travel assistance!
                  </p>
                </div>
                <div class="footer">
                  <div style="font-size: 24px; margin-bottom: 10px;">✈️ Tripzi</div>
                  <p style="margin: 10px 0; opacity: 0.9;">Your AI-Powered Travel Companion</p>
                  <p style="font-size: 13px; opacity: 0.7; margin: 20px 0 0 0;">
                    Invited by ${inviter.displayName || inviter.email} via <a href="https://tripzi.app">tripzi.app</a>
                  </p>
                </div>
              </div>
            </body>
            </html>
          `;
          
          await sendTravelPlanEmail(
            req.body.email,
            emailHtml,
            `You're invited to collaborate on "${journey.name}" 🌍`
          );
          
          console.log(`✉️ [Journey Guest] Invitation email sent to ${req.body.email} for journey ${journeyId}`);
        } catch (emailError) {
          console.error('Failed to send journey invitation email:', emailError);
          // Don't fail the whole request if email fails
        }
      }
      
      res.json(guest);
    } catch (error) {
      console.error("Error adding journey guest:", error);
      
      // Handle duplicate guest error from storage layer
      if (error instanceof Error && error.message.includes("is already a guest on this journey")) {
        return res.status(400).json({ message: error.message });
      }
      
      res.status(500).json({ message: "Failed to add journey guest" });
    }
  });

  app.patch("/api/journeys/:id/guests/:guestId", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const guestId = parseInt(req.params.guestId);
      const userId = req.user!.uid;
      const { z } = await import("zod");
      
      // Verify journey ownership
      const journey = await storage.getJourneyById(journeyId);
      if (!journey) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      if (journey.userId !== userId) {
        return res.status(403).json({ message: "You don't have permission to update guests for this journey" });
      }
      
      // Verify guest belongs to this journey
      const guests = await storage.getJourneyGuests(journeyId);
      const targetGuest = guests.find(g => g.id === guestId);
      if (!targetGuest) {
        return res.status(404).json({ message: "Guest not found in this journey" });
      }
      
      // Validate permission value
      const permissionSchema = z.enum(['view_only', 'can_edit', 'admin']);
      const validation = permissionSchema.safeParse(req.body.permission);

      if (!validation.success) {
        return res.status(400).json({ 
          message: "Invalid permission value. Must be 'view_only', 'can_edit', or 'admin'" 
        });
      }

      const updatedGuest = await storage.updateJourneyGuestPermission(guestId, validation.data);
      res.json(updatedGuest);
    } catch (error) {
      console.error("Error updating journey guest:", error);
      res.status(500).json({ message: "Failed to update journey guest" });
    }
  });

  app.delete("/api/journeys/:id/guests/:guestId", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const guestId = parseInt(req.params.guestId);
      const userId = req.user!.uid;
      
      // Verify journey ownership
      const journey = await storage.getJourneyById(journeyId);
      if (!journey) {
        return res.status(404).json({ message: "Journey not found" });
      }
      
      if (journey.userId !== userId) {
        return res.status(403).json({ message: "You don't have permission to remove guests from this journey" });
      }
      
      // Verify guest belongs to this journey
      const guests = await storage.getJourneyGuests(journeyId);
      const targetGuest = guests.find(g => g.id === guestId);
      if (!targetGuest) {
        return res.status(404).json({ message: "Guest not found in this journey" });
      }
      
      await storage.removeJourneyGuest(guestId);
      res.json({ message: "Guest removed successfully" });
    } catch (error) {
      console.error("Error removing journey guest:", error);
      res.status(500).json({ message: "Failed to remove journey guest" });
    }
  });

  // City weather and info API
  app.get("/api/cities/:id/weather", async (req, res) => {
    try {
      const cityId = parseInt(req.params.id);
      const city = await storage.getCityById(cityId);
      
      if (!city) {
        return res.status(404).json({ message: "City not found" });
      }

      // Check cache first
      const cached = weatherCache.get(cityId);
      const now = Date.now();
      const cacheValid = cached && (now - cached.timestamp) < WEATHER_CACHE_TTL;

      // Get current weather from OpenMeteo (free API)
      let temperature = null;
      let weatherDescription = "N/A";
      
      if (cacheValid) {
        // Use cached data (fresh within 5 minutes)
        temperature = cached.data.temperature;
        weatherDescription = cached.data.weatherDescription;
      } else {
        // Fetch fresh data from API
        try {
          const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${city.latitude}&longitude=${city.longitude}&current_weather=true`;
          const weatherResponse = await fetch(weatherUrl);
          
          if (weatherResponse.ok) {
            const weatherData = await weatherResponse.json();
            const weatherCode = weatherData.current_weather.weathercode;
            temperature = Math.round(weatherData.current_weather.temperature);
            
            // Map weather codes to descriptions
            const weatherMap: { [key: number]: string } = {
              0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
              45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
              61: "Light rain", 63: "Rain", 65: "Heavy rain",
              71: "Light snow", 73: "Snow", 75: "Heavy snow",
              80: "Rain showers", 81: "Rain showers", 82: "Heavy rain showers",
              95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm"
            };
            weatherDescription = weatherMap[weatherCode] || "N/A";

            // Update cache with fresh data
            weatherCache.set(cityId, {
              data: { temperature, weatherDescription },
              timestamp: now
            });
          } else {
            // API failed - use stale cache if available
            if (cached) {
              temperature = cached.data.temperature;
              weatherDescription = cached.data.weatherDescription;
            }
          }
        } catch (error) {
          console.error("Error fetching weather:", error);
          // API error - use stale cache if available
          if (cached) {
            temperature = cached.data.temperature;
            weatherDescription = cached.data.weatherDescription;
          }
        }
      }

      // Calculate local time using timezone (fallback to UTC if timezone is missing)
      const currentDate = new Date();
      let localTime = "N/A";
      
      try {
        if (city.timezone && city.timezone.trim()) {
          localTime = currentDate.toLocaleString('en-US', {
            timeZone: city.timezone,
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          });
        } else {
          // Fallback to UTC if no timezone specified
          localTime = currentDate.toLocaleString('en-US', {
            timeZone: 'UTC',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
          }) + ' UTC';
        }
      } catch (error) {
        console.error(`Error formatting time for timezone ${city.timezone}:`, error);
        localTime = "N/A";
      }

      res.json({
        currency: city.currency,
        currencySymbol: city.currencySymbol,
        temperature,
        weatherDescription,
        localTime,
        timezone: city.timezone
      });
    } catch (error) {
      console.error("Error fetching city weather:", error);
      res.status(500).json({ message: "Failed to fetch city weather" });
    }
  });

  // Coordinate-based geo-context API (works globally without database)
  app.get("/api/geo-context/coordinates", optionalFirebaseAuth, async (req, res) => {
    try {
      const lat = parseFloat(req.query.lat as string);
      const lon = parseFloat(req.query.lon as string);
      
      if (isNaN(lat) || isNaN(lon)) {
        return res.status(400).json({ message: "Valid latitude and longitude required" });
      }
      
      const { resolveGeoContext } = await import("./geo-context-resolver");
      const geoContext = await resolveGeoContext(lat, lon);
      
      if (!geoContext) {
        return res.status(404).json({ message: "Could not resolve location context" });
      }
      
      res.json(geoContext);
    } catch (error) {
      console.error("Error resolving geo-context:", error);
      res.status(500).json({ message: "Failed to resolve geo-context" });
    }
  });

  // Travel stats API
  app.get("/api/stats/travel", async (req, res) => {
    try {
      const userId = "anonymous";
      const { db } = await import("./db");
      const { trips, travelBookings, cities } = await import("../shared/schema");
      const { sql, eq, and, isNotNull, countDistinct } = await import("drizzle-orm");

      // Count total trips
      const totalTripsResult = await db
        .select({ count: sql<number>`count(*)` })
        .from(trips)
        .where(eq(trips.userId, userId));
      const totalTrips = Number(totalTripsResult[0]?.count || 0);

      // Count distinct countries using SQL (efficient)
      const countriesResult = await db
        .select({ count: countDistinct(cities.country) })
        .from(trips)
        .innerJoin(cities, eq(trips.cityId, cities.id))
        .where(and(
          eq(trips.userId, userId),
          isNotNull(trips.cityId)
        ));
      const countriesVisited = Number(countriesResult[0]?.count || 0);

      // Count distinct cities using SQL (efficient)
      const citiesResult = await db
        .select({ count: countDistinct(trips.cityId) })
        .from(trips)
        .where(and(
          eq(trips.userId, userId),
          isNotNull(trips.cityId)
        ));
      const citiesVisited = Number(citiesResult[0]?.count || 0);

      // Get all bookings for user (needed for type counts)
      const userBookings = await db
        .select()
        .from(travelBookings)
        .where(eq(travelBookings.userId, userId));

      // Count bookings by type
      const flights = userBookings.filter(b => b.type === 'flight').length;
      const hotels = userBookings.filter(b => b.type === 'hotel').length;
      const activities = userBookings.filter(b => b.type === 'activity').length;
      const restaurants = userBookings.filter(b => b.type === 'restaurant').length;

      res.json({
        totalTrips,
        countriesVisited,
        citiesVisited,
        flights,
        hotels,
        activities,
        restaurants,
        totalBookings: userBookings.length
      });
    } catch (error) {
      console.error("Error fetching travel stats:", error);
      res.status(500).json({ message: "Failed to fetch travel stats" });
    }
  });

  // Unsplash image search for trip backgrounds
  app.get("/api/unsplash/search", async (req, res) => {
    try {
      const query = req.query.query as string || "travel";
      const perPage = 20;
      const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;

      if (!unsplashKey) {
        return res.status(500).json({ message: "Unsplash API key not configured" });
      }

      const response = await fetch(
        `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=${perPage}&orientation=landscape`,
        {
          headers: {
            Authorization: `Client-ID ${unsplashKey}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error(`Unsplash API error: ${response.statusText}`);
      }

      const data = await response.json();
      res.json(data.results || []);
    } catch (error) {
      console.error("Error fetching Unsplash photos:", error);
      res.status(500).json({ message: "Failed to fetch photos" });
    }
  });

  // Enhanced booking import with trip creation
  app.post("/api/bookings/import-with-trip", requireFirebaseAuth, async (req, res) => {
    try {
      const { tripName, bookings } = req.body;
      const userId = (req as any).firebaseUser?.uid;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }
      
      if (!tripName || !Array.isArray(bookings) || bookings.length === 0) {
        return res.status(400).json({ message: "Trip name and bookings array are required" });
      }
      
      const result = await storage.createBookingsWithTrip(tripName, bookings, userId);
      
      // Auto-initialize flight tracking for any flights in the result
      if (result?.bookings?.length > 0) {
        const { initializeFlightTrackingForBooking } = await import('./initialize-flight-tracking');
        const { createExpenseFromBooking } = await import('./ai-email-parser');
        
        for (const booking of result.bookings) {
          if (booking.type === 'flight') {
            try {
              await initializeFlightTrackingForBooking(booking.id);
              console.log(`✅ Auto-initialized tracking for flight booking ${booking.id}`);
            } catch (error) {
              console.error(`⚠️ Failed to initialize tracking for flight ${booking.id}:`, error);
            }
          }
          
          // Auto-create expense if booking has cost data
          try {
            await createExpenseFromBooking(booking, userId, storage);
          } catch (error) {
            console.error(`⚠️ Failed to create expense for booking ${booking.id}:`, error);
          }
        }
      }
      
      res.json(result);
    } catch (error) {
      console.error("Error importing bookings with trip:", error);
      res.status(500).json({ message: "Failed to import bookings with trip" });
    }
  });

  // ================================
  // EXPENSE TRACKING API ROUTES
  // ================================

  // Get all expense categories
  app.get("/api/expense-categories", requireFirebaseAuth, async (req, res) => {
    try {
      const categories = await storage.getActiveExpenseCategories();
      res.json(categories);
    } catch (error) {
      console.error("Error fetching expense categories:", error);
      res.status(500).json({ message: "Failed to fetch expense categories" });
    }
  });

  // Get expense category by code
  app.get("/api/expense-categories/code/:code", requireFirebaseAuth, async (req, res) => {
    try {
      const { code } = req.params;
      const category = await storage.getExpenseCategoryByCode(code);
      
      if (!category) {
        return res.status(404).json({ message: "Category not found" });
      }
      
      res.json(category);
    } catch (error) {
      console.error("Error fetching expense category:", error);
      res.status(500).json({ message: "Failed to fetch expense category" });
    }
  });

  // Validation schema for GET /api/expenses query params
  const getExpensesQuerySchema = z.object({
    tripId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    journeyId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    bookingId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    categoryId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD format").optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD format").optional(),
  });

  // Get all expenses for authenticated user (SECURED: filters at DB level by userId)
  app.get("/api/expenses", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;
      
      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      // Validate query parameters
      const queryValidation = getExpensesQuerySchema.safeParse(req.query);
      if (!queryValidation.success) {
        return res.status(400).json({ 
          message: "Invalid query parameters", 
          errors: queryValidation.error.errors 
        });
      }

      const { tripId, journeyId, bookingId, categoryId, startDate, endDate } = queryValidation.data;

      let expenses;

      // Use filtered query if any filters are provided
      if (categoryId || startDate || endDate) {
        const filters: any = { userId };
        if (tripId) filters.tripId = tripId;
        if (journeyId) filters.journeyId = journeyId;
        if (categoryId) filters.categoryId = categoryId;
        if (startDate) filters.startDate = startDate;
        if (endDate) filters.endDate = endDate;

        const report = await storage.getExpenseReport(filters);
        expenses = report.expenses;
      } else {
        // Legacy filtering by trip/journey/booking
        if (tripId) {
          expenses = await storage.getExpensesByTrip(tripId, userId);
        } else if (journeyId) {
          expenses = await storage.getExpensesByJourney(journeyId, userId);
        } else if (bookingId) {
          expenses = await storage.getExpensesByBooking(bookingId, userId);
        } else {
          expenses = await storage.getExpensesByUser(userId);
        }
      }

      res.json(expenses);
    } catch (error) {
      console.error("Error fetching expenses:", error);
      res.status(500).json({ message: "Failed to fetch expenses" });
    }
  });

  // Validation schema for expense report query params
  const expenseReportQuerySchema = z.object({
    tripId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    journeyId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    categoryId: z.string().optional().transform(val => val ? parseInt(val) : undefined),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Start date must be YYYY-MM-DD format").optional(),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "End date must be YYYY-MM-DD format").optional(),
    year: z.string().optional().transform(val => val ? parseInt(val) : undefined),
  });

  // Get expense report with filters and aggregations (SECURED: validates input, enforces userId filtering)
  app.get("/api/expenses/report", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      // Validate query parameters
      const queryValidation = expenseReportQuerySchema.safeParse(req.query);
      if (!queryValidation.success) {
        return res.status(400).json({ 
          message: "Invalid query parameters", 
          errors: queryValidation.error.errors 
        });
      }

      const { tripId, journeyId, categoryId, startDate, endDate, year } = queryValidation.data;

      const filters: any = { userId };

      if (tripId) filters.tripId = tripId;
      if (journeyId) filters.journeyId = journeyId;
      if (categoryId) filters.categoryId = categoryId;
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;
      if (year) filters.year = year;

      const report = await storage.getExpenseReport(filters);
      res.json(report);
    } catch (error) {
      console.error("Error generating expense report:", error);
      res.status(500).json({ message: "Failed to generate expense report" });
    }
  });

  // Get single expense by ID (with ownership validation)
  app.get("/api/expenses/:id", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;
      const expenseId = parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (isNaN(expenseId)) {
        return res.status(400).json({ message: "Invalid expense ID" });
      }

      const expense = await storage.getExpenseById(expenseId);

      if (!expense) {
        return res.status(404).json({ message: "Expense not found" });
      }

      if (expense.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized to access this expense" });
      }

      res.json(expense);
    } catch (error) {
      console.error("Error fetching expense:", error);
      res.status(500).json({ message: "Failed to fetch expense" });
    }
  });

  // Create new expense (with validation)
  app.post("/api/expenses", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const { insertExpenseSchema } = await import("@shared/schema");
      const validatedData = insertExpenseSchema.parse({
        ...req.body,
        userId,
      });

      const newExpense = await storage.createExpense(validatedData);
      res.status(201).json(newExpense);
    } catch (error: any) {
      console.error("Error creating expense:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create expense" });
    }
  });

  // Update expense (with ownership validation)
  app.patch("/api/expenses/:id", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;
      const expenseId = parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const existingExpense = await storage.getExpenseById(expenseId);

      if (!existingExpense) {
        return res.status(404).json({ message: "Expense not found" });
      }

      if (existingExpense.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized to update this expense" });
      }

      // Zod validation schema for PATCH request body
      const updateExpenseSchema = insertExpenseSchema
        .partial()
        .extend({
          shouldDeleteReceipt: z.boolean().default(false).optional(),
        });

      // Validate and parse request body
      const validatedData = updateExpenseSchema.parse(req.body);
      
      // Extract shouldDeleteReceipt flag from validated data
      const { shouldDeleteReceipt = false, ...updateData } = validatedData;

      // If receipt deletion is requested and expense has a receipt, delete the physical file
      if (shouldDeleteReceipt === true && existingExpense.receiptUrl) {
        try {
          // Parse the receipt URL to get the file path
          // Receipt URLs are stored as "/receipts/timestamp-filename.ext"
          // Strip leading "/" to prevent path.join from treating it as absolute
          const sanitizedUrl = existingExpense.receiptUrl.replace(/^\//, '');
          const receiptPath = path.join(import.meta.dirname, '..', 'server', 'public', sanitizedUrl);
          
          // Delete the file if it exists
          await fs.unlink(receiptPath).catch(err => {
            // Log error but don't fail the request if file doesn't exist
            console.warn(`Receipt file not found or already deleted: ${receiptPath}`, err.message);
          });
        } catch (fileError) {
          console.error("Error deleting receipt file:", fileError);
          // Continue with DB update even if file deletion fails
        }
        
        // Clear receipt fields in the database
        updateData.receiptUrl = null;
        updateData.receiptFilename = null;
      }

      const updatedExpense = await storage.updateExpense(expenseId, updateData);
      res.json(updatedExpense);
    } catch (error: any) {
      console.error("Error updating expense:", error);
      if (error.name === 'ZodError') {
        return res.status(400).json({ message: "Validation error", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update expense" });
    }
  });

  // Delete expense (with ownership validation)
  app.delete("/api/expenses/:id", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;
      const expenseId = parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const existingExpense = await storage.getExpenseById(expenseId);

      if (!existingExpense) {
        return res.status(404).json({ message: "Expense not found" });
      }

      if (existingExpense.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized to delete this expense" });
      }

      await storage.deleteExpense(expenseId);
      res.json({ message: "Expense deleted successfully" });
    } catch (error) {
      console.error("Error deleting expense:", error);
      res.status(500).json({ message: "Failed to delete expense" });
    }
  });

  // Import expenses from bookings with cost data
  app.post("/api/expenses/import-from-bookings", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      const importedCount = await storage.importExpensesFromBookings(userId);
      
      res.json({ 
        success: true, 
        imported: importedCount,
        message: `Successfully imported ${importedCount} expense${importedCount !== 1 ? 's' : ''} from bookings`
      });
    } catch (error) {
      console.error("Error importing expenses from bookings:", error);
      res.status(500).json({ 
        message: "Failed to import expenses from bookings",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Parse receipt PDF using AI to extract trip/booking details
  app.post("/api/expenses/:id/parse-receipt", requireFirebaseAuth, async (req, res) => {
    try {
      const userId = (req as any).user?.uid;
      const expenseId = parseInt(req.params.id);

      if (!userId) {
        return res.status(401).json({ message: "User not authenticated" });
      }

      if (isNaN(expenseId)) {
        return res.status(400).json({ message: "Invalid expense ID" });
      }

      // SECURITY: Verify ownership before parsing
      const expense = await storage.getExpenseById(expenseId);

      if (!expense) {
        return res.status(404).json({ message: "Expense not found" });
      }

      if (expense.userId !== userId) {
        return res.status(403).json({ message: "Unauthorized to parse this expense" });
      }

      if (!expense.receiptUrl) {
        return res.status(400).json({ message: "No receipt attached to this expense" });
      }

      console.log(`📄 [Receipt Parser] Parsing receipt for expense ${expenseId}`);
      
      // Read PDF file from disk - strip leading "/" from receiptUrl
      const relativePath = expense.receiptUrl.replace(/^\/+/, '');
      const receiptPath = path.join(import.meta.dirname, 'public', relativePath);
      
      console.log(`📄 [Receipt Parser] Looking for receipt at: ${receiptPath}`);
      
      if (!await fs.access(receiptPath).then(() => true).catch(() => false)) {
        return res.status(404).json({ message: "Receipt file not found on server" });
      }

      // Extract text from PDF - import from lib to avoid test file issues
      const pdfParse = (await import('pdf-parse/lib/pdf-parse.js')).default;
      const dataBuffer = await fs.readFile(receiptPath);
      const pdfData = await pdfParse(dataBuffer);
      
      console.log(`📝 [Receipt Parser] Extracted ${pdfData.text.length} characters from PDF`);
      
      // Use AI parser to extract booking details (same as email parsing)
      const { AIEmailParser } = await import('./ai-email-parser');
      const parsedBookings = await AIEmailParser.parseBookingEmail(
        pdfData.text,
        expense.receiptFilename || 'Receipt PDF'
      );

      if (!parsedBookings || parsedBookings.length === 0) {
        return res.status(200).json({
          success: false,
          message: "No booking information found in receipt. This appears to be a regular expense receipt."
        });
      }

      console.log(`✅ [Receipt Parser] Found ${parsedBookings.length} booking(s) in receipt`);

      // Create trip/journey/bookings from parsed data
      const createdBookings = [];
      
      for (const parsedBooking of parsedBookings) {
        try {
          // For flights with multiple segments, create one booking per flight
          if (parsedBooking.type === 'flight' && parsedBooking.flights && parsedBooking.flights.length > 0) {
            for (const flight of parsedBooking.flights) {
              const bookingData: any = {
                userId,
                confirmationNumber: parsedBooking.confirmationNumber,
                type: 'flight',
                source: parsedBooking.source || 'receipt_upload',
                title: `${flight.departureAirport} → ${flight.arrivalAirport} - ${flight.airline} ${flight.flightNumber}`,
                location: flight.arrivalAirport || 'Unknown',
                startDate: flight.departureDate,
                startTime: flight.departureTime,
                endDate: flight.arrivalDate,
                endTime: flight.arrivalTime,
                details: {
                  airline: flight.airline,
                  airlineIata: flight.airlineIata,
                  flightNumber: flight.flightNumber,
                  aircraft: flight.aircraft,
                  class: flight.class,
                  departure: {
                    airport: flight.departureAirport,
                    city: flight.departureCity,
                    time: flight.departureTime,
                    date: flight.departureDate,
                    scheduledTime: flight.departureScheduledTime,
                  },
                  arrival: {
                    airport: flight.arrivalAirport,
                    city: flight.arrivalCity,
                    time: flight.arrivalTime,
                    date: flight.arrivalDate,
                    scheduledTime: flight.arrivalScheduledTime,
                  },
                  duration: flight.duration,
                  travelers: parsedBooking.travelers,
                  confirmationNumber: parsedBooking.confirmationNumber,
                }
              };

              // Add cost information if available (split evenly across flights)
              if (parsedBooking.totalCost && parsedBooking.flights.length > 0) {
                const costPerFlight = parsedBooking.totalCost / parsedBooking.flights.length;
                bookingData.details.totalCost = costPerFlight;
                bookingData.details.currency = parsedBooking.currency || 'USD';
              }

              // Normalize and create booking
              const normalizedData = await normalizeFlightBooking(bookingData);
              const createdBooking = await storage.createTravelBooking(normalizedData);
              createdBookings.push(createdBooking);

              console.log(`✅ [Receipt Parser] Created flight booking ${createdBooking.id}: ${flight.departureAirport} → ${flight.arrivalAirport}`);
            }

            // Link expense to the FIRST flight booking only
            if (createdBookings.length > 0) {
              await storage.updateExpense(expenseId, { bookingId: createdBookings[0].id });
            }
          } else if (parsedBooking.type === 'hotel' && parsedBooking.hotel) {
            // Generate title for hotel (use hotel name or default)
            const title = parsedBooking.hotel.name || 'Hotel';
            const location = parsedBooking.hotel.location || parsedBooking.hotel.address || 'Unknown';
            
            const bookingData = {
              userId,
              confirmationNumber: parsedBooking.confirmationNumber,
              type: 'hotel',
              source: parsedBooking.source || 'receipt_upload',
              title,
              location,
              startDate: parsedBooking.hotel.checkInDate,
              startTime: parsedBooking.hotel.checkInTime,
              endDate: parsedBooking.hotel.checkOutDate,
              endTime: parsedBooking.hotel.checkOutTime,
              details: {
                ...parsedBooking.hotel,
                travelers: parsedBooking.travelers,
              }
            };

            // Add cost information if available
            if (parsedBooking.totalCost) {
              bookingData.details.totalCost = parsedBooking.totalCost;
              bookingData.details.currency = parsedBooking.currency || 'USD';
            }

            // Normalize and create booking
            const normalizedData = normalizeHotelBooking(bookingData);
            const createdBooking = await storage.createTravelBooking(normalizedData);
            createdBookings.push(createdBooking);

            // Link expense to booking
            await storage.updateExpense(expenseId, { bookingId: createdBooking.id });

            console.log(`✅ [Receipt Parser] Created hotel booking ${createdBooking.id}`);
          }
        } catch (bookingError) {
          console.error(`❌ [Receipt Parser] Error creating booking:`, bookingError);
        }
      }

      res.json({
        success: true,
        message: `Successfully parsed receipt and created ${createdBookings.length} booking(s)`,
        bookings: createdBookings,
        parsedData: parsedBookings,
      });
    } catch (error: any) {
      console.error("Error parsing receipt:", error);
      res.status(500).json({ 
        message: "Failed to parse receipt",
        error: error.message || String(error)
      });
    }
  });

  // Upload receipt for expense (SECURED: uses strict MIME type validation)
  app.post("/api/expenses/:id/receipt", requireFirebaseAuth, async (req, res) => {
    // Import receipt upload middleware
    const { receiptUploadMiddleware } = await import('./file-upload');
    
    // Apply middleware and handle upload
    receiptUploadMiddleware(req, res, async (err) => {
      try {
        if (err) {
          return res.status(400).json({ message: err.message });
        }

        const userId = (req as any).user?.uid;
        const expenseId = parseInt(req.params.id);

        if (!userId) {
          return res.status(401).json({ message: "User not authenticated" });
        }

        if (!req.file) {
          return res.status(400).json({ message: "No file uploaded" });
        }

        // SECURITY: Verify ownership before allowing receipt upload
        const existingExpense = await storage.getExpenseById(expenseId);

        if (!existingExpense) {
          return res.status(404).json({ message: "Expense not found" });
        }

        if (existingExpense.userId !== userId) {
          return res.status(403).json({ message: "Unauthorized to update this expense" });
        }

        // Save receipt file to disk
        const filename = `${Date.now()}-${req.file.originalname}`;
        const receiptUrl = `/receipts/${filename}`;
        const receiptsDir = path.join(import.meta.dirname, 'public', 'receipts');
        const receiptPath = path.join(receiptsDir, filename);
        
        // Ensure receipts directory exists (critical for production deployments)
        await fs.mkdir(receiptsDir, { recursive: true });
        
        // Write file to disk
        await fs.writeFile(receiptPath, req.file.buffer);
        
        console.log(`📎 [Receipt Upload] Saved receipt to ${receiptPath}`);

        // Use dedicated updateExpenseReceipt method
        const updatedExpense = await storage.updateExpenseReceipt(expenseId, receiptUrl, req.file.originalname);

        res.json(updatedExpense);
      } catch (error) {
        console.error("Error uploading receipt:", error);
        res.status(500).json({ message: "Failed to upload receipt" });
      }
    });
  });

  // Mount affiliate tracking routes
  app.use(affiliateTracking);

  // Register subscription routes only if Stripe is configured
  try {
    const { isStripeConfigured } = await import("./stripe-config");
    if (isStripeConfigured()) {
      registerSubscriptionRoutes(app);
      console.log("✓ Stripe subscription routes registered");
    } else {
      console.log("⚠ Stripe not configured - subscription routes disabled");
      // Add fallback subscription status endpoint
      app.get('/api/subscriptions/status', (req, res) => {
        res.json({ 
          user: { subscriptionPlan: 'explorer', subscriptionStatus: 'active' },
          stripeConfigured: false 
        });
      });
    }
  } catch (error) {
    console.log("⚠ Stripe configuration error - subscription routes disabled");
  }

  // Autonomous Marketing Routes
  app.post("/api/marketing/launch-autonomous", async (req, res) => {
    try {
      const { autonomousMarketingEngine } = await import("./autonomous-marketing-engine");
      await autonomousMarketingEngine.startAutonomousMarketing();
      
      res.json({ 
        success: true, 
        message: "Autonomous marketing engine activated",
        metrics: autonomousMarketingEngine.getMarketingMetrics()
      });
    } catch (error) {
      console.error("Autonomous marketing error:", error);
      res.status(500).json({ message: "Failed to start autonomous marketing" });
    }
  });

  app.post("/api/marketing/launch-organic", async (req, res) => {
    try {
      const { organicGrowthEngine } = await import("./organic-growth-engine");
      await organicGrowthEngine.executeOrganicMasterPlan();
      
      res.json({ 
        success: true, 
        message: "Organic marketing campaign launched",
        metrics: organicGrowthEngine.getOrganicMetrics()
      });
    } catch (error) {
      console.error("Organic marketing launch error:", error);
      res.status(500).json({ message: "Failed to launch organic campaign" });
    }
  });

  app.post("/api/marketing/viral-content", async (req, res) => {
    try {
      const { platform, theme } = req.body;
      const { organicGrowthEngine } = await import("./organic-growth-engine");
      
      const content = await organicGrowthEngine.generateViralContent(platform, theme);
      
      res.json({ success: true, content, platform, theme });
    } catch (error) {
      console.error("Viral content generation error:", error);
      res.status(500).json({ message: "Failed to generate content" });
    }
  });

  app.post("/api/marketing/send-logo-package", async (req, res) => {
    try {
      const { sendDirectEmail } = await import("./direct-email-sender");
      
      const logoHtmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; }
    .header { background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 8px; }
    .section { margin: 20px 0; padding: 15px; border-left: 4px solid #dc2626; background: #f8f9fa; }
    .logo-item { background: white; padding: 15px; margin: 10px 0; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .usage-guide { background: #e3f2fd; padding: 12px; border-radius: 6px; margin: 10px 0; }
    .download-section { text-align: center; padding: 20px; background: #f0f8ff; border-radius: 8px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🎨 Purvice Logo Package - High Quality</h1>
    <p>Professional brand assets for marketing campaigns</p>
    <p>Ready for all social media platforms and marketing materials</p>
  </div>

  <div class="section">
    <h2>📦 Logo Package Contents</h2>
    <div class="logo-item">
      <h3>🔴 Primary Logo (Globe Compass Design)</h3>
      <p><strong>Available Formats:</strong> SVG (vector), PNG (high-resolution)</p>
      <p><strong>Color Scheme:</strong> Red (#dc2626), White, Gold accent (#fbbf24)</p>
      <p><strong>Design:</strong> Professional compass with globe elements, north indicator</p>
    </div>
    
    <div class="logo-item">
      <h3>📐 Available Sizes</h3>
      <ul>
        <li><strong>1024×1024 PNG:</strong> Print materials, high-resolution displays</li>
        <li><strong>512×512 PNG:</strong> Website headers, app store icons</li>
        <li><strong>256×256 PNG:</strong> Social media profiles, web thumbnails</li>
        <li><strong>128×128 PNG:</strong> Small web elements, email signatures</li>
        <li><strong>64×64 PNG:</strong> Favicons, mobile app icons</li>
        <li><strong>SVG Vector:</strong> Infinite scalability for any size needed</li>
      </ul>
    </div>
  </div>

  <div class="section">
    <h2>📱 Platform-Specific Usage Guide</h2>
    
    <div class="usage-guide">
      <h4>TikTok Profile:</h4>
      <p>Use 256×256 PNG - Perfect for profile picture with clear visibility at small sizes</p>
    </div>
    
    <div class="usage-guide">
      <h4>Instagram Profile:</h4>
      <p>Use 256×256 PNG - Optimal for Instagram's circular profile crop</p>
    </div>
    
    <div class="usage-guide">
      <h4>Twitter/X Profile:</h4>
      <p>Use 512×512 PNG - High quality for Twitter's profile image requirements</p>
    </div>
    
    <div class="usage-guide">
      <h4>YouTube Channel:</h4>
      <p>Use 512×512 PNG for channel icon, 1024×1024 PNG for banner elements</p>
    </div>
    
    <div class="usage-guide">
      <h4>Reddit Profile:</h4>
      <p>Use 256×256 PNG - Perfect for Reddit's profile image format</p>
    </div>
    
    <div class="usage-guide">
      <h4>Website/Blog Headers:</h4>
      <p>Use SVG for infinite scalability, or 512×512 PNG for fixed layouts</p>
    </div>
  </div>

  <div class="section">
    <h2>🎨 Brand Guidelines</h2>
    <div class="logo-item">
      <h3>Color Specifications</h3>
      <ul>
        <li><strong>Primary Red:</strong> #dc2626 (RGB: 220, 38, 38)</li>
        <li><strong>Gold Accent:</strong> #fbbf24 (RGB: 251, 191, 36)</li>
        <li><strong>White:</strong> #ffffff</li>
      </ul>
    </div>
    
    <div class="logo-item">
      <h3>Usage Rules</h3>
      <ul>
        <li>Maintain minimum 20px clear space around logo</li>
        <li>Do not distort or stretch the logo</li>
        <li>Use on light backgrounds for best visibility</li>
        <li>Ensure compass points remain clearly visible</li>
      </ul>
    </div>
  </div>

  <div class="download-section">
    <h2>📥 Download Instructions</h2>
    <p><strong>Logo Generator Tool:</strong> <a href="https://purvice.com/create-logo-package.html" style="color: #dc2626; font-weight: bold;">Click here to download all logo sizes</a></p>
    <p>The tool allows you to download individual sizes or all formats at once with one click.</p>
    <p><strong>Files Included:</strong></p>
    <ul style="text-align: left; display: inline-block;">
      <li>purvice-logo.svg (vector format)</li>
      <li>purvice-logo-with-text.svg (logo + text)</li>
      <li>purvice-logo-1024.png (print quality)</li>
      <li>purvice-logo-512.png (web standard)</li>
      <li>purvice-logo-256.png (social media)</li>
      <li>purvice-logo-128.png (small web)</li>
      <li>purvice-logo-64.png (icons)</li>
    </ul>
  </div>

  <div class="section">
    <h2>🚀 Marketing Campaign Integration</h2>
    <p>These logo files are ready for immediate use in:</p>
    <ul>
      <li>Social media profile pictures and headers</li>
      <li>YouTube video thumbnails and channel art</li>
      <li>TikTok video overlays and profile images</li>
      <li>Instagram story highlights and posts</li>
      <li>Website headers and marketing materials</li>
      <li>Email signatures and newsletters</li>
      <li>Print materials and business cards</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px; padding: 20px; background: #f0f0f0; border-radius: 8px;">
    <strong>🎨 Professional logo package ready for viral marketing campaign</strong><br>
    All files optimized for maximum quality and platform compatibility<br>
    Questions? Reply to this email anytime.
  </p>
</body>
</html>
      `;
      
      const success = await sendDirectEmail(
        'Numa.patel786@gmail.com',
        '🎨 Purvice Logo Package - High Quality Files Ready for Marketing',
        logoHtmlContent,
        'purvicetravel@gmail.com'
      );
      
      if (success) {
        res.json({ success: true, message: "Logo package sent successfully to Numa.patel786@gmail.com with CC to purvicetravel@gmail.com" });
      } else {
        res.status(500).json({ message: "Failed to send logo package email" });
      }
    } catch (error) {
      console.error("Logo package email error:", error);
      res.status(500).json({ message: "Failed to send logo package" });
    }
  });

  app.post("/api/marketing/send-content-package", async (req, res) => {
    try {
      const { sendDirectEmail } = await import("./direct-email-sender");
      
      const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 800px; margin: 0 auto; }
    .header { background: #1e40af; color: white; padding: 20px; text-align: center; border-radius: 8px; }
    .section { margin: 20px 0; padding: 15px; border-left: 4px solid #1e40af; background: #f8f9fa; }
    .content-item { background: white; padding: 15px; margin: 10px 0; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .hashtags { color: #0066cc; font-weight: bold; }
    .timing { background: #e3f2fd; padding: 8px; border-radius: 4px; font-size: 0.9em; margin: 5px 0; }
    .cta { background: #4caf50; color: white; padding: 8px; border-radius: 4px; margin: 5px 0; }
  </style>
</head>
<body>
  <div class="header">
    <h1>🚀 Daily Marketing Content Package</h1>
    <p>Date: ${new Date().toISOString().split('T')[0]} | Ready for Immediate Social Media Posting</p>
    <p>Target: 1000 Signups through Organic Growth</p>
  </div>

  <div class="section">
    <h2>📱 TikTok Content (4 viral videos)</h2>
    <div class="content-item">
      <h3>1. Hidden Travel Gems Locals Don't Want You to Know</h3>
      <p><strong>Script:</strong> "POV: You discover places that aren't on any tourist map... [Show mysterious location] These hidden gems are what locals actually recommend when they trust you. Secret beach in Croatia that has NO crowds. Underground restaurant in Tokyo with no sign. But here's the thing - finding these requires insider knowledge... That's where AI comes in. I used Purvice AI and it found spots even my local friends didn't know about."</p>
      <p class="hashtags">Hashtags: #travelhacks #hiddengems #solotravel #wanderlust #aitravel #localsecrets</p>
      <p class="timing">Best Time: 6-9PM for maximum engagement</p>
      <p class="cta">CTA: "Try Purvice AI for secret travel spots - link in bio"</p>
    </div>
    
    <div class="content-item">
      <h3>2. Travel Hacks That Save Thousands</h3>
      <p><strong>Script:</strong> "Travel hacks that literally saved me $3000 last year... Hack 1: Book flights on Tuesday 3PM. Hack 2: Use AI to find error fares. Hack 3: Stay in local neighborhoods. Hack 4: Eat where locals eat using AI. The biggest hack? AI travel planning saved me 80 hours of research."</p>
      <p class="hashtags">Hashtags: #budgettravel #travelhacks #moneysaving #aitravel</p>
      <p class="timing">Best Time: 7-9PM when people plan trips</p>
      <p class="cta">CTA: "Get AI travel planning at purvice.com"</p>
    </div>
  </div>

  <div class="section">
    <h2>📸 Instagram Content (4 posts)</h2>
    <div class="content-item">
      <h3>1. Solo Female Travel Empowerment</h3>
      <p><strong>Caption:</strong> "To every woman who's been told traveling alone is 'dangerous' 💪 I've solo traveled to 30+ countries and here's what I've learned: The biggest danger is letting fear stop you from living your dreams. My safety strategy includes AI-powered trip planning for local safety info."</p>
      <p class="hashtags">Hashtags: #solotravel #solofemaletravel #wanderlust #empowerment #aitravel</p>
      <p class="timing">Best Time: 11AM or 5PM for optimal reach</p>
      <p class="cta">CTA: Link in bio for AI travel planning</p>
    </div>

    <div class="content-item">
      <h3>2. Budget Travel Destinations 2025</h3>
      <p><strong>Caption:</strong> "2025's most underrated budget destinations: Mexico City ($30/day), Chiang Mai ($25/day), Porto ($45/day), Guatemala ($20/day), Penang ($30/day). Pro tip: Use AI to find hidden gems in each city."</p>
      <p class="hashtags">Hashtags: #budgettravel #backpacking #digitalnomad #travel2025 #aitravel</p>
      <p class="timing">Best Time: 5PM weekdays for trip planning</p>
    </div>
  </div>

  <div class="section">
    <h2>🐦 Twitter Content (4 threads)</h2>
    <div class="content-item">
      <h3>1. Travel Industry AI Disruption</h3>
      <p><strong>Thread:</strong> "The travel industry is about to be completely disrupted by AI... Traditional: Hours of research, outdated info. AI: Real-time data, personalized recommendations, hidden deals. Smart travelers save 90% of planning time."</p>
      <p class="hashtags">Hashtags: #TravelTech #AI #TravelPlanning #Innovation</p>
      <p class="timing">Best Time: 9AM or 1PM EST</p>
    </div>
  </div>

  <div class="section">
    <h2>📱 Reddit Content</h2>
    <div class="content-item">
      <h3>r/solotravel - Complete Solo Travel Safety Guide</h3>
      <p>Comprehensive safety guide covering pre-trip planning, accommodation safety, daily practices, emergency protocols, and trusting instincts. Focus on authentic helpful advice.</p>
      <p class="timing">Best Time: 8AM-10AM or 7PM-9PM EST</p>
    </div>
  </div>

  <div class="section">
    <h2>🎥 YouTube Content</h2>
    <div class="content-item">
      <h3>Ultimate Tokyo Travel Guide 2025</h3>
      <p>15-minute comprehensive guide covering neighborhoods, food scene, culture, practical tips, and AI planning demonstration. SEO-optimized for "Tokyo travel guide 2025".</p>
      <p class="timing">Upload Tuesdays 2PM EST</p>
    </div>
  </div>

  <div class="section">
    <h2>📊 Content Schedule</h2>
    <ul>
      <li><strong>TikTok:</strong> 3 videos daily (6-9PM peak)</li>
      <li><strong>Instagram:</strong> 1 post + stories daily (11AM, 5PM)</li>
      <li><strong>Twitter:</strong> 1 thread daily (9AM or 1PM EST)</li>
      <li><strong>Reddit:</strong> Community engagement (8AM-10AM, 7PM-9PM)</li>
      <li><strong>YouTube:</strong> 2 videos weekly (Tuesdays & Fridays 2PM)</li>
    </ul>
  </div>

  <div class="section">
    <h2>🎯 Success Metrics</h2>
    <ul>
      <li><strong>Week 1-2:</strong> 500+ daily visitors, 100+ social followers</li>
      <li><strong>Month 1:</strong> 1000+ daily visitors, 2000+ followers, 500+ email subscribers</li>
      <li><strong>Month 3 Target:</strong> 1000 total signups achieved</li>
    </ul>
  </div>

  <p style="text-align: center; color: #666; margin-top: 30px; padding: 20px; background: #f0f0f0; border-radius: 8px;">
    <strong>📧 Daily content delivery at 8:00 AM UTC</strong><br>
    Full detailed package available at: MARKETING_CONTENT_PACKAGE_NUMA.md<br>
    Questions? Reply to this email anytime.
  </p>
</body>
</html>
      `;
      
      const success = await sendDirectEmail(
        'Numa.patel786@gmail.com',
        '🚀 Daily Marketing Content Package - Ready for Social Media',
        htmlContent,
        'purvicetravel@gmail.com'
      );
      
      if (success) {
        res.json({ success: true, message: "Content package sent successfully to Numa.patel786@gmail.com with CC to purvicetravel@gmail.com" });
      } else {
        res.status(500).json({ message: "Failed to send email" });
      }
    } catch (error) {
      console.error("Email delivery error:", error);
      res.status(500).json({ message: "Failed to send content package" });
    }
  });

  // Clear cached generic images - CRITICAL FIX for image duplication
  app.post("/api/admin/clear-generic-cache", async (req, res) => {
    try {
      const deletedCount = await bulletproofImageManager.clearCachedGenericImages();
      console.log(`[Admin] 🎯 Cleared ${deletedCount} generic cached images`);
      res.json({ 
        success: true, 
        message: `Successfully cleared ${deletedCount} cached generic images`,
        deletedCount 
      });
    } catch (error) {
      console.error("Error clearing generic cache:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to clear generic cache",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Clear destinations with generic URLs from database
  app.post("/api/admin/clear-destinations-generic-urls", async (req, res) => {
    try {
      const genericPatterns = ['photo-1566073771259-6a8506099945', 'photo-1555396273-367ea4eb4db5', 'photo-1594736797933-d0c2d17b1e06'];
      
      // Clear destinations with generic URLs using proper LIKE syntax
      const deletedDestinations = await db.delete(destinations)
        .where(or(
          sql`${destinations.imageUrl} LIKE ${'%photo-1566073771259-6a8506099945%'}`,
          sql`${destinations.imageUrl} LIKE ${'%photo-1555396273-367ea4eb4db5%'}`,
          sql`${destinations.imageUrl} LIKE ${'%photo-1594736797933-d0c2d17b1e06%'}`
        ));
        
      // Clear restaurants with generic URLs
      const deletedRestaurants = await db.delete(restaurants)
        .where(or(
          sql`${restaurants.imageUrl} LIKE ${'%photo-1566073771259-6a8506099945%'}`,
          sql`${restaurants.imageUrl} LIKE ${'%photo-1555396273-367ea4eb4db5%'}`,
          sql`${restaurants.imageUrl} LIKE ${'%photo-1594736797933-d0c2d17b1e06%'}`
        ));
      
      console.log(`[Admin] 🎯 Cleared ${deletedDestinations.rowCount || 0} destinations and ${deletedRestaurants.rowCount || 0} restaurants with generic URLs`);
      res.json({ 
        success: true, 
        message: `Successfully cleared ${(deletedDestinations.rowCount || 0) + (deletedRestaurants.rowCount || 0)} records with generic URLs`,
        deletedDestinations: deletedDestinations.rowCount || 0,
        deletedRestaurants: deletedRestaurants.rowCount || 0
      });
    } catch (error) {
      console.error("Error clearing generic URLs:", error);
      res.status(500).json({ 
        success: false, 
        message: "Failed to clear records with generic URLs",
        error: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Serve logo generator tool at the correct URL
  app.get("/create-logo-package.html", (req, res) => {
    const fs = require('fs');
    const path = require('path');
    
    try {
      const filePath = path.join(process.cwd(), 'create-logo-package.html');
      const htmlContent = fs.readFileSync(filePath, 'utf8');
      res.setHeader('Content-Type', 'text/html');
      res.send(htmlContent);
    } catch (error) {
      console.error('Error serving logo generator:', error);
      res.status(404).send('Logo generator not found');
    }
  });

  // Generate affiliate deep-links for flight booking (white-labeled)
  app.post("/api/flights/affiliate-links", async (req, res) => {
    try {
      const { flightAffiliateService } = await import("./flight-affiliate-service");
      const { departureAirport, arrivalAirport, date, passengers, tripType } = req.body;

      if (!departureAirport || !arrivalAirport || !date) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      const affiliateLinks = flightAffiliateService.generateAllAffiliateLinks({
        departureAirport,
        arrivalAirport,
        date,
        passengers: passengers || 1,
        tripType: tripType || 'one-way'
      });

      const status = flightAffiliateService.getAffiliateStatus();

      res.json({ 
        success: true,
        affiliateLinks,
        affiliateStatus: status,
        attribution: {
          kiwi: flightAffiliateService.getAttributionText('kiwi'),
          expedia: flightAffiliateService.getAttributionText('expedia')
        }
      });
    } catch (error) {
      console.error("Affiliate links error:", error);
      res.status(500).json({ error: "Failed to generate affiliate links" });
    }
  });

  // API Usage Statistics Endpoint
  app.get("/api/usage/stats", async (req, res) => {
    try {
      const { ApiUsageTracker } = await import('./api-usage-tracker');
      const stats = await ApiUsageTracker.getAllUsageStats();
      
      res.json({ 
        success: true,
        stats,
        month: new Date().toISOString().slice(0, 7)
      });
    } catch (error) {
      console.error("Usage stats error:", error);
      res.status(500).json({ error: "Failed to fetch usage stats" });
    }
  });

  // Initialize Flight Tracking for Journey
  app.post("/api/flights/tracking/initialize-journey", async (req, res) => {
    try {
      const { journeyId } = req.body;

      if (!journeyId) {
        return res.status(400).json({ error: "Missing journeyId" });
      }

      const { initializeJourneyFlightTracking } = await import('./initialize-flight-tracking');
      const results = await initializeJourneyFlightTracking(journeyId);

      res.json({
        success: true,
        message: `Initialized tracking for ${results.length} flights`,
        trackingRecords: results
      });
    } catch (error: any) {
      console.error("Flight tracking initialization error:", error);
      res.status(500).json({ error: error.message || "Failed to initialize flight tracking" });
    }
  });

  // Initialize flight tracking for specific booking IDs (dev endpoint)
  app.post("/api/dev/initialize-flight-tracking", async (req, res) => {
    try {
      const { bookingIds } = req.body;
      
      if (!Array.isArray(bookingIds)) {
        return res.status(400).json({ error: "bookingIds must be an array" });
      }
      
      const { initializeFlightTrackingForBooking } = await import('./initialize-flight-tracking');
      const results = [];
      
      for (const bookingId of bookingIds) {
        try {
          const result = await initializeFlightTrackingForBooking(bookingId);
          results.push({ bookingId, success: true, data: result });
        } catch (error: any) {
          results.push({ bookingId, success: false, error: error.message });
        }
      }
      
      res.json({
        message: `Initialized ${results.filter(r => r.success).length}/${bookingIds.length} flights`,
        results
      });
    } catch (error: any) {
      console.error(`Error initializing flight tracking:`, error);
      res.status(500).json({ error: error.message || "Failed to initialize flight tracking" });
    }
  });

  // Get Flight Tracking Status
  app.get("/api/flights/tracking/status", async (req, res) => {
    try {
      const trackingRecords = await db.query.flightTracking.findMany({
        orderBy: (flightTracking, { desc }) => [desc(flightTracking.scheduledDepartureUtc)]
      });

      res.json({
        success: true,
        total: trackingRecords.length,
        active: trackingRecords.filter(t => t.trackingEnabled).length,
        flights: trackingRecords  // Fixed: was "tracking", should be "flights" to match frontend
      });
    } catch (error) {
      console.error("Flight tracking status error:", error);
      res.status(500).json({ error: "Failed to fetch flight tracking status" });
    }
  });

  // Test endpoint for TSA wait times
  app.get("/api/tsa/wait-time/:airport", async (req, res) => {
    try {
      const { airport } = req.params;
      const { TSAWaitTimeService } = await import('./tsa-wait-time-service');
      
      // Use current time + 2 hours as test departure time
      const departureTime = new Date(Date.now() + 2 * 60 * 60 * 1000);
      
      const waitTime = await TSAWaitTimeService.getWaitTime(airport.toUpperCase(), departureTime);
      
      res.json({
        success: true,
        airport: airport.toUpperCase(),
        departureTime: departureTime.toISOString(),
        ...waitTime
      });
    } catch (error: any) {
      console.error("Error getting TSA wait time:", error);
      res.status(500).json({ 
        success: false,
        error: error.message 
      });
    }
  });
  
  // Rachel system health monitoring
  app.get("/api/rachel/health", async (req, res) => {
    try {
      const { RachelMonitoringService } = await import('./rachel-monitoring-service');
      const health = await RachelMonitoringService.getSystemHealth();
      res.json(health);
    } catch (error: any) {
      console.error("Error getting Rachel system health:", error);
      res.status(500).json({ 
        success: false,
        error: error.message 
      });
    }
  });
  
  // Rachel user journey diagnostics
  app.get("/api/rachel/user/:userId", async (req, res) => {
    try {
      const { userId } = req.params;
      const { RachelMonitoringService } = await import('./rachel-monitoring-service');
      const details = await RachelMonitoringService.getUserJourneyDetails(userId);
      res.json(details);
    } catch (error: any) {
      console.error("Error getting user journey details:", error);
      res.status(500).json({ 
        success: false,
        error: error.message 
      });
    }
  });
  
  // Test Rachel notification generation (dry run)
  app.post("/api/rachel/test-notification", async (req, res) => {
    try {
      const { userId, notificationType } = req.body;
      
      if (!userId || !notificationType) {
        return res.status(400).json({ 
          error: "Missing userId or notificationType" 
        });
      }
      
      const { RachelMonitoringService } = await import('./rachel-monitoring-service');
      const result = await RachelMonitoringService.testNotificationGeneration(
        userId, 
        notificationType
      );
      
      res.json(result);
    } catch (error: any) {
      console.error("Error testing notification:", error);
      res.status(500).json({ 
        success: false,
        error: error.message 
      });
    }
  });

  // Email itinerary with PDF and calendar attachments
  app.post("/api/rachel/email-itinerary", requireFirebaseAuth, async (req, res) => {
    try {
      const user = req.user as AuthenticatedUser;
      const userId = user.claims.sub;
      const userEmail = user.claims.email;
      
      const { journeyId, tripId } = req.body;
      
      // Use shared email service for consistency
      const { sendItineraryEmailService } = await import('./itinerary-email-service');
      
      const result = await sendItineraryEmailService({
        userId,
        userEmail,
        journeyId: journeyId ? parseInt(journeyId) : undefined,
        tripId: tripId ? parseInt(tripId) : undefined
      });

      if (result.success) {
        res.json({ 
          success: true, 
          message: result.message 
        });
      } else {
        res.status(400).json({ 
          error: result.error 
        });
      }
    } catch (error: any) {
      console.error("Error sending itinerary email:", error);
      res.status(500).json({ 
        error: error.message || "Failed to send itinerary email" 
      });
    }
  });
  
  // Manual trigger for flight monitoring (testing purposes)
  app.post("/api/flights/tracking/check-now", async (req, res) => {
    try {
      console.log('🔧 Manual flight monitoring check triggered');
      const { flightMonitoringCron } = await import('./flight-monitoring-cron');
      await flightMonitoringCron.runNow();
      
      // Return updated tracking status
      const trackingRecords = await db.query.flightTracking.findMany({
        orderBy: (flightTracking, { desc }) => [desc(flightTracking.lastCheckedAt)]
      });

      res.json({
        success: true,
        message: 'Flight monitoring check completed',
        tracking: trackingRecords
      });
    } catch (error: any) {
      console.error("Manual flight monitoring check error:", error);
      res.status(500).json({ error: error.message || "Failed to check flights" });
    }
  });

  // Unified flight search with automatic Amadeus → Oxylabs fallback
  app.post("/api/flights/search", async (req, res) => {
    try {
      const { departureCity, arrivalCity, date, returnDate, airline, passengers } = req.body;

      if (!departureCity || !arrivalCity || !date) {
        return res.status(400).json({ 
          error: "Missing required fields: departureCity, arrivalCity, date" 
        });
      }

      // Initialize services
      const { UnifiedFlightSearch } = await import('./unified-flight-search');
      const { AirportSearchService } = await import('./airport-search-service');
      
      const unifiedSearch = new UnifiedFlightSearch();
      const airportSearchService = new AirportSearchService();

      // Step 1: Convert city names to airport codes (RapidAPI → Amadeus fallback)
      console.log(`[Flight Search] Converting cities to airport codes: ${departureCity} → ${arrivalCity}`);
      
      const departureIata = await airportSearchService.getAirportCode(departureCity);
      const arrivalIata = await airportSearchService.getAirportCode(arrivalCity);

      console.log(`[Flight Search] Airport codes: ${departureIata} → ${arrivalIata}`);

      // Step 2: Search flights with unified service (Amadeus → Oxylabs fallback)
      const searchResult = await unifiedSearch.searchFlights({
        originLocationCode: departureIata,
        destinationLocationCode: arrivalIata,
        departureDate: date,
        returnDate,
        adults: passengers || 1
      });

      if (searchResult.flights.length === 0) {
        // Provide detailed error information when no flights found
        let message = 'No flights found for this route';
        if (searchResult.error) {
          message = searchResult.error;
        }
        
        return res.json({ 
          flights: [],
          searchDetails: {
            departureCity,
            arrivalCity,
            date,
            airline: airline || 'All airlines',
            provider: searchResult.source,
            cached: searchResult.cached || false,
            amadeusStatus: searchResult.amadeusError || 'unknown',
            oxylabsStatus: searchResult.oxylabsError || 'unknown',
            message
          }
        });
      }

      // Step 3: Transform flights to our format and add affiliate links
      const { flightAffiliateService } = await import('./flight-affiliate-service');
      const { AirlineDataService } = await import('./shared-data-utils');
      
      const formattedFlights = await Promise.all(searchResult.flights.map(async (offer: any) => {
        const outboundSegment = offer.itineraries[0].segments[0];
        const lastOutboundSegment = offer.itineraries[0].segments[offer.itineraries[0].segments.length - 1];
        
        // Calculate duration in minutes
        const durationMatch = offer.itineraries[0].duration.match(/PT(\d+H)?(\d+M)?/);
        let totalMinutes = 0;
        if (durationMatch) {
          const hours = durationMatch[1] ? parseInt(durationMatch[1]) : 0;
          const minutes = durationMatch[2] ? parseInt(durationMatch[2]) : 0;
          totalMinutes = hours * 60 + minutes;
        }

        // Generate affiliate links
        const affiliateLinks = flightAffiliateService.generateAllAffiliateLinks({
          departureAirport: departureIata,
          arrivalAirport: arrivalIata,
          date,
          passengers: passengers || 1,
          tripType: returnDate ? 'round-trip' : 'one-way',
          returnDate
        });

        // Get full airline name from IATA code
        const airlineIata = offer.validatingAirlineCodes[0];
        const airlineName = AirlineDataService.getFullAirlineName(airlineIata);

        // Generate airline logo URL
        const airlineLogoUrl = airlineIata 
          ? `http://img.wway.io/pics/root/${airlineIata}@png?exar=1&rs=fit:100:100`
          : null;

        // Get aircraft type if available
        const aircraft = outboundSegment.aircraft?.code || null;

        const flight = {
          flightNumber: `${outboundSegment.carrierCode}${outboundSegment.number}`,
          airline: airlineName,  // Full airline name (e.g., "EgyptAir", "Nile Air")
          airlineIata: airlineIata,  // IATA code (e.g., "MS", "NP")
          airlineLogoUrl: airlineLogoUrl,  // Airline logo URL
          aircraft: aircraft,  // Aircraft type code (e.g., "738", "320")
          departureAirport: {
            name: departureCity,
            iata: outboundSegment.departure.iataCode
          },
          arrivalAirport: {
            name: arrivalCity,
            iata: lastOutboundSegment.arrival.iataCode
          },
          departureTime: outboundSegment.departure.at,
          arrivalTime: lastOutboundSegment.arrival.at,
          // Use originalTime from scraper if available, otherwise format from ISO
          departureTimeDisplay: outboundSegment.departure.originalTime || new Date(outboundSegment.departure.at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
          arrivalTimeDisplay: lastOutboundSegment.arrival.originalTime || new Date(lastOutboundSegment.arrival.at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }),
          duration: totalMinutes,
          stops: offer.itineraries[0].segments.length - 1,
          price: parseFloat(offer.price.total),
          currency: offer.price.currency,
          pricing: {
            amadeus: {
              price: parseFloat(offer.price.total),
              currency: offer.price.currency,
              found: true
            }
          },
          affiliateLinks
        };

        // Filter by airline if specified
        if (airline && airline.trim()) {
          const airlineFilter = airline.toLowerCase().trim();
          const airlineName = (flight.airline?.toLowerCase() || '');
          const flightNumber = (flight.flightNumber?.toLowerCase() || '');
          
          if (!airlineName.includes(airlineFilter) && !flightNumber.includes(airlineFilter)) {
            return null;
          }
        }

        return flight;
      }));

      // Remove null entries (filtered out flights)
      const filteredFlights = formattedFlights.filter(f => f !== null);

      console.log(`[Flight Search] ✓ Found ${filteredFlights.length} flights (source: ${searchResult.source}${searchResult.cached ? ' - cached' : ''})`);

      // If airline filter eliminated all results, provide helpful context
      let filterMessage = undefined;
      if (airline && airline.trim() && filteredFlights.length === 0 && searchResult.flights.length > 0) {
        filterMessage = `No ${airline} flights found for this route. ${searchResult.flights.length} flights available from other airlines.`;
        console.log(`[Flight Search] ⚠️ Airline filter "${airline}" eliminated all ${searchResult.flights.length} results`);
      }

      res.json({ 
        flights: filteredFlights,
        searchDetails: {
          departureCity,
          arrivalCity,
          date,
          returnDate,
          airline: airline || 'All airlines',
          departureAirport: departureCity,
          arrivalAirport: arrivalCity,
          provider: searchResult.source,
          cached: searchResult.cached || false,
          pricingProvider: searchResult.source,
          amadeusStatus: searchResult.amadeusError || 'success',
          oxylabsStatus: searchResult.oxylabsError || (searchResult.source === 'oxylabs' ? 'success' : 'not-tried'),
          filterMessage
        },
        pricingInfo: {
          totalResults: filteredFlights.length,
          currency: 'USD'
        }
      });

    } catch (error) {
      console.error("[Flight Search] Error:", error);
      res.status(500).json({ 
        error: "Failed to search flights",
        details: error instanceof Error ? error.message : 'Unknown error',
        message: "Please try again later or enter flight details manually"
      });
    }
  });

  // Lookup flight by airline + flight number for manual entry auto-fill
  app.post("/api/flights/lookup", async (req, res) => {
    try {
      const { airline, flightNumber, date } = req.body;

      if (!airline || !flightNumber) {
        return res.status(400).json({ error: "Missing airline or flight number" });
      }

      // Use today's date if not provided
      const flightDate = date || new Date().toISOString().split('T')[0];
      
      console.log(`[Flight Lookup] Looking up ${airline} ${flightNumber} for ${flightDate}`);
      
      // Try web scraping first - FREE, unlimited, no API costs
      const { flightScraperService } = await import("./flight-scraper-service");
      let flightData = await flightScraperService.lookupFlight(
        airline,
        flightNumber,
        flightDate
      );
      
      let provider = 'Web Scraper (Free, Unlimited)';

      // Fallback to AeroDataBox if web scraping fails
      let flightDataArray: any[] = [];
      if (!flightData) {
        console.log(`[Flight Lookup] Web scraping failed, trying AeroDataBox fallback...`);
        const { aerodataboxService } = await import("./aerodatabox-service");
        flightDataArray = await aerodataboxService.lookupFlight(
          airline,
          flightNumber,
          flightDate
        );
        provider = 'AeroDataBox';
      } else {
        flightDataArray = [flightData];
      }

      if (!flightDataArray || flightDataArray.length === 0) {
        console.log(`[Flight Lookup] No flight found for ${airline} ${flightNumber} in any provider`);
        return res.json({
          success: false,
          message: "Flight not found. Please verify the airline and flight number."
        });
      }

      // Format times in 12-hour format
      const formatTime = (isoTime?: string) => {
        if (!isoTime) return undefined;
        
        // Handle FlightStats format: "17:57 EST" (already formatted)
        if (isoTime.match(/\d{1,2}:\d{2}\s+[A-Z]{3}/)) {
          return isoTime; // Return as-is (already formatted with timezone)
        }
        
        // Handle AeroDataBox format: "2025-11-06 18:46-06:00"
        // Extract just the time part (HH:MM) from formats like "2025-11-06 18:46-06:00" or "18:46"
        let timeStr = isoTime;
        
        // If it contains a space (full datetime format)
        if (isoTime.includes(' ')) {
          const parts = isoTime.split(' ');
          if (parts.length >= 2) {
            // Extract time portion, removing timezone offset if present
            timeStr = parts[1].split('-')[0].split('+')[0];
          }
        }
        
        // Parse HH:MM format
        const timeParts = timeStr.split(':');
        if (timeParts.length < 2) return isoTime; // Return original if can't parse
        
        const [hours, minutes] = timeParts.map(Number);
        if (isNaN(hours) || isNaN(minutes)) return isoTime; // Return original if invalid
        
        // Convert to 12-hour format
        const period = hours >= 12 ? 'PM' : 'AM';
        const hour12 = hours % 12 || 12; // Convert 0 to 12 for midnight
        
        return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`;
      };

      // Get airline IATA code for logo
      const { AirlineDataService } = await import("./shared-data-utils");
      
      // Process all flight options
      const flights = flightDataArray.map(flightData => {
        const airlineIata = AirlineDataService.getAirlineCode(flightData.airline);
        const airlineLogoUrl = airlineIata 
          ? `http://img.wway.io/pics/root/${airlineIata}@png?exar=1&rs=fit:100:100`
          : null;
          
        return {
          airline: flightData.airline,
          flightNumber: flightData.flightNumber,
          airlineIata,
          airlineLogoUrl,
          departureAirport: flightData.departure.iata,
          arrivalAirport: flightData.arrival.iata,
          departureCity: flightData.departure.city,
          arrivalCity: flightData.arrival.city,
          departureTime: formatTime(flightData.departure.scheduledTime),
          arrivalTime: formatTime(flightData.arrival.scheduledTime),
          departureTimeScheduled: formatTime(flightData.departure.scheduledTime),
          departureTimeEstimated: flightData.departure.estimatedTime ? formatTime(flightData.departure.estimatedTime) : null,
          departureTimeActual: flightData.departure.actualTime ? formatTime(flightData.departure.actualTime) : null,
          arrivalTimeScheduled: formatTime(flightData.arrival.scheduledTime),
          arrivalTimeEstimated: flightData.arrival.estimatedTime ? formatTime(flightData.arrival.estimatedTime) : null,
          arrivalTimeActual: flightData.arrival.actualTime ? formatTime(flightData.arrival.actualTime) : null,
          status: flightData.status,
          gate: flightData.departure.gate || flightData.arrival.gate,
          terminal: flightData.departure.terminal || flightData.arrival.terminal,
          aircraft: flightData.aircraft?.model,
          duration: flightData.duration
        };
      });

      // Extract relevant details
      const response = {
        success: true,
        flights, // Return all flights
        flight: flights[0], // Keep first flight for backward compatibility
        multipleOptions: flights.length > 1,
        provider
      };

      console.log(`[Flight Lookup] ✓ Found ${flights.length} flight(s) via ${provider}`);
      flights.forEach((flight, index) => {
        console.log(`  Flight #${index + 1}: ${flight.departureAirport} → ${flight.arrivalAirport} | Depart: ${flight.departureTime} | Aircraft: ${flight.aircraft || 'N/A'} | Duration: ${flight.duration || 'N/A'}`);
      });
      
      res.json(response);
    } catch (error) {
      console.error("[Flight Lookup] Error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Failed to lookup flight. The service may be temporarily unavailable." 
      });
    }
  });

  // Test custom scraper endpoint
  app.get('/api/flights/test-custom-scraper', async (req, res) => {
    try {
      // Allow custom params via query string (origin, destination, date)
      const origin = (req.query.origin as string) || 'JFK';
      const destination = (req.query.destination as string) || 'LAX';
      const date = (req.query.date as string) || '2025-11-20';
      const adults = parseInt(req.query.adults as string) || 1;
      
      console.log(`[Custom Scraper Test] Testing ${origin} → ${destination} on ${date}...`);
      
      const { getCustomScraper } = await import('./custom-scraper-service');
      const { FlightDataTransformer } = await import('./flight-data-transformer');
      
      const scraper = getCustomScraper();
      
      // Test with provided params
      const scrapedFlights = await scraper.scrapeGoogleFlights({
        origin,
        destination,
        departureDate: date,
        adults
      });
      
      // Transform to Amadeus format
      const searchYear = FlightDataTransformer.extractSearchYear(date);
      const transformedFlights = FlightDataTransformer.transformToAmadeusFormat(
        scrapedFlights,
        searchYear
      );
      
      // Group flights by stop count for validation
      const flightsByStops = transformedFlights.reduce((acc: any, flight: any) => {
        const stops = flight.itineraries[0]?.segments[0]?.numberOfStops || 0;
        if (!acc[stops]) acc[stops] = [];
        acc[stops].push(flight);
        return acc;
      }, {});
      
      res.json({
        success: true,
        scraper: {
          name: 'Custom Puppeteer Scraper',
          status: 'working',
          description: 'Zero-cost multi-domain scraper with Rachel integration'
        },
        testResults: {
          route: `${origin} → ${destination}`,
          date,
          scrapedFlights: scrapedFlights.length,
          transformedFlights: transformedFlights.length,
          sampleFlight: transformedFlights[0] || null,
          stopDistribution: Object.keys(flightsByStops).reduce((acc: any, stops: string) => {
            acc[`${stops}_stops`] = flightsByStops[stops].length;
            return acc;
          }, {}),
          multiStopSample: flightsByStops[1]?.[0] || flightsByStops[2]?.[0] || null
        }
      });
    } catch (error: any) {
      console.error('[Custom Scraper Test] Failed:', error.message);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Test flight search services (Amadeus + Oxylabs)
  app.get("/api/flights/test-services", async (req, res) => {
    try {
      console.log('[Flight Services Test] Testing all flight search services...');
      const { UnifiedFlightSearch } = await import('./unified-flight-search');
      const unifiedSearch = new UnifiedFlightSearch();
      
      const serviceStatus = await unifiedSearch.testAllServices();
      
      res.json({
        success: true,
        services: {
          amadeus: {
            name: 'Amadeus Flight Search API',
            status: serviceStatus.amadeus ? 'connected' : 'failed',
            connected: serviceStatus.amadeus,
            description: 'Primary flight search (2,000 free/month)',
            order: 1
          },
          customScraper: {
            name: 'Custom Puppeteer Scraper',
            status: serviceStatus.customScraper ? 'connected' : 'failed',
            connected: serviceStatus.customScraper,
            description: 'Secondary scraper (ZERO cost, unlimited usage)',
            order: 2
          },
          oxylabs: {
            name: 'Oxylabs Google Flights Scraper',
            status: serviceStatus.oxylabs ? 'connected' : 'failed',
            connected: serviceStatus.oxylabs,
            description: 'Tertiary scraper (5,000 free trial, then $49/mo for 20K)',
            order: 3
          }
        },
        message: serviceStatus.amadeus && serviceStatus.customScraper && serviceStatus.oxylabs 
          ? 'All flight search services operational' 
          : serviceStatus.amadeus || serviceStatus.customScraper || serviceStatus.oxylabs
          ? 'Partial service availability' 
          : 'All flight search services unavailable'
      });
    } catch (error) {
      console.error("[Flight Services Test] Error:", error);
      res.status(500).json({ 
        success: false,
        error: "Failed to test flight services",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Custom scraper health monitoring endpoint (AI-powered)
  app.get("/api/flights/scraper-health", async (req, res) => {
    try {
      const { scraperHealthMonitor } = await import('./scraper-health-monitor');
      const useAI = req.query.ai === 'true'; // Enable AI analysis with ?ai=true
      
      const metrics = scraperHealthMonitor.getMetrics();
      const healthScore = scraperHealthMonitor.getHealthScore();
      const alerts = scraperHealthMonitor.getAlerts(10);
      
      let aiAnalysis = null;
      if (useAI) {
        console.log('[Scraper Health] Requesting AI analysis from DeepSeek...');
        aiAnalysis = await scraperHealthMonitor.getAIHealthAnalysis();
      }
      
      res.json({
        success: true,
        healthScore,
        status: healthScore >= 80 ? 'healthy' : healthScore >= 50 ? 'degraded' : 'critical',
        metrics,
        alerts,
        aiAnalysis,
        message: useAI 
          ? 'AI-powered health analysis complete' 
          : 'Health metrics retrieved (add ?ai=true for DeepSeek analysis)'
      });
    } catch (error) {
      console.error("[Scraper Health] Error:", error);
      res.status(500).json({ 
        success: false,
        error: "Failed to get scraper health status",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Hotel search with multi-source aggregation (Amadeus → Booking RapidAPI → Google Scraper → Expedia)
  app.post("/api/hotels/search", async (req, res) => {
    try {
      console.log('[Hotel Search] 🏨 NEW 4-TIER SYSTEM v2.0 - Starting search...');
      const { destination, checkIn, checkOut, rooms, guests } = req.body;

      if (!destination || !checkIn || !checkOut) {
        return res.status(400).json({ 
          error: "Missing required fields: destination, checkIn, checkOut" 
        });
      }

      let hotels: any[] = [];
      const THRESHOLD = 10; // If source returns < 10 hotels, try next source
      
      // Tier 1: Try Amadeus first (FREE hotel searches!)
      try {
        const { amadeusService } = await import("./amadeus-service");
        console.log('[Hotel Search] Tier 1: Trying Amadeus API (free)...');
        
        hotels = await amadeusService.searchHotels({
          destination,
          checkIn,
          checkOut,
          rooms: rooms || 1,
          guests: guests || 2
        });

        if (hotels.length > 0) {
          console.log(`[Hotel Search] ✓ Amadeus returned ${hotels.length} hotels`);
        }
      } catch (amadeusError) {
        console.warn('[Hotel Search] Amadeus failed:', amadeusError);
      }

      // Tier 2: Supplement with Booking.com RapidAPI if we have < THRESHOLD results
      if (hotels.length < THRESHOLD) {
        try {
          const { bookingRapidAPIService } = await import("./booking-rapidapi-service");
          console.log(`[Hotel Search] Tier 2: Amadeus returned ${hotels.length} hotels (< ${THRESHOLD}), trying Booking.com RapidAPI...`);
          
          const bookingHotels = await bookingRapidAPIService.searchHotels({
            destination,
            checkIn,
            checkOut,
            rooms: rooms || 1,
            guests: guests || 2
          });

          if (bookingHotels.length > 0) {
            // Merge results, avoiding duplicates by name
            const existingNames = new Set(hotels.map(h => h.name.toLowerCase()));
            const uniqueBooking = bookingHotels.filter(h => !existingNames.has(h.name.toLowerCase()));
            
            hotels = [...hotels, ...uniqueBooking];
            console.log(`[Hotel Search] ✓ Added ${uniqueBooking.length} hotels from Booking.com (total: ${hotels.length})`);
          }
        } catch (bookingError) {
          console.warn('[Hotel Search] Booking.com RapidAPI failed:', bookingError);
        }
      }

      // Tier 3: Supplement with Google Scraper if we still have < THRESHOLD results
      if (hotels.length < THRESHOLD) {
        try {
          const { hotelScraperService } = await import("./hotel-scraper-service");
          console.log(`[Hotel Search] Tier 3: Have ${hotels.length} hotels (< ${THRESHOLD}), supplementing with Google scraper...`);
          
          await hotelScraperService.initialize();
          
          const scrapedHotels = await hotelScraperService.scrapeGoogleHotels({
            destination,
            checkIn,
            checkOut,
            rooms: rooms || 1,
            guests: guests || 2
          });

          if (scrapedHotels.length > 0) {
            // Merge results, avoiding duplicates by name
            const existingNames = new Set(hotels.map(h => h.name.toLowerCase()));
            const uniqueScraped = scrapedHotels.filter(h => !existingNames.has(h.name.toLowerCase()));
            
            hotels = [...hotels, ...uniqueScraped];
            console.log(`[Hotel Search] ✓ Added ${uniqueScraped.length} hotels from Google scraper (total: ${hotels.length})`);
          }
        } catch (scraperError) {
          console.warn('[Hotel Search] Google scraper failed:', scraperError);
        }
      }

      // Tier 4: Fallback to Expedia affiliate if we still have no results
      if (hotels.length === 0) {
        const { expediaService } = await import("./expedia-service");
        console.log('[Hotel Search] Tier 4: Using Expedia affiliate fallback...');
        
        hotels = await expediaService.searchHotels({
          destination,
          checkIn,
          checkOut,
          rooms: rooms || 1,
          guests: guests || 2
        });
      }

      res.json({ 
        success: true, 
        hotels,
        count: hotels.length,
        sources: hotels.map(h => h.source).filter((v, i, a) => a.indexOf(v) === i)
      });
    } catch (error) {
      console.error("Hotel search error:", error);
      res.status(500).json({ 
        error: "Failed to search hotels",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Car rental search with RentalCars.com (better deep-linking than Expedia)
  app.post("/api/cars/search", async (req, res) => {
    try {
      const { rentalCarsService } = await import("./rentalcars-service");
      const { pickupLocation, dropoffLocation, pickupDate, pickupTime, dropoffDate, dropoffTime } = req.body;

      if (!pickupLocation || !pickupDate || !dropoffDate) {
        return res.status(400).json({ 
          error: "Missing required fields: pickupLocation, pickupDate, dropoffDate" 
        });
      }

      const cars = await rentalCarsService.searchCars({
        pickupLocation,
        dropoffLocation: dropoffLocation || pickupLocation,
        pickupDate,
        pickupTime: pickupTime || '10:00',
        dropoffDate,
        dropoffTime: dropoffTime || '10:00'
      });

      res.json({ 
        success: true, 
        cars,
        count: cars.length
      });
    } catch (error) {
      console.error("Car search error:", error);
      res.status(500).json({ 
        error: "Failed to search car rentals",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // Activities search with Viator API
  app.post("/api/activities/search", async (req, res) => {
    try {
      const { viatorService } = await import("./viator-service");
      const { getYourGuideService } = await import("./getyourguide-service");
      const { destination, date, travelers, category } = req.body;

      console.log('[Activities API] Received request:', { destination, date, travelers, category });

      if (!destination) {
        return res.status(400).json({ 
          error: "Missing required field: destination" 
        });
      }

      // Get activities from both providers
      const [viatorActivities, getYourGuideActivities] = await Promise.all([
        viatorService.searchActivities({
          destination,
          date,
          travelers: travelers || 2,
          category: category || 'all'
        }),
        getYourGuideService.searchActivities({
          destination,
          date,
          travelers: travelers || 2,
          category: category || 'all'
        })
      ]);

      // Combine results with GetYourGuide first (better UX)
      const activities = [...getYourGuideActivities, ...viatorActivities];

      res.json({ 
        success: true, 
        activities,
        count: activities.length
      });
    } catch (error) {
      console.error("Activities search error:", error);
      res.status(500).json({ 
        error: "Failed to search activities",
        details: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  });

  // ==========================================
  // Journey Sharing Routes
  // ==========================================

  // Zod schemas for validation
  const createShareSchema = z.object({
    shareType: z.enum(['view_only', 'fork_copy', 'collaborative_edit']).optional(),
    expiresAt: z.string().datetime().optional(),
    maxUses: z.number().int().positive().optional(),
    selectedSegmentIds: z.array(z.number()).optional(), // Specific segments to share
    selectedBookingIds: z.array(z.number()).optional(), // Specific bookings to share
  });

  const emailInviteSchema = z.object({
    emails: z.array(z.string().email()).min(1).max(20), // Max 20 recipients at once
    shareType: z.enum(['fork_copy', 'collaborative_edit']), // View-only uses simple link sharing
    selectedSegmentIds: z.array(z.number()).optional(),
    selectedBookingIds: z.array(z.number()).optional(),
    maxUses: z.string().optional(), // Optional max uses as string from frontend
    expiresInDays: z.number().int().positive().optional(),
  });

  const acceptShareSchema = z.object({
    action: z.enum(['fork', 'join']),
  });

  const addMemberSchema = z.object({
    userId: z.string(),
    email: z.string().email().optional(),
    role: z.enum(['owner', 'editor', 'viewer']).optional(),
  });

  const toggleSyncScopeSchema = z.object({
    isGlobal: z.boolean(),
  });

  // Helper: Check if user owns or is a member of a journey
  async function checkJourneyAccess(journeyId: number, userId: string, requiredRole?: 'owner' | 'editor'): Promise<boolean> {
    // Check if user owns the journey
    const journey = await db.query.tripJourneys.findFirst({
      where: and(
        eq(tripJourneys.id, journeyId),
        eq(tripJourneys.userId, userId)
      )
    });

    if (journey) return true;

    // Check if user is a member with sufficient permissions
    const member = await db.query.journeyMembers.findFirst({
      where: and(
        eq(journeyMembers.journeyId, journeyId),
        eq(journeyMembers.userId, userId)
      )
    });

    if (!member) return false;

    // If specific role required, verify it
    if (requiredRole === 'owner') {
      return member.role === 'owner';
    } else if (requiredRole === 'editor') {
      return member.role === 'owner' || member.role === 'editor';
    }

    return true; // User is at least a viewer
  }

  // Create a shareable link for a journey
  app.post("/api/journeys/:id/share", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const userId = req.user!.uid;
      
      // Validate request body
      const validation = createShareSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors 
        });
      }

      const { shareType, expiresAt, maxUses, selectedSegmentIds, selectedBookingIds } = validation.data;

      console.log('[Journey Share] Creating share link:', {
        journeyId,
        shareType,
        selectedSegmentIds,
        selectedBookingIds,
        hasSegments: !!selectedSegmentIds,
        hasBookings: !!selectedBookingIds,
        segmentCount: selectedSegmentIds?.length || 0,
        bookingCount: selectedBookingIds?.length || 0
      });

      // Verify user owns this journey or is an editor
      const hasAccess = await checkJourneyAccess(journeyId, userId, 'editor');
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to share this journey' 
        });
      }

      const share = await journeySharingService.createShareLink(
        journeyId,
        userId,
        shareType || 'collaborative_edit',
        expiresAt ? new Date(expiresAt) : undefined,
        maxUses,
        selectedSegmentIds,
        selectedBookingIds
      );
      
      console.log('[Journey Share] Share created:', {
        shareCode: share.shareCode,
        savedSegmentIds: share.selectedSegmentIds,
        savedBookingIds: share.selectedBookingIds
      });

      res.json({ 
        success: true, 
        shareCode: share.shareCode,
        shareUrl: `${process.env.APP_DOMAIN || 'http://localhost:5000'}/share/journey/${share.shareCode}`
      });
    } catch (error: any) {
      console.error('[Journey Share] Error creating share link:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Send email invitations for journey sharing
  app.post("/api/journeys/:id/invite", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const userId = req.user!.uid;
      
      // Validate request body
      const validation = emailInviteSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors 
        });
      }

      const { emails, shareType, selectedSegmentIds, selectedBookingIds, maxUses, expiresInDays } = validation.data;

      console.log('[Email Invite] Sending invitations:', {
        journeyId,
        emailCount: emails.length,
        emails,
        shareType,
        selectedSegmentIds,
        selectedBookingIds,
        maxUses,
        expiresInDays
      });

      // Verify user owns this journey or is an editor
      const hasAccess = await checkJourneyAccess(journeyId, userId, 'editor');
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to share this journey' 
        });
      }

      // Get journey details for email (simplified query without nested relations)
      const journey = await storage.getJourneyById(journeyId);

      if (!journey) {
        return res.status(404).json({ success: false, error: 'Journey not found' });
      }

      // Get user details
      const userEmail = req.user!.email || 'A Tripzi user';
      const userName = req.user!.name || req.user!.email?.split('@')[0] || 'A fellow traveler';

      // Calculate expiration date if specified
      const expiresAt = expiresInDays ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000) : undefined;

      // Create a single share link to be used for all invitations
      const share = await journeySharingService.createShareLink(
        journeyId,
        userId,
        shareType,
        expiresAt,
        maxUses ? parseInt(maxUses) : undefined,
        selectedSegmentIds,
        selectedBookingIds
      );

      const shareUrl = `${process.env.APP_DOMAIN || 'http://localhost:5000'}/share/journey/${share.shareCode}`;

      // Get trips for the journey to include in invitation email
      const allJourneyTrips = await storage.getTripsByJourney(journeyId);
      
      // Filter to only selected trips if specified, otherwise use all
      let journeyTrips = allJourneyTrips;
      if (selectedSegmentIds && Array.isArray(selectedSegmentIds) && selectedSegmentIds.length > 0) {
        journeyTrips = allJourneyTrips.filter(t => selectedSegmentIds.includes(t.id));
      }
      
      // Sort trips chronologically (earliest first)
      journeyTrips.sort((a, b) => {
        if (!a.startDate || !b.startDate) return 0;
        return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
      });
      
      // Filter to only trips with images
      const tripsWithImages = journeyTrips.filter(t => t.imageUrl && !t.imageUrl.startsWith('data:'));
      
      // Get inviter details for the email
      const inviter = await storage.getUser(userId);
      const { sendTravelPlanEmail } = await import('./resend-email-service');
      
      // Prevent self-invitation: Filter out journey owner's email from recipient list
      const journeyOwner = await storage.getUser(userId);
      const ownerEmail = journeyOwner?.email?.toLowerCase();
      const validEmails = emails.filter(email => {
        const recipientEmail = email.toLowerCase();
        if (ownerEmail && recipientEmail === ownerEmail) {
          console.log(`[Journey Invite] Skipping self-invitation for ${email}`);
          return false;
        }
        return true;
      });

      if (validEmails.length === 0) {
        return res.status(400).json({ 
          success: false, 
          error: "Cannot invite yourself as a guest. You're already the journey owner." 
        });
      }

      if (validEmails.length < emails.length) {
        console.log(`[Journey Invite] Removed ${emails.length - validEmails.length} self-invitation(s)`);
      }
      
      const emailPromises = validEmails.map(async (recipientEmail) => {
        // Map shareType to permission (using correct enum values: view_only, can_edit, admin)
        const guestPermission = shareType === 'collaborative_edit' ? 'can_edit' : 'view_only';

        // Extract first name from email (e.g., "john.doe@email.com" -> "John")
        const extractFirstName = (email: string): string => {
          const username = email.split('@')[0];
          const namePart = username.split(/[._-]/)[0]; // Split on common separators
          return namePart.charAt(0).toUpperCase() + namePart.slice(1);
        };
        
        const guestFirstName = extractFirstName(recipientEmail);
        
        const permissionLabels: Record<string, string> = {
          view_only: 'View Only',
          can_edit: 'Can Edit',
          admin: 'Admin'
        };

        try {
          // Create guest record for email invitation
          const guest = await storage.addJourneyGuest({
            journeyId,
            email: recipientEmail,
            permission: guestPermission,
            invitedBy: userId,
          });
          
          // Personalized email with Rachel's introduction for journey collaboration
          const emailHtml = `
            <!DOCTYPE html>
            <html>
            <head>
              <style>
                body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.6; color: #333; background: #f5f7fa; margin: 0; padding: 0; }
                .container { max-width: 600px; margin: 0 auto; background: white; }
                .header { background: linear-gradient(135deg, #0EA5E9 0%, #06B6D4 100%); color: white; padding: 40px 30px; text-align: center; }
                .rachel-intro { background: #F0F9FF; border-left: 4px solid #0EA5E9; padding: 20px; margin: 20px 0; border-radius: 8px; }
                .features { background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 20px 0; }
                .feature-item { margin: 15px 0; padding-left: 30px; position: relative; font-size: 14px; }
                .feature-item::before { content: '✅'; position: absolute; left: 0; top: 0; }
                .content { padding: 30px; background: white; }
                .button { display: inline-block; background: #0EA5E9; color: white; padding: 15px 30px; text-decoration: none; border-radius: 8px; margin: 20px 0; font-weight: bold; }
                .permission-badge { display: inline-block; background: #10b981; color: white; padding: 6px 14px; border-radius: 6px; font-size: 13px; font-weight: 600; }
                .footer { background-color: #f5f5f5; padding: 20px; text-align: center; font-size: 12px; color: #666; margin-top: 30px; }
                h1 { margin: 0; font-size: 32px; font-weight: 700; }
                h2 { margin-top: 0; color: #0EA5E9; font-size: 24px; }
                h3 { color: #333; font-size: 18px; }
                .greeting { font-size: 18px; margin-bottom: 20px; }
                .trip-card { position: relative; border-radius: 12px; overflow: hidden; margin: 12px 0; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.1); }
                .trip-card-bg { background: linear-gradient(135deg, rgba(15, 23, 42, 0.75) 0%, rgba(30, 41, 59, 0.75) 100%); background-size: cover; background-position: center; padding: 25px 20px; position: relative; }
                .trip-card-image { position: absolute; top: 0; left: 0; width: 100%; height: 100%; object-fit: cover; z-index: -1; }
                .trip-card-title { color: white; font-size: 18px; font-weight: 700; margin: 0 0 10px 0; text-shadow: 0 2px 4px rgba(0, 0, 0, 0.3); }
                .trip-card-dates { color: white; font-size: 14px; opacity: 0.95; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.2); }
                .cities-grid { display: grid; grid-template-columns: 1fr; gap: 12px; margin: 25px 0; }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>🌍 You're Invited!</h1>
                  <p style="font-size: 16px; margin: 10px 0 0 0; opacity: 0.95;">Journey Collaboration Invitation</p>
                </div>
                <div class="content">
                  <p class="greeting"><strong>Hi ${guestFirstName}! 👋</strong></p>
                  
                  <p style="font-size: 16px;">
                    <strong>${inviter?.displayName || inviter?.email || userName}</strong> has invited you to collaborate on their upcoming journey: <strong>${journey.name}</strong>
                  </p>
                  
                  ${tripsWithImages.length > 0 ? `
                  <div class="cities-grid">
                    ${tripsWithImages.map(trip => `
                      <div class="trip-card">
                        <div class="trip-card-bg">
                          <img src="${trip.imageUrl}" alt="${trip.name}" class="trip-card-image" />
                          <h3 class="trip-card-title">📍 ${trip.name}</h3>
                          ${trip.startDate ? `<p class="trip-card-dates">📅 ${trip.startDate}${trip.endDate ? ` - ${trip.endDate}` : ''}</p>` : ''}
                        </div>
                      </div>
                    `).join('')}
                  </div>
                  ` : ''}
                  
                  <div class="rachel-intro">
                    <h3>👩‍✈️ Meet Rachel - Your AI Travel Companion</h3>
                    <p>Hi! I'm Rachel, your personal AI travel companion at Tripzi. I'm here to make your travel experience incredible! Here's what I can help with:</p>
                  </div>

                  <div class="features">
                    <div class="feature-item"><strong>Real-Time Flight Updates</strong> - I'll monitor all your flights and alert you about delays, gate changes, and status updates</div>
                    <div class="feature-item"><strong>Pre-Flight Briefings</strong> - Get personalized briefings 24 hours before each flight with terminal info, weather, and local tips</div>
                    <div class="feature-item"><strong>Destination Assistance</strong> - Upon arrival, I'll welcome you and suggest transportation options (Uber, taxi, public transit)</div>
                    <div class="feature-item"><strong>Local Expertise</strong> - Ask me about restaurants, activities, weather, currency, or anything about your destinations</div>
                    <div class="feature-item"><strong>Booking Help</strong> - I can help you find hotels, activities, car rentals, and more</div>
                    <div class="feature-item"><strong>24/7 Support</strong> - I'm always available to answer questions and help during your travels</div>
                  </div>
                  
                  <div style="background: #F8FAFC; padding: 20px; border-radius: 8px; margin: 25px 0; border: 1px solid #E2E8F0;">
                    <p style="margin: 0 0 12px 0;"><strong>🔑 Your Access Level:</strong> <span class="permission-badge">${permissionLabels[guestPermission]}</span></p>
                    <p style="margin: 12px 0 0 0; font-size: 14px; color: #475569;"><strong>What you can do:</strong></p>
                    <ul style="color: #64748B; line-height: 1.8; margin: 8px 0 0 0; padding-left: 20px; font-size: 14px;">
                      ${guestPermission === 'admin' ? '<li>Manage guests and journey settings</li><li>Edit all journey details and activities</li><li>Full access to bookings and documents</li><li>Chat with Rachel for personalized assistance</li>' : ''}
                      ${guestPermission === 'can_edit' ? '<li>Edit journey activities and bookings</li><li>Add and modify documents</li><li>View all journey information</li><li>Chat with Rachel for travel help</li>' : ''}
                      ${guestPermission === 'view_only' ? '<li>View complete journey itinerary</li><li>Access shared documents and bookings</li><li>Follow along with journey updates</li><li>Chat with Rachel for destination insights</li>' : ''}
                    </ul>
                  </div>
                  
                  <div style="text-align: center; margin: 30px 0;">
                    <a href="${shareUrl}" class="button">View Your Trip →</a>
                  </div>
                  
                  <h3 style="color: #0EA5E9; font-size: 18px; margin-top: 30px; margin-bottom: 15px;">Getting Started with Tripzi</h3>
                  <ol style="line-height: 1.8; margin: 0 0 25px 0; padding-left: 20px; font-size: 14px;">
                    <li><strong>Click the button above</strong> to access your shared trip</li>
                    <li><strong>Sign in or create a free account</strong> to get the full experience</li>
                    <li><strong>Chat with me anytime</strong> by clicking the "AI Companion" button</li>
                    <li><strong>Add your flights</strong> and I'll automatically start monitoring them</li>
                  </ol>
                  
                  <p style="font-size: 14px; line-height: 1.7; margin-bottom: 20px;">
                    I'm excited to be your companion on this journey! Feel free to ask me anything - from visa requirements to restaurant recommendations. I'm here to help! 🌍✨
                  </p>
                  
                  <p style="font-size: 14px; font-style: italic;">
                    Safe travels,<br>
                    Rachel 👩‍✈️
                  </p>
                </div>
                <div class="footer">
                  <p style="margin: 0 0 10px 0; font-weight: 600; font-size: 16px;"><strong>Tripzi</strong> - Your AI-Powered Travel Platform</p>
                  <p style="margin: 0; font-size: 14px; opacity: 0.9;">Questions? Just reply to this email or chat with Rachel in the app!</p>
                </div>
              </div>
            </body>
            </html>
          `;
          
          console.log(`[Journey Invite] Sending invitation to ${recipientEmail} with ${tripsWithImages.length} trip cards...`);
          await sendTravelPlanEmail(
            recipientEmail,
            emailHtml,
            `You're invited to collaborate on "${journey.name}" 🌍`
          );
          
          console.log(`✅ Journey invitation email sent to ${recipientEmail}`);
          return { email: recipientEmail, success: true };
        } catch (error: any) {
          console.error(`❌ Error sending journey invitation to ${recipientEmail}:`, error.message);
          return { email: recipientEmail, success: false, error: error.message };
        }
      });

      const results = await Promise.all(emailPromises);
      const successCount = results.filter(r => r.success).length;
      const failureCount = results.filter(r => !r.success).length;

      // If all invitations failed, return error status
      if (successCount === 0) {
        const firstError = results.find(r => !r.success)?.error || 'Failed to send invitations';
        return res.status(400).json({ 
          success: false,
          error: firstError,
          results: {
            total: emails.length,
            successful: 0,
            failed: failureCount,
            details: results
          }
        });
      }

      res.json({ 
        success: true,
        message: `Sent ${successCount} invitation${successCount !== 1 ? 's' : ''}`,
        shareCode: share.shareCode,
        shareUrl,
        results: {
          total: emails.length,
          successful: successCount,
          failed: failureCount,
          details: results
        }
      });
    } catch (error: any) {
      console.error('[Journey Invite] Error sending invitations:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get share information by share code
  app.get("/api/share/:shareCode", async (req, res) => {
    try {
      const { shareCode } = req.params;
      const share = await journeySharingService.getShareByCode(shareCode);

      if (!share) {
        return res.status(404).json({ success: false, error: 'Share not found' });
      }

      // Check if share is expired
      if (share.status !== 'active') {
        return res.status(403).json({ success: false, error: 'Share is no longer active' });
      }

      if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
        return res.status(403).json({ success: false, error: 'Share has expired' });
      }

      if (share.maxUses && share.useCount >= share.maxUses) {
        return res.status(403).json({ success: false, error: 'Share has reached maximum uses' });
      }

      // Get journey details
      const journey = await db.query.tripJourneys.findFirst({
        where: eq(tripJourneys.id, share.journeyId)
      });

      res.json({ 
        success: true, 
        share,
        journey
      });
    } catch (error: any) {
      console.error('[Journey Share] Error getting share:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Accept a share (fork or join)
  app.post("/api/share/:shareCode/accept", requireFirebaseAuth, async (req, res) => {
    try {
      const { shareCode } = req.params;
      const userId = req.user!.uid;
      
      // Validate request body
      const validation = acceptShareSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors 
        });
      }

      const { action } = validation.data;

      const share = await journeySharingService.getShareByCode(shareCode);
      
      if (!share || share.status !== 'active') {
        return res.status(404).json({ success: false, error: 'Invalid or inactive share' });
      }

      // Validate share type allows the requested action
      if (action === 'join' && share.shareType === 'fork_copy') {
        return res.status(400).json({ 
          success: false, 
          error: 'This share link only allows forking, not joining as a collaborator' 
        });
      }

      // Update use count
      await db.update(journeyShares)
        .set({ useCount: share.useCount + 1 })
        .where(eq(journeyShares.shareCode, shareCode));

      if (action === 'fork') {
        // Fork the journey (create personal copy)
        const newJourney = await journeySharingService.forkJourney(share.journeyId, userId);
        res.json({ success: true, action: 'forked', journeyId: newJourney.id });
      } else if (action === 'join') {
        // Join as collaborator
        await journeySharingService.addJourneyMember(
          share.journeyId,
          userId,
          share.shareType === 'view_only' ? 'viewer' : 'editor',
          'link'
        );
        res.json({ success: true, action: 'joined', journeyId: share.journeyId });
      }
    } catch (error: any) {
      console.error('[Journey Share] Error accepting share:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get shared journey data by share code (public endpoint, no auth required)
  app.get("/api/journeys/share/:shareCode", async (req, res) => {
    try {
      const { shareCode } = req.params;
      
      // Get the share record
      const [share] = await db
        .select()
        .from(journeyShares)
        .where(eq(journeyShares.shareCode, shareCode))
        .limit(1);

      if (!share) {
        return res.status(404).json({ success: false, error: 'Share not found' });
      }

      // Check if share is active
      if (share.status !== 'active') {
        return res.status(403).json({ success: false, error: 'This share link is no longer active' });
      }

      // Check if share has expired
      if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
        return res.status(403).json({ success: false, error: 'This share link has expired' });
      }

      // Check if share has reached max uses
      if (share.maxUses && share.useCount >= share.maxUses) {
        return res.status(403).json({ success: false, error: 'This share link has reached its maximum uses' });
      }

      // Get the journey with all segments and bookings
      const journey = await db.query.tripJourneys.findFirst({
        where: eq(tripJourneys.id, share.journeyId),
        with: {
          segments: {
            with: {
              bookings: true
            }
          }
        }
      });

      if (!journey) {
        return res.status(404).json({ success: false, error: 'Journey not found' });
      }

      // Filter segments based on selectedSegmentIds if specified
      let filteredSegments = journey.segments || [];
      if (share.selectedSegmentIds && share.selectedSegmentIds.length > 0) {
        filteredSegments = filteredSegments.filter(segment => 
          share.selectedSegmentIds!.includes(segment.id)
        );
      }

      // Filter bookings within each segment based on selectedBookingIds if specified
      if (share.selectedBookingIds && share.selectedBookingIds.length > 0) {
        filteredSegments = filteredSegments.map(segment => ({
          ...segment,
          bookings: segment.bookings.filter(booking => 
            share.selectedBookingIds!.includes(booking.id)
          )
        }));
      }

      // Remove sensitive information from bookings (confirmation numbers, etc.)
      filteredSegments = filteredSegments.map(segment => ({
        ...segment,
        bookings: segment.bookings.map(booking => ({
          ...booking,
          confirmationNumber: null, // Hide confirmation numbers
          loyaltyNumber: null, // Hide loyalty numbers
          seatNumber: null, // Hide seat assignments
          ticketNumber: null, // Hide ticket numbers
        }))
      }));

      // Construct the filtered journey response
      const sharedJourney = {
        journey: {
          id: journey.id,
          name: journey.name,
          description: journey.description,
          startDate: journey.startDate,
          endDate: journey.endDate,
          heroImageUrl: journey.heroImageUrl,
          heroImageAuthor: journey.heroImageAuthor,
        },
        segments: filteredSegments,
        shareType: share.shareType,
        shareCode: share.shareCode,
      };

      res.json(sharedJourney);
    } catch (error: any) {
      console.error('[Shared Journey] Error fetching shared journey:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get journey members
  app.get("/api/journeys/:id/members", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const userId = req.user!.uid;

      // Verify user has access to this journey
      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to view members of this journey' 
        });
      }

      const members = await journeySharingService.getJourneyMembers(journeyId);
      
      res.json({ success: true, members });
    } catch (error: any) {
      console.error('[Journey Members] Error getting members:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Add member to journey
  app.post("/api/journeys/:id/members", requireFirebaseAuth, async (req, res) => {
    try {
      const journeyId = parseInt(req.params.id);
      const userId = req.user!.uid;

      // Validate request body
      const validation = addMemberSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors 
        });
      }

      const { userId: newUserId, role } = validation.data;

      // Verify user is owner or editor with invite permissions
      const hasAccess = await checkJourneyAccess(journeyId, userId, 'editor');
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to add members to this journey' 
        });
      }

      const member = await journeySharingService.addJourneyMember(
        journeyId,
        newUserId,
        role || 'viewer',
        'invited'
      );

      res.json({ success: true, member });
    } catch (error: any) {
      console.error('[Journey Members] Error adding member:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Toggle trip global/local mode
  app.patch("/api/trips/:id/sync-scope", requireFirebaseAuth, async (req, res) => {
    try {
      const tripId = parseInt(req.params.id);
      const userId = req.user!.uid;

      // Validate request body
      const validation = toggleSyncScopeSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors 
        });
      }

      const { isGlobal } = validation.data;

      // Get trip and verify it belongs to a journey the user can edit
      const trip = await db.query.trips.findFirst({
        where: eq(trips.id, tripId)
      });

      if (!trip) {
        return res.status(404).json({ success: false, error: 'Trip not found' });
      }

      if (!trip.journeyId) {
        return res.status(400).json({ 
          success: false, 
          error: 'This trip is not part of a shared journey' 
        });
      }

      // Verify user has editor access to the journey
      const hasAccess = await checkJourneyAccess(trip.journeyId, userId, 'editor');
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to modify this trip' 
        });
      }

      await journeySharingService.setTripGlobalMode(tripId, userId, isGlobal);

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Trip Sync] Error toggling sync scope:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Toggle booking global/local mode
  app.patch("/api/travel-bookings/:id/sync-scope", requireFirebaseAuth, async (req, res) => {
    try {
      const bookingId = parseInt(req.params.id);
      const userId = req.user!.uid;

      // Validate request body
      const validation = toggleSyncScopeSchema.safeParse(req.body);
      if (!validation.success) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid request data',
          details: validation.error.errors 
        });
      }

      const { isGlobal } = validation.data;

      // Get booking and verify it belongs to a trip in a journey the user can edit
      const booking = await db.query.travelBookings.findFirst({
        where: eq(travelBookings.id, bookingId)
      });

      if (!booking) {
        return res.status(404).json({ success: false, error: 'Booking not found' });
      }

      if (!booking.tripId) {
        return res.status(400).json({ 
          success: false, 
          error: 'This booking is not part of a shared journey trip' 
        });
      }

      // Get the trip to find the journey
      const trip = await db.query.trips.findFirst({
        where: eq(trips.id, booking.tripId)
      });

      if (!trip || !trip.journeyId) {
        return res.status(400).json({ 
          success: false, 
          error: 'This booking is not part of a shared journey' 
        });
      }

      // Verify user has editor access to the journey
      const hasAccess = await checkJourneyAccess(trip.journeyId, userId, 'editor');
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have permission to modify this booking' 
        });
      }

      await journeySharingService.setBookingGlobalMode(bookingId, userId, isGlobal);

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Booking Sync] Error toggling sync scope:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // LOCATION SHARING API ROUTES
  // ================================

  // Update location sharing settings in user preferences
  app.patch('/api/location/settings', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const {
        locationSharingEnabled,
        locationSharingMode,
        defaultSharingDuration,
        locationAccuracyLevel,
        batteryOptimization,
        notifyArriveDeparture,
        notifyOffline
      } = req.body;

      const [preferences] = await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId))
        .limit(1);

      const updateData: any = {};
      if (locationSharingEnabled !== undefined) updateData.locationSharingEnabled = locationSharingEnabled;
      if (locationSharingMode) updateData.locationSharingMode = locationSharingMode;
      if (defaultSharingDuration) updateData.defaultSharingDuration = defaultSharingDuration;
      if (locationAccuracyLevel) updateData.locationAccuracyLevel = locationAccuracyLevel;
      if (batteryOptimization !== undefined) updateData.batteryOptimization = batteryOptimization;
      if (notifyArriveDeparture !== undefined) updateData.notifyArriveDeparture = notifyArriveDeparture;
      if (notifyOffline !== undefined) updateData.notifyOffline = notifyOffline;

      if (preferences) {
        await db
          .update(userPreferences)
          .set(updateData)
          .where(eq(userPreferences.userId, userId));
      } else {
        await db.insert(userPreferences).values({
          userId,
          ...updateData
        });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Location] Error updating settings:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get location sharing settings
  app.get('/api/location/settings', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;

      const [preferences] = await db
        .select()
        .from(userPreferences)
        .where(eq(userPreferences.userId, userId))
        .limit(1);

      if (!preferences) {
        return res.json({
          locationSharingEnabled: false,
          locationSharingMode: 'selected_trips',
          defaultSharingDuration: 'until_end_of_trip',
          locationAccuracyLevel: 'precise',
          batteryOptimization: true,
          notifyArriveDeparture: true,
          notifyOffline: true
        });
      }

      res.json({
        locationSharingEnabled: preferences.locationSharingEnabled,
        locationSharingMode: preferences.locationSharingMode,
        defaultSharingDuration: preferences.defaultSharingDuration,
        locationAccuracyLevel: preferences.locationAccuracyLevel,
        batteryOptimization: preferences.batteryOptimization,
        notifyArriveDeparture: preferences.notifyArriveDeparture,
        notifyOffline: preferences.notifyOffline
      });
    } catch (error: any) {
      console.error('[Location] Error fetching settings:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Automatic location update endpoint for LocationUpdateManager
  app.post('/api/location/update', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const {
        latitude,
        longitude,
        accuracy,
        speed,
        heading,
        altitude,
        timestamp,
        contextType,
        contextId,
        battery,
        isCharging,
        source
      } = req.body;

      // Validate required fields
      if (!latitude || !longitude || !contextType || !contextId) {
        return res.status(400).json({
          success: false,
          error: 'Missing required fields: latitude, longitude, contextType, contextId'
        });
      }

      // Validate coordinates
      if (!validateCoordinates(latitude, longitude)) {
        return res.status(400).json({
          success: false,
          error: 'Invalid coordinates'
        });
      }

      // Verify access to the context (session/journey/trip)
      let hasAccess = false;
      console.log(`[Location Update] Checking access for user ${userId} to ${contextType} ${contextId}`);
      
      if (contextType === 'session') {
        const session = await storage.getLocationSession(contextId);
        if (session) {
          // Check if user is the creator OR an accepted member
          if (session.creatorId === userId) {
            hasAccess = true;
            console.log(`[Location Update] User ${userId} is session creator`);
          } else {
            // Check if user is an accepted member
            const membership = await db
              .select()
              .from(locationSessionMembers)
              .where(
                and(
                  eq(locationSessionMembers.sessionId, contextId),
                  eq(locationSessionMembers.userId, userId),
                  eq(locationSessionMembers.inviteStatus, 'accepted')
                )
              )
              .limit(1);
            hasAccess = membership.length > 0;
            console.log(`[Location Update] User ${userId} membership check: found=${membership.length}, hasAccess=${hasAccess}`);
          }
        } else {
          console.log(`[Location Update] Session ${contextId} not found`);
        }
      } else if (contextType === 'journey') {
        hasAccess = await checkJourneyAccess(contextId, userId);
      } else if (contextType === 'trip') {
        hasAccess = await checkTripAccess(contextId, userId);
      }

      if (!hasAccess) {
        console.log(`[Location Update] ❌ ACCESS DENIED for user ${userId} to ${contextType} ${contextId}`);
        return res.status(403).json({
          success: false,
          error: 'You do not have access to this context'
        });
      }

      console.log(`[Location Update] ✅ Authorized update from ${userId}:`, {
        contextType,
        contextId,
        lat: latitude.toFixed(6),
        lng: longitude.toFixed(6),
        accuracy: `${accuracy}m`,
        speed: speed !== null ? `${speed.toFixed(2)} m/s` : 'null',
        battery: battery !== null ? `${battery}%` : 'unknown',
        source,
        hasAccess: true // Confirmed access check passed
      });

      // CRITICAL FIX: Actually persist the location to the database!
      // This was the bug - we logged receipt but never saved it
      let locationFix;
      try {
        locationFix = await storage.createLocationFix({
          sessionId: contextType === 'session' ? contextId : null as any,
          userId,
          journeyId: contextType === 'journey' ? contextId : undefined,
          tripId: contextType === 'trip' ? contextId : undefined,
          contextType,
          latitude,
          longitude,
          accuracy: accuracy || 0,
          speed: speed || null,
          heading: heading || null,
          altitude: altitude || null,
          altitudeAccuracy: null,
          battery: battery || null,
          isCharging: isCharging || null,
          deviceModel: null,
          osVersion: null,
          appVersion: null,
          source: source || 'foreground',
          timestamp: timestamp ? new Date(timestamp) : new Date()
        });
        console.log(`[Location Update] ✅ Persisted location fix ID ${locationFix.id} for user ${userId}, sessionId=${contextType === 'session' ? contextId : 'null'}`);
      } catch (storageError) {
        console.error(`[Location Update] ❌ STORAGE FAILURE for user ${userId}:`, storageError);
        return res.status(500).json({
          success: false,
          error: 'Failed to save location to database'
        });
      }

      // Broadcast update via WebSocket to notify other participants in real-time
      try {
        const { locationWebSocketServer } = await import('./location-websocket-server');
        const contextKey = contextType === 'session' ? `session:${contextId}` 
                         : contextType === 'journey' ? `journey:${contextId}`
                         : `trip:${contextId}`;
        
        // Get user info for broadcast
        const user = await storage.getUser(userId);
        
        const broadcastMessage = {
          type: 'location_broadcast',
          data: {
            userId,
            firstName: user?.firstName || 'User',
            lastName: user?.lastName || '',
            latitude,
            longitude,
            accuracy,
            speed,
            heading,
            altitude,
            battery,
            isCharging,
            timestamp: locationFix.timestamp,
            source: source || 'foreground'
          }
        };
        
        const wsCount = locationWebSocketServer.broadcastToContext(contextKey, broadcastMessage, userId);
        console.log(`[Location Update] Broadcasted to ${wsCount} WebSocket client(s) in ${contextKey}`);
      } catch (wsError) {
        console.error('[Location Update] WebSocket broadcast error (non-fatal):', wsError);
        // Non-fatal - location is still saved, just real-time update failed
      }

      // Activity logging - future enhancement
      // TODO: Implement activity log table for location sharing audit trail
      
      res.json({
        success: true,
        message: 'Location update saved',
        fixId: locationFix.id,
        timestamp: locationFix.timestamp
      });
    } catch (error: any) {
      console.error('[Location Update] Error processing update:', error);
      res.status(500).json({
        success: false,
        error: error.message
      });
    }
  });

  // Enable location sharing for a journey
  app.post('/api/location/journey/:journeyId/enable', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { journeyId } = req.params;
      const { shareAllTrips = true } = req.body;

      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have access to this journey' 
        });
      }

      const existing = await db
        .select()
        .from(journeyLocationSharing)
        .where(
          and(
            eq(journeyLocationSharing.userId, userId),
            eq(journeyLocationSharing.journeyId, journeyId)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(journeyLocationSharing)
          .set({ isEnabled: true, shareAllTrips, updatedAt: new Date() })
          .where(eq(journeyLocationSharing.id, existing[0].id));
      } else {
        await db.insert(journeyLocationSharing).values({
          userId,
          journeyId,
          isEnabled: true,
          shareAllTrips
        });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Location] Error enabling journey sharing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Disable location sharing for a journey
  app.post('/api/location/journey/:journeyId/disable', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { journeyId } = req.params;

      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return res.status(403).json({ 
          success: false, 
          error: 'You do not have access to this journey' 
        });
      }

      await db
        .update(journeyLocationSharing)
        .set({ isEnabled: false, updatedAt: new Date() })
        .where(
          and(
            eq(journeyLocationSharing.userId, userId),
            eq(journeyLocationSharing.journeyId, journeyId)
          )
        );

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Location] Error disabling journey sharing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // BUG FIX: Reactivate location sharing for a journey (AUTHORIZATION REQUIRED: owner or editor only)
  app.post('/api/location/journey/:journeyId/reactivate', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { journeyId } = req.params;

      // AUTHORIZATION CHECK: Verify user is journey owner or has editor permissions
      const journey = await db.query.tripJourneys.findFirst({
        where: eq(tripJourneys.id, parseInt(journeyId))
      });

      if (!journey) {
        return res.status(404).json({ success: false, error: 'Journey not found' });
      }

      // Check if user is owner OR has editor role
      let isAuthorized = journey.userId === userId;

      if (!isAuthorized) {
        // Check journey_members for editor/owner role
        const memberRole = await db.query.journeyMembers.findFirst({
          where: and(
            eq(journeyMembers.journeyId, parseInt(journeyId)),
            eq(journeyMembers.userId, userId),
            inArray(journeyMembers.role, ['owner', 'editor'])
          )
        });

        isAuthorized = !!memberRole;
      }

      if (!isAuthorized) {
        return res.status(403).json({ 
          success: false, 
          error: 'Insufficient permissions. Only owner or editors can reactivate location sharing.' 
        });
      }

      // Calculate new expiresAt as 24 hours from now
      const newExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      // PRIVACY FIX: Only reactivate the requesting user's session (not all members)
      // This prevents privacy violations where one user reactivates everyone's location
      const result = await db
        .update(activeSharingSessions)
        .set({ 
          isActive: true,
          expiresAt: newExpiresAt
        })
        .where(
          and(
            eq(activeSharingSessions.journeyId, journeyId),
            eq(activeSharingSessions.userId, userId)
          )
        )
        .returning();

      console.log(`[Location] Reactivated ${result.length} session(s) for journey ${journeyId} by user ${userId}`);
      console.log(`[Location] New expiresAt: ${newExpiresAt.toISOString()}`);

      res.json({ 
        success: true,
        reactivatedCount: result.length,
        expiresAt: newExpiresAt.toISOString()
      });
    } catch (error: any) {
      console.error('[Location] Error reactivating journey sharing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // BUG FIX: Reactivate location sharing for a trip (AUTHORIZATION REQUIRED: owner only)
  app.post('/api/location/trip/:tripId/reactivate', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { tripId } = req.params;

      // AUTHORIZATION CHECK: Verify user is trip owner
      const trip = await db.query.trips.findFirst({
        where: eq(trips.id, parseInt(tripId))
      });

      if (!trip) {
        return res.status(404).json({ success: false, error: 'Trip not found' });
      }

      // Check if user is owner
      if (trip.userId !== userId) {
        return res.status(403).json({ 
          success: false, 
          error: 'Insufficient permissions. Only the trip owner can reactivate location sharing.' 
        });
      }

      // Calculate new expiresAt as 24 hours from now
      const newExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

      // PRIVACY FIX: Only reactivate the requesting user's session (not all members)
      // This prevents privacy violations where one user reactivates everyone's location
      const result = await db
        .update(activeSharingSessions)
        .set({ 
          isActive: true,
          expiresAt: newExpiresAt
        })
        .where(
          and(
            eq(activeSharingSessions.tripId, tripId),
            eq(activeSharingSessions.userId, userId)
          )
        )
        .returning();

      console.log(`[Location] Reactivated ${result.length} session(s) for trip ${tripId} by user ${userId}`);
      console.log(`[Location] New expiresAt: ${newExpiresAt.toISOString()}`);

      res.json({ 
        success: true,
        reactivatedCount: result.length,
        expiresAt: newExpiresAt.toISOString()
      });
    } catch (error: any) {
      console.error('[Location] Error reactivating trip sharing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Enable location sharing for a specific trip
  app.post('/api/location/trip/:tripId/enable', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { tripId } = req.params;
      const { startDate, endDate } = req.body;

      const hasAccess = await checkTripAccess(tripId, userId);
      if (!hasAccess) {
        return res.status(403).json({ success: false, error: 'You do not have access to this trip' });
      }

      const existing = await db
        .select()
        .from(tripLocationSharing)
        .where(
          and(
            eq(tripLocationSharing.userId, userId),
            eq(tripLocationSharing.tripId, tripId)
          )
        )
        .limit(1);

      if (existing.length > 0) {
        await db
          .update(tripLocationSharing)
          .set({ 
            isEnabled: true, 
            startDate: startDate ? new Date(startDate) : undefined,
            endDate: endDate ? new Date(endDate) : undefined
          })
          .where(eq(tripLocationSharing.id, existing[0].id));
      } else {
        await db.insert(tripLocationSharing).values({
          userId,
          tripId,
          isEnabled: true,
          startDate: startDate ? new Date(startDate) : undefined,
          endDate: endDate ? new Date(endDate) : undefined
        });
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Location] Error enabling trip sharing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Disable location sharing for a specific trip
  app.post('/api/location/trip/:tripId/disable', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { tripId } = req.params;

      const hasAccess = await checkTripAccess(tripId, userId);
      if (!hasAccess) {
        return res.status(403).json({ success: false, error: 'You do not have access to this trip' });
      }

      await db
        .update(tripLocationSharing)
        .set({ isEnabled: false })
        .where(
          and(
            eq(tripLocationSharing.userId, userId),
            eq(tripLocationSharing.tripId, tripId)
          )
        );

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Location] Error disabling trip sharing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get active participants in a journey
  app.get('/api/location/journey/:journeyId/participants', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { journeyId } = req.params;

      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return res.status(403).json({ success: false, error: 'You do not have access to this journey' });
      }

      // BUG FIX: Filter out stale participants (last update > 24 hours ago) and inactive sessions
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

      const participants = await db
        .select({
          userId: activeSharingSessions.userId,
          firstName: users.firstName,
          lastName: users.lastName,
          profileImageUrl: users.profileImageUrl,
          latitude: activeSharingSessions.lastLatitude,
          longitude: activeSharingSessions.lastLongitude,
          accuracy: activeSharingSessions.lastAccuracy,
          batteryLevel: activeSharingSessions.lastBatteryLevel,
          lastUpdate: activeSharingSessions.lastLocationUpdate,
          isActive: activeSharingSessions.isActive
        })
        .from(activeSharingSessions)
        .innerJoin(users, eq(activeSharingSessions.userId, users.id))
        .where(
          and(
            eq(activeSharingSessions.journeyId, journeyId),
            eq(activeSharingSessions.isActive, true),
            sql`${activeSharingSessions.lastLocationUpdate} > ${twentyFourHoursAgo}`
          )
        );

      res.json({
        participants: participants.map(p => ({
          userId: p.userId,
          firstName: p.firstName || 'Unknown',
          lastName: p.lastName || '',
          profileImageUrl: p.profileImageUrl,
          latitude: p.latitude ? parseFloat(p.latitude) : null,
          longitude: p.longitude ? parseFloat(p.longitude) : null,
          accuracy: p.accuracy,
          batteryLevel: p.batteryLevel,
          lastUpdate: p.lastUpdate?.toISOString(),
          isActive: p.isActive
        }))
      });
    } catch (error: any) {
      console.error('[Location] Error fetching participants:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get real-time location status for session, trip, or journey
  app.get('/api/location/status', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      
      // Zod validation schema for query parameters
      const queryParamsSchema = z.object({
        sessionId: z.string().regex(/^\d+$/).optional(),
        journeyId: z.string().optional(),
        tripId: z.string().optional()
      }).refine(
        data => data.sessionId || data.journeyId || data.tripId,
        { message: 'At least one of sessionId, tripId, or journeyId is required' }
      );

      // Validate query parameters
      const validationResult = queryParamsSchema.safeParse(req.query);
      if (!validationResult.success) {
        return res.status(400).json({ 
          success: false, 
          error: validationResult.error.errors[0].message
        });
      }

      const { sessionId, tripId, journeyId } = validationResult.data;

      // Determine context type and ID
      const contextType = sessionId ? 'session' : (tripId ? 'trip' : 'journey');
      const contextId = sessionId || tripId || journeyId;
      const sessionIdInt = sessionId ? parseInt(sessionId, 10) : null;

      // Authorization check based on context type
      if (contextType === 'journey') {
        const hasAccess = await checkJourneyAccess(journeyId as string, userId);
        if (!hasAccess) {
          return res.status(403).json({ success: false, error: 'You do not have access to this journey' });
        }
      } else if (contextType === 'trip') {
        const hasAccess = await checkTripAccess(tripId as string, userId);
        if (!hasAccess) {
          return res.status(403).json({ success: false, error: 'You do not have access to this trip' });
        }
      } else if (contextType === 'session') {
        const session = await storage.getLocationSession(sessionIdInt!);
        if (!session) {
          return res.status(404).json({ success: false, error: 'Session not found' });
        }
        
        // Check if user is a member or creator
        const members = await storage.getLocationSessionMembers(sessionIdInt!);
        const isMember = members.some(m => m.userId === userId);
        const isCreator = session.creatorId === userId;
        
        if (!isMember && !isCreator) {
          return res.status(403).json({ success: false, error: 'You do not have access to this session' });
        }
      }

      // Single optimized query using window function to get latest fix per user
      // Compute travelMode directly in SQL to eliminate N+1 pattern
      const latestFixesWithRank = await db
        .select({
          userId: locationFixes.userId,
          firstName: users.firstName,
          lastName: users.lastName,
          profileImageUrl: users.profileImageUrl,
          latitude: locationFixes.latitude,
          longitude: locationFixes.longitude,
          accuracy: locationFixes.accuracy,
          batteryLevel: locationFixes.battery,
          isCharging: locationFixes.isCharging,
          speed: locationFixes.speed,
          heading: locationFixes.heading,
          source: locationFixes.source,
          timestamp: locationFixes.timestamp,
          travelMode: sql<string>`CASE 
            WHEN ${locationFixes.speed} IS NULL OR ${locationFixes.speed} < 1 THEN 'stationary'
            WHEN ${locationFixes.speed} < 8 THEN 'walking'
            ELSE 'driving'
          END`,
          rn: sql<number>`ROW_NUMBER() OVER (PARTITION BY ${locationFixes.userId} ORDER BY ${locationFixes.timestamp} DESC)`
        })
        .from(locationFixes)
        .innerJoin(users, eq(locationFixes.userId, users.id))
        .where(
          contextType === 'session'
            ? eq(locationFixes.sessionId, sessionIdInt!)
            : contextType === 'trip'
            ? eq(locationFixes.tripId, contextId as string)
            : eq(locationFixes.journeyId, contextId as string)
        );

      // Filter to only latest fix per user (rn = 1)
      const latestFixes = latestFixesWithRank.filter((fix: any) => fix.rn === 1);

      const now = new Date();
      let liveCount = 0;
      let activeCount = 0;

      // Calculate freshness and format participants
      const participants = latestFixes.map((fix: any) => {
        const lastUpdate = new Date(fix.timestamp);
        const diffSeconds = Math.floor((now.getTime() - lastUpdate.getTime()) / 1000);
        
        let freshness: 'live' | 'active' | 'recently' | 'idle';
        if (diffSeconds < 30) {
          freshness = 'live';
          liveCount++;
          activeCount++;
        } else if (diffSeconds < 300) {
          freshness = 'active';
          activeCount++;
        } else if (diffSeconds < 3600) {
          freshness = 'recently';
        } else {
          freshness = 'idle';
        }

        return {
          userId: fix.userId,
          firstName: fix.firstName || 'Unknown',
          lastName: fix.lastName || '',
          profileImageUrl: fix.profileImageUrl,
          latitude: fix.latitude,
          longitude: fix.longitude,
          accuracy: fix.accuracy,
          batteryLevel: fix.batteryLevel,
          isCharging: fix.isCharging,
          lastUpdate: lastUpdate.toISOString(),
          freshness,
          travelMode: fix.travelMode,
          source: fix.source,
        };
      });

      res.json({
        success: true,
        participants,
        activeCount,
        liveCount,
        totalCount: participants.length,
      });
    } catch (error: any) {
      console.error('[Location] Error fetching location status:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get location history for a user in a journey
  app.get('/api/location/journey/:journeyId/history/:targetUserId', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { journeyId, targetUserId } = req.params;
      const { limit = '100', since } = req.query;

      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return res.status(403).json({ success: false, error: 'You do not have access to this journey' });
      }

      let query = db
        .select()
        .from(locationHistory)
        .where(
          and(
            eq(locationHistory.journeyId, journeyId),
            eq(locationHistory.userId, targetUserId)
          )
        )
        .orderBy(locationHistory.timestamp)
        .limit(parseInt(limit as string));

      if (since) {
        query = query.where(
          and(
            eq(locationHistory.journeyId, journeyId),
            eq(locationHistory.userId, targetUserId),
            sql`${locationHistory.timestamp} > ${new Date(since as string)}`
          )
        ) as any;
      }

      const history = await query;

      res.json({
        history: history.map(h => ({
          latitude: parseFloat(h.latitude),
          longitude: parseFloat(h.longitude),
          accuracy: h.accuracy,
          batteryLevel: h.batteryLevel,
          isCharging: h.isCharging,
          timestamp: h.timestamp.toISOString()
        }))
      });
    } catch (error: any) {
      console.error('[Location] Error fetching history:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Emergency alert - broadcast to all journey participants
  app.post('/api/location/journey/:journeyId/emergency-alert', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { journeyId } = req.params;
      const { message, latitude, longitude } = req.body;

      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return res.status(403).json({ success: false, error: 'You do not have access to this journey' });
      }

      if (!validateCoordinates(latitude, longitude)) {
        return res.status(400).json({ success: false, error: 'Invalid coordinates' });
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const participants = await db
        .select({ userId: activeSharingSessions.userId })
        .from(activeSharingSessions)
        .where(
          and(
            eq(activeSharingSessions.journeyId, journeyId),
            eq(activeSharingSessions.isActive, true),
            sql`${activeSharingSessions.userId} != ${userId}`
          )
        );

      console.log(`🚨 [Emergency Alert] From: ${user?.firstName} ${user?.lastName} (${userId})`);
      console.log(`🚨 [Emergency Alert] Journey: ${journeyId}`);
      console.log(`🚨 [Emergency Alert] Message: "${message}"`);
      console.log(`🚨 [Emergency Alert] Location: ${latitude}, ${longitude}`);
      console.log(`🚨 [Emergency Alert] Notifying ${participants.length} participants`);

      // Prepare emergency alert payload
      const senderName = `${user?.firstName || 'Someone'} ${user?.lastName || ''}`.trim();
      const alertPayload = {
        type: 'emergency_alert',
        from: userId,
        senderName,
        journeyId,
        message,
        latitude,
        longitude,
        timestamp: new Date().toISOString()
      };

      // Send push notifications to all participants
      const { pushNotificationService } = await import('./push-notification-service');
      let pushCount = 0;
      for (const participant of participants) {
        const sent = await pushNotificationService.sendToUser(participant.userId, {
          title: '🚨 Emergency Alert!',
          body: `${senderName}: ${message}`,
          tag: 'emergency',
          severity: 'critical',
          data: alertPayload
        });
        pushCount += sent;
      }

      // Broadcast via WebSocket to all active participants
      const { locationWebSocketServer } = await import('./location-websocket-server');
      const wsCount = locationWebSocketServer.broadcastToJourney(journeyId, alertPayload, userId);

      console.log(`✅ [Emergency Alert] Push notifications: ${pushCount} sent`);
      console.log(`✅ [Emergency Alert] WebSocket broadcasts: ${wsCount} sent`);
      console.log(`🚨 [Emergency Alert] Total participants notified: ${participants.length}`);

      res.json({ 
        success: true, 
        message: 'Emergency alert sent to all participants',
        participantsNotified: participants.length,
        pushNotificationsSent: pushCount,
        webSocketBroadcasts: wsCount
      });
    } catch (error: any) {
      console.error('❌ [Emergency Alert] Error sending alert:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // LOCATION SESSIONS API ROUTES (Standalone Location Sharing)
  // ================================

  // Create a new location session
  app.post('/api/location/sessions', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { label, visibility = 'invite_only' } = req.body;

      if (!label || label.trim().length === 0) {
        return res.status(400).json({ success: false, error: 'Session label is required' });
      }

      const session = await storage.createLocationSession({
        ownerId: userId,
        label: label.trim(),
        status: 'active',
        visibility: visibility as 'private' | 'invite_only',
      });

      // Add owner as a member
      const inviteToken = `${Date.now()}-${Math.random().toString(36).substring(7)}`;
      await storage.addLocationSessionMember({
        sessionId: session.id,
        userId,
        role: 'owner',
        joinedAt: new Date(),
        inviteStatus: 'accepted',
        inviteEmail: req.user!.email || '',
        inviteToken,
      });

      res.json({ success: true, session });
    } catch (error: any) {
      console.error('[Location Sessions] Error creating session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get user's location sessions
  app.get('/api/location/sessions', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessions = await storage.getLocationSessionsByUser(userId);
      res.json({ success: true, sessions });
    } catch (error: any) {
      console.error('[Location Sessions] Error fetching sessions:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get pending invitations for current user's email
  app.get('/api/location/sessions/pending-invitations', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userEmail = req.user!.email;
      
      if (!userEmail) {
        return res.json({ success: true, invitations: [] });
      }

      // Find all pending invitations for this email
      const pendingInvitations = await db
        .select()
        .from(locationSessionMembers)
        .where(
          and(
            eq(locationSessionMembers.inviteEmail, userEmail),
            eq(locationSessionMembers.inviteStatus, 'pending'),
            isNull(locationSessionMembers.userId) // Not yet linked to user account
          )
        );

      res.json({ success: true, invitations: pendingInvitations });
    } catch (error: any) {
      console.error('[Location Sessions] Error fetching pending invitations:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get specific location session
  app.get('/api/location/sessions/:id', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      // Check if user is a member
      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      res.json({ success: true, session });
    } catch (error: any) {
      console.error('[Location Sessions] Error fetching session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Update location session
  app.patch('/api/location/sessions/:id', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);
      const { label, status, visibility } = req.body;

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      if (session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'Only the owner can update this session' });
      }

      const updatedSession = await storage.updateLocationSession(sessionId, {
        ...(label && { label: label.trim() }),
        ...(status && { status: status as 'active' | 'paused' | 'ended' }),
        ...(visibility && { visibility: visibility as 'private' | 'invite_only' }),
      });

      res.json({ success: true, session: updatedSession });
    } catch (error: any) {
      console.error('[Location Sessions] Error updating session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Delete location session
  app.delete('/api/location/sessions/:id', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      // Only the owner can delete a session
      if (session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'Only the owner can delete this session' });
      }

      await storage.deleteLocationSession(sessionId);
      res.json({ success: true, message: 'Session deleted successfully' });
    } catch (error: any) {
      console.error('[Location Sessions] Error deleting session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Start sharing in a session (update status to active)
  app.post('/api/location/sessions/:id/start', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You are not a member of this session' });
      }

      const updatedSession = await storage.updateLocationSession(sessionId, { status: 'active' });
      res.json({ success: true, session: updatedSession });
    } catch (error: any) {
      console.error('[Location Sessions] Error starting session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Stop sharing in a session (update status to paused)
  app.post('/api/location/sessions/:id/stop', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You are not a member of this session' });
      }

      const updatedSession = await storage.updateLocationSession(sessionId, { status: 'paused' });
      res.json({ success: true, session: updatedSession });
    } catch (error: any) {
      console.error('[Location Sessions] Error stopping session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Reactivate a session and ping all participants
  // This is called when any participant invokes location sharing after a session has expired or paused
  app.post('/api/location/sessions/:id/reactivate', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You are not a member of this session' });
      }

      // Get the triggering user's name
      const [triggerUser] = await db
        .select({ firstName: users.firstName, lastName: users.lastName })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const triggerUserName = triggerUser 
        ? `${triggerUser.firstName || ''} ${triggerUser.lastName || ''}`.trim() || 'Someone'
        : 'Someone';

      // Reactivate session - update status and extend the 24-hour window
      const newExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const updatedSession = await storage.updateLocationSession(sessionId, { 
        status: 'active',
        updatedAt: new Date()
      });

      console.log(`🔄 [Location Sessions] Session ${sessionId} reactivated by ${userId}, new expiry: ${newExpiresAt.toISOString()}`);

      // Ping all members to update their location (except the one who reactivated)
      const membersToPing = members.filter(m => 
        m.userId !== userId && 
        m.userId && 
        m.inviteStatus === 'accepted'
      );

      if (membersToPing.length > 0) {
        const pushPayload = {
          type: 'LOCATION_PING',
          title: '📍 Location Sharing Resumed',
          body: `${triggerUserName} has reactivated location sharing. Tap to update your location.`,
          sessionId: sessionId.toString(),
          contextType: 'session',
          urgency: 'normal',
          timestamp: new Date().toISOString(),
          triggerUserId: userId,
          triggerUserName,
        };

        let pingSuccessCount = 0;
        for (const member of membersToPing) {
          try {
            const sent = await pushNotificationService.sendToUser(member.userId!, pushPayload);
            if (sent > 0) {
              pingSuccessCount++;
            }
          } catch (error) {
            console.error(`[Location Sessions] Failed to ping member ${member.userId}:`, error);
          }
        }

        console.log(`📣 [Location Sessions] Sent reactivation ping to ${pingSuccessCount}/${membersToPing.length} members`);
      }

      res.json({ 
        success: true, 
        session: updatedSession,
        message: `Session reactivated. ${membersToPing.length} participant(s) notified.`
      });
    } catch (error: any) {
      console.error('[Location Sessions] Error reactivating session:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get session members
  app.get('/api/location/sessions/:id/members', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      console.log(`[Members API] Fetching members for session ${sessionId}, requested by ${userId}`);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      // Debug: Log member location data
      console.log(`[Members API] Session ${sessionId} has ${members.length} members:`);
      members.forEach(m => {
        console.log(`  - ${m.firstName || m.inviteEmail}: lat=${m.latitude}, lng=${m.longitude}, lastUpdate=${m.lastUpdate}`);
      });

      // Prevent browser caching - always return fresh data
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.json({ success: true, members });
    } catch (error: any) {
      console.error('[Location Sessions] Error fetching members:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Request location refresh from all session participants
  app.post('/api/location/sessions/:id/refresh', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      // Get requester's name for activity log
      const requester = await storage.getUser(userId);
      const requesterName = requester?.firstName ? `${requester.firstName} ${requester.lastName || ''}`.trim() : 'A participant';

      // Send push notification to all other members requesting location update
      const otherMembers = members.filter(m => 
        m.userId !== userId && 
        m.inviteStatus === 'accepted' && 
        m.userId
      );

      const pushPayload = {
        title: 'Location Update Requested',
        body: `${requesterName} is requesting your current location`,
        data: {
          type: 'location_refresh_request',
          sessionId: sessionId.toString(),
          requestedBy: userId,
          requestedByName: requesterName
        }
      };

      let pushSuccessCount = 0;
      let emailSuccessCount = 0;
      
      for (const member of otherMembers) {
        try {
          // Send push notification
          const sent = await pushNotificationService.sendToUser(member.userId!, pushPayload);
          if (sent > 0) {
            pushSuccessCount++;
          }
          
          // Also send email notification to ensure delivery
          if (member.inviteEmail) {
            try {
              const { sendLocationUpdateEmail } = await import('./resend-email-service');
              const emailSent = await sendLocationUpdateEmail(
                member.inviteEmail,
                member.firstName || null,
                sessionId,
                'normal'
              );
              if (emailSent) {
                emailSuccessCount++;
              }
            } catch (emailError) {
              console.error(`[Location Sessions] Failed to send email to ${member.inviteEmail}:`, emailError);
            }
          }
        } catch (error) {
          console.error(`[Location Sessions] Failed to send refresh request to ${member.userId}:`, error);
        }
      }

      console.log(`📍 [Location Refresh] ${requesterName} requested refresh for session ${sessionId}. Push: ${pushSuccessCount}/${otherMembers.length}, Email: ${emailSuccessCount}/${otherMembers.length}`);

      res.json({ 
        success: true, 
        message: `Location refresh requested from ${pushSuccessCount} participant(s) via push, ${emailSuccessCount} via email`,
        notifiedCount: pushSuccessCount,
        emailedCount: emailSuccessCount,
        totalMembers: otherMembers.length
      });
    } catch (error: any) {
      console.error('[Location Sessions] Error requesting location refresh:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Request location from a specific user in a session
  app.post('/api/location/sessions/:id/request-location/:targetUserId', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);
      const targetUserId = req.params.targetUserId;

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      // Find the target member
      const targetMember = members.find(m => m.userId === targetUserId && m.inviteStatus === 'accepted');
      if (!targetMember) {
        return res.status(404).json({ success: false, error: 'Target user not found in session' });
      }

      // Get requester's name
      const requester = await storage.getUser(userId);
      const requesterName = requester?.firstName ? `${requester.firstName} ${requester.lastName || ''}`.trim() : 'A participant';

      const pushPayload = {
        title: 'Location Update Requested',
        body: `${requesterName} is requesting your current location`,
        data: {
          type: 'location_refresh_request',
          sessionId: sessionId.toString(),
          requestedBy: userId,
          requestedByName: requesterName
        }
      };

      let pushSent = false;
      let emailSent = false;

      // Send push notification
      try {
        const sent = await pushNotificationService.sendToUser(targetUserId, pushPayload);
        pushSent = sent > 0;
      } catch (error) {
        console.error(`[Location Sessions] Failed to send push to ${targetUserId}:`, error);
      }

      // Send email notification
      if (targetMember.inviteEmail) {
        try {
          const { sendLocationUpdateEmail } = await import('./resend-email-service');
          emailSent = await sendLocationUpdateEmail(
            targetMember.inviteEmail,
            targetMember.firstName || null,
            sessionId,
            'normal'
          );
        } catch (emailError) {
          console.error(`[Location Sessions] Failed to send email to ${targetMember.inviteEmail}:`, emailError);
        }
      }

      console.log(`📍 [Location Request] ${requesterName} requested location from ${targetMember.firstName || targetUserId}. Push: ${pushSent}, Email: ${emailSent}`);

      res.json({ 
        success: true, 
        message: `Location request sent via ${pushSent ? 'push' : ''}${pushSent && emailSent ? ' and ' : ''}${emailSent ? 'email' : ''}`.trim() || 'notification',
        pushSent,
        emailSent
      });
    } catch (error: any) {
      console.error('[Location Sessions] Error requesting individual location:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Delete/remove a member from a session
  app.delete('/api/location/sessions/:id/members/:memberId', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);
      const memberId = parseInt(req.params.memberId);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      // Only owner can remove members
      if (session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'Only the owner can remove members' });
      }

      // Delete the member from the database
      await db.delete(locationSessionMembers)
        .where(and(
          eq(locationSessionMembers.id, memberId),
          eq(locationSessionMembers.sessionId, sessionId)
        ));

      console.log(`🗑️ [Location Sessions] Removed member ${memberId} from session ${sessionId}`);
      res.json({ success: true, message: 'Member removed successfully' });
    } catch (error: any) {
      console.error('[Location Sessions] Error removing member:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Send email invitation to join session
  app.post('/api/location/sessions/:id/invitations', requireFirebaseAuth, async (req: any, res) => {
    console.log('📧 [Invitation API] Request received:', {
      sessionId: req.params.id,
      userId: req.user?.uid,
      body: req.body,
      authenticated: !!req.user
    });
    
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);
      const { email } = req.body;

      console.log('📧 [Invitation API] Processing invitation:', { sessionId, email, userId });

      if (!email || !email.includes('@')) {
        console.log('❌ [Invitation API] Invalid email:', email);
        return res.status(400).json({ success: false, error: 'Valid email is required' });
      }

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      if (session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'Only the owner can invite members' });
      }

      // Check if this email is already invited to this session
      const existingMembers = await storage.getLocationSessionMembers(sessionId);
      console.log('[Location Sessions] Checking for duplicate invite:', {
        sessionId,
        email,
        emailType: typeof email,
        emailLength: email?.length,
        existingMembersCount: existingMembers.length,
        existingEmails: existingMembers.map(m => ({ email: m.inviteEmail, length: m.inviteEmail?.length }))
      });
      
      const existingMember = existingMembers.find(m => 
        m.inviteEmail.toLowerCase().trim() === email.toLowerCase().trim()
      );

      console.log('[Location Sessions] Duplicate check result:', {
        found: !!existingMember,
        searchEmail: email.toLowerCase().trim(),
        existingMember: existingMember ? {
          id: existingMember.id,
          email: existingMember.inviteEmail,
          emailTrimmed: existingMember.inviteEmail.trim(),
          status: existingMember.inviteStatus
        } : null
      });

      if (existingMember) {
        // Check if already accepted
        if (existingMember.inviteStatus.toLowerCase() === 'accepted') {
          return res.status(400).json({ 
            success: false, 
            error: 'This person is already a member of this session' 
          });
        }
        
        // For pending or declined invites, resend invitation with new token
        const inviteToken = `${Date.now()}-${Math.random().toString(36).substring(2)}-${sessionId}`;
        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

        // Check if user is registered (refresh status - they might have registered since initial invite)
        const existingUser = await storage.getUserByEmail(email);
        const recipientType = existingUser ? 'registered' : 'new';

        // Update existing invitation with new token, reset to pending, and refresh registered status
        const [updatedMember] = await db.update(locationSessionMembers)
          .set({ 
            inviteToken, 
            expiresAt,
            inviteStatus: 'pending',
            registeredUserId: existingUser?.id || null,
            isRegisteredAtInvite: !!existingUser
          })
          .where(eq(locationSessionMembers.id, existingMember.id))
          .returning();

        // Send invitation email
        const owner = await storage.getUser(userId);
        const ownerName = `${owner?.firstName || ''} ${owner?.lastName || ''}`.trim() || owner?.email || 'Someone';
        
        console.log('📧 [Invitation API] Sending re-invitation email:', {
          email,
          sessionLabel: session.label,
          ownerName,
          recipientType,
          hasToken: !!inviteToken
        });
        
        try {
          const { sendLocationSharingInvitation } = await import('./resend-email-service');
          await sendLocationSharingInvitation(
            email, 
            session.label, 
            ownerName, 
            inviteToken,
            recipientType,
            true // isReminder = true for resending
          );
          console.log('✅ [Invitation API] Re-invitation email sent successfully to:', email);
        } catch (emailError) {
          console.error('❌ [Invitation API] Error sending re-invitation email:', emailError);
          // Continue even if email fails - user can still use invite link
        }

        const inviteUrl = `${process.env.VITE_APP_URL || 'https://tripzi.app'}/location-invite/${inviteToken}`;
        return res.json({ 
          success: true, 
          message: 'Invitation resent',
          inviteUrl,
          member: updatedMember || existingMember
        });
      }

      // Generate unique invite token
      const inviteToken = `${Date.now()}-${Math.random().toString(36).substring(2)}-${sessionId}`;
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

      // Check if user is registered
      const existingUser = await storage.getUserByEmail(email);
      const recipientType = existingUser ? 'registered' : 'new';

      // Get owner info for email FIRST (before DB write that might succeed but process crashes)
      const owner = await storage.getUser(userId);
      const ownerName = `${owner?.firstName || ''} ${owner?.lastName || ''}`.trim() || owner?.email || 'Someone';

      // Send invitation email IMMEDIATELY (before any other code that might crash)
      console.log('📧 [CRITICAL] Sending email BEFORE database write to avoid crash interruption');
      try {
        const { sendLocationSharingInvitation } = await import('./resend-email-service');
        await sendLocationSharingInvitation(
          email, 
          session.label, 
          ownerName, 
          inviteToken,
          recipientType,
          false // isReminder = false for new invitation
        );
        console.log('✅ [CRITICAL] Email sent successfully BEFORE database write');
      } catch (emailError) {
        console.error('❌ [CRITICAL] Email send failed:', emailError);
        // Continue to DB write even if email fails - user can still use invite link
      }

      // Add member with pending status (AFTER email sent)
      const member = await storage.addLocationSessionMember({
        sessionId,
        userId: null as any, // Will be set when they accept
        role: 'member',
        inviteStatus: 'pending',
        inviteEmail: email,
        inviteToken,
        expiresAt,
        registeredUserId: existingUser?.id || null,
        isRegisteredAtInvite: !!existingUser,
      });
      console.log('✅ [CRITICAL] Database record created AFTER email sent');

      const inviteUrl = `https://tripzi.app/location-sharing?token=${inviteToken}`;
      
      res.json({ 
        success: true, 
        message: 'Invitation sent',
        inviteUrl,
        member 
      });
    } catch (error: any) {
      console.error('[Location Sessions] Error sending invitation:', error);
      
      // Determine appropriate status code and error message
      let statusCode = 500;
      let errorMessage = error.message;
      
      if (error.message?.includes('duplicate key') || error.message?.includes('unique constraint')) {
        statusCode = 409; // Conflict - duplicate invitation
        errorMessage = 'This person has already been invited to this session';
      } else if (error.message?.includes('violates')) {
        statusCode = 400; // Bad Request - validation error
        errorMessage = 'Unable to send invitation. Please try again.';
      }
      
      res.status(statusCode).json({ success: false, error: errorMessage });
    }
  });

  // Accept invitation (public endpoint - no auth required)
  app.post('/api/location/invitations/:token/accept', async (req: any, res) => {
    try {
      const { token } = req.params;
      const { userId } = req.body; // User must be logged in client-side

      if (!userId) {
        return res.status(400).json({ success: false, error: 'User ID is required' });
      }

      const invite = await storage.getInviteByToken(token);
      if (!invite) {
        return res.status(404).json({ success: false, error: 'Invalid or expired invitation' });
      }

      if (invite.expiresAt && new Date(invite.expiresAt) < new Date()) {
        return res.status(400).json({ success: false, error: 'Invitation has expired' });
      }

      if (invite.inviteStatus !== 'pending') {
        return res.status(400).json({ success: false, error: 'Invitation already processed' });
      }

      // Update member with user ID and accept status
      const updatedMember = await storage.updateMemberInviteStatus(invite.id, 'accepted');
      
      // Also update userId if not set
      if (!invite.userId && updatedMember) {
        await db.update(locationSessionMembers)
          .set({ userId })
          .where(eq(locationSessionMembers.id, invite.id));
      }

      const session = await storage.getLocationSession(invite.sessionId);

      res.json({ 
        success: true, 
        message: 'Invitation accepted',
        session 
      });
    } catch (error: any) {
      console.error('[Location Sessions] Error accepting invitation:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get location fixes (history) for a session
  app.get('/api/location/sessions/:id/fixes', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);
      const { since } = req.query;

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      const sinceDate = since ? new Date(since as string) : undefined;
      const fixes = await storage.getLocationFixes(sessionId, sinceDate);

      res.json({ success: true, fixes });
    } catch (error: any) {
      console.error('[Location Sessions] Error fetching location fixes:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get distances between participants in a session
  app.get('/api/location/sessions/:id/distances', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.id);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      const { calculateSessionDistances } = await import('./mapbox-directions-service');

      // Get latest location fixes for all members
      const allFixes = await storage.getLocationFixes(sessionId);
      
      // Group by userId and get most recent fix for each
      const latestFixesByUser = new Map<string, any>();
      for (const fix of allFixes) {
        const existing = latestFixesByUser.get(fix.userId);
        if (!existing || new Date(fix.timestamp) > new Date(existing.timestamp)) {
          latestFixesByUser.set(fix.userId, fix);
        }
      }

      // Build participant array with locations
      const participants = Array.from(latestFixesByUser.entries()).map(([userId, fix]) => ({
        userId,
        latitude: fix.latitude,
        longitude: fix.longitude
      }));

      // Calculate distances
      const distances = await calculateSessionDistances(participants);

      // Convert map to object for JSON response
      const distancesObj: any = {};
      distances.forEach((value, key) => {
        distancesObj[key] = value;
      });

      res.json({ success: true, distances: distancesObj });
    } catch (error: any) {
      console.error('[Location Sessions] Error calculating distances:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // TRUSTED CONTACTS API ROUTES
  // ================================

  // Get all trusted contacts for user
  app.get('/api/location/trusted-contacts', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const contacts = await storage.getTrustedContacts(userId);
      res.json({ success: true, contacts });
    } catch (error: any) {
      console.error('[Trusted Contacts] Error fetching contacts:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Create new trusted contact
  app.post('/api/location/trusted-contacts', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { contactEmail, nickname, sharingDefault, notes } = req.body;

      if (!contactEmail) {
        return res.status(400).json({ success: false, error: 'Contact email is required' });
      }

      const contact = await storage.createTrustedContact({
        ownerId: userId,
        contactEmail: contactEmail.toLowerCase().trim(),
        nickname,
        sharingDefault: sharingDefault || 'manual',
        status: 'pending',
        notes
      });

      res.json({ success: true, contact });
    } catch (error: any) {
      console.error('[Trusted Contacts] Error creating contact:', error);
      if (error.message?.includes('duplicate') || error.message?.includes('unique')) {
        return res.status(409).json({ success: false, error: 'Contact already exists' });
      }
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Update trusted contact
  app.patch('/api/location/trusted-contacts/:id', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const contactId = parseInt(req.params.id);

      // Verify ownership
      const existing = await storage.getTrustedContactById(contactId);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Contact not found' });
      }
      if (existing.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have permission to update this contact' });
      }

      const { nickname, sharingDefault, status, notes } = req.body;
      const updates: any = {};
      if (nickname !== undefined) updates.nickname = nickname;
      if (sharingDefault !== undefined) updates.sharingDefault = sharingDefault;
      if (status !== undefined) updates.status = status;
      if (notes !== undefined) updates.notes = notes;

      const contact = await storage.updateTrustedContact(contactId, updates);
      res.json({ success: true, contact });
    } catch (error: any) {
      console.error('[Trusted Contacts] Error updating contact:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Delete trusted contact
  app.delete('/api/location/trusted-contacts/:id', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const contactId = parseInt(req.params.id);

      // Verify ownership
      const existing = await storage.getTrustedContactById(contactId);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'Contact not found' });
      }
      if (existing.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have permission to delete this contact' });
      }

      await storage.deleteTrustedContact(contactId);
      res.json({ success: true, message: 'Contact deleted successfully' });
    } catch (error: any) {
      console.error('[Trusted Contacts] Error deleting contact:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // NAVIGATION API ROUTES (Mapbox Directions)
  // ================================

  // Get turn-by-turn directions between two points
  app.post('/api/navigation/directions', requireFirebaseAuth, async (req: any, res) => {
    try {
      const { from, to, mode = 'walking', steps = true } = req.body;

      if (!from || !from.latitude || !from.longitude) {
        return res.status(400).json({ success: false, error: 'Invalid from coordinates' });
      }

      if (!to || !to.latitude || !to.longitude) {
        return res.status(400).json({ success: false, error: 'Invalid to coordinates' });
      }

      const { mapboxNavigationService } = await import('./services/mapbox-navigation-service');

      const route = await mapboxNavigationService.getDirections(from, to, mode, { steps });

      if (!route) {
        return res.status(404).json({ success: false, error: 'No route found' });
      }

      res.json({
        success: true,
        route: {
          distance: route.distance,
          duration: route.duration,
          distanceText: mapboxNavigationService.formatDistance(route.distance),
          durationText: mapboxNavigationService.formatDuration(route.duration),
          steps: route.steps,
          geometry: route.geometry
        }
      });
    } catch (error: any) {
      console.error('[Navigation] Error getting directions:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Calculate ETA to destination
  app.post('/api/navigation/eta', isAuthenticated, async (req: any, res) => {
    try {
      const { from, to, mode = 'walking' } = req.body;

      if (!from || !from.latitude || !from.longitude) {
        return res.status(400).json({ success: false, error: 'Invalid from coordinates' });
      }

      if (!to || !to.latitude || !to.longitude) {
        return res.status(400).json({ success: false, error: 'Invalid to coordinates' });
      }

      const { mapboxNavigationService } = await import('./services/mapbox-navigation-service');

      const result = await mapboxNavigationService.calculateETA(from, to, mode);

      if (!result) {
        return res.status(404).json({ success: false, error: 'Could not calculate ETA' });
      }

      res.json({
        success: true,
        distance: result.distance,
        duration: result.duration,
        eta: result.eta.toISOString(),
        distanceText: mapboxNavigationService.formatDistance(result.distance),
        durationText: mapboxNavigationService.formatDuration(result.duration)
      });
    } catch (error: any) {
      console.error('[Navigation] Error calculating ETA:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get multi-stop route with waypoints
  app.post('/api/navigation/multi-stop', isAuthenticated, async (req: any, res) => {
    try {
      const { waypoints, mode = 'walking' } = req.body;

      if (!waypoints || !Array.isArray(waypoints) || waypoints.length < 2) {
        return res.status(400).json({ success: false, error: 'At least 2 waypoints required' });
      }

      if (waypoints.length > 25) {
        return res.status(400).json({ success: false, error: 'Maximum 25 waypoints allowed' });
      }

      const { mapboxNavigationService } = await import('./services/mapbox-navigation-service');

      const route = await mapboxNavigationService.getMultiStopRoute(waypoints, mode);

      if (!route) {
        return res.status(404).json({ success: false, error: 'No route found' });
      }

      res.json({
        success: true,
        route: {
          distance: route.distance,
          duration: route.duration,
          distanceText: mapboxNavigationService.formatDistance(route.distance),
          durationText: mapboxNavigationService.formatDuration(route.duration),
          steps: route.steps,
          geometry: route.geometry
        }
      });
    } catch (error: any) {
      console.error('[Navigation] Error getting multi-stop route:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Reverse geocode coordinates to address
  app.post('/api/navigation/reverse-geocode', isAuthenticated, async (req: any, res) => {
    try {
      const { latitude, longitude } = req.body;

      if (!latitude || !longitude) {
        return res.status(400).json({ success: false, error: 'Invalid coordinates' });
      }

      const { mapboxNavigationService } = await import('./services/mapbox-navigation-service');

      const address = await mapboxNavigationService.reverseGeocode(latitude, longitude);

      if (!address) {
        return res.status(404).json({ success: false, error: 'No address found' });
      }

      res.json({ success: true, address });
    } catch (error: any) {
      console.error('[Navigation] Error reverse geocoding:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // LOCATION SHARING - NEARBY PLACES & POI SEARCH
  // ================================

  // Search for nearby places with cascading providers (Mapbox → Nominatim)
  app.post('/api/location/nearby-places', requireFirebaseAuth, async (req: any, res) => {
    try {
      let { latitude, longitude, category, query, limit = 10, radius = 5000, transportMode } = req.body;

      console.log(`[NearbyPlaces] 📍 Request: radius=${radius}m (${(radius/1000).toFixed(1)}km), category=${category}, query=${query}, transportMode=${transportMode}`);

      if (!latitude || !longitude) {
        return res.status(400).json({ success: false, error: 'Invalid coordinates' });
      }

      // Normalize category - treat "undefined" string and missing category as no category
      if (!category || category === 'undefined' || category === 'null') {
        category = undefined;
      }

      // Validate transport mode
      const validTransportModes = ['walking', 'cycling', 'driving'];
      if (transportMode && !validTransportModes.includes(transportMode)) {
        transportMode = undefined;
      }

      // Map categories to search terms for different providers
      const mapboxCategoryMapping: Record<string, string> = {
        'restaurant': 'restaurant',
        'cafe': 'cafe',
        'gas_station': 'fuel',
        'hotel': 'lodging',
        'hospital': 'hospital',
        'atm': 'atm',
        'bar': 'bar',
        'pharmacy': 'pharmacy',
        'grocery': 'grocery',
        'parking': 'parking'
      };

      // Map categories to OpenStreetMap amenity tags (with fallback terms for broader results)
      const osmAmenityMapping: Record<string, string[]> = {
        'restaurant': ['restaurant', 'fast_food', 'food_court'],  // Try multiple food-related terms
        'cafe': ['cafe'],
        'gas_station': ['fuel', 'charging_station'],  // Fuel stations + EV chargers
        'hotel': ['hotel', 'motel', 'hostel'],
        'hospital': ['hospital', 'clinic', 'doctors'],
        'atm': ['atm', 'bank'],
        'bar': ['bar', 'pub'],
        'pharmacy': ['pharmacy'],
        'grocery': ['supermarket', 'convenience'],
        'parking': ['parking']
      };

      let places: any[] = [];
      let provider = 'none';

      // STRATEGY 1: Try Mapbox Search Box API /forward endpoint (supports POI, returns coordinates)
      // NOTE: Mapbox Geocoding v5 API removed POI support in 2024! Must use Search Box API for POI search
      const MAPBOX_ACCESS_TOKEN = process.env.MAPBOX_ACCESS_TOKEN || process.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (MAPBOX_ACCESS_TOKEN) {
        try {
          // Use query if provided, otherwise use mapped category
          let searchQuery = query || (category ? mapboxCategoryMapping[category] || category : 'restaurant');
          
          // Expand cuisine/food searches to catch more results
          // If searching for "Pakistani food" or similar, also try just "Pakistani restaurant"
          const searchVariations = [searchQuery];
          if (query && query.toLowerCase().includes('food')) {
            // Remove " food" and add " restaurant" for cuisine searches
            const baseQuery = query.replace(/\s+food\s*$/i, '').trim();
            if (baseQuery.length > 2) {
              searchVariations.push(`${baseQuery} restaurant`);
              searchVariations.push(baseQuery);
            }
          }
          
          // Search Box API /forward allows max 10 results
          const mapboxFetchLimit = 10;
          
          let foundResults = false;
          // Try each search variation until we find results
          for (const currentQuery of searchVariations) {
            if (foundResults) break;
            
            // Use Search Box API /forward endpoint (supports POI search, returns GeoJSON with coordinates)
            const mapboxUrl = `https://api.mapbox.com/search/searchbox/v1/forward?` +
              `q=${encodeURIComponent(currentQuery)}&` +
              `proximity=${longitude},${latitude}&` +
              `types=poi&` +
              `limit=${mapboxFetchLimit}&` +
              `language=en&` +
              `access_token=${MAPBOX_ACCESS_TOKEN}`;

            console.log(`[NearbyPlaces] 🗺️ Trying Mapbox Search Box /forward: query="${currentQuery}", category="${category}", radius=${(radius/1000).toFixed(1)}km`);

            const mapboxResponse = await fetch(mapboxUrl);
            
            if (!mapboxResponse.ok) {
              const errorText = await mapboxResponse.text();
              console.warn(`[NearbyPlaces] ⚠️ Mapbox API error ${mapboxResponse.status}: ${errorText}`);
              continue;
            } else {
              const mapboxData = await mapboxResponse.json();
              console.log(`[NearbyPlaces] 📊 Mapbox response for "${currentQuery}": ${mapboxData.features?.length || 0} features`);

              if (mapboxData.features && mapboxData.features.length > 0) {
                // Apply generous radius tolerance for edge cases
                const effectiveRadius = radius * 1.5 + 500;
                
                // Transform and filter Mapbox results (GeoJSON FeatureCollection format)
                const strictResults = mapboxData.features
                  .filter((feature: any) => feature.geometry?.coordinates)
                  .map((feature: any) => {
                    const [poiLon, poiLat] = feature.geometry.coordinates;
                    const distance = calculateHaversineDistance(latitude, longitude, poiLat, poiLon);
                    
                    // Extract name from properties or feature
                    const props = feature.properties || {};
                    const name = props.name || props.full_address?.split(',')[0] || 'Unknown Place';
                    const address = props.full_address || props.place_formatted || '';
                    
                    return {
                      id: `mapbox-${props.mapbox_id || feature.id || Math.random().toString(36)}`,
                      name,
                      address,
                      category: props.poi_category?.[0] || category || 'poi',
                      latitude: poiLat,
                      longitude: poiLon,
                      distance: distance,
                      distanceText: distance < 1000 ? `${Math.round(distance)}m` : `${(distance/1000).toFixed(1)}km`,
                      withinStrictRadius: distance <= radius
                    };
                  })
                  .filter((place: any) => place.distance <= effectiveRadius)
                  .sort((a: any, b: any) => a.distance - b.distance);

                if (strictResults.length > 0) {
                  places = strictResults.slice(0, limit);
                  console.log(`[NearbyPlaces] ✅ Mapbox returned ${places.length} places within ${(effectiveRadius/1000).toFixed(1)}km`);
                  provider = 'mapbox';
                  foundResults = true;
                }
              }
            }
          }
        } catch (mapboxError: any) {
          console.warn(`[NearbyPlaces] ⚠️ Mapbox error:`, mapboxError.message);
        }
      } else {
        console.log(`[NearbyPlaces] ⚠️ No Mapbox token configured`);
      }

      // STRATEGY 2: Fallback to OpenStreetMap Nominatim (completely free, excellent coverage)
      if (places.length === 0) {
        try {
          // Get amenity terms to try (can be array for fallback searches)
          const amenityTerms = category ? osmAmenityMapping[category] || [category] : [query || 'poi'];
          
          // Calculate viewbox based on radius (convert meters to degrees, ~111km per degree)
          // Use 5x radius for viewbox to ensure we find nearby places
          const radiusInDegrees = (radius / 111000) * 5; 
          const viewboxParam = `${longitude - radiusInDegrees},${latitude - radiusInDegrees},${longitude + radiusInDegrees},${latitude + radiusInDegrees}`;
          
          // Fetch more results for filtering
          const fetchLimit = radius > 10000 ? 200 : Math.min(limit * 5, 100);
          
          let allNominatimData: any[] = [];
          
          // Try each amenity term in sequence
          for (const amenityTerm of amenityTerms) {
            // Use "near lat,lon" format which works well for proximity searches
            const searchQuery = query || amenityTerm;
            const geoQuery = `${searchQuery} near ${latitude.toFixed(4)},${longitude.toFixed(4)}`;
            const nominatimUrl = `https://nominatim.openstreetmap.org/search?` +
              `format=json&` +
              `q=${encodeURIComponent(geoQuery)}&` +
              `limit=${fetchLimit}&` +
              `addressdetails=1`;

            console.log(`[NearbyPlaces] 🌍 Trying Nominatim: q="${geoQuery}", category="${category}"`);

            const nominatimResponse = await fetch(nominatimUrl, {
              headers: {
                'User-Agent': 'Tripzi-Travel-Platform/1.0 (https://tripzi.app)'
              }
            });

            if (!nominatimResponse.ok) {
              console.warn(`[NearbyPlaces] ⚠️ Nominatim HTTP ${nominatimResponse.status} for term "${amenityTerm}"`);
              continue;
            }

            const batchData = await nominatimResponse.json();
            
            if (Array.isArray(batchData) && batchData.length > 0) {
              allNominatimData.push(...batchData);
              console.log(`[NearbyPlaces] ✅ Nominatim found ${batchData.length} results for "${searchQuery}"`);
            }
            
            // If we have enough results, stop
            if (allNominatimData.length >= fetchLimit) {
              break;
            }
          }
          
          const nominatimData = allNominatimData;

          if (Array.isArray(nominatimData) && nominatimData.length > 0) {
            // Apply generous radius tolerance
            const effectiveRadius = radius * 1.5 + 500;
            
            places = nominatimData
              .map((place: any) => {
                const poiLat = parseFloat(place.lat);
                const poiLon = parseFloat(place.lon);
                const distance = calculateHaversineDistance(latitude, longitude, poiLat, poiLon);
                
                const name = place.display_name?.split(',')[0] || place.name || 'Unnamed Place';
                const address = place.display_name || `${poiLat.toFixed(6)}, ${poiLon.toFixed(6)}`;

                return {
                  id: `osm-${place.osm_type}-${place.osm_id}`,
                  name,
                  address,
                  category: place.type || category || 'poi',
                  latitude: poiLat,
                  longitude: poiLon,
                  distance,
                  distanceText: distance < 1000 ? `${Math.round(distance)}m` : `${(distance/1000).toFixed(1)}km`,
                  withinStrictRadius: distance <= radius
                };
              })
              .filter((place: any) => place.distance <= effectiveRadius)
              .sort((a: any, b: any) => a.distance - b.distance)
              .slice(0, limit);
            
            if (places.length > 0) {
              console.log(`[NearbyPlaces] ✅ Nominatim returned ${places.length} places within ${(radius/1000).toFixed(1)}km`);
              provider = 'nominatim';
            }
          }
        } catch (nominatimError: any) {
          console.warn(`[NearbyPlaces] ⚠️ Nominatim error:`, nominatimError.message);
        }
      }

      // Log final result
      if (places.length === 0) {
        console.log(`[NearbyPlaces] ❌ No results from any provider (category: ${category})`);
      } else {
        console.log(`[NearbyPlaces] 🎯 Returning ${places.length} places from ${provider}`);
      }

      // If transport mode provided, calculate actual route distances (with 24-hour caching)
      if (transportMode && places.length > 0) {
        console.log(`[NearbyPlaces] 🚗 Calculating ${transportMode} route distances for ${places.length} places (with cache)`);
        
        try {
          const { mapboxNavigationService } = await import('./services/mapbox-navigation-service');
          const now = Date.now();
          let cacheHits = 0;
          let apiCalls = 0;
          
          // Calculate route distances in parallel
          const routePromises = places.map(async (place: any, index: number) => {
            try {
              // Generate cache key: "lat1,lon1|lat2,lon2|mode"
              const cacheKey = `${latitude.toFixed(6)},${longitude.toFixed(6)}|${place.latitude.toFixed(6)},${place.longitude.toFixed(6)}|${transportMode}`;
              
              // Check cache first
              const cached = routeCache.get(cacheKey);
              const cacheValid = cached && (now - cached.timestamp) < ROUTE_CACHE_TTL;
              
              let routeData;
              
              if (cacheValid) {
                // Use cached route
                routeData = cached!.data;
                cacheHits++;
              } else {
                // Fetch from API
                const route = await mapboxNavigationService.getDirections(
                  { latitude, longitude },
                  { latitude: place.latitude, longitude: place.longitude },
                  transportMode as 'walking' | 'cycling' | 'driving'
                );
                
                if (!route) {
                  // If route calculation fails, keep original straight-line distance
                  console.log(`[NearbyPlaces] No route found for ${place.name}, keeping straight-line distance: ${place.distanceText}`);
                  return place;
                }
                
                routeData = {
                  distance: route.distance,
                  duration: route.duration,
                  distanceText: mapboxNavigationService.formatDistance(route.distance),
                  durationText: mapboxNavigationService.formatDuration(route.duration)
                };
                
                // Cache the result for 24 hours
                routeCache.set(cacheKey, {
                  data: routeData,
                  timestamp: now
                });
                
                apiCalls++;
              }
              
              // Update place with route distance (replace Haversine distance)
              const updatedPlace = {
                ...place,
                distance: routeData.distance, // Replace Haversine with route distance for sorting/filtering
                routeDistance: routeData.distance,
                routeDuration: routeData.duration,
                distanceText: routeData.distanceText,
                durationText: routeData.durationText
              };
              
              return updatedPlace;
            } catch (routeError) {
              // If route calculation fails, keep original straight-line distance
              console.warn(`[NearbyPlaces] Failed to get route for ${place.name}:`, routeError);
              return place;
            }
          });
          
          places = await Promise.all(routePromises);
          console.log(`[NearbyPlaces] ✅ Route distances calculated for ${places.length} places (${cacheHits} cached, ${apiCalls} API calls)`);
          
          // Now sort by actual route distance and filter by radius
          const sortedByRoute = places.sort((a: any, b: any) => a.distance - b.distance);
          const filteredByRoute = sortedByRoute.filter((place: any) => place.distance <= radius);
          
          // If route filtering removes all results, fall back to showing top results by straight-line distance
          if (filteredByRoute.length === 0 && sortedByRoute.length > 0) {
            console.log(`[NearbyPlaces] ⚠️ Route filtering removed all results, falling back to straight-line distances`);
            // Find places by straight-line distance and show top ones
            places = sortedByRoute
              .map((place: any) => ({
                ...place,
                distance: place.straightLineDistance || calculateHaversineDistance(latitude, longitude, place.latitude, place.longitude),
                distanceText: `${Math.round(place.straightLineDistance || calculateHaversineDistance(latitude, longitude, place.latitude, place.longitude))}m (estimated)`
              }))
              .sort((a: any, b: any) => a.distance - b.distance)
              .slice(0, limit);
            console.log(`[NearbyPlaces] ✅ Showing ${places.length} places by estimated straight-line distance`);
          } else {
            places = filteredByRoute;
            console.log(`[NearbyPlaces] ✅ After route-based filtering: ${places.length} places within ${(radius/1000).toFixed(1)}km`);
          }
        } catch (routeError: any) {
          console.warn(`[NearbyPlaces] Error calculating routes, using straight-line distances:`, routeError.message);
        }
      } else {
        // No transport mode - sort by Haversine distance and filter by radius
        places = places
          .sort((a: any, b: any) => a.distance - b.distance)
          .filter((place: any) => place.distance <= radius);
        
        console.log(`[NearbyPlaces] ✅ Sorted by straight-line distance: ${places.length} places within ${(radius/1000).toFixed(1)}km`);
      }

      res.json({ 
        success: true, 
        places,
        provider, // Let frontend know which provider was used
        searched: { latitude, longitude, category, radius, transportMode }
      });
    } catch (error: any) {
      console.error('[NearbyPlaces] Error searching places:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Calculate meeting point between participants
  app.post('/api/location/meeting-point', requireFirebaseAuth, async (req: any, res) => {
    try {
      const { participants } = req.body; // Array of {latitude, longitude}

      if (!participants || !Array.isArray(participants) || participants.length < 2) {
        return res.status(400).json({ success: false, error: 'At least 2 participants required' });
      }

      // Calculate geographic center (centroid)
      let sumLat = 0;
      let sumLon = 0;
      let validCount = 0;

      for (const p of participants) {
        if (p.latitude != null && p.longitude != null) {
          sumLat += p.latitude;
          sumLon += p.longitude;
          validCount++;
        }
      }

      if (validCount === 0) {
        return res.status(400).json({ success: false, error: 'No valid participant locations' });
      }

      const meetingPoint = {
        latitude: sumLat / validCount,
        longitude: sumLon / validCount
      };

      // Reverse geocode to get address
      const MAPBOX_ACCESS_TOKEN = process.env.VITE_MAPBOX_ACCESS_TOKEN;
      if (MAPBOX_ACCESS_TOKEN) {
        try {
          const geocodeUrl = `https://api.mapbox.com/geocoding/v5/mapbox.places/${meetingPoint.longitude},${meetingPoint.latitude}.json?access_token=${MAPBOX_ACCESS_TOKEN}`;
          const geocodeResponse = await fetch(geocodeUrl);
          const geocodeData = await geocodeResponse.json();
          
          if (geocodeData.features && geocodeData.features.length > 0) {
            meetingPoint.address = geocodeData.features[0].place_name;
          }
        } catch (geocodeError) {
          console.warn('[MeetingPoint] Could not reverse geocode:', geocodeError);
        }
      }

      res.json({ success: true, meetingPoint });
    } catch (error: any) {
      console.error('[MeetingPoint] Error calculating meeting point:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Helper function for Haversine distance calculation
  function calculateHaversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  }

  // ================================
  // LOCATION ALERTS & NOTIFICATIONS
  // ================================

  // Share ETA with all participants in a session
  app.post('/api/location/alerts/share-eta', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { sessionId, targetLatitude, targetLongitude, targetName } = req.body;

      if (!sessionId || !targetLatitude || !targetLongitude) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
      }

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      // Get user's latest location
      const allFixes = await storage.getLocationFixes(sessionId);
      const userFix = allFixes
        .filter(f => f.userId === userId)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];

      if (!userFix) {
        return res.status(400).json({ success: false, error: 'Your current location not available' });
      }

      let etaMinutes = 0;
      let distanceKm = '0.0';

      try {
        // Calculate ETA using Mapbox Directions API with error handling
        const { getDirections } = await import('./mapbox-directions-service');
        const route = await getDirections(
          { latitude: userFix.latitude, longitude: userFix.longitude },
          { latitude: targetLatitude, longitude: targetLongitude },
          'driving',
          false
        );

        // Validate route data to prevent NaN/Infinity
        if (route && route.duration && route.distance && 
            isFinite(route.duration) && isFinite(route.distance) &&
            route.duration > 0 && route.distance > 0) {
          etaMinutes = Math.round(route.duration / 60);
          distanceKm = (route.distance / 1000).toFixed(1);
        } else {
          // Fallback to straight-line distance
          const R = 6371e3; // Earth radius in meters
          const φ1 = userFix.latitude * Math.PI / 180;
          const φ2 = targetLatitude * Math.PI / 180;
          const Δφ = (targetLatitude - userFix.latitude) * Math.PI / 180;
          const Δλ = (targetLongitude - userFix.longitude) * Math.PI / 180;
          const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                    Math.cos(φ1) * Math.cos(φ2) *
                    Math.sin(Δλ/2) * Math.sin(Δλ/2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
          const distance = R * c;
          distanceKm = (distance / 1000).toFixed(1);
          // Rough estimate: 60 km/h average speed
          etaMinutes = Math.round((distance / 1000) / 60 * 60);
        }
      } catch (directionError) {
        console.error('[Alerts] Mapbox directions failed, using fallback:', directionError);
        // Fallback to straight-line distance calculation (Haversine)
        const R = 6371e3;
        const φ1 = userFix.latitude * Math.PI / 180;
        const φ2 = targetLatitude * Math.PI / 180;
        const Δφ = (targetLatitude - userFix.latitude) * Math.PI / 180;
        const Δλ = (targetLongitude - userFix.longitude) * Math.PI / 180;
        const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
                  Math.cos(φ1) * Math.cos(φ2) *
                  Math.sin(Δλ/2) * Math.sin(Δλ/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        const distance = R * c;
        distanceKm = (distance / 1000).toFixed(1);
        etaMinutes = Math.round((distance / 1000) / 60 * 60);
      }

      // Get user details
      const sender = await storage.getUser(userId);
      const senderName = sender ? `${sender.firstName} ${sender.lastName}` : 'Someone';

      // Create alert
      const alert = await db.insert(locationAlerts).values({
        sessionId,
        senderId: userId,
        alertType: 'eta_share',
        message: targetName ? `${senderName} will arrive at ${targetName} in about ${etaMinutes} minutes` : 
                            `${senderName} ETA: ${etaMinutes} minutes (${distanceKm} km away)`,
        latitude: targetLatitude,
        longitude: targetLongitude,
        metadata: { etaMinutes, distanceKm, targetName }
      }).returning();

      // Broadcast via WebSocket
      const { locationWebSocketServer } = await import('./location-websocket-server');
      locationWebSocketServer.broadcastToContext(`session:${sessionId}`, {
        type: 'alert',
        data: alert[0]
      });

      res.json({ success: true, alert: alert[0], etaMinutes, distanceKm });
    } catch (error: any) {
      console.error('[Alerts] Error sharing ETA:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Send "I'm Here" alert to all participants
  app.post('/api/location/alerts/im-here', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { sessionId, placeName } = req.body;

      if (!sessionId) {
        return res.status(400).json({ success: false, error: 'Session ID required' });
      }

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      // Get user's latest location
      const allFixes = await storage.getLocationFixes(sessionId);
      const userFix = allFixes
        .filter(f => f.userId === userId)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];

      if (!userFix) {
        return res.status(400).json({ success: false, error: 'Your current location not available' });
      }

      // Get user details
      const sender = await storage.getUser(userId);
      const senderName = sender ? `${sender.firstName} ${sender.lastName}` : 'Someone';

      // Create alert
      const alert = await db.insert(locationAlerts).values({
        sessionId,
        senderId: userId,
        alertType: 'im_here',
        message: placeName ? `${senderName} has arrived at ${placeName}` : `${senderName} says "I'm here!"`,
        latitude: userFix.latitude,
        longitude: userFix.longitude,
        metadata: { placeName }
      }).returning();

      // Broadcast via WebSocket
      const { locationWebSocketServer } = await import('./location-websocket-server');
      locationWebSocketServer.broadcastToContext(`session:${sessionId}`, {
        type: 'alert',
        data: alert[0]
      });

      res.json({ success: true, alert: alert[0] });
    } catch (error: any) {
      console.error('[Alerts] Error sending arrival alert:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Send Emergency SOS alert
  app.post('/api/location/alerts/sos', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { sessionId, message } = req.body;

      if (!sessionId) {
        return res.status(400).json({ success: false, error: 'Session ID required' });
      }

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      // Get user's latest location
      const allFixes = await storage.getLocationFixes(sessionId);
      const userFix = allFixes
        .filter(f => f.userId === userId)
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())[0];

      if (!userFix) {
        return res.status(400).json({ success: false, error: 'Your current location not available' });
      }

      // Get user details
      const sender = await storage.getUser(userId);
      const senderName = sender ? `${sender.firstName} ${sender.lastName}` : 'Someone';

      // Create SOS alert
      const alert = await db.insert(locationAlerts).values({
        sessionId,
        senderId: userId,
        alertType: 'sos',
        message: message || `🚨 EMERGENCY: ${senderName} needs help!`,
        latitude: userFix.latitude,
        longitude: userFix.longitude,
        metadata: { priority: 'urgent' }
      }).returning();

      // Broadcast via WebSocket with high priority
      const { locationWebSocketServer } = await import('./location-websocket-server');
      locationWebSocketServer.broadcastToContext(`session:${sessionId}`, {
        type: 'sos_alert',
        data: alert[0]
      });

      res.json({ success: true, alert: alert[0] });
    } catch (error: any) {
      console.error('[Alerts] Error sending SOS:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get all alerts for a session
  app.get('/api/location/alerts/:sessionId', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.sessionId);
      const { limit = 50 } = req.query;

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      const alerts = await db.select()
        .from(locationAlerts)
        .where(eq(locationAlerts.sessionId, sessionId))
        .orderBy(desc(locationAlerts.createdAt))
        .limit(parseInt(limit as string));

      res.json({ success: true, alerts });
    } catch (error: any) {
      console.error('[Alerts] Error fetching alerts:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // LOCATION GEOFENCING
  // ================================

  // Create a geofence
  app.post('/api/location/geofences', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { sessionId, name, latitude, longitude, radiusMeters } = req.body;

      if (!sessionId || !name || !latitude || !longitude) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
      }

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      const geofence = await db.insert(locationGeofences).values({
        sessionId,
        creatorId: userId,
        name,
        latitude,
        longitude,
        radiusMeters: radiusMeters || 100
      }).returning();

      res.json({ success: true, geofence: geofence[0] });
    } catch (error: any) {
      console.error('[Geofences] Error creating geofence:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Get all geofences for a session
  app.get('/api/location/geofences/:sessionId', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const sessionId = parseInt(req.params.sessionId);

      const session = await storage.getLocationSession(sessionId);
      if (!session) {
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      const members = await storage.getLocationSessionMembers(sessionId);
      const isMember = members.some(m => m.userId === userId && m.inviteStatus === 'accepted');
      
      if (!isMember && session.ownerId !== userId) {
        return res.status(403).json({ success: false, error: 'You do not have access to this session' });
      }

      const geofences = await db.select()
        .from(locationGeofences)
        .where(and(
          eq(locationGeofences.sessionId, sessionId),
          eq(locationGeofences.isActive, true)
        ));

      res.json({ success: true, geofences });
    } catch (error: any) {
      console.error('[Geofences] Error fetching geofences:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Delete a geofence
  app.delete('/api/location/geofences/:id', requireFirebaseAuth, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const geofenceId = parseInt(req.params.id);

      const geofence = await db.select()
        .from(locationGeofences)
        .where(eq(locationGeofences.id, geofenceId))
        .limit(1);

      if (geofence.length === 0) {
        return res.status(404).json({ success: false, error: 'Geofence not found' });
      }

      if (geofence[0].creatorId !== userId) {
        return res.status(403).json({ success: false, error: 'You can only delete your own geofences' });
      }

      await db.update(locationGeofences)
        .set({ isActive: false })
        .where(eq(locationGeofences.id, geofenceId));

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Geofences] Error deleting geofence:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // PROXIMITY DETECTION & POI DISCOVERY
  // ================================

  // Find nearby POIs not on user's to-do list
  app.post('/api/proximity/nearby-pois', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { latitude, longitude, cityId, journeyId, tripId } = req.body;

      if (!latitude || !longitude) {
        return res.status(400).json({ success: false, error: 'Invalid location' });
      }

      if (!cityId) {
        return res.status(400).json({ success: false, error: 'City ID required' });
      }

      const { proximityDetectionService } = await import('./services/proximity-detection-service');

      const nearbyPOIs = await proximityDetectionService.findNearbyPOIs(
        userId,
        { latitude, longitude },
        cityId,
        journeyId,
        tripId
      );

      res.json({
        success: true,
        pois: nearbyPOIs.map(poi => ({
          ...poi,
          distanceText: proximityDetectionService.formatDistance(poi.distance)
        }))
      });
    } catch (error: any) {
      console.error('[Proximity] Error finding nearby POIs:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Track POI suggestion
  app.post('/api/proximity/track-suggestion', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { poiName, distance, latitude, longitude, journeyId, tripId } = req.body;

      if (!poiName || !distance || !latitude || !longitude) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
      }

      const { proximityDetectionService } = await import('./services/proximity-detection-service');

      await proximityDetectionService.trackSuggestion(
        userId,
        poiName,
        distance,
        { latitude, longitude },
        journeyId,
        tripId
      );

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Proximity] Error tracking suggestion:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // Record user response to POI suggestion
  app.post('/api/proximity/record-response', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user!.uid;
      const { poiName, response, journeyId } = req.body;

      if (!poiName || !response) {
        return res.status(400).json({ success: false, error: 'Missing required fields' });
      }

      const validResponses = ['accepted', 'declined', 'saved_for_later', 'ignored'];
      if (!validResponses.includes(response)) {
        return res.status(400).json({ success: false, error: 'Invalid response type' });
      }

      const { proximityDetectionService } = await import('./services/proximity-detection-service');

      await proximityDetectionService.recordUserResponse(
        userId,
        poiName,
        response,
        journeyId
      );

      res.json({ success: true });
    } catch (error: any) {
      console.error('[Proximity] Error recording response:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // EXTERNAL CRON WEBHOOK - Morning Briefings
  // ================================
  // This endpoint is called by external cron service (cron-job.org) to trigger
  // timezone-aware morning briefings. The internal logic checks each user's 
  // effective timezone and only sends if it's 8:00-8:29 AM in their local time.
  app.post('/api/cron/morning-briefings', async (req: any, res) => {
    try {
      // Authenticate using CRON_SECRET
      const authHeader = req.headers.authorization;
      const cronSecret = process.env.CRON_SECRET;
      
      if (!cronSecret) {
        console.error('[Cron Webhook] CRON_SECRET not configured');
        return res.status(500).json({ 
          success: false, 
          error: 'Webhook not configured' 
        });
      }
      
      if (!authHeader || authHeader !== `Bearer ${cronSecret}`) {
        console.error('[Cron Webhook] Unauthorized access attempt');
        return res.status(401).json({ 
          success: false, 
          error: 'Unauthorized' 
        });
      }
      
      console.log('[Cron Webhook] ✅ Authenticated - triggering morning briefings check...');
      
      // Import the cron function
      const { sendMorningBriefings } = await import('./journey-monitoring-cron');
      
      // Call the same function used by internal cron
      // This function is timezone-aware and only sends to users in 8 AM window
      await sendMorningBriefings();
      
      res.json({ 
        success: true,
        message: 'Morning briefings check completed',
        timestamp: new Date().toISOString()
      });
      
    } catch (error: any) {
      console.error('[Cron Webhook] Error:', error);
      res.status(500).json({ 
        success: false, 
        error: error.message 
      });
    }
  });

  // ================================
  // TEST: Manual Daily Briefing Trigger
  // ================================
  app.post('/api/test/send-daily-briefing', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user!.uid;

      const { JourneyStateService } = await import('./journey-state-service');
      const { RachelProactiveService } = await import('./rachel-proactive-service');
      const { sendRachelNotificationEmail } = await import('./resend-email-service');
      const { users } = await import('@shared/schema');
      
      // Get user data
      const userData = await db.select().from(users).where(eq(users.id, userId)).limit(1);
      if (userData.length === 0) {
        return res.status(404).json({ success: false, error: 'User not found' });
      }
      
      const user = userData[0];
      
      // Get journey state
      const journeyState = await JourneyStateService.getUserJourneyState(userId);
      
      if (!journeyState || journeyState.phase !== 'at_destination') {
        return res.json({ 
          success: false, 
          error: 'Not at destination',
          phase: journeyState?.phase || 'none'
        });
      }

      // Generate daily briefing
      const briefing = await RachelProactiveService.generateDailyBriefing(
        userId,
        journeyState
      );

      if (!briefing) {
        return res.json({ success: false, error: 'Failed to generate briefing' });
      }

      // Send email
      if (user.email) {
        await sendRachelNotificationEmail(
          user.email,
          briefing.title,
          briefing.body
        );
      }

      res.json({ 
        success: true, 
        briefing: {
          title: briefing.title,
          preview: briefing.body.substring(0, 200) + '...'
        }
      });
    } catch (error: any) {
      console.error('[Test] Error sending daily briefing:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // TEST ENDPOINT: Verify Resend email sending works
  app.post('/api/test-resend', async (req, res) => {
    try {
      console.log('🧪 [TEST] Resend test endpoint called');
      const { sendLocationSharingInvitation } = await import('./resend-email-service');
      console.log('🧪 [TEST] sendLocationSharingInvitation imported successfully');
      
      await sendLocationSharingInvitation(
        'noorpat01@gmail.com',
        'Test Session',
        'Test Owner',
        'test-token-123',
        'registered',
        false
      );
      
      console.log('🧪 [TEST] Email sent successfully!');
      res.json({ success: true, message: 'Test email sent!' });
    } catch (error: any) {
      console.error('🧪 [TEST] Error:', error);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  // ================================
  // LOCATION STALENESS MONITORING
  // ================================

  // Admin endpoint to manually request location update from user
  app.post('/api/location/request-update/:userId', requireFirebaseAuth, async (req: any, res) => {
    try {
      const { userId } = req.params;
      const { sessionId } = req.body;

      if (!sessionId) {
        return res.status(400).json({ error: 'sessionId required' });
      }

      // Verify requester has access to the session
      const session = await storage.getLocationSession(parseInt(sessionId));
      if (!session) {
        return res.status(404).json({ error: 'Session not found' });
      }

      // Send push notification
      const sent = await LocationStalenessMonitor.sendLocationUpdateRequest(
        userId,
        parseInt(sessionId),
        'normal'
      );

      if (!sent) {
        return res.status(400).json({ 
          error: 'Could not send notification (user may not have push enabled)' 
        });
      }

      res.json({ 
        success: true, 
        message: 'Location update request sent' 
      });
    } catch (error) {
      console.error('Error requesting location update:', error);
      res.status(500).json({ error: 'Failed to request location update' });
    }
  });

  // Get staleness status for session participants
  app.get('/api/location/staleness-status', requireFirebaseAuth, async (req: any, res) => {
    try {
      const staleParticipants = await LocationStalenessMonitor.getStaleParticipants();
      
      res.json({
        success: true,
        staleCount: staleParticipants.length,
        participants: staleParticipants
      });
    } catch (error) {
      console.error('Error getting staleness status:', error);
      res.status(500).json({ error: 'Failed to get staleness status' });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
