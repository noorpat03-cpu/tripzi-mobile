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
- **Styling**: Tailwind CSS (modern blue/cyan gradient theme), Radix UI with shadcn/ui.
- **State Management**: TanStack React Query, React hooks.
- **Routing**: Wouter.
- **UI/UX Decisions**: Responsive, mobile-first design (iOS safe area support), consistent navigation, modern blue/cyan gradient theme, dynamic UI components, intelligent duplicate detection, optimized image integration, flexible guest permissions, streamlined authentication, environmental data display, and SVG illustration components.
- **Recent UI Enhancements (Nov 2025)**: Added modern SVG illustration library (6 custom illustrations), visual feature showcase sections, annual pricing toggle with accessibility support (role="switch", aria-checked), and TripIt-inspired modern design improvements.

### Backend
- **Runtime**: Node.js 20 (TypeScript, Express.js RESTful API).
- **Database**: PostgreSQL with Drizzle ORM (Neon serverless).
- **AI Integration**: Anthropic Claude API, DeepSeek AI via OpenRouter API.
- **Email Service**: Resend.
- **System Design Choices**:
    - **AI Travel Agent & Companion (Rachel)**: Multilingual, conversational AI for planning, preference learning, proactive assistance, natural voice (Google Neural TTS), real-time search, booking intelligence, international travel expertise, chronological trip awareness, and passport memory. Includes location normalization, audio queue management, conversation intelligence, and GPS location awareness. **Rachel Location Sharing Integration**: Rachel now has full awareness of active location sharing sessions, including all participants (owners + members), real-time GPS locations, travel modes (walking/cycling/driving), battery levels, and "last seen" timestamps. Uses optimized parallel batch queries to avoid N+1 latency. Can assist with group coordination, POI discovery, meeting point suggestions, and travel mode-aware recommendations. Always includes participants even without current GPS data.
    - **Onboarding System**: Privacy-focused questionnaire for personalized travel style.
    - **Monetization**: Affiliate programs, dynamic deals, and contextual advertising.
    - **Booking & Flight Data**: AI-powered email parser for booking extraction. Unified Flight Search System with multi-source aggregation, caching, and affiliate deep-linking. Utilizes AeroDataBox, OpenSky Network, FlightAware AeroAPI, and a custom Puppeteer web scraper for real-time flight lookups.
    - **Mapping & Location**: Comprehensive Airport Database, OSM Nominatim for city autocomplete, Universal Airport Timezone System, and Zero-Cost Global Geo-Context Resolution System.
    - **Trip Management**: Auto-detection of flights to trips, trip merging, booking decoupling, smart journey/trip assignment, and intelligent travel flow sorting.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating.
    - **Monitoring**: Health check endpoints, internal/external monitoring, and self-healing system (via UptimeRobot integration) with automated recovery attempts and detailed reporting.
    - **Journey Sharing System**: Three modes (Collaborative Edit, Fork Copy, View Only) with granular permissions.
    - **Multi-Channel Notification System**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email and web push notifications.
    - **Rachel Proactivity System**: Comprehensive journey monitoring with timezone-aware scheduling.
    - **Real-Time Location Sharing System**: Zero-cost solution using Browser Geolocation API, WebSockets, and Mapbox APIs. Features multi-context support, granular permissions, real-time participant tracking, interactive maps, intelligent GPS-based travel mode detection (walking, cycling, driving), manual map focus, and "Fit All Participants" control. Includes a dedicated standalone location sharing feature with email invitations, session management, and auto-acceptance of pending invites.
    - **Distance Calculations & Navigation**: Integrated Mapbox Directions API for routes (walk/bike/drive) with 24-hour caching; Haversine formula fallback for straight-line distances. Enhanced participant markers show rich popups with distance summaries, ETAs, timezone info, device telemetry, and "Show Route" buttons.
    - **Participants Panel**: Dedicated UI panel showing all active session members with distance format, quick navigate, GPS accuracy, battery status, and last seen time.
    - **Nearby Places (POI) Discovery**: Cost-optimized cascading POI search system (Mapbox Places API primary, OpenStreetMap Nominatim fallback). Features category filters, custom search, adjustable search radius, actual route distance calculation, multimodal navigation (walking/cycling/driving), intelligent position markers, and real-time route progress. **Performance Optimizations**: 500ms debounced auto-search (minimum 3 characters), 5-minute in-memory caching with lat/lng bucketing (~110m resolution), separate cache keys for category and search query to prevent collisions, LRU cleanup (max 50 entries). Mobile-optimized UX with touch targets, responsive text, and enhanced slider.
    - **Smart Features Panel**: Meeting point finder, Share ETA, "I'm Here" alerts, Location History toggle, and Emergency SOS.
    - **Trusted Contacts System**: Dedicated database table and management UI for recurring location sharing with quick-invite buttons and visual badges.
    - **Premium Location Sharing Features**: Share ETA, "I'm Here" Alerts, Emergency SOS, Battery Alert System (<20% battery), Location History (timeline view), Geofencing (entry/exit monitoring).
    - **Expense Tracking System**: Comprehensive expense management with automatic extraction from booking emails (flights, hotels), manual expense entry, receipt uploads (PDF/images) with deletion capability, and robust reporting by trip, journey, year, and category. Supports multi-currency expenses, payment method tracking, and both booking-linked and standalone expenses. Features low-level expense details and high-level aggregated reporting. **Auto-Import from Bookings**: One-click import feature to automatically convert existing flight and hotel bookings with cost data into expense records, with intelligent category mapping (flights→Flights, hotels→Hotels, activities→Activities), duplicate prevention via bookingId linking, and defensive validation to skip invalid/zero amounts. Backend API at POST /api/expenses/import-from-bookings with user-friendly "Import from Bookings" button on expenses page. **Receipt Management**: Full receipt lifecycle management with X button deletion for both new uploads and existing receipts, proper state handling when editing (deleting new upload restores existing receipt preview), backend validation with Zod schema (defaults `shouldDeleteReceipt` to false), and physical file cleanup from filesystem to prevent orphaned assets. Path sanitization strips leading "/" before joining to ensure correct file deletion. **PDF Receipt Parsing**: Smart AI-powered PDF receipt parsing (POST /api/expenses/:id/parse-receipt) extracts text from uploaded PDFs using pdf-parse library, then uses AI parser (DeepSeek/Claude) to automatically create trips, journeys, and bookings from parsed booking details. One-click "Parse Receipt" button in expense dropdown menu (appears only when receipt exists). Handles any PDF format intelligently with same AI engine as Rachel companion. **Journey Context Restoration**: Clicking "Expenses" button on journey cards navigates to `/expenses?journeyId={id}`, and clicking "Back to Journey" returns to `/trips?journeyId={id}` which automatically expands the journey card and scrolls it into view for seamless navigation flow.
    - **Rachel Email Itinerary System (Phase 1.5 Complete)**: Complete "Email my plan" feature integrated into Rachel chat interface for sending beautiful trip summaries via email. **Email Templates**: Professional Resend templates with inline SVG graphics, modern blue/cyan gradient design, trip statistics (duration, bookings count), detailed booking cards with icons, and personalized Rachel's tips section. Templates use inline styles for email client compatibility. **PDF Attachments**: Automatic PDF generation with complete itinerary, Tripzi branding, and professional formatting using jsPDF library. **Calendar Attachments**: RFC 5545-compliant .ics calendar file generation with floating dates for proper timezone handling and midnight rollover support using Date arithmetic (bookings ≥23:00 correctly advance to next day). Includes individual event files and combined calendar file. **Access Control**: Proper journey/trip permission checking using `checkJourneyAccess` and `checkTripAccess` helpers to accommodate shared journeys and null userId. **UX**: Conditional "Email my plan" button in Rachel chat, loading states, empty bookings guard with user-friendly error message, and success toast notifications. Backend endpoints: POST /api/journeys/:journeyId/email-itinerary and POST /api/trips/:tripId/email-itinerary.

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

