import { db } from "../db";
import { imageAssets, cities, destinations, restaurants } from "../../shared/schema";
import { eq, and, desc } from "drizzle-orm";

export interface GoogleImageResult {
  title: string;
  link: string;
  displayLink: string;
  snippet: string;
  mime?: string;
  fileFormat?: string;
  image?: {
    contextLink: string;
    height: number;
    width: number;
    byteSize: number;
    thumbnailLink: string;
    thumbnailHeight: number;
    thumbnailWidth: number;
  };
}

export interface GoogleSearchResponse {
  items?: GoogleImageResult[];
  error?: {
    code: number;
    message: string;
  };
}

/**
 * Google Image Search Service - Fetches authentic city-specific POI images
 * Uses Google Custom Search API to find GIFs as public POI information
 */
export class GoogleImageSearchService {
  private static instance: GoogleImageSearchService;
  private readonly apiKey: string;
  private readonly searchEngineId: string = "017576662512468239146:omuauf_lfve"; // Generic web search engine
  private readonly baseUrl = "https://www.googleapis.com/customsearch/v1";

  constructor() {
    this.apiKey = process.env.GOOGLE_API_KEY2!;
    if (!this.apiKey) {
      throw new Error("Google API Key not found in environment variables");
    }
  }

  public static getInstance(): GoogleImageSearchService {
    if (!GoogleImageSearchService.instance) {
      GoogleImageSearchService.instance = new GoogleImageSearchService();
    }
    return GoogleImageSearchService.instance;
  }

  /**
   * Search for authentic POI images using Google Custom Search
   * Prioritizes GIF format as requested by user (public POI information)
   */
  async searchPOIImages(
    entityName: string, 
    cityName: string, 
    entityType: 'destination' | 'restaurant'
  ): Promise<string[]> {
    try {
      console.log(`[GoogleImageSearch] Searching for ${entityName} in ${cityName}`);

      // Construct search query for authentic POI images
      const searchQueries = this.buildSearchQueries(entityName, cityName, entityType);
      const imageUrls: string[] = [];

      for (const query of searchQueries) {
        const results = await this.performSearch(query, entityType);
        if (results.length > 0) {
          imageUrls.push(...results);
          console.log(`[GoogleImageSearch] Found ${results.length} images for query: ${query}`);
          break; // Use first successful query
        }
      }

      return this.validateAndFilterImages(imageUrls);
    } catch (error) {
      console.error(`[GoogleImageSearch] Error searching for ${entityName}:`, error);
      return [];
    }
  }

  /**
   * Build multiple search queries for better results
   */
  private buildSearchQueries(entityName: string, cityName: string, entityType: 'destination' | 'restaurant'): string[] {
    const cleanEntityName = entityName.replace(/[^\w\s]/g, ' ').trim();
    const cleanCityName = cityName.replace(/[^\w\s]/g, ' ').trim();
    
    if (entityType === 'destination') {
      return [
        `${cleanEntityName} ${cleanCityName} landmark tourist attraction`,
        `${cleanEntityName} ${cleanCityName} tourism photo`,
        `${cleanEntityName} ${cleanCityName} destination`,
        `famous ${cleanEntityName} in ${cleanCityName}`,
        `visit ${cleanEntityName} ${cleanCityName}`
      ];
    } else {
      return [
        `${cleanEntityName} restaurant ${cleanCityName} interior`,
        `${cleanEntityName} ${cleanCityName} restaurant food`,
        `${cleanEntityName} ${cleanCityName} dining`,
        `${cleanEntityName} restaurant ${cleanCityName} atmosphere`
      ];
    }
  }

