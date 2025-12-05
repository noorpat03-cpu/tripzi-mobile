# Tripzi - AI Travel Platform

## Overview

Tripzi is an AI-powered, cross-platform travel companion designed for comprehensive trip planning, real-time assistance, and booking across web, iOS, and Android. It operates on a freemium model with premium subscriptions and affiliate partnerships, aiming to enhance the entire travel experience. Key capabilities include AI-powered trip planning, real-time flight lookups, personalized pre-flight briefings, robust booking management, and real-time location sharing. The project's ambition is to become a leading AI travel platform.

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream
- Mobile-first UX: All pages optimized for touch interaction and mobile viewports (44px minimum touch targets, responsive spacing, smooth animations)

**CRITICAL TIMEZONE RULE - NEVER FORGET:**
- **Departure times** = ALWAYS display in **departure city's local timezone**
- **Arrival times** = ALWAYS display in **arrival city's local timezone**
- **Landing times** = ALWAYS display in **arrival city's local timezone**
- **Check-in times** = Display in **departure city's local timezone**
- NEVER use user's browser local time for flight-related times
- Use `formatUtcToLocal(utcTime, booking.departureTimezone)` for departure events
- Use `formatUtcToLocal(utcTime, booking.arrivalTimezone)` for arrival events
- Always include timezone abbreviation in display: e.g., "3:51 PM (EST)"

Testing Notes:
- **Stripe Testing**: COMPLETELY DEFERRED until Phase 4 (App Store launch). DO NOT request Stripe testing secrets or attempt Stripe testing. DO NOT show Stripe testing messages.
- **E2E Testing (run_test)**: COMPLETELY DEFERRED until Phase 4. The run_test tool requires Stripe testing secrets, so skip all playwright-based testing until app store submission.
- **Manual Testing**: Verify features manually through browser interaction and log inspection until Phase 4.

## System Architecture

### UI/UX Decisions
- **Mobile-first & Responsive**: Optimized for touch interaction across all devices, ensuring iOS safe area support and consistent navigation.
- **Modern Design**: Utilizes a blue/cyan gradient theme with Radix UI and shadcn/ui for dynamic components and SVG illustrations.
- **User Experience**: Streamlined authentication, flexible guest permissions, optimized image integration, and intelligent duplicate detection.

### Technical Implementations
- **Frontend**: React 18 (TypeScript, Vite) with PWA support, Tailwind CSS, TanStack React Query, and Wouter.
- **Backend**: Node.js 20 (TypeScript, Express.js RESTful API).
- **Database**: PostgreSQL with Drizzle ORM on Neon serverless.
- **AI Integration**: Leverages Anthropic Claude API and DeepSeek AI via OpenRouter API for an intelligent travel agent ("Rachel") with natural voice, proactive assistance, real-time search, and multilingual support.
- **Monetization**: Incorporates affiliate programs, dynamic deals, and contextual advertising.
- **Booking & Flight Data**: AI-powered email parsing for booking extraction, a Unified Flight Search System with multi-source aggregation and caching, and deep-linking to affiliates. Implemented a five-layer architecture for critical flight data validation to prevent data corruption, including smart monitoring windows, backend and frontend data validation, React Query cache management, and precise notification timing.
- **Mapping & Location**: Utilizes an Airport Database, OSM Nominatim for city autocomplete, Universal Airport Timezone System, and Zero-Cost Global Geo-Context Resolution. Real-Time Location Sharing uses Browser Geolocation API, WebSockets, and Mapbox APIs. Distance calculations use Mapbox Directions API and Haversine formula. Nearby POI discovery uses Mapbox Search Box API and OSM Nominatim.
- **Location Sharing Architecture** (Like Find My Friends):
  - **Foreground Tracking**: LocationUpdateManager continuously captures GPS via `watchPosition()` and sends to `/api/location/update` endpoint which persists to `location_fixes` table
  - **Database Persistence**: All location updates saved with timestamp, accuracy, battery, source. Frontend polls `/api/location/sessions/:id/members` every 5 seconds
  - **WebSocket Real-Time**: Connected clients receive instant broadcasts when any participant updates location
  - **Push Notification Wake-Up**: When user location becomes stale, system sends push notification with deep link (`?session=X&autoShare=true`) that auto-starts sharing when clicked
  - **Email Fallback**: For users without push permission, email contains "Update Location" link that works identically
  - **Staleness Detection**: Backend cron checks for stale locations (>10min) and sends wake-up notifications. UI shows yellow/orange borders and badges for stale markers
  - **IMPORTANT LIMITATION**: True background location tracking (when app is closed) is NOT possible in PWAs - Geolocation API not available in Service Workers. This is a fundamental web platform limitation. For true 24h tracking like Find My Friends, native iOS/Android apps are required.
