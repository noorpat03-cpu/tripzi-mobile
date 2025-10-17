# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It aims to be a leading AI travel platform, operating on a freemium model with premium subscriptions and affiliate partnerships, enhancing the travel experience from planning to real-time support.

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
- **Framework**: React 18 with TypeScript, Vite
- **Styling**: Tailwind CSS (Netflix-inspired dark theme), Radix UI with shadcn/ui
- **State Management**: TanStack React Query, React hooks
- **Routing**: Wouter
- **PWA Support**: Progressive Web App capabilities
- **UI/UX Decisions**:
    - **Color Scheme**: Sky Blue (#0EA5E9), Tropical Green (#22C55E), Sunset Orange (#F97316).
    - Responsive design, SEO-optimized (JSON-LD), `data-testid` attributes.
    - Consistent `TripziHeader` and `MobileNavigation`.
    - Trip Detail View: City/date selection, Unsplash integration, AI/Manual choices, activity management, document uploads, email forwarding, collaboration.
    - **Flight Cards**: TripIt-style, timeline view, duration, status badges, expandable details, map links, airline-branded gradients, animated plane icons.
    - **Journey Hierarchy System**: Multi-level trip organization (Journey Parent Card → Interactive Journey Route → Summary Views → City Segment Cards → Booking Cards). Supports multi-select, chronological sorting, and selective sharing.
    - **Clean TripIt-Style Layout**: Simplified two-section design ("Trips" and "Past Trips"), chronological sorting.
    - **Intelligent Duplicate Detection**: Removes duplicate bookings based on flight number, route, and timing.
    - Unsplash Image Optimization: Optimized for web, hardcoded landmark images, loading animations, rate limit protection.
    - Guest Permissions: Three-tier system (view_only, can_edit, admin) with Zod validation.
    - Zero-Cost City Search: OpenStreetMap Nominatim primary, database-first, auto-creates/saves new cities with Unsplash images.
    - Authentication UX: User avatar/name in header, clear sign-out/sign-in, trip deletion confirmation.
    - **City Environmental Data Bar**: Universal live city info displayed on each city card showing:
      - **Local Currency**: Symbol and code (e.g., $ MXN, £ GBP) via shared 70+ country mapping system (`shared/currency-data.ts`)
      - **Real-time Temperature**: Clickable C/F toggle with OpenWeather API integration
      - **Current Weather**: Dynamic weather conditions with 9 icon variants (Sun, Rain, Snow, Drizzle, Fog, Thunder, Clouds)
      - **Live Local Time**: Updates every 60 seconds with timezone-aware formatting
      - **Universal City Support**: Works with ANY city via dynamic geocoding (Mapbox/Nominatim) - no hardcoded lists
      - **Complete Weather Fallback**: Country field included in ALL response paths (normal, API key missing, error, catch block)
      - **Data Sources**: OpenWeather API (weather), TimeAPI.io (timezone with coordinate fallback), shared currency mapping

### Backend
- **Runtime**: Node.js 20 with TypeScript, Express.js (RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: SendGrid
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning.
    - **AI Travel Guru/Companion (Rachel)**: DeepSeek-powered, personalized AI with full journey context awareness, preference learning, proactive assistance, and natural voice personality (Google Neural TTS). Features include journey-aware intelligence, proactive timeline assistance, detailed booking context, travel logistics support, complete user privacy, international travel & visa expertise (195+ countries, passport validity, documentation intelligence), smart text cleaning, timezone/location awareness, dual real-time search, and intelligent language detection.
    - **Rachel Travel Search Integration**: Expert travel agent capabilities with real-time search for flights, hotels, car rentals, and activities. Features natural language processing, IATA code resolution, advanced date parsing, intelligent location extraction, and multi-category search integrated with UnifiedFlightSearch, Expedia, and Viator.
    - **Rachel Booking Intelligence**: Full integration with booking platforms - performs real-time flight search (Amadeus + Custom Scraper + Oxylabs), hotel search (4-tier system), and activity search (GetYourGuide + Viator). Automatically generates beautiful affiliate links with hidden tracking via `smart-link-generator.ts` service (Kiwi affiliate ID: tripziapp, Expedia tpid: AzQC32k, GetYourGuide Partner: B6EHOUQ, Viator Partner: P00272875 + MCID 42383). Links display as natural language (e.g., "Round-trip flights: CAI → DXB") with all tracking parameters completely hidden. Proactively analyzes trips to suggest missing bookings (flights, hotels) and provides complete travel planning assistance before and during journeys. Technical implementation in `rachel-booking-service.ts` with integration into `deepseek-travel-guru.ts`.
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, interests.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, conditional AdSense.
    - **Booking Import**: Intelligent multi-format parser for airline-specific booking details.
    - **Real-Time Flight Search**: Unified Flight Search System with **multi-source aggregation** and intelligent fallback:
      - **Smart Threshold Logic**: If Amadeus returns < 5 flights, automatically queries Custom Scraper to supplement results
      - **Result Combination**: Merges and deduplicates flights from multiple sources using carrier/time matching
      - **Three-Tier Hierarchy**: Primary (Amadeus), Secondary (Custom Puppeteer Scraper - ZERO cost), Tertiary (Oxylabs)
      - **Comprehensive Coverage**: Example: Cairo→Luxor yields 9 flights (1 Amadeus + 8 additional from scraper) vs. 1 flight previously
      - Features: Automatic source switching, 30-minute intelligent caching, smart retry logic, white-labeled Kiwi.com and Expedia affiliate deep-linking
    - **Real-Time Flight Tracking & Alerts**: Primary: OpenSky Network (FREE). Secondary: FlightAware AeroAPI for commercial flight status and delay alerts.
    - **White-Labeled Affiliate Revenue System**: Dual-affiliate strategy with Kiwi.com and Expedia.
    - **White-Label Flight Booking Interface** (`/book` page): Combines Kiwi.com + Expedia features, advanced search, filters, rich flight result cards, side-by-side price comparison, and multi-category tabs.
    - **Dynamic AI Hero Messages**: DeepSeek-powered rotating hero messages on the booking platform.
    - **Comprehensive Airport Database**: 29k+ worldwide airports with IATA/ICAO codes from mwgg/Airports (GitHub). Features include intelligent search (code/city/name matching), 7-day disk caching, weekly auto-refresh (Sundays 3 AM UTC), and zero API costs. AirportAutocomplete component provides instant search across all commercial airports globally.
    - **City Autocomplete**: OSM Nominatim-powered autocomplete for all destination/city fields.
    - **Smart Date Selection**: Intelligent date pickers with local timezone support, prevents past date selection, auto-syncs end dates, and cascading date minimums.
    - **Hotel Search System**: 4-tier multi-source aggregation with intelligent fallback:
      - **Tier 1**: Amadeus Hotel API (FREE 3-step process: city lookup → hotel discovery → pricing). Extracts city name from "City, Country" format for proper lookup.
      - **Tier 2**: Booking.com RapidAPI (FREE tier available) - supplements when Tier 1 returns < 10 hotels. Currently requires API subscription upgrade.
      - **Tier 3**: Google Travel Scraper (ZERO cost) - Puppeteer-based DOM extraction using aria-labels. Supplements when < 10 hotels from previous tiers.
      - **Tier 4**: Expedia affiliate deep-links as final fallback
      - **Coverage**: 35+ hotels per city with real-time pricing (tested: Aswan = 1 Amadeus + 34 Google Scraper unique hotels)
      - **Smart Threshold Logic**: Each tier activates if previous tiers return < 10 hotels
      - **Result Combination**: Merges and deduplicates hotels from multiple sources by name matching
      - **Technical**: DOM-based extraction replaces outdated CSS selectors. Uses `[aria-label*="Prices starting from"]` for hotel discovery.
      - **Cost**: Completely FREE using Amadeus key + Puppeteer scraper (Tier 2 optional)
    - **GetYourGuide Activities** (Primary): Intelligent 3-tier city discovery system with Partner ID (B6EHOUQ):
      - **Tier 1**: Static mapping from official sitemap (2,053 cities) with date pre-filling support
      - **Tier 2**: JIT (Just-In-Time) discovery via URL redirect testing for unmapped cities
      - **Tier 3**: Homepage fallback with full affiliate tracking
      - **Date Pre-filling**: URL format includes `date_from=YYYY-MM-DD&date_to=YYYY-MM-DD` parameters (GetYourGuide's date picker may display 1 day earlier due to UTC timezone interpretation quirk - activities shown are still for correct date)
      - **Supported Regions**: Egypt (Cairo, Aswan, Luxor, Hurghada), Spain (Barcelona, Madrid, Seville), Morocco (Casablanca, Tangier), Colombia (Bogotá, Medellín, Cartagena, Cali, Barranquilla)
      - **Full Coverage**: JIT system attempts automatic location ID discovery for any city worldwide
      - **Caching**: In-memory cache prevents redundant discovery requests
      - Technical implementation in `server/getyourguide-service.ts` with `discoverLocationId()` and `findCitySlug()` functions
    - **Viator Activities** (Secondary): Smart search affiliate strategy with Partner ID (P00272875). Links redirect to Viator search results with destination pre-populated, plus full tracking parameters (pid, mcid, medium, campaign) for 8% commission. Format: `viator.com/searchResults/all?text={destination}&{tracking}`. Dates sent in URL but Viator requires manual selection via "Select Dates" button (platform limitation). Rationale: (1) Viator API frequently returns 500 errors, (2) Even successful API responses return broken product URLs (404 errors), (3) Direct search approach is 100% reliable with full affiliate tracking and better UX.
    - **Auto-Detection System**: Intelligent flight-to-trip linking based on destination city and date matching.
    - **Trip Merge Functionality**: Allows users to merge standalone trips into existing journeys or create new ones.
    - **Smart Journey/Trip Assignment**: Intelligent booking assignment system with smart default matching, journey-first priority, IATA code support, arrival airport matching, flexible selector, and complete cache invalidation.
    - **Booking Decouple Functionality**: Remove bookings from trips while keeping them in account for reassignment.
    - **Mobile-Optimized Booking Cards**: Responsive design for mobile viewing.
    - **Intelligent Travel Flow Sorting**: Bookings sorted by logical travel priority.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating and usage tracking.

### Database Schema
- **Core Data**: Cities (252 global destinations), Destinations, Restaurants.
- **City Coverage**: Comprehensive global coverage across all continents:
  - Asia: 50 cities (India: 11, China: 6, Vietnam: 3, Indonesia: 3, Pakistan: 8)
  - North America/Caribbean: 44 cities (US: 16, Canada: 7, Mexico: 6)
  - Europe: 44 cities (Spain: 12, Portugal: 5, France: 2, UK: 3)
  - Africa: 36 cities (Egypt: 7, Morocco: 4, South Africa: 3)
  - South America: 32 cities (Brazil: 9, Colombia: 5, Argentina: 3)
  - Middle East: 25 cities (UAE: 3, Saudi Arabia: 4, Turkey: 5)
  - Oceania: 21 cities (Australia: 9, New Zealand: 4)
- **User Data**: User Preferences, Itineraries, Travel Memories.
- **Journey Hierarchy**: `tripJourneys` (parent journey records), `trips` (city segment records with `journeyId` foreign key).

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: SendGrid
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: OpenStreetMap Nominatim
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Tracking**: OpenSky Network, FlightAware AeroAPI
- **Visa Requirements**: Travel Buddy AI Visa API (with local PostgreSQL caching)
- **Real-Time Flight Search**: Amadeus Self-Service API, Custom Puppeteer Scraper, Oxylabs Web Scraper API
- **Affiliate Programs**: Kiwi.com, Expedia Partnerize
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub, 29k+ airports, MIT license, auto-updates weekly)