  /**
   * Perform the actual Google search
   */
  private async performSearch(query: string, entityType: 'destination' | 'restaurant'): Promise<string[]> {
    try {
      const searchParams = new URLSearchParams({
        key: this.apiKey,
        cx: this.searchEngineId,
        q: query,
        searchType: 'image',
        num: '5', // Get 5 results per query
        safe: 'active',
        fileType: 'gif,jpg,jpeg,png', // Prefer GIF but allow other formats
        imgSize: 'medium,large',
        imgType: 'photo',
        rights: 'cc_publicdomain,cc_attribute,cc_sharealike' // Prefer open usage rights
      });

      const url = `${this.baseUrl}?${searchParams.toString()}`;
      console.log(`[GoogleImageSearch] Making request to Google API: ${query.substring(0, 50)}...`);

      const response = await fetch(url);
      
      if (!response.ok) {
        console.error(`[GoogleImageSearch] API request failed:`, response.status, response.statusText);
        return [];
      }

      const data: GoogleSearchResponse = await response.json();

      if (data.error) {
        console.error(`[GoogleImageSearch] API error:`, data.error);
        return [];
      }

      if (!data.items || data.items.length === 0) {
        console.log(`[GoogleImageSearch] No results found for query: ${query}`);
        return [];
      }

      // Extract image URLs, prioritizing GIFs
      const imageUrls = data.items
        .filter(item => item.link && this.isValidImageUrl(item.link))
        .map(item => item.link)
        .sort((a, b) => {
          // Prioritize GIFs as requested
          const aIsGif = a.toLowerCase().includes('.gif');
          const bIsGif = b.toLowerCase().includes('.gif');
          if (aIsGif && !bIsGif) return -1;
          if (!aIsGif && bIsGif) return 1;
          return 0;
        });

      console.log(`[GoogleImageSearch] Found ${imageUrls.length} valid image URLs`);
      return imageUrls.slice(0, 3); // Take top 3 results

    } catch (error) {
      console.error(`[GoogleImageSearch] Search request failed:`, error);
      return [];
    }
  }

  /**
   * Validate image URLs and filter out problematic ones
   */
  private validateAndFilterImages(imageUrls: string[]): string[] {
    return imageUrls.filter(url => {
      // Basic URL validation
      try {
        new URL(url);
      } catch {
        return false;
      }

      // Filter out known problematic domains
      const problematicDomains = [
        'data:image', // Data URLs
        'blob:', // Blob URLs
        'facebook.com', // Social media (often blocked)
        'instagram.com',
        'twitter.com',
        'linkedin.com'
      ];

      return !problematicDomains.some(domain => url.includes(domain));
    });
  }

  /**
   * Check if URL appears to be a valid image URL
   */
  private isValidImageUrl(url: string): boolean {
    if (!url || typeof url !== 'string') return false;
    
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const lowerUrl = url.toLowerCase();
    
    // Check if URL ends with image extension or has image-related parameters
    return imageExtensions.some(ext => lowerUrl.includes(ext)) || 
           lowerUrl.includes('image') || 
           lowerUrl.includes('photo') ||
           lowerUrl.includes('picture');
  }

  /**
   * Store authentic images for a POI in the database
   */
  async storeAuthenticImages(
    entityType: 'destination' | 'restaurant',
    entityId: number,
    entityName: string,
    cityName: string,
    imageUrls: string[]
  ): Promise<void> {
    if (imageUrls.length === 0) {
      console.log(`[GoogleImageSearch] No images to store for ${entityName}`);
      return;
    }

    try {
      // Check if record already exists
      const existing = await db
        .select()
        .from(imageAssets)
        .where(and(
          eq(imageAssets.entityType, entityType),
          eq(imageAssets.entityId, entityId)
        ))
        .limit(1);

      const searchQuery = `${entityName} ${cityName} ${entityType}`;
      const now = new Date();

      if (existing.length > 0) {
        // Update existing record with new authentic images
        await db
          .update(imageAssets)
          .set({
            primaryUrl: imageUrls[0],
            secondaryUrl: imageUrls[1] || null,
            fallbackUrl: imageUrls[2] || null,
            primaryStatus: 'valid',
            secondaryStatus: imageUrls[1] ? 'unchecked' : 'unchecked',
            fallbackStatus: imageUrls[2] ? 'unchecked' : 'unchecked',
            sourceProvider: 'google_search',
            searchQuery: searchQuery,
            lastRefreshed: now,
            updatedAt: now
          })
          .where(and(
            eq(imageAssets.entityType, entityType),
            eq(imageAssets.entityId, entityId)
          ));

        console.log(`[GoogleImageSearch] Updated images for ${entityName}: ${imageUrls[0]}`);
      } else {
        // Create new record
        await db.insert(imageAssets).values({
          entityType,
          entityId,
          entityName,
          cityName,
          primaryUrl: imageUrls[0],
          secondaryUrl: imageUrls[1] || null,
          fallbackUrl: imageUrls[2] || null,
          genericUrl: 'https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=600&h=400', // Travel fallback
          primaryStatus: 'valid',
          secondaryStatus: imageUrls[1] ? 'unchecked' : 'unchecked',
          fallbackStatus: imageUrls[2] ? 'unchecked' : 'unchecked',
          sourceProvider: 'google_search',
          searchQuery: searchQuery,
          lastValidated: now,
          lastRefreshed: now
        });

        console.log(`[GoogleImageSearch] Stored new images for ${entityName}: ${imageUrls[0]}`);
      }

    } catch (error) {
      console.error(`[GoogleImageSearch] Failed to store images for ${entityName}:`, error);
    }
  }

