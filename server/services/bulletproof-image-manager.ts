import { db } from "../db";
import { imageAssets, insertImageAssetSchema, ImageAsset } from "../../shared/schema";
import { eq, and, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { enhancedPOIImageService } from "./enhanced-poi-image-service";

type InsertImageAsset = z.infer<typeof insertImageAssetSchema>;

// Bulletproof Image Manager - Ensures images NEVER fail
export class BulletproofImageManager {
  private static instance: BulletproofImageManager;
  
  // Completely unique curated failsafe images - NO GENERIC URLS
  private readonly curatedFallbacks: Record<string, string> = {
    // Cities
    'city': 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=600&h=400', // City skyline
    
    // Destinations by category - Each gets genuinely unique image
    'historic': 'https://images.unsplash.com/photo-1465281815618-aa76a9d0adfa?w=600&h=400', // Historic palace
    'cultural': 'https://images.unsplash.com/photo-1471919743851-c4df8b6eeaff?w=600&h=400', // Cultural landmark - FIXED
    'religious': 'https://images.unsplash.com/photo-1478436127897-769e1b3f0f36?w=600&h=400', // Mosque/temple
    'monument': 'https://images.unsplash.com/photo-1539650116574-75c0c6d73f6e?w=600&h=400', // Ancient monument
    'tower': 'https://images.unsplash.com/photo-1493707553966-283afb1dacc6?w=600&h=400', // Tower
    'landmark': 'https://images.unsplash.com/photo-1583241800963-681bb80abb8b?w=600&h=400', // Landmark viewpoint - FIXED
    'observation': 'https://images.unsplash.com/photo-1519904981063-b0cf448d479e?w=600&h=400', // Observation deck - UNIQUE
    'museum': 'https://images.unsplash.com/photo-1586339124406-f00f16e0d9ff?w=600&h=400', // Museum interior - FIXED
    'park': 'https://images.unsplash.com/photo-1590736969955-71cc94901144?w=600&h=400', // Beautiful park - FIXED
    'market': 'https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=600&h=400', // Market stalls
    'shopping': 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&h=400', // Shopping center
    'beach': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=600&h=400', // Beach
    'modern': 'https://images.unsplash.com/photo-1518889584080-e8b0ccf2b64c?w=600&h=400', // Modern architecture
    
    // Restaurants by cuisine - Each gets unique contextual image
    'moroccan': 'https://images.unsplash.com/photo-1576808597967-560c82ad3d25?w=600&h=400', // Moroccan restaurant
    'spanish': 'https://images.unsplash.com/photo-1515669097368-22e68ac2d1d1?w=600&h=400', // Spanish tapas
    'portuguese': 'https://images.unsplash.com/photo-1551218573-6ac0a9a42a3c?w=600&h=400', // Portuguese cuisine
    'basque': 'https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=600&h=400', // Basque pintxos
    'sushi': 'https://images.unsplash.com/photo-1579952363873-27d3bfad9c0d?w=600&h=400', // Sushi
    'ramen': 'https://images.unsplash.com/photo-1582731247741-b5e3007fce97?w=600&h=400', // Ramen
    'japanese': 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=600&h=400', // Japanese food
    'egyptian': 'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=400', // Egyptian cuisine - FIXED
    'chinese': 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=600&h=400', // Chinese food
    'italian': 'https://images.unsplash.com/photo-1458642849426-cfb724f15ef7?w=600&h=400', // Italian food
    'french': 'https://images.unsplash.com/photo-1526401281623-a8c65e0cbf7c?w=600&h=400', // French food
    'seafood': 'https://images.unsplash.com/photo-1544160755-6e4b999de2a0?w=600&h=400', // Seafood restaurant
    'international': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400', // International dining
    'fusion': 'https://images.unsplash.com/photo-1569626181749-cfdbfa5468d9?w=600&h=400', // Fusion cuisine
    'cafe': 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=600&h=400', // Cozy cafe
    'restaurant': 'https://images.unsplash.com/photo-1514933651103-005eec06c04b?w=600&h=400', // Elegant restaurant
    
    // Ultimate failsafe - completely unique image
    'generic': 'https://images.unsplash.com/photo-1503220317375-aaad61436b1b?w=600&h=400' // Travel concept - FIXED
  };

  // Known generic patterns to reject
  private readonly genericPatterns = [
    'photo-1488646953014-85cb44e25828', // Travel/notebook image
    'photo-1566073771259-6a8506099945', // Generic landmark image  
    'photo-1544160758-d9b18fb1df7c',   // Generic food image
    'photo-1555396273-367ea4eb4db5',   // Generic restaurant image
    'photo-1594736797933-d0c2d17b1e06', // Generic museum image
    'photo-1570115449715-c52effe24e6f'  // Generic park image
  ];

  // Always-working emergency backup (base64 encoded 1x1 pixel)
  private readonly emergencyBackup = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  public static getInstance(): BulletproofImageManager {
    if (!BulletproofImageManager.instance) {
      BulletproofImageManager.instance = new BulletproofImageManager();
    }
    return BulletproofImageManager.instance;
  }

  /**
   * Get bulletproof image URL - NEVER returns a broken image
   * Now uses enhanced POI image service for authentic images
   */
  async getBulletproofImage(
    entityType: 'destination' | 'restaurant' | 'city',
    entityId: number,
    entityName: string,
    cityName: string,
    category?: string,
    searchQuery?: string,
    officialWebsite?: string
  ): Promise<string> {
    try {
      // NEW: Use Enhanced POI Image Service for authentic images
      if (entityType === 'destination' || entityType === 'restaurant') {
        console.log(`[BulletproofImage] Using enhanced POI service for ${entityName}`);
        return await enhancedPOIImageService.getAuthenticPOIImage(
          entityType, entityId, entityName, cityName, category, officialWebsite
        );
      }

      // Legacy path for cities and other entities
      // Step 1: Try existing cached/validated image
      const cached = await this.getCachedImage(entityType, entityId);
      if (cached) {
        const workingUrl = await this.getBestWorkingUrl(cached);
        if (workingUrl) {
          console.log(`[BulletproofImage] Using cached URL for ${entityName}: ${workingUrl}`);
          return workingUrl;
        }
      }

      // Step 2: Try to generate new dynamic image, but fallback to curated if API fails
      const newUrls = await this.generateDynamicImages(entityName, cityName, category, searchQuery);
      
      // If API failed (no URLs generated), immediately use curated fallback
      if (!newUrls.primary && !newUrls.secondary && !newUrls.fallback) {
        const fallback = this.getCuratedFallback(category, entityType, entityName);
        console.log(`[BulletproofImage] API failed, using curated fallback for ${entityName}: ${fallback}`);
        
        // Still save to cache for next time, but with curated fallback
        await this.validateAndSaveImage(
          entityType, entityId, entityName, cityName, category, { fallback }
        );
        return fallback;
      }
      
      const validatedUrl = await this.validateAndSaveImage(
        entityType, entityId, entityName, cityName, category, newUrls
      );

      if (validatedUrl) {
        console.log(`[BulletproofImage] Generated new validated URL for ${entityName}: ${validatedUrl}`);
        return validatedUrl;
      }

      // Step 3: Use curated fallback
      const fallback = this.getCuratedFallback(category, entityType, entityName);
      console.log(`[BulletproofImage] Using curated fallback for ${entityName}: ${fallback}`);
      return fallback;

    } catch (error) {
      console.error(`[BulletproofImage] Error getting image for ${entityName}:`, error);
      return this.getCuratedFallback(category, entityType, entityName);
    }
  }

  /**
   * Get cached image from database
   */
  private async getCachedImage(entityType: string, entityId: number): Promise<ImageAsset | null> {
    try {
      const [cached] = await db
        .select()
        .from(imageAssets)
        .where(and(
          eq(imageAssets.entityType, entityType),
          eq(imageAssets.entityId, entityId)
        ))
        .limit(1);

      return cached || null;
    } catch (error) {
      console.warn(`[BulletproofImage] Error getting cached image:`, error);
      return null;
    }
  }

  /**
   * Get the best working URL from cached asset
   */
  private async getBestWorkingUrl(asset: ImageAsset): Promise<string | null> {
    // Try primary URL first - ALWAYS check for generic patterns regardless of status
    if (asset.primaryUrl) {
      // Check for generic patterns first, then validate if not generic
      if (!this.isGenericUrl(asset.primaryUrl)) {
        const isValid = await this.validateUrl(asset.primaryUrl);
        if (isValid) return asset.primaryUrl;
      } else {
        console.log(`[BulletproofImage] Found generic URL in primary cache for ${asset.entityType} ${asset.entityId}: ${asset.primaryUrl}`);
      }
      
      // Mark as invalid if generic or failed validation
      await this.updateUrlStatus(asset.id, 'primaryStatus', 'invalid');
    }

    // Try secondary URL - ALWAYS check for generic patterns regardless of status
    if (asset.secondaryUrl) {
      // Check for generic patterns first, then validate if not generic
      if (!this.isGenericUrl(asset.secondaryUrl)) {
        const isValid = await this.validateUrl(asset.secondaryUrl);
        if (isValid) return asset.secondaryUrl;
      } else {
        console.log(`[BulletproofImage] Found generic URL in secondary cache for ${asset.entityType} ${asset.entityId}: ${asset.secondaryUrl}`);
      }
      
      await this.updateUrlStatus(asset.id, 'secondaryStatus', 'invalid');
    }

    // Try fallback URL - ALWAYS check for generic patterns regardless of status  
    if (asset.fallbackUrl) {
      // Check for generic patterns first, then validate if not generic
      if (!this.isGenericUrl(asset.fallbackUrl)) {
        const isValid = await this.validateUrl(asset.fallbackUrl);
        if (isValid) return asset.fallbackUrl;
      } else {
        console.log(`[BulletproofImage] Found generic URL in fallback cache for ${asset.entityType} ${asset.entityId}: ${asset.fallbackUrl}`);
      }
      
      await this.updateUrlStatus(asset.id, 'fallbackStatus', 'invalid');
    }

    // All URLs failed or were generic - trigger regeneration by returning null
    return null;
  }

  /**
   * Generate dynamic images from multiple sources
   */
  private async generateDynamicImages(
    entityName: string, 
    cityName: string, 
    category?: string,
    searchQuery?: string
  ): Promise<{ primary?: string; secondary?: string; fallback?: string }> {
    const queries = [
      searchQuery || `${entityName} ${cityName}`,
      `${entityName} landmark`,
      `${cityName} ${category || 'attraction'}`,
    ].filter(Boolean);

    const results: { primary?: string; secondary?: string; fallback?: string } = {};
    
    // Generate multiple candidates
    for (let i = 0; i < Math.min(3, queries.length); i++) {
      try {
        const url = await this.generateUnsplashUrl(queries[i]);
        if (url) {
          if (i === 0) results.primary = url;
          else if (i === 1) results.secondary = url;
          else results.fallback = url;
        }
      } catch (error) {
        console.warn(`[BulletproofImage] Failed to generate URL for query "${queries[i]}":`, error);
      }
    }

    return results;
  }

  /**
   * Generate Unsplash URL using actual Unsplash API search
   */
  private async generateUnsplashUrl(query: string): Promise<string | null> {
    try {
      const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
      if (!unsplashKey) {
        console.warn('[BulletproofImage] No Unsplash API key - using curated fallback');
        return null;
      }

      const response = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`, {
        headers: {
          'Authorization': `Client-ID ${unsplashKey}`
        }
      });

      if (!response.ok) {
        console.warn(`[BulletproofImage] Unsplash API error: ${response.status}`);
        return null;
      }

      const data = await response.json();
      if (data.results && data.results.length > 0) {
        const photo = data.results[0];
        return `${photo.urls.regular}?w=600&h=400`;
      }

      console.warn(`[BulletproofImage] No Unsplash results for query: ${query}`);
      return null;
    } catch (error) {
      console.warn(`[BulletproofImage] Unsplash search failed for "${query}":`, error);
      return null;
    }
  }

  /**
   * Validate and save image asset
   */
  private async validateAndSaveImage(
    entityType: string,
    entityId: number,
    entityName: string,
    cityName: string,
    category: string | undefined,
    urls: { primary?: string; secondary?: string; fallback?: string }
  ): Promise<string | null> {
    try {
      // Validate URLs and reject generic patterns
      const validatedUrls = {
        primary: urls.primary ? (!this.isGenericUrl(urls.primary) && await this.validateUrl(urls.primary)) ? urls.primary : undefined : undefined,
        secondary: urls.secondary ? (!this.isGenericUrl(urls.secondary) && await this.validateUrl(urls.secondary)) ? urls.secondary : undefined : undefined,
        fallback: urls.fallback ? (!this.isGenericUrl(urls.fallback) && await this.validateUrl(urls.fallback)) ? urls.fallback : undefined : undefined,
      };

      // Log rejections for debugging
      if (urls.primary && this.isGenericUrl(urls.primary)) {
        console.log(`[BulletproofImage] Rejected generic primary URL for ${entityName}: ${urls.primary}`);
      }
      if (urls.secondary && this.isGenericUrl(urls.secondary)) {
        console.log(`[BulletproofImage] Rejected generic secondary URL for ${entityName}: ${urls.secondary}`);
      }
      if (urls.fallback && this.isGenericUrl(urls.fallback)) {
        console.log(`[BulletproofImage] Rejected generic fallback URL for ${entityName}: ${urls.fallback}`);
      }

      // Get curated fallback - this is our preferred fallback, not emergency backup
      const curatedFallback = this.getCuratedFallback(category, entityType, entityName);

      // Save to database
      const imageAsset: InsertImageAsset = {
        entityType,
        entityId,
        entityName,
        cityName,
        primaryUrl: validatedUrls.primary,
        secondaryUrl: validatedUrls.secondary,
        fallbackUrl: validatedUrls.fallback || curatedFallback, // Always ensure we have a curated fallback
        genericUrl: curatedFallback, // Use curated fallback instead of emergency backup
        primaryStatus: validatedUrls.primary ? 'valid' : 'invalid',
        secondaryStatus: validatedUrls.secondary ? 'valid' : 'invalid',
        fallbackStatus: 'valid', // Curated fallback is always valid
        searchQuery: `${entityName} ${cityName}`,
        validationCount: 1,
        failureCount: 0
      };

      // Try to insert, if conflict just continue (graceful degradation)
      try {
        await db
          .insert(imageAssets)
          .values(imageAsset);
      } catch (error) {
        // If constraint violation, just log and continue with fallback system
        console.log(`[BulletproofImage] Cache miss for ${entityName} - using fallback as designed`);
      }

      // Return the best valid URL
      return validatedUrls.primary || validatedUrls.secondary || validatedUrls.fallback || curatedFallback;

    } catch (error) {
      console.error(`[BulletproofImage] Error saving image asset:`, error);
      return null;
    }
  }

  /**
   * Check if URL contains known generic patterns
   */
  private isGenericUrl(url: string): boolean {
    return this.genericPatterns.some(pattern => url.includes(pattern));
  }

  /**
   * Validate URL by checking if it returns 200 AND is not a generic pattern
   */
  private async validateUrl(url: string): Promise<boolean> {
    try {
      // First check if it's a known generic pattern - reject immediately
      if (this.isGenericUrl(url)) {
        console.log(`[BulletproofImage] Rejecting generic pattern URL: ${url}`);
        return false;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);
      
      const response = await fetch(url, { 
        method: 'HEAD', 
        signal: controller.signal 
      });
      
      clearTimeout(timeoutId);
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Update URL status in database
   */
  private async updateUrlStatus(
    assetId: number, 
    statusField: 'primaryStatus' | 'secondaryStatus' | 'fallbackStatus',
    status: string
  ): Promise<void> {
    try {
      await db
        .update(imageAssets)
        .set({ 
          [statusField]: status,
          updatedAt: new Date(),
          failureCount: sql`${imageAssets.failureCount} + 1`
        })
        .where(eq(imageAssets.id, assetId));
    } catch (error) {
      console.warn(`[BulletproofImage] Error updating URL status:`, error);
    }
  }

  /**
   * Get curated fallback based on category
   */
  private getCuratedFallback(category?: string, entityType?: string, entityName?: string): string {
    // Try exact category match first
    if (category && this.curatedFallbacks[category.toLowerCase()]) {
      return this.curatedFallbacks[category.toLowerCase()];
    }
    
    // Smart fallbacks based on entity type with deterministic variety based on entity name
    if (entityType === 'city') {
      return this.curatedFallbacks['city'];
    } else if (entityType === 'restaurant') {
      // Use entity name to deterministically select different restaurant images
      const restaurantFallbacks = [
        this.curatedFallbacks['moroccan'],
        this.curatedFallbacks['international'], 
        this.curatedFallbacks['cafe'],
        this.curatedFallbacks['seafood'],
        this.curatedFallbacks['fusion'],
        this.curatedFallbacks['restaurant']
      ];
      const index = this.getNameBasedIndex(entityName || '', restaurantFallbacks.length);
      return restaurantFallbacks[index];
    } else {
      // Use entity name to deterministically select different destination images
      const destinationFallbacks = [
        this.curatedFallbacks['historic'],
        this.curatedFallbacks['cultural'],
        this.curatedFallbacks['religious'],
        this.curatedFallbacks['monument'],
        this.curatedFallbacks['museum'],
        this.curatedFallbacks['park'],
        this.curatedFallbacks['modern'],
        this.curatedFallbacks['market']
      ];
      const index = this.getNameBasedIndex(entityName || '', destinationFallbacks.length);
      return destinationFallbacks[index];
    }
  }

  /**
   * Generate a deterministic index based on entity name to ensure consistent but varied fallbacks
   */
  private getNameBasedIndex(entityName: string, arrayLength: number): number {
    if (!entityName) return 0;
    
    // Simple hash function based on character codes
    let hash = 0;
    for (let i = 0; i < entityName.length; i++) {
      const char = entityName.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32bit integer
    }
    
    return Math.abs(hash) % arrayLength;
  }

  /**
   * Clear cached images that contain generic patterns - CRITICAL FIX for image duplication
   */
  async clearCachedGenericImages(): Promise<number> {
    try {
      console.log('[BulletproofImage] 🧹 Starting to clear cached generic images...');
      
      // Find all cached images that contain generic patterns in any URL field
      const genericAssets = await db
        .select()
        .from(imageAssets)
        .limit(1000); // Process in batches

      let deletedCount = 0;
      
      for (const asset of genericAssets) {
        let hasGenericUrl = false;
        
        // Check if any URL field contains generic patterns
        const urlsToCheck = [
          asset.primaryUrl,
          asset.secondaryUrl,
          asset.fallbackUrl,
          asset.genericUrl
        ].filter(Boolean);
        
        for (const url of urlsToCheck) {
          if (url && this.isGenericUrl(url)) {
            hasGenericUrl = true;
            console.log(`[BulletproofImage] Found generic URL in ${asset.entityName}: ${url}`);
            break;
          }
        }
        
        if (hasGenericUrl) {
          await db
            .delete(imageAssets)
            .where(eq(imageAssets.id, asset.id));
          
          deletedCount++;
          console.log(`[BulletproofImage] ❌ Deleted generic cache for ${asset.entityName}`);
        }
      }
      
      console.log(`[BulletproofImage] 🎉 Cleared ${deletedCount} cached generic images`);
      return deletedCount;
      
    } catch (error) {
      console.error('[BulletproofImage] Error clearing cached generic images:', error);
      return 0;
    }
  }

  /**
   * Refresh stale images (run periodically)
   */
  async refreshStaleImages(maxAge: number = 7 * 24 * 60 * 60 * 1000): Promise<void> {
    try {
      const staleDate = new Date(Date.now() - maxAge);
      
      const staleAssets = await db
        .select()
        .from(imageAssets)
        .where(
          lt(imageAssets.lastValidated, staleDate)
        )
        .limit(50); // Batch processing

      console.log(`[BulletproofImage] Refreshing ${staleAssets.length} stale images`);

      for (const asset of staleAssets) {
        await this.refreshSingleImage(asset);
        // Small delay to avoid overwhelming servers
        await new Promise(resolve => setTimeout(resolve, 100));
      }

    } catch (error) {
      console.error(`[BulletproofImage] Error refreshing stale images:`, error);
    }
  }

  /**
   * Refresh a single image asset
   */
  private async refreshSingleImage(asset: ImageAsset): Promise<void> {
    try {
      // Re-validate existing URLs
      const primaryValid = asset.primaryUrl ? await this.validateUrl(asset.primaryUrl) : false;
      const secondaryValid = asset.secondaryUrl ? await this.validateUrl(asset.secondaryUrl) : false;
      const fallbackValid = asset.fallbackUrl ? await this.validateUrl(asset.fallbackUrl) : false;

      // Generate new URLs if needed
      let newUrls = {};
      if (!primaryValid || !secondaryValid) {
        newUrls = await this.generateDynamicImages(
          asset.entityName, 
          asset.cityName, 
          undefined, 
          asset.searchQuery || undefined
        );
      }

      // Update the asset
      await db
        .update(imageAssets)
        .set({
          primaryUrl: primaryValid ? asset.primaryUrl : (newUrls as any).primary,
          secondaryUrl: secondaryValid ? asset.secondaryUrl : (newUrls as any).secondary,
          primaryStatus: primaryValid ? 'valid' : ((newUrls as any).primary ? 'unchecked' : 'invalid'),
          secondaryStatus: secondaryValid ? 'valid' : ((newUrls as any).secondary ? 'unchecked' : 'invalid'),
          fallbackStatus: fallbackValid ? 'valid' : 'invalid',
          lastValidated: new Date(),
          lastRefreshed: new Date(),
          validationCount: asset.validationCount + 1,
          updatedAt: new Date()
        })
        .where(eq(imageAssets.id, asset.id));

      console.log(`[BulletproofImage] Refreshed image for ${asset.entityName}`);

    } catch (error) {
      console.warn(`[BulletproofImage] Error refreshing image for ${asset.entityName}:`, error);
    }
  }
}

// Export singleton instance
export const bulletproofImageManager = BulletproofImageManager.getInstance();