import { AmadeusService } from './amadeus-service';
import { OxylabsService } from './oxylabs-service';
import { getCustomScraper } from './custom-scraper-service';
import { FlightDataTransformer } from './flight-data-transformer';

interface FlightSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  adults: number;
  returnDate?: string;
}

interface FlightSearchResult {
  flights: any[];
  source: 'amadeus' | 'custom-scraper' | 'oxylabs' | 'cached' | 'none';
  cached?: boolean;
  error?: string;
  amadeusError?: 'quota' | 'transient' | 'none';
  customScraperError?: 'browser' | 'parse' | 'none';
  oxylabsError?: 'quota' | 'auth' | 'parse' | 'none';
}

export class UnifiedFlightSearch {
  private amadeusService: AmadeusService;
  private oxylabsService: OxylabsService;
  private customScraper = getCustomScraper();
  private cache: Map<string, { flights: any[]; timestamp: number }> = new Map();
  private readonly CACHE_DURATION = 30 * 60 * 1000; // 30 minutes

  constructor() {
    this.amadeusService = new AmadeusService();
    this.oxylabsService = new OxylabsService();
  }

  async searchFlights(params: FlightSearchParams): Promise<FlightSearchResult> {
    const cacheKey = this.getCacheKey(params);
    
    // Check cache first
    const cached = this.getFromCache(cacheKey);
    if (cached) {
      console.log('[Unified Search] ✓ Returning cached results');
      return { flights: cached, source: 'cached', cached: true };
    }

    // Try Amadeus first (primary, cheaper)
    let amadeusErrorType: 'quota' | 'transient' | 'none' = 'none';
    
    try {
      console.log('[Unified Search] Trying Amadeus (primary)...');
      const flights = await this.amadeusService.searchFlights(params);
      
      if (flights && flights.length > 0) {
        console.log(`[Unified Search] ✓ Amadeus returned ${flights.length} flights`);
        this.saveToCache(cacheKey, flights);
        return { flights, source: 'amadeus', amadeusError: 'none' };
      }
      
      console.log('[Unified Search] Amadeus returned no results, trying fallback...');
      amadeusErrorType = 'transient'; // No results = transient
    } catch (error: any) {
      console.warn('[Unified Search] Amadeus failed:', error.message);
      
      // Differentiate quota errors from transient failures
      if (error.message?.includes('limit') || error.message?.includes('exceeded')) {
        amadeusErrorType = 'quota';
        console.log('[Unified Search] ⚠️ Amadeus quota exceeded, switching to Oxylabs...');
      } else {
        amadeusErrorType = 'transient';
        console.log('[Unified Search] ⚠️ Amadeus transient error, trying Oxylabs...');
      }
    }

    // Fallback to Custom Scraper (ZERO cost, unlimited)
    let customScraperErrorType: 'browser' | 'parse' | 'none' = 'none';
    
    try {
      console.log('[Unified Search] Trying Custom Scraper (secondary, zero-cost)...');
      const scrapedFlights = await this.customScraper.scrapeGoogleFlights({
        origin: params.originLocationCode,
        destination: params.destinationLocationCode,
        departureDate: params.departureDate,
        returnDate: params.returnDate,
        adults: params.adults
      });
      
      if (scrapedFlights && scrapedFlights.length > 0) {
        // Transform to Amadeus format
        const searchYear = FlightDataTransformer.extractSearchYear(params.departureDate);
        const flights = FlightDataTransformer.transformToAmadeusFormat(scrapedFlights, searchYear);
        
        console.log(`[Unified Search] ✓ Custom Scraper returned ${flights.length} flights`);
        this.saveToCache(cacheKey, flights);
        return { flights, source: 'custom-scraper', amadeusError: amadeusErrorType, customScraperError: 'none' };
      }
      
      console.warn('[Unified Search] ⚠️ Custom Scraper returned 0 flights');
      customScraperErrorType = 'parse';
    } catch (error: any) {
      console.error('[Unified Search] Custom Scraper failed:', error.message);
      
      // Categorize scraper errors
      if (error.message?.includes('browser') || error.message?.includes('Browser')) {
        customScraperErrorType = 'browser';
        console.error('[Unified Search] ❌ Custom Scraper browser error');
      } else {
        customScraperErrorType = 'parse';
        console.error('[Unified Search] ❌ Custom Scraper parsing failed');
      }
    }

    // Tertiary fallback to Oxylabs
    let oxylabsErrorType: 'quota' | 'auth' | 'parse' | 'none' = 'none';
    
    try {
      console.log('[Unified Search] Trying Oxylabs (tertiary)...');
      const flights = await this.oxylabsService.searchFlights(params);
      
      if (flights && flights.length > 0) {
        console.log(`[Unified Search] ✓ Oxylabs returned ${flights.length} flights`);
        this.saveToCache(cacheKey, flights);
        return { flights, source: 'oxylabs', amadeusError: amadeusErrorType, customScraperError: customScraperErrorType, oxylabsError: 'none' };
      }
      
      // If Oxylabs returns 0 flights, it's a parsing issue (couldn't extract data)
      console.warn('[Unified Search] ⚠️ Oxylabs parsing returned 0 flights');
      oxylabsErrorType = 'parse';
    } catch (error: any) {
      console.error('[Unified Search] Oxylabs failed:', error.message);
      
      // Categorize Oxylabs errors
      if (error.code === 'QUOTA_EXCEEDED') {
        oxylabsErrorType = 'quota';
        console.error('[Unified Search] ❌ Oxylabs quota exceeded');
      } else if (error.code === 'AUTH_FAILED') {
        oxylabsErrorType = 'auth';
        console.error('[Unified Search] ❌ Oxylabs authentication failed');
      } else {
        oxylabsErrorType = 'parse';
        console.error('[Unified Search] ❌ Oxylabs search/parse failed');
      }
    }

    // If all three failed, check cache again (even if expired)
    const expiredCache = this.cache.get(cacheKey);
    if (expiredCache) {
      console.log('[Unified Search] ⚠️ Returning expired cache as last resort');
      return { 
        flights: expiredCache.flights, 
        source: 'cached', 
        cached: true,
        amadeusError: amadeusErrorType,
        customScraperError: customScraperErrorType,
        oxylabsError: oxylabsErrorType,
        error: 'All sources failed, returning stale cache'
      };
    }

    console.error('[Unified Search] ❌ All sources failed, no cached data available');
    return { 
      flights: [], 
      source: 'none',
      amadeusError: amadeusErrorType,
      customScraperError: customScraperErrorType,
      oxylabsError: oxylabsErrorType,
      error: `Amadeus: ${amadeusErrorType}, Custom: ${customScraperErrorType}, Oxylabs: ${oxylabsErrorType}`
    };
  }

