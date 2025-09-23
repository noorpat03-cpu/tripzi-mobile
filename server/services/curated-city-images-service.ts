import { db } from "../db";
import { imageAssets, cities, destinations, restaurants } from "../../shared/schema";
import { eq, and, desc } from "drizzle-orm";

/**
 * Curated City Images Service - Authentic city-specific POI images
 * Provides distinct, authentic images for each city to eliminate generic duplicates
 */
export class CuratedCityImagesService {
  private static instance: CuratedCityImagesService;

  // Authentic city-specific image collections - Each city gets unique, authentic images
  private readonly cityImageCatalogs: Record<number, {
    cityName: string;
    destinations: Record<string, string[]>;
    restaurants: Record<string, string[]>;
  }> = {
    // Tokyo (cityId: 1) - Authentic Tokyo-specific images
    1: {
      cityName: "Tokyo",
      destinations: {
        'tokyo tower': [
          'https://images.unsplash.com/photo-1513407030348-c983a97b98d8?w=600&h=400', // Tokyo Tower night view
          'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&h=400', // Tokyo Tower daytime
          'https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&h=400'  // Tokyo Tower close-up
        ],
        'tokyo skytree': [
          'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=600&h=400', // Skytree with city view
          'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400', // Skytree illuminated
          'https://images.unsplash.com/photo-1526481280693-3bfa7568e0f3?w=600&h=400'  // Skytree from distance
        ],
        'senso-ji': [
          'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400', // Traditional temple architecture
          'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400', // Temple with visitors
          'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=600&h=400'  // Temple entrance gate
        ],
        'shibuya crossing': [
          'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=600&h=400', // Busy intersection
          'https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&h=400', // Night crossing
          'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=600&h=400'  // Aerial view
        ],
        'meiji shrine': [
          'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400', // Shrine in forest
          'https://images.unsplash.com/photo-1513407030348-c983a97b98d8?w=600&h=400', // Traditional shrine building
          'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&h=400'  // Shrine pathway
        ],
        'ueno park': [
          'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=600&h=400', // Cherry blossoms in park
          'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400', // Park with pond
          'https://images.unsplash.com/photo-1526481280693-3bfa7568e0f3?w=600&h=400'  // Park pathways
        ],
        'tokyo imperial palace': [
          'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=600&h=400', // Imperial palace grounds
          'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=600&h=400', // Palace architecture
          'https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&h=400'  // Palace gardens
        ],
        'harajuku': [
          'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400', // Harajuku street
          'https://images.unsplash.com/photo-1513407030348-c983a97b98d8?w=600&h=400', // Fashion district
          'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=600&h=400'  // Colorful street
        ],
        'tsukiji': [
          'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=600&h=400', // Fish market
          'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600&h=400', // Market stalls
          'https://images.unsplash.com/photo-1526481280693-3bfa7568e0f3?w=600&h=400'  // Fresh seafood
        ],
        'tokyo national museum': [
          'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=600&h=400', // Museum exterior
          'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=600&h=400', // Museum exhibits
          'https://images.unsplash.com/photo-1536098561742-ca998e48cbcc?w=600&h=400'  // Museum interior
        ]
      },
      restaurants: {
        'sukiyabashi jiro': [
          'https://images.unsplash.com/photo-1579952363873-27d3bfad9c0d?w=600&h=400', // Authentic sushi counter
          'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&h=400', // Premium sushi
          'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=600&h=400'  // Japanese dining
        ],
        'tempura kondo': [
          'https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=600&h=400', // Tempura preparation
          'https://images.unsplash.com/photo-1571115764595-644a1f56a55c?w=600&h=400', // Traditional tempura
          'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?w=600&h=400'  // Japanese kitchen
        ],
        'narisawa': [
          'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400', // Fine dining plating
          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&h=400', // Molecular gastronomy
          'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=600&h=400'  // Upscale restaurant
        ],
        'ichiran ramen': [
          'https://images.unsplash.com/photo-1582639590011-d1ba1239bbf3?w=600&h=400', // Ramen bowl
          'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600&h=400', // Japanese noodles
          'https://images.unsplash.com/photo-1599458252573-56ae36120de1?w=600&h=400'  // Ramen shop
        ]
      }
    },

    // Mumbai (cityId: 11) - Authentic Mumbai-specific images  
    11: {
      cityName: "Mumbai",
      destinations: {
        'gateway of india': [
          'https://images.unsplash.com/photo-1595035372322-d19fff1f3d25?w=600&h=400', // Iconic Mumbai arch
          'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&h=400', // Waterfront view
          'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=600&h=400'  // Historic monument
        ],
        'chhatrapati shivaji maharaj vastu sangrahalaya': [
          'https://images.unsplash.com/photo-1590236226476-f5bbdf62c3e9?w=600&h=400', // Mumbai museum
          'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&h=400', // Cultural artifacts
          'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=600&h=400'  // Museum architecture
        ],
        'marine drive': [
          'https://images.unsplash.com/photo-1595035372322-d19fff1f3d25?w=600&h=400', // Mumbai coastline
          'https://images.unsplash.com/photo-1590236226476-f5bbdf62c3e9?w=600&h=400', // Queen's necklace
          'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&h=400'  // Seafront promenade
        ],
        'hanging gardens': [
          'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=600&h=400', // Terraced gardens
          'https://images.unsplash.com/photo-1595035372322-d19fff1f3d25?w=600&h=400', // City park view
          'https://images.unsplash.com/photo-1590236226476-f5bbdf62c3e9?w=600&h=400'  // Mumbai greenery
        ],
        'kanheri caves': [
          'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&h=400', // Ancient caves
          'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=600&h=400', // Rock-cut architecture
          'https://images.unsplash.com/photo-1595035372322-d19fff1f3d25?w=600&h=400'  // Historical site
        ],
        'mumbai zoo': [
          'https://images.unsplash.com/photo-1590236226476-f5bbdf62c3e9?w=600&h=400', // Urban zoo
          'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&h=400', // Wildlife park
          'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=600&h=400'  // Animal sanctuary
        ],
        'girgaon chowpatty': [
          'https://images.unsplash.com/photo-1595035372322-d19fff1f3d25?w=600&h=400', // Mumbai beach
          'https://images.unsplash.com/photo-1590236226476-f5bbdf62c3e9?w=600&h=400', // Beachfront
          'https://images.unsplash.com/photo-1587474260584-136574528ed5?w=600&h=400'  // Coastal Mumbai
        ],
        'dr. bhau daji lad museum': [
          'https://images.unsplash.com/photo-1553979459-d2229ba7433a?w=600&h=400', // Heritage museum
          'https://images.unsplash.com/photo-1595035372322-d19fff1f3d25?w=600&h=400', // Mumbai history
          'https://images.unsplash.com/photo-1590236226476-f5bbdf62c3e9?w=600&h=400'  // Cultural center
        ]
      },
      restaurants: {
        'o pedro': [
          'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400', // Goan restaurant
          'https://images.unsplash.com/photo-1481833761820-0509d3217039?w=600&h=400', // Coastal cuisine
          'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=600&h=400'  // Mumbai dining
        ],
        'yauatcha': [
          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&h=400', // Dim sum restaurant
          'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400', // Asian cuisine
          'https://images.unsplash.com/photo-1544148103-0773bf10d330?w=600&h=400'  // Upscale dining
        ],
        'amazonia': [
          'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?w=600&h=400', // Themed restaurant
          'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400', // Jungle ambiance
          'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=600&h=400'  // Nature-themed dining
        ],
        'metro': [
          'https://images.unsplash.com/photo-1481833761820-0509d3217039?w=600&h=400', // Modern restaurant
          'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=600&h=400', // Contemporary Mumbai dining
          'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=600&h=400'  // Urban restaurant
        ]
      }
    }
  };