- **Trip Management**: Features auto-detection of flights, trip merging, booking decoupling, smart journey assignment, and intelligent travel flow sorting.
- **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
- **Subscription System**: Tiered plans with feature gating.
- **Monitoring**: Health check endpoints, internal/external monitoring, and self-healing systems.
- **Journey Sharing System**: Supports Collaborative Edit, Fork Copy, and View Only modes with granular permissions.
- **Multi-Channel Notifications**: Rachel AI-powered pre-travel briefings (48hr/24hr) via email and web push, with a comprehensive journey monitoring and timezone-aware scheduling system.
- **Smart Features Panel**: Includes meeting point finder, ETA sharing, "I'm Here" alerts, Location History, and Emergency SOS.
- **Trusted Contacts System**: For managing recurring location sharing.
- **Premium Location Sharing**: Features like Share ETA, "I'm Here" Alerts, Emergency SOS, Battery Alert System, Location History, and Geofencing.
- **Expense Tracking System**: Comprehensive management with auto-extraction from booking emails, manual entry, receipt uploads (PDF/images) with AI-powered parsing, and robust reporting. Supports multi-currency and payment methods.
- **Rachel Email Itinerary System**: Generates and sends trip summaries with professional templates, trip statistics, detailed booking cards, Rachel's tips, PDF attachments, and RFC 5545-compliant .ics calendar files. Includes trip fallback logic for standalone trips not part of journeys.
- **Google Drive Itinerary Sharing**: Alternative to email - Rachel can upload trip itineraries to Google Drive and provide shareable links. Uses existing Google OAuth with added Drive scope. Requires user to reconnect Google account to grant Drive permissions if only Gmail was previously authorized.
- **Google TTS Voice Caching**: In-memory LRU cache for sub-second response times, voice profile versioning, and text chunking.
- **Enhanced Journey Awareness**: Rachel receives leg-by-leg breakdown for multi-city trips to provide detailed context.
- **Email Intent Detection**: Refined patterns requiring explicit trip keywords and negative exclusions.
- **Booking Detection**: Intelligent detection of booking-related requests, stripping internal system prompts before keyword analysis.
- **Flight Tracking Reconciliation**: Automated cron job to find and initialize orphaned flights.
- **Multi-Recipient Notification Fan-Out**: Centralized service for sending push and email notifications to all trip recipients for flight updates.
- **Itinerary-Driven Timezone System**: Revolutionary location-aware timezone tracking that follows users chronologically through their physical journey.
- **Bulletproof UTC Conversion**: All flight time conversions use proper IANA timezone conversion (date-fns-tz), specifically handling Aviationstack API's local time formatting.
- **Intelligent Pre-Flight Notifications**: 24-hour check-in reminders with airline-specific check-in links or Google search fallback.
- **TripIt-Style Check-In Status Tracking**: Persistent indicator on flight cards with automatic 'available' status and manual toggle to 'Checked In'.
- **Real-Time Flight Delay Monitoring**: TripIt Pro-level live status tracking using dual-source API validation (AeroDataBox + Aviationstack), AeroDataBox, and OpenSky Network. Features automatic delay detection, multi-recipient notifications, rich flight card UI, delay badges, gate/terminal updates, and in-flight duration tracker.
- **Dual-Source Flight API Validation**: Intelligent dual-API tracking system that queries both AeroDataBox and Aviationstack, preferring AeroDataBox for accuracy. System logs comparisons for analysis.
- **Flight Monitoring & Alerts Modal**: Professional interface displaying notification timeline and alert feed.

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: Resend
- **Push Notifications**: Web Push API
- **Authentication**: Firebase Auth, Google Cloud Console
- **Maps/Places**: OpenStreetMap Nominatim, Mapbox Search Box API, Mapbox Directions API
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor, Kiwi.com, Partnerize
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF
- **Flight Data**: Aviationstack, AeroDataBox, OpenSky Network
- **Event Data**: Ticketmaster Discovery API
- **Web Search**: Brave Search API
- **Text-to-Speech**: Google Cloud TTS, ElevenLabs
- **Language Detection**: franc-min library
- **Airport Database**: mwgg/Airports (GitHub)

