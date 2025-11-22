# Flight Notification Failure Analysis Report
## AS362 Flight (ID 37) - 48h/24h Alerts Not Triggering

**Investigation Date:** November 22, 2025  
**Flight:** AS362 (Alaska Airlines)  
**Departure:** November 24, 2025 at 12:33 AM UTC (Nov 23 at 7:33 PM EST)  
**Time Until Departure:** 26.8 hours  
**Status:** ❌ ZERO notifications sent (expected 48h alert already sent + 24h reminder)

---

## Executive Summary

The AS362 flight notification system has **MULTIPLE CRITICAL BUGS** that create a complete failure cascade:

1. **PRIMARY BUG**: Flight monitoring excludes flights > 24h away, but 24h/48h alerts require > 24h
2. **SECONDARY BUG**: Journey monitoring checks wrong database field for departure time
3. **TERTIARY BUG**: Database missing UTC departure times in travel_bookings table

**Result**: AS362 will NEVER receive 48h or 24h notifications under current implementation.

---

## Database State Analysis

### Flight Tracking Record (ID 37)
```sql
SELECT * FROM flight_tracking WHERE id = 37;
```

**Critical Findings:**
```
id: 37
booking_id: 432
scheduled_departure_utc: 2025-11-24 00:33:00+00
tracking_enabled: FALSE ❌
last_checked_at: NULL ❌
check_count: 0 ❌
alerts_sent: [] ❌ (EMPTY ARRAY)
next_check_at: 2025-11-23 21:06:59.255+00 (FUTURE TIME)
```

**Observations:**
- ✅ Flight tracking record exists
- ❌ `tracking_enabled` is FALSE (will be enabled only when < 24h away)
- ❌ Never been checked (`last_checked_at` is NULL)
- ❌ No alerts sent
- ❌ Next check is in the future, but flight won't be included anyway

### Travel Booking Record (ID 432)
```sql
SELECT * FROM travel_bookings WHERE id = 432;
```

**Critical Findings:**
```json
{
  "id": 432,
  "type": "flight",
  "start_date": "2025-11-23",
  "start_time": "07:33 PM",
  "departure_utc": NULL, ❌
  "arrival_utc": NULL, ❌
  "details": {
    "departure": {
      "time": "07:33 PM",
      "airport": "BOS"
    },
    "arrival": {
      "time": "11:20 PM",
      "airport": "SFO"
    },
    "airline": "Alaska Airlines",
    "flightNumber": "AS362"
  }
}
```

**Observations:**
- ✅ Booking record exists
- ❌ `departure_utc` and `arrival_utc` are NULL
- ❌ `details.departure.time` is a local time string with no timezone info
- ❌ No `departureTime` field at root level of details object

---

## Root Cause Analysis

### ROOT CAUSE #1: Logic Deadlock in Flight Selection
**File:** `server/flight-tracking-service.ts` (Lines 452-489)

**The Bug:**
```typescript
async getFlightsNeedingCheck(): Promise<any[]> {
  const now = new Date();
  const allFlights = await db.query.flightTracking.findMany();
  const eligibleFlights = [];
  
  for (const flight of allFlights) {
    const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    // ❌ BUG: Only includes flights within 24h-(-6h) window
    const inTrackingWindow = hoursUntilDeparture <= 24 && hoursUntilDeparture >= -6;
    
    if (!inTrackingWindow) {
      continue; // ❌ AS362 (26.8h away) gets SKIPPED here
    }
    
    // This code never runs for AS362
    if (!flight.trackingEnabled) {
      await db.update(flightTracking)
        .set({ trackingEnabled: true, updatedAt: now })
        .where(eq(flightTracking.id, flight.id));
    }
    
    eligibleFlights.push(flight);
  }
  
  return eligibleFlights;
}
```

**Why It Fails:**
- AS362 is **26.8 hours away**
- Line 462: `hoursUntilDeparture <= 24` evaluates to `26.8 <= 24` = **FALSE**
- Line 464-465: Flight gets **skipped** before tracking is enabled
- **Result**: AS362 never appears in the list returned to flight-monitoring-cron.ts

