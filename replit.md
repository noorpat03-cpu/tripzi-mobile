# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered cross-platform travel companion designed to offer superior trip planning, real-time assistance, and comprehensive booking capabilities. It aims to surpass competitors like Tripsy.app and TripIt Pro by focusing on advanced AI features and accessibility across web, iOS, and Android. The business vision is to become the leading AI travel platform, operating on a freemium model with premium subscriptions and affiliate partnerships for revenue generation.

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream

Testing Notes:
- **Stripe Testing**: COMPLETELY DEFERRED until Phase 4 (App Store launch). DO NOT request Stripe testing secrets or attempt Stripe testing. DO NOT show Stripe testing messages. Skip all Stripe-related tests until the very last stage before app store submission.
- **E2E Testing**: Use run_test tool for all non-Stripe features. Skip Stripe payment flows in tests.

Brand Identity:
- Name: Tripzi (short, memorable, travel-focused)
- Domain: tripzi.app (modern, signals "this is an app")
- Position: "Your AI Travel Companion - Smarter Than Tripsy, Available Everywhere"
- Design Philosophy: Match Tripsy's beauty, exceed its functionality

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript, Vite
- **Styling**: Tailwind CSS with a Netflix-inspired dark theme, Radix UI with shadcn/ui styling
- **State Management**: TanStack React Query for server state, React hooks for local state
- **Routing**: Wouter, with `/` for production and `/purvice` for legacy development.
- **PWA Support**: Progressive Web App capabilities
- **UI/UX Decisions**:
    - **Color Scheme**: Sky Blue (#0EA5E9), Tropical Green (#22C55E), Sunset Orange (#F97316)
    - Responsive design optimized for mobile and desktop.
    - SEO-optimized with JSON-LD structured data.
    - All interactive elements have `data-testid` attributes.
    - Consistent `TripziHeader` and `MobileNavigation`.
    - Trip Detail View with city/date selection, Unsplash image integration, AI/Manual choices, activity management, document uploads, email forwarding for booking imports, and collaboration features.
    - **Flight Cards**: TripIt-style enhanced flight cards with timeline view, flight duration display, status badges, expandable details (baggage, class, passenger info), clickable map links for airports, airline-branded gradient bars, and animated plane icons.
    - **Journey Hierarchy System**: Multi-level trip organization matching TripIt Pro:
        - **Journey Parent Card**: Top-level card with GIF/image, journey name, total duration, cities visited count. Collapsed by default, click to expand. Delete button with cascade warning.
        - **Interactive Journey Route**: Clickable city badges that scroll to and highlight respective city segment cards with smooth animation. **Multi-select support** - click multiple cities to expand several segments simultaneously, click again to collapse individually.
        - **Summary Views**: Clickable flights/hotels buttons show chronological views. **Independent toggle** - activate both to see combined "All Flights & Hotels" in chronological order, or select one for flights-only/hotels-only view.
        - **City Segment Cards**: Mid-level cards within journeys showing city-specific GIF, dates, activities count. Also collapsed by default. **Chronologically sorted by start date.**
        - **Booking Cards**: Bottom level showing flights, hotels, activities within each city segment. **Edit/delete functionality with confirmation dialogs. Sorted chronologically by date AND time with type priority (flights before hotels when timestamps equal).**
        - **Selective Sharing**: Ability to choose which journey segments to share (parent or specific cities).
        - **Clean TripIt-Style Layout**: Simplified two-section design - "Trips" section at top, "Past Trips" section below. NO tab navigation (removed Timeline/Trips/Upcoming/Past tabs). NO travel stats dashboard for minimal clutter. **All cards sorted chronologically (upcoming: earliest first, past: most recent first).**
        - **Backward Compatibility**: Standalone trips (not in journeys) display alongside journeys, also chronologically sorted.
        - **Intelligent Duplicate Detection**: System detects and removes duplicate bookings based on flight number, route, and timing logic.
    - Unsplash Image Optimization: 400px width, WebP support, `q=85`, pre-cached `urls.small`, hardcoded landmark images, loading animations, and rate limit protection.
    - Guest Permissions: Three-tier system (view_only, can_edit, admin) with Zod validation.
    - Zero-Cost City Search: OpenStreetMap Nominatim primary, database-first, auto-creates and saves new cities with Unsplash images.
    - Authentication UX: User avatar and name in header, clear sign-out/sign-in options, trip deletion with confirmation.

### Backend
- **Runtime**: Node.js 20 with TypeScript, Express.js (RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API for planning, DeepSeek AI via OpenRouter API for real-time assistance.
- **Email Service**: SendGrid
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning.
    - **AI Travel Guru/Companion (Rachel)**: DeepSeek-powered, personalized AI with full trip awareness, preference learning, proactive assistance, and a natural voice personality using Google Neural TTS.
        - **Natural Voice Personality**: Human-like speech, emotions, natural speech patterns, no numbered lists, short responses (1-2 sentences), asks for location, auto-stops audio for new messages.
        - **Smart Text Cleaning**: Removes stage directions, markdown, and brackets before TTS.
        - **Timezone & Location Awareness**: Utilizes frontend-captured user timezone for accurate interpretation of time-based queries.
        - **Dual Real-Time Search System**: Ticketmaster Discovery API (events) and Brave Search API (broader context) with intelligent query optimization and 6-hour result caching.
        - **Intelligent Language Detection System**: Uses franc-min for accurate language detection, filters place names, supports 13+ languages with conservative switching, and defaults to English.
        - **Voice System**: Three-tier options (Rachel via Google Cloud TTS, Rachel Premium via ElevenLabs, System Voice fallback). Google Cloud TTS offers 4M free Neural2 characters/month, multi-language support, and voice matches detected language.
    - **Onboarding System**: Privacy-first questionnaire for travel style, budget, dining, activity interests, pace, and planning style.
    - **Monetization**: Affiliate programs, dynamic deals, click tracking, and conditional AdSense.
    - **Booking Import**: Intelligent multi-format parser with airline-specific extraction (Turkish Airlines, EgyptAir, Ryanair, United, Emirates) for confirmation codes, flight details, baggage, and class information. Parsers auto-detect email format and extract all booking details including seats, aircraft type, and duration.
    - **Real-Time Flight Search**: Multi-tier API fallback system (RapidAPI AeroDataBox → API.Market → AviationStack). Cost-optimized with AeroDataBox (300-600 free/month), API.Market fallback, and AviationStack (100 free/month) as 3rd tier. White-labeled search results display Tripzi branding with affiliate deep-linking for revenue generation.
    - **Real-Time Flight Tracking & Alerts**: FlightAware AeroAPI integration (500 free calls/month) for live flight status, delay alerts, gate changes, and emergency notifications. Includes OpenSky Network (4,000 free/day) for ADS-B position tracking. Competes directly with TripIt Pro flight monitoring.
    - **White-Labeled Affiliate Revenue System**: Dual-affiliate strategy for flight bookings:
        - **Kiwi.com Integration**: 2-4% commission on bookings. Direct affiliate tracking using KIWI_AFFILIATE_ID. Generates unique syndic_visitor_id for each search to track conversions.
        - **Expedia Integration**: 3-6% commission on flights, up to 10% on vacation packages. Partnerize Publisher ID (11011401014).
        - **FTC Compliance**: Attribution footer ("Search results powered by Kiwi.com / Booking powered by Expedia") for legal compliance.
        - **Revenue Model**: Users see Tripzi-branded search results, click to book on affiliate platforms, Tripzi earns commission without handling payments or bookings.
    - **White-Label Flight Booking Interface** (`/book` page): Comprehensive, authentic booking experience combining Kiwi.com + Expedia features:
        - **Advanced Search Form**: Trip type toggle (Round-trip/One-way/Multi-city), passenger count, cabin class selection (Economy, Premium Economy, Business, First), city autocomplete with OpenStreetMap integration. Multi-city supports up to 6 flight segments with add/remove functionality.
        - **Advanced Filters**: Flexible dates (±3 days), maximum stops slider (0-2), departure/arrival time ranges, price range controls.
        - **Rich Flight Result Cards**: Airline-branded gradient bars, professional logos, visual flight timeline with duration display, nonstop/layover badges, amenity icons (WiFi, meals, baggage), seats-left alerts, carbon emissions data.
        - **Side-by-Side Price Comparison**: Kiwi.com vs Expedia prices displayed in dual columns with "Best Price" badges, clear per-person pricing, dedicated booking buttons for each provider.
        - **White-Label Trust Elements**: Real-time price indicators, secure booking badges, best price guarantee messaging, professional gradient hero design.
        - **Sorting & Organization**: Sort by price/duration/departure time, expandable flight details with baggage allowances and aircraft info.
        - **Multi-Category Tabs**: Flights, Stays, Cars, Things to do, Packages - all with affiliate revenue tracking.
        - **Production Data Integration**: 
            - ✅ Flights: Connected to real-time API (AeroDataBox → API.Market → AviationStack) with affiliate link generation
            - ⏳ Hotels/Stays: Mock data with affiliate links (Booking.com, Expedia) - awaiting real hotel API integration
            - ⏳ Cars: Mock data with affiliate links (RentalCars.com, Expedia) - awaiting real car rental API integration
            - ⏳ Activities: Mock data with affiliate links (Viator, GetYourGuide) - awaiting real activity API integration
            - ⏳ Packages: Mock data with affiliate links - awaiting real package deal API integration
    - **Auto-Detection System**: Intelligent flight-to-trip linking based on destination city and date matching. When new flight bookings are added, system automatically assigns them to matching trips. Uses airport-to-city mapping (LXR→Luxor, CAI→Cairo, ASW→Aswan, IST→Istanbul, etc.) for accurate destination matching.
    - **Trip Merge Functionality**: Users can merge standalone trips into existing journeys or create new journeys. Merge button appears on hover for all standalone trip cards. Dialog offers two options: merge into existing journey (select from dropdown) or create new journey (provide name and description). All bookings within merged trip are automatically reassigned to the target journey.
    - **Intelligent Travel Flow Sorting**: Bookings sorted by travel logic that supersedes timestamps: Arrival flights (priority 1) → Hotel check-in (priority 2) → Activities (priority 3) → Hotel check-out (priority 5) → Departure flights (priority 6). Flight type (arrival/departure) determined by comparing airport location to trip destination city.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating and usage tracking.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories.
- **Journey Hierarchy**: 
  - `tripJourneys` table: Parent journey records (name, dates, image, description)
  - `trips` table: City segment records with `journeyId` foreign key (ON DELETE SET NULL)
  - Supports multi-level organization: Journey → City Segments → Bookings

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: SendGrid
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: Google Places API (temporary, moving to Nominatim)
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Tracking**: FlightAware AeroAPI (500 free/month), OpenSky Network (4,000 free/day), AviationStack (100 free/month)
- **Real-Time Flight Search**: AeroDataBox API (300-600 free/month), API.Market (fallback), AviationStack (100 free/month as 3rd tier)
- **Affiliate Programs**: Kiwi.com direct affiliate (2-4% commission), Expedia Partnerize (Publisher ID: 11011401014, 3-6% commission)
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library