## Development Workflow & Common Pitfalls

### PWA Cache Management (CRITICAL)

**Problem**: Tripzi is a Progressive Web App with Service Workers that aggressively cache assets. During development, old cached bundles can persist even after code changes, causing white screens, brown screens, or stale code execution.

**Root Causes**:
1. **Pre-built files in `server/public/`**: Never commit production builds to this folder. Express static middleware (line 19 in `server/index.ts`) serves files from `server/public/` BEFORE Vite middleware, so any `index.html` or `/assets/*` files here will override the dev server.
2. **Browser Service Worker cache**: PWA Service Workers cache assets aggressively for offline functionality.
3. **Browser Cache Storage**: Separate from Service Workers, stores HTTP responses.

**Prevention Rules**:
- ✅ ONLY use `server/public/` for static assets that need direct serving (receipts, robots.txt, etc.)
- ❌ NEVER place `index.html`, `manifest.json`, `sw.js`, or `/assets/*` folders in `server/public/`
- ❌ NEVER commit production build artifacts to the repository
- ✅ Production builds happen during deployment, not during development

**When Stuck with Cached Assets**:

1. **Clear `server/public/` of build artifacts**:
   ```bash
   cd server/public
   rm -f index.html manifest.json sw.js robots.txt sitemap.xml
   rm -rf assets icons
   # Keep receipts/ folder - it's for user-uploaded files
   ```

2. **Clear Browser PWA Cache** (Chrome DevTools):
   - Open DevTools (F12) → **Application** tab
   - **Service Workers** → Click **Unregister**
   - **Cache Storage** → Right-click each cache → **Delete**
   - **Clear storage** (left sidebar) → Check all → **Clear site data**
   - **Hard refresh**: Ctrl+Shift+R (Cmd+Shift+R on Mac)

3. **Restart workflow** to ensure Vite dev server is serving fresh code

**Development Checklist**:
- [ ] `server/public/` contains ONLY: `receipts/` folder (and other non-build static assets)
- [ ] Browser DevTools shows: `<script type="module" src="/src/main.tsx?v=...">` (with version hash)
- [ ] No `index-*.js` or pre-built bundles in HTML source
- [ ] Service Workers unregistered during active development