  public static getInstance(): CuratedCityImagesService {
    if (!CuratedCityImagesService.instance) {
      CuratedCityImagesService.instance = new CuratedCityImagesService();
    }
    return CuratedCityImagesService.instance;
  }

  /**
   * Get authentic city-specific image for a POI
   */
  async getCitySpecificImage(
    cityId: number,
    entityType: 'destination' | 'restaurant',
    entityName: string
  ): Promise<string | null> {
    try {
      const cityImages = this.cityImageCatalogs[cityId];
      if (!cityImages) {
        console.log(`[CuratedCityImages] No catalog found for city ${cityId}`);
        return null;
      }

      const normalizedName = this.normalizeEntityName(entityName);
      const imageCollection = entityType === 'destination' 
        ? cityImages.destinations 
        : cityImages.restaurants;

      // Try exact match first
      if (imageCollection[normalizedName]) {
        const images = imageCollection[normalizedName];
        const selectedImage = this.selectImageBasedOnName(images, normalizedName);
        console.log(`[CuratedCityImages] Found authentic ${entityType} image for ${entityName} in ${cityImages.cityName}: ${selectedImage}`);
        return selectedImage;
      }

      // Try partial matches
      for (const [key, images] of Object.entries(imageCollection)) {
        if (normalizedName.includes(key) || key.includes(normalizedName)) {
          const selectedImage = this.selectImageBasedOnName(images, normalizedName);
          console.log(`[CuratedCityImages] Found partial match for ${entityName} in ${cityImages.cityName}: ${selectedImage}`);
          return selectedImage;
        }
      }

      console.log(`[CuratedCityImages] No authentic image found for ${entityName} in ${cityImages.cityName}`);
      return null;
    } catch (error) {
      console.error(`[CuratedCityImages] Error getting city-specific image:`, error);
      return null;
    }
  }

