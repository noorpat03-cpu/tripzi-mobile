# Purvice Travel Platform

## Overview

Purvice is an AI-powered travel companion platform designed to help users discover destinations, plan trips, and make bookings. It integrates AI-driven recommendations, affiliate marketing, and advertising for monetization. The platform aims to provide a comprehensive and personalized travel planning experience.

## Strategic Direction (October 2025)

**Competitive Analysis Completed Against:**
- **Tripsy** ($40-60/year, iOS-only, beautiful UI, email parsing)
- **TripIt Pro** ($49/year, real-time flight alerts, cross-platform)
- **AI Travel Apps** (Mindtrip: visual maps + booking, Layla: GPT-3 4.9★)

**Goal:** Transform Purvice into best-in-class AI travel platform with superior value proposition and cross-platform advantage.

**Key Differentiators:**
- Unified AI system (Claude strategic + DeepSeek tactical + voice) - competitors lack this
- Cross-platform PWA (vs Tripsy iOS-only limitation)
- Real-time flight intelligence + AI disruption management (vs TripIt)
- Visual map-first explorer + creator marketplace (vs Mindtrip)

**Revenue Model:** Hybrid freemium + subscriptions + affiliate + creator marketplace (10% platform fee)

## User Preferences

Preferred communication style: Simple, everyday language.

**Development Priorities:**
- Stripe integration/testing is deferred until the last step of the current phase
- Focus on core voice and mobile functionality first
- **Cost optimization:** Minimize operational costs until solid revenue stream is established

**Brand Considerations:**
- Current name "Purvice" conflicts with existing e-commerce brand (purvice.com)
- Zero travel industry recognition
- Evaluating rebrand options: Wayvo, Roamly, Tripzi, JetSync, NaviGo, VoyaAI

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
- Netflix-inspired dark theme for styling.
- Responsive design optimized for mobile and desktop.
- Clean, user-focused interface for booking and planning, removing revenue-focused language from user view.
- Consistent branding with a Globe Compass logo across the platform.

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