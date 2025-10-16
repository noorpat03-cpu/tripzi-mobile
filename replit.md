# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for superior trip planning, real-time assistance, and comprehensive booking across web, iOS, and Android. It aims to be the leading AI travel platform, operating on a freemium model with premium subscriptions and affiliate partnerships.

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
    - **Color Scheme**: Sky Blue (#0EA5E9), Tropical Green (#22C55E), Sunset Orange (#F97316)
    - Responsive design, SEO-optimized (JSON-LD), `data-testid` attributes on interactive elements.
    - Consistent `TripziHeader` and `MobileNavigation`.
    - Trip Detail View with city/date selection, Unsplash integration, AI/Manual choices, activity management, document uploads, email forwarding, collaboration.
    - **Flight Cards**: TripIt-style, timeline view, duration, status badges, expandable details, map links, airline-branded gradients, animated plane icons.
    - **Journey Hierarchy System**: Multi-level trip organization (Journey Parent Card → Interactive Journey Route → Summary Views → City Segment Cards → Booking Cards). Supports multi-select, chronological sorting, and selective sharing.
    - **Clean TripIt-Style Layout**: Simplified two-section design ("Trips" and "Past Trips"), no tab navigation, no travel stats dashboard. Chronological sorting (upcoming: earliest first, past: most recent first).
    - **Backward Compatibility**: Standalone trips display alongside journeys, chronologically sorted.
    - **Intelligent Duplicate Detection**: Removes duplicate bookings based on flight number, route, and timing.
    - Unsplash Image Optimization: 400px width, WebP, `q=85`, pre-cached `urls.small`, hardcoded landmark images, loading animations, rate limit protection.
    - Guest Permissions: Three-tier system (view_only, can_edit, admin) with Zod validation.
    - Zero-Cost City Search: OpenStreetMap Nominatim primary, database-first, auto-creates/saves new cities with Unsplash images.
    - Authentication UX: User avatar/name in header, clear sign-out/sign-in, trip deletion confirmation.
    - **City Environmental Data Bar**: Live city info displayed on each city card in journeys showing:
      - Local currency symbol and code (e.g., $ MXN, £ GBP)
      - Real-time temperature with clickable C/F toggle
      - Current weather conditions with icon
      - Live local time updated every 60 seconds
      - Robust error handling with loading states and fallback messages
      - Data from OpenMeteo API (free, unlimited) via `/api/cities/:id/weather` endpoint

### Backend
- **Runtime**: Node.js 20 with TypeScript, Express.js (RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: SendGrid
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning.
    - **AI Travel Guru/Companion (Rachel)**: DeepSeek-powered, personalized AI with **full journey context awareness**, preference learning, proactive assistance, natural voice personality (Google Neural TTS). Features:
      - **Journey-Aware Intelligence**: Knows user's complete journey hierarchy (multi-city trips, standalone trips, detailed bookings)
      - **Proactive Timeline Assistance**: Provides context-aware help based on trip proximity (>2 weeks, <2 weeks, <3 days away)
      - **Detailed Booking Context**: Understands flight details (airlines, times, airports, confirmations) and hotel bookings (check-in/out, locations)
      - **Travel Logistics Support**: Recommends restaurants near hotels, considers flight times for activities, helps with airport transfers
      - **Complete User Privacy**: Each user completely siloed - never mixes data between users
      - **International Travel & Visa Expert**: Comprehensive knowledge of visa requirements, passport validity rules (6-month rule), vaccination requirements, customs regulations, and entry documentation for 195+ countries
      - **Proactive Visa Assistance**: Automatically detects international travel and provides visa guidance including processing timelines (eVisa: 1-5 days, ESTA: 72 hours, Embassy visas: 5-15 days)
      - **Passport Validity Monitoring**: Reminds travelers about 6-month/3-month passport validity rules, blank page requirements, and dual citizenship entry requirements
      - **Travel Documentation Intelligence**: Knows common visa patterns by nationality (US: visa-free to 186 countries, UK: 191 countries, Indian: 60 countries), eVisa links, transit visa requirements
      - Smart text cleaning, timezone/location awareness, dual real-time search (Ticketmaster, Brave Search), intelligent language detection (franc-min), and a three-tier voice system.
    - **Rachel Travel Search Integration**: Expert travel agent capabilities with real-time search for flights, hotels, car rentals, and activities. Features:
      - **Natural Language Processing**: Comprehensive query parser extracting origin, destination, dates, and traveler count from conversational queries
      - **IATA Code Resolution**: Automatic mapping of 40+ major cities/airports to valid IATA codes (JFK, LAX, CDG, LHR, etc.)
      - **Advanced Date Parsing**: Supports relative dates ("tomorrow", "next week"), explicit dates ("on May 12", "in April 2025"), numeric ranges ("5/20 to 5/25"), and spelled-out ranges ("from June 1 to June 5")
      - **Intelligent Location Extraction**: Temporal keyword guards prevent greedy capture - correctly handles "hotels in Tokyo tomorrow", "flights to Paris in April", "from Los Angeles to Tokyo in December"
      - **Multi-Category Search**: Integrated with UnifiedFlightSearch (3-tier fallback), Expedia Hotels/Cars, and Viator Activities
      - **Expert Presentation**: Rachel presents results naturally as a travel expert without exposing technical implementation (no mention of APIs, scrapers, or backend tools)
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, interests.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, conditional AdSense.
    - **Booking Import**: Intelligent multi-format parser for airline-specific booking details (confirmation codes, flight info, baggage, class).
    - **Real-Time Flight Search**: **Unified Flight Search System** with intelligent three-tier fallback hierarchy:
      - **Primary (Tier 1)**: Amadeus Self-Service API (2,000 free searches/month, then $0.05/search)
      - **Secondary (Tier 2)**: **Custom Puppeteer Scraper** (ZERO cost, unlimited usage) - **PRODUCTION-INTEGRATED** Google Flights scraper with:
        - Browser lifecycle hardening with auto-reinitialization and retry logic
        - Dynamic airport routing (any origin/destination)
        - Full round-trip and one-way support
        - Accurate duration calculation from flight times (PT3H14M format)
        - Extracts 66+ flights per search with complete metadata (price, airline, stops, times)
        - Multi-stop parsing logic verified (empirical validation pending - Google prioritizes nonstop)
        - International route validation confirmed (JFK→CDG: 20 flights, 13h 10m overnight)
        - Architect-approved and validated for production use
        - Transforms to Amadeus-compatible format
        - Test endpoint: `/api/flights/test-custom-scraper`
      - **Tertiary (Tier 3)**: Oxylabs Web Scraper API (5,000 free trial, then $49/mo for 20K) - Uses their infrastructure, no browser management needed
      - **Future (Tier 4)**: Skyscanner API (pending approval - FREE commission-based)
      - Automatic source switching with comprehensive error tracking (browser, parse, none)
      - 30-minute intelligent caching across all sources
      - Smart retry logic with stale cache fallback
      - White-labeled results with Kiwi.com and Expedia affiliate deep-linking for booking.
    - **Real-Time Flight Tracking & Alerts**: **Primary: OpenSky Network (FREE - 4,000 credits/day OAuth2 authenticated = 120,000/month)** for ADS-B position tracking. Secondary: FlightAware AeroAPI (500 free/month) for commercial flight status and delay alerts.
    - **White-Labeled Affiliate Revenue System**: Dual-affiliate strategy with Kiwi.com and Expedia for flight bookings, including FTC compliance attribution.
    - **White-Label Flight Booking Interface** (`/book` page): Combines Kiwi.com + Expedia features. Includes advanced search form, filters, rich flight result cards, side-by-side price comparison, white-label trust elements, sorting, and multi-category tabs (Flights, Stays, Cars, Activities, Packages).
    - **Dynamic AI Hero Messages**: DeepSeek-powered rotating hero messages (7 variations) on the booking platform for engaging user experience.
    - **City Autocomplete**: OSM Nominatim-powered autocomplete with 3-character minimum for all destination/city fields across flights, hotels, cars, and activities to prevent typos and improve search accuracy.
    - **Smart Date Selection**: Intelligent date pickers with local timezone support, prevents past date selection (min=today), auto-syncs end dates when start dates change (return dates, check-out dates, drop-off dates), and cascading date minimums for multi-city flights.
    - **Expedia Hotels**: Lodging Listings API integration with affiliate deep links (Affiliate ID: AzQC32k).
    - **Expedia Car Rentals**: Car rental search with affiliate deep links.
    - **Viator Activities**: Tours and activities search with free affiliate tier integration.
    - **Auto-Detection System**: Intelligent flight-to-trip linking based on destination city and date matching using airport-to-city mapping.
    - **Trip Merge Functionality**: Allows users to merge standalone trips into existing journeys or create new ones.
    - **Smart Journey/Trip Assignment**: Intelligent booking assignment system with:
      - **Smart Default Matching**: Auto-selects best matching journey/trip based on date and location
      - **Journey-First Priority**: Checks journeys before standalone trips for better organization
      - **IATA Code Support**: Maps 40+ airport codes (CAI→Cairo, JFK→New York, etc.) to cities
      - **Arrival Airport Matching**: For flights, checks both departure AND arrival airports
      - **Flexible Selector**: Users can override auto-selection and choose any trip/journey
      - **Complete Cache Invalidation**: Updates both source and destination hierarchies
    - **Booking Decouple Functionality**: Remove bookings from trips while keeping them in account for reassignment (sets tripId=null, booking persists)
    - **Mobile-Optimized Booking Cards**: Responsive button sizing (h-8 w-8 on mobile, h-9 w-9 on desktop) with reduced gaps for better visibility
    - **Intelligent Travel Flow Sorting**: Bookings sorted by logical travel priority (Arrival flights → Hotel check-in → Activities → Hotel check-out → Departure flights).
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating and usage tracking.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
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
- **Flight Tracking**: OpenSky Network (OAuth2 - 4,000 credits/day = 120k/month FREE), FlightAware AeroAPI (500 free/month backup)
- **Visa Requirements**: Travel Buddy AI Visa API (120 free requests/month) with local PostgreSQL caching:
  - Database-first approach: checks local cache before calling external API
  - Automatic weekly refresh via cron job (Sundays at 2 AM UTC)
  - 7-day cache freshness with automatic updates
  - Real-time visa checks, passport validity rules, and eVisa links
- **Real-Time Flight Search**: Amadeus Self-Service API (2,000 free/month) + Custom Puppeteer Scraper (ZERO cost, unlimited) + Oxylabs Web Scraper API (5,000 free trial)
- **Affiliate Programs**: Kiwi.com, Expedia Partnerize
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library