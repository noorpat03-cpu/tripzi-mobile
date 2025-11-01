# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It aims to be a leading AI travel platform, operating on a freemium model with premium subscriptions and affiliate partnerships, enhancing the travel experience from planning to real-time support.

**Latest Features**: 
1. **Trip Rename Functionality** (November 2025) - Users can now rename trips via pencil icon button to differentiate multiple trips to the same city with different dates. Features include inline edit dialog, real-time validation (prevents empty names), optimistic UI updates with cache invalidation, and toast notifications for success/error feedback.
2. **Rachel's AI-Powered 24-Hour Pre-Flight Briefing** (November 2025) - Comprehensive travel briefing emails sent automatically 24 hours before departure via Resend. DeepSeek AI generates personalized insights including check-in reminders, destination weather, packing tips, local currency/culture guidance, airport arrival timing, and pro travel tips. Features IATA-based city enrichment (30+ major airports), proper HTML list rendering for email clients, and 5-minute credential caching to reduce API overhead during busy cron cycles. Separate from simple push notifications - this is Rachel's premium white-glove service.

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
- **UI/UX Decisions**:
    - Responsive design with Netflix-inspired dark theme, SEO-optimized.
    - Consistent navigation (TripziHeader, MobileNavigation).
    - Trip Detail View with city/date selection, Unsplash integration, AI/Manual choices, activity management, document uploads, email forwarding, collaboration.
    - Flight Cards: TripIt-style, timeline view, status badges, expandable details, map links, airline-branded gradients, animated plane icons.
    - Journey Hierarchy System: Multi-level organization (Parent Card → Interactive Route → Summary Views → City Segment Cards → Booking Cards) with multi-select, chronological sorting, selective sharing, and smooth animations for stat buttons (flights, hotels, trains, cars, activities) with icon-specific motion profiles.
    - Clean TripIt-Style Layout: Simplified two-section design ("Trips" and "Past Trips"), chronological sorting.
    - Intelligent Duplicate Detection for bookings.
    - Optimized Unsplash integration for images with rate limit protection.
    - Guest Permissions: Three-tier system (view_only, can_edit, admin) with Zod validation.
    - Zero-Cost City Search: OpenStreetMap Nominatim primary, database-first, auto-creates/saves new cities with Unsplash images.
    - Authentication UX: User avatar/name in header, clear sign-out/sign-in, trip deletion confirmation.
    - City Environmental Data Bar: Universal live city info on each city card showing local currency, real-time temperature (C/F toggle), current weather (9 icon variants), and live local time. Uses OpenWeather API, TimeAPI.io, and shared currency mapping.

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: SendGrid
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning.
    - **AI Travel Guru/Companion (Rachel)**: DeepSeek-powered, personalized AI with journey context, preference learning, proactive assistance, natural voice (Google Neural TTS). Features include real-time search for flights/hotels/cars/activities/events (international coverage: 28 countries via Ticketmaster), booking intelligence with affiliate deep-linking (Kiwi, Expedia, GetYourGuide, Viator), international travel & visa expertise, and smart text cleaning. **Chronological Trip Awareness**: All trips and journeys sorted chronologically for clear, organized presentation without confusion. **Passport Memory**: Persistent awareness of user's passport country and expiry date for proactive visa/vaccination guidance without re-asking. **Natural Citations**: Human-like source references without reading URLs aloud. **Natural Conversational UX**: Rachel stops speaking immediately when mic button is pressed for natural two-way conversation flow. If user releases mic without speaking while Rachel was interrupted, she politely asks if they want her to continue where she left off, creating a seamless conversational experience. **Voice Input Limitations**: Web Speech Recognition works on desktop Chrome/Edge/Safari but not on iOS Safari (browser limitation). iOS Safari displays clear "Voice unavailable" message with typing option. Full iOS voice support will be implemented in native app using iOS Speech Framework.
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, interests.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, conditional AdSense.
    - **Booking Import**: Intelligent AI-powered email parser using DeepSeek (same AI as Rachel companion) with Claude backup. Extracts bookings from ANY source (airlines, hotels, OTAs like Expedia/Booking.com, credit cards like American Express). **Critical Data Structure**: Parser saves flight data in nested structure (`details.departure.{airport, city, time}`, `details.arrival.{airport, city, time}`) matching manual edit form for perfect consistency between AI imports and manual entries. Preserves all passenger data (travelers array with firstName/lastName). **Universal Auto-Assignment**: Auto-assigns flights, trains, AND hotels to matching trips using intelligent city/date matching (comprehensive US + international airport mapping: 100+ airports including SFO, IAH, ORD, JFK, LAX, etc.). Hotel city extraction includes 3-tier fallback: AI-extracted city → regex parsing from hotel name (e.g., "Omni Houston Hotel" → "Houston") → address parsing. Auto-creates trips for arrival destinations when no matching trip exists.
    - **Real-Time Flight Search**: Unified Flight Search System with multi-source aggregation (Amadeus, Custom Puppeteer Scraper, Oxylabs), smart threshold logic, result combination, 30-minute caching, and white-labeled affiliate deep-linking (Kiwi.com, Expedia).
    - **Real-Time Flight Tracking & Alerts**: OpenSky Network (primary), FlightAware AeroAPI (secondary) for status and delay alerts.
    - **White-Label Flight Booking Interface**: Combines Kiwi.com + Expedia features with advanced search, filters, and rich flight result cards.
    - **Dynamic AI Hero Messages**: DeepSeek-powered rotating hero messages on the booking platform.
    - **Comprehensive Airport Database**: 29k+ worldwide airports (IATA/ICAO) from mwgg/Airports, with intelligent search, 7-day disk caching, and weekly auto-refresh.
    - **City Autocomplete**: OSM Nominatim-powered for all destination/city fields.
    - **Smart Date Selection**: Intelligent date pickers with local timezone support.
    - **Hotel Search System**: 4-tier multi-source aggregation (Amadeus, Booking.com RapidAPI, Google Travel Scraper, Expedia affiliate deep-links) with smart threshold logic and result combination.
    - **GetYourGuide Activities**: Intelligent 3-tier city discovery (static mapping, JIT discovery, homepage fallback) with date pre-filling.
    - **Viator Activities**: Smart search affiliate strategy with destination pre-populated links and full tracking parameters.
    - **Auto-Detection System**: Intelligent flight-to-trip linking with smart priority (1. departure city first to prevent duplicates, 2. arrival city second), date matching with ±1 day tolerance.
    - **Trip Merge Functionality**: Allows users to merge standalone trips into existing journeys.
    - **Smart Journey/Trip Assignment**: Intelligent booking assignment with default matching, journey-first priority, IATA code support, and cache invalidation.
    - **Booking Decouple Functionality**: Remove bookings from trips with auto-cleanup (empty trips deleted) and orphaned booking management (visible in amber "Unassigned Bookings" section with reassignment dialog).
    - **Mobile-Optimized Booking Cards**: Responsive design for mobile viewing.
    - **Intelligent Travel Flow Sorting**: Bookings sorted by logical travel priority.
    - **Train Booking Support**: Manual train booking entry with operator, train number, departure/arrival stations, seat/car info. Rachel AI provides guidance for train travel (Trainline.com for Europe 270+ carriers, SNCF France, Deutsche Bahn Germany, Eurostar UK-EU; Trip.com for Asia including China Railway, Japan JR, Korea Rail).
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating and usage tracking.
    - **Monitoring & Uptime**: Comprehensive health check endpoints (`/api/health`, `/api/health/live`, `/api/health/ready`), internal status dashboard (`/status`), external monitoring with UptimeRobot (50 free monitors, 5-min checks), multi-layer service health tracking (Database, AI services, APIs, Auth, Payments).
    - **Car Rental Search**: RentalCars.com affiliate integration with location-based deep-linking (40% commission, 900+ companies compared).
    - **Journey Sharing System**: Three sharing modes (Collaborative Edit, Fork Copy, View Only) with selective sharing (choose specific cities/bookings), email invitations with beautiful Tripzi-branded templates, multi-recipient support (up to 20 emails), optional expiration dates and usage limits. Database schema includes `journeyShares`, `journeyMembers`, `journeyVersionRoots`, `userTripOverlays`, and `userBookingOverlays` tables for comprehensive sharing and collaboration tracking.
    - **Universal Airport Timezone System**: Commercial-grade timezone-aware flight duration calculations for ANY airport worldwide. 3-tier lookup strategy: (1) Static mapping (200+ busiest airports covering ~90% of commercial flights, shared between frontend/backend via `shared/airport-timezone-constants.ts`), (2) Database lookup (29k+ airports from mwgg/Airports with IANA timezone data), (3) Coordinate-based estimation (global fallback). Uses UTC-based math with `Date.UTC()` for timezone-independent accuracy, eliminating incorrect durations caused by device timezone differences. Intelligent null-safe design: unmapped airports return null rather than defaulting to UTC+0, preventing incorrect duration display. Regional/continental sanity checks prevent impossible durations (e.g., 23h for 1h domestic flight). Backend API endpoint `/api/airport/timezone/:code` provides dynamic timezone lookups with source attribution (database/static/estimated). Handles overnight flights with automatic date rollover detection. Commercial architecture works for ALL users and ALL airport codes globally (not trip-specific).

### Database Schema
- **Core Data**: Cities (252 global destinations), Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories.
- **Journey Hierarchy**: `tripJourneys` (parent journey records), `trips` (city segment records with `journeyId` foreign key).

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: Resend (for flight alerts and Rachel's pre-flight briefings)
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: OpenStreetMap Nominatim
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Tracking**: OpenSky Network, FlightAware AeroAPI
- **Train Schedule APIs** (Recommended for future integration): Trainline API (global - 270+ carriers, 40 countries), Deutsche Bahn API (Europe - free/open), SNCF Open Data (France), UK National Rail (UK), Trip.com/Ctrip API (Asia - China, Japan, Korea, India), All Aboard (Europe pan-regional), Lyko (8 EU rail companies)
- **Visa Requirements**: Travel Buddy AI Visa API
- **Real-Time Flight Search**: Amadeus Self-Service API, Custom Puppeteer Scraper, Oxylabs Web Scraper API
- **Affiliate Programs**: Kiwi.com, Expedia Partnerize
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)