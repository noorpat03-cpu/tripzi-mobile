import { db } from '../db';
import { destinations, rachelPOISuggestions, itineraries, trips } from '@shared/schema';
import { eq, and, sql } from 'drizzle-orm';

interface Coordinates {
  latitude: number;
  longitude: number;
}

interface NearbyPOI {
  id: number;
  name: string;
  description: string;
  category: string;
  rating: number;
  imageUrl: string;
  distance: number;
  estimatedDuration: string;
  cost: string;
}

class ProximityDetectionService {
  private readonly PROXIMITY_THRESHOLD_METERS = 500;
  private readonly MIN_SUGGESTION_INTERVAL_HOURS = 24;

  async findNearbyPOIs(
    userId: string,
    userLocation: Coordinates,
    cityId: number,
    journeyId?: string,
    tripId?: string
  ): Promise<NearbyPOI[]> {
    try {
      const allDestinations = await db
        .select()
        .from(destinations)
        .where(eq(destinations.cityId, cityId));

      if (allDestinations.length === 0) {
        return [];
      }

      const nearbyDestinations: (typeof allDestinations[0] & { distance: number })[] = [];

      for (const destination of allDestinations) {
        const distance = this.calculateDistance(
          userLocation.latitude,
          userLocation.longitude,
          destination.latitude,
          destination.longitude
        );

        if (distance <= this.PROXIMITY_THRESHOLD_METERS) {
          nearbyDestinations.push({ ...destination, distance });
        }
      }

      if (nearbyDestinations.length === 0) {
        return [];
      }

      const onToDoList = await this.getToDoListDestinations(userId, tripId);

      const alreadySuggested = await this.getRecentlySuggestedPOIs(userId, journeyId);

      const filteredDestinations = nearbyDestinations.filter(dest => {
        const isOnToDoList = onToDoList.includes(dest.name);
        const wasRecentlySuggested = alreadySuggested.includes(dest.name);
        
        return !isOnToDoList && !wasRecentlySuggested;
      });

      const sortedByDistance = filteredDestinations.sort((a, b) => a.distance - b.distance);

      return sortedByDistance.slice(0, 5).map(dest => ({
        id: dest.id,
        name: dest.name,
        description: dest.description,
        category: dest.category,
        rating: dest.rating,
        imageUrl: dest.imageUrl,
        distance: Math.round(dest.distance),
        estimatedDuration: dest.estimatedDuration,
        cost: dest.cost
      }));
    } catch (error) {
      console.error('[ProximityDetection] Error finding nearby POIs:', error);
      return [];
    }
  }

  async trackSuggestion(
    userId: string,
    poiName: string,
    proximityMeters: number,
    userLocation: Coordinates,
    journeyId?: string,
    tripId?: string
  ): Promise<void> {
    try {
      await db.insert(rachelPOISuggestions).values({
        userId,
        journeyId,
        tripId,
        poiName,
        poiType: 'destination',
        proximityMeters,
        userLatitude: userLocation.latitude.toString(),
        userLongitude: userLocation.longitude.toString()
      });

      console.log(`[ProximityDetection] Tracked suggestion: ${poiName} to user ${userId} (${proximityMeters}m away)`);
    } catch (error) {
      console.error('[ProximityDetection] Error tracking suggestion:', error);
    }
  }

  async recordUserResponse(
    userId: string,
    poiName: string,
    response: 'accepted' | 'declined' | 'saved_for_later' | 'ignored',
    journeyId?: string
  ): Promise<void> {
    try {
      const suggestion = await db
        .select()
        .from(rachelPOISuggestions)
        .where(
          and(
            eq(rachelPOISuggestions.userId, userId),
            eq(rachelPOISuggestions.poiName, poiName),
            journeyId ? eq(rachelPOISuggestions.journeyId, journeyId) : sql`true`
          )
        )
        .orderBy(sql`${rachelPOISuggestions.suggestedAt} DESC`)
        .limit(1);

      if (suggestion.length > 0) {
        await db
          .update(rachelPOISuggestions)
          .set({ 
            userResponse: response,
            respondedAt: new Date()
          })
          .where(eq(rachelPOISuggestions.id, suggestion[0].id));

        console.log(`[ProximityDetection] Recorded response: ${response} for ${poiName}`);
      }
    } catch (error) {
      console.error('[ProximityDetection] Error recording user response:', error);
    }
  }

  private async getToDoListDestinations(userId: string, tripId?: string): Promise<string[]> {
    try {
      if (tripId) {
        const trip = await db
          .select()
          .from(trips)
          .where(eq(trips.id, tripId))
          .limit(1);

        if (trip.length === 0) {
          return [];
        }

        const userItineraries = await db
          .select()
          .from(itineraries)
          .where(
            and(
              eq(itineraries.userId, userId),
              eq(itineraries.cityId, trip[0].cityId)
            )
          );

        const destinationNames: string[] = [];
        
        for (const itinerary of userItineraries) {
          if (itinerary.activities) {
            itinerary.activities.forEach((activity: any) => {
              if (activity.type === 'destination' && activity.title) {
                destinationNames.push(activity.title);
              }
            });
          }
        }

        return destinationNames;
      }

      const userItineraries = await db
        .select()
        .from(itineraries)
        .where(eq(itineraries.userId, userId));

      const destinationNames: string[] = [];
      
      for (const itinerary of userItineraries) {
        if (itinerary.activities) {
          itinerary.activities.forEach((activity: any) => {
            if (activity.type === 'destination' && activity.title) {
              destinationNames.push(activity.title);
            }
          });
        }
      }

      return destinationNames;
    } catch (error) {
      console.error('[ProximityDetection] Error getting to-do list:', error);
      return [];
    }
  }

  private async getRecentlySuggestedPOIs(userId: string, journeyId?: string): Promise<string[]> {
    try {
      const cutoffTime = new Date(Date.now() - this.MIN_SUGGESTION_INTERVAL_HOURS * 60 * 60 * 1000);

      const recentSuggestions = await db
        .select()
        .from(rachelPOISuggestions)
        .where(
          and(
            eq(rachelPOISuggestions.userId, userId),
            journeyId ? eq(rachelPOISuggestions.journeyId, journeyId) : sql`true`,
            sql`${rachelPOISuggestions.suggestedAt} > ${cutoffTime}`
          )
        );

      return recentSuggestions.map(s => s.poiName);
    } catch (error) {
      console.error('[ProximityDetection] Error getting recent suggestions:', error);
      return [];
    }
  }

  private calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371000;
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  formatDistance(meters: number): string {
    if (meters < 1000) {
      return `${Math.round(meters)}m away`;
    }
    return `${(meters / 1000).toFixed(1)}km away`;
  }

  isWithinProximity(distance: number): boolean {
    return distance <= this.PROXIMITY_THRESHOLD_METERS;
  }
}

export const proximityDetectionService = new ProximityDetectionService();
