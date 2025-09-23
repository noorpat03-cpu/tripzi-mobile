import { GooglePlacesService } from './google-places-service.js';
import { db } from '../db.js';
import { 
  cities, 
  googlePlacesCache, 
  cityIngestionStatus,
  type GooglePlacesCache,
  type CityIngestionStatus,
  type InsertGooglePlacesCache,
  type InsertCityIngestionStatus 
} from '@shared/schema.js';
import { eq, and } from 'drizzle-orm';

export class GooglePlacesIngestionService {
  private googlePlaces: GooglePlacesService;

  constructor() {
    this.googlePlaces = new GooglePlacesService();
  }

  /**
   * Ingests destinations and restaurants for a given city
   */
  async ingestCityData(cityId: number): Promise<void> {
    console.log(`[PlacesIngestion] Starting ingestion for city ID: ${cityId}`);

    try {
      // Get city information first
      const city = await db.select().from(cities).where(eq(cities.id, cityId)).limit(1);
      if (!city.length) {
        throw new Error(`City with ID ${cityId} not found`);
      }

      const cityData = city[0];
      console.log(`[PlacesIngestion] Processing city: ${cityData.name}, ${cityData.country}`);

      // Get or create ingestion status
      let ingestionStatus = await this.getOrCreateIngestionStatus(cityId);

      // Ingest destinations
      if (!ingestionStatus.destinationsIngested || this.shouldRefreshDestinations(ingestionStatus)) {
        console.log(`[PlacesIngestion] Ingesting destinations for ${cityData.name}`);
        await this.ingestDestinations(cityData);
        
        // Update ingestion status
        await this.updateDestinationIngestionStatus(cityId);
      } else {
        console.log(`[PlacesIngestion] Destinations already ingested for ${cityData.name}`);
      }

      // Ingest restaurants  
      if (!ingestionStatus.restaurantsIngested || this.shouldRefreshRestaurants(ingestionStatus)) {
        console.log(`[PlacesIngestion] Ingesting restaurants for ${cityData.name}`);
        await this.ingestRestaurants(cityData);
        
        // Update ingestion status
        await this.updateRestaurantIngestionStatus(cityId);
      } else {
        console.log(`[PlacesIngestion] Restaurants already ingested for ${cityData.name}`);
      }

      console.log(`[PlacesIngestion] Completed ingestion for ${cityData.name}`);
    } catch (error) {
      console.error(`[PlacesIngestion] Error ingesting city ${cityId}:`, error);
      throw error;
    }
  }

  /**
   * Public method to ingest destinations for a specific city
   */
  async ingestDestinationsForCity(cityId: number, cityName: string): Promise<void> {
    try {
      console.log(`[PlacesIngestion] Ingesting destinations for ${cityName} (ID: ${cityId})`);
      
      // Get city data
      const city = await db.select().from(cities).where(eq(cities.id, cityId)).limit(1);
      if (!city.length) {
        throw new Error(`City with ID ${cityId} not found`);
      }
      
      await this.ingestDestinations(city[0]);
      await this.updateDestinationIngestionStatus(cityId);
      
      console.log(`[PlacesIngestion] Successfully ingested destinations for ${cityName}`);
    } catch (error) {
      console.error(`[PlacesIngestion] Error ingesting destinations for ${cityName}:`, error);
      throw error;
    }
  }

  /**
   * Public method to ingest restaurants for a specific city
   */
  async ingestRestaurantsForCity(cityId: number, cityName: string): Promise<void> {
    try {
      console.log(`[PlacesIngestion] Ingesting restaurants for ${cityName} (ID: ${cityId})`);
      
      // Get city data
      const city = await db.select().from(cities).where(eq(cities.id, cityId)).limit(1);
      if (!city.length) {
        throw new Error(`City with ID ${cityId} not found`);
      }
      
      await this.ingestRestaurants(city[0]);
      await this.updateRestaurantIngestionStatus(cityId);
      
      console.log(`[PlacesIngestion] Successfully ingested restaurants for ${cityName}`);
    } catch (error) {
      console.error(`[PlacesIngestion] Error ingesting restaurants for ${cityName}:`, error);
      throw error;
    }
  }

  /**
   * Ingest top destinations for a city
   */
  private async ingestDestinations(city: any): Promise<void> {
    try {
      const results = await this.googlePlaces.fetchDestinationsForCity(
        city.name,
        city.country,
        city.id,
        city.latitude,
        city.longitude
      );

      console.log(`[PlacesIngestion] Found ${results.length} destinations for ${city.name}`);

      for (const result of results.slice(0, 15)) { // Limit to top 15 destinations
        try {
          await this.cacheDestination(city.id, result);
        } catch (error) {
          console.error(`[PlacesIngestion] Error caching destination ${result.name}:`, error);
          // Continue with other places even if one fails
        }
      }
    } catch (error) {
      console.error(`[PlacesIngestion] Error searching destinations for ${city.name}:`, error);
      throw error;
    }
  }

