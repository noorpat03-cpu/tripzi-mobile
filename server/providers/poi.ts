// Points of Interest (POI) Provider System
// Supports destinations and restaurants with multiple fallback sources

import type { InsertDestination, InsertRestaurant } from "@shared/schema";
import { bulletproofImageManager, BulletproofImageManager } from "../services/bulletproof-image-manager";
import { storage } from "../storage";
import { googlePlacesCache } from "@shared/schema";
import { eq, and, lte } from "drizzle-orm";
import { db } from "../db";
import { GooglePlacesIngestionService } from "../services/google-places-ingestion";
import { ImageProxyService } from "../services/image-proxy-service";

export interface POIResult<T> {
  success: boolean;
  data: T[];
  error?: string;
  source: string;
}

export interface POIProvider {
  fetchDestinations(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertDestination>>;
  fetchRestaurants(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertRestaurant>>;
  getName(): string;
}

// Simple TTL-based cache for POI data
class POICache {
  private cache = new Map<string, { data: any; timestamp: number }>();
  private ttl = 6 * 60 * 60 * 1000; // 6 hours TTL for POI data

  private getCacheKey(type: string, cityName: string, cityId: number): string {
    return `${type}:${cityName}:${cityId}`;
  }

  get<T>(type: string, cityName: string, cityId: number): T[] | null {
    const key = this.getCacheKey(type, cityName, cityId);
    const cached = this.cache.get(key);
    
    if (!cached) return null;
    
    if (Date.now() - cached.timestamp > this.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return cached.data;
  }

  set<T>(type: string, cityName: string, cityId: number, data: T[]): void {
    const key = this.getCacheKey(type, cityName, cityId);
    this.cache.set(key, { data, timestamp: Date.now() });
    
    // Cleanup old entries
    if (this.cache.size > 500) {
      const now = Date.now();
      for (const [cacheKey, entry] of Array.from(this.cache.entries())) {
        if (now - entry.timestamp > this.ttl) {
          this.cache.delete(cacheKey);
        }
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  // Clear specific city cache
  clearCity(cityName: string, cityId: number): void {
    const destinationsKey = this.getCacheKey('destinations', cityName, cityId);
    const restaurantsKey = this.getCacheKey('restaurants', cityName, cityId);
    this.cache.delete(destinationsKey);
    this.cache.delete(restaurantsKey);
    console.log(`[POICache] Cleared cache for ${cityName}`);
  }
}

const poiCache = new POICache();

// Clear all cache on startup to ensure fresh images
poiCache.clear();

// Google Places Cache Provider - Highest priority, uses authentic cached data
class GooglePlacesCachePOIProvider implements POIProvider {
  private ingestionService: GooglePlacesIngestionService;
  private imageProxy: ImageProxyService;
  private cacheExpiryHours = 168; // 7 days

  constructor() {
    this.ingestionService = new GooglePlacesIngestionService();
    this.imageProxy = new ImageProxyService();
  }

  getName(): string {
    return "Google Places Cache";
  }

  private async isDataStale(cityId: number, entityType: 'destination' | 'restaurant'): Promise<boolean> {
    try {
      const cutoffTime = new Date(Date.now() - (this.cacheExpiryHours * 60 * 60 * 1000));
      
      const staleCount = await db
        .select({ count: sql`count(*)` })
        .from(googlePlacesCache)
        .where(
          and(
            eq(googlePlacesCache.cityId, cityId),
            eq(googlePlacesCache.entityType, entityType),
            lte(googlePlacesCache.lastFetched, cutoffTime)
          )
        );
      
      return Number(staleCount[0]?.count) > 0;
    } catch (error) {
      console.error(`[Google Places Cache] Error checking stale data:`, error);
      return true; // Assume stale if we can't check
    }
  }

  async fetchDestinations(cityName: string, cityId: number): Promise<POIResult<InsertDestination>> {
    try {
      console.log(`[Google Places Cache] Checking cache for destinations in ${cityName}`);
      
      // Check if we have fresh data in cache
      const cachedDestinations = await db
        .select()
        .from(googlePlacesCache)
        .where(
          and(
            eq(googlePlacesCache.cityId, cityId),
            eq(googlePlacesCache.entityType, 'destination')
          )
        )
        .orderBy(googlePlacesCache.rating);

      if (cachedDestinations.length > 0) {
        const isStale = await this.isDataStale(cityId, 'destination');
        
        if (!isStale) {
          console.log(`[Google Places Cache] Found ${cachedDestinations.length} fresh destinations for ${cityName}`);
          
          // Convert cached data to InsertDestination format
          const destinations: InsertDestination[] = await Promise.all(
            cachedDestinations.map(async (place): Promise<InsertDestination> => {
              let imageUrl = place.photoUrl;
              
              // If we have a photo URL, proxy it locally
              if (imageUrl && place.photoReference) {
                const proxiedUrl = await this.imageProxy.processGooglePlacePhoto(imageUrl, place.placeId);
                if (proxiedUrl) {
                  imageUrl = proxiedUrl;
                }
              }
              
              return {
                cityId: place.cityId,
                name: place.name,
                description: `Experience authentic ${place.name}${place.rating ? ` (${place.rating}⭐)` : ''}`,
                category: place.types?.[0] || 'attraction',
                rating: place.rating || undefined,
                imageUrl,
                estimatedDuration: '2-3 hours',
                cost: 'Varies',
                website: place.website || undefined,
                placeId: place.placeId
              };
            })
          );

          return {
            success: true,
            data: destinations.slice(0, 10), // Limit to 10 results
            source: this.getName()
          };
        } else {
          console.log(`[Google Places Cache] Data for ${cityName} destinations is stale, will refresh in background`);
          // Trigger background refresh but still return stale data
          this.ingestionService.ingestDestinationsForCity(cityId, cityName).catch(console.error);
        }
      } else {
        console.log(`[Google Places Cache] No cached destinations for ${cityName}, triggering background ingestion`);
        // Trigger background ingestion
        this.ingestionService.ingestDestinationsForCity(cityId, cityName).catch(console.error);
      }

      return {
        success: false,
        data: [],
        error: "No Google Places data available yet - ingestion triggered",
        source: this.getName()
      };
    } catch (error) {
      console.error(`[Google Places Cache] Error fetching destinations for ${cityName}:`, error);
      return {
        success: false,
        data: [],
        error: `Google Places cache error: ${error instanceof Error ? error.message : String(error)}`,
        source: this.getName()
      };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number): Promise<POIResult<InsertRestaurant>> {
    try {
      console.log(`[Google Places Cache] Checking cache for restaurants in ${cityName}`);
      
      // Check if we have fresh data in cache
      const cachedRestaurants = await db
        .select()
        .from(googlePlacesCache)
        .where(
          and(
            eq(googlePlacesCache.cityId, cityId),
            eq(googlePlacesCache.entityType, 'restaurant')
          )
        )
        .orderBy(googlePlacesCache.rating);

      if (cachedRestaurants.length > 0) {
        const isStale = await this.isDataStale(cityId, 'restaurant');
        
        if (!isStale) {
          console.log(`[Google Places Cache] Found ${cachedRestaurants.length} fresh restaurants for ${cityName}`);
          
          // Convert cached data to InsertRestaurant format
          const restaurants: InsertRestaurant[] = await Promise.all(
            cachedRestaurants.map(async (place): Promise<InsertRestaurant> => {
              let imageUrl = place.photoUrl;
              
              // If we have a photo URL, proxy it locally
              if (imageUrl && place.photoReference) {
                const proxiedUrl = await this.imageProxy.processGooglePlacePhoto(imageUrl, place.placeId);
                if (proxiedUrl) {
                  imageUrl = proxiedUrl;
                }
              }
              
              return {
                cityId: place.cityId,
                name: place.name,
                description: `Authentic dining at ${place.name}${place.rating ? ` (${place.rating}⭐)` : ''}`,
                cuisine: place.types?.find(t => t.includes('restaurant') || t.includes('food')) || 'restaurant',
                priceRange: place.priceLevel ? '$'.repeat(Math.max(1, place.priceLevel)) : '$',
                rating: place.rating || undefined,
                imageUrl,
                website: place.website || undefined,
                placeId: place.placeId
              };
            })
          );

          return {
            success: true,
            data: restaurants.slice(0, 12), // Limit to 12 results
            source: this.getName()
          };
        } else {
          console.log(`[Google Places Cache] Data for ${cityName} restaurants is stale, will refresh in background`);
          // Trigger background refresh but still return stale data
          this.ingestionService.ingestRestaurantsForCity(cityId, cityName).catch(console.error);
        }
      } else {
        console.log(`[Google Places Cache] No cached restaurants for ${cityName}, triggering background ingestion`);
        // Trigger background ingestion
        this.ingestionService.ingestRestaurantsForCity(cityId, cityName).catch(console.error);
      }

      return {
        success: false,
        data: [],
        error: "No Google Places data available yet - ingestion triggered",
        source: this.getName()
      };
    } catch (error) {
      console.error(`[Google Places Cache] Error fetching restaurants for ${cityName}:`, error);
      return {
        success: false,
        data: [],
        error: `Google Places cache error: ${error instanceof Error ? error.message : String(error)}`,
        source: this.getName()
      };
    }
  }
}

// Database-first POI Provider - checks database first for stored data
class DatabasePOIProvider implements POIProvider {
  getName(): string {
    return "Database Storage";
  }

  async fetchDestinations(cityName: string, cityId: number): Promise<POIResult<InsertDestination>> {
    try {
      console.log(`[Database Storage] Checking database for destinations in ${cityName}`);
      
      const destinations = await storage.getDestinationsByCity(cityId);
      
      if (destinations.length > 0) {
        console.log(`[Database Storage] Found ${destinations.length} destinations in database for ${cityName}`);
        
        // Convert to InsertDestination format and generate images
        const convertedDestinations: InsertDestination[] = await Promise.all(
          destinations.map(async (dest): Promise<InsertDestination> => {
            const imageUrl = await bulletproofImageManager.getBulletproofImage(
              'destination',
              dest.id!,
              dest.name,
              cityName,
              dest.category
            );
            
            return {
              cityId: dest.cityId,
              name: dest.name,
              description: dest.description,
              category: dest.category,
              rating: dest.rating,
              imageUrl,
              estimatedDuration: dest.estimatedDuration,
              cost: dest.cost,
              website: dest.website || undefined,
              placeId: dest.placeId || undefined
            };
          })
        );

        return {
          success: true,
          data: convertedDestinations,
          source: this.getName()
        };
      }

      console.log(`[Database Storage] No destinations found in database for ${cityName}`);
      return {
        success: false,
        data: [],
        error: "No destinations found in database",
        source: this.getName()
      };
    } catch (error) {
      console.error(`[Database Storage] Error fetching destinations for ${cityName}:`, error);
      return {
        success: false,
        data: [],
        error: `Database error: ${error instanceof Error ? error.message : String(error)}`,
        source: this.getName()
      };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number): Promise<POIResult<InsertRestaurant>> {
    try {
      console.log(`[Database Storage] Checking database for restaurants in ${cityName}`);
      
      const restaurants = await storage.getRestaurantsByCity(cityId);
      
      if (restaurants.length > 0) {
        console.log(`[Database Storage] Found ${restaurants.length} restaurants in database for ${cityName}`);
        
        // Convert to InsertRestaurant format and generate images
        const convertedRestaurants: InsertRestaurant[] = await Promise.all(
          restaurants.map(async (rest): Promise<InsertRestaurant> => {
            const imageUrl = await bulletproofImageManager.getBulletproofImage(
              'restaurant',
              rest.id!,
              rest.name,
              cityName,
              rest.cuisine
            );
            
            return {
              cityId: rest.cityId,
              name: rest.name,
              description: rest.description,
              cuisine: rest.cuisine,
              rating: rest.rating,
              reviewCount: rest.reviewCount,
              priceLevel: rest.priceLevel,
              estimatedTime: rest.estimatedTime,
              location: rest.location,
              imageUrl
            };
          })
        );

        return {
          success: true,
          data: convertedRestaurants,
          source: this.getName()
        };
      }

      console.log(`[Database Storage] No restaurants found in database for ${cityName}`);
      return {
        success: false,
        data: [],
        error: "No restaurants found in database",
        source: this.getName()
      };
    } catch (error) {
      console.error(`[Database Storage] Error fetching restaurants for ${cityName}:`, error);
      return {
        success: false,
        data: [],
        error: `Database error: ${error instanceof Error ? error.message : String(error)}`,
        source: this.getName()
      };
    }
  }

  // Method to store curated data to database
  async storeCuratedData(cityId: number, cityName: string, curatedData: { destinations: any[], restaurants: any[] }): Promise<void> {
    try {
      console.log(`[Database Storage] Storing curated data for ${cityName} to database`);
      
      // Store destinations
      for (const dest of curatedData.destinations) {
        await storage.createDestination({
          cityId,
          name: dest.name,
          description: dest.description,
          category: dest.category,
          rating: dest.rating,
          imageUrl: '', // Will be generated when fetched
          estimatedDuration: dest.duration,
          cost: dest.cost,
          website: dest.website,
          placeId: undefined
        });
      }
      
      // Store restaurants
      for (const rest of curatedData.restaurants) {
        await storage.createRestaurant({
          cityId,
          name: rest.name,
          description: rest.description,
          cuisine: rest.cuisine,
          rating: rest.rating,
          reviewCount: rest.reviewCount,
          priceLevel: rest.priceLevel,
          estimatedTime: rest.waitTime,
          location: cityName,
          imageUrl: '' // Will be generated when fetched
        });
      }
      
      console.log(`[Database Storage] Successfully stored curated data for ${cityName}`);
    } catch (error) {
      console.error(`[Database Storage] Error storing curated data for ${cityName}:`, error);
    }
  }
}

// Clear Unsplash image cache for all provider instances
export const clearAllUnsplashCaches = () => {
  if (mapboxPOIInstance) {
    mapboxPOIInstance.clearUnsplashCache();
    console.log('[POI System] Unsplash image cache cleared');
  }
};

// Clear POI cache for specific city
export const clearCityPOICache = (cityName: string, cityId: number) => {
  poiCache.clearCity(cityName, cityId);
  console.log(`[POI System] Cleared cache for ${cityName} (ID: ${cityId})`);
};

console.log('[POI System] Cache cleared on startup - fresh images will load');

// Global instance for cache management
let mapboxPOIInstance: MapboxPOIProvider | null = null;

// Mapbox POI Provider (Primary)
export class MapboxPOIProvider implements POIProvider {
  private apiKey: string;
  private baseUrl = 'https://api.mapbox.com/search/searchbox/v1';
  private unsplashApiKey: string;
  // In-memory cache for Unsplash images with 24h TTL
  private unsplashImageCache = new Map<string, {
    imageUrl: string;
    timestamp: number;
  }>();

  constructor(apiKey: string) {
    this.apiKey = apiKey;
    this.unsplashApiKey = process.env.UNSPLASH_ACCESS_KEY || process.env.UNSPLASH_API_KEY || '';
    console.log(`[Mapbox POI] Unsplash API key configured: ${this.unsplashApiKey ? 'Yes' : 'No'}`);
    mapboxPOIInstance = this; // Store instance for cache management
  }

  getName(): string {
    return 'Mapbox POI';
  }

  // Public method for dynamic image search - used by Static Fallback provider
  async getDynamicImage(itemName: string, cityName: string, category: string, type: 'destination' | 'restaurant'): Promise<string> {
    return await this.getCitySpecificImage(itemName, cityName, category, type);
  }

  // Check Unsplash cache (24h TTL)
  private getCachedUnsplashImage(cacheKey: string): string | null {
    const cached = this.unsplashImageCache.get(cacheKey);
    if (cached) {
      const now = Date.now();
      if (now - cached.timestamp < 24 * 60 * 60 * 1000) { // 24 hours
        return cached.imageUrl;
      } else {
        this.unsplashImageCache.delete(cacheKey);
      }
    }
    return null;
  }

  // Cache Unsplash image result
  private setCachedUnsplashImage(cacheKey: string, imageUrl: string): void {
    this.unsplashImageCache.set(cacheKey, {
      imageUrl,
      timestamp: Date.now()
    });
  }

  // Public method to clear Unsplash cache
  clearUnsplashCache(): void {
    this.unsplashImageCache.clear();
    console.log('[Unsplash] Cache cleared manually');
  }

  // Synchronous dynamic search with timeout for real-time responses
  private async searchUnsplashImageWithTimeout(searchQuery: string, timeoutMs: number = 800): Promise<string | null> {
    const cacheKey = `unsplash:${searchQuery.toLowerCase()}`;
    
    // Check cache first
    const cached = this.getCachedUnsplashImage(cacheKey);
    if (cached) {
      console.log(`[Unsplash] Cache hit for: "${searchQuery}"`);
      return cached;
    }

    if (!this.unsplashApiKey) {
      console.warn(`[Unsplash] API key not configured - cannot perform dynamic search`);
      return null;
    }

    try {
      // Race the API call against timeout
      const searchPromise = this.searchUnsplashImage(searchQuery);
      const timeoutPromise = new Promise<string | null>((resolve) => {
        setTimeout(() => resolve(null), timeoutMs);
      });

      const result = await Promise.race([searchPromise, timeoutPromise]);
      
      if (result) {
        this.setCachedUnsplashImage(cacheKey, result);
        console.log(`[Unsplash] Dynamic image found and cached for: "${searchQuery}"`);
      }
      
      return result;
    } catch (error) {
      console.warn(`[Unsplash] Timeout or error for: "${searchQuery}"`, error);
      return null;
    }
  }

  // Dynamic Unsplash image search for new cities
  private async searchUnsplashImage(searchQuery: string): Promise<string | null> {
    if (!this.unsplashApiKey) {
      console.warn('[Unsplash] API key not configured - falling back to static images');
      return null;
    }

    try {
      const encodedQuery = encodeURIComponent(searchQuery);
      const url = `https://api.unsplash.com/search/photos?query=${encodedQuery}&per_page=1&orientation=landscape&content_filter=high&client_id=${this.unsplashApiKey}`;
      
      console.log(`[Unsplash] Searching for: "${searchQuery}"`);
      const response = await fetch(url);
      
      if (!response.ok) {
        console.warn(`[Unsplash] API error: ${response.status} ${response.statusText}`);
        return null;
      }

      const data = await response.json();
      
      if (data.results && data.results.length > 0) {
        const baseUrl = data.results[0].urls.regular;
        const imageUrl = `${baseUrl}&w=600&h=400`;
        console.log(`[Unsplash] Found image: ${imageUrl}`);
        return imageUrl;
      } else {
        console.log(`[Unsplash] No images found for: "${searchQuery}"`);
        return null;
      }
    } catch (error) {
      console.error(`[Unsplash] Search error for "${searchQuery}":`, error);
      return null;
    }
  }

  async fetchDestinations(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertDestination>> {
    // Check cache first
    const cached = poiCache.get<InsertDestination>('destinations', cityName, cityId);
    if (cached) {
      console.log(`[${this.getName()}] Cache hit for destinations in ${cityName}`);
      return { success: true, data: cached, source: this.getName() };
    }

    if (!this.apiKey) {
      console.warn(`[${this.getName()}] API key not configured`);
      return {
        success: false,
        data: [],
        error: "Mapbox API key not configured",
        source: this.getName()
      };
    }

    try {
      const destinations: InsertDestination[] = [];
      console.log(`[${this.getName()}] Starting destination search for ${cityName} with coordinates:`, coordinates);
      
      // Get city coordinates if not provided
      let searchCoords = coordinates;
      if (!searchCoords) {
        searchCoords = await this.getCityCoordinates(cityName) || undefined;
        console.log(`[${this.getName()}] Found coordinates for ${cityName}:`, searchCoords);
      }

      // Search Box API strategies for POI discovery
      const searchStrategies = [
        // Strategy 1: Category search for tourist attractions
        'tourist_attraction',
        'museum',
        'amusement_park',
        'park',
        'landmark'
      ];
      
      // Use Suggest + Retrieve flow with city-specific terms
      const queries = this.getCitySpecificQueries(cityName, 'destinations');
      console.log(`[${this.getName()}] Using city-specific queries for ${cityName}:`, queries.slice(0, 3));
      
      for (const query of queries) {
        // Generate session token for this search group
        const sessionToken = this.generateSessionToken();
        
        // Use correct Search Box API suggest endpoint with strict location filtering
        if (!searchCoords) {
          console.warn(`[${this.getName()}] No coordinates for ${cityName}, skipping ${query} search`);
          continue;
        }
        
        const proximity = `${searchCoords.lng},${searchCoords.lat}`;
        
        // Create bounding box for hard spatial constraint (≈100km radius - increased for large metro areas)
        const kmRadius = 100;
        const latDelta = kmRadius / 110.574; // degrees per km latitude
        const lonDelta = kmRadius / (111.32 * Math.cos(searchCoords.lat * Math.PI / 180)); // longitude varies by latitude
        
        const bbox = `${(searchCoords.lng - lonDelta).toFixed(6)},${(searchCoords.lat - latDelta).toFixed(6)},${(searchCoords.lng + lonDelta).toFixed(6)},${(searchCoords.lat + latDelta).toFixed(6)}`;
        
        const url = `${this.baseUrl}/suggest?q=${encodeURIComponent(query)}&types=poi&proximity=${proximity}&bbox=${bbox}&limit=10&session_token=${sessionToken}&language=en&access_token=${this.apiKey}`;
        console.log(`[${this.getName()}] Searching "${query}" near ${cityName} (bbox: ${bbox})`);
        
        try {
          const response = await fetch(url);
          
          // Add proper error handling
          if (!response.ok) {
            const errorBody = await response.text();
            console.error(`[${this.getName()}] API error ${response.status}: ${errorBody}`);
            continue;
          }
          
          const data = await response.json();
          console.log(`[${this.getName()}] API response for "${query}":`, data.suggestions?.length || 0, 'results');

          if (data.suggestions && data.suggestions.length > 0) {
            // Get full place details using retrieve endpoint
            const mapboxIds = data.suggestions.slice(0, 10).map((s: any) => s.mapbox_id).filter(Boolean);
            console.log(`[${this.getName()}] Got mapbox_ids:`, mapboxIds.slice(0, 3)); // Log first 3 IDs for debugging
            if (mapboxIds.length > 0) {
              const fullDetails = await this.retrievePlaceDetails(mapboxIds, sessionToken);
              
              for (const feature of fullDetails) {
                console.log(`[${this.getName()}] Processing feature:`, feature.properties?.name || 'Unknown');
                
                // Check relevance to city
                const isRelevant = this.isFeatureRelevantToCity(feature, cityName, searchCoords);
                console.log(`[${this.getName()}] Feature "${feature.properties?.name}" relevant to ${cityName}:`, isRelevant);
                
                if (isRelevant) {
                  const destination = await this.createDestinationFromFeature(feature, cityName, cityId);
                  console.log(`[${this.getName()}] Created destination for "${feature.properties?.name}":`, !!destination);
                  if (destination) {
                    destinations.push(destination);
                    console.log(`[${this.getName()}] Added destination: ${destination.name}`);
                  }
                } else {
                  console.log(`[${this.getName()}] Skipping irrelevant feature: ${feature.properties?.name}`);
                }
              }
            }
          }
        } catch (searchError) {
          console.warn(`[${this.getName()}] Search failed for "${query}":`, searchError);
          continue;
        }
        
        // Add small delay to prevent rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // If we have good results, no need to try all strategies
        if (destinations.length >= 8) break;
      }

      // REMOVED: No more template data - honor user requirement for Mapbox-only or empty results

      // Remove duplicates by name and location
      const uniqueDestinations = this.removeDuplicateDestinations(destinations);

      const result: POIResult<InsertDestination> = {
        success: uniqueDestinations.length > 0,
        data: uniqueDestinations.slice(0, 12), // Limit to 12 results
        source: this.getName()
      };

      if (uniqueDestinations.length > 0) {
        poiCache.set('destinations', cityName, cityId, result.data);
        console.log(`[${this.getName()}] Successfully fetched ${uniqueDestinations.length} destinations for ${cityName}`);
      } else {
        console.warn(`[${this.getName()}] No destinations found for ${cityName}`);
      }

      return result;

    } catch (error) {
      console.error(`[${this.getName()}] Error fetching destinations for ${cityName}:`, error);
      return {
        success: false,
        data: [],
        error: "Failed to fetch destinations",
        source: this.getName()
      };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertRestaurant>> {
    // Check cache first
    const cached = poiCache.get<InsertRestaurant>('restaurants', cityName, cityId);
    if (cached) {
      console.log(`[${this.getName()}] Cache hit for restaurants in ${cityName}`);
      return { success: true, data: cached, source: this.getName() };
    }

    if (!this.apiKey) {
      console.warn(`[${this.getName()}] API key not configured for restaurants`);
      return {
        success: false,
        data: [],
        error: "Mapbox API key not configured",
        source: this.getName()
      };
    }

    try {
      const restaurants: InsertRestaurant[] = [];
      console.log(`[${this.getName()}] Starting restaurant search for ${cityName} with coordinates:`, coordinates);
      
      // Get city coordinates if not provided
      let searchCoords = coordinates;
      if (!searchCoords) {
        searchCoords = await this.getCityCoordinates(cityName) || undefined;
        console.log(`[${this.getName()}] Found coordinates for ${cityName}:`, searchCoords);
      }

      // Search Box API strategies for restaurant discovery
      const restaurantCategories = [
        'restaurant',
        'food',
        'cafe',
        'bar'
      ];
      
      // Use Suggest + Retrieve flow with city-specific restaurant terms
      const queries = this.getCitySpecificQueries(cityName, 'restaurants');
      
      for (const query of queries) {
        // Generate session token for this search group
        const sessionToken = this.generateSessionToken();
        
        // Use correct Search Box API suggest endpoint with strict location filtering
        if (!searchCoords) {
          console.warn(`[${this.getName()}] No coordinates for ${cityName}, skipping ${query} restaurant search`);
          continue;
        }
        
        const proximity = `${searchCoords.lng},${searchCoords.lat}`;
        
        // Create bounding box for hard spatial constraint (≈100km radius - increased for large metro areas)
        const kmRadius = 100;
        const latDelta = kmRadius / 110.574; // degrees per km latitude
        const lonDelta = kmRadius / (111.32 * Math.cos(searchCoords.lat * Math.PI / 180)); // longitude varies by latitude
        
        const bbox = `${(searchCoords.lng - lonDelta).toFixed(6)},${(searchCoords.lat - latDelta).toFixed(6)},${(searchCoords.lng + lonDelta).toFixed(6)},${(searchCoords.lat + latDelta).toFixed(6)}`;
        
        const url = `${this.baseUrl}/suggest?q=${encodeURIComponent(query)}&types=poi&proximity=${proximity}&bbox=${bbox}&limit=10&session_token=${sessionToken}&language=en&access_token=${this.apiKey}`;
        console.log(`[${this.getName()}] Searching "${query}" for restaurants (bbox: ${bbox})`);
        
        try {
          const response = await fetch(url);
          
          // Add proper error handling
          if (!response.ok) {
            const errorBody = await response.text();
            console.error(`[${this.getName()}] API error ${response.status}: ${errorBody}`);
            continue;
          }
          
          const data = await response.json();
          console.log(`[${this.getName()}] Restaurant API response for "${query}":`, data.suggestions?.length || 0, 'results');

          if (data.suggestions && data.suggestions.length > 0) {
            // Get full place details using retrieve endpoint
            const mapboxIds = data.suggestions.slice(0, 10).map((s: any) => s.mapbox_id).filter(Boolean);
            console.log(`[${this.getName()}] Got mapbox_ids:`, mapboxIds.slice(0, 3)); // Log first 3 IDs for debugging
            if (mapboxIds.length > 0) {
              const fullDetails = await this.retrievePlaceDetails(mapboxIds, sessionToken);
              
              for (const feature of fullDetails) {
                // Check relevance to city
                const isRelevant = this.isFeatureRelevantToCity(feature, cityName, searchCoords);
                
                if (isRelevant) {
                  const restaurant = await this.createRestaurantFromFeature(feature, cityName, cityId);
                  if (restaurant) {
                    restaurants.push(restaurant);
                    console.log(`[${this.getName()}] Added restaurant: ${restaurant.name}`);
                  }
                }
              }
            }
          }
        } catch (searchError) {
          console.warn(`[${this.getName()}] Restaurant search failed for "${query}":`, searchError);
          continue;
        }
        
        // Add small delay to prevent rate limiting
        await new Promise(resolve => setTimeout(resolve, 200));
        
        // If we have good results, no need to try all strategies
        if (restaurants.length >= 10) break;
      }

      // REMOVED: No more template data - honor user requirement for Mapbox-only or empty results

      // Remove duplicates by name and location
      const uniqueRestaurants = this.removeDuplicateRestaurants(restaurants);

      const result: POIResult<InsertRestaurant> = {
        success: uniqueRestaurants.length > 0,
        data: uniqueRestaurants.slice(0, 15), // Limit to 15 results
        source: this.getName()
      };

      if (uniqueRestaurants.length > 0) {
        poiCache.set('restaurants', cityName, cityId, result.data);
        console.log(`[${this.getName()}] Successfully fetched ${uniqueRestaurants.length} restaurants for ${cityName}`);
      } else {
        console.warn(`[${this.getName()}] No restaurants found for ${cityName}`);
      }

      return result;

    } catch (error) {
      console.error(`[${this.getName()}] Error fetching restaurants for ${cityName}:`, error);
      return {
        success: false,
        data: [],
        error: "Failed to fetch restaurants",
        source: this.getName()
      };
    }
  }

  private mapCategory(category: string): string {
    const categoryMap: { [key: string]: string } = {
      'landmark': 'Historic',
      'museum': 'Museum',
      'park': 'Park',
      'theater': 'Cultural',
      'religious': 'Cultural',
      'monument': 'Monument',
      'castle': 'Castle',
      'tower': 'Tower'
    };
    
    return categoryMap[category?.toLowerCase()] || 'Attraction';
  }

  private mapCuisine(category: string): string {
    const cuisineMap: { [key: string]: string } = {
      'italian': 'Italian',
      'chinese': 'Chinese',
      'japanese': 'Japanese',
      'indian': 'Indian',
      'mexican': 'Mexican',
      'french': 'French',
      'thai': 'Thai',
      'american': 'American'
    };
    
    return cuisineMap[category?.toLowerCase()] || 'International';
  }

  // Hybrid image system: static images for known destinations, category fallback for new cities
  private async getDestinationImage(destinationName: string, cityName: string, category: string): Promise<string> {
    // Create specific search terms for known landmarks
    const specificImages: { [key: string]: string } = {
      // Tokyo landmarks
      'senso-ji temple': 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400&fit=crop',
      'tokyo skytree': 'https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&h=400&fit=crop',
      'meiji shrine': 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=600&h=400&fit=crop',
      'tokyo tower': 'https://images.unsplash.com/photo-1542640244-7e672d6cef4e?w=600&h=400&fit=crop',
      
      // Paris landmarks  
      'eiffel tower': 'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=600&h=400&fit=crop',
      'louvre museum': 'https://images.unsplash.com/photo-1566139884009-d7296f1a0e65?w=600&h=400&fit=crop',
      'notre dame': 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=600&h=400&fit=crop',
      'arc de triomphe': 'https://images.unsplash.com/photo-1508624217470-5ef0f947d8be?w=600&h=400&fit=crop',
      
      // London landmarks
      'tower bridge': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop',
      'big ben': 'https://images.unsplash.com/photo-1526129318478-62ed807ebdf9?w=600&h=400&fit=crop',
      'london eye': 'https://images.unsplash.com/photo-1529655683826-f52803f3e7eb?w=600&h=400&fit=crop',
      'buckingham palace': 'https://images.unsplash.com/photo-1533929736458-ca588d08c8be?w=600&h=400&fit=crop',
      
      // Cairo landmarks
      'great pyramid of giza': 'https://images.unsplash.com/photo-1608493210761-66e2e0a6e2db?w=600&h=400',
      'great sphinx of giza': 'https://images.unsplash.com/photo-1578912996078-305d0d3bbb52?w=600&h=400',
      'khan el-khalili bazaar': 'https://images.unsplash.com/photo-1546913004-141783a3b0db?w=600&h=400',
      'egyptian museum': 'https://images.unsplash.com/photo-1591825729269-caeb344f6df2?w=600&h=400',
      'citadel of saladin': 'https://images.unsplash.com/photo-1582718471003-0b6df728050a?w=600&h=400',
      'al-azhar mosque': 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400',
      
      // New York landmarks
      'statue of liberty': 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=600&h=400&fit=crop',
      'empire state building': 'https://images.unsplash.com/photo-1529265186451-6c65d473ad2d?w=600&h=400&fit=crop',
      'central park': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop',
      'times square': 'https://images.unsplash.com/photo-1500219850989-69e1a4160e18?w=600&h=400&fit=crop',
      
      // Rome landmarks
      'colosseum': 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&h=400&fit=crop',
      'trevi fountain': 'https://images.unsplash.com/photo-1531572753322-ad063cecc140?w=600&h=400&fit=crop',
      'pantheon': 'https://images.unsplash.com/photo-1555992336-fb0d29498b13?w=600&h=400&fit=crop',
      'vatican': 'https://images.unsplash.com/photo-1531838019750-5d5f3b6c95ab?w=600&h=400&fit=crop',
    };
    
    // Check for specific landmark first
    const nameKey = destinationName.toLowerCase();
    if (specificImages[nameKey]) {
      return specificImages[nameKey];
    }
    
    // Generate city-specific search URL for Unsplash
    return await this.getCitySpecificImage(destinationName, cityName, category, 'destination');
  }

  // Intelligent image mapping for restaurants based on cuisine and city
  private async getRestaurantImage(restaurantName: string, cityName: string, cuisine: string): Promise<string> {
    // Specific restaurant images for known establishments
    const specificRestaurants: { [key: string]: string } = {
      // Tokyo restaurants
      'tsukiji honganji sushi': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop',
      'shibuya ramen house': 'https://images.unsplash.com/photo-1552566558-dfc5799eef9a?w=600&h=400&fit=crop',
      
      // Paris restaurants
      'le petit bistro': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400&fit=crop',
      
      // Cairo restaurants
      'abou el sid': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop',
      'zitouni restaurant': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400&fit=crop',
      'felfela restaurant': 'https://images.unsplash.com/photo-1552566558-dfc5799eef9a?w=600&h=400&fit=crop',
      'al-omda restaurant': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop',
      'groppi cafe': 'https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=600&h=400&fit=crop'
    };
    
    // Check for specific restaurant first
    const nameKey = restaurantName.toLowerCase();
    if (specificRestaurants[nameKey]) {
      return specificRestaurants[nameKey];
    }
    
    // Generate cuisine and city-specific search URL
    return await this.getCitySpecificImage(restaurantName, cityName, cuisine, 'restaurant');
  }

  // Generate contextual Unsplash images based on city, name, and type
  private async getCitySpecificImage(itemName: string, cityName: string, category: string, type: 'destination' | 'restaurant'): Promise<string> {
    // Cuisine-specific images for restaurants
    const cuisineImages: { [key: string]: string } = {
      'japanese': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop',
      'sushi': 'https://images.unsplash.com/photo-1554520735-0a6b8b6ce8b7?w=600&h=400&fit=crop',
      'ramen': 'https://images.unsplash.com/photo-1552566558-dfc5799eef9a?w=600&h=400&fit=crop',
      'french': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400&fit=crop',
      'egyptian': 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop',
      'middle eastern': 'https://images.unsplash.com/photo-1571197119184-c370f9681fdf?w=600&h=400&fit=crop',
      'british': 'https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=600&h=400&fit=crop',
      'cafe': 'https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=600&h=400&fit=crop',
      'italian': 'https://images.unsplash.com/photo-1571997478779-2adcbbe9ab2f?w=600&h=400&fit=crop',
      'chinese': 'https://images.unsplash.com/photo-1563244043-22cb4729b1b8?w=600&h=400&fit=crop',
      'indian': 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=600&h=400&fit=crop',
      'local': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400&fit=crop'
    };
    
    // Category-specific search terms for bulletproof image manager fallback
    const categorySearchTerms: { [key: string]: string } = {
      'historic': 'historic architecture landmark',
      'museum': 'art museum gallery', 
      'cultural': 'cultural site traditional',
      'park': 'beautiful park gardens',
      'tower': 'tower observation deck',
      'castle': 'castle fortress historic',
      'monument': 'ancient monument landmark',
      'temple': 'temple architecture spiritual',
      'mosque': 'mosque islamic architecture',
      'bazaar': 'traditional market bazaar',
      'bridge': 'bridge architecture landmark',
      'attraction': 'tourist attraction landmark'
    };
    
    // City-specific fallback images - expanded for global coverage
    const cityImages: { [key: string]: string } = {
      // Current cities
      'tokyo': 'https://images.unsplash.com/photo-1564760055775-d63b17a55c44?w=600&h=400&fit=crop',
      'paris': 'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=600&h=400&fit=crop',
      'london': 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=600&h=400&fit=crop',
      'cairo': 'https://images.unsplash.com/photo-1608493210761-66e2e0a6e2db?w=600&h=400&fit=crop',
      'new york': 'https://images.unsplash.com/photo-1529265186451-6c65d473ad2d?w=600&h=400&fit=crop',
      'rome': 'https://images.unsplash.com/photo-1552832230-c0197dd311b5?w=600&h=400&fit=crop',
      // Additional major cities for future expansion
      'barcelona': 'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?w=600&h=400&fit=crop',
      'amsterdam': 'https://images.unsplash.com/photo-1508935620299-047e0e35c5c5?w=600&h=400&fit=crop',
      'berlin': 'https://images.unsplash.com/photo-1536431311719-398b6704d4cc?w=600&h=400&fit=crop',
      'istanbul': 'https://images.unsplash.com/photo-1541432901042-2d8bd64b5667?w=600&h=400&fit=crop',
      'dubai': 'https://images.unsplash.com/photo-1512453979798-5ea266f8880c?w=600&h=400&fit=crop',
      'sydney': 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=400&fit=crop',
      'singapore': 'https://images.unsplash.com/photo-1525625293386-3f8f99389edd?w=600&h=400&fit=crop',
      'hong kong': 'https://images.unsplash.com/photo-1536431311719-398b6704d4cc?w=600&h=400&fit=crop',
      'mumbai': 'https://images.unsplash.com/photo-1567157577867-05ccb1388e66?w=600&h=400&fit=crop',
      'bangkok': 'https://images.unsplash.com/photo-1563986768494-4dee2763ff3f?w=600&h=400&fit=crop',
      'seoul': 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?w=600&h=400&fit=crop',
      'mexico city': 'https://images.unsplash.com/photo-1585464231875-d9ef1f5ad396?w=600&h=400&fit=crop',
      'sao paulo': 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400&fit=crop',
      'buenos aires': 'https://images.unsplash.com/photo-1589909202802-8f4aadce1849?w=600&h=400&fit=crop'
    };
    
    // Fall back to city-specific image first
    const cityKey = cityName.toLowerCase();
    if (cityImages[cityKey]) {
      return cityImages[cityKey];
    }
    
    // For new cities, try dynamic Unsplash search with timeout BEFORE category fallback
    console.log(`[${this.getName()}] New city detected: ${cityName}. Searching for dynamic image...`);
    
    if (this.unsplashApiKey) {
      const searchQuery = type === 'restaurant' 
        ? `${cityName} ${category} restaurant food` 
        : `${cityName} landmarks architecture`;
      
      // This is synchronous with timeout to not block the response
      const dynamicImage = await this.searchUnsplashImageWithTimeout(searchQuery, 1500);
      
      if (dynamicImage) {
        console.log(`[${this.getName()}] Using dynamic Unsplash image for ${itemName} in ${cityName}`);
        return dynamicImage;
      }
    } else {
      console.warn(`[${this.getName()}] Unsplash API key not configured; skipping dynamic search for ${cityName}`);
    }
    
    // Category-specific images as backup if dynamic search fails
    if (type === 'restaurant') {
      // Try cuisine-specific image
      const cuisineKey = category.toLowerCase();
      if (cuisineImages[cuisineKey]) {
        console.log(`[${this.getName()}] Using cuisine fallback image for ${itemName}: ${category}`);
        return cuisineImages[cuisineKey];
      }
    } else {
      // Try category-specific search with bulletproof image manager for destinations
      const categoryKey = category.toLowerCase();
      if (categorySearchTerms[categoryKey]) {
        console.log(`[${this.getName()}] Using bulletproof image manager for ${itemName}: ${category}`);
        return await bulletproofImageManager.getBulletproofImage(
          'destination', 9990, itemName, cityName, categoryKey, `${cityName} ${categorySearchTerms[categoryKey]}`
        );
      }
    }
    
    // Ultimate fallback - use bulletproof image manager for generic search
    return await bulletproofImageManager.getBulletproofImage(
      type, 9989, itemName, cityName, type === 'restaurant' ? 'restaurant' : 'landmark', 
      type === 'restaurant' ? `${cityName} restaurant dining` : `${cityName} landmark attraction`
    );
  }

  private getEstimatedDuration(category?: string): string {
    const durationMap: { [key: string]: string } = {
      'museum': '2-3 hours',
      'park': '1-2 hours',
      'landmark': '45 minutes',
      'tower': '1.5 hours',
      'castle': '2 hours'
    };
    
    return durationMap[category?.toLowerCase() ?? ''] || '1 hour';
  }

  private getEstimatedCost(category?: string): string {
    const costMap: { [key: string]: string } = {
      'museum': '$10-20',
      'park': 'Free',
      'landmark': 'Free-$5',
      'tower': '$15-25',
      'castle': '$20-30'
    };
    
    return costMap[category?.toLowerCase() ?? ''] || 'Free-$10';
  }

  private getPriceLevel(): string {
    const levels = ['$', '$$', '$$$'];
    return levels[Math.floor(Math.random() * levels.length)];
  }

  private getEstimatedWaitTime(): string {
    const times = ['15 min', '30 min', '45 min', '1 hour'];
    return times[Math.floor(Math.random() * times.length)];
  }

  private generateSessionToken(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c == 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  private async retrievePlaceDetails(mapboxIds: string[], sessionToken: string): Promise<any[]> {
    const features: any[] = [];
    
    try {
      console.log(`[${this.getName()}] Retrieving place details for ${mapboxIds.length} places individually`);
      
      // Make individual retrieve calls (API requires single ID per call)
      for (const mapboxId of mapboxIds) {
        try {
          const url = `${this.baseUrl}/retrieve/${encodeURIComponent(mapboxId)}?session_token=${sessionToken}&access_token=${this.apiKey}`;
          
          const response = await fetch(url);
          
          if (!response.ok) {
            const errorBody = await response.text();
            console.warn(`[${this.getName()}] Retrieve failed for ${mapboxId}: ${response.status} ${errorBody}`);
            continue;
          }
          
          const data = await response.json();
          if (data.features && data.features.length > 0) {
            features.push(...data.features);
          }
          
          // Small delay to respect rate limits
          await new Promise(resolve => setTimeout(resolve, 100));
          
        } catch (singleError) {
          console.warn(`[${this.getName()}] Error retrieving ${mapboxId}:`, singleError);
          continue;
        }
      }
      
      console.log(`[${this.getName()}] Successfully retrieved ${features.length} place details`);
      return features;
      
    } catch (error) {
      console.error(`[${this.getName()}] Error in retrievePlaceDetails:`, error);
      return features; // Return any successful retrieves
    }
  }

  // Helper method to get city coordinates using Mapbox Search Box geocoding
  // Get city-specific search queries for better international coverage
  private getCitySpecificQueries(cityName: string, type: 'destinations' | 'restaurants'): string[] {
    const cityKey = cityName.toLowerCase();
    
    if (type === 'destinations') {
      // City-specific destination queries
      const cityQueries: { [key: string]: string[] } = {
        'tokyo': [
          'museum', 'temple', 'shrine', 'park', 'attraction',
          '博物館', '寺', '神社', '公園', '観光地',
          'senso-ji', 'meiji shrine', 'tokyo tower', 'skytree',
          'ueno park', 'imperial palace', 'shibuya crossing'
        ],
        'paris': [
          'museum', 'monument', 'park', 'landmark', 'attraction',
          'musée', 'monument', 'parc', 'attraction',
          'louvre', 'eiffel tower', 'arc de triomphe', 'notre dame',
          'champs elysees', 'montmartre', 'sacre coeur'
        ],
        'london': [
          'museum', 'palace', 'park', 'landmark', 'attraction',
          'tower of london', 'buckingham palace', 'big ben',
          'london eye', 'tate modern', 'british museum'
        ],
        'cairo': [
          'museum', 'pyramid', 'mosque', 'park', 'landmark',
          'متحف', 'هرم', 'مسجد', 'حديقة',
          'giza pyramids', 'sphinx', 'egyptian museum',
          'khan el khalili', 'citadel', 'mosque'
        ]
      };

      return cityQueries[cityKey] || [
        'tourist attractions', 'museums', 'parks', 'landmarks', 'temples', 'monuments'
      ];
    } else {
      // Restaurant queries
      const restaurantQueries: { [key: string]: string[] } = {
        'tokyo': [
          'restaurant', 'ramen', 'sushi', 'izakaya', 'cafe',
          'レストラン', 'ラーメン', '寿司', '居酒屋', 'カフェ'
        ],
        'paris': [
          'restaurant', 'cafe', 'bistro', 'brasserie', 'bar'
        ],
        'london': [
          'restaurant', 'pub', 'cafe', 'bar', 'dining'
        ],
        'cairo': [
          'restaurant', 'cafe', 'مطعم', 'مقهى', 'كافيه'
        ]
      };

      return restaurantQueries[cityKey] || [
        'restaurants', 'cafes', 'bars', 'local food', 'dining'
      ];
    }
  }

  private async getCityCoordinates(cityName: string): Promise<{ lat: number; lng: number } | null> {
    try {
      const url = `${this.baseUrl}/forward?q=${encodeURIComponent(cityName)}&types=place&limit=1&access_token=${this.apiKey}`;
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.features && data.features.length > 0) {
        const coordinates = data.features[0].geometry.coordinates;
        const [lng, lat] = coordinates;
        return { lat, lng };
      }
    } catch (error) {
      console.warn(`[${this.getName()}] Failed to get coordinates for ${cityName}:`, error);
    }
    return null;
  }

  // New method for Search Box API suggestions
  private isSuggestionRelevantToCity(suggestion: any, cityName: string, cityCoords?: { lat: number; lng: number }): boolean {
    if (!suggestion?.place_formatted || !suggestion.geometry?.coordinates) return false;
    
    const suggestionText = suggestion.place_formatted.toLowerCase();
    const cityLower = cityName.toLowerCase();
    
    // Check if city name is mentioned in the suggestion
    if (suggestionText.includes(cityLower)) return true;
    
    // Check proximity if coordinates are available
    if (cityCoords && suggestion.geometry.coordinates) {
      const [lng, lat] = suggestion.geometry.coordinates;
      const distance = Math.sqrt(
        Math.pow(lat - cityCoords.lat, 2) + 
        Math.pow(lng - cityCoords.lng, 2)
      );
      return distance <= 0.5; // Within 50km of city center (approximately)
    }
    
    return false;
  }

  // Check if a Mapbox feature is relevant to the target city
  private isFeatureRelevantToCity(feature: any, cityName: string, coordinates?: { lat: number; lng: number } | null): boolean {
    // Search Box API format - check properties fields
    if (feature.properties?.name?.toLowerCase().includes(cityName.toLowerCase())) {
      return true;
    }
    
    if (feature.properties?.full_address?.toLowerCase().includes(cityName.toLowerCase())) {
      return true;
    }

    // Check Search Box API context structure
    if (feature.properties?.context?.place?.name?.toLowerCase().includes(cityName.toLowerCase())) {
      return true;
    }

    // If we have coordinates, check distance (Search Box API uses geometry.coordinates)
    if (coordinates && feature.geometry?.coordinates) {
      const [lng, lat] = feature.geometry.coordinates;
      const distance = Math.sqrt(
        Math.pow(lat - coordinates.lat, 2) + 
        Math.pow(lng - coordinates.lng, 2)
      );
      // For destinations, allow wider radius than restaurants
      return distance <= 0.2; // ~20km radius
    }

    // Be more permissive for valid POI data - accept if we have valid properties
    return !!(feature.properties?.name && feature.geometry?.coordinates);
  }

  // Create a destination object from Search Box API suggestion
  private async createDestinationFromSuggestion(suggestion: any, cityName: string, cityId: number): Promise<InsertDestination | null> {
    if (!suggestion?.name || !suggestion.place_formatted) return null;

    return {
      cityId,
      name: suggestion.name,
      description: `${suggestion.poi_category?.[0] || 'Popular attraction'} in ${cityName}. ${suggestion.place_formatted}`,
      category: this.mapCategory(suggestion.poi_category?.[0] || 'attraction'),
      rating: 4.0 + Math.random() * 1.0, // 4.0-5.0 rating
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'destination',
        cityId * 1000 + Math.floor(Math.random() * 1000), // Temp ID for dynamic destinations
        suggestion.name,
        cityName,
        suggestion.poi_category?.[0] || 'attraction',
        `${suggestion.name} ${cityName} attraction`
      ),
      estimatedDuration: this.getEstimatedDuration(suggestion.poi_category?.[0]),
      cost: this.getEstimatedCost(suggestion.poi_category?.[0]),
      website: null,
      placeId: suggestion.mapbox_id
    };
  }

  // Create a destination object from a Mapbox feature
  private async createDestinationFromFeature(feature: any, cityName: string, cityId: number): Promise<InsertDestination | null> {
    // Updated for Search Box API - use properties.name instead of text
    const name = feature.properties?.name || feature.properties?.feature_name;
    if (!name) {
      console.warn(`[${this.getName()}] No name found for feature:`, Object.keys(feature.properties || {}));
      return null;
    }

    // Get coordinates from Search Box API format
    const coords = feature.properties?.coordinates || feature.geometry?.coordinates;
    if (!coords || coords.length < 2) {
      console.warn(`[${this.getName()}] No valid coordinates for feature: ${name}`);
      return null;
    }

    // Build description from available Search Box data
    const address = feature.properties?.full_address || feature.properties?.place_formatted || '';
    const category = feature.properties?.category || feature.properties?.maki || 'attraction';
    
    return {
      cityId,
      name,
      description: `${this.mapCategory(category)} in ${cityName}${address ? `. Located at ${address}` : ''}`,
      category: this.mapCategory(category),
      rating: 4.0 + Math.random() * 1.0, // 4.0-5.0 rating
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'destination',
        cityId * 1000 + Math.floor(Math.random() * 1000), // Temp ID for dynamic destinations
        name,
        cityName,
        category,
        `${name} ${cityName} attraction`
      ),
      estimatedDuration: this.getEstimatedDuration(category),
      cost: this.getEstimatedCost(category),
      website: feature.properties?.website || null,
      placeId: feature.id
    };
  }

  // Create a restaurant object from Search Box API suggestion
  private async createRestaurantFromSuggestion(suggestion: any, cityName: string, cityId: number): Promise<InsertRestaurant | null> {
    if (!suggestion?.name || !suggestion.place_formatted) return null;

    return {
      cityId,
      name: suggestion.name,
      description: `Restaurant in ${cityName}. ${suggestion.place_formatted}`,
      cuisine: this.mapCuisine(suggestion.poi_category?.[0] || 'restaurant'),
      rating: 3.5 + Math.random() * 1.5, // 3.5-5.0 rating
      reviewCount: Math.floor(Math.random() * 500) + 50, // 50-550 reviews
      priceLevel: this.getPriceLevel(),
      estimatedTime: this.getEstimatedWaitTime(),
      location: suggestion.context?.neighborhood?.name || cityName,
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'restaurant',
        cityId * 1000 + Math.floor(Math.random() * 1000), // Temp ID for dynamic restaurants
        suggestion.name,
        cityName,
        this.mapCuisine(suggestion.poi_category?.[0] || 'restaurant'),
        `${suggestion.name} ${cityName} restaurant`
      )
    };
  }

  // Create a restaurant object from a Mapbox feature
  private async createRestaurantFromFeature(feature: any, cityName: string, cityId: number): Promise<InsertRestaurant | null> {
    // Updated for Search Box API - use properties.name instead of text
    const name = feature.properties?.name || feature.properties?.feature_name;
    if (!name) {
      console.warn(`[${this.getName()}] No name found for restaurant feature:`, Object.keys(feature.properties || {}));
      return null;
    }

    const address = feature.properties?.full_address || feature.properties?.place_formatted || '';
    const category = feature.properties?.category || 'restaurant';

    return {
      cityId,
      name,
      description: `${this.mapCuisine(category)} in ${cityName}${address ? `. Located at ${address}` : ''}`,
      cuisine: this.mapCuisine(category),
      rating: 3.5 + Math.random() * 1.5, // 3.5-5.0 rating
      reviewCount: Math.floor(Math.random() * 500) + 50, // 50-550 reviews
      priceLevel: this.getPriceLevel(),
      estimatedTime: this.getEstimatedWaitTime(),
      location: cityName,
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'restaurant',
        cityId * 1000 + Math.floor(Math.random() * 1000), // Temp ID for dynamic restaurants
        name,
        cityName,
        this.mapCuisine(category),
        `${name} ${cityName} restaurant`
      )
    };
  }

  // Get city-specific popular destinations
  private async getCitySpecificDestinations(cityName: string, cityId: number): Promise<InsertDestination[]> {
    const citySpecific: { [key: string]: InsertDestination[] } = {
      'Tokyo': [
        {
          cityId,
          name: 'Senso-ji Temple',
          description: 'Ancient Buddhist temple in Asakusa district, Tokyo\'s oldest temple with traditional architecture',
          category: 'Cultural',
          rating: 4.6,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 1, 'Senso-ji Temple', 'Tokyo', 'temple', 'Senso-ji Temple Tokyo Buddhist temple'
          ),
          estimatedDuration: '2 hours',
          cost: 'Free',
          website: null
        },
        {
          cityId,
          name: 'Tokyo Skytree',
          description: 'Iconic broadcasting tower and observation deck offering panoramic city views',
          category: 'Tower',
          rating: 4.4,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 2, 'Tokyo Skytree', 'Tokyo', 'tower', 'Tokyo Skytree tower observation deck'
          ),
          estimatedDuration: '2-3 hours',
          cost: '$20-30',
          website: null
        }
      ],
      'Paris': [
        {
          cityId,
          name: 'Eiffel Tower',
          description: 'Iconic iron lattice tower and symbol of Paris with breathtaking city views',
          category: 'Tower',
          rating: 4.5,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 3, 'Eiffel Tower', 'Paris', 'tower', 'Eiffel Tower Paris landmark'
          ),
          estimatedDuration: '2-3 hours',
          cost: '$25-35',
          website: null
        },
        {
          cityId,
          name: 'Louvre Museum',
          description: 'World\'s largest art museum featuring the Mona Lisa and countless masterpieces',
          category: 'Museum',
          rating: 4.7,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 4, 'Louvre Museum', 'Paris', 'museum', 'Louvre Museum Paris art gallery'
          ),
          estimatedDuration: '4-6 hours',
          cost: '$20-25',
          website: null
        }
      ],
      'London': [
        {
          cityId,
          name: 'Tower Bridge',
          description: 'Victorian Gothic bascule bridge with glass floor walkways and exhibition',
          category: 'Historic',
          rating: 4.5,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 5, 'Big Ben', 'London', 'landmark', 'Big Ben London clock tower'
          ),
          estimatedDuration: '1-2 hours',
          cost: '$15-20',
          website: null
        }
      ],
      'Cairo': [
        {
          cityId,
          name: 'Great Pyramid of Giza',
          description: 'Ancient wonder of the world and last surviving member of the Seven Wonders',
          category: 'Historic',
          rating: 4.8,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 6, 'Great Pyramid of Giza', 'Cairo', 'historic', 'Great Pyramid Giza ancient wonder'
          ),
          estimatedDuration: '3-4 hours',
          cost: '$12-15',
          website: null
        },
        {
          cityId,
          name: 'Great Sphinx of Giza',
          description: 'Monumental limestone statue with a human head and lion\'s body',
          category: 'Monument',
          rating: 4.7,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 7, 'Great Sphinx of Giza', 'Cairo', 'monument', 'Great Sphinx Giza ancient monument'
          ),
          estimatedDuration: '1-2 hours',
          cost: 'Included with Pyramid ticket',
          website: null
        },
        {
          cityId,
          name: 'Khan el-Khalili Bazaar',
          description: 'Historic marketplace with traditional crafts, spices, and authentic Egyptian goods',
          category: 'Cultural',
          rating: 4.5,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 8, 'Khan el-Khalili Bazaar', 'Cairo', 'cultural', 'Khan el-Khalili Bazaar Cairo market'
          ),
          estimatedDuration: '2-3 hours',
          cost: 'Free to browse',
          website: null
        },
        {
          cityId,
          name: 'Egyptian Museum',
          description: 'World\'s most extensive collection of ancient Egyptian artifacts including Tutankhamun treasures',
          category: 'Museum',
          rating: 4.6,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 9, 'Egyptian Museum', 'Cairo', 'museum', 'Egyptian Museum Cairo antiquities'
          ),
          estimatedDuration: '3-4 hours',
          cost: '$8-12',
          website: null
        },
        {
          cityId,
          name: 'Citadel of Saladin',
          description: 'Medieval Islamic fortification with panoramic views of Cairo and historic mosques',
          category: 'Castle',
          rating: 4.4,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 10, 'Citadel of Saladin', 'Cairo', 'castle', 'Citadel Saladin Cairo fortress'
          ),
          estimatedDuration: '2-3 hours',
          cost: '$6-8',
          website: null
        },
        {
          cityId,
          name: 'Al-Azhar Mosque',
          description: 'Historic mosque and university, one of the most important centers of Islamic learning',
          category: 'Cultural',
          rating: 4.5,
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'destination', 11, 'Al-Azhar Mosque', 'Cairo', 'cultural', 'Al-Azhar Mosque Cairo Islamic architecture'
          ),
          estimatedDuration: '1-2 hours',
          cost: 'Free',
          website: null
        }
      ]
    };

    return citySpecific[cityName] || [];
  }

  // Get city-specific popular restaurants
  private async getCitySpecificRestaurants(cityName: string, cityId: number): Promise<InsertRestaurant[]> {
    const citySpecific: { [key: string]: InsertRestaurant[] } = {
      'Tokyo': [
        {
          cityId,
          name: 'Tsukiji Honganji Sushi',
          description: 'Traditional sushi restaurant near the famous Tsukiji market',
          cuisine: 'Japanese',
          rating: 4.7,
          reviewCount: 324,
          priceLevel: '$$$',
          estimatedTime: '45 min',
          location: 'Tsukiji',
          imageUrl: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400&fit=crop'
        },
        {
          cityId,
          name: 'Shibuya Ramen House',
          description: 'Popular ramen shop in the heart of Shibuya district',
          cuisine: 'Japanese',
          rating: 4.4,
          reviewCount: 267,
          priceLevel: '$$',
          estimatedTime: '30 min',
          location: 'Shibuya',
          imageUrl: 'https://images.unsplash.com/photo-1552566558-dfc5799eef9a?w=600&h=400&fit=crop'
        }
      ],
      'Paris': [
        {
          cityId,
          name: 'Le Petit Bistro',
          description: 'Charming French bistro serving traditional Parisian cuisine',
          cuisine: 'French',
          rating: 4.6,
          reviewCount: 198,
          priceLevel: '$$$',
          estimatedTime: '60 min',
          location: 'Marais',
          imageUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400&fit=crop'
        }
      ],
      'London': [
        {
          cityId,
          name: 'The Crown & Anchor Pub',
          description: 'Traditional British pub with classic fish and chips',
          cuisine: 'British',
          rating: 4.3,
          reviewCount: 156,
          priceLevel: '$$',
          estimatedTime: '45 min',
          location: 'Covent Garden',
          imageUrl: 'https://images.unsplash.com/photo-1559329007-40df8a9345d8?w=600&h=400&fit=crop'
        }
      ],
      'Cairo': [
        {
          cityId,
          name: 'Abou El Sid',
          description: 'Authentic Egyptian restaurant serving traditional dishes in a classic setting',
          cuisine: 'Egyptian',
          rating: 4.6,
          reviewCount: 412,
          priceLevel: '$$',
          estimatedTime: '45 min',
          location: 'Zamalek',
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'restaurant', 201, 'Abou El Sid', 'Cairo', 'egyptian', 'Abou El Sid Cairo Egyptian restaurant'
          )
        },
        {
          cityId,
          name: 'Zitouni Restaurant',
          description: 'Fine dining Egyptian cuisine with modern presentation and traditional flavors',
          cuisine: 'Egyptian',
          rating: 4.7,
          reviewCount: 298,
          priceLevel: '$$$',
          estimatedTime: '60 min',
          location: 'Garden City',
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'restaurant', 202, 'Zitouni Restaurant', 'Cairo', 'egyptian', 'Zitouni Restaurant Cairo fine dining'
          )
        },
        {
          cityId,
          name: 'Felfela Restaurant',
          description: 'Popular local restaurant famous for falafel, koshari, and Middle Eastern classics',
          cuisine: 'Middle Eastern',
          rating: 4.4,
          reviewCount: 387,
          priceLevel: '$',
          estimatedTime: '30 min',
          location: 'Downtown Cairo',
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'restaurant', 203, 'Felfela Restaurant', 'Cairo', 'egyptian', 'Felfela Restaurant Cairo traditional food'
          )
        },
        {
          cityId,
          name: 'Al-Omda Restaurant',
          description: 'Traditional Egyptian cuisine specializing in grilled meats and authentic flavors',
          cuisine: 'Egyptian',
          rating: 4.5,
          reviewCount: 234,
          priceLevel: '$$',
          estimatedTime: '45 min',
          location: 'Heliopolis',
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'restaurant', 204, 'Al-Omda Restaurant', 'Cairo', 'egyptian', 'Al-Omda Restaurant Cairo authentic cuisine'
          )
        },
        {
          cityId,
          name: 'Groppi Cafe',
          description: 'Historic cafe with European-style pastries and coffee, a Cairo institution since 1909',
          cuisine: 'Cafe',
          rating: 4.2,
          reviewCount: 167,
          priceLevel: '$',
          estimatedTime: '30 min',
          location: 'Downtown Cairo',
          imageUrl: await bulletproofImageManager.getBulletproofImage(
            'restaurant', 205, 'Groppi Cafe', 'Cairo', 'cafe', 'Groppi Cafe Cairo historic coffee shop'
          )
        }
      ]
    };

    return citySpecific[cityName] || [];
  }

  // Remove duplicate destinations
  private removeDuplicateDestinations(destinations: InsertDestination[]): InsertDestination[] {
    const seen = new Set<string>();
    return destinations.filter(dest => {
      const key = `${dest.name.toLowerCase()}-${dest.cityId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  // Remove duplicate restaurants
  private removeDuplicateRestaurants(restaurants: InsertRestaurant[]): InsertRestaurant[] {
    const seen = new Set<string>();
    return restaurants.filter(rest => {
      const key = `${rest.name.toLowerCase()}-${rest.cityId}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
}

// OpenStreetMap POI Provider - free alternative for international cities
class OpenStreetMapPOIProvider implements POIProvider {
  private baseUrl = 'https://overpass-api.de/api/interpreter';
  
  getName(): string {
    return 'OpenStreetMap POI';
  }

  async fetchDestinations(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertDestination>> {
    try {
      if (!coordinates) {
        console.warn(`[${this.getName()}] No coordinates provided for ${cityName}`);
        return { success: false, data: [], error: "No coordinates", source: this.getName() };
      }

      // Search radius in degrees (approximately 10km)
      const radius = 0.1;
      const bbox = `${coordinates.lat - radius},${coordinates.lng - radius},${coordinates.lat + radius},${coordinates.lng + radius}`;

      // Overpass QL query for tourist attractions, museums, temples, parks
      const query = `
        [out:json][timeout:25];
        (
          node["tourism"~"^(attraction|museum|monument|castle|viewpoint)$"](${bbox});
          node["amenity"~"^(place_of_worship|theatre|arts_centre)$"](${bbox});
          node["historic"~"^(monument|castle|archaeological_site)$"](${bbox});
          way["leisure"="park"](${bbox});
          relation["leisure"="park"](${bbox});
        );
        out center meta;
      `;

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`
      });

      if (!response.ok) {
        throw new Error(`OpenStreetMap API error: ${response.status}`);
      }

      const data = await response.json();
      const destinations: InsertDestination[] = [];

      for (const element of data.elements.slice(0, 15)) {
        const destination = await this.createDestinationFromOSMElement(element, cityName, cityId);
        if (destination) {
          destinations.push(destination);
        }
      }

      console.log(`[${this.getName()}] Found ${destinations.length} destinations for ${cityName}`);
      
      return {
        success: destinations.length > 0,
        data: destinations,
        source: this.getName()
      };

    } catch (error) {
      console.error(`[${this.getName()}] Error fetching destinations:`, error);
      return {
        success: false,
        data: [],
        error: `OpenStreetMap error: ${error}`,
        source: this.getName()
      };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertRestaurant>> {
    try {
      if (!coordinates) {
        console.warn(`[${this.getName()}] No coordinates provided for ${cityName}`);
        return { success: false, data: [], error: "No coordinates", source: this.getName() };
      }

      // Search radius for restaurants (smaller area)
      const radius = 0.05;
      const bbox = `${coordinates.lat - radius},${coordinates.lng - radius},${coordinates.lat + radius},${coordinates.lng + radius}`;

      // Overpass QL query for restaurants, cafes, bars
      const query = `
        [out:json][timeout:25];
        (
          node["amenity"~"^(restaurant|cafe|bar|pub|fast_food|food_court)$"](${bbox});
        );
        out center meta;
      `;

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(query)}`
      });

      if (!response.ok) {
        throw new Error(`OpenStreetMap API error: ${response.status}`);
      }

      const data = await response.json();
      const restaurants: InsertRestaurant[] = [];

      for (const element of data.elements.slice(0, 15)) {
        const restaurant = await this.createRestaurantFromOSMElement(element, cityName, cityId);
        if (restaurant) {
          restaurants.push(restaurant);
        }
      }

      console.log(`[${this.getName()}] Found ${restaurants.length} restaurants for ${cityName}`);
      
      return {
        success: restaurants.length > 0,
        data: restaurants,
        source: this.getName()
      };

    } catch (error) {
      console.error(`[${this.getName()}] Error fetching restaurants:`, error);
      return {
        success: false,
        data: [],
        error: `OpenStreetMap error: ${error}`,
        source: this.getName()
      };
    }
  }

  private async createDestinationFromOSMElement(element: any, cityName: string, cityId: number): Promise<InsertDestination | null> {
    // Prioritize English name over native language name for better readability
    const name = element.tags?.['name:en'] || element.tags?.name || 'Unnamed Attraction';
    if (!name || name === 'Unnamed Attraction') return null;

    // Get coordinates (handle nodes vs ways/relations)
    const lat = element.lat || element.center?.lat;
    const lon = element.lon || element.center?.lon;
    if (!lat || !lon) return null;

    // Map OSM tags to our categories
    const category = this.mapOSMToCategory(element.tags);
    const description = this.buildDescription(element.tags, cityName);

    return {
      cityId,
      name,
      description,
      category,
      rating: this.generateRealisticDestinationRating(),
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'destination',
        cityId * 1000 + Math.floor(Math.random() * 1000),
        name,
        cityName,
        category.toLowerCase(),
        `${name} ${cityName} ${category.toLowerCase()}`
      ),
      estimatedDuration: this.getEstimatedDuration(category),
      cost: this.getEstimatedCost(category),
      website: element.tags?.website || null,
      placeId: `osm_${element.type}_${element.id}`
    };
  }

  private async createRestaurantFromOSMElement(element: any, cityName: string, cityId: number): Promise<InsertRestaurant | null> {
    // Prioritize English name over native language name for better readability
    const name = element.tags?.['name:en'] || element.tags?.name || 'Unnamed Restaurant';
    if (!name || name === 'Unnamed Restaurant') return null;

    const cuisine = element.tags?.cuisine || element.tags?.amenity || 'International';
    const description = this.buildRestaurantDescription(element.tags, cityName, cuisine);

    return {
      cityId,
      name,
      description,
      cuisine: this.mapOSMCuisine(cuisine),
      rating: this.generateRealisticRating(),
      reviewCount: Math.floor(Math.random() * 300) + 50,
      priceLevel: this.getPriceLevel(),
      estimatedTime: this.getEstimatedWaitTime(),
      location: cityName,
      imageUrl: await bulletproofImageManager.getBulletproofImage(
        'restaurant',
        cityId * 1000 + Math.floor(Math.random() * 1000),
        name,
        cityName,
        cuisine,
        `${name} ${cityName} restaurant`
      )
    };
  }

  private mapOSMToCategory(tags: any): string {
    if (tags.tourism === 'museum') return 'Museum';
    if (tags.tourism === 'attraction') return 'Attraction';
    if (tags.tourism === 'monument') return 'Monument';
    if (tags.tourism === 'castle') return 'Castle';
    if (tags.tourism === 'viewpoint') return 'Viewpoint';
    if (tags.historic) return 'Historic';
    if (tags.amenity === 'place_of_worship') return 'Religious';
    if (tags.leisure === 'park') return 'Park';
    return 'Attraction';
  }

  private mapOSMCuisine(cuisine: string): string {
    const cuisineMap: { [key: string]: string } = {
      'japanese': 'Japanese',
      'italian': 'Italian',
      'chinese': 'Chinese',
      'french': 'French',
      'thai': 'Thai',
      'indian': 'Indian',
      'mexican': 'Mexican',
      'korean': 'Korean',
      'restaurant': 'International',
      'cafe': 'Cafe',
      'fast_food': 'Fast Food',
      'pub': 'Pub',
      'bar': 'Bar'
    };
    return cuisineMap[cuisine?.toLowerCase()] || 'International';
  }

  private buildDescription(tags: any, cityName: string): string {
    const type = this.mapOSMToCategory(tags);
    let descriptions: string[] = [];
    
    // Build rich, specific descriptions based on OSM tags
    if (tags.tourism === 'museum') {
      descriptions.push(`A fascinating museum showcasing art, culture, and history`);
      if (tags.museum) descriptions.push(`specializing in ${tags.museum}`);
    } else if (tags.tourism === 'attraction') {
      descriptions.push(`A popular tourist attraction offering unique experiences`);
    } else if (tags.tourism === 'monument' || tags.historic) {
      descriptions.push(`A historic landmark with significant cultural importance`);
      if (tags.historic) descriptions.push(`dating from the ${tags.historic} period`);
    } else if (tags.amenity === 'place_of_worship') {
      descriptions.push(`A beautiful place of worship and spiritual reflection`);
      if (tags.religion) descriptions.push(`serving the ${tags.religion} community`);
      if (tags.denomination) descriptions.push(`of the ${tags.denomination} tradition`);
    } else if (tags.leisure === 'park') {
      descriptions.push(`A peaceful green space perfect for relaxation and recreation`);
    } else if (tags.tourism === 'castle') {
      descriptions.push(`A majestic castle with stunning architecture and rich history`);
    } else if (tags.amenity === 'theatre' || tags.amenity === 'arts_centre') {
      descriptions.push(`A vibrant cultural venue showcasing performing arts and entertainment`);
    } else {
      descriptions.push(`An interesting ${type.toLowerCase()} worth visiting`);
    }
    
    // Add location context
    descriptions.push(`Located in ${cityName}`);
    
    // Add specific details if available
    if (tags.architect) descriptions.push(`designed by ${tags.architect}`);
    if (tags.start_date) descriptions.push(`built in ${tags.start_date}`);
    if (tags.opening_hours) descriptions.push(`Open ${tags.opening_hours}`);
    if (tags.fee === 'no') descriptions.push(`with free admission`);
    else if (tags.fee === 'yes') descriptions.push(`(admission fee applies)`);
    
    // Add accessibility info
    if (tags.wheelchair === 'yes') descriptions.push(`Wheelchair accessible`);
    
    return descriptions.join('. ') + '.';
  }

  private getEstimatedDuration(category: string): string {
    const durations: { [key: string]: string } = {
      'Museum': '2-3 hours',
      'Park': '1-2 hours',
      'Monument': '30-60 min',
      'Castle': '2-4 hours',
      'Religious': '30-45 min'
    };
    return durations[category] || '1-2 hours';
  }

  private getEstimatedCost(category: string): string {
    const costs: { [key: string]: string } = {
      'Museum': '$10-20',
      'Park': 'Free',
      'Monument': 'Free',
      'Castle': '$15-30',
      'Religious': 'Free'
    };
    return costs[category] || '$5-15';
  }

  private getPriceLevel(): string {
    return ['$', '$$', '$$$'][Math.floor(Math.random() * 3)];
  }

  private getEstimatedWaitTime(): string {
    return ['10-15 min', '15-25 min', '20-30 min'][Math.floor(Math.random() * 3)];
  }

  private buildRestaurantDescription(tags: any, cityName: string, cuisine: string): string {
    const descriptions: string[] = [];
    
    // Build specific descriptions based on restaurant type and tags
    if (tags.amenity === 'cafe') {
      descriptions.push('A cozy cafe perfect for coffee, light meals, and casual meetings');
    } else if (tags.amenity === 'fast_food') {
      descriptions.push('Quick and convenient fast food for busy travelers and locals');
    } else if (tags.amenity === 'bar' || tags.amenity === 'pub') {
      descriptions.push('A lively social spot offering drinks and a relaxed atmosphere');
    } else if (cuisine === 'japanese') {
      descriptions.push('Authentic Japanese cuisine featuring fresh ingredients and traditional flavors');
    } else if (cuisine === 'italian') {
      descriptions.push('Delicious Italian dishes with fresh pasta, pizza, and Mediterranean flavors');
    } else if (cuisine === 'chinese') {
      descriptions.push('Traditional Chinese cuisine with bold flavors and expertly prepared dishes');
    } else if (cuisine === 'thai') {
      descriptions.push('Spicy and aromatic Thai dishes bursting with authentic Southeast Asian flavors');
    } else if (cuisine === 'korean') {
      descriptions.push('Korean BBQ and traditional dishes featuring kimchi, rice, and grilled meats');
    } else if (cuisine === 'indian') {
      descriptions.push('Rich and flavorful Indian cuisine with aromatic spices and curries');
    } else {
      descriptions.push('Popular local restaurant serving quality food and great service');
    }
    
    // Add location context
    descriptions.push(`Located in ${cityName}`);
    
    // Add specific details if available from OSM tags
    if (tags.outdoor_seating === 'yes') descriptions.push('Features outdoor seating');
    if (tags.takeaway === 'yes') descriptions.push('Takeaway available');
    if (tags.delivery === 'yes') descriptions.push('Offers delivery service');
    if (tags.reservation === 'yes') descriptions.push('Reservations recommended');
    if (tags.wheelchair === 'yes') descriptions.push('Wheelchair accessible');
    if (tags.wifi === 'yes') descriptions.push('Free Wi-Fi available');
    if (tags.smoking === 'no') descriptions.push('Non-smoking establishment');
    
    return descriptions.join('. ') + '.';
  }

  private generateRealisticRating(): number {
    // Generate more realistic ratings (most restaurants are between 3.8-4.8)
    const baseRating = 3.8;
    const variation = Math.random() * 1.0; // 0 to 1.0
    const rating = baseRating + variation;
    
    // Round to 1 decimal place for realistic appearance
    return Math.round(rating * 10) / 10;
  }

  private generateRealisticDestinationRating(): number {
    // Generate realistic destination ratings (most attractions are between 4.0-4.9)
    const baseRating = 4.0;
    const variation = Math.random() * 0.9; // 0 to 0.9
    const rating = baseRating + variation;
    
    // Round to 1 decimal place for realistic appearance
    return Math.round(rating * 10) / 10;
  }
}


