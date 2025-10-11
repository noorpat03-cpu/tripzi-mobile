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
      - **Natural Voice Personality**: Sounds like a real person speaking (not reading a script), uses Google Neural TTS for sophisticated human-like speech, shows genuine emotions and reactions, uses natural speech patterns ("Oh!", "Hmm...", "You know what..."), NO numbered lists when speaking (conversational, not formal), asks for location instead of assuming, keeps responses short (1-2 sentences) for natural conversation flow
      - **Dual-Mode Conversation**: Writes detailed search results in text (displayed on screen), but speaks conversationally with natural pauses and asks if user wants to hear more (easy to interrupt mid-conversation)
      - **Auto-stop audio**: New messages automatically stop Rachel's speech
      - **Smart Text Cleaning**: Automatically removes stage directions (*smiles*, *laughs*), markdown formatting, and brackets before TTS - only clean speech is spoken
      - **Timezone & Location Awareness**:
        - Frontend captures user's actual timezone using `Intl.DateTimeFormat()`
        - Sends formatted local time (e.g., "Friday, October 11, 2025, 12:10 AM") with each message
        - Rachel receives user's timezone and local time in system prompt
        - Accurate interpretation of "tonight", "today", "this weekend" based on user's location
        - No more UTC confusion - Rachel knows it's 8 PM in SF when user says "tonight"
      - **Dual Real-Time Search System**:
        - Ticketmaster Discovery API (5,000 free requests/day) for official concert/event data
        - Brave Search API (2,000 free requests/month) for broader context and articles
        - Intelligent query optimization: extracts artist names, adds date/location context
        - Graceful fallback: If one API fails, the other provides results
        - 6-hour result caching to optimize API usage
        - Auto-stop audio: New messages automatically stop Rachel's speech
        - Artist name correction: Fixes speech recognition errors ("Ali city" → "Ali Sethi")
      - **Intelligent Language Detection System**:
        - Uses franc-min library for accurate language detection
        - Detects language user is WRITING in (not destinations mentioned)
        - Filters out place names to avoid false positives (e.g., "Colombia" doesn't trigger Spanish)
        - Conservative approach: requires 30+ chars and high confidence before switching
        - Supports explicit requests: "speak in Spanish", "habla en español", etc.
        - Supports 13+ languages: English, Spanish, French, German, Italian, Portuguese, Russian, Japanese, Korean, Chinese, Arabic, Hindi, Urdu
        - Defaults to English unless user explicitly switches or writes in another language
        - Auto-returns to English when user switches back
      - **Voice System**: Three-tier voice options:
        - Rachel (Google Cloud TTS): High-quality Neural2 voices with 4M free characters/month (WaveNet)
        - Rachel Premium (ElevenLabs): Premium quality voice (quota-based, nearly exhausted)
        - System Voice: Browser speech synthesis (always available fallback)
      - **Google Cloud TTS Integration**: 
        - ✅ Free tier: 4 million WaveNet characters per month (FOREVER)
        - ✅ Neural2 voices: High-quality, natural-sounding AI voices
        - ✅ Multi-language support: 40+ languages with native voices
        - ✅ Cost after free tier: Only $4 per 1M characters (vs $10+ for alternatives)
        - ✅ Seamless fallback: Falls back to system voice if API fails
        - 📊 Capacity: ~26,666 Rachel responses/month free (~888/day)
        - ✅ Voice matches detected language: Automatically uses appropriate voice for each language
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
- **Flight Tracking**: OpenSky Network (free), AviationStack (free/paid tiers)

## Flight Tracking & Alerts - Multi-Phase Scaling Strategy

### Phase 1: Launch (0-1,000 users) - $0/month
**Objective:** Validate product-market fit with zero operational costs

**Implementation:**
- **Primary API**: OpenSky Network (4,000 credits/day, free forever for non-commercial)
  - Real-time ADS-B flight position tracking
  - Emergency alerts (squawk 7700, anomalies)
  - 5-second update interval
- **Secondary API**: AviationStack Free Tier (100 calls/month)
  - Commercial flight status, delays, cancellations
  - Strategic use: only check 24h before departure
- **AI Layer**: DeepSeek Travel Guru (already integrated)
  - Natural language alert generation
  - Smart disruption summaries
  - Context-aware notifications

**Capacity:**
- ~130 active flights/day
- ~3,000 flights/month
- Sufficient for 1,000 users with average 3 flights/year

**Smart Optimization:**
- Only track flights within 48 hours of departure
- Cache status for 30 minutes
- Batch API calls per user
- Pause tracking for inactive users (>7 days)

**Cost:** $0/month

### Phase 2: Growth (1,000-10,000 users) - $50-500/month
**Trigger:** Free tier limits reached (~100 flights/day consistently)

**Implementation:**
- Upgrade to AviationStack Basic ($49.99/month, 10,000 calls)
- Keep OpenSky for real-time position (free)
- Optional: Add FlightAPI ($299/month) as backup/overflow

**Capacity:**
- 10,000+ API calls/month
- ~333 status checks/day
- Handles 10,000+ users

**Cost per user:** $0.005-0.05/month

**Revenue Strategy:**
- Introduce Premium tier at $4.99/month
- Free users: 24h advance notifications only
- Paid users: Full real-time tracking + live map
- Target: 10% conversion = 1,000 paid users = $5,000/month revenue
- API costs: $50-500/month (1-10% of revenue)

### Phase 3: Scale (10,000-100,000 users) - $500-5,000/month
**Trigger:** 10,000+ active users or 50,000+ calls/month

**Implementation:**
- AviationStack Professional ($149.99/month, 50,000 calls)
- FlightAPI Enterprise ($299+/month)
- Consider FlightAware AeroAPI ($1,000/month, 100K calls)

**Premium Tiering:**
```
FREE:    Email alerts 24h before departure (1-2 calls/flight)
BASIC:   Push notifications + status updates ($4.99/month)
PRO:     Real-time tracking + live map + AI summaries ($9.99/month)
```

**Revenue Model:**
- 10,000 paid users @ $7/month average = $70,000/month
- API costs: $500-5,000/month (0.7-7% of revenue)
- Highly profitable with 93%+ margins

### Phase 4: Enterprise (100,000+ users) - $5,000-20,000/month
**Trigger:** 100,000+ users or premium subscriber base >50,000

**Implementation:**
- FlightAware AeroAPI Enterprise (custom pricing)
- Cirium FlightStats API (airline-grade data)
- Direct airline data feed contracts
- Consider self-hosted ADS-B receiver network

**Cost Structure:**
- API costs: 2-5% of revenue
- Revenue: $500,000+/month (100K users @ $5 average)
- API budget: $10,000-25,000/month

**Enterprise Features:**
- API partnerships with airlines
- White-label solutions for travel agencies
- B2B flight tracking API offering
- Premium data feeds for business travelers

### Smart Usage Optimization (All Phases)

**Intelligent Polling Algorithm:**
```
if (departureTime - now < 24h):   Check every 30 min (48 calls/flight)
elif (departureTime - now < 48h):  Check every 2 hours (12 calls/flight)
elif (departureTime - now < 7d):   Check 1x/day (7 calls/flight)
else:                               Don't check (0 calls/flight)
```

**Caching Strategy:**
- Flight status: 30-minute cache
- Position data: 5-minute cache
- Historical data: 24-hour cache
- Reduces API calls by 80-90%

**User Engagement Gating:**
- Only track flights for users active within 7 days
- Automatic pause for inactive accounts
- Reactivate on user login
- Saves ~40% of API calls

**Batch Processing:**
- Group flights by airline/route
- Single API call for multiple flights
- Reduces calls by 50%

### Action Triggers

**When to Upgrade:**
1. **Free → Basic ($50/month):** >80 flights/day consistently for 3 days
2. **Basic → Professional ($150/month):** >300 flights/day for 3 days
3. **Professional → Enterprise ($1K/month):** >1,500 flights/day or >50K paid users

**Cost Monitoring:**
- Set up API usage alerts at 70%, 85%, 95% of limits
- Weekly cost analysis reports
- Automated scaling recommendations
- Revenue-to-cost ratio tracking (target: <5% API costs)

### Competitive Advantage

**vs. TripIt Pro ($49/year):**
- ✅ Same real-time flight tracking
- ✅ Better: AI-generated disruption summaries
- ✅ Better: Live flight map with position
- ✅ Better: Emergency alerts
- ✅ Better: Multi-language support

**vs. Tripsy ($49.99/year):**
- ✅ More detailed tracking data
- ✅ AI travel companion integration
- ✅ Proactive disruption management
- ✅ Lower price point for premium features

**Key Differentiator:** AI-powered disruption management with Rachel providing natural language explanations and alternative solutions in real-time.