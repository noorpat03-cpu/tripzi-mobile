# Tripzi Release History

## Version 1.0.2 (November 27, 2025)

**Deployment Window**: November 27, 2025 02:20:00 UTC

### 🎯 Executive Summary
Implemented two-tier notification architecture that eliminates push notification spam while maintaining reliable 24-hour automatic location updates. Users now receive just ONE activation push every 24 hours, with all subsequent updates happening silently via WebSocket.

---

### 🔔 **FIXED: Push Notification Spam Prevention**
- **Critical Fix**: Eliminated push notification flooding that was sending notifications every 5 minutes
- Implemented two-tier notification system:
  - **Tier 1 (Every 24 hours)**: One "📍 Location Sharing Active" push notification to wake all participants
  - **Tier 2 (Every 5 minutes)**: Silent WebSocket pings only - no push notifications
- Added `lastActivationPing` column to `locationSessions` table to track 24-hour activation windows
- Chrome's security policy requires visible notifications for push events - this architecture respects that constraint while minimizing user interruption

### 📡 **ENHANCED: Three-Layer Redundancy System**
- **Layer 1 - Periodic Background Sync**: Chrome/Edge apps get automatic GPS updates every 5-10 minutes when backgrounded
- **Layer 2 - Web Push (24h only)**: Single activation push wakes users who haven't opened the app in 24 hours
- **Layer 3 - WebSocket Auto-Ping**: Silent pings every 5 minutes for users with app open
- System gracefully handles offline users: "they'll update when app opens (no push spam)"

### 🔧 **TECHNICAL: Service Worker v5**
- Updated to handle `LOCATION_ACTIVATION` push type for 24-hour wake-up notifications
- Click handler opens location sharing page with correct session context
- Proper notification display: "📍 Location Sharing Active - Your location is being shared in '[Session Name]'. Tap to update."

---

## Version 1.0.1 (November 27, 2025)

**Deployment Window**: November 27, 2025 00:15:00 UTC

### 🎯 Executive Summary
Fixed critical Periodic Background Sync API implementation and enhanced automatic 24-hour location update system with proper event handling and WebSocket message routing.

---

### 🔄 **FIXED: Periodic Background Sync API**
- **Critical Fix**: Changed Service Worker event listener from `sync` to `periodicsync` for correct Periodic Background Sync API compliance
- Added one-off background sync fallback for browsers without periodic sync support
- Periodic sync now correctly fires at 5-10 minute intervals for backgrounded apps (Chrome/Edge)

### 📡 **FIXED: 3-Layer Redundancy System Wiring**
- **Critical Fix**: `registerPeriodicLocationSync()` and `setupPeriodicSyncListener()` were imported but never called - now properly invoked when location sharing starts
- Added `forceImmediateUpdate()` method to LocationUpdateManager that actively calls `getCurrentPosition` to get a fresh GPS fix
- All three layers now actually trigger location updates:
  - **Layer 1**: Periodic Background Sync → `forceImmediateUpdate()`
  - **Layer 2**: Web Push LOCATION_UPDATE_REQUEST → `forceImmediateUpdate()`
  - **Layer 3**: Backend auto-ping cron via WebSocket → `forceImmediateUpdate()`
- Fixed peer ping handler to also use `forceImmediateUpdate()` for consistency

### 📚 **DOCUMENTATION: Updated replit.md**
- Three-layer redundancy architecture properly documented
- Clear explanation of platform constraints (SW cannot access Geolocation when app is fully closed)

---

## Version 1.0.0 (November 26, 2025)

**Deployment Window**: November 25, 2025 02:27:39 UTC to November 26, 2025 (Current)

### 🎯 Executive Summary
Complete AI travel platform with advanced location sharing, intelligent travel assistance, comprehensive knowledge management, and enhanced multi-channel notifications. Ready for production deployment with version tracking for easy rollback support.

---

## 📋 Detailed Changes Since Last Deployment

### 🌍 **NEW: PWA Background Location Auto-Update System**
- Push-driven "wake-and-update" architecture for multiplayer location sharing
- Service Worker handles `LOCATION_PING` push notifications with intelligent client routing
- Foreground: `watchPosition` with adaptive throttling
- Background: Web Push notifications to wake Service Worker, which posts messages to active clients or shows notifications
- **Benefit**: Participants' locations stay synced during 24-hour sessions without manual intervention

### 🔄 **NEW: Session Reactivation Flow** 
- `POST /api/location/sessions/:id/reactivate` endpoint for expired/paused session recovery
- Automatically extends 24-hour session window when any participant invokes sharing
- Auto-pings all other participants with contextual notifications
- Retrieves user names for personalized "Session Reactivated by [Name]" notifications

### 📡 **NEW: Peer-to-Peer Location Pinging**
- Unified `LOCATION_PING` mechanism for keeping participants synced
- Connected WebSocket peers receive instant location update requests
- Offline peers receive Web Push notifications with 60-second cooldown per context
- Prevents spam while ensuring reliable multi-participant synchronization

### 📚 **ENHANCED: Rachel's Shared Knowledge System**
- Community-powered travel intelligence with deduplication and citations
- Learns verified facts from all users across categories: visa, entry requirements, customs, health, currency, cultural, safety, transport
- Seeded with 6 curated visa rules and 100+ destination mappings
- Facts are categorized and deduplicated to prevent duplicate learning
- Rachel uses this knowledge to provide smarter, more informed travel advice

### 💾 **ENHANCED: Persistent Document Memory System**
- PDF and image uploads with AI-powered extraction via Claude Vision API
- Automatically extracts and stores facts from user documents
- Rachel can reference these facts in future conversations
- Multi-language support for document analysis and translation

### ✉️ **ENHANCED: Multi-Channel Notifications**
- Email and web push notifications for flight updates, check-ins, and briefings
- Fixed broadcast logic to ensure ALL trip participants receive notifications reliably
- Journey notifications now enabled for all users with proper permission handling
- Timezone-aware scheduling for accurate local delivery times

### 🛂 **ENHANCED: Travel Assistant Visa Intelligence**
- Rachel now aware of user's trips and passport details for visa inquiries
- Provides visa assistance leveraging real trip and passport information
- Cross-references shared knowledge system for latest visa requirements
- Personalized visa guidance based on user's actual upcoming trips

### 📅 **ENHANCED: Date and Currency Formatting**
- Improved journey start date handling and display logic
- Enhanced currency formatting for multi-currency expense tracking
- Better timezone-aware date displays throughout the app

### 🔧 **TECHNICAL ENHANCEMENTS**

**Database Connection Stability**
- Forced HTTP-only database connections globally for Neon compatibility
- Fixed database connection by prioritizing HTTP over WebSocket
- Improved connection reliability and removed unsupported transaction patterns

**Service Worker Improvements**
- Better error handling for JSON parsing of push payloads
- Fixed URL building when opening location sharing with context parameters
- Intelligent routing between postMessage (silent, preferred) and notifications

**Removed Technical Debt**
- Removed live camera capture feature (browser/OS limitations) - file upload works reliably instead
- Removed unsupported database transactions for user migration
- Cleaned up deprecated authentication patterns

---

## 📊 Core Features (Already in Production)
- **Rachel AI Assistant**: Ultra-low-latency voice responses (<500ms), multilingual support (70+ languages), personalized communication
- **Trip Management**: Auto-detection of flights, smart booking management, intelligent travel flow sorting
- **Real-Time Flight Monitoring**: TripIt Pro-level dual-source flight tracking with delay notifications, gate updates
- **Document Analysis**: PDF/image upload with AI extraction and translation
- **Multi-Context Location Sharing**: Sessions, trips, and journeys with granular permissions
- **Expense Tracking**: Auto-extraction from booking emails, receipt uploads with AI parsing, multi-currency support
- **Authentication**: Firebase Auth with Google/Apple/email sign-in
- **Push Notifications**: Web Push API with automatic subscription management

---

## 🚀 Infrastructure & Quality

### Version Tracking System
- `VERSION` file for tracking current deployment version
- `GET /api/version` endpoint returns version + build info + environment details
- Version displayed on Profile page footer and Landing page footer
- Enables easy dev vs prod version comparison

### Technical Stack
- PWA with Service Worker for offline capability
- PostgreSQL (Neon serverless) with Drizzle ORM
- Node.js 20 (Express.js RESTful API)
- React 18 with TypeScript and Vite
- Cost-optimized APIs: Mapbox (100k free/month) + OSM Nominatim

---

## ✅ Rollback Support
In case of production issues:
1. Identify problematic feature from commits above
2. Revert to previous deployment commit
3. Version in footer will show previous version number
4. Database schema remains backward compatible

---

*Last Deployment: November 25, 2025 02:27:39 UTC (4dc0dc95)*
*Current Deployment: November 26, 2025*
*Total Changes: 50+ commits across 8 major feature areas*
