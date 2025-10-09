# Tripzi - AI Travel Platform

## 🎯 Brand Evolution (October 2025)

**IMPORTANT: Purvice → Tripzi Transformation COMPLETE ✅**
- **Purvice** preserved at `/purvice` route as development/testing environment
- **Tripzi.app** launched at `/` as production platform with world-class UI/UX
- Domain acquired: tripzi.app ($6.98/year)

**Branding Transformation (October 8, 2025):**
- ✅ Visual identity updated: Sky Blue (#0EA5E9), Tropical Green (#22C55E), Sunset Orange (#F97316)
- ✅ SEO-optimized landing page with JSON-LD structured data (SoftwareApplication schema)
- ✅ All meta tags updated: titles, descriptions, Open Graph, Twitter cards
- ✅ PWA manifest rebranded to Tripzi
- ✅ All interactive elements have data-testid attributes for testing
- ✅ Mobile-first responsive design matching Tripsy's visual quality
- ✅ Zero competitor mentions - landing page focuses purely on Tripzi benefits
- ✅ Routing: "/" = Tripzi homepage, "/purvice" = legacy Purvice (preserved)
- ✅ AI Planner vibrant redesign: Bold blue-cyan gradient hero, white text, saturated feature icons

**Trip Detail View (October 8, 2025) - Tripsy-Quality Experience:**
- ✅ **Add Trip Flow**: City selection → Date picker → Unsplash image selection → AI/Manual choice → Trip detail view
- ✅ **Trip Header**: Beautiful background images from Unsplash with trip name, dates, countdown timer
- ✅ **Itinerary Section**: Add activities with 5 types (Flight, Hotel, Restaurant, Activity, Transport)
- ✅ **Documents Section**: Upload photos, emails, PDFs, links, notes (UI complete)
- ✅ **Automation**: Email forwarding to trip@tripzi.app for automatic booking imports
- ✅ **Collaboration**: Invite guests to trips with shared access
- ✅ **Pro Features**: Trip expenses (locked for premium users)
- ✅ **Database Updates**: Added cityId, cityName, imageUrl, imageAuthor, aiGenerated fields to trips table
- ✅ **Activity Management**: Activities stored as travel bookings linked to trips
- ✅ **Routing**: /trips/:id displays trip detail view with all features

**Unsplash Image Optimization (October 9, 2025) - Tripsy-Speed Loading:**
- ✅ **Optimized URLs**: Changed from 600px to 400px width with `auto=format&q=85`
- ✅ **WebP Support**: `auto=format` serves WebP to modern browsers (50% file size reduction)
- ✅ **Quality Control**: `q=85` for optimal quality/size balance
- ✅ **Pre-cached URLs**: Using `urls.small` for instant CDN cache hits
- ✅ **Hardcoded Landmarks**: Popular destinations (Paris, Tokyo, etc.) use hardcoded Unsplash URLs to avoid rate limits
- ✅ **Loading Animation**: Spinner + 6 skeleton cards with pulse animation during image fetch
- ✅ **Rate Limit Protection**: Free tier has 50 requests/hour, hardcoded images prevent API exhaustion
- ✅ **Result**: Images load 2-3x faster with same visual quality, matching Tripsy's speed

**Guest Permissions & Sharing (October 9, 2025) - Complete Collaboration:**
- ✅ **Guest Management**: Three-tier permission system (view_only, can_edit, admin)
- ✅ **API Validation**: Zod schema validation on all guest endpoints (POST/PATCH/DELETE)
- ✅ **UI Components**: Shadcn Avatar with email initials, permission dropdowns, toast notifications
- ✅ **Share Cards**: Three styles (Cover, Magazine, Countdown) with photographer credits
- ✅ **Public Sharing**: Clean URLs (tripzi.app/share/[id]) with JSON-LD structured data
- ✅ **Social Media**: Downloadable PNG share cards using html2canvas
- ✅ **Travel Stats**: Fixed SQL queries with countDistinct for accurate metrics
- ✅ **Navigation Update**: "Explore" renamed to "Add Trip" across all menus and documentation

**Zero-Cost City Search (October 9, 2025) - FREE Worldwide Coverage:**
- ✅ **Nominatim Primary**: OpenStreetMap Nominatim as primary city search (completely FREE, no API key, unlimited use)
- ✅ **Database First**: Check existing cities in database before external API calls
- ✅ **Global Coverage**: Add ANY city in the world - Austin, Tokyo, small towns, villages
- ✅ **Auto-Create Cities**: System automatically creates and saves new cities with Unsplash images
- ✅ **Cost Optimization**: Removed Google Places dependency to eliminate API billing requirements
- ✅ **Provider Chain**: Database → Nominatim (FREE) → Fallback to DB-only if needed

**Landing Page Visual Design (October 8, 2025) - Professional AI-First:**
- ✅ **AI-First Positioning**: "AI-Powered Travel App" badge, "Travel Planning Powered by AI" headline
- ✅ **Professional Design**: Clean white backgrounds, consistent gradients, proper spacing/typography
- ✅ **Rotating City Backgrounds**: 6 iconic destinations (Tokyo, London, Barcelona, Lisbon, Egypt, Paris) rotate every 60 seconds as subtle transparent backdrops
- ✅ **AI Chat Mockup**: Interactive-looking AI assistant conversation showing Tokyo trip generation
- ✅ **Three AI Features Highlighted**:
  - AI Trip Generator (instant complete itineraries)
  - Real-Time AI Assistant (on-trip recommendations)
  - Forward Emails (auto-organize bookings)
- ✅ **Header Navigation**: Logo (left), "Ask Me?" button in blue (center), Menu icon (right)
- ✅ **AI Assistant Access**: "Ask Me?" button in header opens Tripzi Assistant (rebranded from Purvice)
- ✅ **Tripzi Assistant**: Context-aware help widget with quick actions for each page
- ✅ **Accordion Menu**: Menu icon reveals dropdown navigation (Home, AI Planner, Add Trip, My Trips, Pricing)
- ✅ **Visual Hierarchy**: Proper section breaks, gradient accents, shadow depths
- ✅ **Glassmorphism Effects**: Backdrop-blur on sticky header
- ✅ **Conversion-Focused CTAs**: "Try Free" button positioned next to badge, clear value props
- ✅ **Minimal Footer**: Single-line navigation with essential links (Home, AI Planner, Add Trip, My Trips, Pricing)
- ✅ **Hover Animations**: Cards scale/lift on hover, smooth transitions throughout
- ✅ **Authentic Content**: No fake stats, focuses on real AI capabilities and cross-platform value

**Navigation Consistency Fix (October 9, 2025) - Unified UX Across All Pages:**
- ✅ **Problem Identified**: Auth and Trips pages had inconsistent navigation vs other Tripzi pages
- ✅ **Issue Details**: Auth, itinerary, and trips pages needed TripziHeader (circular plane logo + emoji menu) instead of MobileNavigation
- ✅ **Root Cause**: Pages were using MobileNavigation instead of TripziHeader, causing brand inconsistency
- ✅ **Solution Applied**: 
  - Added TripziHeader to auth, itinerary, and trips pages for consistent branding
  - Replaced "T" text logo with TripziLogo component (circular plane icon) in login form
  - Updated App.tsx tripziHeaderPages array to include "/auth", "/itinerary", "/trips"
  - Wrapped page content in fragments (<></>) to accommodate TripziHeader
- ✅ **TripziHeader Navigation** (Tripzi Brand Pages):
  - Circular plane logo with gradient (sky-500 to blue-600)
  - White sticky header with emoji-based menu dropdown:
    - 🏠 Home, ✨ AI Planner, ➕ Add Trip, ✈️ My Trips, 💎 Pricing
  - Used on: /, /ai-travel-agent, /add-trip, /pricing, /auth, /itinerary, /trips
- ✅ **MobileNavigation** (Legacy/Booking Page Only):
  - Rounded-square sky-blue gradient "T" logo
  - Dark gradient header (from-slate-900 to-slate-800)
  - Bottom tab bar on mobile (Home, Add Trip, Book, AI Guide, Trips)
  - Used on: /book, /trips/:id (trip detail pages)
- ✅ **Result**: ALL pages now use consistent TripziHeader navigation except legacy booking flows

## Overview

Tripzi is a best-in-class AI-powered travel companion that rivals Tripsy.app while being fully cross-platform. The platform combines AI-driven trip planning, real-time assistance, and comprehensive booking capabilities. Built for web, iOS, and Android with world-class design and advanced AI features competitors can't match.

## Strategic Direction (October 2025)

**Competitive Analysis Completed Against:**
- **Tripsy.app** ($40-60/year, iOS-only, beautiful UI, email parsing, 2024 App Store Awards finalist)
- **TripIt Pro** ($49/year, real-time flight alerts, cross-platform)
- **AI Travel Apps** (Mindtrip: visual maps + booking, Layla: GPT-4 4.9★)

**Goal:** Build best-in-class AI travel platform that matches Tripsy's visual excellence while offering superior features and cross-platform accessibility.

**Key Competitive Advantages (vs Tripsy):**
- ✅ **Cross-platform**: Web (PWA) + iOS + Android (vs Tripsy iOS-only)
- ✅ **AI Voice Companion**: Push-to-talk travel assistant (unique feature)
- ✅ **AI Trip Generator**: Generate complete itineraries from prompts
- ✅ **Universal Email Parser**: Parse ANY email format (vs Tripsy's templates)
- ✅ **Real-Time AI Assistant**: Context-aware recommendations
- ✅ **Multilingual Voice**: Translation + local phrases
- ✅ **Revenue Integration**: Affiliate bookings + creator marketplace
- ✅ **Freemium Model**: Free tier with ads (vs Tripsy paid-only)
- ✅ **Web-First**: Fully functional without app download

**Revenue Model:** 
- Freemium with ads for free tier
- Premium subscriptions: Traveler ($12.99/mo), Pro Pilot ($24.99/mo)
- Affiliate partnerships (hotels, flights, activities)
- Creator marketplace (10% platform fee on user-generated itineraries)

## User Preferences

Preferred communication style: Simple, everyday language.

**Development Priorities:**
- **Phase 1**: Rebrand to Tripzi with world-class UI/UX matching Tripsy's visual quality ✅
- **Phase 2**: Core features (email parser, flight tracking, visual trip cards)
- **Phase 3**: SEO optimization and AI marketing infrastructure
- **Phase 4**: Mobile app store submission (iOS + Android) - **NOTE: Enable Stripe testing at this stage**
- **Phase 5**: Revenue features and scale
- **Cost optimization:** Minimize operational costs using free APIs until solid revenue stream

**Testing Notes:**
- ⚠️ **Stripe Testing**: Deferred until Phase 4 (App Store launch). Do not request Stripe testing secrets until ready for app store submission.

**Brand Identity:**
- **Name**: Tripzi (short, memorable, travel-focused)
- **Domain**: tripzi.app (modern, signals "this is an app")
- **Position**: "Your AI Travel Companion - Smarter Than Tripsy, Available Everywhere"
- **Design Philosophy**: Match Tripsy's beauty, exceed its functionality

## System Architecture

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS with a Netflix-inspired dark theme
- **UI Components**: Radix UI with shadcn/ui styling
- **State Management**: TanStack React Query for server state, React hooks for local state
- **Routing**: Wouter
- **PWA Support**: Progressive Web App capabilities

### Backend
- **Runtime**: Node.js 20 with TypeScript
- **Framework**: Express.js (RESTful API)
- **Database**: PostgreSQL with Drizzle ORM
- **AI Integration**: Anthropic Claude API for planning, DeepSeek AI via OpenRouter API for real-time assistance.
- **Email Service**: SendGrid
- **Technical Implementations**:
    - **AI Travel Agent**: Claude-powered, multilingual conversational planning with PDF export and email delivery.
    - **AI Travel Guru/Companion**: DeepSeek-powered, location-aware, provides restaurant recommendations, phrase translation, and personalized itinerary suggestions. Supports multilingual voice interactions.
    - **Monetization**: Integrates affiliate programs (Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor) with dynamic deals, click tracking, and AdSense. Features conditional AdSense display for premium users.
    - **Booking Import**: Intelligent parser for any email format (e.g., Delta, Hilton, Hertz, Expedia, TripIt) to extract flight, hotel, and car rental details.
    - **Authentication**: Firebase Auth (Google, Apple/iCloud, email) with custom domain configuration for security and professionalism.
    - **PWA**: Installable app experience, offline capability, push notifications, responsive design.
    - **Subscription System**: Tiered plans (Explorer, Traveler, Pro) with feature gating and daily usage tracking.

### Database Schema
- **Core Data**: Cities, Destinations, Restaurants.
- **User Data**: User Preferences, Itineraries, Travel Memories (with comments/likes).

### UI/UX Decisions
- **Tripzi Travel Theme**: Sky Blue (#0EA5E9), Tropical Green (#22C55E), Sunset Orange (#F97316)
- Responsive design optimized for mobile and desktop
- Clean, user-focused interface for booking and planning
- SEO-optimized with JSON-LD structured data for search engines
- All interactive elements have data-testid attributes for testing
- **Routing Strategy**: 
  - `/` = Tripzi landing page (production)
  - `/purvice` = Legacy Purvice home (development/testing preserved)

## External Dependencies

- **Database**: PostgreSQL (Neon serverless)
- **AI Providers**: Anthropic Claude API, DeepSeek AI (via OpenRouter API)
- **Email Service**: SendGrid
- **Authentication**: Firebase Auth, Google Cloud Console (for OAuth)
- **Maps/Places**: Google Places API
- **Weather**: OpenMeteo API
- **Currency**: Exchange rate APIs
- **Booking Partners**: Booking.com, Expedia, Skyscanner, Viator, GetYourGuide, Klook, TripAdvisor
- **Analytics**: Google Analytics
- **Client-side PDF Generation**: jsPDF