  private getCacheKey(params: FlightSearchParams): string {
    return `${params.originLocationCode}-${params.destinationLocationCode}-${params.departureDate}-${params.returnDate || 'oneway'}-${params.adults}`;
  }

  private getFromCache(key: string): any[] | null {
    const cached = this.cache.get(key);
    if (!cached) return null;
    
    const age = Date.now() - cached.timestamp;
    if (age > this.CACHE_DURATION) {
      console.log(`[Unified Search] Cache expired (${Math.round(age / 60000)} minutes old)`);
      return null;
    }
    
    return cached.flights;
  }

  private saveToCache(key: string, flights: any[]): void {
    this.cache.set(key, {
      flights,
      timestamp: Date.now()
    });
    
    // Clean up old cache entries (keep last 100)
    if (this.cache.size > 100) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
  }

  async testAllServices(): Promise<{
    amadeus: boolean;
    customScraper: boolean;
    oxylabs: boolean;
  }> {
    console.log('[Unified Search] Testing all flight search services...');
    
    const results = {
      amadeus: false,
      customScraper: false,
      oxylabs: false
    };

    // Test Amadeus
    try {
      await this.amadeusService.getAccessToken();
      results.amadeus = true;
      console.log('[Unified Search] ✓ Amadeus connection OK');
    } catch (error) {
      console.error('[Unified Search] ✗ Amadeus connection failed');
    }

    // Test Custom Scraper
    try {
      const status = await this.customScraper.getHealthStatus();
      results.customScraper = status.healthy;
      console.log('[Unified Search] ✓ Custom Scraper connection OK');
    } catch (error) {
      console.error('[Unified Search] ✗ Custom Scraper connection failed');
    }

    // Test Oxylabs
    try {
      results.oxylabs = await this.oxylabsService.testConnection();
    } catch (error) {
      console.error('[Unified Search] ✗ Oxylabs connection failed');
    }

    return results;
  }

  clearCache(): void {
    this.cache.clear();
    console.log('[Unified Search] Cache cleared');
  }
}