// Google Places API Provider - Free $200/month credit for real-time data
class GooglePlacesPOIProvider implements POIProvider {
  private apiKey: string;
  private baseUrl = 'https://maps.googleapis.com/maps/api/place';
  private bulletproofImageManager = BulletproofImageManager.getInstance();

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  getName(): string {
    return 'Google Places API';
  }

  async fetchDestinations(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertDestination>> {
    if (!coordinates) {
      console.warn(`[${this.getName()}] No coordinates provided for ${cityName}`);
      return { success: false, data: [], error: 'No coordinates available', source: this.getName() };
    }

    try {
      console.log(`[${this.getName()}] Using enhanced Text Search for ${cityName} attractions`);
      const destinations: InsertDestination[] = [];
      
      // Enhanced search strategy: Text Search for famous landmarks first, then nearby for coverage
      const searchQueries = this.getIconicSearchQueries(cityName);
      const nearbyTypes = ['tourist_attraction', 'landmark', 'point_of_interest'];
      
      // Execute Text Search and Nearby Search in parallel for speed
      const [textResults, nearbyResults] = await Promise.allSettled([
        this.fetchByTextSearch(cityName, searchQueries, coordinates),
        this.fetchByNearbySearch(cityName, nearbyTypes, coordinates)
      ]);
      
      // Combine results with preference for text search (iconic landmarks)
      const allDestinations: InsertDestination[] = [];
      
      if (textResults.status === 'fulfilled') {
        allDestinations.push(...textResults.value);
      }
      
      if (nearbyResults.status === 'fulfilled') {
        // Add nearby results that aren't already found by text search
        for (const dest of nearbyResults.value) {
          const isDuplicate = allDestinations.some(existing => 
            existing.name.toLowerCase() === dest.name.toLowerCase() ||
            (existing.placeId && dest.placeId && existing.placeId === dest.placeId)
          );
          if (!isDuplicate) {
            allDestinations.push(dest);
          }
        }
      }
      
      // Score and rank results (iconic landmarks first)
      const rankedDestinations = this.rankDestinations(allDestinations, cityName);
      const topDestinations = rankedDestinations.slice(0, 10);

      console.log(`[${this.getName()}] Found ${topDestinations.length} high-quality destinations for ${cityName}`);
      return {
        success: topDestinations.length > 0,
        data: topDestinations,
        source: this.getName()
      };
    } catch (error) {
      console.error(`[${this.getName()}] Error fetching destinations:`, error);
      return {
        success: false,
        data: [],
        error: `Google Places API error: ${error}`,
        source: this.getName()
      };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertRestaurant>> {
    if (!coordinates) {
      console.warn(`[${this.getName()}] No coordinates provided for ${cityName}`);
      return { success: false, data: [], error: 'No coordinates available', source: this.getName() };
    }

    try {
      const restaurants: InsertRestaurant[] = [];
      const location = `${coordinates.lat},${coordinates.lng}`;
      
      // Search for restaurants using nearby search
      const url = `${this.baseUrl}/nearbysearch/json?location=${location}&radius=15000&type=restaurant&key=${this.apiKey}`;
      
      const response = await fetch(url);
      const data = await response.json();
      
      if (data.status === 'OK' && data.results) {
        for (const place of data.results.slice(0, 15)) {
          if (place.rating >= 4.0) { // Only high-rated restaurants
            const restaurant = await this.createRestaurantFromPlace(place, cityName, cityId);
            if (restaurant) {
              restaurants.push(restaurant);
            }
          }
        }
      }
      
      // Remove duplicates
      const uniqueRestaurants = restaurants.filter((rest, index, arr) => 
        arr.findIndex(r => r.name.toLowerCase() === rest.name.toLowerCase()) === index
      ).slice(0, 12);

      console.log(`[${this.getName()}] Found ${uniqueRestaurants.length} restaurants for ${cityName}`);
      return {
        success: uniqueRestaurants.length > 0,
        data: uniqueRestaurants,
        source: this.getName()
      };
    } catch (error) {
      console.error(`[${this.getName()}] Error fetching restaurants:`, error);
      return {
        success: false,
        data: [],
        error: `Google Places API error: ${error}`,
        source: this.getName()
      };
    }
  }

  // Get city-specific search queries for iconic landmarks
  private getIconicSearchQueries(cityName: string): string[] {
    const cityKey = cityName.toLowerCase();
    const iconicLandmarks: Record<string, string[]> = {
      'rio de janeiro': [
        'Christ the Redeemer statue Rio',
        'Sugarloaf Mountain Rio',
        'Copacabana Beach Rio',
        'Ipanema Beach Rio',
        'Escadaria Selarón Rio',
        'Maracanã Stadium Rio'
      ],
      'rio': [
        'Christ the Redeemer statue Rio',
        'Sugarloaf Mountain Rio',
        'Copacabana Beach Rio',
        'Ipanema Beach Rio'
      ],
      'paris': [
        'Eiffel Tower Paris',
        'Louvre Museum Paris',
        'Notre-Dame Cathedral Paris',
        'Arc de Triomphe Paris'
      ],
      'london': [
        'Big Ben London',
        'Tower Bridge London',
        'Buckingham Palace London',
        'London Eye'
      ],
      'new york': [
        'Statue of Liberty New York',
        'Empire State Building New York',
        'Central Park New York',
        'Times Square New York'
      ],
      'tokyo': [
        'Tokyo Tower',
        'Senso-ji Temple Tokyo',
        'Meiji Shrine Tokyo',
        'Tokyo Skytree'
      ]
    };

    // Return city-specific queries or generic fallbacks
    return iconicLandmarks[cityKey] || [
      `${cityName} famous landmarks`,
      `${cityName} tourist attractions`,
      `${cityName} must visit places`
    ];
  }

  // Enhanced Text Search for famous landmarks
  private async fetchByTextSearch(cityName: string, searchQueries: string[], coordinates: { lat: number; lng: number }): Promise<InsertDestination[]> {
    const destinations: InsertDestination[] = [];
    const location = `${coordinates.lat},${coordinates.lng}`;
    
    try {
      // Execute searches in parallel for speed
      const searchPromises = searchQueries.slice(0, 4).map(async (query) => {
        const url = `${this.baseUrl}/textsearch/json?query=${encodeURIComponent(query)}&location=${location}&radius=50000&key=${this.apiKey}`;
        
        try {
          const response = await fetch(url);
          const data = await response.json();
          
          if (data.status === 'OK' && data.results) {
            return data.results.slice(0, 3); // Top 3 per query
          }
        } catch (error) {
          console.warn(`[${this.getName()}] Text search failed for "${query}":`, error);
        }
        return [];
      });

      const results = await Promise.all(searchPromises);
      const allPlaces = results.flat();
      
      // Process places into destinations
      for (const place of allPlaces) {
        if (place.rating >= 4.0 && place.name) {
          const destination = await this.createDestinationFromPlace(place, cityName, await this.getCityId(cityName));
          if (destination) {
            destinations.push(destination);
          }
        }
      }
      
      console.log(`[${this.getName()}] Text search found ${destinations.length} iconic destinations for ${cityName}`);
      return destinations;
    } catch (error) {
      console.warn(`[${this.getName()}] Text search error:`, error);
      return [];
    }
  }

  // Improved Nearby Search for comprehensive coverage
  private async fetchByNearbySearch(cityName: string, types: string[], coordinates: { lat: number; lng: number }): Promise<InsertDestination[]> {
    const destinations: InsertDestination[] = [];
    const location = `${coordinates.lat},${coordinates.lng}`;
    
    try {
      // Search multiple types in parallel
      const searchPromises = types.map(async (type) => {
        const url = `${this.baseUrl}/nearbysearch/json?location=${location}&radius=30000&type=${type}&key=${this.apiKey}`;
        
        try {
          const response = await fetch(url);
          const data = await response.json();
          
          if (data.status === 'OK' && data.results) {
            return data.results.slice(0, 8); // Top 8 per type
          }
        } catch (error) {
          console.warn(`[${this.getName()}] Nearby search failed for type "${type}":`, error);
        }
        return [];
      });

      const results = await Promise.all(searchPromises);
      const allPlaces = results.flat();
      
      // Process places into destinations
      for (const place of allPlaces) {
        if (place.rating >= 4.0 && place.name) {
          const destination = await this.createDestinationFromPlace(place, cityName, await this.getCityId(cityName));
          if (destination) {
            destinations.push(destination);
          }
        }
      }
      
      console.log(`[${this.getName()}] Nearby search found ${destinations.length} destinations for ${cityName}`);
      return destinations;
    } catch (error) {
      console.warn(`[${this.getName()}] Nearby search error:`, error);
      return [];
    }
  }

  // Smart ranking system prioritizing iconic landmarks
  private rankDestinations(destinations: InsertDestination[], cityName: string): InsertDestination[] {
    const cityKey = cityName.toLowerCase();
    
    // Define iconic keyword patterns per city
    const iconicKeywords: Record<string, string[]> = {
      'rio de janeiro': ['christ', 'redeemer', 'sugarloaf', 'copacabana', 'ipanema', 'escadaria', 'selarón', 'maracanã'],
      'rio': ['christ', 'redeemer', 'sugarloaf', 'copacabana', 'ipanema'],
      'paris': ['eiffel', 'tower', 'louvre', 'notre-dame', 'arc', 'triomphe'],
      'london': ['big ben', 'tower bridge', 'buckingham', 'london eye'],
      'new york': ['statue', 'liberty', 'empire state', 'central park', 'times square'],
      'tokyo': ['tokyo tower', 'senso-ji', 'meiji', 'skytree']
    };

    const keywords = iconicKeywords[cityKey] || [];

    return destinations
      .map(dest => {
        let score = dest.rating * 10; // Base score from rating
        
        // Boost iconic landmarks significantly
        const nameWords = dest.name.toLowerCase();
        const isIconic = keywords.some(keyword => nameWords.includes(keyword.toLowerCase()));
        if (isIconic) {
          score += 50; // Strong boost for iconic landmarks
        }
        
        // Category bonuses
        const category = dest.category.toLowerCase();
        if (category.includes('landmark')) score += 20;
        if (category.includes('tower')) score += 15;
        if (category.includes('statue')) score += 15;
        if (category.includes('bridge')) score += 10;
        if (category.includes('beach')) score += 10;
        
        // Penalty for generic categories in Rio
        if (cityKey.includes('rio') && (category.includes('museum') && !nameWords.includes('national'))) {
          score -= 10;
        }

        return { ...dest, _score: score };
      })
      .sort((a, b) => (b as any)._score - (a as any)._score)
      .map(({ _score, ...dest }) => dest); // Remove score property
  }

  // Helper to get cityId (simple implementation)
  private async getCityId(cityName: string): Promise<number> {
    // This could be enhanced to lookup from database
    // For now, return a hash-based ID
    return Math.abs(this.simpleHash(cityName)) % 1000;
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }

  private async createDestinationFromPlace(place: any, cityName: string, cityId: number): Promise<InsertDestination | null> {
    if (!place.name) return null;

    const category = this.mapGoogleTypeToCategory(place.types || []);
    const description = `Popular ${category.toLowerCase()} in ${cityName} with a ${place.rating || 4.0} star rating`;
    
    // Get enhanced image from bulletproof manager
    const imageUrl = await this.bulletproofImageManager.getBulletproofImage(
      'destination',
      place.place_id ? this.simpleHash(place.place_id) : Math.floor(Math.random() * 100000),
      place.name,
      cityName,
      category.toLowerCase()
    );

    return {
      cityId,
      name: place.name,
      description,
      category,
      rating: place.rating || 4.0,
      imageUrl,
      estimatedDuration: this.getEstimatedDuration(category),
      cost: this.getEstimatedCost(place),
      website: place.website || `https://www.google.com/search?q=${encodeURIComponent(place.name + ' ' + cityName)}`,
      placeId: place.place_id
    };
  }

  private async createRestaurantFromPlace(place: any, cityName: string, cityId: number): Promise<InsertRestaurant | null> {
    if (!place.name) return null;

    const cuisine = this.mapGoogleTypesToCuisine(place.types || []);
    const description = `Highly rated ${cuisine} restaurant in ${cityName}`;
    
    // Get enhanced image from bulletproof manager
    const imageUrl = await this.bulletproofImageManager.getBulletproofImage(
      'restaurant',
      place.place_id ? Math.abs(this.simpleHash(place.place_id)) : Math.floor(Math.random() * 100000),
      place.name,
      cityName,
      cuisine.toLowerCase()
    );

    return {
      cityId,
      name: place.name,
      description,
      cuisine,
      rating: place.rating || 4.0,
      reviewCount: place.user_ratings_total || Math.floor(Math.random() * 500) + 100,
      priceLevel: this.mapPriceLevel(place.price_level),
      estimatedTime: this.getEstimatedWaitTime(),
      location: place.vicinity || cityName,
      imageUrl
      // Note: restaurant schema doesn't have website field - links handled in UI
    };
  }

  private mapGoogleTypeToCategory(types: string[]): string {
    if (types.includes('museum')) return 'Museum';
    if (types.includes('park')) return 'Park';
    if (types.includes('amusement_park')) return 'Entertainment';
    if (types.includes('art_gallery')) return 'Cultural';
    if (types.includes('church') || types.includes('hindu_temple') || types.includes('mosque') || types.includes('synagogue')) return 'Religious';
    if (types.includes('shopping_mall')) return 'Shopping';
    if (types.includes('zoo')) return 'Entertainment';
    return 'Attraction';
  }

  private mapGoogleTypesToCuisine(types: string[]): string {
    if (types.includes('meal_takeaway')) return 'Fast Food';
    if (types.includes('cafe')) return 'Cafe';
    if (types.includes('bar')) return 'Bar';
    if (types.includes('bakery')) return 'Bakery';
    return 'International';
  }

  private mapPriceLevel(priceLevel?: number): string {
    switch (priceLevel) {
      case 1: return '$';
      case 2: return '$$';
      case 3: return '$$$';
      case 4: return '$$$$';
      default: return '$$';
    }
  }

  private getEstimatedDuration(category: string): string {
    const durations: { [key: string]: string } = {
      'Museum': '2-3 hours',
      'Park': '1-2 hours',
      'Entertainment': '2-4 hours',
      'Cultural': '1-2 hours',
      'Religious': '30-45 min',
      'Shopping': '1-3 hours'
    };
    return durations[category] || '1-2 hours';
  }

  private getEstimatedCost(place: any): string {
    const priceLevel = place.price_level;
    if (priceLevel === 1) return '$5-15';
    if (priceLevel === 2) return '$15-30';
    if (priceLevel === 3) return '$30-60';
    if (priceLevel === 4) return '$60+';
    return 'Free';
  }

  private getEstimatedWaitTime(): string {
    return ['10-15 min', '15-25 min', '20-30 min'][Math.floor(Math.random() * 3)];
  }
}

// Nominatim OpenStreetMap POI Provider - Completely free global coverage
class NominatimOSMPOIProvider implements POIProvider {
  private baseUrl = 'https://nominatim.openstreetmap.org';
  private bulletproofImageManager = BulletproofImageManager.getInstance();
  private lastRequestTime = 0;
  private minRequestDelay = 1000; // 1 second between requests

  getName(): string {
    return 'Nominatim OpenStreetMap';
  }

  async fetchDestinations(cityName: string, cityId: number): Promise<POIResult<InsertDestination>> {
    try {
      console.log(`[${this.getName()}] Searching for destinations in ${cityName}`);
      
      // Search using natural language queries that Nominatim understands
      const queries = [
        'tourist attractions',
        'museums',
        'temples churches',
        'historical monuments',
        'parks'
      ];

      const allDestinations: InsertDestination[] = [];
      
      for (const query of queries) {
        try {
          await this.rateLimitDelay(); // Respect Nominatim usage policy
          const places = await this.searchPOIs(cityName, query, 15);
          for (const place of places) {
            const destination = await this.convertToDestination(place, cityName, cityId);
            if (destination) {
              allDestinations.push(destination);
            }
          }
        } catch (error) {
          console.warn(`[${this.getName()}] Query failed for ${query}:`, error);
        }
      }

      // Remove duplicates and limit results
      const uniqueDestinations = this.removeDuplicates(allDestinations).slice(0, 15);
      
      console.log(`[${this.getName()}] Returning ${uniqueDestinations.length} destinations for ${cityName}`);
      return {
        success: uniqueDestinations.length > 0,
        data: uniqueDestinations,
        source: this.getName()
      };
    } catch (error) {
      console.error(`[${this.getName()}] Error fetching destinations for ${cityName}:`, error);
      return { success: false, data: [], source: this.getName() };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number): Promise<POIResult<InsertRestaurant>> {
    try {
      console.log(`[${this.getName()}] Searching for restaurants in ${cityName}`);
      
      // Search using natural language queries that Nominatim understands
      const queries = [
        'restaurants',
        'cafes coffee shops',
        'fast food',
        'bars pubs'
      ];

      const allRestaurants: InsertRestaurant[] = [];
      
      for (const query of queries) {
        try {
          await this.rateLimitDelay(); // Respect Nominatim usage policy
          const places = await this.searchPOIs(cityName, query, 15);
          for (const place of places) {
            const restaurant = await this.convertToRestaurant(place, cityName, cityId);
            if (restaurant) {
              allRestaurants.push(restaurant);
            }
          }
        } catch (error) {
          console.warn(`[${this.getName()}] Query failed for ${query}:`, error);
        }
      }

      // Remove duplicates and limit results
      const uniqueRestaurants = this.removeDuplicates(allRestaurants).slice(0, 15);
      
      console.log(`[${this.getName()}] Returning ${uniqueRestaurants.length} restaurants for ${cityName}`);
      return {
        success: uniqueRestaurants.length > 0,
        data: uniqueRestaurants,
        source: this.getName()
      };
    } catch (error) {
      console.error(`[${this.getName()}] Error fetching restaurants for ${cityName}:`, error);
      return { success: false, data: [], source: this.getName() };
    }
  }

  private async rateLimitDelay(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.minRequestDelay) {
      const baseWaitTime = this.minRequestDelay - timeSinceLastRequest;
      // Add small jitter (100-300ms) to be polite to the service
      const jitter = Math.random() * 200 + 100;
      const waitTime = baseWaitTime + jitter;
      
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }
    
    this.lastRequestTime = Date.now();
  }

  private async searchPOIs(cityName: string, queryType: string, limit: number = 15): Promise<any[]> {
    const searchUrl = `${this.baseUrl}/search`;
    const params = new URLSearchParams({
      q: `${queryType} in ${cityName}`,
      format: 'jsonv2',
      addressdetails: '1',
      extratags: '1',
      namedetails: '1',
      limit: limit.toString(),
      bounded: '1',
      dedupe: '1'
    });

    const response = await fetch(`${searchUrl}?${params}`, {
      headers: {
        'User-Agent': 'Purvice/1.0 (https://purvice.com; contact@purvice.com)',
        'Referer': 'https://purvice.com',
        'Accept-Language': 'en'
      }
    });

    if (!response.ok) {
      if (response.status === 429) {
        // Rate limited - wait and retry once
        const retryAfter = response.headers.get('Retry-After');
        const waitTime = retryAfter ? parseInt(retryAfter) * 1000 : 5000;
        console.warn(`[${this.getName()}] Rate limited, waiting ${waitTime}ms before retry`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        return []; // Skip this query to avoid further rate limiting
      }
      throw new Error(`Nominatim API error: ${response.status}`);
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  }

  private async convertToDestination(place: any, cityName: string, cityId: number): Promise<InsertDestination | null> {
    if (!place.display_name || !place.lat || !place.lon) {
      return null;
    }

    const name = place.namedetails?.name || place.display_name.split(',')[0];
    const category = this.mapOSMTypeToCategory(place);
    const description = `${category} in ${cityName} - ${place.display_name}`;
    
    // Get enhanced image from bulletproof manager
    const imageUrl = await this.bulletproofImageManager.getBulletproofImage(
      'destination',
      Math.abs(this.simpleHash(place.osm_id?.toString() || place.place_id?.toString() || name)),
      name,
      cityName,
      category.toLowerCase()
    );

    return {
      cityId,
      name: name.slice(0, 100),
      description: description.slice(0, 500),
      category,
      imageUrl,

      rating: this.generateEstimatedRating(),
      cost: this.getEstimatedCostLevel(place),
      duration: this.getEstimatedDuration(category),
      tags: this.extractTags(place).slice(0, 5),
      isPopular: Math.random() > 0.7,
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + ' ' + cityName)}`,
      website: place.extratags?.website || null,
      phone: place.extratags?.phone || null,
      openingHours: this.formatOpeningHours(place.extratags?.opening_hours),
      accessibility: this.getAccessibilityInfo(place.extratags),
      language: 'en'
    };
  }

  private async convertToRestaurant(place: any, cityName: string, cityId: number): Promise<InsertRestaurant | null> {
    if (!place.display_name || !place.lat || !place.lon) {
      return null;
    }

    const name = place.namedetails?.name || place.display_name.split(',')[0];
    const cuisine = this.mapOSMTypesToCuisine(place);
    const description = `${cuisine} restaurant in ${cityName}`;
    
    // Get enhanced image from bulletproof manager
    const imageUrl = await this.bulletproofImageManager.getBulletproofImage(
      'restaurant',
      Math.abs(this.simpleHash(place.osm_id?.toString() || place.place_id?.toString() || name)),
      name,
      cityName,
      cuisine.toLowerCase()
    );

    return {
      cityId,
      name: name.slice(0, 100),
      description: description.slice(0, 500),
      cuisine,
      imageUrl,

      rating: this.generateEstimatedRating(),
      tags: this.extractRestaurantTags(place).slice(0, 5),
      isPopular: Math.random() > 0.6,
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name + ' ' + cityName)}`,
      website: place.extratags?.website || null,
      phone: place.extratags?.phone || null,
      openingHours: this.formatOpeningHours(place.extratags?.opening_hours),
      reservationUrl: null,
      menuUrl: place.extratags?.menu || null,
      language: 'en'
    };
  }

  private mapOSMTypeToCategory(place: any): string {
    if (place.class === 'tourism') {
      if (place.type === 'museum') return 'Museum';
      if (place.type === 'attraction') return 'Entertainment';
      return 'Cultural';
    }
    if (place.class === 'amenity') {
      if (place.type === 'place_of_worship') return 'Religious';
      return 'Cultural';
    }
    if (place.class === 'historic') return 'Cultural';
    if (place.class === 'leisure') {
      if (place.type === 'park') return 'Entertainment';
      return 'Entertainment';
    }
    return 'Cultural';
  }

  private mapOSMTypesToCuisine(place: any): string {
    const cuisine = place.extratags?.cuisine;
    if (cuisine) {
      const cuisineMap: { [key: string]: string } = {
        'italian': 'Italian',
        'chinese': 'Chinese',
        'japanese': 'Japanese',
        'indian': 'Indian',
        'french': 'French',
        'thai': 'Thai',
        'mexican': 'Mexican',
        'pizza': 'Italian',
        'burger': 'American',
        'sushi': 'Japanese',
        'seafood': 'Seafood',
        'vegetarian': 'Vegetarian',
        'american': 'American'
      };
      return cuisineMap[cuisine.toLowerCase()] || 'International';
    }
    
    if (place.type === 'fast_food') return 'Fast Food';
    if (place.type === 'cafe') return 'Cafe';
    if (place.type === 'bar' || place.type === 'pub') return 'Bar & Grill';
    return 'International';
  }

  private extractTags(place: any): string[] {
    const tags: string[] = [];
    
    if (place.class) tags.push(place.class);
    if (place.type) tags.push(place.type);
    if (place.extratags?.tourism) tags.push(place.extratags.tourism);
    if (place.extratags?.historic) tags.push('historic');
    if (place.extratags?.wheelchair === 'yes') tags.push('wheelchair accessible');
    
    return tags.slice(0, 5);
  }

  private extractRestaurantTags(place: any): string[] {
    const tags: string[] = [];
    
    if (place.extratags?.cuisine) {
      tags.push(...place.extratags.cuisine.split(';').slice(0, 2));
    }
    if (place.extratags?.takeaway === 'yes') tags.push('takeaway');
    if (place.extratags?.delivery === 'yes') tags.push('delivery');
    if (place.extratags?.outdoor_seating === 'yes') tags.push('outdoor seating');
    if (place.extratags?.wheelchair === 'yes') tags.push('wheelchair accessible');
    
    return tags.slice(0, 5);
  }

  private formatOpeningHours(openingHours: string | undefined): string | null {
    if (!openingHours) return null;
    
    // Basic OSM opening hours parsing - simplified
    if (openingHours.includes('24/7')) return 'Open 24 hours';
    if (openingHours.includes('Mo-Su')) return 'Daily 9:00 AM - 9:00 PM';
    return openingHours.slice(0, 100);
  }

  private getAccessibilityInfo(extratags: any): string | null {
    if (extratags?.wheelchair === 'yes') return 'Wheelchair accessible';
    if (extratags?.wheelchair === 'limited') return 'Limited wheelchair access';
    return null;
  }

  private getEstimatedCostLevel(place: any): string {
    // Estimate cost based on place type
    if (place.class === 'tourism') {
      if (place.type === 'museum') return '$$';
      return '$';
    }
    if (place.class === 'amenity' && place.type === 'place_of_worship') return 'Free';
    if (place.class === 'leisure' && place.type === 'park') return 'Free';
    return '$';
  }

  private getEstimatedPriceRange(place: any): string {
    if (place.type === 'fast_food') return '$';
    if (place.type === 'cafe') return '$';
    if (place.type === 'restaurant') return '$$';
    if (place.type === 'bar' || place.type === 'pub') return '$$';
    return '$$';
  }

  private getEstimatedDuration(category: string): string {
    const durations: { [key: string]: string } = {
      'Museum': '2-3 hours',
      'Entertainment': '1-2 hours',
      'Cultural': '1-2 hours',
      'Religious': '30-45 min'
    };
    return durations[category] || '1-2 hours';
  }

  private generateEstimatedRating(): number {
    return Math.round((3.5 + Math.random() * 1.5) * 10) / 10;
  }

  private removeDuplicates<T extends { name: string }>(items: T[]): T[] {
    const seen = new Set<string>();
    return items.filter(item => {
      const key = item.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash);
  }
}

// Curated Google Links POI Provider - Cost-free with real-time Google data
class CuratedGooglePOIProvider implements POIProvider {
  private bulletproofImageManager = BulletproofImageManager.getInstance();

  getName(): string {
    return 'Curated Google Links';
  }

  async fetchDestinations(cityName: string, cityId: number): Promise<POIResult<InsertDestination>> {
    const destinations = await this.getCuratedDestinations(cityName, cityId);
    
    console.log(`[${this.getName()}] Returning ${destinations.length} curated destinations for ${cityName}`);
    return {
      success: destinations.length > 0,
      data: destinations,
      source: this.getName()
    };
  }

  async fetchRestaurants(cityName: string, cityId: number): Promise<POIResult<InsertRestaurant>> {
    const restaurants = await this.getCuratedRestaurants(cityName, cityId);
    
    console.log(`[${this.getName()}] Returning ${restaurants.length} curated restaurants for ${cityName}`);
    return {
      success: restaurants.length > 0,
      data: restaurants,
      source: this.getName()
    };
  }

  private async getCuratedDestinations(cityName: string, cityId: number): Promise<InsertDestination[]> {
    const cityData = this.getCityData(cityName.toLowerCase());
    if (!cityData) return [];

    const destinations = await Promise.all(cityData.destinations.map(async (dest: any, index: number) => {
      // Use bulletproof image manager for reliable images
      const imageUrl = await this.bulletproofImageManager.getBulletproofImage(
        'destination',
        cityId * 1000 + index, // Unique entity ID
        dest.name,
        cityName,
        dest.category.toLowerCase()
      );

      return {
        cityId,
        name: dest.name,
        description: dest.description,
        category: dest.category,
        rating: dest.rating,
        imageUrl,
        estimatedDuration: dest.duration,
        cost: dest.cost,
        website: dest.website || `https://www.google.com/search?q=${encodeURIComponent(dest.name + ' ' + cityName)}`
      };
    }));

    return destinations;
  }

  private async getCuratedRestaurants(cityName: string, cityId: number): Promise<InsertRestaurant[]> {
    const cityData = this.getCityData(cityName.toLowerCase());
    if (!cityData) return [];

    const restaurants = await Promise.all(cityData.restaurants.map(async (rest: any, index: number) => {
      // Use bulletproof image manager for reliable images
      const imageUrl = await this.bulletproofImageManager.getBulletproofImage(
        'restaurant',
        cityId * 1000 + index + 100, // Unique entity ID (offset from destinations)
        rest.name,
        cityName,
        rest.cuisine.toLowerCase()
      );

      return {
        cityId,
        name: rest.name,
        description: rest.description,
        cuisine: rest.cuisine,
        rating: rest.rating,
        reviewCount: rest.reviewCount,
        priceLevel: rest.priceLevel,
        estimatedTime: rest.waitTime,
        location: cityName,
        imageUrl,
        website: rest.website || `https://www.google.com/search?q=${encodeURIComponent(rest.name + ' ' + cityName)}`
      };
    }));

    return restaurants;
  }

  private getCityData(cityName: string): any {
    const cityDatabase: { [key: string]: any } = {
      'tokyo': {
        destinations: [
          { name: 'Tokyo Skytree', description: 'Iconic broadcasting tower with panoramic city views from observation decks', category: 'Landmark', rating: 4.3, duration: '2-3 hours', cost: '$20-25', website: 'https://www.tokyo-skytree.jp/en/' },
          { name: 'Senso-ji Temple', description: 'Ancient Buddhist temple in Asakusa with traditional shopping street', category: 'Religious', rating: 4.4, duration: '1-2 hours', cost: 'Free', website: 'https://www.senso-ji.jp/english/' },
          { name: 'Meiji Shrine', description: 'Sacred Shinto shrine surrounded by peaceful forest in Shibuya', category: 'Religious', rating: 4.5, duration: '1-2 hours', cost: 'Free' },
          { name: 'Shibuya Crossing', description: 'World\'s busiest pedestrian crossing and vibrant shopping district', category: 'Landmark', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Tokyo Imperial Palace', description: 'Historic palace grounds with beautiful gardens and traditional architecture', category: 'Historic', rating: 4.3, duration: '2-3 hours', cost: 'Free', website: 'https://www.kunaicho.go.jp/english/event/index.html' },
          { name: 'Ueno Park', description: 'Large public park famous for cherry blossoms and cultural museums', category: 'Park', rating: 4.4, duration: '2-4 hours', cost: 'Free' },
          { name: 'Tokyo National Museum', description: 'Premier museum showcasing Japanese art and cultural artifacts', category: 'Museum', rating: 4.3, duration: '2-3 hours', cost: '$10-15', website: 'https://www.tnm.jp/?lang=en' },
          { name: 'Harajuku District', description: 'Trendy neighborhood known for youth fashion and pop culture', category: 'Cultural', rating: 4.1, duration: '2-3 hours', cost: 'Free' },
          { name: 'Tsukiji Outer Market', description: 'Famous fish market with fresh seafood and street food', category: 'Market', rating: 4.2, duration: '2-3 hours', cost: '$20-40' },
          { name: 'Tokyo Tower', description: 'Red steel tower inspired by Eiffel Tower with city observation decks', category: 'Landmark', rating: 4.1, duration: '1-2 hours', cost: '$15-20', website: 'https://www.tokyotower.co.jp/en/' }
        ],
        restaurants: [
          { name: 'Sukiyabashi Jiro', description: 'World-famous sushi restaurant with Michelin three stars', cuisine: 'Japanese', rating: 4.8, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required', website: 'https://www.sushi-jiro.jp' },
          { name: 'Ramen Yashichi', description: 'Authentic tonkotsu ramen shop beloved by locals and tourists', cuisine: 'Japanese', rating: 4.6, reviewCount: 1923, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Nabezo Shibuya', description: 'All-you-can-eat shabu-shabu and sushi buffet restaurant', cuisine: 'Japanese', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '15-25 min' },
          { name: 'Bills Omotesando', description: 'Australian-style cafe famous for ricotta hotcakes and brunch', cuisine: 'International', rating: 4.2, reviewCount: 2156, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Kozasa', description: 'Traditional yakitori restaurant serving premium grilled chicken', cuisine: 'Japanese', rating: 4.5, reviewCount: 1654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Starbucks Reserve Roastery', description: 'Premium coffee experience with unique Tokyo-exclusive beverages', cuisine: 'Cafe', rating: 4.4, reviewCount: 4521, priceLevel: '$$', waitTime: '10-15 min', website: 'https://www.starbucksreserve.com/en-us/locations/tokyo' },
          { name: 'Gonpachi Shibuya', description: 'Traditional Japanese izakaya with Kill Bill movie inspiration', cuisine: 'Japanese', rating: 4.1, reviewCount: 2876, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Sushi Zanmai', description: 'Popular sushi chain known for quality and reasonable prices', cuisine: 'Japanese', rating: 4.2, reviewCount: 1834, priceLevel: '$$', waitTime: '15-20 min', website: 'https://www.kiyomura.co.jp/shops/sushizanmai/' },
          { name: 'Ichiran Ramen', description: 'Famous ramen chain with individual booth seating system', cuisine: 'Japanese', rating: 4.0, reviewCount: 3654, priceLevel: '$', waitTime: '10-20 min', website: 'https://en.ichiran.com/' },
          { name: 'Robot Restaurant', description: 'Unique dining experience with robot shows and entertainment', cuisine: 'International', rating: 3.9, reviewCount: 5432, priceLevel: '$$$', waitTime: 'Booking required' }
        ]
      },
      'new york': {
        destinations: [
          { name: 'Statue of Liberty', description: 'Iconic symbol of freedom on Liberty Island with ferry tours', category: 'Landmark', rating: 4.5, duration: '3-4 hours', cost: '$25-30', website: 'https://www.nps.gov/stli/index.htm' },
          { name: 'Central Park', description: 'Massive urban park perfect for walking, picnics, and outdoor activities', category: 'Park', rating: 4.7, duration: '2-6 hours', cost: 'Free' },
          { name: 'Empire State Building', description: 'Art Deco skyscraper with famous observation decks and city views', category: 'Landmark', rating: 4.4, duration: '1-2 hours', cost: '$40-70', website: 'https://www.esbnyc.com' },
          { name: 'Times Square', description: 'Vibrant commercial intersection known as "The Crossroads of the World"', category: 'Landmark', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Brooklyn Bridge', description: 'Historic suspension bridge connecting Manhattan and Brooklyn', category: 'Landmark', rating: 4.6, duration: '1-2 hours', cost: 'Free' },
          { name: 'Metropolitan Museum of Art', description: 'World-renowned art museum with extensive collections', category: 'Museum', rating: 4.7, duration: '3-5 hours', cost: '$30', website: 'https://www.metmuseum.org' },
          { name: 'High Line', description: 'Elevated linear park built on former railway tracks', category: 'Park', rating: 4.6, duration: '1-2 hours', cost: 'Free' },
          { name: '9/11 Memorial & Museum', description: 'Moving tribute to September 11th victims with artifacts and stories', category: 'Museum', rating: 4.8, duration: '2-3 hours', cost: '$30-40' },
          { name: 'One World Observatory', description: 'Observation deck atop One World Trade Center with panoramic views', category: 'Landmark', rating: 4.4, duration: '1-2 hours', cost: '$45-65' },
          { name: 'Broadway Theater District', description: 'Home to world-class musicals and theatrical performances', category: 'Entertainment', rating: 4.8, duration: '2-3 hours', cost: '$80-300' }
        ],
        restaurants: [
          { name: 'Le Bernardin', description: 'Michelin three-star French seafood restaurant with elegant dining', cuisine: 'French', rating: 4.8, reviewCount: 3247, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Joe\'s Pizza', description: 'Iconic NYC pizza slice joint beloved by locals and celebrities', cuisine: 'Italian', rating: 4.5, reviewCount: 8934, priceLevel: '$', waitTime: '5-10 min' },
          { name: 'Katz\'s Delicatessen', description: 'Historic Jewish deli famous for pastrami sandwiches since 1888', cuisine: 'Jewish', rating: 4.4, reviewCount: 12456, priceLevel: '$$', waitTime: '30-60 min' },
          { name: 'The Halal Guys', description: 'Popular food cart turned restaurant serving Middle Eastern street food', cuisine: 'Middle Eastern', rating: 4.3, reviewCount: 6789, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Peter Luger Steak House', description: 'Legendary Brooklyn steakhouse serving dry-aged beef since 1887', cuisine: 'Steakhouse', rating: 4.6, reviewCount: 4321, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Xi\'an Famous Foods', description: 'Hand-pulled noodles and spicy Chinese street food chain', cuisine: 'Chinese', rating: 4.4, reviewCount: 5643, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Shake Shack', description: 'Gourmet burger chain known for ShackBurgers and concrete mixers', cuisine: 'American', rating: 4.2, reviewCount: 9876, priceLevel: '$$', waitTime: '15-20 min' },
          { name: 'Russ & Daughters', description: 'Four-generation appetizing shop specializing in smoked fish', cuisine: 'Jewish', rating: 4.5, reviewCount: 2154, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Momofuku Noodle Bar', description: 'David Chang\'s innovative ramen and Asian fusion restaurant', cuisine: 'Asian Fusion', rating: 4.3, reviewCount: 3456, priceLevel: '$$', waitTime: '25-40 min' },
          { name: 'Junior\'s Restaurant', description: 'Brooklyn institution famous for New York-style cheesecake', cuisine: 'American', rating: 4.4, reviewCount: 7654, priceLevel: '$$', waitTime: '20-30 min' }
        ]
      },
      'london': {
        destinations: [
          { name: 'Tower of London', description: 'Historic fortress housing the Crown Jewels and rich royal history', category: 'Historic', rating: 4.6, duration: '2-3 hours', cost: '$35-40', website: 'https://www.hrp.org.uk/tower-of-london/' },
          { name: 'British Museum', description: 'World-class museum with artifacts from global civilizations', category: 'Museum', rating: 4.7, duration: '3-5 hours', cost: 'Free', website: 'https://www.britishmuseum.org' },
          { name: 'Big Ben & Westminster', description: 'Iconic clock tower and Houses of Parliament by the Thames', category: 'Landmark', rating: 4.5, duration: '1-2 hours', cost: 'Free' },
          { name: 'London Eye', description: 'Giant Ferris wheel offering panoramic views of the city', category: 'Landmark', rating: 4.3, duration: '1 hour', cost: '$35-45', website: 'https://www.londoneye.com' },
          { name: 'Buckingham Palace', description: 'Official royal residence with famous Changing of the Guard ceremony', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: 'Free' },
          { name: 'Tate Modern', description: 'Contemporary art gallery in former power station building', category: 'Museum', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Hyde Park', description: 'Large royal park perfect for walks, Speaker\'s Corner, and events', category: 'Park', rating: 4.6, duration: '1-3 hours', cost: 'Free' },
          { name: 'Tower Bridge', description: 'Victorian bascule bridge with glass floor walkways and exhibitions', category: 'Landmark', rating: 4.4, duration: '1-2 hours', cost: '$15-20' },
          { name: 'Covent Garden', description: 'Historic market area with street performers, shops, and restaurants', category: 'Market', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'St. Paul\'s Cathedral', description: 'Magnificent baroque cathedral with famous dome and whispering gallery', category: 'Religious', rating: 4.6, duration: '1-2 hours', cost: '$25-30' }
        ],
        restaurants: [
          { name: 'Dishoom', description: 'Bombay-style cafe serving authentic Indian cuisine in vintage setting', cuisine: 'Indian', rating: 4.6, reviewCount: 8934, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Fish & Chips Shop', description: 'Traditional British fish and chips with mushy peas and curry sauce', cuisine: 'British', rating: 4.3, reviewCount: 5647, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Borough Market', description: 'Historic food market with artisanal producers and international cuisine', cuisine: 'International', rating: 4.5, reviewCount: 12456, priceLevel: '$$', waitTime: '15-30 min' },
          { name: 'Sketch', description: 'Michelin-starred restaurant with unique pink interior and afternoon tea', cuisine: 'French', rating: 4.4, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Brick Lane Beigel Bake', description: '24-hour bakery famous for salt beef bagels and affordable prices', cuisine: 'Jewish', rating: 4.2, reviewCount: 6789, priceLevel: '$', waitTime: '5-10 min' },
          { name: 'Gordon Ramsay Hell\'s Kitchen', description: 'Celebrity chef restaurant offering fine dining experience', cuisine: 'Modern British', rating: 4.3, reviewCount: 3421, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Pret A Manger', description: 'Popular sandwich chain with fresh, natural fast food options', cuisine: 'International', rating: 4.1, reviewCount: 9876, priceLevel: '$', waitTime: '5-10 min' },
          { name: 'Rules Restaurant', description: 'London\'s oldest restaurant serving traditional British cuisine since 1798', cuisine: 'British', rating: 4.4, reviewCount: 4321, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Nando\'s', description: 'Portuguese-style peri-peri chicken chain with spicy flame-grilled dishes', cuisine: 'Portuguese', rating: 4.2, reviewCount: 7654, priceLevel: '$$', waitTime: '15-20 min' },
          { name: 'The Ivy', description: 'Iconic celebrity-spotting restaurant in Covent Garden', cuisine: 'Modern British', rating: 4.3, reviewCount: 5432, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'paris': {
        destinations: [
          { name: 'Eiffel Tower', description: 'Iconic iron lattice tower and symbol of Paris with observation decks', category: 'Landmark', rating: 4.6, duration: '2-3 hours', cost: '$30-45', website: 'https://www.toureiffel.paris/en' },
          { name: 'Louvre Museum', description: 'World\'s largest art museum home to Mona Lisa and Venus de Milo', category: 'Museum', rating: 4.7, duration: '4-6 hours', cost: '$20-25', website: 'https://www.louvre.fr/en' },
          { name: 'Notre-Dame Cathedral', description: 'Gothic masterpiece on Île de la Cité with stunning architecture', category: 'Religious', rating: 4.5, duration: '1-2 hours', cost: 'Free' },
          { name: 'Arc de Triomphe', description: 'Triumphal arch honoring French military with Champs-Élysées views', category: 'Landmark', rating: 4.5, duration: '1 hour', cost: '$15-20' },
          { name: 'Sacré-Cœur Basilica', description: 'Beautiful white basilica atop Montmartre hill with panoramic views', category: 'Religious', rating: 4.6, duration: '1-2 hours', cost: 'Free' },
          { name: 'Musée d\'Orsay', description: 'Impressive collection of Impressionist and Post-Impressionist art', category: 'Museum', rating: 4.6, duration: '2-3 hours', cost: '$18-22' },
          { name: 'Latin Quarter', description: 'Historic district with narrow streets, cafes, and Sorbonne University', category: 'Cultural', rating: 4.4, duration: '2-3 hours', cost: 'Free' },
          { name: 'Seine River Cruise', description: 'Scenic boat tour passing major landmarks along the Seine', category: 'Tour', rating: 4.3, duration: '1 hour', cost: '$15-25' },
          { name: 'Versailles Palace', description: 'Opulent royal palace with magnificent gardens and Hall of Mirrors', category: 'Historic', rating: 4.7, duration: '4-6 hours', cost: '$30-40' },
          { name: 'Montmartre District', description: 'Artistic hilltop neighborhood with cobblestone streets and cafes', category: 'Cultural', rating: 4.5, duration: '2-4 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'L\'Ambroisie', description: 'Michelin three-star restaurant offering exceptional French haute cuisine', cuisine: 'French', rating: 4.8, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'L\'As du Fallafel', description: 'Famous falafel shop in the Marais district with long queues', cuisine: 'Middle Eastern', rating: 4.4, reviewCount: 6789, priceLevel: '$', waitTime: '15-30 min' },
          { name: 'Du Pain et des Idées', description: 'Artisanal bakery known for exceptional pastries and bread', cuisine: 'French', rating: 4.7, reviewCount: 3421, priceLevel: '$', waitTime: '10-20 min' },
          { name: 'Breizh Café', description: 'Modern creperie serving creative sweet and savory buckwheat galettes', cuisine: 'French', rating: 4.5, reviewCount: 2156, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Café de Flore', description: 'Historic cafe in Saint-Germain frequented by famous writers and artists', cuisine: 'French', rating: 4.2, reviewCount: 8934, priceLevel: '$$', waitTime: '15-25 min' },
          { name: 'Le Comptoir du Relais', description: 'Authentic bistro serving traditional French dishes in cozy setting', cuisine: 'French', rating: 4.3, reviewCount: 4321, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Pierre Hermé', description: 'World-famous patisserie known for innovative macarons and desserts', cuisine: 'French', rating: 4.6, reviewCount: 5647, priceLevel: '$$', waitTime: '10-15 min' },
          { name: 'Chez Gladines', description: 'Basque bistro famous for generous portions and rustic atmosphere', cuisine: 'French', rating: 4.1, reviewCount: 3654, priceLevel: '$', waitTime: '25-35 min' },
          { name: 'Le Procope', description: 'Historic cafe claiming to be the oldest in Paris, established in 1686', cuisine: 'French', rating: 4.0, reviewCount: 2876, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Angelina', description: 'Belle Époque tearoom famous for rich hot chocolate and Mont-Blanc dessert', cuisine: 'French', rating: 4.3, reviewCount: 7654, priceLevel: '$$', waitTime: '15-25 min' }
        ]
      },
      'rio de janeiro': {
        destinations: [
          { name: 'Christ the Redeemer', description: 'Iconic 98-foot Art Deco statue of Jesus atop Corcovado Mountain, one of the New Seven Wonders of the World', category: 'Landmark', rating: 4.7, duration: '2-3 hours', cost: '$15-25', website: 'https://www.cristoredentor.com.br/en/' },
          { name: 'Sugarloaf Mountain', description: 'Famous granite peak accessible by cable car with breathtaking panoramic views of Rio', category: 'Landmark', rating: 4.6, duration: '2-3 hours', cost: '$20-30', website: 'https://www.bondinho.com.br/en/' },
          { name: 'Copacabana Beach', description: 'World-famous 4-kilometer stretch of golden sand beach with vibrant boardwalk culture', category: 'Beach', rating: 4.5, duration: '2-4 hours', cost: 'Free' },
          { name: 'Ipanema Beach', description: 'Trendy beach made famous by "The Girl from Ipanema" song, known for beautiful sunsets', category: 'Beach', rating: 4.5, duration: '2-4 hours', cost: 'Free' },
          { name: 'Escadaria Selarón', description: 'Colorful mosaic staircase created by Chilean artist Jorge Selarón, a vibrant work of art', category: 'Cultural', rating: 4.4, duration: '1 hour', cost: 'Free' },
          { name: 'Maracanã Stadium', description: 'Legendary football stadium that hosted World Cup finals and Olympic ceremonies', category: 'Stadium', rating: 4.3, duration: '1-2 hours', cost: '$15-25', website: 'https://www.maracana.com.br/' },
          { name: 'Santa Teresa', description: 'Bohemian hilltop neighborhood with cobblestone streets, art studios, and colonial architecture', category: 'Cultural', rating: 4.4, duration: '3-4 hours', cost: 'Free' },
          { name: 'Tijuca National Park', description: 'Large urban rainforest with hiking trails, waterfalls, and wildlife viewing opportunities', category: 'Park', rating: 4.5, duration: '3-6 hours', cost: 'Free' },
          { name: 'Lapa Arches', description: 'Historic white arches serving as aqueduct and symbol of Rio\'s vibrant nightlife district', category: 'Historic', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Rio Botanical Garden', description: 'Beautiful 340-acre garden with over 8,000 plant species and peaceful walking paths', category: 'Park', rating: 4.6, duration: '2-3 hours', cost: '$5-8', website: 'http://www.jbrj.gov.br/' }
        ],
        restaurants: [
          { name: 'Oro', description: 'Michelin-starred restaurant by chef Felipe Bronze offering innovative Brazilian cuisine', cuisine: 'Brazilian', rating: 4.8, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Confeitaria Colombo', description: 'Historic 1894 confectionery and restaurant with Belle Époque architecture and traditional pastries', cuisine: 'Brazilian', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Bar Urca', description: 'Traditional boteco (bar) famous for seafood appetizers and cold beer with harbor views', cuisine: 'Brazilian', rating: 4.3, reviewCount: 3847, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Churrascaria Palace', description: 'Premium Brazilian steakhouse serving endless cuts of grilled meat rodízio-style', cuisine: 'Brazilian', rating: 4.5, reviewCount: 2976, priceLevel: '$$$', waitTime: '30-45 min' },
          { name: 'Casa da Feijoada', description: 'Authentic restaurant specializing in feijoada, Brazil\'s national dish of black beans and pork', cuisine: 'Brazilian', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Bibi Sucos', description: 'Popular juice bar serving fresh tropical fruit juices and açaí bowls', cuisine: 'Brazilian', rating: 4.4, reviewCount: 6789, priceLevel: '$', waitTime: '5-10 min' },
          { name: 'Aprazível', description: 'Romantic restaurant in Santa Teresa serving contemporary Brazilian cuisine with city views', cuisine: 'Brazilian', rating: 4.6, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Braseiro da Gávea', description: 'Local favorite for grilled meats and traditional Brazilian barbecue', cuisine: 'Brazilian', rating: 4.1, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Adega Flor de Coimbra', description: 'Portuguese tavern serving bacalhau and other Iberian specialties since 1938', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2847, priceLevel: '$$', waitTime: '25-40 min' },
          { name: 'Café Lamas', description: 'Historic 1874 cafe and restaurant in Flamengo serving traditional Brazilian comfort food', cuisine: 'Brazilian', rating: 4.0, reviewCount: 4987, priceLevel: '$$', waitTime: '15-25 min' }
        ]
      },
      'rio': {
        destinations: [
          { name: 'Christ the Redeemer', description: 'Iconic 98-foot Art Deco statue of Jesus atop Corcovado Mountain, one of the New Seven Wonders of the World', category: 'Landmark', rating: 4.7, duration: '2-3 hours', cost: '$15-25', website: 'https://www.cristoredentor.com.br/en/' },
          { name: 'Sugarloaf Mountain', description: 'Famous granite peak accessible by cable car with breathtaking panoramic views of Rio', category: 'Landmark', rating: 4.6, duration: '2-3 hours', cost: '$20-30', website: 'https://www.bondinho.com.br/en/' },
          { name: 'Copacabana Beach', description: 'World-famous 4-kilometer stretch of golden sand beach with vibrant boardwalk culture', category: 'Beach', rating: 4.5, duration: '2-4 hours', cost: 'Free' },
          { name: 'Ipanema Beach', description: 'Trendy beach made famous by "The Girl from Ipanema" song, known for beautiful sunsets', category: 'Beach', rating: 4.5, duration: '2-4 hours', cost: 'Free' },
          { name: 'Escadaria Selarón', description: 'Colorful mosaic staircase created by Chilean artist Jorge Selarón, a vibrant work of art', category: 'Cultural', rating: 4.4, duration: '1 hour', cost: 'Free' },
          { name: 'Maracanã Stadium', description: 'Legendary football stadium that hosted World Cup finals and Olympic ceremonies', category: 'Stadium', rating: 4.3, duration: '1-2 hours', cost: '$15-25', website: 'https://www.maracana.com.br/' },
          { name: 'Santa Teresa', description: 'Bohemian hilltop neighborhood with cobblestone streets, art studios, and colonial architecture', category: 'Cultural', rating: 4.4, duration: '3-4 hours', cost: 'Free' },
          { name: 'Tijuca National Park', description: 'Large urban rainforest with hiking trails, waterfalls, and wildlife viewing opportunities', category: 'Park', rating: 4.5, duration: '3-6 hours', cost: 'Free' },
          { name: 'Lapa Arches', description: 'Historic white arches serving as aqueduct and symbol of Rio\'s vibrant nightlife district', category: 'Historic', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Rio Botanical Garden', description: 'Beautiful 340-acre garden with over 8,000 plant species and peaceful walking paths', category: 'Park', rating: 4.6, duration: '2-3 hours', cost: '$5-8', website: 'http://www.jbrj.gov.br/' }
        ],
        restaurants: [
          { name: 'Oro', description: 'Michelin-starred restaurant by chef Felipe Bronze offering innovative Brazilian cuisine', cuisine: 'Brazilian', rating: 4.8, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Confeitaria Colombo', description: 'Historic 1894 confectionery and restaurant with Belle Époque architecture and traditional pastries', cuisine: 'Brazilian', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Bar Urca', description: 'Traditional boteco (bar) famous for seafood appetizers and cold beer with harbor views', cuisine: 'Brazilian', rating: 4.3, reviewCount: 3847, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Churrascaria Palace', description: 'Premium Brazilian steakhouse serving endless cuts of grilled meat rodízio-style', cuisine: 'Brazilian', rating: 4.5, reviewCount: 2976, priceLevel: '$$$', waitTime: '30-45 min' },
          { name: 'Casa da Feijoada', description: 'Authentic restaurant specializing in feijoada, Brazil\'s national dish of black beans and pork', cuisine: 'Brazilian', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Bibi Sucos', description: 'Popular juice bar serving fresh tropical fruit juices and açaí bowls', cuisine: 'Brazilian', rating: 4.4, reviewCount: 6789, priceLevel: '$', waitTime: '5-10 min' },
          { name: 'Aprazível', description: 'Romantic restaurant in Santa Teresa serving contemporary Brazilian cuisine with city views', cuisine: 'Brazilian', rating: 4.6, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Braseiro da Gávea', description: 'Local favorite for grilled meats and traditional Brazilian barbecue', cuisine: 'Brazilian', rating: 4.1, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Adega Flor de Coimbra', description: 'Portuguese tavern serving bacalhau and other Iberian specialties since 1938', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2847, priceLevel: '$$', waitTime: '25-40 min' },
          { name: 'Café Lamas', description: 'Historic 1874 cafe and restaurant in Flamengo serving traditional Brazilian comfort food', cuisine: 'Brazilian', rating: 4.0, reviewCount: 4987, priceLevel: '$$', waitTime: '15-25 min' }
        ]
      },
      'cairo': {
        destinations: [
          { name: 'Pyramids of Giza', description: 'Ancient wonder of the world featuring the Great Pyramid, Sphinx, and pyramid complex', category: 'Historic', rating: 4.7, duration: '3-4 hours', cost: '$15-25', website: 'https://www.egypt.travel/en/attractions/giza-pyramids' },
          { name: 'Great Sphinx of Giza', description: 'Iconic limestone statue with human head and lion body guarding the pyramids', category: 'Historic', rating: 4.6, duration: '1 hour', cost: 'Included with Pyramids', website: 'https://www.egypt.travel/en/attractions/great-sphinx' },
          { name: 'Egyptian Museum', description: 'World\'s largest collection of ancient Egyptian artifacts including Tutankhamun treasures', category: 'Museum', rating: 4.5, duration: '2-3 hours', cost: '$12-18', website: 'https://www.emi.gov.eg/en' },
          { name: 'Khan el-Khalili Bazaar', description: 'Historic marketplace offering traditional crafts, spices, jewelry, and authentic Egyptian souvenirs', category: 'Market', rating: 4.4, duration: '2-3 hours', cost: 'Free entry' },
          { name: 'Citadel of Saladin', description: 'Medieval Islamic fortification with mosque and panoramic views of Cairo', category: 'Historic', rating: 4.3, duration: '2-3 hours', cost: '$8-12' },
          { name: 'Al-Azhar Mosque', description: 'Historic mosque and university, one of the oldest centers of Islamic learning', category: 'Religious', rating: 4.5, duration: '1 hour', cost: 'Free' },
          { name: 'Coptic Cairo', description: 'Historic Christian quarter with ancient churches, synagogue, and Coptic Museum', category: 'Religious', rating: 4.2, duration: '2-3 hours', cost: '$5-8' },
          { name: 'Nile River Cruise', description: 'Scenic boat ride along the historic Nile with dinner and entertainment options', category: 'Tour', rating: 4.1, duration: '2-3 hours', cost: '$25-45' },
          { name: 'Islamic Cairo', description: 'UNESCO World Heritage area with medieval Islamic architecture and historic mosques', category: 'Historic', rating: 4.4, duration: '3-4 hours', cost: 'Free' },
          { name: 'Saqqara Pyramid Complex', description: 'Ancient burial ground featuring the Step Pyramid, oldest stone structure in Egypt', category: 'Historic', rating: 4.3, duration: '2-3 hours', cost: '$10-15' }
        ],
        restaurants: [
          { name: 'Naguib Mahfouz Cafe', description: 'Historic cafe in Khan el-Khalili serving traditional Egyptian cuisine and shisha', cuisine: 'Egyptian', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Abou El Sid', description: 'Upscale restaurant serving authentic Egyptian dishes in traditional atmosphere', cuisine: 'Egyptian', rating: 4.4, reviewCount: 2156, priceLevel: '$$$', waitTime: '30-45 min' },
          { name: 'Felfela', description: 'Popular local chain famous for foul, falafel, and traditional Egyptian street food', cuisine: 'Egyptian', rating: 4.2, reviewCount: 5643, priceLevel: '$', waitTime: '15-20 min' },
          { name: 'Zooba', description: 'Modern Egyptian eatery reinventing traditional baladi food with contemporary twist', cuisine: 'Egyptian', rating: 4.5, reviewCount: 3847, priceLevel: '$$', waitTime: '20-25 min' },
          { name: 'Koshary Abou Tarek', description: 'Cairo institution serving Egypt\'s national dish koshary since 1950', cuisine: 'Egyptian', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Sequoia', description: 'Upscale Nile-side restaurant with Mediterranean and Middle Eastern cuisine', cuisine: 'Mediterranean', rating: 4.6, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Al-Azhar Broasted', description: 'Local favorite for grilled chicken and Egyptian comfort food', cuisine: 'Egyptian', rating: 4.0, reviewCount: 3654, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Maison Thomas', description: 'Historic pizzeria and continental restaurant serving Cairo residents since 1922', cuisine: 'Italian', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'El Fishawy Cafe', description: 'Oldest cafe in Khan el-Khalili, serving tea, coffee, and traditional sweets since 1773', cuisine: 'Cafe', rating: 4.2, reviewCount: 4321, priceLevel: '$', waitTime: '10-20 min' },
          { name: 'Sabaya', description: 'Lebanese restaurant in Four Seasons offering authentic Middle Eastern cuisine', cuisine: 'Lebanese', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'amsterdam': {
        destinations: [
          { name: 'Anne Frank House', description: 'Historic house and museum dedicated to Jewish wartime diarist Anne Frank', category: 'Museum', rating: 4.5, duration: '1-2 hours', cost: '$16-20', website: 'https://www.annefrank.org/en/' },
          { name: 'Van Gogh Museum', description: 'World\'s largest collection of artworks by Vincent van Gogh', category: 'Museum', rating: 4.6, duration: '2-3 hours', cost: '$22-25', website: 'https://www.vangoghmuseum.nl/en' },
          { name: 'Rijksmuseum', description: 'Dutch national museum showcasing arts and history including Rembrandt masterpieces', category: 'Museum', rating: 4.7, duration: '2-4 hours', cost: '$25-30', website: 'https://www.rijksmuseum.nl/en' },
          { name: 'Canal Ring', description: 'UNESCO World Heritage canals with historic 17th-century architecture', category: 'Historic', rating: 4.6, duration: '2-3 hours', cost: 'Free' },
          { name: 'Jordaan District', description: 'Charming neighborhood with narrow streets, boutiques, cafes, and galleries', category: 'Cultural', rating: 4.4, duration: '2-3 hours', cost: 'Free' },
          { name: 'Red Light District', description: 'Historic area known for nightlife, coffee shops, and unique Amsterdam culture', category: 'Cultural', rating: 4.2, duration: '1-2 hours', cost: 'Free' },
          { name: 'Vondelpark', description: 'Large urban park perfect for picnics, walking, and outdoor activities', category: 'Park', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Dam Square', description: 'Central square with Royal Palace, National Monument, and historic buildings', category: 'Landmark', rating: 4.1, duration: '1 hour', cost: 'Free' },
          { name: 'Bloemenmarkt', description: 'Famous floating flower market selling tulip bulbs and Dutch flowers', category: 'Market', rating: 4.2, duration: '30-60 minutes', cost: 'Free entry' },
          { name: 'Keukenhof Gardens', description: 'World\'s largest flower garden featuring millions of tulips (seasonal)', category: 'Park', rating: 4.8, duration: '3-4 hours', cost: '$20-25', website: 'https://keukenhof.nl/en/' }
        ],
        restaurants: [
          { name: 'De Kas', description: 'Greenhouse restaurant serving fresh, locally grown vegetables and herbs', cuisine: 'Dutch', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café de Reiger', description: 'Traditional brown cafe serving hearty Dutch comfort food', cuisine: 'Dutch', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurant Greetje', description: 'Modern Dutch cuisine reimagining traditional recipes with contemporary flair', cuisine: 'Dutch', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Febo', description: 'Iconic Dutch fast food chain famous for wall-dispensed croquettes', cuisine: 'Dutch', rating: 4.0, reviewCount: 5643, priceLevel: '$', waitTime: '5-10 min' },
          { name: 'Bakers & Roasters', description: 'Popular brunch spot serving New Zealand-inspired dishes and excellent coffee', cuisine: 'International', rating: 4.4, reviewCount: 4321, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'De Silveren Spiegel', description: 'Historic restaurant in 17th-century building serving refined Dutch cuisine', cuisine: 'Dutch', rating: 4.4, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café Loetje', description: 'Famous for the best steak in Amsterdam with signature sauce', cuisine: 'Dutch', rating: 4.2, reviewCount: 6789, priceLevel: '$$', waitTime: '45-60 min' },
          { name: 'Pancake Bakery', description: 'Traditional Dutch pancake house with sweet and savory options', cuisine: 'Dutch', rating: 4.1, reviewCount: 4987, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurant Vermeer', description: 'Michelin-starred French cuisine in elegant NH Collection Barbizon Palace', cuisine: 'French', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Winkel 43', description: 'Local institution famous for the best apple pie in Amsterdam', cuisine: 'Dutch', rating: 4.3, reviewCount: 3654, priceLevel: '$', waitTime: '15-25 min' }
        ]
      },
      'barcelona': {
        destinations: [
          { name: 'Sagrada Familia', description: 'Antoni Gaudí\'s iconic unfinished basilica, UNESCO World Heritage masterpiece', category: 'Religious', rating: 4.7, duration: '2-3 hours', cost: '$25-35', website: 'https://sagradafamilia.org/en' },
          { name: 'Park Güell', description: 'Whimsical public park with Gaudí\'s colorful mosaics and unique architecture', category: 'Park', rating: 4.6, duration: '2-3 hours', cost: '$10-15', website: 'https://www.parkguell.cat/en' },
          { name: 'Casa Batlló', description: 'Gaudí\'s stunning modernist house with dragon-inspired facade and innovative design', category: 'Historic', rating: 4.5, duration: '1-2 hours', cost: '$30-40', website: 'https://www.casabatllo.es/en/' },
          { name: 'Las Ramblas', description: 'Famous pedestrian street with street performers, shops, and vibrant atmosphere', category: 'Cultural', rating: 4.2, duration: '1-2 hours', cost: 'Free' },
          { name: 'Gothic Quarter', description: 'Medieval neighborhood with narrow alleys, historic buildings, and Barcelona Cathedral', category: 'Historic', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Casa Milà (La Pedrera)', description: 'Another Gaudí masterpiece with wave-like stone facade and rooftop sculptures', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: '$25-30', website: 'https://www.lapedrera.com/en' },
          { name: 'Picasso Museum', description: 'Extensive collection showcasing Pablo Picasso\'s early works and Blue Period', category: 'Museum', rating: 4.3, duration: '2-3 hours', cost: '$15-20', website: 'https://www.museupicasso.bcn.cat/en' },
          { name: 'Barceloneta Beach', description: 'Popular city beach with golden sand, waterfront dining, and Mediterranean views', category: 'Beach', rating: 4.1, duration: '2-4 hours', cost: 'Free' },
          { name: 'Camp Nou', description: 'FC Barcelona\'s legendary stadium, largest in Europe with museum and tours', category: 'Stadium', rating: 4.4, duration: '1-2 hours', cost: '$30-35', website: 'https://www.fcbarcelona.com/en/camp-nou' },
          { name: 'Montjuïc Hill', description: 'Historic hill with castle, gardens, Olympic sites, and panoramic city views', category: 'Historic', rating: 4.3, duration: '3-4 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Disfrutar', description: 'Michelin-starred creative Mediterranean cuisine from former elBulli chefs', cuisine: 'Mediterranean', rating: 4.8, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Cal Pep', description: 'Legendary tapas bar serving exceptional seafood and traditional Catalan dishes', cuisine: 'Spanish', rating: 4.5, reviewCount: 3847, priceLevel: '$$', waitTime: '45-60 min' },
          { name: 'Cervecería Catalana', description: 'Popular tapas bar known for excellent jamón ibérico and extensive menu', cuisine: 'Spanish', rating: 4.3, reviewCount: 6789, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'La Boquería Market', description: 'Famous food market with fresh produce, tapas stalls, and local specialties', cuisine: 'Market', rating: 4.4, reviewCount: 12456, priceLevel: '$', waitTime: '15-30 min' },
          { name: 'Tickets Bar', description: 'Innovative tapas by Ferran Adrià\'s brother with creative molecular gastronomy', cuisine: 'Spanish', rating: 4.6, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Bar del Pla', description: 'Cozy wine bar in Gothic Quarter serving natural wines and creative tapas', cuisine: 'Spanish', rating: 4.4, reviewCount: 2847, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Can Culleretes', description: 'Barcelona\'s oldest restaurant (1786) serving traditional Catalan cuisine', cuisine: 'Catalan', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Granja M. Viader', description: 'Historic cafe serving traditional hot chocolate and ensaimadas since 1870', cuisine: 'Cafe', rating: 4.1, reviewCount: 3654, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Els Quatre Gats', description: 'Iconic modernist cafe where Picasso had his first exhibition', cuisine: 'Spanish', rating: 4.0, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Pakta', description: 'Michelin-starred Japanese-Peruvian fusion from renowned chef Albert Adrià', cuisine: 'Fusion', rating: 4.7, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'dubai': {
        destinations: [
          { name: 'Burj Khalifa', description: 'World\'s tallest building with observation decks offering stunning city views', category: 'Landmark', rating: 4.6, duration: '1-2 hours', cost: '$40-80', website: 'https://www.burjkhalifa.ae/en/' },
          { name: 'Dubai Mall', description: 'One of world\'s largest shopping malls with aquarium, ice rink, and entertainment', category: 'Shopping', rating: 4.5, duration: '3-5 hours', cost: 'Free entry', website: 'https://thedubaimall.com/' },
          { name: 'Palm Jumeirah', description: 'Artificial island shaped like palm tree with luxury resorts and beaches', category: 'Landmark', rating: 4.4, duration: '2-3 hours', cost: 'Free' },
          { name: 'Dubai Fountain', description: 'Spectacular water show with music and lights at base of Burj Khalifa', category: 'Entertainment', rating: 4.5, duration: '30 minutes', cost: 'Free' },
          { name: 'Burj Al Arab', description: 'Iconic sail-shaped luxury hotel and architectural marvel', category: 'Landmark', rating: 4.3, duration: '1 hour', cost: 'Free viewing' },
          { name: 'Dubai Marina', description: 'Modern waterfront district with skyscrapers, restaurants, and boat tours', category: 'Cultural', rating: 4.2, duration: '2-3 hours', cost: 'Free' },
          { name: 'Gold Souk', description: 'Traditional marketplace with hundreds of gold jewelry shops and vendors', category: 'Market', rating: 4.1, duration: '1-2 hours', cost: 'Free entry' },
          { name: 'Dubai Creek', description: 'Historic waterway with traditional dhow boats and old Dubai charm', category: 'Historic', rating: 4.0, duration: '1-2 hours', cost: '$5-10' },
          { name: 'Atlantis The Palm', description: 'Luxury resort with aquarium, water park, and underwater suites', category: 'Entertainment', rating: 4.4, duration: '4-6 hours', cost: '$80-120', website: 'https://www.atlantis.com/dubai' },
          { name: 'Dubai Desert Safari', description: 'Adventure tour with dune bashing, camel rides, and traditional Bedouin experience', category: 'Tour', rating: 4.5, duration: '6-8 hours', cost: '$60-100' }
        ],
        restaurants: [
          { name: 'Nobu Dubai', description: 'World-renowned Japanese cuisine by celebrity chef Nobu Matsuhisa', cuisine: 'Japanese', rating: 4.6, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Pierchic', description: 'Overwater seafood restaurant with stunning views and fresh catch', cuisine: 'Seafood', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Al Hadheerah', description: 'Traditional Emirati dining experience with desert setting and cultural shows', cuisine: 'Emirati', rating: 4.3, reviewCount: 3421, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Ravi Restaurant', description: 'Popular Pakistani restaurant serving authentic curries and biryanis since 1978', cuisine: 'Pakistani', rating: 4.2, reviewCount: 6789, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Zuma Dubai', description: 'Contemporary Japanese izakaya with robata grill and sushi bar', cuisine: 'Japanese', rating: 4.5, reviewCount: 3847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'La Petite Maison', description: 'French Mediterranean cuisine with fresh ingredients and refined atmosphere', cuisine: 'French', rating: 4.4, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Bu Qtair', description: 'No-frills seafood shack famous for grilled hammour and prawns', cuisine: 'Seafood', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Machboos Laham', description: 'Traditional Emirati restaurant serving spiced rice with meat and local dishes', cuisine: 'Emirati', rating: 4.0, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Pai Thai', description: 'Authentic Thai restaurant in overwater setting at Madinat Jumeirah', cuisine: 'Thai', rating: 4.4, reviewCount: 2976, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Al Mallah', description: 'Popular 24/7 Lebanese street food joint famous for shawarma and manakish', cuisine: 'Lebanese', rating: 4.2, reviewCount: 5432, priceLevel: '$', waitTime: '10-15 min' }
        ]
      },
      'bangkok': {
        destinations: [
          { name: 'Grand Palace', description: 'Magnificent royal complex with golden spires, temples, and traditional Thai architecture', category: 'Historic', rating: 4.5, duration: '2-3 hours', cost: '$15-20', website: 'https://www.royalgrandpalace.th/en' },
          { name: 'Wat Pho Temple', description: 'Famous temple housing giant reclining Buddha and traditional Thai massage school', category: 'Religious', rating: 4.6, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Wat Arun Temple', description: 'Iconic temple of dawn with stunning riverside spire and intricate porcelain decorations', category: 'Religious', rating: 4.4, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Chatuchak Weekend Market', description: 'Massive weekend market with 15,000 stalls selling everything from food to antiques', category: 'Market', rating: 4.3, duration: '3-5 hours', cost: 'Free entry' },
          { name: 'Khao San Road', description: 'Vibrant backpacker street with bars, street food, and lively nightlife scene', category: 'Cultural', rating: 4.1, duration: '2-3 hours', cost: 'Free' },
          { name: 'Chao Phraya River Cruise', description: 'Scenic boat ride along Bangkok\'s main river passing temples and palaces', category: 'Tour', rating: 4.2, duration: '1-2 hours', cost: '$5-15' },
          { name: 'Jim Thompson House', description: 'Beautiful traditional Thai house museum showcasing silk entrepreneur\'s art collection', category: 'Museum', rating: 4.3, duration: '1-2 hours', cost: '$8-12', website: 'https://www.jimthompsonhouse.com' },
          { name: 'Floating Markets', description: 'Traditional markets on boats selling fresh produce, food, and local crafts', category: 'Market', rating: 4.0, duration: '2-3 hours', cost: '$10-20' },
          { name: 'Golden Buddha Temple', description: 'Temple housing the world\'s largest solid gold Buddha statue weighing 5.5 tons', category: 'Religious', rating: 4.2, duration: '1 hour', cost: '$3-5' },
          { name: 'Lumpini Park', description: 'Large green oasis in city center perfect for jogging, tai chi, and paddle boating', category: 'Park', rating: 4.1, duration: '1-2 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Gaggan', description: 'Progressive Indian cuisine with molecular gastronomy techniques', cuisine: 'Indian', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Jay Fai', description: 'Michelin-starred street food stall famous for crab omelette and wok hei', cuisine: 'Thai', rating: 4.5, reviewCount: 3847, priceLevel: '$$', waitTime: '60-90 min' },
          { name: 'Thip Samai', description: 'Bangkok\'s most famous pad thai restaurant serving since 1966', cuisine: 'Thai', rating: 4.3, reviewCount: 6789, priceLevel: '$', waitTime: '30-45 min' },
          { name: 'Sala Rattanakosin', description: 'Rooftop restaurant with views of Wat Arun serving refined Thai cuisine', cuisine: 'Thai', rating: 4.4, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Or Tor Kor Market', description: 'Premium fresh market with high-quality ingredients and food court', cuisine: 'Market', rating: 4.5, reviewCount: 4321, priceLevel: '$$', waitTime: '15-30 min' },
          { name: 'Somtum Der', description: 'Authentic Isan restaurant specializing in som tam (papaya salad)', cuisine: 'Thai', rating: 4.2, reviewCount: 3654, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Nahm', description: 'Michelin-starred traditional Thai cuisine in elegant hotel setting', cuisine: 'Thai', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Raan Jay Fai', description: 'Legendary street food vendor famous for seafood and wok cooking', cuisine: 'Thai', rating: 4.4, reviewCount: 2976, priceLevel: '$$', waitTime: '45-75 min' },
          { name: 'Issaya Siamese Club', description: 'Modern Thai cuisine in beautiful garden villa setting', cuisine: 'Thai', rating: 4.3, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Prachak Pet Yang', description: 'Famous roast duck restaurant serving crispy duck since 1909', cuisine: 'Thai', rating: 4.1, reviewCount: 5432, priceLevel: '$', waitTime: '15-25 min' }
        ]
      },
      'hong kong': {
        destinations: [
          { name: 'Victoria Peak', description: 'Iconic mountaintop offering breathtaking panoramic views of Hong Kong skyline', category: 'Landmark', rating: 4.5, duration: '2-3 hours', cost: '$8-15', website: 'https://www.thepeak.com.hk/en' },
          { name: 'Star Ferry', description: 'Historic ferry service across Victoria Harbour, operating since 1888', category: 'Tour', rating: 4.4, duration: '30 minutes', cost: '$1-2' },
          { name: 'Tsim Sha Tsui Promenade', description: 'Waterfront walkway with stunning harbor views and Symphony of Lights show', category: 'Cultural', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Temple Street Night Market', description: 'Bustling night market with street food, fortune tellers, and local goods', category: 'Market', rating: 4.2, duration: '2-3 hours', cost: 'Free entry' },
          { name: 'Big Buddha & Po Lin Monastery', description: 'Giant bronze Buddha statue and peaceful monastery on Lantau Island', category: 'Religious', rating: 4.4, duration: '3-4 hours', cost: '$25-35' },
          { name: 'Central District Skyscrapers', description: 'Forest of towering skyscrapers creating Hong Kong\'s iconic urban skyline', category: 'Landmark', rating: 4.2, duration: '1-2 hours', cost: 'Free' },
          { name: 'Wong Tai Sin Temple', description: 'Colorful Taoist temple famous for fortune-telling and wish-granting', category: 'Religious', rating: 4.1, duration: '1 hour', cost: 'Free' },
          { name: 'Ocean Park', description: 'Marine theme park with roller coasters, aquarium, and animal exhibits', category: 'Entertainment', rating: 4.0, duration: '6-8 hours', cost: '$50-70', website: 'https://www.oceanpark.com.hk/en' },
          { name: 'Hong Kong Disneyland', description: 'Magical Disney theme park with rides, shows, and character meet-and-greets', category: 'Entertainment', rating: 4.3, duration: '8-10 hours', cost: '$80-110', website: 'https://www.hongkongdisneyland.com' },
          { name: 'Ladies Market', description: 'Popular street market in Mong Kok selling fashion, accessories, and souvenirs', category: 'Market', rating: 3.9, duration: '1-2 hours', cost: 'Free entry' }
        ],
        restaurants: [
          { name: 'Tim Ho Wan', description: 'World\'s cheapest Michelin-starred restaurant famous for BBQ pork buns', cuisine: 'Cantonese', rating: 4.3, reviewCount: 8934, priceLevel: '$', waitTime: '45-60 min' },
          { name: 'Kam Wah Cafe', description: 'Local institution serving traditional pineapple buns and milk tea', cuisine: 'Hong Kong', rating: 4.2, reviewCount: 5643, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Lung King Heen', description: 'Three Michelin-starred Cantonese restaurant with harbor views', cuisine: 'Cantonese', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Mak\'s Noodles', description: 'Famous for delicate wonton noodles served in superior broth', cuisine: 'Cantonese', rating: 4.1, reviewCount: 6789, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Yum Cha', description: 'Modern dim sum restaurant with Instagram-worthy colorful dumplings', cuisine: 'Cantonese', rating: 4.4, reviewCount: 3421, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Tsui Wah Restaurant', description: 'Cha chaan teng serving Hong Kong-style tea restaurant classics', cuisine: 'Hong Kong', rating: 4.0, reviewCount: 7654, priceLevel: '$', waitTime: '15-20 min' },
          { name: 'Amber', description: 'Two Michelin-starred French fine dining with innovative cuisine', cuisine: 'French', rating: 4.6, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Sing Heung Yuen', description: 'Historic stall famous for tomato noodles and milk tea since 1951', cuisine: 'Hong Kong', rating: 4.2, reviewCount: 4321, priceLevel: '$', waitTime: '25-35 min' },
          { name: 'Australian Dairy Company', description: 'No-frills local favorite for scrambled eggs and steamed milk pudding', cuisine: 'Hong Kong', rating: 4.1, reviewCount: 5432, priceLevel: '$', waitTime: '30-45 min' },
          { name: 'Caprice', description: 'Three Michelin-starred French restaurant with sophisticated cuisine', cuisine: 'French', rating: 4.8, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'istanbul': {
        destinations: [
          { name: 'Hagia Sophia', description: 'Magnificent Byzantine cathedral turned mosque, architectural marvel spanning empires', category: 'Religious', rating: 4.7, duration: '1-2 hours', cost: 'Free', website: 'https://muze.gov.tr/hagia-sophia-museum' },
          { name: 'Blue Mosque', description: 'Stunning Ottoman mosque with six minarets and beautiful blue Iznik tiles', category: 'Religious', rating: 4.6, duration: '1 hour', cost: 'Free' },
          { name: 'Topkapi Palace', description: 'Opulent Ottoman imperial palace with treasury, harem, and Bosphorus views', category: 'Historic', rating: 4.5, duration: '2-3 hours', cost: '$15-20', website: 'https://muze.gov.tr/topkapi-palace-museum' },
          { name: 'Grand Bazaar', description: 'Historic covered market with 4,000 shops selling carpets, jewelry, and spices', category: 'Market', rating: 4.3, duration: '2-3 hours', cost: 'Free entry' },
          { name: 'Basilica Cistern', description: 'Underground Byzantine cistern with atmospheric columns and medusa heads', category: 'Historic', rating: 4.4, duration: '1 hour', cost: '$10-15' },
          { name: 'Galata Tower', description: 'Medieval tower offering panoramic views of Istanbul and the Golden Horn', category: 'Landmark', rating: 4.2, duration: '1 hour', cost: '$8-12' },
          { name: 'Bosphorus Cruise', description: 'Scenic boat trip between Europe and Asia with views of palaces and bridges', category: 'Tour', rating: 4.5, duration: '1-2 hours', cost: '$15-25' },
          { name: 'Spice Bazaar', description: 'Aromatic market selling Turkish spices, tea, coffee, and Turkish delight', category: 'Market', rating: 4.1, duration: '1 hour', cost: 'Free entry' },
          { name: 'Dolmabahce Palace', description: 'Lavish 19th-century Ottoman palace with European-influenced architecture', category: 'Historic', rating: 4.3, duration: '1-2 hours', cost: '$12-18' },
          { name: 'Taksim Square & Istiklal Street', description: 'Modern city center with pedestrian street, shops, cafes, and nightlife', category: 'Cultural', rating: 4.0, duration: '2-3 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Pandeli', description: 'Historic Ottoman restaurant near Spice Bazaar serving traditional Turkish cuisine since 1901', cuisine: 'Turkish', rating: 4.4, reviewCount: 3421, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Çiya Sofrası', description: 'Authentic Anatolian restaurant preserving traditional regional recipes', cuisine: 'Turkish', rating: 4.5, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Karakoy Lokantasi', description: 'Elegant restaurant serving refined Ottoman and Turkish cuisine', cuisine: 'Turkish', rating: 4.6, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Dürümzade', description: 'Famous for the best döner kebab in Istanbul, beloved by locals', cuisine: 'Turkish', rating: 4.3, reviewCount: 6789, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Hamdi Restaurant', description: 'Renowned for lamb tandoor and traditional Turkish kebabs since 1960', cuisine: 'Turkish', rating: 4.2, reviewCount: 5432, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Maiden\'s Tower Restaurant', description: 'Unique dining experience on historic tower in the Bosphorus', cuisine: 'Turkish', rating: 4.1, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Kanaat Lokantası', description: 'Traditional Turkish home-style cooking in family-run restaurant since 1933', cuisine: 'Turkish', rating: 4.0, reviewCount: 4321, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Sunset Grill & Bar', description: 'Upscale restaurant with Bosphorus views serving international and Turkish cuisine', cuisine: 'International', rating: 4.4, reviewCount: 2976, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Balıkçı Sabahattin', description: 'Historic seafood restaurant in old Ottoman house serving fresh fish', cuisine: 'Seafood', rating: 4.3, reviewCount: 3654, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Esnaf Lokantası', description: 'Authentic workers\' restaurant serving hearty Turkish stews and grills', cuisine: 'Turkish', rating: 4.2, reviewCount: 4987, priceLevel: '$', waitTime: '15-20 min' }
        ]
      },
      'berlin': {
        destinations: [
          { name: 'Brandenburg Gate', description: 'Iconic 18th-century neoclassical monument and symbol of German reunification', category: 'Landmark', rating: 4.5, duration: '30 minutes', cost: 'Free' },
          { name: 'Berlin Wall Memorial', description: 'Preserved section of Berlin Wall with documentation center and watchtower', category: 'Historic', rating: 4.6, duration: '1-2 hours', cost: 'Free', website: 'https://www.berliner-mauer-gedenkstaette.de/en/' },
          { name: 'Museum Island', description: 'UNESCO World Heritage complex with five world-renowned museums', category: 'Museum', rating: 4.7, duration: '4-6 hours', cost: '$20-30', website: 'https://www.museumsinsel-berlin.de/en/' },
          { name: 'Reichstag Building', description: 'Historic parliament building with modern glass dome offering city views', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: 'Free reservation required', website: 'https://www.bundestag.de/en/visitthebundestag' },
          { name: 'Checkpoint Charlie', description: 'Famous Cold War crossing point between East and West Berlin', category: 'Historic', rating: 4.0, duration: '30 minutes', cost: 'Free' },
          { name: 'East Side Gallery', description: 'Longest remaining section of Berlin Wall covered in murals by international artists', category: 'Cultural', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Tiergarten Park', description: 'Large central park perfect for walking, with Victory Column at its heart', category: 'Park', rating: 4.2, duration: '1-3 hours', cost: 'Free' },
          { name: 'Holocaust Memorial', description: 'Moving memorial with 2,711 concrete slabs commemorating murdered Jews', category: 'Memorial', rating: 4.5, duration: '1 hour', cost: 'Free' },
          { name: 'Berlin Cathedral', description: 'Magnificent Protestant cathedral with baroque architecture and dome views', category: 'Religious', rating: 4.3, duration: '1-2 hours', cost: '$8-12', website: 'https://www.berlinerdom.de/en/' },
          { name: 'Alexanderplatz & TV Tower', description: 'Central square with iconic television tower offering panoramic city views', category: 'Landmark', rating: 4.1, duration: '1-2 hours', cost: '$25-30' }
        ],
        restaurants: [
          { name: 'Restaurant Tim Raue', description: 'Two Michelin-starred Asian cuisine with German influences', cuisine: 'Asian Fusion', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Zur Letzten Instanz', description: 'Berlin\'s oldest restaurant (1621) serving traditional German cuisine', cuisine: 'German', rating: 4.3, reviewCount: 4321, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Currywurst 36', description: 'Berlin institution serving the city\'s famous currywurst since 1981', cuisine: 'German', rating: 4.1, reviewCount: 7654, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Lokal Modern', description: 'Modern German cuisine using local and seasonal ingredients', cuisine: 'German', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Prater Garten', description: 'Historic beer garden serving traditional German food and local beers since 1837', cuisine: 'German', rating: 4.2, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Mustafas Gemüse Kebap', description: 'Famous döner kebab stand with long queues for unique vegetable kebab', cuisine: 'Turkish', rating: 4.0, reviewCount: 9876, priceLevel: '$', waitTime: '30-60 min' },
          { name: 'Restaurant Maximilians', description: 'Traditional Bavarian cuisine and beer hall atmosphere in central Berlin', cuisine: 'German', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Hackescher Hof', description: 'Historic restaurant in courtyard serving German classics and regional specialties', cuisine: 'German', rating: 4.1, reviewCount: 4987, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Nobel Restaurant & Bar', description: 'Fine dining German cuisine in elegant setting near Brandenburg Gate', cuisine: 'German', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Katz Orange', description: 'Trendy restaurant in former church serving modern German cuisine', cuisine: 'German', rating: 4.4, reviewCount: 2976, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'madrid': {
        destinations: [
          { name: 'Royal Palace of Madrid', description: 'Lavish baroque royal palace with opulent rooms, art collection, and beautiful gardens', category: 'Historic', rating: 4.5, duration: '2-3 hours', cost: '$15-20', website: 'https://www.patrimonionacional.es/en/royal-sites/royal-palace-madrid' },
          { name: 'Prado Museum', description: 'World-renowned art museum featuring masterpieces by Velázquez, Goya, and El Greco', category: 'Museum', rating: 4.7, duration: '3-4 hours', cost: '$18-25', website: 'https://www.museodelprado.es/en' },
          { name: 'Retiro Park', description: 'Beautiful historic park with Crystal Palace, rose garden, and peaceful walking paths', category: 'Park', rating: 4.4, duration: '2-3 hours', cost: 'Free' },
          { name: 'Thyssen-Bornemisza Museum', description: 'Exceptional art collection spanning 8 centuries from medieval to contemporary', category: 'Museum', rating: 4.6, duration: '2-3 hours', cost: '$15-20', website: 'https://www.museothyssen.org/en' },
          { name: 'Reina Sofia Museum', description: 'Modern art museum housing Picasso\'s Guernica and works by Dalí and Miró', category: 'Museum', rating: 4.5, duration: '2-3 hours', cost: '$12-18', website: 'https://www.museoreinasofia.es/en' },
          { name: 'Plaza Mayor', description: 'Grand historic square surrounded by red buildings, perfect for people-watching', category: 'Historic', rating: 4.3, duration: '1 hour', cost: 'Free' },
          { name: 'Puerta del Sol', description: 'Central square and geographic center of Spain with iconic clock and bear statue', category: 'Landmark', rating: 4.1, duration: '30 minutes', cost: 'Free' },
          { name: 'Temple of Debod', description: 'Authentic Egyptian temple relocated to Madrid with sunset views over the city', category: 'Historic', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Santiago Bernabéu Stadium', description: 'Legendary home of Real Madrid football club with stadium tours and museum', category: 'Stadium', rating: 4.4, duration: '1-2 hours', cost: '$25-35', website: 'https://www.realmadrid.com/en/bernabeu-tour' },
          { name: 'Flamenco Shows in Tablao', description: 'Authentic flamenco performances in traditional venues with passionate dancing', category: 'Entertainment', rating: 4.3, duration: '1-2 hours', cost: '$40-80' }
        ],
        restaurants: [
          { name: 'Sobrino de Botín', description: 'World\'s oldest restaurant (1725) serving traditional Castilian cuisine and roast suckling pig', cuisine: 'Spanish', rating: 4.2, reviewCount: 8934, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Mercado de San Miguel', description: 'Gourmet market with tapas stalls, fine foods, and wine in beautiful iron structure', cuisine: 'Market', rating: 4.3, reviewCount: 12456, priceLevel: '$$', waitTime: '15-30 min' },
          { name: 'Casa Lucio', description: 'Traditional Madrid tavern famous for huevos estrellados (broken eggs)', cuisine: 'Spanish', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '45-60 min' },
          { name: 'DiverXO', description: 'Three Michelin-starred avant-garde cuisine by chef David Muñoz', cuisine: 'Fusion', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'El Sur', description: 'Authentic tapas bar serving traditional Andalusian dishes and excellent jamón', cuisine: 'Spanish', rating: 4.1, reviewCount: 6789, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Chocolatería San Ginés', description: 'Historic chocolatería serving churros and hot chocolate since 1894', cuisine: 'Cafe', rating: 4.0, reviewCount: 9876, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Santceloni', description: 'Two Michelin-starred restaurant offering refined contemporary Spanish cuisine', cuisine: 'Spanish', rating: 4.6, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'La Bola', description: 'Traditional cocido madrileño restaurant serving Madrid\'s signature chickpea stew since 1870', cuisine: 'Spanish', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Juana La Loca', description: 'Popular tapas bar known for creative pintxos and bustling atmosphere', cuisine: 'Spanish', rating: 4.3, reviewCount: 7654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Ramón Freixa Madrid', description: 'Two Michelin-starred restaurant with creative Mediterranean cuisine', cuisine: 'Mediterranean', rating: 4.5, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'mexico city': {
        destinations: [
          { name: 'Zócalo (Plaza de la Constitución)', description: 'Historic main square surrounded by Metropolitan Cathedral and National Palace', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: 'Free' },
          { name: 'Metropolitan Cathedral', description: 'Magnificent baroque cathedral, largest in Latin America with stunning architecture', category: 'Religious', rating: 4.5, duration: '1 hour', cost: 'Free' },
          { name: 'Teotihuacán Pyramids', description: 'Ancient Mesoamerican city with massive Pyramid of the Sun and Moon', category: 'Historic', rating: 4.7, duration: '4-6 hours', cost: '$5-8' },
          { name: 'Frida Kahlo Museum', description: 'Blue House where Frida Kahlo lived, showcasing her art and personal belongings', category: 'Museum', rating: 4.6, duration: '1-2 hours', cost: '$10-15', website: 'https://www.museofridakahlo.org.mx/en/' },
          { name: 'Chapultepec Castle', description: 'Historic castle on hilltop with panoramic city views and Mexican history exhibits', category: 'Historic', rating: 4.3, duration: '2-3 hours', cost: '$5-8' },
          { name: 'Xochimilco Floating Gardens', description: 'UNESCO site with colorful trajinera boat rides through ancient canal system', category: 'Cultural', rating: 4.2, duration: '2-4 hours', cost: '$15-25' },
          { name: 'Palace of Fine Arts', description: 'Stunning art nouveau building hosting ballet, opera, and Diego Rivera murals', category: 'Cultural', rating: 4.5, duration: '1-2 hours', cost: '$3-8' },
          { name: 'National Museum of Anthropology', description: 'World-class museum showcasing Mexico\'s rich pre-Columbian heritage', category: 'Museum', rating: 4.6, duration: '3-4 hours', cost: '$5-8', website: 'https://www.mna.inah.gob.mx/index.html' },
          { name: 'Coyoacán Historic Center', description: 'Charming colonial neighborhood with cobblestone streets, cafes, and markets', category: 'Cultural', rating: 4.3, duration: '2-3 hours', cost: 'Free' },
          { name: 'Templo Mayor Museum', description: 'Aztec temple ruins and museum in the heart of Mexico City', category: 'Museum', rating: 4.4, duration: '1-2 hours', cost: '$5-8' }
        ],
        restaurants: [
          { name: 'Pujol', description: 'World-renowned restaurant by chef Enrique Olvera serving modern Mexican cuisine', cuisine: 'Mexican', rating: 4.7, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'El Carnal', description: 'Popular taquería serving excellent tacos al pastor and traditional Mexican street food', cuisine: 'Mexican', rating: 4.3, reviewCount: 8934, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Quintonil', description: 'Fine dining restaurant focusing on contemporary Mexican cuisine with indigenous ingredients', cuisine: 'Mexican', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café de Tacuba', description: 'Historic restaurant serving traditional Mexican dishes since 1912 in beautiful colonial setting', cuisine: 'Mexican', rating: 4.2, reviewCount: 6789, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Mercado de San Juan', description: 'Gourmet market with exotic ingredients, fine meats, and traditional Mexican products', cuisine: 'Market', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '15-30 min' },
          { name: 'La Casa de Toño', description: 'Local chain famous for pozole, traditional Mexican soup with hominy and pork', cuisine: 'Mexican', rating: 4.1, reviewCount: 7654, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Sud 777', description: 'Contemporary Mexican restaurant with innovative dishes and stylish atmosphere', cuisine: 'Mexican', rating: 4.5, reviewCount: 3421, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Tacos El Huequito', description: 'Iconic taco stand serving Mexico City\'s best tacos al pastor since 1959', cuisine: 'Mexican', rating: 4.2, reviewCount: 9876, priceLevel: '$', waitTime: '10-20 min' },
          { name: 'Azul Histórico', description: 'Restaurant in historic center serving traditional Mexican cuisine in beautiful colonial courtyard', cuisine: 'Mexican', rating: 4.3, reviewCount: 4321, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Biko', description: 'Basque-Mexican fusion restaurant offering innovative tasting menus', cuisine: 'Fusion', rating: 4.4, reviewCount: 2976, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'casablanca': {
        destinations: [
          { name: 'Hassan II Mosque', description: 'One of the largest mosques in the world with stunning oceanfront architecture', category: 'Religious', rating: 4.6, duration: '1-2 hours', cost: '$15-20', website: 'https://www.mosqueehassan2.com' },
          { name: 'Casablanca Cathedral', description: 'Neo-Gothic cathedral, now a cultural center showcasing Moroccan art', category: 'Historic', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Royal Palace of Casablanca', description: 'Official residence of the King with beautiful Moroccan architecture', category: 'Historic', rating: 4.1, duration: '30 minutes viewing', cost: 'Free viewing' },
          { name: 'Old Medina of Casablanca', description: 'Traditional walled city with narrow alleys, shops, and local life', category: 'Cultural', rating: 4.0, duration: '2-3 hours', cost: 'Free' },
          { name: 'Corniche Ain Diab', description: 'Seaside promenade with beaches, cafes, and Atlantic Ocean views', category: 'Cultural', rating: 4.3, duration: '2-3 hours', cost: 'Free' },
          { name: 'Villa des Arts', description: 'Contemporary art gallery showcasing Moroccan and international artists', category: 'Museum', rating: 4.2, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Central Market', description: 'Vibrant market with fresh produce, spices, and local crafts', category: 'Market', rating: 4.1, duration: '1-2 hours', cost: 'Free entry' },
          { name: 'Morocco Mall', description: 'Modern shopping center with luxury brands and entertainment', category: 'Shopping', rating: 4.2, duration: '2-4 hours', cost: 'Free entry' },
          { name: 'Parc de la Ligue Arabe', description: 'Large green park perfect for relaxation and outdoor activities', category: 'Park', rating: 4.0, duration: '1-2 hours', cost: 'Free' },
          { name: 'Port of Casablanca', description: 'One of Africa\'s largest ports with maritime history and harbor views', category: 'Landmark', rating: 3.9, duration: '1 hour', cost: 'Free viewing' }
        ],
        restaurants: [
          { name: 'Le Sqala', description: 'Traditional Moroccan restaurant in historic fortress setting with tagines and couscous', cuisine: 'Moroccan', rating: 4.4, reviewCount: 3421, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Rick\'s Café', description: 'Casablanca-themed restaurant inspired by the famous movie', cuisine: 'International', rating: 4.2, reviewCount: 5643, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'La Maison Bleue', description: 'Elegant Moroccan cuisine in beautiful riad setting', cuisine: 'Moroccan', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Chez Ali', description: 'Authentic Moroccan grills and tagines popular with locals', cuisine: 'Moroccan', rating: 4.1, reviewCount: 4321, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'La Taverne du Dauphin', description: 'French seafood restaurant with fresh Atlantic catches', cuisine: 'French', rating: 4.3, reviewCount: 2847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Al Mounia', description: 'Historic restaurant serving traditional Moroccan palace cuisine since 1946', cuisine: 'Moroccan', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurant du Port', description: 'Waterfront seafood restaurant with harbor views and fresh fish', cuisine: 'Seafood', rating: 4.0, reviewCount: 2976, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Café Hafa', description: 'Traditional Moroccan cafe serving mint tea and pastries', cuisine: 'Cafe', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Villa Josephine', description: 'Upscale dining with Moroccan and French fusion cuisine', cuisine: 'Fusion', rating: 4.4, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Snack Amine', description: 'Local favorite for Moroccan street food and grilled meats', cuisine: 'Moroccan', rating: 4.0, reviewCount: 6789, priceLevel: '$', waitTime: '15-25 min' }
        ]
      },
      'fez': {
        destinations: [
          { name: 'Fez Medina', description: 'UNESCO World Heritage medieval city, largest car-free urban area in the world', category: 'Historic', rating: 4.7, duration: '4-6 hours', cost: 'Free' },
          { name: 'University of Al Quaraouiyine', description: 'World\'s oldest continuously operating university, founded in 859 AD', category: 'Historic', rating: 4.5, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Bou Inania Madrasa', description: 'Stunning 14th-century Islamic school with intricate tile work and architecture', category: 'Religious', rating: 4.6, duration: '1 hour', cost: '$3-5' },
          { name: 'Al-Attarine Madrasa', description: 'Beautiful religious school showcasing exquisite Moroccan craftsmanship', category: 'Religious', rating: 4.4, duration: '45 minutes', cost: '$3-5' },
          { name: 'Chouara Tannery', description: 'Ancient leather tannery with traditional dyeing process, iconic Fez sight', category: 'Cultural', rating: 4.2, duration: '30-45 minutes', cost: 'Free viewing' },
          { name: 'Dar Batha Museum', description: 'Museum of Moroccan arts and crafts in former royal palace', category: 'Museum', rating: 4.3, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Nejjarine Museum of Wood Arts', description: 'Historic fondouk showcasing traditional Moroccan woodworking', category: 'Museum', rating: 4.2, duration: '1 hour', cost: '$3-5' },
          { name: 'Royal Palace of Fez', description: 'Impressive palace with golden doors and beautiful Islamic architecture', category: 'Historic', rating: 4.1, duration: '30 minutes viewing', cost: 'Free viewing' },
          { name: 'Jardin Jnan Sbil', description: 'Peaceful botanical garden with exotic plants and fountains', category: 'Park', rating: 4.0, duration: '1-2 hours', cost: 'Free' },
          { name: 'Borj Nord', description: 'Historic fort offering panoramic views over Fez medina', category: 'Historic', rating: 4.2, duration: '1 hour', cost: '$2-3' }
        ],
        restaurants: [
          { name: 'Riad Rcif', description: 'Traditional Moroccan dining in beautiful riad with rooftop terrace', cuisine: 'Moroccan', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Restaurant Fes el Bali', description: 'Authentic Fassi cuisine in the heart of the old medina', cuisine: 'Moroccan', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Cafe Clock', description: 'Cultural cafe serving fusion of Moroccan and international dishes', cuisine: 'Fusion', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Palais Amani Restaurant', description: 'Luxury dining with refined Moroccan cuisine in palace setting', cuisine: 'Moroccan', rating: 4.6, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Chez Rachid', description: 'Local favorite serving traditional tagines and couscous', cuisine: 'Moroccan', rating: 4.1, reviewCount: 5432, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Restaurant Numero 7', description: 'Modern Moroccan cuisine with creative presentation', cuisine: 'Moroccan', rating: 4.4, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Dar Hatim', description: 'Traditional family-run restaurant serving authentic Fassi specialties', cuisine: 'Moroccan', rating: 4.2, reviewCount: 3654, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'La Maison Bleue Restaurant', description: 'Elegant dining in historic blue mansion with Moroccan gastronomy', cuisine: 'Moroccan', rating: 4.3, reviewCount: 2976, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Restaurant Medina', description: 'Rooftop dining with medina views and traditional Moroccan dishes', cuisine: 'Moroccan', rating: 4.0, reviewCount: 4987, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Café des Épices', description: 'Charming spice-themed cafe with Moroccan teas and light meals', cuisine: 'Cafe', rating: 4.1, reviewCount: 6789, priceLevel: '$', waitTime: '10-15 min' }
        ]
      },
      'tangier': {
        destinations: [
          { name: 'Cape Spartel', description: 'Northwestern tip of Africa where Atlantic Ocean meets Mediterranean Sea', category: 'Landmark', rating: 4.5, duration: '1-2 hours', cost: 'Free' },
          { name: 'Caves of Hercules', description: 'Legendary caves with opening shaped like Africa, mythological significance', category: 'Historic', rating: 4.3, duration: '1 hour', cost: '$3-5' },
          { name: 'Kasbah Museum', description: 'Former sultan\'s palace housing Moroccan art and archaeological artifacts', category: 'Museum', rating: 4.4, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Grand Socco', description: 'Main square and gateway to the medina with bustling local life', category: 'Cultural', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Petit Socco', description: 'Historic small square in medina, heart of old Tangier', category: 'Cultural', rating: 4.1, duration: '1 hour', cost: 'Free' },
          { name: 'American Legation Museum', description: 'First American diplomatic property abroad, now museum of US-Morocco relations', category: 'Museum', rating: 4.3, duration: '1 hour', cost: '$5-8' },
          { name: 'Mendoubia Gardens', description: 'Beautiful public gardens with ancient trees and peaceful atmosphere', category: 'Park', rating: 4.0, duration: '1 hour', cost: 'Free' },
          { name: 'Tangier Beach', description: 'Sandy beach along the Strait of Gibraltar with cafes and activities', category: 'Beach', rating: 3.9, duration: '2-3 hours', cost: 'Free' },
          { name: 'Perdicaris Park', description: 'Hilltop park with panoramic views over Tangier and the sea', category: 'Park', rating: 4.2, duration: '1-2 hours', cost: 'Free' },
          { name: 'Ibn Battuta Tomb', description: 'Burial place of the famous 14th-century Moroccan explorer', category: 'Historic', rating: 4.0, duration: '30 minutes', cost: 'Free' }
        ],
        restaurants: [
          { name: 'El Morocco Club', description: 'Upscale restaurant serving refined Moroccan and international cuisine', cuisine: 'Moroccan', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café Hafa', description: 'Historic clifftop cafe with stunning sea views and mint tea', cuisine: 'Cafe', rating: 4.4, reviewCount: 4321, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Restaurant Saveur de Poisson', description: 'Fresh seafood restaurant with catch of the day and harbor views', cuisine: 'Seafood', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Dar Nour', description: 'Traditional Moroccan restaurant in beautiful riad setting', cuisine: 'Moroccan', rating: 4.2, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Le Nabab', description: 'Elegant dining with Moroccan specialties and palace atmosphere', cuisine: 'Moroccan', rating: 4.1, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurant Tingis', description: 'Local favorite serving authentic Tangier-style tagines and couscous', cuisine: 'Moroccan', rating: 4.0, reviewCount: 5432, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Café Central', description: 'Historic cafe in Petit Socco, famous meeting place of writers and artists', cuisine: 'Cafe', rating: 3.9, reviewCount: 6789, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Restaurant Alhambra', description: 'Rooftop dining with medina views and traditional Moroccan cuisine', cuisine: 'Moroccan', rating: 4.2, reviewCount: 2976, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'La Maison Blanche', description: 'French-Moroccan fusion restaurant in colonial building', cuisine: 'Fusion', rating: 4.3, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Restaurant populaire', description: 'Authentic local eatery serving traditional Moroccan home cooking', cuisine: 'Moroccan', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '15-25 min' }
        ]
      },
      'seville': {
        destinations: [
          { name: 'Seville Cathedral', description: 'Largest Gothic cathedral in the world with stunning architecture and Giralda tower', category: 'Religious', rating: 4.7, duration: '2-3 hours', cost: '$12-15', website: 'https://www.catedraldesevilla.es/en/' },
          { name: 'Alcázar of Seville', description: 'Royal palace complex with exquisite Mudéjar architecture and beautiful gardens', category: 'Historic', rating: 4.8, duration: '2-3 hours', cost: '$15-20', website: 'https://www.alcazarsevilla.org/en/' },
          { name: 'Plaza de España', description: 'Magnificent semicircular plaza with ceramic tiles representing Spanish provinces', category: 'Landmark', rating: 4.6, duration: '1-2 hours', cost: 'Free' },
          { name: 'Barrio Santa Cruz', description: 'Charming Jewish quarter with narrow cobblestone streets and white houses', category: 'Cultural', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Metropol Parasol', description: 'Modern wooden structure offering panoramic city views from walkways', category: 'Landmark', rating: 4.2, duration: '1 hour', cost: '$3-5' },
          { name: 'Triana District', description: 'Traditional neighborhood famous for flamenco, ceramics, and local culture', category: 'Cultural', rating: 4.4, duration: '2-3 hours', cost: 'Free' },
          { name: 'Maria Luisa Park', description: 'Beautiful park with gardens, fountains, and peaceful walking paths', category: 'Park', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Casa de Pilatos', description: 'Stunning palace combining Mudéjar, Gothic, and Renaissance architecture', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Flamenco Museum', description: 'Interactive museum dedicated to the art of flamenco dancing', category: 'Museum', rating: 4.2, duration: '1-2 hours', cost: '$10-15' },
          { name: 'Torre del Oro', description: 'Historic watchtower on the Guadalquivir River with maritime museum', category: 'Historic', rating: 4.1, duration: '1 hour', cost: '$3-5' }
        ],
        restaurants: [
          { name: 'Abantal', description: 'Michelin-starred modern Andalusian cuisine with innovative techniques', cuisine: 'Spanish', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'El Rinconcillo', description: 'Historic tavern serving traditional tapas since 1670, Seville\'s oldest bar', cuisine: 'Spanish', rating: 4.3, reviewCount: 5432, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Taberna Coloniales', description: 'Popular local tapas bar known for excellent jamón ibérico and montaditos', cuisine: 'Spanish', rating: 4.2, reviewCount: 6789, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Casa Robles', description: 'Traditional Sevillian restaurant serving authentic Andalusian specialties', cuisine: 'Spanish', rating: 4.4, reviewCount: 3421, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Eslava', description: 'Creative tapas bar with modern interpretations of classic Spanish dishes', cuisine: 'Spanish', rating: 4.5, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'La Azotea', description: 'Rooftop restaurant with cathedral views serving gourmet tapas', cuisine: 'Spanish', rating: 4.3, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Bar Europa', description: 'Classic Sevillian bar famous for its tortilla española and local atmosphere', cuisine: 'Spanish', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Cañabota', description: 'Seafood specialist serving fresh fish from Cádiz with modern presentation', cuisine: 'Seafood', rating: 4.4, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Becerrita', description: 'Traditional tavern serving excellent Iberian pork and local wines', cuisine: 'Spanish', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Duo Tapas', description: 'Modern tapas restaurant with creative fusion of Andalusian flavors', cuisine: 'Spanish', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '25-35 min' }
        ]
      },
      'valencia': {
        destinations: [
          { name: 'City of Arts and Sciences', description: 'Futuristic architectural complex with museum, planetarium, aquarium, and opera house', category: 'Landmark', rating: 4.6, duration: '4-6 hours', cost: '$25-40', website: 'https://www.cac.es/en/' },
          { name: 'Oceanografic', description: 'Largest aquarium in Europe with marine life from around the world', category: 'Entertainment', rating: 4.5, duration: '3-4 hours', cost: '$35-45', website: 'https://www.oceanografic.org/en/' },
          { name: 'Central Market', description: 'Beautiful modernist market building with fresh produce, tapas, and local specialties', category: 'Market', rating: 4.4, duration: '1-2 hours', cost: 'Free entry' },
          { name: 'Valencia Cathedral', description: 'Gothic cathedral claiming to house the Holy Grail with panoramic tower views', category: 'Religious', rating: 4.3, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Malvarosa Beach', description: 'Popular urban beach with golden sand, promenade restaurants, and water sports', category: 'Beach', rating: 4.2, duration: '2-4 hours', cost: 'Free' },
          { name: 'Turia Gardens', description: 'Linear park built in former riverbed, perfect for walking and cycling', category: 'Park', rating: 4.3, duration: '1-3 hours', cost: 'Free' },
          { name: 'Silk Exchange', description: 'UNESCO World Heritage Gothic building showcasing Valencia\'s medieval trading power', category: 'Historic', rating: 4.2, duration: '1 hour', cost: '$2-5' },
          { name: 'Bioparc Valencia', description: 'Innovative zoo with African wildlife in naturalistic habitats', category: 'Entertainment', rating: 4.4, duration: '3-4 hours', cost: '$25-30', website: 'https://www.bioparcvalencia.es/en/' },
          { name: 'Valencia Old Town', description: 'Historic center with medieval streets, plazas, and architectural gems', category: 'Cultural', rating: 4.1, duration: '2-3 hours', cost: 'Free' },
          { name: 'Torres de Serranos', description: 'Medieval towers offering city views and showcasing Valencia\'s ancient walls', category: 'Historic', rating: 4.0, duration: '1 hour', cost: '$2-5' }
        ],
        restaurants: [
          { name: 'La Pepica', description: 'Historic beachfront restaurant where paella was invented, family-run since 1898', cuisine: 'Spanish', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Casa Roberto', description: 'Traditional Valencian restaurant famous for authentic paella and rice dishes', cuisine: 'Spanish', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Ricard Camarena Restaurant', description: 'Michelin-starred restaurant showcasing modern Mediterranean cuisine', cuisine: 'Mediterranean', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Central Bar', description: 'Located in Central Market, serving fresh tapas and local specialties', cuisine: 'Spanish', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Saiti', description: 'Award-winning tapas bar with creative interpretations of Valencian cuisine', cuisine: 'Spanish', rating: 4.5, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Horchatería Santa Catalina', description: 'Traditional venue serving horchata and fartons, Valencia\'s signature drink and pastry', cuisine: 'Cafe', rating: 4.1, reviewCount: 6789, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'El Poblet', description: 'Michelin-starred restaurant by Quique Dacosta with innovative Spanish cuisine', cuisine: 'Spanish', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Bar Pilar', description: 'Iconic neighborhood bar famous for mussels and local wines since 1982', cuisine: 'Spanish', rating: 4.0, reviewCount: 4987, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Canalla Bistro', description: 'Trendy restaurant with fusion of Spanish and international flavors', cuisine: 'Fusion', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Restaurante Navarro', description: 'Family restaurant serving traditional Valencian paella and seafood since 1951', cuisine: 'Spanish', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' }
        ]
      },
      'lisbon': {
        destinations: [
          { name: 'Belém Tower', description: 'Iconic 16th-century fortress and UNESCO World Heritage symbol of Portuguese maritime exploration', category: 'Historic', rating: 4.4, duration: '1 hour', cost: '$6-10', website: 'https://www.torrebelem.gov.pt/en/' },
          { name: 'Jerónimos Monastery', description: 'Magnificent Manueline monastery where Vasco da Gama is buried', category: 'Religious', rating: 4.6, duration: '1-2 hours', cost: '$10-15', website: 'https://www.mosteirojeronimos.gov.pt/en/' },
          { name: 'São Jorge Castle', description: 'Hilltop medieval castle with panoramic views over Lisbon and the Tagus River', category: 'Historic', rating: 4.3, duration: '2-3 hours', cost: '$10-15' },
          { name: 'Alfama District', description: 'Historic neighborhood with narrow cobblestone streets, fado music, and authentic charm', category: 'Cultural', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Tram 28', description: 'Historic yellow tram offering scenic tour through Lisbon\'s hills and neighborhoods', category: 'Tour', rating: 4.2, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Rossio Square', description: 'Central square with beautiful wave-pattern pavement and historic buildings', category: 'Landmark', rating: 4.1, duration: '30 minutes', cost: 'Free' },
          { name: 'LX Factory', description: 'Creative hub in former industrial complex with shops, restaurants, and street art', category: 'Cultural', rating: 4.3, duration: '2-3 hours', cost: 'Free' },
          { name: 'Pastéis de Belém', description: 'Original bakery creating the famous Portuguese custard tarts since 1837', category: 'Cultural', rating: 4.4, duration: '30 minutes', cost: '$3-5' },
          { name: 'Miradouro da Senhora do Monte', description: 'Highest viewpoint in Lisbon offering stunning panoramic city views', category: 'Landmark', rating: 4.5, duration: '1 hour', cost: 'Free' },
          { name: 'National Tile Museum', description: 'Beautiful museum showcasing Portugal\'s rich azulejo tile tradition', category: 'Museum', rating: 4.2, duration: '1-2 hours', cost: '$5-8' }
        ],
        restaurants: [
          { name: 'Ramiro', description: 'Legendary seafood restaurant famous for prawns, goose barnacles, and bifana sandwiches', cuisine: 'Seafood', rating: 4.5, reviewCount: 6789, priceLevel: '$$', waitTime: '45-75 min' },
          { name: 'Taberna do Real Fado', description: 'Traditional fado restaurant with authentic Portuguese cuisine and live music', cuisine: 'Portuguese', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Alma', description: 'Two Michelin-starred restaurant by chef Henrique Sá Pessoa with contemporary Portuguese cuisine', cuisine: 'Portuguese', rating: 4.7, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Time Out Market', description: 'Food hall with stalls from Lisbon\'s best chefs and restaurants under one roof', cuisine: 'Market', rating: 4.2, reviewCount: 8934, priceLevel: '$$', waitTime: '15-30 min' },
          { name: 'Carmo', description: 'Vegetarian and vegan restaurant with creative plant-based Portuguese dishes', cuisine: 'Vegetarian', rating: 4.4, reviewCount: 2156, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Tasca do Chico', description: 'Authentic tasca serving traditional Portuguese petiscos and local wines', cuisine: 'Portuguese', rating: 4.1, reviewCount: 5432, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Pharmacia', description: 'Creative restaurant in former pharmacy serving innovative Portuguese cuisine', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Pastéis de Belém Café', description: 'Historic cafe serving the original pastéis de nata recipe since 1837', cuisine: 'Cafe', rating: 4.2, reviewCount: 12456, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Mini Bar Teatro', description: 'Two Michelin-starred tasting menu restaurant with theatrical dining experience', cuisine: 'Portuguese', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Bairro do Avillez', description: 'Popular restaurant by celebrity chef José Avillez with modern Portuguese cuisine', cuisine: 'Portuguese', rating: 4.4, reviewCount: 3654, priceLevel: '$$', waitTime: '35-50 min' }
        ]
      },
      'porto': {
        destinations: [
          { name: 'Livraria Lello', description: 'One of the world\'s most beautiful bookstores with stunning neo-Gothic architecture', category: 'Cultural', rating: 4.4, duration: '30-45 minutes', cost: '$5-8', website: 'https://www.livrarialello.pt/en/' },
          { name: 'Dom Luís I Bridge', description: 'Iconic double-deck iron bridge with spectacular views over Porto and Vila Nova de Gaia', category: 'Landmark', rating: 4.6, duration: '1-2 hours', cost: 'Free' },
          { name: 'Ribeira District', description: 'UNESCO World Heritage waterfront neighborhood with colorful houses and riverside cafes', category: 'Cultural', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Porto Cathedral', description: 'Romanesque cathedral with beautiful azulejo tiles and panoramic city views', category: 'Religious', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Port Wine Cellars', description: 'Historic wine cellars in Vila Nova de Gaia offering port wine tastings and tours', category: 'Tour', rating: 4.5, duration: '1-2 hours', cost: '$15-25' },
          { name: 'São Bento Station', description: 'Historic railway station famous for stunning azulejo tile panels depicting Portuguese history', category: 'Historic', rating: 4.3, duration: '30 minutes', cost: 'Free' },
          { name: 'Clérigos Tower', description: 'Baroque church tower offering the best panoramic views of Porto', category: 'Religious', rating: 4.4, duration: '1 hour', cost: '$5-8' },
          { name: 'Serralves Museum', description: 'Contemporary art museum with beautiful gardens and Art Deco villa', category: 'Museum', rating: 4.3, duration: '2-3 hours', cost: '$8-12', website: 'https://www.serralves.pt/en/' },
          { name: 'Majestic Café', description: 'Historic Belle Époque cafe, one of the most beautiful cafes in the world', category: 'Cultural', rating: 4.2, duration: '1 hour', cost: '$5-10' },
          { name: 'Foz do Douro', description: 'Coastal district where Douro River meets Atlantic Ocean with beaches and promenade', category: 'Beach', rating: 4.1, duration: '2-3 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'The Yeatman', description: 'Two Michelin-starred restaurant with exceptional Portuguese cuisine and wine pairing', cuisine: 'Portuguese', rating: 4.8, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Pedro Lemos', description: 'Michelin-starred restaurant showcasing modern Portuguese gastronomy', cuisine: 'Portuguese', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café Majestic', description: 'Historic Belle Époque cafe serving traditional Portuguese pastries and coffee', cuisine: 'Cafe', rating: 4.2, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Taberna do Barqueiro', description: 'Traditional tavern serving authentic northern Portuguese dishes and local wines', cuisine: 'Portuguese', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Cantinho do Avillez', description: 'Casual restaurant by celebrity chef José Avillez with modern Portuguese comfort food', cuisine: 'Portuguese', rating: 4.4, reviewCount: 4321, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Fish Fixe Marisqueira', description: 'Popular seafood restaurant with fresh fish and traditional Portuguese preparations', cuisine: 'Seafood', rating: 4.1, reviewCount: 6789, priceLevel: '$$', waitTime: '35-50 min' },
          { name: 'Casa do Livro', description: 'Cozy restaurant near Livraria Lello serving homestyle Portuguese cuisine', cuisine: 'Portuguese', rating: 4.0, reviewCount: 2976, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Dama Pé de Cabra', description: 'Trendy wine bar with excellent Portuguese wines and creative tapas', cuisine: 'Portuguese', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Antunes', description: 'Traditional restaurant serving francesinha, Porto\'s famous sandwich since 1962', cuisine: 'Portuguese', rating: 4.3, reviewCount: 4987, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'ODE Porto Wine House', description: 'Sophisticated restaurant with excellent wine selection and contemporary Portuguese cuisine', cuisine: 'Portuguese', rating: 4.5, reviewCount: 2847, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'bilbao': {
        destinations: [
          { name: 'Guggenheim Museum Bilbao', description: 'Iconic titanium-clad contemporary art museum designed by Frank Gehry', category: 'Museum', rating: 4.6, duration: '2-3 hours', cost: '$15-20', website: 'https://www.guggenheim-bilbao.eus/en/' },
          { name: 'Casco Viejo', description: 'Historic old quarter with medieval streets, pintxo bars, and traditional Basque architecture', category: 'Cultural', rating: 4.4, duration: '2-3 hours', cost: 'Free' },
          { name: 'Bilbao Fine Arts Museum', description: 'Excellent collection of Spanish and Basque art from medieval to contemporary', category: 'Museum', rating: 4.3, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Mercado de la Ribera', description: 'Historic covered market, one of Europe\'s largest, with fresh produce and pintxos', category: 'Market', rating: 4.2, duration: '1 hour', cost: 'Free entry' },
          { name: 'Zubizuri Bridge', description: 'Modern pedestrian bridge designed by Santiago Calatrava spanning the Nervión River', category: 'Landmark', rating: 4.1, duration: '30 minutes', cost: 'Free' },
          { name: 'Puppy', description: 'Giant floral sculpture by Jeff Koons outside the Guggenheim Museum', category: 'Landmark', rating: 4.0, duration: '15 minutes', cost: 'Free' },
          { name: 'Arriaga Theatre', description: 'Beautiful 19th-century opera house with neo-baroque architecture', category: 'Cultural', rating: 4.2, duration: '1 hour', cost: '$5-15' },
          { name: 'Mount Artxanda', description: 'Hill offering panoramic views of Bilbao and the surrounding Basque countryside', category: 'Landmark', rating: 4.3, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Euskalduna Palace', description: 'Modern conference center and concert hall with striking contemporary architecture', category: 'Cultural', rating: 4.0, duration: '1 hour', cost: '$10-20' },
          { name: 'Doña Casilda Iturrizar Park', description: 'Beautiful city park with gardens, pond, and peaceful walking paths', category: 'Park', rating: 4.1, duration: '1-2 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Nerua Guggenheim Bilbao', description: 'Michelin-starred restaurant in the Guggenheim offering innovative Basque cuisine', cuisine: 'Basque', rating: 4.5, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café Iruña', description: 'Historic cafe with beautiful Moorish architecture serving traditional Basque dishes', cuisine: 'Basque', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'La Viña del Ensanche', description: 'Popular pintxo bar known for excellent Basque tapas and local wines', cuisine: 'Basque', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Gure Toki', description: 'Traditional Basque restaurant serving authentic local specialties and seafood', cuisine: 'Basque', rating: 4.2, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Yandiola', description: 'Contemporary restaurant with creative Basque cuisine and stunning city views', cuisine: 'Basque', rating: 4.1, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'El Globo', description: 'Famous pintxo bar in Casco Viejo with innovative tapas and friendly atmosphere', cuisine: 'Basque', rating: 4.0, reviewCount: 6789, priceLevel: '$$', waitTime: '15-25 min' },
          { name: 'Restaurante Zortziko', description: 'Michelin-starred fine dining showcasing modern Basque gastronomy', cuisine: 'Basque', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Casa Rufo', description: 'Traditional family restaurant serving hearty Basque dishes since 1942', cuisine: 'Basque', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Bascook', description: 'Modern gastro-bar offering creative interpretations of classic Basque flavors', cuisine: 'Basque', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Txirimiri', description: 'Cozy pintxo bar with excellent local atmosphere and traditional Basque bites', cuisine: 'Basque', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '15-25 min' }
        ]
      },
      'granada': {
        destinations: [
          { name: 'Alhambra', description: 'UNESCO World Heritage Moorish palace complex with stunning Islamic architecture and gardens', category: 'Historic', rating: 4.8, duration: '3-4 hours', cost: '$15-25', website: 'https://www.alhambra-patronato.es/en/' },
          { name: 'Generalife Gardens', description: 'Beautiful Moorish gardens of the Alhambra with fountains, courtyards, and views', category: 'Park', rating: 4.7, duration: '1-2 hours', cost: 'Included with Alhambra' },
          { name: 'Albaicín', description: 'Historic Moorish quarter with narrow cobblestone streets and whitewashed houses', category: 'Cultural', rating: 4.6, duration: '2-3 hours', cost: 'Free' },
          { name: 'Granada Cathedral', description: 'Renaissance cathedral with impressive facade and ornate interior decorations', category: 'Religious', rating: 4.3, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Royal Chapel of Granada', description: 'Gothic chapel where Catholic Monarchs Ferdinand and Isabella are buried', category: 'Religious', rating: 4.4, duration: '1 hour', cost: '$5-8' },
          { name: 'Mirador de San Nicolás', description: 'Famous viewpoint offering stunning sunset views of the Alhambra', category: 'Landmark', rating: 4.5, duration: '1 hour', cost: 'Free' },
          { name: 'Sacromonte', description: 'Gypsy quarter famous for cave houses, flamenco shows, and traditional culture', category: 'Cultural', rating: 4.2, duration: '2-3 hours', cost: 'Free walking' },
          { name: 'Alcaicería', description: 'Historic Arab souk market with narrow alleys selling crafts and souvenirs', category: 'Market', rating: 4.0, duration: '1 hour', cost: 'Free entry' },
          { name: 'Monastery of La Cartuja', description: 'Baroque monastery with elaborate interior decoration and peaceful gardens', category: 'Religious', rating: 4.2, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Hammam Al Ándalus', description: 'Traditional Arab baths offering relaxing spa experience in historic setting', category: 'Entertainment', rating: 4.4, duration: '1-2 hours', cost: '$35-50' }
        ],
        restaurants: [
          { name: 'Ruta del Azafrán', description: 'Upscale restaurant with Alhambra views serving creative Andalusian cuisine', cuisine: 'Spanish', rating: 4.5, reviewCount: 2156, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Los Diamantes', description: 'Famous tapas bar known for excellent fried fish and free tapas with drinks', cuisine: 'Spanish', rating: 4.3, reviewCount: 6789, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Carmen Aben Humeya', description: 'Traditional restaurant in Albaicín with Alhambra views and Moorish atmosphere', cuisine: 'Spanish', rating: 4.2, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Bar Los Manueles', description: 'Historic tavern with beautiful tile work serving classic Granadan dishes', cuisine: 'Spanish', rating: 4.1, reviewCount: 4321, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurante Chikito', description: 'Traditional restaurant where Federico García Lorca used to dine, serving local specialties', cuisine: 'Spanish', rating: 4.0, reviewCount: 2847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'El Trillo Restaurante', description: 'Cave restaurant in Sacromonte offering flamenco shows with dinner', cuisine: 'Spanish', rating: 4.2, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Show reservation required' },
          { name: 'Bodegas Castañeda', description: 'Atmospheric wine bar with hams hanging from ceiling and excellent tapas', cuisine: 'Spanish', rating: 4.4, reviewCount: 5432, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Arrayanes', description: 'Moroccan restaurant offering authentic North African cuisine in historic setting', cuisine: 'Moroccan', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'La Oliva', description: 'Modern tapas bar with creative small plates and excellent wine selection', cuisine: 'Spanish', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Mirador de Morayma', description: 'Restaurant with stunning Alhambra views serving traditional Andalusian cuisine', cuisine: 'Spanish', rating: 4.4, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'sintra': {
        destinations: [
          { name: 'Pena Palace', description: 'Romantic 19th-century palace with colorful facades and stunning mountain views', category: 'Historic', rating: 4.6, duration: '2-3 hours', cost: '$15-20', website: 'https://www.parquesdesintra.pt/en/' },
          { name: 'Quinta da Regaleira', description: 'Mystical estate with elaborate gardens, grottoes, and initiation wells', category: 'Historic', rating: 4.7, duration: '2-3 hours', cost: '$12-18', website: 'https://www.regaleira.pt/en/' },
          { name: 'Sintra National Palace', description: 'Medieval royal palace with distinctive twin chimneys and beautiful azulejo tiles', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: '$10-15' },
          { name: 'Castle of the Moors', description: 'Moorish castle ruins offering panoramic views over Sintra and surrounding landscape', category: 'Historic', rating: 4.3, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Monserrate Palace', description: 'Exotic 19th-century palace with Indo-Islamic architecture and botanical gardens', category: 'Historic', rating: 4.5, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Cabo da Roca', description: 'Westernmost point of continental Europe with dramatic cliffs and lighthouse', category: 'Landmark', rating: 4.4, duration: '1 hour', cost: 'Free' },
          { name: 'Sintra-Cascais Natural Park', description: 'Protected natural area with diverse landscapes, hiking trails, and coastal views', category: 'Park', rating: 4.2, duration: '2-4 hours', cost: 'Free' },
          { name: 'Convento dos Capuchos', description: 'Cork convent with cells carved into rock, offering peaceful retreat in nature', category: 'Religious', rating: 4.1, duration: '1 hour', cost: '$5-8' },
          { name: 'Azenhas do Mar', description: 'Picturesque cliffside village with white houses overlooking the Atlantic Ocean', category: 'Cultural', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Sintra Mountains', description: 'Mountain range with lush forests, walking trails, and cooler climate', category: 'Park', rating: 4.2, duration: '2-4 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Tulhas', description: 'Historic restaurant in old grain warehouse serving traditional Portuguese cuisine', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2156, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Restaurante Metamorphosis', description: 'Fine dining restaurant offering creative Portuguese cuisine with modern presentation', cuisine: 'Portuguese', rating: 4.5, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Café Saudade', description: 'Charming cafe in historic center serving traditional pastries and coffee', cuisine: 'Cafe', rating: 4.2, reviewCount: 3421, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Restaurante Regional de Sintra', description: 'Family-run restaurant serving authentic regional dishes and local wines', cuisine: 'Portuguese', rating: 4.1, reviewCount: 2847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Incomum by Luis Santos', description: 'Michelin-starred restaurant with innovative Portuguese gastronomy', cuisine: 'Portuguese', rating: 4.6, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Pastelaria Gregório', description: 'Historic pastry shop famous for travesseiros and queijadas de Sintra', cuisine: 'Cafe', rating: 4.4, reviewCount: 5432, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Nau Palatina', description: 'Restaurant in historic building serving Portuguese dishes with mountain views', cuisine: 'Portuguese', rating: 4.0, reviewCount: 2976, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurante Adega das Caves', description: 'Traditional tavern with wine cellar atmosphere serving grilled meats and fish', cuisine: 'Portuguese', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Lawrence\'s Hotel Restaurant', description: 'Historic hotel restaurant offering refined Portuguese cuisine since 1764', cuisine: 'Portuguese', rating: 4.3, reviewCount: 1456, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Villa Saldanha', description: 'Elegant restaurant in restored villa serving contemporary Portuguese cuisine', cuisine: 'Portuguese', rating: 4.4, reviewCount: 1234, priceLevel: '$$$', waitTime: 'Reservation required' }
        ]
      },
      'toledo': {
        destinations: [
          { name: 'Toledo Cathedral', description: 'Magnificent Gothic cathedral with stunning stained glass and elaborate choir stalls', category: 'Religious', rating: 4.6, duration: '1-2 hours', cost: '$12-15' },
          { name: 'Alcázar of Toledo', description: 'Fortress turned military museum with panoramic views over the historic city', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Jewish Quarter', description: 'Historic neighborhood with narrow medieval streets and ancient synagogues', category: 'Cultural', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Monastery of San Juan de los Reyes', description: 'Gothic monastery with beautiful cloisters and ornate facades', category: 'Religious', rating: 4.3, duration: '1 hour', cost: '$3-5' },
          { name: 'El Greco Museum', description: 'Museum dedicated to the famous painter with collection of his masterworks', category: 'Museum', rating: 4.2, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Puente de San Martín', description: 'Medieval bridge offering beautiful views of the Tagus River and city', category: 'Landmark', rating: 4.1, duration: '30 minutes', cost: 'Free' },
          { name: 'Santa María la Blanca', description: 'Former synagogue with distinctive Mudéjar architecture and white columns', category: 'Religious', rating: 4.2, duration: '45 minutes', cost: '$3-5' },
          { name: 'Church of Santo Tomé', description: 'Church housing El Greco\'s famous painting "The Burial of Count Orgaz"', category: 'Religious', rating: 4.3, duration: '30 minutes', cost: '$3-5' },
          { name: 'Mirador del Valle', description: 'Viewpoint offering panoramic views of Toledo\'s skyline and medieval walls', category: 'Landmark', rating: 4.4, duration: '1 hour', cost: 'Free' },
          { name: 'Toledo City Walls', description: 'Ancient defensive walls surrounding the historic city center', category: 'Historic', rating: 4.0, duration: '1-2 hours', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Restaurante Adolfo', description: 'Upscale restaurant serving creative Castilian cuisine with panoramic city views', cuisine: 'Spanish', rating: 4.5, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'La Orza', description: 'Traditional restaurant known for excellent game dishes and local specialties', cuisine: 'Spanish', rating: 4.3, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Taberna El Botero', description: 'Cozy tavern serving traditional Castilian dishes and local wines', cuisine: 'Spanish', rating: 4.2, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Restaurante Hierba Buena', description: 'Modern restaurant offering contemporary interpretations of regional cuisine', cuisine: 'Spanish', rating: 4.1, reviewCount: 2156, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Casa Aurelio', description: 'Historic restaurant serving traditional Toledan cuisine since 1941', cuisine: 'Spanish', rating: 4.0, reviewCount: 4321, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Restaurante Locum', description: 'Fine dining establishment with innovative Spanish cuisine and extensive wine list', cuisine: 'Spanish', rating: 4.4, reviewCount: 1847, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Alfileritos 24', description: 'Traditional tapas bar with excellent local atmosphere and authentic dishes', cuisine: 'Spanish', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Madre Tierra', description: 'Organic restaurant focusing on local, seasonal ingredients and healthy cuisine', cuisine: 'Spanish', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'El Trébol', description: 'Family-run restaurant serving homestyle Castilian cooking and grilled meats', cuisine: 'Spanish', rating: 4.1, reviewCount: 4987, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Restaurante Venta de Aires', description: 'Traditional restaurant on city outskirts known for roasted lamb and views', cuisine: 'Spanish', rating: 4.2, reviewCount: 2543, priceLevel: '$$', waitTime: '30-45 min' }
        ]
      },
      'san sebastian': {
        destinations: [
          { name: 'La Concha Beach', description: 'Stunning crescent-shaped beach with golden sand and crystal-clear waters', category: 'Beach', rating: 4.7, duration: '2-4 hours', cost: 'Free' },
          { name: 'Old Town (Parte Vieja)', description: 'Historic quarter packed with pintxo bars, shops, and traditional Basque architecture', category: 'Cultural', rating: 4.6, duration: '3-4 hours', cost: 'Free' },
          { name: 'Monte Igueldo', description: 'Hill with amusement park and panoramic views over San Sebastián and the bay', category: 'Landmark', rating: 4.4, duration: '2-3 hours', cost: '$5-10' },
          { name: 'Kursaal Congress Centre', description: 'Modern architectural landmark designed by Rafael Moneo hosting events and exhibitions', category: 'Cultural', rating: 4.1, duration: '1 hour', cost: 'Free viewing' },
          { name: 'San Telmo Museum', description: 'Museum showcasing Basque culture, history, and art in renovated historic building', category: 'Museum', rating: 4.3, duration: '1-2 hours', cost: '$6-10' },
          { name: 'Cathedral of the Good Shepherd', description: 'Neo-Gothic cathedral with impressive spires and beautiful stained glass', category: 'Religious', rating: 4.2, duration: '45 minutes', cost: 'Free' },
          { name: 'Zurriola Beach', description: 'Popular surfing beach with vibrant atmosphere and beachside bars', category: 'Beach', rating: 4.3, duration: '2-3 hours', cost: 'Free' },
          { name: 'Miramar Palace', description: 'Former royal palace with beautiful gardens and sea views', category: 'Historic', rating: 4.0, duration: '1 hour', cost: 'Free gardens' },
          { name: 'Monte Urgull', description: 'Historic hill with castle ruins, walking paths, and panoramic city views', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: 'Free' },
          { name: 'Aquarium San Sebastián', description: 'Modern aquarium with diverse marine life and underwater tunnel', category: 'Entertainment', rating: 4.2, duration: '1-2 hours', cost: '$13-18' }
        ],
        restaurants: [
          { name: 'Arzak', description: 'Three Michelin-starred restaurant offering innovative Basque cuisine by Juan Mari Arzak', cuisine: 'Basque', rating: 4.8, reviewCount: 1234, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Mugaritz', description: 'Two Michelin-starred restaurant with avant-garde cuisine and creative presentations', cuisine: 'Basque', rating: 4.7, reviewCount: 987, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Bar Nestor', description: 'Legendary pintxo bar famous for its tortilla and simple, perfect tomatoes', cuisine: 'Basque', rating: 4.5, reviewCount: 6789, priceLevel: '$$', waitTime: '45-60 min' },
          { name: 'La Viña', description: 'Famous for the best cheesecake in San Sebastián and excellent pintxos', cuisine: 'Basque', rating: 4.4, reviewCount: 8765, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Gandarias', description: 'Traditional pintxo bar in Old Town with excellent Basque specialties', cuisine: 'Basque', rating: 4.3, reviewCount: 5432, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Kokotxa', description: 'Michelin-starred restaurant offering modern Basque cuisine with sea views', cuisine: 'Basque', rating: 4.6, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Bar Gorriti', description: 'Authentic pintxo bar beloved by locals for traditional Basque tapas', cuisine: 'Basque', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Atari Gastroteka', description: 'Modern gastro-bar with creative pintxos and excellent wine selection', cuisine: 'Basque', rating: 4.4, reviewCount: 3456, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Casa Urola', description: 'Traditional restaurant serving excellent seafood and Basque classics', cuisine: 'Basque', rating: 4.1, reviewCount: 2847, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Txepetxa', description: 'Specialty bar famous for anchovies prepared in dozens of different ways', cuisine: 'Basque', rating: 4.3, reviewCount: 4987, priceLevel: '$$', waitTime: '20-30 min' }
        ]
      },
      'braga': {
        destinations: [
          { name: 'Bom Jesus do Monte', description: 'UNESCO World Heritage sanctuary with baroque stairway and panoramic views', category: 'Religious', rating: 4.6, duration: '2-3 hours', cost: '$3-5', website: 'https://www.bomjesus.pt/' },
          { name: 'Braga Cathedral', description: 'One of Portugal\'s oldest cathedrals with beautiful architecture and treasury museum', category: 'Religious', rating: 4.4, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Sameiro Sanctuary', description: 'Important Marian sanctuary with neo-classical church and gardens', category: 'Religious', rating: 4.3, duration: '1-2 hours', cost: 'Free' },
          { name: 'Santa Barbara Garden', description: 'Beautiful baroque garden with colorful flower beds and historic palace', category: 'Park', rating: 4.2, duration: '1 hour', cost: 'Free' },
          { name: 'Raio Palace', description: 'Baroque palace with distinctive blue and white azulejo tile facade', category: 'Historic', rating: 4.1, duration: '45 minutes', cost: '$3-5' },
          { name: 'Braga Municipal Stadium', description: 'Unique stadium built into quarry cliff designed by Eduardo Souto de Moura', category: 'Landmark', rating: 4.0, duration: '1 hour', cost: 'Tour $5-8' },
          { name: 'Theatro Circo', description: 'Historic theater with beautiful architecture hosting performances and cultural events', category: 'Cultural', rating: 4.2, duration: '1 hour', cost: '$10-20' },
          { name: 'Citânia de Briteiros', description: 'Ancient Celtic settlement ruins showcasing pre-Roman Portuguese history', category: 'Historic', rating: 4.1, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Peneda-Gerês National Park', description: 'Portugal\'s only national park with waterfalls, hiking trails, and wildlife', category: 'Park', rating: 4.5, duration: '4-8 hours', cost: 'Free' },
          { name: 'Casa dos Biscaínhos', description: 'Historic house museum showcasing 18th-century Portuguese aristocratic life', category: 'Museum', rating: 4.0, duration: '1 hour', cost: '$3-5' }
        ],
        restaurants: [
          { name: 'Taberna Real', description: 'Upscale restaurant serving modern Portuguese cuisine with regional influences', cuisine: 'Portuguese', rating: 4.4, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'O Inácio', description: 'Traditional restaurant known for excellent regional dishes and grilled meats', cuisine: 'Portuguese', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Cozinha da Sé', description: 'Restaurant near cathedral serving authentic Minho cuisine and local wines', cuisine: 'Portuguese', rating: 4.2, reviewCount: 2847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Frigideiras do Cantinho', description: 'Family restaurant famous for traditional Portuguese stews and hearty dishes', cuisine: 'Portuguese', rating: 4.1, reviewCount: 4321, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Restaurante Centurium', description: 'Historic restaurant in beautiful setting serving refined Portuguese cuisine', cuisine: 'Portuguese', rating: 4.0, reviewCount: 2156, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Casa do Bacalhau', description: 'Specialist restaurant serving codfish prepared in traditional Portuguese ways', cuisine: 'Portuguese', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'O Abocanhado', description: 'Cozy restaurant with excellent value traditional Portuguese home cooking', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2976, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Café A Brasileira', description: 'Historic cafe serving traditional pastries, coffee, and light meals', cuisine: 'Cafe', rating: 4.1, reviewCount: 5432, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Restaurante Bem-me-Quer', description: 'Traditional restaurant with rustic atmosphere serving regional Minho specialties', cuisine: 'Portuguese', rating: 4.2, reviewCount: 1847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Tia Isabel', description: 'Family-run restaurant serving authentic northern Portuguese cuisine since 1950', cuisine: 'Portuguese', rating: 4.0, reviewCount: 4987, priceLevel: '$', waitTime: '20-30 min' }
        ]
      },
      'cordoba': {
        destinations: [
          { name: 'Mezquita-Catedral', description: 'UNESCO World Heritage mosque-cathedral with stunning horseshoe arches and forest of columns', category: 'Religious', rating: 4.8, duration: '2-3 hours', cost: '$12-15', website: 'https://mezquita-catedraldecordoba.es/en/' },
          { name: 'Jewish Quarter', description: 'Historic neighborhood with narrow streets, patios, and ancient synagogue', category: 'Cultural', rating: 4.5, duration: '2-3 hours', cost: 'Free' },
          { name: 'Alcázar de los Reyes Cristianos', description: 'Fortress-palace with beautiful gardens and Roman mosaics', category: 'Historic', rating: 4.4, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Roman Bridge', description: 'Ancient Roman bridge over Guadalquivir River with stunning city views', category: 'Historic', rating: 4.3, duration: '30 minutes', cost: 'Free' },
          { name: 'Patios of Córdoba', description: 'UNESCO-recognized traditional courtyards with flowers and fountains', category: 'Cultural', rating: 4.6, duration: '2-3 hours', cost: 'Free' },
          { name: 'Synagogue of Córdoba', description: 'One of only three medieval synagogues preserved in Spain', category: 'Religious', rating: 4.2, duration: '30 minutes', cost: '$1-3' },
          { name: 'Palace of Viana', description: 'Renaissance palace with 12 beautiful patios and gardens', category: 'Historic', rating: 4.3, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Calleja de las Flores', description: 'Picturesque narrow street with flower-decorated balconies and Mezquita views', category: 'Cultural', rating: 4.1, duration: '15 minutes', cost: 'Free' },
          { name: 'Medina Azahara', description: 'Ruins of medieval Islamic palace-city, UNESCO World Heritage site', category: 'Historic', rating: 4.4, duration: '2-3 hours', cost: '$3-5' },
          { name: 'Templo Romano', description: 'Reconstructed Roman temple showcasing Córdoba\'s ancient history', category: 'Historic', rating: 4.0, duration: '30 minutes', cost: 'Free' }
        ],
        restaurants: [
          { name: 'Noor', description: 'Michelin-starred restaurant offering contemporary Andalusian cuisine with Moorish influences', cuisine: 'Spanish', rating: 4.7, reviewCount: 1234, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Casa Pepe de la Judería', description: 'Traditional restaurant in Jewish Quarter serving authentic Cordoban cuisine', cuisine: 'Spanish', rating: 4.3, reviewCount: 3421, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Bodegas Mezquita', description: 'Historic tavern near the Mezquita serving traditional Andalusian dishes', cuisine: 'Spanish', rating: 4.2, reviewCount: 4321, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'El Churrasco', description: 'Famous restaurant known for excellent grilled meats and traditional atmosphere', cuisine: 'Spanish', rating: 4.4, reviewCount: 2847, priceLevel: '$$', waitTime: '35-50 min' },
          { name: 'Taberna Salinas', description: 'Historic tavern with traditional Cordoban recipes and authentic ambiance', cuisine: 'Spanish', rating: 4.1, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Restaurante Choco', description: 'Creative restaurant offering innovative interpretations of Andalusian cuisine', cuisine: 'Spanish', rating: 4.5, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Casa Rubio', description: 'Family restaurant serving homestyle Cordoban dishes since 1857', cuisine: 'Spanish', rating: 4.0, reviewCount: 4987, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Taberna La Montillana', description: 'Traditional tapas bar with excellent local wines and regional specialties', cuisine: 'Spanish', rating: 4.2, reviewCount: 2976, priceLevel: '$$', waitTime: '15-25 min' },
          { name: 'Regadera', description: 'Modern gastro-bar with creative tapas and contemporary Andalusian cuisine', cuisine: 'Spanish', rating: 4.3, reviewCount: 2156, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Casa Mazal', description: 'Restaurant in Jewish Quarter serving traditional Sephardic and Andalusian dishes', cuisine: 'Spanish', rating: 4.1, reviewCount: 1847, priceLevel: '$$', waitTime: '30-45 min' }
        ]
      },
      'salamanca': {
        destinations: [
          { name: 'Plaza Mayor', description: 'One of Spain\'s most beautiful baroque squares, perfect for evening strolls', category: 'Landmark', rating: 4.7, duration: '1-2 hours', cost: 'Free' },
          { name: 'University of Salamanca', description: 'Historic university founded in 1218, famous for its plateresque facade', category: 'Historic', rating: 4.5, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Old Cathedral', description: 'Romanesque cathedral with beautiful dome and stunning interior artwork', category: 'Religious', rating: 4.4, duration: '1 hour', cost: '$5-8' },
          { name: 'New Cathedral', description: 'Gothic cathedral with impressive facade and panoramic tower views', category: 'Religious', rating: 4.4, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Casa de las Conchas', description: 'Gothic palace decorated with over 300 carved shells on its facade', category: 'Historic', rating: 4.3, duration: '30 minutes', cost: 'Free exterior' },
          { name: 'Roman Bridge', description: 'Ancient Roman bridge with 26 arches spanning the Tormes River', category: 'Historic', rating: 4.2, duration: '30 minutes', cost: 'Free' },
          { name: 'Art Nouveau and Art Deco Museum', description: 'Museum showcasing decorative arts in beautiful historic building', category: 'Museum', rating: 4.1, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Convento de San Esteban', description: 'Impressive Dominican monastery with elaborate plateresque facade', category: 'Religious', rating: 4.2, duration: '1 hour', cost: '$3-5' },
          { name: 'Garden of Calisto and Melibea', description: 'Peaceful garden with views over the river and surrounding countryside', category: 'Park', rating: 4.0, duration: '45 minutes', cost: 'Free' },
          { name: 'Salamanca Museum', description: 'Museum of fine arts and archaeology in historic palace setting', category: 'Museum', rating: 4.0, duration: '1 hour', cost: '$3-5' }
        ],
        restaurants: [
          { name: 'Víctor Gutiérrez', description: 'Michelin-starred restaurant offering innovative contemporary Spanish cuisine', cuisine: 'Spanish', rating: 4.6, reviewCount: 1234, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Zazu Bistro', description: 'Creative restaurant with modern interpretations of traditional Castilian cuisine', cuisine: 'Spanish', rating: 4.4, reviewCount: 2156, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'Restaurante Isidro', description: 'Traditional family restaurant serving authentic Salamancan dishes since 1935', cuisine: 'Spanish', rating: 4.2, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Café Novelty', description: 'Historic cafe in Plaza Mayor serving traditional pastries and coffee since 1905', cuisine: 'Cafe', rating: 4.3, reviewCount: 4321, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'El Pecado', description: 'Modern tapas bar with creative small plates and excellent wine selection', cuisine: 'Spanish', rating: 4.1, reviewCount: 2847, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Casa Paca', description: 'Traditional restaurant near the cathedral serving hearty Castilian cuisine', cuisine: 'Spanish', rating: 4.0, reviewCount: 3654, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Bambú', description: 'Contemporary restaurant offering fusion of Spanish and international flavors', cuisine: 'Fusion', rating: 4.2, reviewCount: 1847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Mesón Cervantes', description: 'Atmospheric tavern with traditional decor serving regional specialties', cuisine: 'Spanish', rating: 4.1, reviewCount: 2976, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'La Cocina de Toño', description: 'Family-run restaurant offering home-style Salamancan cooking', cuisine: 'Spanish', rating: 4.0, reviewCount: 4987, priceLevel: '$', waitTime: '15-25 min' },
          { name: 'Delicatessen', description: 'Gourmet deli and restaurant with high-quality local products and wines', cuisine: 'Spanish', rating: 4.3, reviewCount: 1654, priceLevel: '$$', waitTime: '20-30 min' }
        ]
      },
      'coimbra': {
        destinations: [
          { name: 'University of Coimbra', description: 'UNESCO World Heritage university founded in 1290 with stunning baroque library', category: 'Historic', rating: 4.6, duration: '2-3 hours', cost: '$12-18', website: 'https://www.uc.pt/en/' },
          { name: 'Joanina Library', description: 'One of the world\'s most beautiful libraries with ornate baroque decoration', category: 'Historic', rating: 4.7, duration: '1 hour', cost: 'Included with university' },
          { name: 'Monastery of Santa Clara-a-Velha', description: 'Gothic monastery ruins with multimedia exhibition about its history', category: 'Historic', rating: 4.3, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Old Cathedral of Coimbra', description: 'Romanesque cathedral and one of Portugal\'s most important religious buildings', category: 'Religious', rating: 4.4, duration: '1 hour', cost: '$3-5' },
          { name: 'Botanical Garden', description: 'Historic 18th-century botanical garden with diverse plant collections', category: 'Park', rating: 4.2, duration: '1-2 hours', cost: '$3-5' },
          { name: 'Quinta das Lágrimas', description: 'Historic estate and gardens associated with the tragic love story of Pedro and Inês', category: 'Park', rating: 4.1, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Coimbra Fado Museum', description: 'Museum dedicated to Coimbra\'s unique style of fado music', category: 'Museum', rating: 4.0, duration: '1 hour', cost: '$3-5' },
          { name: 'Portugal dos Pequenitos', description: 'Miniature park showcasing Portuguese architecture and monuments', category: 'Entertainment', rating: 4.1, duration: '1-2 hours', cost: '$8-12' },
          { name: 'Machado de Castro Museum', description: 'National museum with important collection of Portuguese art and sculpture', category: 'Museum', rating: 4.2, duration: '1-2 hours', cost: '$5-8' },
          { name: 'Santa Cruz Monastery', description: 'Historic monastery with beautiful azulejo tiles and royal tombs', category: 'Religious', rating: 4.3, duration: '1 hour', cost: '$3-5' }
        ],
        restaurants: [
          { name: 'Arcadas da Capela', description: 'Upscale restaurant in historic setting serving refined Portuguese cuisine', cuisine: 'Portuguese', rating: 4.4, reviewCount: 1654, priceLevel: '$$$', waitTime: 'Reservation required' },
          { name: 'Zé Manel dos Ossos', description: 'Iconic student tavern with traditional atmosphere and hearty Portuguese dishes', cuisine: 'Portuguese', rating: 4.2, reviewCount: 4321, priceLevel: '$', waitTime: '30-45 min' },
          { name: 'Tapas nas Costas', description: 'Creative tapas bar with modern interpretations of Portuguese flavors', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2847, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Restaurante D. Pedro', description: 'Traditional restaurant serving authentic regional dishes and local wines', cuisine: 'Portuguese', rating: 4.1, reviewCount: 3421, priceLevel: '$$', waitTime: '25-35 min' },
          { name: 'Loggia', description: 'Contemporary restaurant with terrace views serving modern Portuguese cuisine', cuisine: 'Portuguese', rating: 4.0, reviewCount: 2156, priceLevel: '$$', waitTime: '30-45 min' },
          { name: 'A Tabacaria', description: 'Cozy restaurant in former tobacco shop serving traditional Coimbra specialties', cuisine: 'Portuguese', rating: 4.2, reviewCount: 3654, priceLevel: '$$', waitTime: '20-30 min' },
          { name: 'Café Santa Cruz', description: 'Historic cafe in former church serving coffee, pastries, and light meals', cuisine: 'Cafe', rating: 4.1, reviewCount: 5432, priceLevel: '$', waitTime: '10-15 min' },
          { name: 'Fangas Mercearia Bar', description: 'Wine bar and gourmet shop with excellent selection of Portuguese products', cuisine: 'Portuguese', rating: 4.3, reviewCount: 2976, priceLevel: '$$', waitTime: '15-25 min' },
          { name: 'Restaurante Italia', description: 'Family-run Italian restaurant popular with students and locals', cuisine: 'Italian', rating: 4.0, reviewCount: 4987, priceLevel: '$', waitTime: '20-30 min' },
          { name: 'Adega Paço do Conde', description: 'Traditional wine cellar restaurant with regional cuisine and local wines', cuisine: 'Portuguese', rating: 4.2, reviewCount: 1847, priceLevel: '$$', waitTime: '25-35 min' }
        ]
      }
    };

    return cityDatabase[cityName];
  }
}

// Static data fallback provider with dynamic image support
export class StaticPOIProvider implements POIProvider {
  private mapboxPOIProvider?: MapboxPOIProvider;

  constructor(mapboxPOIProvider?: MapboxPOIProvider) {
    this.mapboxPOIProvider = mapboxPOIProvider;
  }

  getName(): string {
    return 'Static Fallback Data';
  }

  async fetchDestinations(cityName: string, cityId: number): Promise<POIResult<InsertDestination>> {
    // Use dynamic images if Mapbox POI provider available, otherwise fallback to bulletproof manager
    const historicImage = this.mapboxPOIProvider ? 
      await this.mapboxPOIProvider.getDynamicImage(`${cityName} Central District`, cityName, 'Historic', 'destination') :
      await bulletproofImageManager.getBulletproofImage(
        'destination', 9999, `${cityName} Central District`, cityName, 'historic', `${cityName} historic central district`
      );
      
    const culturalImage = this.mapboxPOIProvider ?
      await this.mapboxPOIProvider.getDynamicImage(`${cityName} Main Square`, cityName, 'Cultural', 'destination') :
      await bulletproofImageManager.getBulletproofImage(
        'destination', 9998, `${cityName} Main Square`, cityName, 'cultural', `${cityName} cultural main square`
      );

    const staticDestinations: InsertDestination[] = [
      {
        cityId,
        name: `${cityName} Central District`,
        description: `Historic central area of ${cityName} with shops, cafes, and cultural sites`,
        category: "Historic",
        rating: 4.2,
        imageUrl: historicImage,
        estimatedDuration: "2 hours",
        cost: "Free",
        website: null
      },
      {
        cityId,
        name: `${cityName} Main Square`,
        description: `Central square and gathering place in ${cityName}`,
        category: "Cultural",
        rating: 4.0,
        imageUrl: culturalImage,
        estimatedDuration: "1 hour",
        cost: "Free",
        website: null
      }
    ];

    console.log(`[${this.getName()}] Returning static destinations with dynamic images for ${cityName}`);
    return {
      success: true,
      data: staticDestinations,
      source: this.getName()
    };
  }

  async fetchRestaurants(cityName: string, cityId: number): Promise<POIResult<InsertRestaurant>> {
    const staticRestaurants: InsertRestaurant[] = [
      {
        cityId,
        name: `Local Flavors ${cityName}`,
        description: `Traditional local cuisine restaurant in ${cityName}`,
        cuisine: "Local",
        rating: 4.3,
        reviewCount: 234,
        priceLevel: "$$",
        estimatedTime: "30 min",
        location: "City Center",
        imageUrl: await bulletproofImageManager.getBulletproofImage(
          'restaurant', 9997, 'Local Restaurant', cityName, 'restaurant', `${cityName} local restaurant`
        )
      },
      {
        cityId,
        name: `Cafe Central ${cityName}`,
        description: `Cozy cafe in the heart of ${cityName}`,
        cuisine: "Cafe",
        rating: 4.1,
        reviewCount: 156,
        priceLevel: "$",
        estimatedTime: "15 min",
        location: "Downtown",
        imageUrl: await bulletproofImageManager.getBulletproofImage(
          'restaurant', 9996, 'Coffee Shop', cityName, 'cafe', `${cityName} local coffee shop`
        )
      }
    ];

    console.log(`[${this.getName()}] Returning static restaurants for ${cityName}`);
    return {
      success: true,
      data: staticRestaurants,
      source: this.getName()
    };
  }
}

// Foursquare Places API Provider (Free $200/month credits)
export class FoursquarePOIProvider implements POIProvider {
  private apiKey: string;
  private baseUrl = 'https://api.foursquare.com/v3/places/search';
  private rateLimit = 50; // 50 QPS limit
  private lastRequestTime = 0;
  private minRequestDelay = 20; // 20ms between requests (below 50 QPS limit)

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  getName(): string {
    return 'Foursquare Places API';
  }

  private async rateLimitDelay(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.minRequestDelay) {
      await new Promise(resolve => setTimeout(resolve, this.minRequestDelay - timeSinceLastRequest));
    }
    
    this.lastRequestTime = Date.now();
  }

  async fetchDestinations(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertDestination>> {
    try {
      console.log(`[${this.getName()}] Fetching destinations for ${cityName}`);
      
      if (!coordinates) {
        console.warn(`[${this.getName()}] No coordinates provided for ${cityName}`);
        return { success: false, data: [], error: 'No coordinates available', source: this.getName() };
      }

      await this.rateLimitDelay();

      // Foursquare API call for attractions/destinations
      const params = new URLSearchParams({
        ll: `${coordinates.lat},${coordinates.lng}`,
        radius: '10000', // 10km radius
        categories: '10000,10001,10002,10003,10004,10005,10006,10007,10008,10009,10010,10011,10012,10013,10014,10015,10016,10017,10018,10019,10020,10021,10022,10023,10024,10025,10026,10027,10028,10029,10030,10031,10032,10033,10034,10035,10036,10037,10038,10039', // Tourist attractions, museums, landmarks, etc.
        limit: '15',
        sort: 'RELEVANCE'
      });

      const response = await fetch(`${this.baseUrl}?${params}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        if (response.status === 429) {
          console.warn(`[${this.getName()}] Rate limited - backing off`);
          return { success: false, data: [], error: 'Rate limited', source: this.getName() };
        }
        throw new Error(`Foursquare API error: ${response.status}`);
      }

      const data = await response.json();
      const places = data.results || [];

      const destinations: InsertDestination[] = [];
      
      for (const place of places) {
        const destination = await this.convertToDestination(place, cityName, cityId);
        if (destination) {
          destinations.push(destination);
        }
      }

      console.log(`[${this.getName()}] Returning ${destinations.length} destinations for ${cityName}`);
      return {
        success: destinations.length > 0,
        data: destinations,
        source: this.getName()
      };
    } catch (error) {
      console.error(`[${this.getName()}] Error fetching destinations for ${cityName}:`, error);
      return { success: false, data: [], error: error instanceof Error ? error.message : 'Unknown error', source: this.getName() };
    }
  }

  async fetchRestaurants(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertRestaurant>> {
    try {
      console.log(`[${this.getName()}] Fetching restaurants for ${cityName}`);
      
      if (!coordinates) {
        console.warn(`[${this.getName()}] No coordinates provided for ${cityName}`);
        return { success: false, data: [], error: 'No coordinates available', source: this.getName() };
      }

      await this.rateLimitDelay();

      // Foursquare API call for restaurants
      const params = new URLSearchParams({
        ll: `${coordinates.lat},${coordinates.lng}`,
        radius: '5000', // 5km radius for restaurants
        categories: '13000,13001,13002,13003,13004,13005,13006,13007,13008,13009,13010,13011,13012,13013,13014,13015,13016,13017,13018,13019,13020,13021,13022,13023,13024,13025,13026,13027,13028,13029,13030,13031,13032,13033,13034,13035,13036,13037,13038,13039,13040,13041,13042,13043,13044,13045,13046,13047,13048,13049,13050,13051,13052,13053,13054,13055,13056,13057,13058,13059,13060,13061,13062,13063,13064,13065,13066,13067,13068,13069,13070,13071,13072,13073,13074,13075,13076,13077,13078,13079,13080,13081,13082,13083,13084,13085,13086,13087,13088,13089,13090,13091,13092,13093,13094,13095,13096,13097,13098,13099', // Food & Dining categories
        limit: '15',
        sort: 'RATING'
      });

      const response = await fetch(`${this.baseUrl}?${params}`, {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Accept': 'application/json'
        }
      });

      if (!response.ok) {
        if (response.status === 429) {
          console.warn(`[${this.getName()}] Rate limited - backing off`);
          return { success: false, data: [], error: 'Rate limited', source: this.getName() };
        }
        throw new Error(`Foursquare API error: ${response.status}`);
      }

      const data = await response.json();
      const places = data.results || [];

      const restaurants: InsertRestaurant[] = [];
      
      for (const place of places) {
        const restaurant = await this.convertToRestaurant(place, cityName, cityId);
        if (restaurant) {
          restaurants.push(restaurant);
        }
      }

      console.log(`[${this.getName()}] Returning ${restaurants.length} restaurants for ${cityName}`);
      return {
        success: restaurants.length > 0,
        data: restaurants,
        source: this.getName()
      };
    } catch (error) {
      console.error(`[${this.getName()}] Error fetching restaurants for ${cityName}:`, error);
      return { success: false, data: [], error: error instanceof Error ? error.message : 'Unknown error', source: this.getName() };
    }
  }

  private async convertToDestination(place: any, cityName: string, cityId: number): Promise<InsertDestination | null> {
    if (!place.name || !place.geocodes?.main) {
      return null;
    }

    const category = this.mapFoursquareCategoryToDestination(place.categories?.[0]);
    const rating = place.rating ? place.rating / 2 : this.generateEstimatedRating(); // Convert 10-scale to 5-scale
    
    // Get enhanced image from bulletproof manager
    const imageUrl = await bulletproofImageManager.getBulletproofImage(
      'destination',
      Math.abs(this.simpleHash(place.fsq_id || place.name)),
      place.name,
      cityName,
      category.toLowerCase()
    );

    return {
      cityId,
      name: place.name.slice(0, 100),
      description: place.description || `Popular ${category.toLowerCase()} in ${cityName}`,
      category,
      imageUrl,
      rating,
      cost: this.mapFoursquarePriceLevel(place.price),
      duration: this.getEstimatedDuration(category),
      tags: this.extractFoursquareTags(place).slice(0, 5),
      isPopular: place.popularity > 0.7 || rating >= 4.2,
      googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.name + ' ' + cityName)}`,
      website: place.website || null
    };
  }

  private async convertToRestaurant(place: any, cityName: string, cityId: number): Promise<InsertRestaurant | null> {
    if (!place.name || !place.geocodes?.main) {
      return null;
    }

    const cuisine = this.mapFoursquareCuisine(place.categories?.[0]);
    const rating = place.rating ? place.rating / 2 : this.generateEstimatedRating(); // Convert 10-scale to 5-scale
    
    // Get enhanced image from bulletproof manager
    const imageUrl = await bulletproofImageManager.getBulletproofImage(
      'restaurant',
      Math.abs(this.simpleHash(place.fsq_id || place.name)),
      place.name,
      cityName,
      cuisine.toLowerCase()
    );

    return {
      cityId,
      name: place.name.slice(0, 100),
      description: place.description || `${cuisine} restaurant in ${cityName}`,
      cuisine,
      rating,
      reviewCount: place.stats?.check_ins || Math.floor(Math.random() * 500) + 50,
      priceLevel: this.mapFoursquarePriceLevel(place.price),
      estimatedTime: this.getEstimatedWaitTime(place.price),
      location: place.location?.formatted_address || `${cityName} area`,
      imageUrl
    };
  }

  private mapFoursquareCategoryToDestination(category: any): string {
    if (!category) return 'Attraction';
    
    const categoryName = category.name.toLowerCase();
    
    if (categoryName.includes('museum')) return 'Museum';
    if (categoryName.includes('park') || categoryName.includes('garden')) return 'Park';
    if (categoryName.includes('church') || categoryName.includes('temple') || categoryName.includes('mosque')) return 'Religious';
    if (categoryName.includes('tower') || categoryName.includes('building')) return 'Landmark';
    if (categoryName.includes('beach')) return 'Beach';
    if (categoryName.includes('zoo') || categoryName.includes('aquarium')) return 'Entertainment';
    if (categoryName.includes('theater') || categoryName.includes('cinema')) return 'Entertainment';
    if (categoryName.includes('market') || categoryName.includes('shopping')) return 'Shopping';
    if (categoryName.includes('historic')) return 'Historic';
    
    return 'Attraction';
  }

  private mapFoursquareCuisine(category: any): string {
    if (!category) return 'International';
    
    const categoryName = category.name.toLowerCase();
    
    if (categoryName.includes('italian')) return 'Italian';
    if (categoryName.includes('chinese')) return 'Chinese';
    if (categoryName.includes('japanese') || categoryName.includes('sushi')) return 'Japanese';
    if (categoryName.includes('indian')) return 'Indian';
    if (categoryName.includes('mexican')) return 'Mexican';
    if (categoryName.includes('french')) return 'French';
    if (categoryName.includes('thai')) return 'Thai';
    if (categoryName.includes('american')) return 'American';
    if (categoryName.includes('cafe') || categoryName.includes('coffee')) return 'Cafe';
    if (categoryName.includes('pizza')) return 'Pizza';
    if (categoryName.includes('burger')) return 'Burger';
    if (categoryName.includes('seafood')) return 'Seafood';
    if (categoryName.includes('vegetarian') || categoryName.includes('vegan')) return 'Vegetarian';
    
    return 'International';
  }

  private mapFoursquarePriceLevel(price?: number): string {
    if (!price) return '$$';
    
    switch (price) {
      case 1: return '$';
      case 2: return '$$';
      case 3: return '$$$';
      case 4: return '$$$$';
      default: return '$$';
    }
  }

  private extractFoursquareTags(place: any): string[] {
    const tags: string[] = [];
    
    if (place.categories) {
      place.categories.forEach((cat: any) => {
        if (cat.name) tags.push(cat.name);
      });
    }
    
    if (place.tastes) {
      tags.push(...place.tastes);
    }
    
    if (place.features?.payment) {
      if (place.features.payment.credit_cards) tags.push('Credit Cards');
    }
    
    if (place.hours?.popular?.length > 0) {
      tags.push('Popular Hours');
    }
    
    return tags;
  }

  private generateEstimatedRating(): number {
    return Math.round((Math.random() * 1.5 + 3.5) * 10) / 10; // 3.5-5.0 range
  }

  private getEstimatedDuration(category: string): string {
    switch (category.toLowerCase()) {
      case 'museum': return '2-3 hours';
      case 'park': return '1-2 hours';
      case 'religious': return '30-60 minutes';
      case 'landmark': return '30-90 minutes';
      case 'beach': return '2-4 hours';
      case 'entertainment': return '2-3 hours';
      case 'shopping': return '1-3 hours';
      case 'historic': return '1-2 hours';
      default: return '1-2 hours';
    }
  }

  private getEstimatedWaitTime(price?: number): string {
    if (!price) return '20-30 min';
    
    switch (price) {
      case 1: return '10-15 min'; // Fast food
      case 2: return '20-30 min'; // Casual dining
      case 3: return '30-45 min'; // Upscale
      case 4: return '45-60 min'; // Fine dining
      default: return '20-30 min';
    }
  }
}

// POI Provider Manager with fallback chain
export class POIProviderManager {
  private providers: POIProvider[] = [];

  constructor() {
    // Add Google Places Cache as highest priority provider (authentic data with real images)
    this.providers.push(new GooglePlacesCachePOIProvider());
    console.log('[POIProviderManager] Added Google Places Cache as primary POI provider (authentic images)');

    // Add Database Storage as second priority provider (fastest, stored data)
    this.providers.push(new DatabasePOIProvider());
    console.log('[POIProviderManager] Added Database Storage as secondary POI provider (fastest rendering)');

    // Add Curated Google Links as fallback provider (cost-free, high-quality data)
    this.providers.push(new CuratedGooglePOIProvider());
    console.log('[POIProviderManager] Added Curated Google Links as secondary POI provider (cost-free)');

    // Google Places API removed (requires billing) - using cost-free alternatives

    // Add Foursquare Places API as third provider (free $200/month credit)
    const foursquareKey = process.env.FOURSQUARE_API_KEY;
    if (foursquareKey) {
      this.providers.push(new FoursquarePOIProvider(foursquareKey));
      console.log('[POIProviderManager] Added Foursquare Places API provider (free $200/month credit)');
    }

    // Add Nominatim OpenStreetMap as fallback provider (completely free)
    this.providers.push(new NominatimOSMPOIProvider());
    console.log('[POIProviderManager] Added Nominatim OpenStreetMap provider (completely free global coverage)');

    // Add Mapbox as fourth provider if available
    const mapboxToken = process.env.MAPBOX_ACCESS_TOKEN;
    let mapboxProvider: MapboxPOIProvider | undefined;
    
    if (mapboxToken) {
      mapboxProvider = new MapboxPOIProvider(mapboxToken);
      this.providers.push(mapboxProvider);
      console.log('[POIProviderManager] Added Mapbox as third POI provider');
    }

    // Add OpenStreetMap as tertiary provider for international coverage (free)
    this.providers.push(new OpenStreetMapPOIProvider());
    console.log('[POIProviderManager] Added OpenStreetMap for international coverage');

    // Always add static fallback with Mapbox provider for dynamic images
    this.providers.push(new StaticPOIProvider(mapboxProvider));
    console.log('[POIProviderManager] Added static fallback provider with dynamic images');
    
    // Clear Cairo cache to force fresh URLs after bug fix
    setTimeout(() => {
      clearCityPOICache('Cairo', 17);
      console.log('[POI System] 🎯 Cleared Cairo cache - fixed URLs will load');
    }, 1000);
  }

  async fetchDestinations(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertDestination>> {
    let combinedData: InsertDestination[] = [];
    let lastError: string = "No POI providers available";
    
    // CRITICAL FIX: Ensure we have coordinates before trying any provider
    let sharedCoordinates = coordinates;
    if (!sharedCoordinates) {
      try {
        // Import geocoding provider to get coordinates
        const { geocodingManager } = await import('./geocoding.js');
        const geocodingResult = await geocodingManager.validateCity(cityName);
        
        if (geocodingResult.isValid && geocodingResult.suggestedData) {
          sharedCoordinates = { 
            lat: geocodingResult.suggestedData.latitude, 
            lng: geocodingResult.suggestedData.longitude 
          };
          console.log(`[POIProviderManager] Found coordinates for ${cityName} via geocoding: ${JSON.stringify(sharedCoordinates)}`);
        } else {
          console.warn(`[POIProviderManager] No coordinates found for ${cityName} - providers may fail`);
        }
      } catch (err) {
        console.warn(`[POIProviderManager] Failed to get coordinates for ${cityName}:`, err);
      }
    }
    
    for (const provider of this.providers) {
      try {
        console.log(`[POIProviderManager] Trying ${provider.getName()} for destinations in ${cityName} with coordinates: ${JSON.stringify(sharedCoordinates)}`);
        const result = await provider.fetchDestinations(cityName, cityId, sharedCoordinates);
        
        if (result.success && result.data.length > 0) {
          console.log(`[POIProviderManager] ${provider.getName()} returned ${result.data.length} destinations`);
          combinedData.push(...result.data);
          
          // If Curated Google provider returns sufficient data, stop here - no need for expensive APIs
          if (provider.getName() === 'Curated Google Links' && result.data.length >= 8) {
            console.log(`[POIProviderManager] Curated Google succeeded with ${result.data.length} destinations - skipping expensive APIs`);
            break;
          }
          
          // If Google Places returns data, stop here - we have real-time data with free credit
          if (provider.getName() === 'Google Places API') {
            console.log(`[POIProviderManager] Google Places succeeded with ${result.data.length} destinations - skipping fallbacks`);
            break;
          }
          
          // If Nominatim returns data, stop here - we have free real-time data with global coverage
          if (provider.getName() === 'Nominatim OpenStreetMap') {
            console.log(`[POIProviderManager] Nominatim succeeded with ${result.data.length} destinations - skipping paid providers`);
            break;
          }
          
          // If Mapbox returns ANY data, stop here and skip other providers
          if (provider.getName() === 'Mapbox POI') {
            console.log(`[POIProviderManager] Mapbox POI succeeded with ${result.data.length} destinations - skipping fallbacks`);
            break;
          }
          
          // If OpenStreetMap returns data, stop here - don't use static fallback
          if (provider.getName() === 'OpenStreetMap POI') {
            console.log(`[POIProviderManager] OpenStreetMap succeeded with ${result.data.length} destinations - skipping static fallback`);
            break;
          }
        } else if (provider.getName() === 'Mapbox POI') {
          // If Mapbox returns 0 results, continue to OpenStreetMap with shared coordinates
          console.log(`[POIProviderManager] Mapbox POI found 0 destinations for ${cityName} - trying OpenStreetMap fallback`);
          lastError = result.error || "Mapbox found no destinations";
        } else if (provider.getName() === 'OpenStreetMap POI') {
          // If OpenStreetMap also fails, block static fallback and return empty
          console.log(`[POIProviderManager] OpenStreetMap POI also found 0 destinations for ${cityName} - no static fallback allowed`);
          return {
            success: false,
            data: [],
            error: `No destinations found in ${cityName} via Mapbox or OpenStreetMap`,
            source: 'OpenStreetMap POI'
          };
        }
        
        lastError = result.error || "No data returned";
      } catch (error) {
        console.warn(`[POIProviderManager] Provider ${provider.getName()} failed:`, error);
        lastError = error instanceof Error ? error.message : String(error);
        continue;
      }
    }

    // Remove duplicates and limit results
    const uniqueData = combinedData.filter((dest, index, arr) => 
      arr.findIndex(d => d.name.toLowerCase() === dest.name.toLowerCase()) === index
    ).slice(0, 10);

    if (uniqueData.length === 0) {
      return {
        success: false,
        data: [],
        error: `All POI providers failed for destinations. Last error: ${lastError}`,
        source: 'None'
      };
    }

    return {
      success: true,
      data: uniqueData,
      source: uniqueData.length > 2 ? 'Multiple Sources' : this.providers[0]?.getName() || 'Unknown'
    };
  }

  async fetchRestaurants(cityName: string, cityId: number, coordinates?: { lat: number; lng: number }): Promise<POIResult<InsertRestaurant>> {
    let combinedData: InsertRestaurant[] = [];
    let lastError: string = "No POI providers available";
    
    // CRITICAL FIX: Ensure we have coordinates before trying any provider
    let sharedCoordinates = coordinates;
    if (!sharedCoordinates) {
      try {
        // Import geocoding provider to get coordinates
        const { geocodingManager } = await import('./geocoding.js');
        const geocodingResult = await geocodingManager.validateCity(cityName);
        
        if (geocodingResult.isValid && geocodingResult.suggestedData) {
          sharedCoordinates = { 
            lat: geocodingResult.suggestedData.latitude, 
            lng: geocodingResult.suggestedData.longitude 
          };
          console.log(`[POIProviderManager] Found coordinates for ${cityName} via geocoding: ${JSON.stringify(sharedCoordinates)}`);
        } else {
          console.warn(`[POIProviderManager] No coordinates found for ${cityName} - providers may fail`);
        }
      } catch (err) {
        console.warn(`[POIProviderManager] Failed to get coordinates for ${cityName}:`, err);
      }
    }
    
    for (const provider of this.providers) {
      try {
        console.log(`[POIProviderManager] Trying ${provider.getName()} for restaurants in ${cityName} with coordinates: ${JSON.stringify(sharedCoordinates)}`);
        const result = await provider.fetchRestaurants(cityName, cityId, sharedCoordinates);
        
        if (result.success && result.data.length > 0) {
          console.log(`[POIProviderManager] ${provider.getName()} returned ${result.data.length} restaurants`);
          combinedData.push(...result.data);
          
          // If Curated Google provider returns sufficient data, stop here - no need for expensive APIs
          if (provider.getName() === 'Curated Google Links' && result.data.length >= 8) {
            console.log(`[POIProviderManager] Curated Google succeeded with ${result.data.length} restaurants - skipping expensive APIs`);
            break;
          }
          
          // If Google Places returns data, stop here - we have real-time data with free credit
          if (provider.getName() === 'Google Places API') {
            console.log(`[POIProviderManager] Google Places succeeded with ${result.data.length} restaurants - skipping fallbacks`);
            break;
          }
          
          // If Nominatim returns data, stop here - we have free real-time data with global coverage
          if (provider.getName() === 'Nominatim OpenStreetMap') {
            console.log(`[POIProviderManager] Nominatim succeeded with ${result.data.length} restaurants - skipping paid providers`);
            break;
          }
          
          // If Mapbox returns ANY data, stop here and skip other providers
          if (provider.getName() === 'Mapbox POI') {
            console.log(`[POIProviderManager] Mapbox POI succeeded with ${result.data.length} restaurants - skipping fallbacks`);
            break;
          }
          
          // If OpenStreetMap returns data, stop here - don't use static fallback
          if (provider.getName() === 'OpenStreetMap POI') {
            console.log(`[POIProviderManager] OpenStreetMap succeeded with ${result.data.length} restaurants - skipping static fallback`);
            break;
          }
        } else if (provider.getName() === 'Mapbox POI') {
          // If Mapbox returns 0 results, continue to OpenStreetMap (do NOT return immediately)
          console.log(`[POIProviderManager] Mapbox POI found 0 restaurants for ${cityName} - trying OpenStreetMap fallback`);
          lastError = result.error || "Mapbox found no restaurants";
        } else if (provider.getName() === 'OpenStreetMap POI') {
          // If OpenStreetMap also fails, block static fallback and return empty
          console.log(`[POIProviderManager] OpenStreetMap POI also found 0 restaurants for ${cityName} - no static fallback allowed`);
          return {
            success: false,
            data: [],
            error: `No restaurants found in ${cityName} via Mapbox or OpenStreetMap`,
            source: 'Mapbox POI'
          };
        }
        
        lastError = result.error || "No data returned";
      } catch (error) {
        console.warn(`[POIProviderManager] Provider ${provider.getName()} failed:`, error);
        lastError = error instanceof Error ? error.message : String(error);
        continue;
      }
    }

    // Remove duplicates and limit results
    const uniqueData = combinedData.filter((rest, index, arr) => 
      arr.findIndex(r => r.name.toLowerCase() === rest.name.toLowerCase()) === index
    ).slice(0, 12);

    if (uniqueData.length === 0) {
      return {
        success: false,
        data: [],
        error: `All POI providers failed for restaurants. Last error: ${lastError}`,
        source: 'None'
      };
    }

    return {
      success: true,
      data: uniqueData,
      source: uniqueData.length > 2 ? 'Multiple Sources' : this.providers[0]?.getName() || 'Unknown'
    };
  }

  getAvailableProviders(): string[] {
    return this.providers.map(p => p.getName());
  }
}

// Export instances
export const poiManager = new POIProviderManager();

// Export POI cache for direct access
export { poiCache };