**Impact:** Flight monitoring cron receives ZERO flights and exits immediately:
```typescript
const flights = await flightTrackingService.getFlightsNeedingCheck();

if (flights.length === 0) {
  console.log('✅ No flights currently need checking'); // ← Logs this
  return; // ← Exits here
}
```

---

### ROOT CAUSE #2: Impossible Notification Windows
**File:** `server/flight-monitoring-cron.ts` (Lines 53, 72)

**The Bug:**
```typescript
for (const flight of flights) {
  const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - Date.now()) / (1000 * 60 * 60);
  
  // ❌ BUG: Requires > 47.5h, but flight list only contains flights <= 24h
  if (hoursUntilDeparture > 47.5 && hoursUntilDeparture < 48.5) {
    const summaryKey = 'rachel_executive_summary_48h';
    if (!(flight.alertsSent || []).includes(summaryKey)) {
      await send48HourExecutiveSummary(flight.id);
    }
  }
  
  // ❌ BUG: Requires > 24h, but flight list only contains flights <= 24h
  if (hoursUntilDeparture > 24 && hoursUntilDeparture < 26) {
    const briefingKey = 'rachel_briefing_24h';
    if (!(flight.alertsSent || []).includes(briefingKey)) {
      await sendRachelPreFlightBriefing(flight.id);
    }
  }
}
```

**Logic Contradiction:**

| Notification | Required Range | Flight List Constraint | Can It Fire? |
|--------------|----------------|------------------------|--------------|
| 48h Alert    | 47.5h - 48.5h  | `hoursUntilDeparture <= 24` | ❌ NEVER |
| 24h Alert    | 24h - 26h      | `hoursUntilDeparture <= 24` | ❌ NEVER |

**Mathematical Proof:**
- For 48h alert: Need `hoursUntilDeparture > 47.5` AND `hoursUntilDeparture <= 24`
- This is impossible: No number can be both > 47.5 and <= 24
- **Result**: 48h and 24h alerts can NEVER trigger

---

### ROOT CAUSE #3: Journey Monitoring Checks Wrong Field
**File:** `server/journey-monitoring-cron.ts` (Lines 322-324)

**The Bug:**
```typescript
for (const flight of flights) {
  // ❌ BUG: Checks for 'departureTime' at root level
  const departureTime = flight.details?.departureTime;
  if (!departureTime) continue; // ← Always continues because field doesn't exist
  
  const now = new Date();
  const departure = new Date(departureTime);
  const hoursUntil = (departure.getTime() - now.getTime()) / (1000 * 60 * 60);
  
  if (hoursUntil >= 23.5 && hoursUntil <= 24.5) {
    // Send 24h check-in reminder
  }
}
```

**Actual Data Structure:**
```json
{
  "details": {
    "departure": {         // ← Field is nested here
      "time": "07:33 PM",  // ← NOT at details.departureTime
      "airport": "BOS"
    }
  }
}
```

**Why It Fails:**
- Code looks for `flight.details.departureTime`
- Actual field is `flight.details.departure.time`
- `departureTime` is always `undefined`
- Line 324: `if (!departureTime) continue;` always executes
- **Result**: Journey monitoring skips ALL flights, sends 0 reminders

**Evidence from Logs:**
```
[Journey Monitoring] Sent 0 24-hour check-in reminders.
```

---

### ROOT CAUSE #4: Missing UTC Timestamps
**File:** Database schema issue

**The Problem:**
- `travel_bookings` table has `departure_utc` and `arrival_utc` columns
- Both are **NULL** for AS362
- Journey monitoring relies on these fields for timezone-aware calculations
- Without UTC times, it falls back to parsing `details.departure.time` which:
  - Is a string "07:33 PM" (no timezone)
  - Has no date information
  - Cannot be reliably converted to a Date object

