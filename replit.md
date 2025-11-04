# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It aims to be a leading AI travel platform, operating on a freemium model with premium subscriptions and affiliate partnerships, enhancing the travel experience from planning to real-time support. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, and robust booking management with consistent data structures.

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
- **UI/UX Decisions**: Responsive design, consistent navigation, Trip Detail View with city/date selection, Unsplash integration, AI/Manual choices, activity management, document uploads, email forwarding, collaboration. Flight Cards (TripIt-style, timeline view, status badges, expandable details, airline logos, aircraft details, gate/terminal display). Journey Hierarchy System with multi-level organization, multi-select, chronological sorting, and animations. Clean TripIt-Style Layout. Intelligent Duplicate Detection for bookings. Optimized Unsplash integration. Guest Permissions (three-tier system with Zod validation). Zero-Cost City Search. Authentication UX. City Environmental Data Bar (currency, temperature, weather, local time).

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: Resend
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning.
    - **AI Travel Companion (Rachel)**: DeepSeek-powered, personalized AI with journey context, preference learning, proactive assistance, natural voice (Google Neural TTS). Features include real-time search, booking intelligence with affiliate deep-linking, international travel & visa expertise, smart text cleaning, chronological trip awareness, passport memory, natural citations, and natural conversational UX.
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, interests.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, conditional AdSense.
    - **Booking Import**: Intelligent AI-powered email parser using DeepSeek (with Claude backup) for extracting bookings from various sources, saving flight data in a consistent nested structure, preserving passenger data, and universal auto-assignment to trips using intelligent city/date matching.
    - **Real-Time Flight Search**: Unified Flight Search System with multi-source aggregation, caching, and white-labeled affiliate deep-linking.
    - **Flight Data & Lookup**: AeroDataBox (via RapidAPI) for commercial flight schedules, delays, gate info, and manual entry auto-fill with 900k+ calls/month capacity. Travelpayouts API for airline logos (free, no registration required). Enhanced flight cards display airline logos, aircraft details (e.g., "Boeing 737-800", "Airbus A220-300"), gate/terminal information, and multiple time variants (scheduled/estimated/actual).
    - **Real-Time Flight Tracking & Monitoring**: OpenSky Network (4,000 free calls/day) for live aircraft positions and flight monitoring; FlightAware AeroAPI for enhanced tracking.
    - **White-Label Flight Booking Interface**: Combines Kiwi.com + Expedia features.
    - **Dynamic AI Hero Messages**: DeepSeek-powered rotating hero messages.
    - **Comprehensive Airport Database**: 29k+ worldwide airports (IATA/ICAO) with intelligent search.
    - **City Autocomplete**: OSM Nominatim-powered.
    - **Smart Date Selection**: Intelligent date pickers with local timezone support.
    - **Hotel Search System**: 4-tier multi-source aggregation.
    - **Activity Integrations**: GetYourGuide and Viator with intelligent city discovery and search strategies.
    - **Auto-Detection System**: Intelligent flight-to-trip linking.
    - **Trip Merge Functionality**: Allows users to merge standalone trips.
    - **Smart Journey/Trip Assignment**: Intelligent booking assignment with default matching and cache invalidation.
    - **Booking Decouple Functionality**: Remove bookings from trips with auto-cleanup and orphaned booking management.
    - **Mobile-Optimized Booking Cards**: Responsive design.
    - **Intelligent Travel Flow Sorting**: Bookings sorted by logical travel priority.
    - **Train Booking Support**: Manual entry and Rachel AI guidance for train travel.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating.
    - **Monitoring & Uptime**: Comprehensive health check endpoints, internal status dashboard, external monitoring.
    - **Car Rental Search**: RentalCars.com affiliate integration.
    - **Journey Sharing System**: Three sharing modes (Collaborative Edit, Fork Copy, View Only) with selective sharing, email invitations, multi-recipient support, and optional expiration dates.
    - **Journey Guest Collaboration**: Email-based guest invitations for multi-trip journeys with three-tier permission system (view_only, can_edit, admin) matching single trip collaboration. Personalized invitation emails with Rachel AI introduction and journey details. **Duplicate Prevention**: Multi-layer protection against duplicate guests (database unique constraint + storage-layer validation + route error handling).
    - **Universal Airport Timezone System**: Commercial-grade timezone-aware flight duration calculations for any airport worldwide using a 3-tier lookup strategy, UTC-based math, and intelligent null-safe design.
    - **Multi-Channel Notification System**: Comprehensive pre-travel communication strategy with Rachel AI-powered briefings at 48-hour and 24-hour marks. Email notifications via Resend integration, web push notifications (browser-based with VAPID), and real-time flight alerts. SMS notifications via Twilio are DEFERRED until Phase 4 (App Store launch) for cost optimization - will be implemented as premium feature before standalone app release.
    - **Rachel Proactivity System**: Comprehensive journey monitoring with AI-powered proactive assistance throughout travel phases. **FULLY TIMEZONE-AWARE**: Database schema includes user timezone preferences (userTimezone field with 30+ timezone options), Rachel's engagement level (always_engaged/moderate/stand_down), location tracking consent, and notification toggles. Journey State Service tracks 6 journey phases (pre_departure, departure_soon, in_transit, at_destination, returning_home, post_trip) using booking completion times for accurate state detection. **Timezone-aware cron scheduling**: Runs every 30 minutes checking each user's local time using date-fns-tz library. Morning briefings sent at 8:00-8:29 AM user local time, departure reminders at 6:00-6:29 AM & 12:00-12:29 PM user local time (not UTC). DeepSeek AI generates personalized welcome messages, daily briefings, and departure reminders based on journey context. Rachel AI chat enhanced with journey state awareness including current journey phase, destination timezone (with alerts when different from home timezone), today's bookings, and location-specific assistance. Profile page UI provides user controls for timezone selector, proactivity level, and notification preferences with proper data-testid attributes. Home page displays journey progress widget showing current phase, destination, and countdowns with auto-refresh. **Notification delivery fully operational**: Push notifications via web push API (VAPID) and email notifications via Resend integration actively sending to users at appropriate local times. System respects user preferences and handles delivery failures gracefully.
    - **Real-Time Location Sharing System**: Comprehensive location tracking and navigation for journey participants positioned as Explorer Pro premium feature ($19.99/mo). **ZERO OPERATIONAL COST**: Browser Geolocation API (free), WebSocket (included), Mapbox Directions/Geocoding APIs (100k free requests/month combined). **Premium Feature Gating**: `requiresProSubscription` middleware enforces Pro subscription (subscriptionPlan='pro' + subscriptionStatus='active') on all 8 location API endpoints and WebSocket connections. Returns 403 with upgrade message, current/required plan, and upgrade URL for non-Pro users. Features granular trip/city-specific permissions, real-time participant tracking with battery indicators, interactive Mapbox map with swipeable bottom sheet, and intelligent GPS-based travel mode detection. **Intelligent Navigation Interface**: GPS speed-based travel mode detection (walking ≤4 mph, driving >4 mph) with manual override fallback using ref-based persistence pattern to prevent closure bugs. Address autocomplete using Mapbox Geocoding API with global coverage. Route visualization on map with turn-by-turn directions. Auto-updates routes when travel mode changes. WebSocket server broadcasts location updates with exponential backoff reconnection. Database schema includes locationSharingSettings (enabled, locationAccuracy, batteryOptimizationMode, notifyOnProximity, notifyOnArrival), locationSharingPermissions (granular trip/city-level access), locationHistory (GPS coordinates with timestamps, 30-day retention). Backend query optimization uses batched SQL queries with = ANY() pattern for O(n) performance. **Rachel AI Location Intelligence**: Enhanced location context with user GPS, nearby POIs from itinerary, participant locations with distances, and navigation assistance. **Proactive POI Discovery**: Rachel AI automatically discovers nearby attractions NOT on user's itinerary (within 500m radius) using proximity detection service, filtering out already-visited or planned items. Rachel proactively suggests hidden gems during conversations with 24-hour throttling. **Navigation Command Support**: Rachel responds to 5 navigation command types: "Take me to X" (step-by-step Location Map guidance), "How far is X?" (distance + ETA calculations using 5km/h walking, 30km/h city driving), "Show me the route" (turn-by-turn navigation guidance), "Where is [person]?" (participant location sharing), "What's nearby?" (lists itinerary POIs + discoveries). Rachel provides realistic ETAs, acknowledges GPS context, and offers time-sensitive advice. **Emergency Alert System**: Multi-channel broadcast system for journey participants with push notifications (critical severity) and WebSocket delivery. Excludes sender from receiving their own alert. Frontend displays toast notifications for 10 seconds with sender name and message. Comprehensive logging with emoji indicators for monitoring. **GDPR Privacy Compliance**: Profile page displays comprehensive privacy notice listing collected data (GPS coordinates, timestamp, accuracy, battery level), 30-day retention disclosure, encryption info, visibility controls, and explicit consent statement. "Delete All Location History" button allows users to exercise right to erasure (calls DELETE /api/location/history with confirmation dialog). 30-day location history retention enforced by daily 3 AM UTC cron job. All interactive controls have data-testid attributes for Playwright testing compliance.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories.
- **Journey Hierarchy**: `tripJourneys` (parent journey records), `trips` (city segment records with `journeyId` foreign key).

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: Resend (transactional emails, pre-flight briefings)
- **Push Notifications**: Web Push API with VAPID (browser notifications)
- **SMS Service**: Twilio (DEFERRED until Phase 4 - planned for critical flight alerts within 120-min window)
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: OpenStreetMap Nominatim
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Data**: AeroDataBox via RapidAPI (commercial flight schedules, status, delays, gate/terminal info)
- **Flight Tracking & Monitoring**: OpenSky Network (free 4,000 API credits/day), FlightAware AeroAPI
- **Real-Time Flight Search**: Amadeus Self-Service API, Custom Puppeteer Scraper, Oxylabs Web Scraper API
- **Affiliate Programs**: Kiwi.com, Expedia Partnerize
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)