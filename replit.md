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

## System Architecture

### Frontend
- **Framework**: React 18 (TypeScript, Vite) with PWA support.
- **Styling**: Tailwind CSS (Netflix-inspired dark theme), Radix UI with shadcn/ui.
- **State Management**: TanStack React Query, React hooks.
- **Routing**: Wouter.
- **UI/UX Decisions**: Responsive, mobile-first design (iOS safe area support), consistent navigation, Netflix-inspired dark theme, dynamic UI components (Flight Cards, Trip Detail View, Journey Hierarchy), intelligent duplicate detection, optimized image integration, flexible guest permissions, streamlined authentication, and environmental data display.

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API).
- **Database**: PostgreSQL with Drizzle ORM. Neon serverless with automatic connection warmup (3-minute interval), retry logic with exponential backoff, and optimized connection pooling (30s timeout for cold starts, keep-alive enabled, connection recycling at 7500 uses).
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: Resend.
- **System Design Choices**:
    - **AI Travel Agent & Companion (Rachel)**: Multilingual, conversational AI for planning, preference learning, proactive assistance, natural voice (Google Neural TTS, flexible voice selection with dual-gender profiles), real-time search, booking intelligence, international travel expertise, chronological trip awareness, and passport memory. Includes location normalization, audio queue management, conversation intelligence, and GPS location awareness for hyperlocal recommendations.
    - **Onboarding System**: Privacy-focused questionnaire for personalized travel style.
    - **Monetization**: Affiliate programs, dynamic deals, and contextual advertising.
    - **Booking & Flight Data**: AI-powered email parser for booking extraction. Unified Flight Search System with multi-source aggregation, caching, and affiliate deep-linking. Utilizes AeroDataBox, OpenSky Network, FlightAware AeroAPI, and a custom Puppeteer web scraper for real-time flight lookups (FlightStats.com) with timezone-aware duration calculation, aircraft code translation, and robust data structure support.
    - **Mapping & Location**: Comprehensive Airport Database (29k+ airports), OSM Nominatim for city autocomplete, Universal Airport Timezone System, and a Zero-Cost Global Geo-Context Resolution System for weather/currency/timezone.
    - **Trip Management**: Auto-detection of flights to trips, trip merging, booking decoupling, smart journey/trip assignment, and intelligent travel flow sorting.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating.
    - **Monitoring**: Health check endpoints, internal/external monitoring, and self-healing system.
    - **Self-Healing Monitoring System**: Production-grade automated issue detection and recovery via UptimeRobot integration. System monitors tripziapp01@gmail.com for UptimeRobot alerts, automatically attempts recovery actions (database warmup, health checks, service verification, memory cleanup), and sends detailed recovery reports to noorpat01@gmail.com. Features explicit state machine with ordered guards: (1) Initial DOWN notification on first detection, (2) Silent recovery attempts 2-3, (3) Single escalation notification after max attempts, (4) Post-escalation logging only. Includes Gmail message deduplication, state transition tracking (lastNotifiedState), escalation tracking (escalatedServices), attempt capping, actual service verification after recovery, and comprehensive spam prevention. Ensures exactly 2 notifications for sustained downtime: initial DOWN + escalation.
    - **Journey Sharing System**: Three modes (Collaborative Edit, Fork Copy, View Only) with granular permissions.
    - **Multi-Channel Notification System**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email and web push notifications.
    - **Rachel Proactivity System**: Comprehensive journey monitoring with timezone-aware scheduling for personalized briefings and reminders.
    - **Real-Time Location Sharing System**: Zero-cost solution using Browser Geolocation API, WebSockets, and Mapbox APIs. Features multi-context support (standalone sessions, trips, journeys), granular permissions, real-time participant tracking, interactive maps, intelligent GPS-based travel mode detection (with manual override), distance unit toggle, adaptive GPS accuracy, and privacy-safe architecture with explicit user consent and automatic rollback on errors.
    - **Standalone Location Sharing**: Independent location sessions with email invitations, session-based management, and real-time GPS tracking. Users can create sessions, invite others via email (with 7-day token expiration), and share locations without requiring trip/journey context. Features dedicated /location-sharing page with TripziHeader for consistent navigation, session selector with delete confirmation, auto-starting MapPanel with auth timing guards, real-time status dashboard, functional invitation management, and activity feed. Includes automatic owner enrollment, sessionId persistence across page reloads, Firebase auth-aware auto-restore with attempt guards to prevent pre-auth errors, and WebSocket cleanup for proper session lifecycle management. Robust invitation system with automatic pending invitation acceptance: when users load the location-sharing page, the system auto-accepts any pending invitations for their email address, providing recovery for broken invitation links and seamless onboarding for new users.
    - **Distance Calculations & Navigation**: Integrated Mapbox Directions API with 24-hour result caching for walk/bike/drive routes between participants. Haversine formula fallback for straight-line "fly" distances. Enhanced participant markers show rich popups with distance summaries (with ETAs), timezone info (auto-detected via Intl API), device telemetry (battery, GPS accuracy), and "Show Route" buttons for on-demand navigation route visualization using Mapbox GeoJSON layers.
    - **Participants Panel**: Dedicated UI panel showing all active session members with A---X distance format (walk/drive distances), quick navigate buttons for each participant, GPS accuracy, battery status, and last seen time. Provides instant overview of all sharing participants with one-click navigation to any member.
    - **Nearby Places (POI) Discovery**: Cost-optimized cascading POI search system with dual-provider architecture. Primary: Mapbox Places API (excellent major city coverage). Free fallback: OpenStreetMap Nominatim (comprehensive global coverage, especially strong in smaller cities). System automatically cascades from Mapbox → Nominatim for maximum coverage at minimal cost. Features category filters (restaurants, cafes, gas stations, hotels, hospitals, ATMs), custom search functionality, **adjustable search radius slider** (5km/3mi to 32km/20mi with 5 presets using smooth animation, even numbers for both units), **actual route distance calculation** (displays real walking/cycling/driving distances via Mapbox Directions API with 24-hour caching to minimize costs), **multimodal navigation** (walking/cycling/driving with color-coded routes: blue=walking, orange=cycling, green=driving), **intelligent position markers** (dynamic transport mode icons 🚶/🚴/🚗 with smooth pulse animation replace generic blue dot), **real-time route progress** (live GPS position marker updates along the route as user travels with mode-specific icons), navigation buttons for each place, real-time distance calculations with map route visualization and auto-zoom to show full route. Distance unit toggle (km/miles) with localStorage persistence and smart conversion across all displays including radius selector. **Mobile-optimized UX**: All interactive elements meet 44px minimum touch target requirement, responsive text sizing (text-sm sm:text-base), touch-optimized category buttons with vertical icon+label layout, enhanced slider with larger thumb (h-6 w-6 on mobile), active state feedback (active:scale-98, active:scale-110 on slider), smooth transitions for tactile feedback, optimized place cards with increased padding (p-3 sm:p-4) and larger icons (h-5 w-5), and improved spacing throughout for comfortable thumb navigation.
    - **Smart Features Panel**: Meeting point finder that calculates optimal geographic center between all active participants with reverse geocoding for addresses, quick action buttons (Share ETA, "I'm Here" alerts, Location History toggle), and intelligent coordination tools for group meetups. Automatically considers all participant locations to suggest central meeting locations.
    - **Trusted Contacts System**: Dedicated database table and management UI for recurring location sharing. Users can save contacts with email, nickname, sharing default preferences ('always'|'scheduled'|'manual'), and notes. Quick-invite buttons enable one-click session invitations to trusted contacts. Visual badges show which contacts are active in current sessions.
    - **Premium Location Sharing Features**: Advanced features for enhanced coordination and safety:
        - **Share ETA**: Calculates and broadcasts estimated time of arrival to destination using Mapbox Directions API with Haversine fallback. Participants receive real-time ETA updates with distance information.
        - **"I'm Here" Alerts**: Quick arrival notifications to all participants when reaching a destination.
        - **Emergency SOS**: Critical alert system with confirmation dialog that broadcasts urgent distress signal with location to all participants. Designed for emergency situations requiring immediate assistance.
        - **Battery Alert System**: Automatic monitoring that detects low battery (<20%, non-charging) and alerts all participants with 30-minute cooldown to prevent spam. Integrated into WebSocket location update flow.
        - **Location History**: Timeline view of participant location trails with coordinates and timestamps. Shows last 5 location fixes per user for situational awareness.
        - **Geofencing**: Create named geographic zones (50m-5km radius) on the map for entry/exit monitoring. Database-backed CRUD system with zone visualization.
        - **Phase 4 Production Readiness Notes** (to be addressed during pre-launch testing):
            - Implement geofence entry/exit detection engine in WebSocket layer
            - Add per-user persistent battery alert cooldown (currently per-socket, reconnects bypass throttle)
            - Enhance alert endpoint authorization: derive context from authenticated session instead of trusting client-provided IDs
            - Add WebSocket alert broadcasting for battery/geofence events
            - Validate all Mapbox API error scenarios and ensure graceful degradation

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