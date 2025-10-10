# Tripzi - AI Travel Platform

## Overview

Tripzi is a best-in-class AI-powered travel companion that rivals Tripsy.app, offering a fully cross-platform solution for AI-driven trip planning, real-time assistance, and comprehensive booking capabilities. The platform aims to provide a superior user experience compared to competitors like Tripsy.app and TripIt Pro, with a focus on advanced AI features and accessibility across web, iOS, and Android. The business vision is to become the leading AI travel platform, offering a freemium model with premium subscriptions and leveraging affiliate partnerships for revenue.

## User Preferences

Preferred communication style: Simple, everyday language.

Development Priorities:
- Cost optimization: Minimize operational costs using free APIs until solid revenue stream

Testing Notes:
- Stripe Testing: Deferred until Phase 4 (App Store launch). Do not request Stripe testing secrets until ready for app store submission.

Brand Identity:
- Name: Tripzi (short, memorable, travel-focused)
- Domain: tripzi.app (modern, signals "this is an app")
- Position: "Your AI Travel Companion - Smarter Than Tripsy, Available Everywhere"
- Design Philosophy: Match Tripsy's beauty, exceed its functionality

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript, Vite
- **Styling**: Tailwind CSS with a Netflix-inspired dark theme
- **UI Components**: Radix UI with shadcn/ui styling
- **State Management**: TanStack React Query for server state, React hooks for local state
- **Routing**: Wouter
- **PWA Support**: Progressive Web App capabilities
- **UI/UX Decisions**:
    - **Color Scheme**: Sky Blue (#0EA5E9), Tropical Green (#22C55E), Sunset Orange (#F97316)
    - Responsive design optimized for mobile and desktop
    - Clean, user-focused interface
    - SEO-optimized with JSON-LD structured data
    - All interactive elements have `data-testid` attributes for testing
    - **Routing**: `/` for production, `/purvice` for legacy development environment.
    - **Navigation**: Consistent `TripziHeader` across most pages (circular plane logo, emoji menu), with `MobileNavigation` for legacy/booking pages.
    - **Trip Detail View**: City selection, date picker, Unsplash image selection, AI/Manual choice, activity management (Flight, Hotel, Restaurant, Activity, Transport), document uploads, email forwarding for booking imports, collaboration features.
    - **Unsplash Image Optimization**: Uses 400px width, WebP support, `q=85`, pre-cached `urls.small`, hardcoded landmark images, loading animations, and rate limit protection.
    - **Guest Permissions**: Three-tier system (view_only, can_edit, admin) with Zod validation.
    - **Zero-Cost City Search**: Uses OpenStreetMap Nominatim as primary, database-first approach, auto-creates and saves new cities with Unsplash images.
    - **Authentication UX**: User avatar and name displayed in header, clear sign-out/sign-in options, trip deletion with confirmation.

### Backend
- **Runtime**: Node.js 20 with TypeScript
- **Framework**: Express.js (RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API for planning, DeepSeek AI via OpenRouter API for real-time assistance.
- **Email Service**: SendGrid
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning.
    - **AI Travel Guru/Companion (Rachel)**: DeepSeek-powered, deeply personalized AI with:
      - Full trip awareness (flights, hotels, restaurants, transport, activities)
      - Trip completeness analysis (knows what's booked vs. missing)
      - Learned preferences from conversation patterns
      - Onboarding-based preference system (travel style, budget, interests, pace)
      - Proactive assistance based on trip status and user preferences
      - **Voice System**: Three-tier voice options:
        - Rachel (Puter.js): Free TTS with AWS Polly Generative engine (User-Pays Model)
        - Rachel Premium (ElevenLabs): Premium quality voice (quota-based, nearly exhausted)
        - System Voice: Browser speech synthesis (always available fallback)
      - **Puter User-Pays Model**: Revolutionary cost model where:
        - Each user pays for their own AI/cloud usage (not the developer)
        - Developer pays $0 for infrastructure, regardless of user count
        - Users get temporary Puter accounts created automatically (silent, seamless)
        - No rate limiting, API keys, or anti-abuse logic needed
        - Scales infinitely at zero cost to developer
        - Authentication happens in background when using Rachel voice (first time only)
        - Each user brings fresh quota (unlimited scalability)
        - Users never see or know about Puter infrastructure (secret strategy)
    - **Onboarding System**: Privacy-first personalization via questionnaire collecting:
      - Travel style (adventurer, luxury, budget, cultural, foodie, planner)
      - Budget preference and accommodation style
      - Dining preferences and activity interests
      - Travel pace and planning style
    - **Monetization**: Integrates affiliate programs, dynamic deals, click tracking, and conditional AdSense.
    - **Booking Import**: Intelligent parser for various email formats.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email).
    - **Subscription System**: Tiered plans with feature gating and usage tracking.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories.

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: SendGrid
- **Authentication**: Firebase Auth, Google Cloud Console (for OAuth)
- **Maps/Places**: Google Places API (for now, eventually replaced by Nominatim)
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF