# Location Sharing Feature - Research & Implementation Approach

## Executive Summary

**Feature Goal**: Enable journey participants to share real-time location with granular trip/city-specific controls, sleek interactive map UI, and Rachel AI integration as a premium Explorer Pro feature.

**Verdict**: ✅ **Highly Feasible** - Zero additional API costs, production-ready with existing tech stack, significant competitive differentiator.

---

## 1. Technical Architecture

### 1.1 Real-Time Communication Strategy

**Recommendation: Hybrid WebSocket + REST Approach**

| Method | Use Case | Why |
|--------|----------|-----|
| **WebSocket** | Active location broadcasting (users sending GPS updates) | Bidirectional, low-latency (<50ms), perfect for uploading location |
| **REST API** | Periodic location updates (every 10-30 seconds) | Simpler fallback, better battery life |
| **Server-Sent Events (SSE)** | Receiving other users' locations on map view | One-way stream, easier infrastructure, mobile-friendly |

**Performance Data**:
- WebSocket vs SSE: Nearly identical throughput (both handle 3M events/sec)
- **For Tripzi**: WebSocket wins for bidirectional needs (users send + receive locations)
- Latency: 100-500ms render intervals (excellent for real-time dashboards)

**Implementation Stack**:
```
Frontend: React + Mapbox GL JS
Backend: Express + ws (WebSocket library - already installed!)
Database: PostgreSQL with PostGIS extension (geospatial queries)
Real-time: WebSocket server broadcasting to journey participants
```

---

### 1.2 Geolocation Accuracy

**Browser Geolocation API Performance**:

| Positioning Method | Typical Accuracy | Battery Impact | When Available |
|-------------------|------------------|----------------|----------------|
| **GPS** | 3-30 meters | High | Mobile devices, clear sky |
| **WiFi Triangulation** | 20-75 meters | Medium | Urban areas |
| **Cell Tower** | 100-1000+ meters | Low | Fallback for mobile |
| **IP Address** | City-level (km) | Negligible | Desktop/last resort |

**Key Configuration**:
```javascript
const options = {
  enableHighAccuracy: true,  // Use GPS on mobile
  timeout: 5000,             // Max wait time
  maximumAge: 0              // Don't cache old locations
};
```

**Accuracy Best Practices**:
- ✅ Filter spurious results: Reject readings with `accuracy > 50` meters
- ✅ First location often less accurate - wait for GPS lock
- ✅ Display accuracy radius on map (user transparency)
- ✅ Show "last updated X seconds ago" timestamp

**Battery Optimization**:
- Dynamic polling: More frequent when moving, less when stationary
- Geofencing: Use low-power cell/WiFi to detect zone entry, then activate GPS
- Auto-pause when battery < 20%
- Display battery level of tracked users (like Google Maps)

---

## 2. Granular Permission System

### 2.1 Multi-Level Control Architecture

**Proposed Permission Hierarchy**:

```
User Profile Level
├── Location Sharing Master Toggle (ON/OFF)
│
Journey Level
├── Enable/Disable per journey
│   ├── "Share in all trips"
│   └── "Select specific trips"
│
Trip Level (City-Specific)
├── Enable/Disable per trip/city
│   ├── Barcelona: ✅ Share
│   ├── Madrid: ✅ Share
│   └── London: ❌ Don't share
│
Time-Based Controls
├── Share for 1 hour
├── Share until end of day
├── Share during entire journey
└── Custom date range
```

### 2.2 Geofencing Implementation

**Technical Approach**:
- Create virtual boundaries around each trip's city
- Auto-start location sharing when user enters trip city geofence
- Auto-stop when user exits geofence
- Minimum recommended radius: 500 meters (balances accuracy + battery)

**User Flow Example**:
1. User plans journey: Barcelona (3 days) → Madrid (2 days) → London (4 days)
2. User settings: "Share location in Barcelona & Madrid only"
3. System creates geofences: Barcelona (10km radius), Madrid (10km radius)
4. When user lands in Barcelona → Location sharing auto-activates
5. User departs Madrid → Location sharing auto-stops
6. London stay → Location not shared (per user preference)

---

## 3. UI/UX Design Patterns

### 3.1 Interactive Map Interface (Mapbox-Based)

**Recommended Design** (inspired by Google Maps/Find My):

**Map View Features**:
```
┌─────────────────────────────────────┐
│  🔙  Barcelona Journey Group    ⚙️  │  ← Header with journey name
├─────────────────────────────────────┤
│                                     │
│     [Interactive Mapbox Map]        │  ← Full-screen map
│                                     │
│  📍 You (Hotel Gothic)              │  ← User's location (blue dot)
│  👤 Sarah (La Sagrada Familia)      │  ← Participant 1 (avatar)
│  👤 John (Park Güell)               │  ← Participant 2 (avatar)
│  🔋 John: 65% battery               │  ← Battery indicator
│                                     │
│  [Bottom Sheet - Swipe Up] ▲        │  ← Swipeable detail panel
│  ├─ Sarah: 2.3 km away             │
│  │  Last updated: 12 seconds ago   │
│  ├─ John: 4.1 km away              │
│  │  Last updated: 45 seconds ago   │
│  └─ [Meet Up at Café] [Send Msg]  │  ← Quick actions
│                                     │
└─────────────────────────────────────┘
```

**Visual Design Specifications**:
- **Markers**: 
  - User = Pulsing blue dot with direction arrow
  - Participants = Profile photo in circular frame with colored ring
  - Offline = Grayed out with "Last seen" label
- **Accuracy Radius**: Translucent circle showing ±accuracy meters
- **Movement**: Smooth animations (1-2 second transitions between updates)
- **Clustering**: If 3+ people in close proximity, cluster into single marker
- **Real-time**: Update frequency: Every 10 seconds when active, 30 seconds when stationary

### 3.2 Settings & Permission Controls

**Profile Page - Location Sharing Settings Card**:

```
┌─────────────────────────────────────┐
│ 📍 Location Sharing Settings        │
├─────────────────────────────────────┤
│                                     │
│ 🌍 Share My Location   [Toggle ON] │  ← Master switch
│                                     │
│ 🎯 Sharing Mode:                   │
│ ○ All Journeys                     │  ← Radio options
│ ● Selected Trips Only              │
│ ○ Never Share                      │
│                                     │
│ ⏱️ Default Duration:                │
│ [Dropdown: Until end of trip ▼]    │  ← Duration selector
│                                     │
│ 🔋 Battery Saver:                  │
│ [Toggle ON] Auto-pause < 20%       │  ← Battery optimization
│                                     │
│ 📊 Accuracy Level:                 │
│ ● Precise (GPS - 3-30m)            │  ← Accuracy selector
│ ○ Approximate (WiFi - 50-200m)     │
│                                     │
│ 🔔 Notifications:                  │
│ [Toggle ON] Notify when participant│
│              arrives/departs        │
│                                     │
│ [View Active Shares] [Privacy]     │  ← Action buttons
└─────────────────────────────────────┘
```

**Journey Detail Page - Trip Selection**:

```
┌─────────────────────────────────────┐
│ European Adventure (Jun 15-30)      │
├─────────────────────────────────────┤
│ 📍 Location Sharing for this Journey│
│                                     │
│ Participants: Sarah, John, Emma     │
│                                     │
│ Select cities where you'll share:   │
│                                     │
│ [✅] Barcelona (Jun 15-18)          │  ← Checkboxes per trip
│ [✅] Madrid (Jun 19-21)             │
│ [  ] London (Jun 22-25)             │
│ [✅] Paris (Jun 26-30)              │
│                                     │
│ ℹ️ Only selected participants can   │
│   see your location in checked cities│
│                                     │
│ [Save Preferences]                  │
└─────────────────────────────────────┘
```

### 3.3 Mapbox Implementation Code

**React Component Structure**:
```jsx
// LocationSharingMap.tsx
import Map, { Marker, Popup, Source, Layer } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

const LocationSharingMap = ({ journeyId }) => {
  const [participants, setParticipants] = useState([]);
  const wsRef = useRef(null);

  useEffect(() => {
    // WebSocket connection
    wsRef.current = new WebSocket(`wss://api.tripzi.app/location/${journeyId}`);
    
    wsRef.current.onmessage = (event) => {
      const location = JSON.parse(event.data);
      setParticipants(prev => ({
        ...prev,
        [location.userId]: location
      }));
    };

    // Send user's location every 10 seconds
    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        if (position.coords.accuracy < 50) {
          wsRef.current.send(JSON.stringify({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: Date.now()
          }));
        }
      },
      errorCallback,
      { enableHighAccuracy: true, maximumAge: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      wsRef.current.close();
    };
  }, [journeyId]);

  return (
    <Map
      mapboxAccessToken={MAPBOX_TOKEN}
      style={{ width: '100vw', height: '100vh' }}
      mapStyle="mapbox://styles/mapbox/streets-v12"
    >
      {Object.values(participants).map(p => (
        <Marker
          key={p.userId}
          longitude={p.lng}
          latitude={p.lat}
        >
          <div className="relative">
            <img 
              src={p.avatar} 
              className="w-10 h-10 rounded-full border-2 border-blue-500"
            />
            <div className="absolute -bottom-1 -right-1 bg-green-500 w-3 h-3 rounded-full" />
            {p.batteryLevel && (
              <div className="absolute -top-6 left-0 bg-black/75 text-white text-xs px-1 rounded">
                🔋 {p.batteryLevel}%
              </div>
            )}
          </div>
        </Marker>
      ))}
    </Map>
  );
};
```

**Performance**: 
- < 100 participants: Use HTML Markers (as above)
- 100-10,000: Use GeoJSON Source with Symbol Layer
- 10,000+: Use clustering

**Mapbox Costs**:
- **FREE tier**: 50,000 map loads/month
- **Cost**: $0 for location sharing updates (unlimited per load)
- **Verdict**: Zero additional cost for Tripzi ✅

---

## 4. Privacy & Legal Compliance

### 4.1 GDPR Requirements Checklist

**Mandatory Disclosures** (must be in Privacy Policy + in-app):

✅ **Explicit Consent**: Opt-in checkbox with clear language:
> "I consent to Tripzi collecting and sharing my precise GPS location with selected journey participants for the duration of my selected trips."

✅ **Purpose Statement**:
> "Location data is used exclusively to help you coordinate with travel companions and will never be sold to third parties."

✅ **Collection Methods**:
> "We collect location using GPS, WiFi, and cellular network triangulation."

✅ **Active vs. Background**:
> "Location is tracked only when you have location sharing enabled for active journeys. You can pause or disable at any time."

✅ **Third-Party Sharing**:
> "Your location is visible only to journey participants you've explicitly shared with. We use Mapbox for map rendering, which processes location data under GDPR-compliant agreements."

✅ **Data Retention**:
> "Location history is retained for 30 days, after which it is permanently deleted. You can delete your location history anytime."

✅ **User Rights**:
> "You have the right to access, export, or delete your location data. Contact privacy@tripzi.app."

### 4.2 In-App Disclaimers

**Before First Activation** (Modal):
```
┌─────────────────────────────────────┐
│ 📍 Location Sharing Privacy Notice  │
├─────────────────────────────────────┤
│                                     │
│ Before you start sharing:           │
│                                     │
│ ✓ Your precise GPS location will be│
│   visible to journey participants   │
│                                     │
│ ✓ Location sharing is active only  │
│   for selected cities/trips         │
│                                     │
│ ✓ You can pause or stop anytime     │
│                                     │
│ ✓ Location history auto-deletes     │
│   after 30 days                     │
│                                     │
│ ⚠️ Important:                       │
│ • Use only with trusted companions  │
│ • Network required for real-time    │
│ • May increase battery usage        │
│ • Location accuracy: ±3-50 meters   │
│                                     │
│ [✓] I understand and consent        │
│                                     │
│ [Enable Location Sharing]  [Cancel]│
└─────────────────────────────────────┘
```

**Ongoing Indicator** (Persistent UI element):
```
┌─────────────────────────────────┐
│ 📍 Sharing location in Barcelona│  ← Top banner when active
│ [Pause] [Stop]                  │
└─────────────────────────────────┘
```

### 4.3 Compliance Checklist

- ✅ HTTPS-only transmission (already implemented)
- ✅ End-to-end encryption option (WebSocket wss://)
- ✅ < 2 taps to access privacy settings
- ✅ Auto-pause on low battery (user safety)
- ✅ No selling to third parties (stated in policy)
- ✅ GDPR Article 13 disclosures in app store
- ✅ Data Protection Impact Assessment (DPIA) for high-risk processing

**Penalties**: Up to €20M or 4% global revenue - compliance is critical! ⚠️

---

## 5. Rachel AI Integration

### 5.1 Location Context Enhancement

**Rachel's System Prompt Addition**:
```
LOCATION AWARENESS:
- Current journey participants and their locations:
  * Sarah: La Sagrada Familia, Barcelona (2.3 km from user, updated 12s ago)
  * John: Park Güell, Barcelona (4.1 km from user, battery 65%, updated 45s ago)
  
- User's current location: Hotel Gothic, Barcelona (Accuracy: ±15m)
- Nearby journey activities: Dinner at Cervecería Catalana (650m away, 8:00 PM)

PROACTIVE ASSISTANCE RULES:
- Suggest meetup locations if participants are nearby (<500m)
- Alert if participant goes off planned route (>1km deviation)
- Provide walking/transit directions to participants
- Warn if participant's battery is critically low (<15%)
- Coordinate logistics: "Sarah is 10 min from restaurant, John 15 min"
- Emergency assistance if participant doesn't move for >30 min in unexpected location
```

### 5.2 Rachel's Location-Aware Features

**Proactive Notifications** (DeepSeek-generated):
- ✨ *"I see Sarah is already at La Sagrada Familia! She's 2.3 km from you - about a 30-minute walk or 10-minute metro ride. Would you like directions?"*
  
- 🚶 *"You and John are both near Park Güell - only 400 meters apart! Perfect time to meet up for that coffee you mentioned."*

- 🔋 *"John's battery is at 18% and he's 3 km away. I've sent him a reminder to charge before tonight's dinner reservation."*

- 🆘 *"Emma hasn't moved from her last location in 45 minutes and it's not one of your planned stops. Should I send her a check-in message?"*

- 🍽️ *"Everyone is now within 500 meters of Cervecería Catalana! Your 8:00 PM reservation is in 15 minutes - looks like perfect timing!"*

**Chat Enhancements**:
```
User: "Where is everyone?"

Rachel: "Here's the current status:
• You: Hotel Gothic (city center)
• Sarah: La Sagrada Familia, 2.3 km northeast - she arrived 15 min ago
• John: Walking toward Park Güell, 4.1 km north - battery at 65%
• Emma: Offline (last seen at Barceloneta Beach 2 hours ago)

Would you like me to send a group message to coordinate meeting up?"
```

### 5.3 Safety Features

**Geofence Alerts**:
- Rachel monitors if participant strays >1km from planned itinerary
- *"John appears to be heading away from your planned route toward El Raval. Should I check if he needs help?"*

**Offline Detection**:
- Alert if participant goes offline unexpectedly
- *"Sarah's location hasn't updated in 20 minutes. Her last known position was [coordinates]. This could be due to network issues or low battery."*

**Emergency Protocol**:
- One-tap emergency alert to all participants
- Rachel broadcasts: *"ALERT: [User] has activated emergency assistance. Last known location: [coordinates + map link]. Please call immediately."*

---

## 6. Database Schema Design

### 6.1 Proposed Tables

```typescript
// shared/schema.ts

// Location sharing preferences (per user)
export const locationSharingPreferences = pgTable("location_sharing_preferences", {
  userId: varchar("user_id").primaryKey(),
  masterToggle: boolean("master_toggle").default(false),
  defaultDuration: varchar("default_duration").default("until_end_of_trip"), // "1_hour" | "end_of_day" | "until_end_of_trip" | "custom"
  accuracyLevel: varchar("accuracy_level").default("precise"), // "precise" | "approximate"
  batteryOptimization: boolean("battery_optimization").default(true),
  notifyArriveDeparture: boolean("notify_arrive_departure").default(true),
});

// Journey-level permissions
export const journeyLocationSharing = pgTable("journey_location_sharing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  journeyId: varchar("journey_id").notNull(),
  userId: varchar("user_id").notNull(),
  isEnabled: boolean("is_enabled").default(false),
  shareAllTrips: boolean("share_all_trips").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

// Trip-level (city-specific) permissions
export const tripLocationSharing = pgTable("trip_location_sharing", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  tripId: varchar("trip_id").notNull(),
  userId: varchar("user_id").notNull(),
  isEnabled: boolean("is_enabled").default(true),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
});

// Real-time location data (ephemeral - auto-delete after 30 days)
export const locationHistory = pgTable("location_history", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  journeyId: varchar("journey_id").notNull(),
  latitude: decimal("latitude", { precision: 10, scale: 8 }).notNull(),
  longitude: decimal("longitude", { precision: 11, scale: 8 }).notNull(),
  accuracy: integer("accuracy"), // meters
  batteryLevel: integer("battery_level"), // percentage
  timestamp: timestamp("timestamp").defaultNow(),
}, (table) => ({
  autoDeleteIndex: index("auto_delete_idx").on(table.timestamp), // For cleanup cron
}));

// Active location sharing sessions
export const activeSharingSessions = pgTable("active_sharing_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull(),
  journeyId: varchar("journey_id").notNull(),
  tripId: varchar("trip_id"),
  isActive: boolean("is_active").default(true),
  startedAt: timestamp("started_at").defaultNow(),
  expiresAt: timestamp("expires_at"),
  lastLocationUpdate: timestamp("last_location_update"),
});
```

### 6.2 Cleanup Strategy

**Auto-Delete Cron** (runs daily at 3 AM):
```javascript
// Delete location history older than 30 days
await db.delete(locationHistory)
  .where(sql`${locationHistory.timestamp} < NOW() - INTERVAL '30 days'`);

// Expire inactive sessions
await db.update(activeSharingSessions)
  .set({ isActive: false })
  .where(sql`${activeSharingSessions.expiresAt} < NOW()`);
