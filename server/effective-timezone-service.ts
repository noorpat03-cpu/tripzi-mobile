import { db } from "./db";
import { users, trips } from "@shared/schema";
import { eq } from "drizzle-orm";
import { ItineraryTimelineService } from "./itinerary-timeline-service";

/**
 * Effective Timezone Service (Itinerary-Driven)
 * 
 * Intelligently determines user's timezone by tracking their PHYSICAL LOCATION
 * through their trip itinerary, not just trip start/end dates.
 * 
 * Core Logic:
 * 1. Before first flight: User is at departure airport (origin timezone)
 * 2. During flight: User stays at departure timezone until ~5 mins before landing
 * 3. Few minutes before landing: Switch to destination timezone
 * 4. After arrival: User is at destination (destination timezone)
 * 5. During layovers: User is at layover airport (layover timezone)
 * 6. During hotel stays/activities: User is at that city (city timezone)
 * 7. For return flights: Same logic - use current location until landing back home
 * 8. After trip ends: Revert to home timezone
 * 9. GPS fallback: If user interacts with app, update timezone from GPS location
 * 
 * Example Timeline (BOS → SFO → BOS):
 * - Nov 22 (before trip): At home in BOS → EST
 * - Nov 23 7:33 PM: Departing BOS → EST (physically at Logan Airport)
 * - Nov 23 during flight: Still EST (until ~5 mins before 11:20 PM landing)
 * - Nov 23 ~11:15 PM: Switch to PST (pre-arrival timezone switch)
 * - Nov 24-27: In SFO → PST
 * - Nov 28 departure: Still PST (physically at SFO airport)
 * - Nov 28 during return flight: Still PST (until ~5 mins before BOS landing)
 * - Nov 28 before landing: Switch to EST
 * - After landing: Back home → EST
 */
export class EffectiveTimezoneService {
  /**
   * Get the effective timezone for a user based on itinerary progression
   * Uses ItineraryTimelineService to track physical location through bookings
   */
  static async getEffectiveTimezone(userId: string, timestamp: Date = new Date()): Promise<string> {
    // Get user data
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    
    if (!user) {
      console.log(`[EffectiveTimezone] ⚠️  User ${userId} not found, defaulting to UTC`);
      return 'UTC';
    }
    
    // Get user's trips
    const userTrips = await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId));
    
    // Find active or upcoming trip
    const currentTrip = this.findCurrentTrip(userTrips, timestamp);
    
    if (!currentTrip) {
      // No active/upcoming trip - user is at home
      const homeTimezone = user.homeTimezone || user.userTimezone || 'UTC';
      console.log(`[EffectiveTimezone] 🏠 User ${userId} is at home, using home timezone: ${homeTimezone}`);
      return homeTimezone;
    }
    
    console.log(`[EffectiveTimezone] 📅 Current trip: ${currentTrip.name} (ID: ${currentTrip.id})`);
    
    // Use ItineraryTimelineService to get timezone from current location in trip
    try {
      const timezone = await ItineraryTimelineService.getEffectiveTimezone(currentTrip.id, timestamp);
      
      console.log(`[EffectiveTimezone] ✅ Itinerary-based timezone: ${timezone}`);
      return timezone;
    } catch (error) {
      console.error(`[EffectiveTimezone] ❌ Error getting itinerary timezone:`, error);
      
      // Fallback to home timezone
      const fallbackTimezone = user.homeTimezone || user.userTimezone || 'UTC';
      console.log(`[EffectiveTimezone] ⚠️  Falling back to: ${fallbackTimezone}`);
      return fallbackTimezone;
    }
  }
  
  /**
   * Find the user's current trip (active or upcoming)
   * Returns active trip if exists, otherwise returns nearest upcoming trip
   */
  private static findCurrentTrip(trips: any[], timestamp: Date): any | null {
    if (trips.length === 0) return null;
    
    // Find active trip (trip whose dates include timestamp)
    const activeTrip = trips.find(trip => {
      if (!trip.startDate || !trip.endDate) return false;
      const startDate = new Date(trip.startDate);
      const endDate = new Date(trip.endDate);
      return timestamp >= startDate && timestamp <= endDate;
    });
    
    if (activeTrip) {
      return activeTrip;
    }
    
    // Find nearest upcoming trip
    const futureTrips = trips
      .filter(trip => trip.startDate && new Date(trip.startDate) > timestamp)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
    
    // Only return upcoming trip if it's within 7 days (pre-departure phase)
    if (futureTrips.length > 0) {
      const nextTrip = futureTrips[0];
      const daysUntilTrip = (new Date(nextTrip.startDate).getTime() - timestamp.getTime()) / (1000 * 60 * 60 * 24);
      
      if (daysUntilTrip <= 7) {
        return nextTrip;
      }
    }
    
    return null;
  }
  
  /**
   * Update user's active timezone based on itinerary position
   * This keeps userTimezone in sync with the effective timezone
   */
  static async syncUserTimezone(userId: string): Promise<void> {
    const effectiveTimezone = await this.getEffectiveTimezone(userId);
    
    await db
      .update(users)
      .set({ 
        userTimezone: effectiveTimezone,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId));
    
    console.log(`[EffectiveTimezone] ✅ Synced user ${userId} timezone to: ${effectiveTimezone}`);
  }
  
  /**
   * Update user's timezone from GPS location (when they interact with app)
   * This provides a fallback mechanism for extended stays or one-way trips
   */
  static async updateFromGPSLocation(userId: string, latitude: number, longitude: number): Promise<void> {
    // TODO: Implement GPS-based timezone detection using timezone lookup service
    // This will be implemented in task 4
    console.log(`[EffectiveTimezone] 📍 GPS location update requested for user ${userId}: (${latitude}, ${longitude})`);
  }
}