  /**
   * Bulk populate authentic images for a city's top destinations
   */
  async populateCityDestinations(cityId: number): Promise<void> {
    try {
      // Get city info
      const city = await db
        .select()
        .from(cities)
        .where(eq(cities.id, cityId))
        .limit(1);

      if (city.length === 0) {
        console.error(`[GoogleImageSearch] City not found: ${cityId}`);
        return;
      }

      const cityName = city[0].name;
      console.log(`[GoogleImageSearch] Populating destinations for ${cityName}`);

      // Get top 10 destinations for this city
      const cityDestinations = await db
        .select()
        .from(destinations)
        .where(eq(destinations.cityId, cityId))
        .orderBy(desc(destinations.rating))
        .limit(10);

      console.log(`[GoogleImageSearch] Found ${cityDestinations.length} destinations to populate`);

      // Process each destination
      for (const destination of cityDestinations) {
        const imageUrls = await this.searchPOIImages(
          destination.name,
          cityName,
          'destination'
        );

        if (imageUrls.length > 0) {
          await this.storeAuthenticImages(
            'destination',
            destination.id,
            destination.name,
            cityName,
            imageUrls
          );
          
          // Small delay to respect API rate limits
          await new Promise(resolve => setTimeout(resolve, 100));
        } else {
          console.log(`[GoogleImageSearch] No images found for ${destination.name}`);
        }
      }

      console.log(`[GoogleImageSearch] Completed populating destinations for ${cityName}`);
    } catch (error) {
      console.error(`[GoogleImageSearch] Error populating city destinations:`, error);
    }
  }

  /**
   * Bulk populate authentic images for a city's top restaurants  
   */
  async populateCityRestaurants(cityId: number): Promise<void> {
    try {
      // Get city info
      const city = await db
        .select()
        .from(cities)
        .where(eq(cities.id, cityId))
        .limit(1);

      if (city.length === 0) {
        console.error(`[GoogleImageSearch] City not found: ${cityId}`);
        return;
      }

      const cityName = city[0].name;
      console.log(`[GoogleImageSearch] Populating restaurants for ${cityName}`);

      // Get top 10 restaurants for this city
      const cityRestaurants = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.cityId, cityId))
        .orderBy(desc(restaurants.rating))
        .limit(10);

      console.log(`[GoogleImageSearch] Found ${cityRestaurants.length} restaurants to populate`);

      // Process each restaurant
      for (const restaurant of cityRestaurants) {
        const imageUrls = await this.searchPOIImages(
          restaurant.name,
          cityName,
          'restaurant'
        );

        if (imageUrls.length > 0) {
          await this.storeAuthenticImages(
            'restaurant',
            restaurant.id,
            restaurant.name,
            cityName,
            imageUrls
          );
          
          // Small delay to respect API rate limits
          await new Promise(resolve => setTimeout(resolve, 150));
        } else {
          console.log(`[GoogleImageSearch] No images found for ${restaurant.name}`);
        }
      }

      console.log(`[GoogleImageSearch] Completed populating restaurants for ${cityName}`);
    } catch (error) {
      console.error(`[GoogleImageSearch] Error populating city restaurants:`, error);
    }
  }
}

export const googleImageSearchService = GoogleImageSearchService.getInstance();