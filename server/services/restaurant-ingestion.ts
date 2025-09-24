import { googlePlacesProvider } from '../providers/google-places';
import { InsertGooglePlacesCache, InsertCityIngestionStatus, GooglePlacesCache } from '@shared/schema';
import { storage } from '../storage';

export interface RestaurantIngestionResult {
  cityId: number;
  cityName: string;
  restaurantsFound: number;
  restaurantsCached: number;
  success: boolean;
  error?: string;
}

export class RestaurantIngestionService {
  private static instance: RestaurantIngestionService;

  private constructor() {}

  static getInstance(): RestaurantIngestionService {
    if (!RestaurantIngestionService.instance) {
      RestaurantIngestionService.instance = new RestaurantIngestionService();
    }
    return RestaurantIngestionService.instance;
  }

  /**
   * Ingest restaurants for a specific city
   */
  async ingestRestaurantsForCity(cityId: number, cityName: string): Promise<RestaurantIngestionResult> {
    try {
      console.log(`[RestaurantIngestion] 🏃‍♂️ Starting ingestion for ${cityName} (ID: ${cityId})`);

      // Get city coordinates
      const coordinates = googlePlacesProvider.getCityCoordinates(cityName);
      if (!coordinates) {
        throw new Error(`No coordinates found for city: ${cityName}`);
      }

      // Check if we already have recent data
      const ingestionStatus = await storage.getCityIngestionStatus(cityId);
      if (this.isRecentlyIngested(ingestionStatus?.lastIngestedRestaurants)) {
        console.log(`[RestaurantIngestion] ⏰ ${cityName} restaurants recently ingested, skipping`);
        const cached = await storage.getGooglePlacesByCity(cityId, 'restaurant');
        return {
          cityId,
          cityName,
          restaurantsFound: cached.length,
          restaurantsCached: cached.length,
          success: true
        };
      }

      // Fetch restaurants from Google Places
      const restaurants = await googlePlacesProvider.searchRestaurants({
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
        radius: 5000, // 5km radius
        maxResultCount: 20,
        includedTypes: ['restaurant']
      });

      console.log(`[RestaurantIngestion] 📍 Found ${restaurants.length} restaurants for ${cityName}`);

      // Convert to cache format and store
      let cachedCount = 0;
      for (const restaurant of restaurants) {
        try {
          const cacheData = googlePlacesProvider.toGooglePlacesCache(restaurant, cityId);
          await storage.upsertGooglePlacesCache(cacheData);
          cachedCount++;
        } catch (error) {
          console.warn(`[RestaurantIngestion] ⚠️ Failed to cache restaurant ${restaurant.name}:`, error);
        }
      }

      // Update ingestion status
      await storage.upsertCityIngestionStatus({
        cityId,
        restaurantsIngested: true,
        lastIngestedRestaurants: new Date(),
        restaurantCount: cachedCount,
        nextRestaurantRefresh: this.getNextRefreshDate()
      });

      console.log(`[RestaurantIngestion] ✅ Successfully ingested ${cachedCount}/${restaurants.length} restaurants for ${cityName}`);

      return {
        cityId,
        cityName,
        restaurantsFound: restaurants.length,
        restaurantsCached: cachedCount,
        success: true
      };

    } catch (error) {
      console.error(`[RestaurantIngestion] ❌ Failed to ingest restaurants for ${cityName}:`, error);
      return {
        cityId,
        cityName,
        restaurantsFound: 0,
        restaurantsCached: 0,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Ingest restaurants for a specific cuisine in a city
   */
  async ingestRestaurantsByCuisine(
    cityId: number, 
    cityName: string, 
    cuisineType: string
  ): Promise<RestaurantIngestionResult> {
    try {
      console.log(`[RestaurantIngestion] 🍽️ Ingesting ${cuisineType} restaurants for ${cityName}`);

      // Get city coordinates
      const coordinates = googlePlacesProvider.getCityCoordinates(cityName);
      if (!coordinates) {
        throw new Error(`No coordinates found for city: ${cityName}`);
      }

      // Fetch cuisine-specific restaurants
      const restaurants = await googlePlacesProvider.searchRestaurantsByCuisine(
        coordinates.latitude,
        coordinates.longitude,
        cuisineType
      );

      console.log(`[RestaurantIngestion] 🔍 Found ${restaurants.length} ${cuisineType} restaurants for ${cityName}`);

      // Convert to cache format and store
      let cachedCount = 0;
      for (const restaurant of restaurants) {
        try {
          const cacheData = googlePlacesProvider.toGooglePlacesCache(restaurant, cityId);
          await storage.upsertGooglePlacesCache(cacheData);
          cachedCount++;
        } catch (error) {
          console.warn(`[RestaurantIngestion] ⚠️ Failed to cache ${cuisineType} restaurant ${restaurant.name}:`, error);
        }
      }

      console.log(`[RestaurantIngestion] ✅ Successfully ingested ${cachedCount}/${restaurants.length} ${cuisineType} restaurants for ${cityName}`);

      return {
        cityId,
        cityName,
        restaurantsFound: restaurants.length,
        restaurantsCached: cachedCount,
        success: true
      };

    } catch (error) {
      console.error(`[RestaurantIngestion] ❌ Failed to ingest ${cuisineType} restaurants for ${cityName}:`, error);
      return {
        cityId,
        cityName,
        restaurantsFound: 0,
        restaurantsCached: 0,
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get cached restaurants for a city, triggering ingestion if needed
   */
  async getRestaurantsForCity(cityId: number, cityName: string): Promise<GooglePlacesCache[]> {
    console.log(`[RestaurantIngestion] 📋 Getting restaurants for ${cityName} (ID: ${cityId})`);

    // Try to get from cache first
    const cached = await storage.getGooglePlacesByCity(cityId, 'restaurant');
    
    if (cached.length > 0) {
      console.log(`[RestaurantIngestion] ✅ Found ${cached.length} cached restaurants for ${cityName}`);
      return cached;
    }

    // No cached data, trigger ingestion
    console.log(`[RestaurantIngestion] 🔄 No cached restaurants found, triggering ingestion for ${cityName}`);
    const result = await this.ingestRestaurantsForCity(cityId, cityName);
    
    if (result.success) {
      return await storage.getGooglePlacesByCity(cityId, 'restaurant');
    }

    // Return empty array if ingestion failed
    return [];
  }

  /**
   * Get cached restaurants for a specific cuisine, triggering ingestion if needed
   */
  async getRestaurantsByCuisine(
    cityId: number, 
    cityName: string, 
    cuisineType: string
  ): Promise<GooglePlacesCache[]> {
    console.log(`[RestaurantIngestion] 🍴 Getting ${cuisineType} restaurants for ${cityName}`);

    // Try to get from cache first
    const cached = await storage.getGooglePlacesByCuisine(cityId, cuisineType);
    
    if (cached.length > 0) {
      console.log(`[RestaurantIngestion] ✅ Found ${cached.length} cached ${cuisineType} restaurants for ${cityName}`);
      return cached;
    }

    // No cached data, trigger cuisine-specific ingestion
    console.log(`[RestaurantIngestion] 🔄 No cached ${cuisineType} restaurants found, triggering ingestion for ${cityName}`);
    const result = await this.ingestRestaurantsByCuisine(cityId, cityName, cuisineType);
    
    if (result.success) {
      return await storage.getGooglePlacesByCuisine(cityId, cuisineType);
    }

    // Return empty array if ingestion failed
    return [];
  }

  /**
   * Force refresh restaurants for a city (bypass cache)
   */
  async refreshRestaurantsForCity(cityId: number, cityName: string): Promise<RestaurantIngestionResult> {
    console.log(`[RestaurantIngestion] 🔄 Force refreshing restaurants for ${cityName}`);
    
    // Clear existing cache
    await storage.clearGooglePlacesCache(cityId, 'restaurant');
    
    // Perform fresh ingestion
    return await this.ingestRestaurantsForCity(cityId, cityName);
  }

  /**
   * Check if data was recently ingested (within 7 days)
   */
  private isRecentlyIngested(lastIngested?: Date | null): boolean {
    if (!lastIngested) return false;
    
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    
    return lastIngested > sevenDaysAgo;
  }

  /**
   * Get next refresh date (7 days from now)
   */
  private getNextRefreshDate(): Date {
    const nextRefresh = new Date();
    nextRefresh.setDate(nextRefresh.getDate() + 7);
    return nextRefresh;
  }

  /**
   * Get ingestion status for all cities
   */
  async getIngestionStatus(): Promise<any[]> {
    // Get all cities and their ingestion status
    const cities = await storage.getAllCities();
    const statuses = [];

    for (const city of cities) {
      const status = await storage.getCityIngestionStatus(city.id);
      statuses.push({
        cityId: city.id,
        cityName: city.name,
        restaurantsIngested: status?.restaurantsIngested || false,
        lastIngestedRestaurants: status?.lastIngestedRestaurants,
        restaurantCount: status?.restaurantCount || 0,
        needsRefresh: !this.isRecentlyIngested(status?.lastIngestedRestaurants)
      });
    }

    return statuses;
  }
}

export const restaurantIngestionService = RestaurantIngestionService.getInstance();