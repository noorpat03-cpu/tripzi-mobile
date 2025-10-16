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
  source: 'amadeus' | 'custom-scraper' | 'oxylabs' | 'cached' | 'combined' | 'none';
  cached?: boolean;
  error?: string;
  amadeusError?: 'quota' | 'transient' | 'none';
  customScraperError?: 'browser' | 'parse' | 'none';
  oxylabsError?: 'quota' | 'auth' | 'parse' | 'none';
  sourcesUsed?: string[];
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
    let amadeusFlights: any[] = [];
    const MULTI_SOURCE_THRESHOLD = 5; // If Amadeus returns < 5 flights, also try scraper
    
    try {
      console.log('[Unified Search] Trying Amadeus (primary)...');
      const flights = await this.amadeusService.searchFlights(params);
      
      if (flights && flights.length > 0) {
        console.log(`[Unified Search] ✓ Amadeus returned ${flights.length} flights`);
        // Add source field to Amadeus flights
        amadeusFlights = flights.map(flight => ({ ...flight, source: 'amadeus' }));
        
        // If Amadeus returns enough flights (≥5), use them directly
        if (flights.length >= MULTI_SOURCE_THRESHOLD) {
          this.saveToCache(cacheKey, amadeusFlights);
          return { flights: amadeusFlights, source: 'amadeus', amadeusError: 'none' };
        }
        
        // If < 5 flights, also try scraper to get more options
        console.log(`[Unified Search] ⚠️ Amadeus returned only ${flights.length} flights (< ${MULTI_SOURCE_THRESHOLD}), also trying Custom Scraper for more options...`);
        amadeusErrorType = 'none'; // Not an error, just limited results
      } else {
        console.log('[Unified Search] Amadeus returned no results, trying fallback...');
        amadeusErrorType = 'transient'; // No results = transient
      }
    } catch (error: any) {
      console.warn('[Unified Search] Amadeus failed:', error.message);
      
      // Differentiate quota errors from transient failures
      if (error.message?.includes('limit') || error.message?.includes('exceeded')) {
        amadeusErrorType = 'quota';
        console.log('[Unified Search] ⚠️ Amadeus quota exceeded, switching to Custom Scraper...');
      } else {
        amadeusErrorType = 'transient';
        console.log('[Unified Search] ⚠️ Amadeus transient error, trying Custom Scraper...');
      }
    }

    // Try Custom Scraper (ZERO cost, unlimited) - either as fallback or to supplement Amadeus
    let customScraperErrorType: 'browser' | 'parse' | 'none' = 'none';
    let scraperFlights: any[] = [];
    
    try {
      const scraperPurpose = amadeusFlights.length > 0 && amadeusFlights.length < MULTI_SOURCE_THRESHOLD 
        ? 'supplementing Amadeus' 
        : 'secondary, zero-cost';
      console.log(`[Unified Search] Trying Custom Scraper (${scraperPurpose})...`);
      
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
        scraperFlights = FlightDataTransformer.transformToAmadeusFormat(scrapedFlights, searchYear);
        
        console.log(`[Unified Search] ✓ Custom Scraper returned ${scraperFlights.length} flights`);
        
        // If we have both Amadeus and Scraper results, combine them
        if (amadeusFlights.length > 0 && scraperFlights.length > 0) {
          const combinedFlights = this.combineAndDeduplicateFlights(amadeusFlights, scraperFlights);
          console.log(`[Unified Search] ✓ Combined results: ${amadeusFlights.length} (Amadeus) + ${scraperFlights.length} (Scraper) = ${combinedFlights.length} unique flights`);
          
          this.saveToCache(cacheKey, combinedFlights);
          return { 
            flights: combinedFlights, 
            source: 'combined', 
            amadeusError: 'none',
            customScraperError: 'none',
            sourcesUsed: ['amadeus', 'custom-scraper']
          };
        }
        
        // If only scraper has results, use them
        this.saveToCache(cacheKey, scraperFlights);
        return { flights: scraperFlights, source: 'custom-scraper', amadeusError: amadeusErrorType, customScraperError: 'none' };
      }
      
      console.warn('[Unified Search] ⚠️ Custom Scraper returned 0 flights');
      customScraperErrorType = 'parse';
      
      // If Amadeus had results but scraper failed, use Amadeus results
      if (amadeusFlights.length > 0) {
        console.log(`[Unified Search] ✓ Falling back to ${amadeusFlights.length} Amadeus flights`);
        this.saveToCache(cacheKey, amadeusFlights);
        return { 
          flights: amadeusFlights, 
          source: 'amadeus', 
          amadeusError: 'none',
          customScraperError: customScraperErrorType
        };
      }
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
      
      // If Amadeus had results but scraper errored, use Amadeus results
      if (amadeusFlights.length > 0) {
        console.log(`[Unified Search] ✓ Falling back to ${amadeusFlights.length} Amadeus flights`);
        this.saveToCache(cacheKey, amadeusFlights);
        return { 
          flights: amadeusFlights, 
          source: 'amadeus', 
          amadeusError: 'none',
          customScraperError: customScraperErrorType
        };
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

  private combineAndDeduplicateFlights(amadeusFlights: any[], scraperFlights: any[]): any[] {
    // Create a map to track unique flights
    const flightMap = new Map<string, any>();
    
    // Add Amadeus flights first (they have actual pricing)
    for (const flight of amadeusFlights) {
      const key = this.getFlightKey(flight);
      flightMap.set(key, flight);
    }
    
    // Add scraper flights only if not duplicate
    for (const flight of scraperFlights) {
      const key = this.getFlightKey(flight);
      if (!flightMap.has(key)) {
        flightMap.set(key, flight);
      }
    }
    
    // Convert map back to array and sort by price
    const combinedFlights = Array.from(flightMap.values());
    return combinedFlights.sort((a, b) => {
      const priceA = parseFloat(a.price?.total || a.price || '999999');
      const priceB = parseFloat(b.price?.total || b.price || '999999');
      return priceA - priceB;
    });
  }

  private getFlightKey(flight: any): string {
    // Create a unique key based on flight details
    const departure = flight.itineraries?.[0]?.segments?.[0]?.departure;
    const arrival = flight.itineraries?.[0]?.segments?.[flight.itineraries[0].segments.length - 1]?.arrival;
    const carrierCode = flight.validatingAirlineCodes?.[0] || flight.carrierCode || 'XX';
    
    // Use departure time, arrival time, and carrier to identify unique flights
    const departureTime = departure?.at || '';
    const arrivalTime = arrival?.at || '';
    
    return `${carrierCode}-${departureTime}-${arrivalTime}`;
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
