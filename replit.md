# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. Operating on a freemium model with premium subscriptions and affiliate partnerships, it aims to enhance the entire travel experience. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, robust booking management, and real-time location sharing. The project's ambition is to become a leading AI travel platform.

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
    - **Real-Time Location Sharing System**: Zero-cost solution using Browser Geolocation API, WebSockets, and Mapbox APIs. Features multi-context support, granular permissions, real-time participant tracking, interactive maps, intelligent GPS-based travel mode detection, manual map focus, and "Fit All Participants" control. Includes standalone feature with email invitations, session management, and auto-acceptance. Automated location staleness monitoring (24-hour session filter to prevent spam from old sessions) with push notification priority and email fallback.
    - **Distance Calculations & Navigation**: Integrated Mapbox Directions API for routes (walk/bike/drive) with caching; Haversine formula fallback for straight-line distances. Enhanced participant markers with rich popups.
    - **Participants Panel**: Dedicated UI panel showing all active session members with detailed info.
    - **Nearby Places (POI) Discovery**: Cost-optimized cascading POI search system (Mapbox Places API primary, OpenStreetMap Nominatim fallback) with category filters, custom search, adjustable radius, route distance calculation, multimodal navigation, and performance optimizations (debounced search, in-memory caching with LRU cleanup).
    - **Smart Features Panel**: Meeting point finder, Share ETA, "I'm Here" alerts, Location History toggle, and Emergency SOS.
    - **Trusted Contacts System**: Dedicated database table and management UI for recurring location sharing.
    - **Premium Location Sharing Features**: Share ETA, "I'm Here" Alerts, Emergency SOS, Battery Alert System, Location History, Geofencing.
    - **Expense Tracking System**: Comprehensive expense management with automatic extraction from booking emails, manual entry, receipt uploads (PDF/images) with deletion, and robust reporting by trip, journey, year, and category. Supports multi-currency, payment methods, and both booking-linked and standalone expenses. Features one-click import from bookings, full receipt lifecycle management including physical file cleanup, and smart AI-powered PDF receipt parsing to extract and create trips, journeys, and bookings.
    - **Rachel Email Itinerary System**: Integrated "Email my plan" feature in Rachel chat for sending trip summaries. Uses professional Resend templates with inline SVG graphics, trip statistics, detailed booking cards, personalized Rachel's tips, PDF attachments (jsPDF), and RFC 5545-compliant .ics calendar file generation with proper timezone handling. Includes robust access control.
    - **Google TTS Voice Caching System**: In-memory LRU cache for TTS responses for sub-second response times, featuring voice profile versioning for cache invalidation, and text chunking for cache optimization. Chirp 3 HD voices use correct Google Cloud TTS API names (Kore, Zephyr, Leda, Aoede for female; Charon, Fenrir, Puck, Orus for male) for premium quality voice synthesis.
    - **Enhanced Journey Awareness**: Leg-by-leg breakdown in system prompt for multi-city trips, providing Rachel with detailed flights/hotels for each segment.
    - **Email Intent Detection Refinement**: Fixed overly broad patterns by requiring explicit trip keywords and adding negative exclusions to prevent false positives.
    - **Booking Detection System**: Intelligent detection of booking-related requests with SYSTEM message filtering to prevent false triggers from error messages. Strips internal system prompts before keyword analysis to avoid unintended booking searches.
    - **Flight Tracking Reconciliation System**: Automatic background cron (every 5 minutes) that finds and initializes orphaned flights using SQL LEFT JOIN queries for scalability. Processes flights in batches (100 per run) within 60-day lookback window. Scales from 1 to 1M users without manual intervention. Prevents flights from being missed regardless of creation method (email import, manual entry, journey sharing, etc.).
    - **Multi-Recipient Notification Fan-Out System**: Centralized notification service that sends push (primary) and email (secondary) to ALL trip recipients (owner + accepted guests with admin/can_edit/can_view permissions). Respects individual notification preferences and handles unregistered guests. Fully integrated into ALL flight notifications: 48-hour executive summary, 24-hour check-in reminder, and 90-minute departure reminders. Robust alertsSent tracking prevents duplicate notifications regardless of trip assignment.
    - **Itinerary-Driven Timezone System**: Revolutionary location-aware timezone tracking that follows users through their physical journey. Builds chronological timeline from flights/hotels/activities, creates location spans showing where user is at any time, and determines timezone from current location—not trip dates. Core logic: before departure uses origin timezone, in-flight maintains departure timezone, switches to destination timezone 5 minutes before landing, tracks through layovers and multi-city trips. Automatically handles complex scenarios like BOS→Paris→Tokyo→BOS with correct timezone at each location. Replaces broken destination-only logic with itinerary progression tracking.
    - **Bulletproof UTC Conversion System**: All flight time conversions use proper IANA timezone conversion (date-fns-tz fromZonedTime/toZonedTime) instead of manual offset math. Flight tracking initialization uses airport timezone database for accurate local-to-UTC conversion, eliminating timezone bugs that caused premature notifications. Migration script fixed all historical flight records. Comprehensive validation prevents Invalid Date persistence. All code paths verified (email import, manual entry, journey sharing).
    - **Intelligent Pre-Flight Notifications**: 24-hour check-in reminders sent 24-26 hours before departure (1-2 hours earlier for check-in window). All notifications include airline-specific check-in links with smart matching for 17+ major airlines (Alaska, United, Delta, Turkish Airlines, etc.) and Google search fallback for unknown carriers. Notifications sent to all trip recipients (owner + accepted guests) at same absolute moment based on trip's effective timezone.
    - **TripIt-Style Check-In Status Tracking**: Persistent check-in status indicator on flight cards with automatic 'available' status when 24-hour notification sent. Features manual toggle between 'Check-in Available' → 'Checked In' states. Smart status preservation: automated cron updates preserve early check-ins (only sets 'available' when status is null). Includes visual alerts (blue for available, green for checked in) and celebratory toast messages.
    - **Real-Time Flight Delay Monitoring System**: TripIt Pro-level live flight status tracking using Aviationstack API (30-60 second updates). Features cascading data source strategy: Aviationstack (primary) → AeroDataBox (15-min fallback) → OpenSky Network (position only). Automatic delay detection with ≥15-minute threshold triggering multi-recipient push/email notifications. Rich flight card UI displays scheduled vs actual/estimated times with TripIt-style strikethrough formatting, delay badges, gate/terminal updates, arrival information (gate, terminal, baggage claim) when flight lands. In-flight duration tracker with real-time progress bar showing elapsed time, remaining flight time (updates every second using UTC-normalized timestamps), and visual progress percentage with defensive states for missing data ("Awaiting arrival update") and imminent landing ("Landing now" when <0 remaining, "Landing soon" when <5 min). Intelligent estimated time calculation: when Aviationstack returns estimated = scheduled despite delay field, system computes estimated time from delay minutes to ensure UI shows accurate delayed times. Bulletproof timezone conversion: CRITICAL FIX - Aviationstack returns times in local timezone formatted as UTC (e.g., "2025-11-23T19:33:00Z" means 7:33 PM local time, NOT UTC). Custom parser treats Aviationstack's "UTC" timestamps as local airport times and converts to actual UTC using date-fns-tz fromZonedTime (7:33 PM EST → 00:33 UTC), eliminating timezone bugs that caused incorrect display and broken monitoring/notification system. Automated cron job checks flights hourly in 24-hour departure window, every 15 minutes within 6 hours, every 5 minutes within 90 minutes. Cost: $49.99/month (10K monthly requests, sufficient for passenger-scale notifications).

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
- **Flight Data**: Aviationstack (Basic plan, $49.99/month, 10K requests, 30-60s updates - PRIMARY), AeroDataBox (via RapidAPI - FALLBACK), OpenSky Network (position tracking), FlightAware AeroAPI, Custom Puppeteer Scraper (deprecated), Oxylabs Web Scraper API
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)