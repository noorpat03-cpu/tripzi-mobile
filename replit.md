# Purvice - AI Travel Companion

## Overview

Purvice is a comprehensive AI-powered travel platform built with React, Express.js, and PostgreSQL. The application provides personalized travel recommendations, real-time weather data, restaurant suggestions, and interactive travel planning through an AI assistant. The platform integrates multiple revenue streams including affiliate marketing and AdSense monetization.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite for fast development and optimized production builds
- **UI Framework**: Tailwind CSS with shadcn/ui components
- **Styling**: Netflix-inspired dark theme with blue/red accent colors
- **State Management**: TanStack Query for server state and React hooks for local state
- **Routing**: Wouter for lightweight client-side routing

### Backend Architecture
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Database Provider**: Neon serverless PostgreSQL
- **AI Integration**: Anthropic Claude API for travel planning assistance
- **Build System**: ESBuild for production bundling

### Key Components

1. **Data Storage Solutions**
   - PostgreSQL database with comprehensive schema for cities, destinations, restaurants
   - Drizzle ORM for type-safe database operations
   - Connection pooling with Neon serverless

2. **Authentication and Authorization**
   - Session-based user preferences (no authentication system implemented)
   - User preference tracking for personalized experiences

3. **External Service Integrations**
   - Anthropic Claude API for AI travel assistance
   - SendGrid for email services
   - Weather APIs for real-time weather data
   - Google Places API (optional) for enhanced location data
   - Multiple affiliate program integrations (Booking.com, Expedia, etc.)

## Data Flow

1. **User Interaction**: Users interact with React components that manage local state
2. **API Communication**: TanStack Query handles API calls to Express.js backend
3. **Database Operations**: Backend uses Drizzle ORM to query PostgreSQL database
4. **AI Processing**: Travel planning requests are sent to Anthropic Claude API
5. **Response Handling**: Processed data flows back through the same chain to update UI

## External Dependencies

### Core Dependencies
- **Database**: Neon PostgreSQL with Drizzle ORM
- **AI Services**: Anthropic Claude API
- **Email**: SendGrid for email notifications
- **Weather**: OpenMeteo API (no API key required)
- **UI Components**: Radix UI primitives with shadcn/ui

### Optional Integrations
- Google Places API for enhanced location services
- Google Analytics for user tracking
- AdSense for revenue generation
- Multiple affiliate programs for booking services

### Revenue Dependencies
- Booking.com affiliate program
- Expedia Partner Solutions
- AdSense for display advertising
- Additional affiliate programs (insurance, banking, etc.)

## Deployment Strategy

### Production Environment
- **Platform**: Replit with autoscale deployment
- **Port Configuration**: Port 5000 (internal) → Port 80 (external)
- **Build Process**: Two-stage build (Vite for frontend, ESBuild for backend)
- **Environment**: Node.js 20 with PostgreSQL 16

### Cache Management
- Service Worker implementation for offline capability
- Multiple fallback strategies for white page issues
- Browser cache management with appropriate headers
- CDN integration for static assets

### Performance Optimization
- Progressive Web App (PWA) capabilities
- Multiple icon sizes for different devices
- Responsive design for mobile and desktop
- Code splitting and lazy loading

## Deployment Issues and Solutions

The application includes comprehensive solutions for production deployment issues:

1. **White Page Issue Resolution**: Multiple fallback pages and service worker strategies
2. **Cache Management**: Automated cache invalidation and browser compatibility
3. **Progressive Enhancement**: Graceful degradation for users with JavaScript disabled
4. **Error Handling**: Comprehensive error boundaries and fallback rendering

## User Preferences

Preferred communication style: Simple, everyday language.

## Changelog

Recent Changes:
- June 13, 2025: Resolved critical white page issue with comprehensive cache-busting solution
- June 13, 2025: Implemented direct server-side HTML serving to bypass file loading issues
- June 13, 2025: Added aggressive no-cache headers and client-side cache clearing
- June 13, 2025: Integrated affiliate booking links (Skyscanner, Kiwi.com) into main platform
- June 13, 2025: Built complete travel platform with destination exploration and AI features
- June 13, 2025: Initial setup