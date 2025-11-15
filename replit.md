# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It operates on a freemium model with premium subscriptions and affiliate partnerships, enhancing the entire travel experience. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, robust booking management, and real-time location sharing. The project aims to be a leading AI travel platform.

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream

Testing Notes:
- **Stripe Testing**: COMPLETELY DEFERRED until Phase 4 (App Store launch). DO NOT request Stripe testing secrets or attempt Stripe testing. DO NOT show Stripe testing messages.
- **E2E Testing (run_test)**: COMPLETELY DEFERRED until Phase 4. The run_test tool requires Stripe testing secrets, so skip all playwright-based testing until app store submission.
- **Manual Testing**: Verify features manually through browser interaction and log inspection until Phase 4.

## System Architecture

### Frontend
- **Framework**: React 18 (TypeScript, Vite), PWA support
- **Styling**: Tailwind CSS (Netflix-inspired dark theme), Radix UI with shadcn/ui
- **State Management**: TanStack React Query, React hooks
- **Routing**: Wouter
- **UI/UX Decisions**: Responsive design, consistent navigation, Trip Detail View, Flight Cards (TripIt-style with timeline, status badges, expandable details), Journey Hierarchy System, Intelligent Duplicate Detection, Optimized Unsplash integration, Guest Permissions (three-tier system), Zero-Cost City Search, Authentication UX, City Environmental Data Bar.
- **Mobile-First Design**: iOS safe area support (notch, home indicator), MobileSafeAreaLayout component for consistent viewport behavior, responsive touch targets (44px+), PWA-ready with manifest.json and service worker.
- **iOS Safari Limitations**: Web push notifications are NOT supported on iOS Safari (Apple restriction). Rachel notifications work via email (Resend) on all devices; web push only works on Android/Desktop browsers. Native iOS app required for push notifications on iPhone/iPad.

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: Resend
- **Technical Implementations**:
    - **AI Travel Agent & Companion (Rachel)**: Claude and DeepSeek-powered, multilingual, conversational planning with journey context, preference learning, proactive assistance, natural voice (Google Neural TTS), real-time search, booking intelligence, international travel & visa expertise, chronological trip awareness, and passport memory. **Conversational Quality Enhancement (Nov 2025)**: Location normalizer expands state/province abbreviations (CA→California, NY→New York) with country-aware disambiguation for NT collision (Canadian Northwest Territories vs Australian Northern Territory). All location data normalized before DeepSeek AI processing for natural speech output. **Flexible Voice Selection System (Nov 2025)**: Dual-gender voice profiles across all personalities (calm/enthusiastic/professional/warm) and 13 languages (en-US, en-GB, es-ES, es-US, fr-FR, fr-CA, de-DE, it-IT, pt-BR, pt-PT, ja-JP, ko-KR, zh-CN, ru-RU, hi-IN, ar-SA). Rachel defaults to female voice (her core identity) but users can request male voice via conversation ("use male voice") or UI toggle. Three-tier preference system: Session override (localStorage) > Profile preference (database) > Default (female/calm). Backend NLP detects voice change intents; frontend useVoicePreference hook manages precedence. Profile settings allow saving preferences for future sessions. **Audio Queue Management & Conversation Intelligence (Nov 2025)**: Set-based audio instance tracking eliminates voice overlap by stopping all active audio before new responses. Conversation context system tracks user interruptions and maintains natural dialogue flow across back-and-forth exchanges. Interruption flags automatically reset after responses to prevent stale context.
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, interests.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, conditional AdSense.
    - **Booking Import**: AI-powered email parser (DeepSeek/Claude) for extracting bookings.
    - **Flight Data**: Unified Flight Search System with multi-source aggregation, caching, affiliate deep-linking. AeroDataBox for schedules, delays, gate/terminal info (reliable when available, typically 1-2 hours before arrival; does NOT provide baggage carousel data). OpenSky Network & FlightAware AeroAPI for real-time tracking. **Puppeteer Web Scraper (OPERATIONAL)**: Zero-cost unlimited flight lookups via FlightStats.com using system Chromium (`/nix/store/.../chromium-125.0.6422.141/bin/chromium`). Successfully resolved Nix dependency issues by installing 16+ system libraries (chromium, dbus, gtk3, X11, mesa, etc.) and configuring Puppeteer to use NixOS system Chromium with puppeteer-extra-plugin-stealth for bot detection evasion. Scraper successfully extracts route, status, departure times, and airport data in ~5 seconds with date-specific lookups. FlightStats chosen over FlightAware (strong bot detection) and Flightradar24 (strong bot detection, causes timeouts) due to weakest bot detection. **Timezone-Aware Duration Calculation**: Scraper now calculates flight duration using Universal Airport Timezone System, properly accounting for timezone differences (e.g., BOS EST→SFO PST correctly shows 6h 52m instead of 3h 52m). **Timezone Abbreviation Display**: Flight cards now display timezone abbreviations (PST/PDT/EST/EDT etc.) alongside departure/arrival times using Intl.DateTimeFormat, with GET /api/travel-bookings/:id enriching responses with departureTimezoneAbbr/arrivalTimezoneAbbr fields. Enhanced flight card layout with improved Flight Details expandable section. **Aircraft Code Translation System**: Backend normalizeFlightBooking() translates IATA equipment codes (e.g., "738") to human-readable names ("Boeing 737-800") via comprehensive mapper in server/utils/aircraft-codes.ts (70+ aircraft types); flight cards display full aircraft names in Flight Details section only. **Flight Card Cache Invalidation**: Delete mutation properly invalidates /api/trips and /api/journeys caches, preventing disappearing card regression. **Robust Data Structure Support**: Backend normalizeFlightBooking() function now derives startDate/endDate/startTime/endTime from both nested (details.departure.airport) and flat (details.departureAirport) formats; POST/PUT routes support multi-provider API formats with fallbacks for marketingCarrier/operatingCarrier; PUT handler preserves existing timezone data on partial updates (e.g., editing notes/status). **Future Flight Coverage**: FlightStats successfully retrieves flights beyond ±3 days (tested with December 10, 2025). However, 90+ day advance schedules require enterprise APIs like Cirium (12-month forward visibility, planned for Phase 4). Current system handles most use cases (<30 days) at zero cost; AeroDataBox ($5/month, 30-day max) serves as fallback. Future upgrade to Cirium ($200-500/month estimate) planned for Phase 4 (mobile launch) to add 12-month schedules, baggage carousel data, and enhanced reliability.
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
    - **Journey Sharing System**: Three modes (Collaborative Edit, Fork Copy, View Only) with granular permissions.
    - **Universal Airport Timezone System**: Commercial-grade timezone-aware flight duration calculations. **U.S. Timezone Reference** - States/territories that do NOT observe Daylight Saving Time: Hawaii (Pacific/Honolulu), Arizona except Navajo Nation (America/Phoenix), American Samoa (Pacific/Pago_Pago), Guam (Pacific/Guam), Northern Mariana Islands (Pacific/Saipan), Puerto Rico (America/Puerto_Rico), U.S. Virgin Islands (America/St_Thomas). Phoenix uses MST year-round (America/Phoenix, NOT America/Denver).
    - **Multi-Channel Notification System**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email (Resend) and web push notifications.
    - **Rachel Proactivity System**: Comprehensive journey monitoring across 6 phases with timezone-aware cron scheduling for personalized morning briefings and departure reminders. Rachel AI chat enhanced with journey state awareness and location-specific assistance.
    - **Real-Time Location Sharing System**: ZERO OPERATIONAL COST using Browser Geolocation API, WebSockets, and Mapbox APIs (free tier). **Multi-Context Support**: Location sharing works for both multi-city journeys (`/location/map/:journeyId`) and individual trips (`/location/map/trip/:tripId`) with context-based WebSocket namespacing for proper isolation. Features granular permissions, real-time participant tracking, interactive Mapbox map, intelligent GPS-based travel mode detection, manual travel mode override (Walk/Drive/Bike/Auto buttons), distance unit toggle (miles/km with miles as default, persisted to localStorage), and quick "Navigate Here" buttons on participant cards for one-tap routing. **Adaptive GPS Accuracy System**: Intelligent position filtering starts at strict 65m threshold for high precision, automatically relaxes to 100m (after 3 rejections) then 150m (after 6 rejections) in weak signal environments (indoor/urban canyons), returns to strict mode when good signal available; includes comprehensive telemetry logging and user notifications when accuracy is relaxed. **Privacy-Safe Architecture (Critical Fix Nov 2025)**: Location sharing requires explicit user action (no auto-enablement). Frontend calls `/api/location/journey/:journeyId/enable` BEFORE WebSocket connection; if GPS permission denied or any error after database enablement, `disableLocationSharing()` automatically rolls back database state to prevent privacy violations. Frontend shows "Enabling..." loading state during permission setup. Backend properly handles disable operations without referencing non-existent tables. React hooks correctly ordered to prevent initialization errors. Rachel AI provides location intelligence including proactive POI discovery, navigation commands. Emergency Alert System. GDPR Privacy Compliance. **Enhanced UX**: Animated location sharing icon (Flaticon GIF ID: 18999141) displayed consistently across all trip and journey cards with 44px minimum touch targets for accessibility; standalone trip cards show location icon at bottom next to dates, journey parent cards and city segment cards display location icon in action button rows.
    - **Global Geo-Context Resolution System**: ZERO-COST coordinate-based weather/currency/timezone resolver for suburbs and rural locations not in cities database. Uses Nominatim reverse geocoding + OpenMeteo weather + coordinate-based timezone lookup. Endpoint: GET /api/geo-context/coordinates with optionalFirebaseAuth (works for both logged-in users and anonymous planning sessions). Automatically displays weather/currency/time for any booking with latitude/longitude coordinates (e.g., Gilbert, AZ suburbs mapping to Phoenix metro context). 1-hour in-memory cache for performance.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories.
- **Journey Hierarchy**: `tripJourneys` (parent records), `trips` (city segment records linked to journey).

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: Resend
- **Push Notifications**: Web Push API with VAPID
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