```

---

## 7. Implementation Roadmap

### Phase 1: Core Infrastructure (2-3 days)
- ✅ Database schema + migrations
- ✅ WebSocket server setup for location broadcasting
- ✅ Backend API routes for permission management
- ✅ Location history storage + auto-delete cron

### Phase 2: Frontend UI (3-4 days)
- ✅ Settings page: Location sharing controls
- ✅ Journey detail page: Trip selection checkboxes
- ✅ Mapbox integration: Real-time marker rendering
- ✅ Browser Geolocation API integration
- ✅ WebSocket client for sending/receiving locations

### Phase 3: Rachel AI Integration (2 days)
- ✅ Update Rachel's system prompt with location context
- ✅ Proactive notification triggers (nearby, offline, emergency)
- ✅ Chat enhancements for location queries

### Phase 4: Privacy & Compliance (1 day)
- ✅ GDPR-compliant privacy disclaimers
- ✅ In-app consent modal
- ✅ Privacy Policy updates
- ✅ Data export functionality

### Phase 5: Premium Gating (1 day)
- ✅ Feature gate: Explorer Pro tier required
- ✅ Subscription check on location sharing toggle
- ✅ Upsell prompts for free/Traveler users

### Phase 6: Testing & QA (2-3 days)
- ✅ Battery consumption testing
- ✅ Multi-device location accuracy validation
- ✅ WebSocket connection stability testing
- ✅ Privacy/security audit

**Total Estimated Time**: 11-15 days

---

## 8. Competitive Differentiation

### What Makes Tripzi Different:

| Feature | Google Maps | Find My | Life360 | **Tripzi** |
|---------|------------|---------|---------|------------|
| **Trip-Specific Sharing** | ❌ | ❌ | ❌ | ✅ |
| **City-Level Granularity** | ❌ | ❌ | ❌ | ✅ |
| **AI Companion Integration** | ❌ | ❌ | ❌ | ✅ Rachel AI |
| **Travel Itinerary Context** | ❌ | ❌ | ❌ | ✅ Full journey awareness |
| **Auto-Geofencing by City** | ❌ | ❌ | ⚠️ Manual | ✅ Automatic |
| **Battery-Aware Optimization** | ⚠️ Basic | ⚠️ Basic | ⚠️ Basic | ✅ Advanced |
| **Emergency Coordination** | ⚠️ Limited | ⚠️ Limited | ✅ | ✅ + Rachel AI assistance |

**Unique Value Propositions**:
1. **"Share only where you need to"** - Trip-specific granularity no competitor offers
2. **Rachel AI coordination** - "I see everyone is nearby - perfect time to meet!"
3. **Travel-native experience** - Integrated with flights, hotels, activities
4. **Group trip optimization** - Designed for multi-city journeys, not just daily tracking

---

## 9. Cost Analysis

### Development Costs:
- **Time**: 11-15 days of development
- **API Costs**: $0 (Mapbox free tier, browser Geolocation API, existing WebSocket)
- **Infrastructure**: Marginal (WebSocket connections via existing server)

### Operational Costs:
- **Zero marginal cost per user** - All free APIs/services
- **Mapbox**: 50,000 free map loads/month (sufficient for beta)
- **Database**: PostgreSQL storage for location history (minimal - auto-delete after 30 days)

### Revenue Potential:
- **Premium Feature**: Explorer Pro ($19.99/mo)
- **Target**: Group/family travelers (high willingness to pay for safety)
- **Conversion Rate Estimate**: 15-25% of active journey participants
- **ROI**: Feature pays for itself if converts 10-15 Explorer Pro users

---

## 10. Risks & Mitigations

### Technical Risks:

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Battery drain complaints** | High | Auto-pause at <20%, dynamic polling, user controls |
| **WebSocket connection drops** | Medium | Auto-reconnect, fallback to REST polling |
| **Location accuracy issues** | Medium | Display accuracy radius, filter spurious readings |
| **Privacy breach** | Critical | End-to-end encryption, audit logs, GDPR compliance |

### Business Risks:

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Low adoption** | Medium | Make it easy to demo (1-click enable), marketing push |
| **Negative perception** | High | Privacy-first messaging, granular controls, transparency |
| **Feature creep** | Low | MVP first, iterate based on user feedback |

---

## 11. Success Metrics

### KPIs to Track:

**Engagement**:
- % of journeys with location sharing enabled
- Average session duration (time sharing is active)
- Daily active sharing users

**Conversion**:
- Free → Explorer Pro conversion rate attributed to location sharing
- Feature usage by subscription tier

**Quality**:
- Location update accuracy (avg ±X meters)
- WebSocket connection uptime (target: >99%)
- Battery drain reports (<5% complaints)

**Privacy**:
- % of users who disable after first use (target: <10%)
- Privacy-related support tickets (target: <2% of users)

---

## 12. Recommendation

### ✅ **GO FORWARD** with Implementation

**Why**:
1. **Zero additional API costs** - Entirely free to operate
2. **Significant differentiator** - No competitor offers trip-specific location sharing
3. **Premium justification** - Worthy Explorer Pro feature ($19.99/mo)
4. **Technical feasibility** - Existing tech stack supports it (Mapbox, WebSocket, PostgreSQL)
5. **Rachel AI synergy** - Makes Rachel the most intelligent travel AI on the market
6. **Safety value proposition** - Parents, families, group travelers will pay for peace of mind

**Next Steps**:
1. Review this research document together
2. Refine UI/UX mockups (wireframe the map interface)
3. Finalize granular permission structure (confirm trip-level is MVP)
4. Architect review of database schema + WebSocket design
5. Start Phase 1 implementation

---

## Appendix: Reference Links

**Technical Documentation**:
- Mapbox GL JS: https://docs.mapbox.com/mapbox-gl-js/
- Geolocation API: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API
- WebSocket (ws library): https://github.com/websockets/ws
- PostgreSQL PostGIS: https://postgis.net/

**Privacy Compliance**:
- GDPR Article 13: https://gdpr-info.eu/art-13-gdpr/
- Location Data Guidelines (EU): https://interoperable-europe.ec.europa.eu/
- CCPA California Privacy: https://oag.ca.gov/privacy/ccpa

**Best Practices**:
- Google Maps sharing UX: https://support.google.com/maps/answer/7326816
- Apple Find My guidelines: https://support.apple.com/guide/personal-safety/

---

**Document Version**: 1.0  
**Date**: November 4, 2025  
**Status**: Ready for Review
