# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It aims to be a leading AI travel platform, operating on a freemium model with premium subscriptions and affiliate partnerships, enhancing the entire travel experience from planning to real-time support. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, robust booking management, and real-time location sharing.

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream

Testing Notes:
- **Stripe Testing**: COMPLETELY DEFERRED until Phase 4 (App Store launch). DO NOT request Stripe testing secrets or attempt Stripe testing. DO NOT show Stripe testing messages.
- **E2E Testing (run_test)**: COMPLETELY DEFERRED until Phase 4. The run_test tool requires Stripe testing secrets, so skip all playwright-based testing until app store submission.
- **Manual Testing**: Verify features manually through browser interaction and log inspection until Phase 4.

## Recent Changes (Nov 9, 2025)

### External Cron Architecture - Replit Hibernation Solution
**Problem:** Replit Workspace servers hibernate after periods of inactivity, causing internal cron jobs to stop running. This prevented morning briefings from being sent reliably at 8 AM local time.

**Solution:** Implemented webhook-based architecture using external cron service (cron-job.org) that pings server hourly to ensure availability during critical morning briefing windows (7-9 AM across all timezones).

**Implementation:**
1. Created secure webhook endpoint `/api/cron/morning-briefings` with Bearer token authentication
2. Added `CRON_SECRET` environment variable for webhook security (auto-generated UUID)
3. External cron-job.org calls webhook hourly (every hour on the hour)
4. Webhook wakes server if hibernating and triggers `sendMorningBriefings()`
5. Zero-cost operation using free tier of cron-job.org (15 requests/hour limit)

**Security:**
- Webhook requires `Authorization: Bearer <CRON_SECRET>` header
- Returns 401 Unauthorized if secret missing/invalid
- CRON_SECRET never committed to repository (environment variable only)

**Impact:**
- Morning briefings work reliably even when server hibernates
- Automatic server wake-up during critical hours
- Production-ready with comprehensive setup guide (CRON_SETUP_GUIDE.md)
- Maintains zero operational cost architecture

**Files Modified:**
- `server/routes.ts` - Added webhook endpoint
- `CRON_SETUP_GUIDE.md` - External cron setup instructions

## Previous Changes (Nov 8, 2025)

### Rachel AI Email Spam Fix - Daily Briefings
**Problem:** Rachel sending multiple emails every few minutes instead of ONE consolidated daily briefing at 8 AM local time.

**Root Cause:** 
1. `checkActiveJourneys()` called `determineProactiveAction()` which generated daily briefings every 30 minutes (no time restriction)
2. No deduplication system to prevent duplicate notifications

**Solution:** 
1. Created `rachelAlerts` table with UNIQUE constraint on (userId, alertKey) to track sent notifications and prevent race conditions
2. Created `AlertTrackingService` with deduplication logic (`hasDailyBriefingBeenSentToday()`, `recordDailyBriefing()`)
3. Enhanced `generateDailyBriefing()` to include comprehensive content in ONE email:
   - Sightseeing suggestions based on hotel location
   - Food recommendations for the city
   - Weather forecast with practical tips
4. Updated `sendMorningBriefings()` in journey-monitoring-cron to check for duplicates before sending
5. Removed daily briefing generation from `determineProactiveAction()` - now exclusively handled by `sendMorningBriefings()` at 8:00-8:29 AM

**Impact:** 
- Email spam eliminated - Rachel sends exactly ONE daily briefing per day
- Briefings only sent at 8:00-8:29 AM in user's effective timezone (home or destination)
- Comprehensive content (sightseeing, food, weather) in single beautiful email
- Production-ready with race condition protection via database UNIQUE constraint

**Files Modified:**
- `shared/schema.ts` - Added rachelAlerts table
- `server/alert-tracking-service.ts` - New deduplication service
- `server/rachel-proactive-service.ts` - Enhanced daily briefing content
- `server/journey-monitoring-cron.ts` - Added deduplication checks

## Previous Changes (Nov 7, 2025)

### FlightWatch Critical Fix - Missing Arrival Notifications
**Problem:** System failed to detect flight landings when tracking APIs (OpenSky, AeroDataBox) returned no data. FlightWatch would return early without checking if the scheduled arrival time had passed, causing missed arrival notifications.

**Root Cause:** API data gaps for landed flights - OpenSky doesn't track landed flights, AeroDataBox occasionally returns 404 for valid flights.

**Solution:** Added time-based fallback in `flight-watch.service.ts`. If no real-time data AND 30+ minutes past scheduled arrival, system assumes landing and triggers notifications using `scheduled_timeout` method.

**Impact:** Arrival notifications now work reliably even when APIs fail. System uses synthetic FlightState (grounded, zero altitude/velocity) to trigger standard landing workflow.

**Trade-off:** 30-minute threshold risks false positives for flights delayed >30min. Future enhancement: confirm departure before assuming landing.

## Previous Changes (Nov 6, 2025)

### Journey Phase Bug Fix
**Problem:** Hotel/car bookings with date-only (no time) were parsed as midnight UTC, causing premature "at_destination" phase before flight departure.

**Solution:** Modified `journey-state-service.ts` to prioritize first FLIGHT for determining departure/departure_soon phases instead of first booking (any type).

**Impact:** Correctly shows pre-departure phases when users have hotel reservations before their flight.

### 90-Minute Departure Notification
**Feature Added:** Implemented missing 90-minute pre-departure notification in `flight-monitoring-cron.ts`.