## iOS Mobile App (Native)

### Overview
The Tripzi iOS mobile app is built with React Native + Expo for native iOS capabilities that the PWA cannot provide, particularly true background location tracking, Live Activities, widgets, and Siri integration.

### Tech Stack
- **Framework**: React Native + Expo SDK 50
- **Navigation**: React Navigation 6 (bottom tabs + stack)
- **State Management**: React Query + Context
- **Styling**: StyleSheet with X-Ray design system tokens
- **Build/Deploy**: EAS Build for cloud iOS compilation

### Key Files
- `mobile/app.json` - Expo configuration, bundle ID, permissions
- `mobile/eas.json` - EAS Build profiles (development, preview, production)
- `mobile/App.tsx` - Main entry point with navigation structure
- `mobile/theme/design-tokens.ts` - X-Ray design system (colors, typography, spacing, shadows, motion)
- `mobile/theme/useTheme.ts` - Theme hook with haptic feedback
- `mobile/hooks/useAuth.tsx` - Firebase authentication integration
- `mobile/hooks/useLocation.tsx` - Location tracking hook
- `mobile/services/api.ts` - API client pointing to tripzi.app
- `mobile/app/screens/` - All screen components

### Screens
1. **HomeScreen** - Dashboard with upcoming trips and quick actions
2. **TripsScreen** - Trip list with upcoming/past tabs
3. **TripDetailScreen** - Trip details with all booking types (flights, hotels, trains, cars, activities)
4. **AIAssistantScreen** - Rachel AI chat with voice support
5. **ProfileScreen** - User profile and settings
6. **AuthScreen** - Google Sign-In authentication
7. **DestinationsScreen** - City exploration
8. **CityDetailScreen** - City details with attractions

### X-Ray Design System
Premium iOS-native design language with:
- Glass morphism and translucency
- Subtle gradients and colored shadows
- Fluid spring animations
- Haptic feedback (selection, success, warning)
- iOS Human Interface Guidelines compliance

### Build Commands
```bash
cd mobile
npm run build:development  # Development build with dev client
npm run build:preview      # Preview build for internal testing
npm run build:production   # Production build for App Store
npm run submit:ios         # Submit to App Store Connect
```

### Bundle ID
- **iOS**: `app.tripzi.mobile`
- **Android**: `app.tripzi.mobile`

### Native Capabilities (vs PWA)
1. **Background Location**: CoreLocation significant-change monitoring
2. **Push Notifications**: APNs for reliable delivery
3. **Live Activities**: Dynamic Island flight tracking
4. **Widgets**: Home screen trip countdown
5. **Siri Integration**: Voice shortcuts for trip info
6. **Offline Support**: Full SQLite offline database