**Impact:** Even if field name was fixed, the time parsing would fail.

---

## Recommended Fixes

### FIX #1: Expand Flight Selection Window
**File:** `server/flight-tracking-service.ts` (Line 462)

**Current Code:**
```typescript
const inTrackingWindow = hoursUntilDeparture <= 24 && hoursUntilDeparture >= -6;
```

**Fixed Code:**
```typescript
// Expand window to include 48h alerts (48.5h before) and future monitoring
const inTrackingWindow = hoursUntilDeparture <= 49 && hoursUntilDeparture >= -6;
```

**Rationale:**
- 48h alerts need `hoursUntilDeparture > 47.5`
- Add buffer: 49h window ensures 48h alert can trigger
- Flights 24-49h away will be in list but not actively polled (saving API calls)

---

### FIX #2: Move Notification Logic Outside Flight Loop
**File:** `server/flight-monitoring-cron.ts` (Lines 48-93)

**Problem:** Notification checks are INSIDE the flight polling loop, but flights > 24h aren't in the loop.

**Solution:** Create separate notification check that runs independently:

**New Implementation:**
```typescript
async checkActiveFlights(): Promise<void> {
  try {
    console.log('🔍 Starting flight monitoring check...');
    
    // Step 1: Check for notification windows FIRST (independent of polling)
    await this.checkNotificationWindows();
    
    // Step 2: Then poll flight status for flights in tracking window
    const flights = await flightTrackingService.getFlightsNeedingCheck();
    
    if (flights.length === 0) {
      console.log('✅ No flights currently need status polling');
      return;
    }
    
    // Existing flight status polling logic...
  }
}

private async checkNotificationWindows(): Promise<void> {
  // Get ALL flights (not just those in 24h window)
  const allFlights = await db.query.flightTracking.findMany();
  
  for (const flight of allFlights) {
    const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - Date.now()) / (1000 * 60 * 60);
    
    // Check 48h window (47.5-48.5h)
    if (hoursUntilDeparture > 47.5 && hoursUntilDeparture < 48.5) {
      const summaryKey = 'rachel_executive_summary_48h';
      if (!(flight.alertsSent || []).includes(summaryKey)) {
        await send48HourExecutiveSummary(flight.id);
        await this.markAlertSent(flight.id, summaryKey);
      }
    }
    
    // Check 24h window (24-26h)
    if (hoursUntilDeparture > 24 && hoursUntilDeparture < 26) {
      const briefingKey = 'rachel_briefing_24h';
      if (!(flight.alertsSent || []).includes(briefingKey)) {
        await sendRachelPreFlightBriefing(flight.id);
        await this.markAlertSent(flight.id, briefingKey);
      }
    }
  }
}
```

---

### FIX #3: Fix Journey Monitoring Field Path
**File:** `server/journey-monitoring-cron.ts` (Lines 322-328)

**Current Code:**
```typescript
const departureTime = flight.details?.departureTime;
if (!departureTime) continue;

const now = new Date();
const departure = new Date(departureTime);
```

**Fixed Code:**
```typescript
// Use the correct nested field path
const departureTimeStr = flight.details?.departure?.time;
const departureDate = flight.start_date;

if (!departureTimeStr || !departureDate) continue;

// Parse time and date together
const departureDateTimeStr = `${departureDate} ${departureTimeStr}`;
const departure = new Date(departureDateTimeStr);

// Validate parsed date
if (isNaN(departure.getTime())) {
  log(`[24h Check-in] ⚠️ Invalid departure time for flight ${flight.id}`);
  continue;
}
```

**Better Solution:** Use `departure_utc` field:
```typescript
// Prefer UTC field if available
const departureUtc = flight.departure_utc;

if (!departureUtc) {
  log(`[24h Check-in] ⚠️ No departure_utc for flight ${flight.id}`);
  continue;
}

const now = new Date();
const departure = new Date(departureUtc);
const hoursUntil = (departure.getTime() - now.getTime()) / (1000 * 60 * 60);
```

