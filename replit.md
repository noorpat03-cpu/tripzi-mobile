# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It operates on a freemium model with premium subscriptions and affiliate partnerships, aiming to enhance the entire travel experience. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, robust booking management, and real-time location sharing. The project's ambition is to become a leading AI travel platform.

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream
- Mobile-first UX: All pages optimized for touch interaction and mobile viewports (44px minimum touch targets, responsive spacing, smooth animations)

Testing Notes:
- **Stripe Testing**: COMPLETELY DEFERRED until Phase 4 (App Store launch). DO NOT request Stripe testing secrets or attempt Stripe testing. DO NOT show Stripe testing messages.
- **E2E Testing (run_test)**: COMPLETELY DEFERRED until Phase 4. The run_test tool requires Stripe testing secrets, so skip all playwright-based testing until app store submission.
- **Manual Testing**: Verify features manually through browser interaction and log inspection until Phase 4.

## Recent Updates (November 22, 2025)

### Rachel AI Intelligence & Voice Quality Enhancements

**1. Google TTS Performance Optimization** (Speed-Quality Balance)
- **REVERTED** to Neural2 voices for en-US (from Chirp 3 HD) due to latency issues
- Chirp 3 HD showed 4-10 second delays in production (vs marketed 75-150ms)
- Neural2 provides 1-2 second response times - much better user experience
- Cost reduced: $30/M → $16/M chars (back to original, 50% savings)
- Still 10x cheaper than ElevenLabs (~$165-220/M chars)
- Uses: en-US-Neural2-F (calm female), en-US-Neural2-H (enthusiastic), en-US-Neural2-C (professional)
- Backend automatically detects voice type and applies pitch/speakingRate for Neural2

**2. Enhanced Journey Awareness** (Multi-City Trip Visibility)
- Added leg-by-leg breakdown in system prompt showing individual city segments
- Rachel now sees detailed flights/hotels for each journey leg (e.g., Morocco→Madrid→Seville)
- Example: Mediterranean trip now shows IST→SFO flights, Madrid→Seville connections
- Each leg displays dates, flights with airline/route, and accommodation details
- Solves issue where Rachel couldn't see connecting flights in multi-city journeys

**3. Improved Overall Intelligence** (Context-Aware Personalization)
- **Deep personalization**: Uses travel style, budget, interests to customize every recommendation
- **Intelligent trip planning**: Step-by-step framework (goals → itinerary → logistics → bookings → insights)
- **Memory & continuity**: References previous conversations, notices patterns, tracks preferences
- **Proactive suggestions**: Based on journey phase (pre-departure, in-transit, at destination, post-trip)
- **Quality over quantity**: Personalized recommendations vs generic lists
- **Conversational intelligence**: Reads hints, matches user energy, emotional awareness

**4. Email Intent Detection Refinement** (False Positive Prevention)
- Fixed overly broad patterns that matched non-email requests
- Now requires explicit trip keywords (trip|itinerary|plan|journey) in ALL patterns
- Added negative exclusions for "change my email", "verify email", etc.
- Strict pattern enforcement prevents false positives on billing/account requests
- Still catches natural variations: "send me the details", "email my plan", etc.

## Production Deployment

### Critical Database Connection Issue (RESOLVED - Nov 21, 2025)

**The Error**: 
Production deployments were failing with continuous 500 errors and crashes. All API endpoints returned:
```
Error: All attempts to open a WebSocket to connect to the database failed. 
Please refer to https://github.com/neondatabase/serverless/blob/main/CONFIG.md#websocketconstructor-typeof-websocket--undefined. 
Details: fetch failed
```

**Root Cause**:
The Neon serverless driver (`@neondatabase/serverless` with `drizzle-orm/neon-serverless`) uses a WebSocket-based Pool client that has a WebSocket fallback mechanism. Even when `neonConfig.webSocketConstructor = undefined` was set, the driver still attempted WebSocket connections in Replit's production Node.js environment, which doesn't support WebSocket database connections properly.

**The Fix** (implemented in `server/db.ts`):
1. **Production**: Now uses `neon()` function + `drizzle-orm/neon-http` adapter
   - Pure HTTP-based connection with ZERO WebSocket dependencies
   - Cannot fallback to WebSocket even if misconfigured
   - Completely eliminates WebSocket connection attempts

2. **Development**: Keeps `Pool()` + `drizzle-orm/neon-serverless`
   - WebSocket connections work fine in development
   - Better performance with connection pooling

3. **Code Refactoring**:
   - All services must use the `db` Drizzle client (not direct `pool.query()` calls)
   - Raw SQL queries converted to `db.execute(sql\`...\`)` format
   - Database warmup updated to work with both HTTP and WebSocket modes
   - Pool statistics helper returns zeros in production (no pool exists)

**Deployment Process**:
1. **Build**: Run `npm run build` to create:
   - `dist/index.js` (2.4MB server bundle via esbuild)
   - `dist/public/` (frontend assets via Vite)

2. **Deploy**: Click "Publish" in Replit Publishing tab
   - Replit automatically runs `npm run build` during deployment
   - Then runs `npm run start` (which executes `dist/index.js`)