**Capabilities:**
- Automatic email + push notification 90 minutes before departure
- TSA wait time estimates for departure airport
- Pre-flight checklist (check-in, boarding pass, ID, security tips)
- One-time per flight (tracked via `rachel_departure_90min` alert key)
- Runs every 30 minutes via cron job

**Files Modified:**
- `server/flight-monitoring-cron.ts` - Added notification logic (lines 96-168)
- `server/resend-email-service.ts` - Reused existing `sendRachelNotificationEmail` function

### FlightWatch Stability Fix
**Problem:** Server crashed with "sql is not defined" error when tracking flights.

**Solution:** Replaced non-existent `db.$increment()` with Drizzle's `sql` template literal syntax:
```typescript
pollCount: sql`${flightArrivalTracking.pollCount} + 1`
```

**Impact:** FlightWatch service now runs without crashes, properly tracking poll counts and error counts.

## System Architecture

### Frontend
- **Framework**: React 18 (TypeScript, Vite), PWA support
- **Styling**: Tailwind CSS (Netflix-inspired dark theme), Radix UI with shadcn/ui
- **State Management**: TanStack React Query, React hooks
- **Routing**: Wouter
- **UI/UX Decisions**: Responsive design, consistent navigation, Trip Detail View, Flight Cards (TripIt-style with timeline view, status badges, expandable details), Journey Hierarchy System, Intelligent Duplicate Detection, Optimized Unsplash integration, Guest Permissions (three-tier system), Zero-Cost City Search, Authentication UX, City Environmental Data Bar.

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: Resend
- **Technical Implementations**:
    - **AI Travel Agent & Companion (Rachel)**: Claude and DeepSeek-powered, multilingual, conversational planning with journey context, preference learning, proactive assistance, natural voice (Google Neural TTS), real-time search, booking intelligence, international travel & visa expertise, chronological trip awareness, and passport memory.
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, interests.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, conditional AdSense.
    - **Booking Import**: Intelligent AI-powered email parser (DeepSeek/Claude) for extracting bookings, saving data in a consistent nested structure, and auto-assigning to trips.
    - **Flight Data**: Unified Flight Search System with multi-source aggregation, caching, affiliate deep-linking. AeroDataBox for schedules, delays, gate info. OpenSky Network & FlightAware AeroAPI for real-time tracking.
    - **White-Label Flight Booking Interface**: Combines Kiwi.com + Expedia features.
    - **Dynamic AI Hero Messages**: DeepSeek-powered rotating messages.
    - **Comprehensive Airport Database**: 29k+ worldwide airports with intelligent search.
    - **City Autocomplete**: OSM Nominatim-powered.
    - **Smart Date Selection**: Intelligent date pickers with local timezone support.
    - **Hotel Search System**: 4-tier multi-source aggregation.
    - **Activity Integrations**: GetYourGuide and Viator with intelligent city discovery.
    - **Trip Management**: Auto-detection of flights to trips, trip merge, booking decouple, smart journey/trip assignment, mobile-optimized booking cards, intelligent travel flow sorting, train booking support.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating (currently all features free during beta).
    - **Monitoring & Uptime**: Health check endpoints, internal status dashboard, external monitoring.
    - **Car Rental Search**: RentalCars.com affiliate integration.
    - **Journey Sharing System**: Three modes (Collaborative Edit, Fork Copy, View Only) with granular permissions, email invitations, and duplicate prevention.
    - **Universal Airport Timezone System**: Commercial-grade timezone-aware flight duration calculations.
    - **Multi-Channel Notification System**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email (Resend) and web push notifications. SMS deferred.
    - **Rachel Proactivity System**: Comprehensive journey monitoring across 6 phases (pre_departure, departure_soon, in_transit, at_destination, returning_home, post_trip). Fully timezone-aware cron scheduling for personalized morning briefings and departure reminders based on user local time. Rachel AI chat enhanced with journey state awareness and location-specific assistance.
    - **Real-Time Location Sharing System**: ZERO OPERATIONAL COST using Browser Geolocation API, WebSockets, and Mapbox APIs (free tier). Free for all users during beta. Features granular trip/city-specific permissions, real-time participant tracking, interactive Mapbox map with swipeable bottom sheet, intelligent GPS-based travel mode detection (walking/driving) with manual override. Address autocomplete, route visualization, turn-by-turn directions. WebSocket server for location updates. Rachel AI provides location intelligence including proactive POI discovery, navigation commands ("Take me to X", "How far is X?", "Show me the route", "Where is [person]?", "What's nearby?"). Emergency Alert System with multi-channel broadcast. GDPR Privacy Compliance with comprehensive notice, 30-day retention, visibility controls, and "Delete All Location History" functionality.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories.
- **Journey Hierarchy**: `tripJourneys` (parent records), `trips` (city segment records linked to journey).

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: Resend
- **Push Notifications**: Web Push API with VAPID
- **SMS Service**: Twilio (DEFERRED)
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: OpenStreetMap Nominatim, Mapbox Directions/Geocoding APIs
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor, Kiwi.com, Partnerize
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Data**: AeroDataBox via RapidAPI
- **Flight Tracking & Monitoring**: OpenSky Network, FlightAware AeroAPI
- **Real-Time Flight Search**: Amadeus Self-Service API, Custom Puppeteer Scraper, Oxylabs Web Scraper API
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)