---

### FIX #4: Populate UTC Fields in Travel Bookings
**File:** `server/routes.ts` (or wherever flight bookings are created)

**Ensure UTC fields are populated when creating flight bookings:**
```typescript
// When creating flight booking from email parsing
const flightBooking = {
  type: 'flight',
  start_date: '2025-11-23',
  start_time: '07:33 PM',
  departure_utc: new Date('2025-11-24T00:33:00Z'), // ← ADD THIS
  arrival_utc: new Date('2025-11-24T07:20:00Z'),   // ← ADD THIS
  details: {
    departure: { time: '07:33 PM', airport: 'BOS' },
    arrival: { time: '11:20 PM', airport: 'SFO' }
  }
};
```

**Backfill existing records:**
```sql
-- Update existing flight bookings with UTC times
UPDATE travel_bookings
SET 
  departure_utc = (details->>'scheduledDepartureUtc')::timestamp,
  arrival_utc = (details->>'scheduledArrivalUtc')::timestamp
WHERE type = 'flight' 
  AND departure_utc IS NULL 
  AND details->>'scheduledDepartureUtc' IS NOT NULL;
```

---

## Verification Steps

### Step 1: Verify Flight Selection Fix
```typescript
// Test that flights > 24h are included
const flights = await flightTrackingService.getFlightsNeedingCheck();
const as362 = flights.find(f => f.id === 37);

console.assert(as362 !== undefined, 'AS362 should be in flight list');
console.log(`✅ AS362 found in flight list (${flights.length} total)`);
```

### Step 2: Manually Trigger Notification Check
```typescript
// In server console or test script
import { flightMonitoringCron } from './server/flight-monitoring-cron';

// This should now find AS362 and send 24h notification
await flightMonitoringCron.runNow();

// Check database
const updated = await db.query.flightTracking.findFirst({ where: eq(flightTracking.id, 37) });
console.log('Alerts sent:', updated.alertsSent);
// Expected: ['rachel_briefing_24h']
```

### Step 3: Verify Journey Monitoring Fix
```typescript
// Check that departure time is correctly parsed
import { send24HourCheckInReminders } from './server/journey-monitoring-cron';

await send24HourCheckInReminders();
// Expected log: "[24h Check-in] ✅ Sent push notification for flight 432"
```

### Step 4: End-to-End Test
```bash
# 1. Reset AS362 alerts
UPDATE flight_tracking SET alerts_sent = '{}' WHERE id = 37;

# 2. Wait for next cron run (30 minutes) or trigger manually
# 3. Check logs for:
# "[Journey Monitoring] Sent 1 24-hour check-in reminders"
# "✅ Rachel's pre-flight briefing sent for Alaska AirlinesAS362"

# 4. Verify database
SELECT alerts_sent FROM flight_tracking WHERE id = 37;
# Expected: ["rachel_briefing_24h"]
```

---

## Impact Analysis

### Current State (BROKEN)
- ❌ 48h alerts: **NEVER sent** (impossible condition)
- ❌ 24h briefings: **NEVER sent** (impossible condition)
- ❌ Journey 24h reminders: **NEVER sent** (wrong field path)
- ❌ AS362: **0 alerts sent** after being in system for hours

### After Fix #1 Only (Expand Window)
- ❌ 48h alerts: Still won't send (wrong architecture)
- ❌ 24h briefings: Still won't send (wrong architecture)
- ✅ AS362: Will be in flight list
- Impact: **No immediate improvement**

### After Fix #2 (Separate Notification Logic)
- ✅ 48h alerts: Will send at correct time
- ✅ 24h briefings: Will send at correct time
- ✅ AS362: Will receive 24h briefing immediately
- Impact: **Complete fix for flight-monitoring-cron**

### After Fix #3 (Journey Monitoring Field)
- ✅ Journey 24h reminders: Will send correctly
- ✅ AS362: Will receive duplicate 24h reminder (from journey monitoring)
- Impact: **Fix for journey monitoring system**

