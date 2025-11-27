# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It operates on a freemium model with premium subscriptions and affiliate partnerships, aiming to enhance the entire travel experience. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, robust booking management, and real-time location sharing. The project's ambition is to become a leading AI travel platform.

## Version

Current: **1.0.3** (See RELEASES.md for full changelog)

Release Process:
1. Update `VERSION` file with new version number
2. Add release notes to `RELEASES.md` with executive summary
3. Version displays in Profile page footer and via `/api/version` endpoint

## Recent Fixes (Nov 27, 2025)

**1.0.4 - Critical Flight Data Validation & Corruption Prevention:**

**ROOT CAUSE IDENTIFIED**: Flight APIs (Aviationstack, AeroDataBox) return data keyed ONLY by airline + flight number, WITHOUT date scoping. When we query for "AS356 on Nov 28", the API sometimes returns "AS356 from Nov 25" (yesterday's flight) because flight numbers are recycled daily. This caused:
1. "Actual" departure/arrival times from old flights appearing on upcoming flights
2. "Landed" status on flights that haven't departed yet
3. Delay badges showing when there's no real delay

**COMPREHENSIVE FIX - Four-Layer Validation Architecture:**

1. **Backend Data Validation** (server/flight-tracking-service.ts):
   - `actualDeparture`: Rejected if more than 12 hours from scheduled departure
   - `actualArrival`: Rejected if before scheduled departure or more than 24h after
   - `estimatedDeparture`: Rejected if more than 12 hours from scheduled departure  
   - `estimatedArrival`: Rejected if before scheduled departure
   - `delayMinutes`: Zeroed if estimated departure is rejected
   - `flightStatus`: Status like 'landed', 'in_air', 'departed' rejected if flight not scheduled to depart for 6+ hours

2. **Frontend Data Validation** (client/src/components/enhanced-flight-card.tsx):
   - `validateTimeAgainstSchedule()`: Rejects actual/estimated times if more than 12 hours from scheduled
   - `validateArrivalTime()`: Rejects arrival times if before scheduled departure
   - Defense-in-depth ensures corrupted data never displays even if it somehow gets through

3. **React Query Cache Management**:
   - Added `staleTime: 0` and `refetchOnMount: 'always'` for flight tracking queries
   - Added `useEffect` to force invalidate queries on component mount
   - Prevents stale cache from displaying old data after backend fixes

4. **24-Hour Check-In Notification Timing**:
   - Changed window from 23.8h-24.2h to 24.0h-24.5h
   - Now notifications arrive BEFORE or AT the 24-hour mark (not 15 minutes late)
   - Added catch-up logic for flights that enter the window between cron runs

**Previous 1.0.3 Fixes (Still Active):**
- Active trip filtering: Only monitor flights from trips where endDate >= today
- Triple-layer deduplication prevents notification spam
- 12-hour landing check for arrival notifications

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream
  - **Google Places API Elimination (Nov 2025)**: Completely migrated from Google Places API ($2.83-$32 per 1,000 requests) to Mapbox Places API (100k free/month) + OSM Nominatim (free) for city autocomplete, restaurant searches, and POI discovery. **Zero Google Places charges going forward.**
- Mobile-first UX: All pages optimized for touch interaction and mobile viewports (44px minimum touch targets, responsive spacing, smooth animations)

Testing Notes:
- **Stripe Testing**: COMPLETELY DEFERRED until Phase 4 (App Store launch). DO NOT request Stripe testing secrets or attempt Stripe testing. DO NOT show Stripe testing messages.
- **E2E Testing (run_test)**: COMPLETELY DEFERRED until Phase 4. The run_test tool requires Stripe testing secrets, so skip all playwright-based testing until app store submission.
- **Manual Testing**: Verify features manually through browser interaction and log inspection until Phase 4.

Deferred Features:
- **Live Camera Capture (Nov 2025)**: Removed due to browser/OS limitations. File upload for PDFs and images (JPEG, PNG, HEIC) works reliably. Live camera feature deferred to native mobile app development cycle where we'll have proper access to device cameras without browser constraints.

## System Architecture

### UI/UX Decisions
- **Mobile-first & Responsive**: Optimized for touch interaction across all devices, ensuring iOS safe area support and consistent navigation.
- **Modern Design**: Utilizes a blue/cyan gradient theme with Radix UI and shadcn/ui for dynamic components and SVG illustrations.
- **User Experience**: Streamlined authentication, flexible guest permissions, optimized image integration, and intelligent duplicate detection.

### Technical Implementations
- **Frontend**: React 18 (TypeScript, Vite) with PWA support, Tailwind CSS for styling, TanStack React Query for state management, and Wouter for routing.
- **Backend**: Node.js 20 (TypeScript, Express.js RESTful API).
- **Database**: PostgreSQL with Drizzle ORM on Neon serverless.
- **AI Integration**: Leverages Anthropic Claude API and DeepSeek AI via OpenRouter API for an intelligent travel agent ("Rachel") with natural voice, proactive assistance, real-time search, and multilingual support.
- **Monetization**: Incorporates affiliate programs, dynamic deals, and contextual advertising.
- **Booking & Flight Data**: AI-powered email parsing for booking extraction, a Unified Flight Search System with multi-source aggregation and caching, and deep-linking to affiliates.
- **Mapping & Location**: Utilizes an Airport Database, OSM Nominatim for city autocomplete, Universal Airport Timezone System, and Zero-Cost Global Geo-Context Resolution.
- **Trip Management**: Features auto-detection of flights, trip merging, booking decoupling, smart journey assignment, and intelligent travel flow sorting.
- **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
- **Subscription System**: Tiered plans with feature gating.
- **Monitoring**: Health check endpoints, internal/external monitoring, and self-healing systems.
- **Journey Sharing System**: Supports Collaborative Edit, Fork Copy, and View Only modes with granular permissions.
- **Multi-Channel Notifications**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email and web push, with a comprehensive journey monitoring and timezone-aware scheduling system.
- **Real-Time Location Sharing**: Zero-cost solution using Browser Geolocation API, WebSockets, and Mapbox APIs for multi-context support, granular permissions, real-time participant tracking, interactive maps, and intelligent GPS-based travel mode detection. Includes features like "Fit All Participants", email invitations, session management, and automated staleness monitoring.
- **PWA Background Location Auto-Update (Nov 2025)**: Three-layer redundancy architecture for automatic location sharing updates:
  1. **Periodic Background Sync API** (Chrome/Edge): Uses `periodicsync` event in Service Worker with 5-10 minute intervals for true background updates when app is backgrounded. Note: Cannot work when app is fully closed (SW cannot access Geolocation).
  2. **Web Push LOCATION_PING**: Service Worker receives push, wakes app via postMessage, or shows actionable notification if fully closed. Enables location updates when user interacts.
  3. **Backend Auto-Ping Cron**: Runs every 5 minutes (`location-auto-ping-cron.ts`), finds active 24-hour sessions, broadcasts `location_ping_request` via WebSocket to connected clients, sends Web Push to offline participants.
  - Foreground uses watchPosition with adaptive throttling (30s moving, 90s stationary).
  - Session reactivation endpoint extends 24h expiry and pings all participants.
  - Peer ping mechanism broadcasts to WebSocket-connected peers with 60s cooldown per context.
- **Distance Calculations**: Integrated Mapbox Directions API for routes (walk/bike/drive) with caching, and Haversine formula fallback for straight-line distances.
- **Nearby Places (POI) Discovery**: Cost-optimized cascading search using **Mapbox Search Box API `/forward` endpoint** (primary, 100k free/month) + OpenStreetMap Nominatim (fallback, free). **CRITICAL API CHANGE (Nov 2025)**: Mapbox Geocoding v5 API removed ALL POI support in 2024 - restaurants, cafes, gas stations, landmarks are NO LONGER available through `/geocoding/v5/`. Must use Search Box API `/forward` endpoint which returns GeoJSON FeatureCollection with coordinates directly. Max 10 results per request.
- **Smart Features Panel**: Includes meeting point finder, ETA sharing, "I'm Here" alerts, Location History, and Emergency SOS.
- **Trusted Contacts System**: For managing recurring location sharing.
- **Premium Location Sharing**: Features like Share ETA, "I'm Here" Alerts, Emergency SOS, Battery Alert System, Location History, and Geofencing.
- **Expense Tracking System**: Comprehensive management with auto-extraction from booking emails, manual entry, receipt uploads (PDF/images) with AI-powered parsing, and robust reporting. Supports multi-currency and payment methods.
- **Rachel Email Itinerary System**: Generates and sends trip summaries with professional templates, trip statistics, detailed booking cards, Rachel's tips, PDF attachments, and RFC 5545-compliant .ics calendar files.
- **Google TTS Voice Caching**: In-memory LRU cache for sub-second response times, voice profile versioning, and text chunking, utilizing premium Google Cloud TTS voices.
- **Enhanced Journey Awareness**: Rachel receives leg-by-leg breakdown for multi-city trips to provide detailed context.
- **Email Intent Detection**: Refined patterns requiring explicit trip keywords and negative exclusions to prevent false positives.
- **Booking Detection**: Intelligent detection of booking-related requests, stripping internal system prompts before keyword analysis.
- **Flight Tracking Reconciliation**: Automated cron job to find and initialize orphaned flights, ensuring all flights are monitored.
- **Multi-Recipient Notification Fan-Out**: Centralized service for sending push and email notifications to all trip recipients for flight updates (48-hour, 24-hour, 90-minute reminders), respecting individual preferences.
- **Itinerary-Driven Timezone System**: Revolutionary location-aware timezone tracking that follows users chronologically through their physical journey, accurately determining timezone based on current location and travel segments.
- **Bulletproof UTC Conversion**: All flight time conversions use proper IANA timezone conversion (date-fns-tz) for accuracy. **CRITICAL**: Aviationstack API returns times in LOCAL timezone but formats them with UTC markers (e.g., "2025-11-23T23:35:00+00:00" means 11:35 PM LOCAL time, NOT UTC). The `parseAviationstackTime()` function handles this quirk by treating API times as local and converting to proper UTC. Always validate timezone conversions with detailed logging to prevent display errors.
- **Intelligent Pre-Flight Notifications**: 24-hour check-in reminders with airline-specific check-in links or Google search fallback, sent to all recipients based on the trip's effective timezone.
- **TripIt-Style Check-In Status Tracking**: Persistent indicator on flight cards with automatic 'available' status and manual toggle to 'Checked In'.
- **Real-Time Flight Delay Monitoring**: TripIt Pro-level live status tracking using dual-source API validation (AeroDataBox + Aviationstack), AeroDataBox, and OpenSky Network. Features automatic delay detection, multi-recipient notifications, rich flight card UI with scheduled vs actual times, delay badges, gate/terminal updates, and in-flight duration tracker. Includes bulletproof timezone conversion for accurate display and notifications.
- **Dual-Source Flight API Validation**: Intelligent dual-API tracking system that queries both AeroDataBox and Aviationstack in parallel for every flight check. Automatically prefers AeroDataBox for arrival/departure times and gate information (proven more accurate against official airline data). System logs all API comparisons to `flight_api_comparisons` table for long-term accuracy trend analysis. Decision thresholds: times must match within 10 minutes, automatic discrepancy detection, preference rules ensure users see ONE confident answer with no conflicting data. Includes API analysis endpoints (`/api/flight-api-comparisons/*`) for reviewing discrepancy statistics and consolidation recommendations.
- **Flight Monitoring & Alerts Modal**: Professional interface displaying notification timeline and alert feed, with interactive tabs for monitoring milestones and enriched alerts.

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: Resend
- **Push Notifications**: Web Push API
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: OpenStreetMap Nominatim, Mapbox Search Box API (POI search), Mapbox Directions API (routing)
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor, Kiwi.com, Partnerize
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Data**: Aviationstack (primary), AeroDataBox (fallback), OpenSky Network
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)