import fs from 'fs';
import path from 'path';
import { promises as fsAsync } from 'fs';

export class ImageProxyService {
  private cacheDir: string;

  constructor() {
    // Create cache directory in the project root
    this.cacheDir = path.join(process.cwd(), 'cached_images');
    this.ensureCacheDirectory();
  }

  /**
   * Ensure cache directory exists
   */
  private async ensureCacheDirectory(): Promise<void> {
    try {
      await fsAsync.access(this.cacheDir);
    } catch {
      await fsAsync.mkdir(this.cacheDir, { recursive: true });
      console.log(`[ImageProxy] Created cache directory: ${this.cacheDir}`);
    }
  }

  /**
   * Generate a safe filename from a URL or place ID
   */
  private generateSafeFilename(url: string, placeId?: string): string {
    // Use place ID if available for better organization
    let baseFilename = placeId || url;
    
    // Remove unsafe characters and create a hash-like filename
    const safeFilename = baseFilename
      .replace(/[^a-zA-Z0-9-_]/g, '_')
      .substring(0, 50); // Limit length
      
    // Add timestamp to ensure uniqueness
    const timestamp = Date.now();
    return `${safeFilename}_${timestamp}.jpg`;
  }

  /**
   * Download an image from a URL and save it locally
   */
  async downloadAndCacheImage(imageUrl: string, placeId?: string): Promise<string | null> {
    try {
      console.log(`[ImageProxy] Downloading image from: ${imageUrl.substring(0, 100)}...`);
      
      // Generate filename
      const filename = this.generateSafeFilename(imageUrl, placeId);
      const filePath = path.join(this.cacheDir, filename);
      
      // Check if already cached
      try {
        await fsAsync.access(filePath);
        console.log(`[ImageProxy] Using cached image: ${filename}`);
        return `/cached-images/${filename}`;
      } catch {
        // File doesn't exist, proceed with download
      }

      // Download the image
      const response = await fetch(imageUrl);
      if (!response.ok) {
        console.error(`[ImageProxy] Failed to download image: ${response.status} ${response.statusText}`);
        return null;
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      
      // Save to cache directory
      await fsAsync.writeFile(filePath, buffer);
      console.log(`[ImageProxy] Cached image: ${filename} (${buffer.length} bytes)`);
      
      // Return the public URL path
      return `/cached-images/${filename}`;
      
    } catch (error) {
      console.error(`[ImageProxy] Error downloading image from ${imageUrl}:`, error);
      return null;
    }
  }

  /**
   * Get a cached image by filename
   */
  async getCachedImage(filename: string): Promise<Buffer | null> {
    try {
      const filePath = path.join(this.cacheDir, filename);
      await fsAsync.access(filePath);
      return await fsAsync.readFile(filePath);
    } catch {
      return null;
    }
  }

  /**
   * Check if an image is cached
   */
  async isImageCached(filename: string): Promise<boolean> {
    try {
      const filePath = path.join(this.cacheDir, filename);
      await fsAsync.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Clean old cached images (optional maintenance)
   */
  async cleanOldCache(maxAgeMs = 7 * 24 * 60 * 60 * 1000): Promise<void> { // 7 days default
    try {
      const files = await fsAsync.readdir(this.cacheDir);
      const now = Date.now();
      
      for (const file of files) {
        const filePath = path.join(this.cacheDir, file);
        const stats = await fsAsync.stat(filePath);
        
        if (now - stats.mtime.getTime() > maxAgeMs) {
          await fsAsync.unlink(filePath);
          console.log(`[ImageProxy] Cleaned old cached image: ${file}`);
        }
      }
    } catch (error) {
      console.error('[ImageProxy] Error cleaning cache:', error);
    }
  }

  /**
   * Process Google Places photo URL and cache it locally
   */
  async processGooglePlacePhoto(photoUrl: string, placeId: string): Promise<string | null> {
    try {
      // Check if this is a Google Places photo URL
      if (!photoUrl.includes('maps.googleapis.com/maps/api/place/photo')) {
        console.log(`[ImageProxy] Not a Google Places photo URL, skipping: ${photoUrl.substring(0, 100)}...`);
        return photoUrl; // Return original URL for non-Google images
      }

      // Download and cache the image
      const cachedPath = await this.downloadAndCacheImage(photoUrl, placeId);
      
      if (cachedPath) {
        console.log(`[ImageProxy] Successfully proxied Google Places photo for place: ${placeId}`);
        return cachedPath;
      } else {
        console.warn(`[ImageProxy] Failed to proxy image for place: ${placeId}, falling back to original URL`);
        return photoUrl; // Fallback to original URL
      }
      
    } catch (error) {
      console.error(`[ImageProxy] Error processing Google Places photo for ${placeId}:`, error);
      return photoUrl; // Fallback to original URL
    }
  }

  /**
   * Batch process multiple images
   */
  async batchProcessImages(imageUrls: Array<{url: string, placeId: string}>): Promise<Array<{placeId: string, originalUrl: string, cachedUrl: string | null}>> {
    const results = [];
    
    for (const {url, placeId} of imageUrls) {
      const cachedUrl = await this.processGooglePlacePhoto(url, placeId);
      results.push({
        placeId,
        originalUrl: url,
        cachedUrl
      });
      
      // Add small delay to avoid overwhelming the system
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    return results;
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{totalFiles: number, totalSizeBytes: number}> {
    try {
      const files = await fsAsync.readdir(this.cacheDir);
      let totalSizeBytes = 0;
      
      for (const file of files) {
        const filePath = path.join(this.cacheDir, file);
        const stats = await fsAsync.stat(filePath);
        totalSizeBytes += stats.size;
      }
      
      return {
        totalFiles: files.length,
        totalSizeBytes
      };
    } catch (error) {
      console.error('[ImageProxy] Error getting cache stats:', error);
      return { totalFiles: 0, totalSizeBytes: 0 };
    }
  }
}