3. **Verify Successful Deployment** - Check Production Logs for:
   ```
   [Database] 🚀 DEPLOYMENT INFO: ID=<deployment-id>, Production=true
   [Database] 🔒 Production mode: HTTP connection FORCED (WebSocket disabled)
   [Database] ✅ VERIFIED: webSocketConstructor = undefined (HTTP)
   [Database] 🔒 Using HTTP-only client (neon-http) - no WebSocket dependencies
   ```

4. **Red Flags** - If you see these in production logs, the wrong build is deployed:
   - "All attempts to open a WebSocket to connect to the database failed"
   - Missing the deployment verification logs above
   - Old log format: "Production mode: Using HTTP connection (WebSocket explicitly disabled)" without emoji

**Key Lessons**:
- Never use Pool-based Neon clients in Replit production (they try WebSocket)
- Always use HTTP-only `neon()` + `drizzle-orm/neon-http` for production
- Verify deployment logs show the correct client mode after publishing
- All database queries must go through the `db` Drizzle client (not raw pool queries)

## System Architecture

### Frontend
- **Framework**: React 18 (TypeScript, Vite) with PWA support.
- **Styling**: Tailwind CSS, Radix UI with shadcn/ui (modern blue/cyan gradient theme).
- **State Management**: TanStack React Query, React hooks.
- **Routing**: Wouter.
- **UI/UX Decisions**: Responsive, mobile-first design (iOS safe area support), consistent navigation, modern blue/cyan gradient theme, dynamic UI components, intelligent duplicate detection, optimized image integration, flexible guest permissions, streamlined authentication, environmental data display, and SVG illustration components.

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API).
- **Database**: PostgreSQL with Drizzle ORM (Neon serverless).
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: Resend.
- **System Design Choices**:
    - **AI Travel Agent & Companion (Rachel)**: Multilingual, conversational AI for planning, preference learning, proactive assistance, natural voice (Google Neural TTS), real-time search, booking intelligence, international travel expertise, chronological trip awareness, and passport memory. Includes location normalization, audio queue management, conversation intelligence, GPS location awareness, and full awareness of active location sharing sessions for group coordination and POI discovery.
    - **Onboarding System**: Privacy-focused questionnaire for personalized travel style.
    - **Monetization**: Affiliate programs, dynamic deals, and contextual advertising.
    - **Booking & Flight Data**: AI-powered email parser for booking extraction. Unified Flight Search System with multi-source aggregation, caching, and affiliate deep-linking.
    - **Mapping & Location**: Comprehensive Airport Database, OSM Nominatim for city autocomplete, Universal Airport Timezone System, and Zero-Cost Global Geo-Context Resolution System.
    - **Trip Management**: Auto-detection of flights to trips, trip merging, booking decoupling, smart journey/trip assignment, and intelligent travel flow sorting.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating.
    - **Monitoring**: Health check endpoints, internal/external monitoring, and self-healing system with automated recovery attempts.
    - **Journey Sharing System**: Three modes (Collaborative Edit, Fork Copy, View Only) with granular permissions.
    - **Multi-Channel Notification System**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email and web push notifications.
    - **Rachel Proactivity System**: Comprehensive journey monitoring with timezone-aware scheduling.
    - **Real-Time Location Sharing System**: Zero-cost solution using Browser Geolocation API, WebSockets, and Mapbox APIs. Features multi-context support, granular permissions, real-time participant tracking, interactive maps, intelligent GPS-based travel mode detection, manual map focus, and "Fit All Participants" control. Includes standalone feature with email invitations, session management, and auto-acceptance. Automated location staleness monitoring with push notification priority and email fallback.
    - **Distance Calculations & Navigation**: Integrated Mapbox Directions API for routes (walk/bike/drive) with caching; Haversine formula fallback for straight-line distances. Enhanced participant markers with rich popups.
    - **Participants Panel**: Dedicated UI panel showing all active session members with detailed info.
    - **Nearby Places (POI) Discovery**: Cost-optimized cascading POI search system (Mapbox Places API primary, OpenStreetMap Nominatim fallback) with category filters, custom search, adjustable radius, route distance calculation, multimodal navigation, and performance optimizations (debounced search, in-memory caching with LRU cleanup).
    - **Smart Features Panel**: Meeting point finder, Share ETA, "I'm Here" alerts, Location History toggle, and Emergency SOS.
    - **Trusted Contacts System**: Dedicated database table and management UI for recurring location sharing.
    - **Premium Location Sharing Features**: Share ETA, "I'm Here" Alerts, Emergency SOS, Battery Alert System, Location History, Geofencing.
    - **Expense Tracking System**: Comprehensive expense management with automatic extraction from booking emails, manual entry, receipt uploads (PDF/images) with deletion, and robust reporting by trip, journey, year, and category. Supports multi-currency, payment methods, and both booking-linked and standalone expenses. Features one-click import from bookings, full receipt lifecycle management including physical file cleanup, and smart AI-powered PDF receipt parsing to extract and create trips, journeys, and bookings.
    - **Rachel Email Itinerary System**: Integrated "Email my plan" feature in Rachel chat for sending trip summaries. Uses professional Resend templates with inline SVG graphics, trip statistics, detailed booking cards, personalized Rachel's tips, PDF attachments (jsPDF), and RFC 5545-compliant .ics calendar file generation with proper timezone handling. Includes robust access control.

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
- **Flight Data**: AeroDataBox (via RapidAPI), OpenSky Network, FlightAware AeroAPI, Custom Puppeteer Scraper, Oxylabs Web Scraper API
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)