  /**
   * Ingest top restaurants for a city
   */
  private async ingestRestaurants(city: any): Promise<void> {
    try {
      const results = await this.googlePlaces.fetchRestaurantsForCity(
        city.name,
        city.country,
        city.id,
        city.latitude,
        city.longitude
      );

      console.log(`[PlacesIngestion] Found ${results.length} restaurants for ${city.name}`);

      for (const result of results.slice(0, 20)) { // Limit to top 20 restaurants
        try {
          await this.cacheRestaurant(city.id, result);
        } catch (error) {
          console.error(`[PlacesIngestion] Error caching restaurant ${result.name}:`, error);
          // Continue with other places even if one fails
        }
      }
    } catch (error) {
      console.error(`[PlacesIngestion] Error searching restaurants for ${city.name}:`, error);
      throw error;
    }
  }

  /**
   * Cache a destination from Google Places API results
   */
  private async cacheDestination(cityId: number, destination: any): Promise<void> {
    try {
      // Generate a fake place_id for caching since we're working with processed data
      const placeId = `dest_${cityId}_${destination.name.replace(/\s+/g, '_').toLowerCase()}`;
      
      const placeData: InsertGooglePlacesCache = {
        cityId,
        placeId,
        name: destination.name,
        entityType: 'destination',
        rating: destination.rating || null,
        priceLevel: null, // Destinations don't typically have price levels
        photoReference: null, // Will be extracted from imageUrl
        photoUrl: destination.imageUrl || null,
        address: null, // Not available in processed destination format
        website: destination.website || null,
        phoneNumber: null,
        businessStatus: 'OPERATIONAL',
        types: [destination.category?.toLowerCase() || 'tourist_attraction'],
        geometry: {
          lat: 0, // Would need coordinates from original Google data
          lng: 0
        },
        lastFetched: new Date(),
        isStale: false,
        fetchAttempts: 1,
      };

      // Check if place already exists
      const existing = await db.select()
        .from(googlePlacesCache)
        .where(eq(googlePlacesCache.placeId, placeId))
        .limit(1);

      if (existing.length > 0) {
        console.log(`[PlacesIngestion] Updating existing destination: ${destination.name}`);
        await db.update(googlePlacesCache)
          .set({
            name: placeData.name,
            rating: placeData.rating,
            photoUrl: placeData.photoUrl,
            website: placeData.website,
            lastFetched: placeData.lastFetched,
            isStale: false,
            fetchAttempts: existing[0].fetchAttempts + 1
          })
          .where(eq(googlePlacesCache.placeId, placeId));
      } else {
        console.log(`[PlacesIngestion] Caching new destination: ${destination.name}`);
        await db.insert(googlePlacesCache).values([placeData]);
      }
    } catch (error) {
      console.error(`[PlacesIngestion] Database error for destination ${destination.name}:`, error);
      throw error;
    }
  }

  /**
   * Cache a restaurant from Google Places API results
   */
  private async cacheRestaurant(cityId: number, restaurant: any): Promise<void> {
    try {
      // Generate a fake place_id for caching since we're working with processed data
      const placeId = `rest_${cityId}_${restaurant.name.replace(/\s+/g, '_').toLowerCase()}`;
      
      const placeData: InsertGooglePlacesCache = {
        cityId,
        placeId,
        name: restaurant.name,
        entityType: 'restaurant',
        rating: restaurant.rating || null,
        priceLevel: this.convertPriceLevelToNumber(restaurant.priceLevel),
        photoReference: null, // Will be extracted from imageUrl
        photoUrl: restaurant.imageUrl || null,
        address: restaurant.location || null,
        website: null,
        phoneNumber: null,
        businessStatus: 'OPERATIONAL',
        types: ['restaurant', restaurant.cuisine?.toLowerCase() || 'restaurant'],
        geometry: {
          lat: 0, // Would need coordinates from original Google data
          lng: 0
        },
        lastFetched: new Date(),
        isStale: false,
        fetchAttempts: 1,
      };

      // Check if place already exists
      const existing = await db.select()
        .from(googlePlacesCache)
        .where(eq(googlePlacesCache.placeId, placeId))
        .limit(1);

      if (existing.length > 0) {
        console.log(`[PlacesIngestion] Updating existing restaurant: ${restaurant.name}`);
        await db.update(googlePlacesCache)
          .set({
            name: placeData.name,
            rating: placeData.rating,
            priceLevel: placeData.priceLevel,
            photoUrl: placeData.photoUrl,
            address: placeData.address,
            lastFetched: placeData.lastFetched,
            isStale: false,
            fetchAttempts: existing[0].fetchAttempts + 1
          })
          .where(eq(googlePlacesCache.placeId, placeId));
      } else {
        console.log(`[PlacesIngestion] Caching new restaurant: ${restaurant.name}`);
        await db.insert(googlePlacesCache).values([placeData]);
      }
    } catch (error) {
      console.error(`[PlacesIngestion] Database error for restaurant ${restaurant.name}:`, error);
      throw error;
    }
  }

