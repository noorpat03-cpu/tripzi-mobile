import { db } from "./db";
import { users, trips, cities } from "@shared/schema";
import { eq } from "drizzle-orm";

/**
 * Effective Timezone Service
 * Intelligently determines which timezone to use for a user based on their travel status
 * 
 * Logic:
 * - When at home (no active trip): Use homeTimezone (e.g., America/Los_Angeles)
 * - When traveling (on active trip): Use destination city timezone (e.g., America/Chicago for Houston)
 * - Fallback: Use userTimezone (current/active timezone) if no homeTimezone set
 */
export class EffectiveTimezoneService {
  /**
   * Get the effective timezone for a user
   * Returns home timezone when at home, destination timezone when traveling
   */
  static async getEffectiveTimezone(userId: string): Promise<string> {
    const now = new Date();
    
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
    
    // Get user's trips to determine if they're traveling
    const userTrips = await db
      .select()
      .from(trips)
      .where(eq(trips.userId, userId));
    
    // Find active trip (trip whose dates include today)
    const activeTrip = userTrips.find(trip => {
      const startDate = new Date(trip.startDate);
      const endDate = new Date(trip.endDate);
      return now >= startDate && now <= endDate;
    });
    
    // If user is on an active trip, use destination city timezone
    if (activeTrip && activeTrip.cityId) {
      const [city] = await db
        .select()
        .from(cities)
        .where(eq(cities.id, activeTrip.cityId))
        .limit(1);
      
      if (city && city.timezone) {
        console.log(`[EffectiveTimezone] ✈️  User ${userId} is traveling to ${city.name}, using destination timezone: ${city.timezone}`);
        return city.timezone;
      }
    }
    
    // User is at home - use homeTimezone if set
    if (user.homeTimezone) {
      console.log(`[EffectiveTimezone] 🏠 User ${userId} is at home, using home timezone: ${user.homeTimezone}`);
      return user.homeTimezone;
    }
    
    // Fallback to userTimezone (current/active timezone)
    console.log(`[EffectiveTimezone] 📍 Using current timezone for user ${userId}: ${user.userTimezone}`);
    return user.userTimezone || 'UTC';
  }
  
  /**
   * Update user's active timezone based on travel status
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
}