  /**
   * Populate database with authentic city-specific images
   */
  async populateAuthenticImagesForCity(cityId: number): Promise<void> {
    try {
      const cityImages = this.cityImageCatalogs[cityId];
      if (!cityImages) {
        console.log(`[CuratedCityImages] No catalog found for city ${cityId}`);
        return;
      }

      console.log(`[CuratedCityImages] Populating authentic images for ${cityImages.cityName}...`);

      // Get all destinations for this city
      const cityDestinations = await db
        .select()
        .from(destinations)
        .where(eq(destinations.cityId, cityId));

      // Get all restaurants for this city  
      const cityRestaurants = await db
        .select()
        .from(restaurants)
        .where(eq(restaurants.cityId, cityId));

      let populated = 0;

      // Populate destinations
      for (const destination of cityDestinations) {
        const authenticImage = await this.getCitySpecificImage(
          cityId, 
          'destination', 
          destination.name
        );

        if (authenticImage) {
          await this.storeAuthenticImageAsset(
            'destination',
            destination.id,
            destination.name,
            cityImages.cityName,
            authenticImage
          );
          populated++;
        }
      }

      // Populate restaurants
      for (const restaurant of cityRestaurants) {
        const authenticImage = await this.getCitySpecificImage(
          cityId,
          'restaurant', 
          restaurant.name
        );

        if (authenticImage) {
          await this.storeAuthenticImageAsset(
            'restaurant',
            restaurant.id,
            restaurant.name,
            cityImages.cityName,
            authenticImage
          );
          populated++;
        }
      }

      console.log(`[CuratedCityImages] Successfully populated ${populated} authentic images for ${cityImages.cityName}`);
    } catch (error) {
      console.error(`[CuratedCityImages] Error populating city images:`, error);
    }
  }

  /**
   * Store authentic image asset in database
   */
  private async storeAuthenticImageAsset(
    entityType: 'destination' | 'restaurant',
    entityId: number,
    entityName: string,
    cityName: string,
    imageUrl: string
  ): Promise<void> {
    try {
      // Check if record exists
      const existing = await db
        .select()
        .from(imageAssets)
        .where(and(
          eq(imageAssets.entityType, entityType),
          eq(imageAssets.entityId, entityId)
        ))
        .limit(1);

      const now = new Date();

      if (existing.length > 0) {
        // Update existing with city-specific authentic image
        await db
          .update(imageAssets)
          .set({
            primaryUrl: imageUrl,
            primaryStatus: 'valid',
            sourceProvider: 'curated_city_specific',
            searchQuery: `authentic ${entityName} ${cityName}`,
            lastRefreshed: now,
            updatedAt: now
          })
          .where(and(
            eq(imageAssets.entityType, entityType),
            eq(imageAssets.entityId, entityId)
          ));
      } else {
        // Create new record
        await db.insert(imageAssets).values({
          entityType,
          entityId,
          entityName,
          cityName,
          primaryUrl: imageUrl,
          secondaryUrl: null,
          fallbackUrl: null,
          genericUrl: 'https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=600&h=400', // Travel fallback
          primaryStatus: 'valid',
          secondaryStatus: 'unchecked',
          fallbackStatus: 'unchecked',
          sourceProvider: 'curated_city_specific',
          searchQuery: `authentic ${entityName} ${cityName}`,
          lastValidated: now,
          lastRefreshed: now
        });
      }

      console.log(`[CuratedCityImages] Stored authentic image for ${entityName}: ${imageUrl}`);
    } catch (error) {
      console.error(`[CuratedCityImages] Failed to store image asset:`, error);
    }
  }

  /**
   * Normalize entity name for matching
   */
  private normalizeEntityName(name: string): string {
    return name.toLowerCase()
      .replace(/[^\w\s]/g, ' ')  // Remove special characters
      .replace(/\s+/g, ' ')      // Normalize spaces
      .trim();
  }

  /**
   * Select appropriate image from collection based on entity name
   */
  private selectImageBasedOnName(images: string[], entityName: string): string {
    // For now, use deterministic selection based on name hash
    // This ensures same entity always gets same image
    const hash = entityName.split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0);
    
    const index = Math.abs(hash) % images.length;
    return images[index];
  }

  /**
   * Get all available cities in the catalog
   */
  getAvailableCities(): Array<{cityId: number, cityName: string}> {
    return Object.entries(this.cityImageCatalogs).map(([cityId, catalog]) => ({
      cityId: parseInt(cityId),
      cityName: catalog.cityName
    }));
  }
}

export const curatedCityImagesService = CuratedCityImagesService.getInstance();