  /**
   * Convert price level string to number for Google Places format
   */
  private convertPriceLevelToNumber(priceLevel?: string): number | null {
    if (!priceLevel) return null;
    const level = priceLevel.length; // Count $ symbols
    return Math.min(level, 4); // Google uses 0-4 scale
  }

  /**
   * Get or create ingestion status for a city
   */
  private async getOrCreateIngestionStatus(cityId: number): Promise<CityIngestionStatus> {
    const existing = await db.select()
      .from(cityIngestionStatus)
      .where(eq(cityIngestionStatus.cityId, cityId))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    // Create new ingestion status
    const newStatus: InsertCityIngestionStatus = {
      cityId,
      destinationsIngested: false,
      restaurantsIngested: false,
      destinationCount: 0,
      restaurantCount: 0,
    };

    const result = await db.insert(cityIngestionStatus).values(newStatus).returning();
    return result[0];
  }

  /**
   * Update destination ingestion status
   */
  private async updateDestinationIngestionStatus(cityId: number): Promise<void> {
    const destinationCount = await this.getPlaceCountForCity(cityId, 'destination');
    const nextRefresh = new Date();
    nextRefresh.setDate(nextRefresh.getDate() + 7); // Refresh weekly

    await db.update(cityIngestionStatus)
      .set({
        destinationsIngested: true,
        lastIngestedDestinations: new Date(),
        destinationCount,
        nextDestinationRefresh: nextRefresh
      })
      .where(eq(cityIngestionStatus.cityId, cityId));
  }

  /**
   * Update restaurant ingestion status
   */
  private async updateRestaurantIngestionStatus(cityId: number): Promise<void> {
    const restaurantCount = await this.getPlaceCountForCity(cityId, 'restaurant');
    const nextRefresh = new Date();
    nextRefresh.setDate(nextRefresh.getDate() + 3); // Refresh restaurants more frequently (3 days)

    await db.update(cityIngestionStatus)
      .set({
        restaurantsIngested: true,
        lastIngestedRestaurants: new Date(),
        restaurantCount,
        nextRestaurantRefresh: nextRefresh
      })
      .where(eq(cityIngestionStatus.cityId, cityId));
  }

  /**
   * Get count of cached places for a city and type
   */
  private async getPlaceCountForCity(cityId: number, entityType: string): Promise<number> {
    const result = await db.select({ count: googlePlacesCache.id })
      .from(googlePlacesCache)
      .where(and(
        eq(googlePlacesCache.cityId, cityId),
        eq(googlePlacesCache.entityType, entityType)
      ));

    return result.length;
  }

  /**
   * Check if destinations should be refreshed
   */
  private shouldRefreshDestinations(status: CityIngestionStatus): boolean {
    if (!status.nextDestinationRefresh) return true;
    return new Date() > status.nextDestinationRefresh;
  }

  /**
   * Check if restaurants should be refreshed
   */
  private shouldRefreshRestaurants(status: CityIngestionStatus): boolean {
    if (!status.nextRestaurantRefresh) return true;
    return new Date() > status.nextRestaurantRefresh;
  }

  /**
   * Get cached places for a city by type
   */
  async getCachedPlaces(cityId: number, entityType: 'destination' | 'restaurant'): Promise<GooglePlacesCache[]> {
    return await db.select()
      .from(googlePlacesCache)
      .where(and(
        eq(googlePlacesCache.cityId, cityId),
        eq(googlePlacesCache.entityType, entityType),
        eq(googlePlacesCache.isStale, false)
      ))
      .orderBy(googlePlacesCache.rating)
      .limit(20);
  }

  /**
   * Batch ingest multiple cities (for initial population)
   */
  async batchIngestCities(cityIds: number[]): Promise<void> {
    console.log(`[PlacesIngestion] Starting batch ingestion for ${cityIds.length} cities`);
    
    for (const cityId of cityIds) {
      try {
        await this.ingestCityData(cityId);
        // Add delay between cities to respect API rate limits
        await this.delay(2000); // 2 seconds between cities
      } catch (error) {
        console.error(`[PlacesIngestion] Failed to ingest city ${cityId}:`, error);
        // Continue with next city even if one fails
      }
    }
    
    console.log('[PlacesIngestion] Batch ingestion completed');
  }

  /**
   * Utility delay function
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}