### After All Fixes
- ✅ All notification systems working
- ⚠️ May need deduplication between flight-monitoring and journey-monitoring
- ✅ AS362 will receive all appropriate notifications

---

## Critical Timeline

**AS362 Flight Timeline:**
- **NOW**: 26.8 hours until departure
- **In 2.8 hours**: Enters 24-26h window → Should send 24h briefing
- **In ~24 hours**: Flight departs

**Without Fix:**
- AS362 will receive **ZERO notifications**
- User will miss check-in reminder
- User will miss pre-flight briefing

**With Fix:**
- AS362 will receive 24h briefing when cron next runs (within 30 min)
- All future flights will receive timely notifications

---

## Additional Observations

### System Design Issues

1. **Duplicate Notification Systems:**
   - `flight-monitoring-cron.ts` handles 24h briefings
   - `journey-monitoring-cron.ts` ALSO handles 24h check-in reminders
   - Both run every 30 minutes
   - No coordination between them
   - **Risk**: Users may receive duplicate notifications

2. **Inefficient Architecture:**
   - Notification windows (48h, 24h) checked INSIDE flight polling loop
   - Should be separate concerns:
     - **Status polling**: Only for flights < 24h away (API limits)
     - **Notifications**: Check ALL flights regardless of polling window

3. **Missing Alert Deduplication:**
   - Flight tracking uses `alertsSent` array
   - Journey monitoring uses `AlertTrackingService`
   - No shared state
   - **Risk**: Same alert sent twice

### Performance Considerations

**Current:**
- Queries ALL flight_tracking records every 30 minutes
- Filters in application code (inefficient)

**Recommended:**
```typescript
// Use database query to filter efficiently
const flights = await db.query.flightTracking.findMany({
  where: and(
    lte(flightTracking.scheduledDepartureUtc, addHours(new Date(), 49)),
    gte(flightTracking.scheduledDepartureUtc, subHours(new Date(), 6))
  )
});
```

---

## Conclusion

**The notification system has a fundamental architectural flaw:**
- Notifications are embedded in the flight status polling loop
- But notification windows require checking flights OUTSIDE the polling window
- This creates an impossible logical contradiction

**Immediate Action Required:**
1. Implement Fix #2 (separate notification logic) - **HIGH PRIORITY**
2. Implement Fix #3 (journey monitoring field path) - **HIGH PRIORITY**
3. Consider consolidating duplicate notification systems - **MEDIUM PRIORITY**
4. Add database indexes for performance - **LOW PRIORITY**

**Expected Resolution Time:**
- Fixes #1-3: 1-2 hours development + testing
- Full system redesign: 4-8 hours

**AS362 Specific:**
- Apply Fix #2 immediately
- Run cron manually to send overdue 24h notification
- Monitor for successful delivery

---

## Code Diff Summary

### Changes Required

**File: `server/flight-tracking-service.ts`**
```diff
- const inTrackingWindow = hoursUntilDeparture <= 24 && hoursUntilDeparture >= -6;
+ const inTrackingWindow = hoursUntilDeparture <= 49 && hoursUntilDeparture >= -6;
```

**File: `server/flight-monitoring-cron.ts`**
```diff
  async checkActiveFlights(): Promise<void> {
    try {
      console.log('🔍 Starting flight monitoring check...');
      
+     // Check notification windows FIRST (all flights)
+     await this.checkNotificationWindows();
+     
      const flights = await flightTrackingService.getFlightsNeedingCheck();
```

**File: `server/journey-monitoring-cron.ts`**
```diff
- const departureTime = flight.details?.departureTime;
+ const departureUtc = flight.departure_utc;
- if (!departureTime) continue;
+ if (!departureUtc) continue;
- const departure = new Date(departureTime);
+ const departure = new Date(departureUtc);
```

---

**Report Generated:** November 22, 2025  
**Status:** Analysis Complete - Awaiting Implementation  
**Priority:** CRITICAL - Production notification system completely broken
