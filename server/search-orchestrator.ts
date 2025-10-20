import axios from 'axios';
import { ticketmasterAPI, TicketmasterEvent } from './ticketmaster-api';
import { UnifiedFlightSearch } from './unified-flight-search';
import { ExpediaService } from './expedia-service';
import { viatorService } from './viator-service';

interface SearchResult {
  title: string;
  url: string;
  description: string;
  date?: string;
  venue?: string;
  price?: string;
  source: string;
  confidence: number;
  retrievedAt: string;
}

interface SearchRequest {
  query: string;
  city?: string;
  category?: 'events' | 'concerts' | 'restaurants' | 'activities' | 'general' | 'flights' | 'hotels' | 'cars';
  dateRange?: {
    start?: string;
    end?: string;
  };
}

interface TravelSearchParams {
  origin?: string;
  destination?: string;
  departDate?: string;
  returnDate?: string;
  checkIn?: string;
  checkOut?: string;
  travelers?: number;
  rooms?: number;
}

interface SearchResponse {
  results: SearchResult[];
  totalResults: number;
  searchedAt: string;
  cached: boolean;
}

// In-memory cache for search results (6 hour TTL)
interface CacheEntry {
  data: SearchResponse;
  timestamp: number;
}

const searchCache = new Map<string, CacheEntry>();
const CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours in milliseconds

export class SearchOrchestrator {
  private braveApiKey: string;
  private baseUrl = 'https://api.search.brave.com/res/v1';

  constructor() {
    this.braveApiKey = process.env.BRAVE_SEARCH_API_KEY || '';
    if (!this.braveApiKey) {
      console.warn('⚠️ BRAVE_SEARCH_API_KEY not found in environment variables');
    }
  }

  private getCacheKey(request: SearchRequest): string {
    return JSON.stringify({
      query: request.query,
      city: request.city,
      category: request.category,
      dateRange: request.dateRange
    });
  }

  private getCachedResult(cacheKey: string): SearchResponse | null {
    const cached = searchCache.get(cacheKey);
    if (!cached) return null;

    const now = Date.now();
    if (now - cached.timestamp > CACHE_TTL) {
      searchCache.delete(cacheKey);
      return null;
    }

    console.log('✅ Returning cached search result');
    return { ...cached.data, cached: true };
  }

  private setCachedResult(cacheKey: string, response: SearchResponse): void {
    searchCache.set(cacheKey, {
      data: response,
      timestamp: Date.now()
    });
  }

  private cleanSearchQuery(query: string, category?: string): string {
    // Remove conversational prefixes
    let cleaned = query
      .replace(/^(hey|hi|hello)\s+(rachel|can you|could you|please)\s*/i, '')
      .replace(/^(can you|could you|please)\s+(check|find|search|look|see|tell me)\s+(to see|if|for|about)?\s*/i, '')
      .replace(/\s+(for me|please)$/i, '')
      .trim();

    // Fix common speech recognition errors for artist names
    cleaned = cleaned
      .replace(/\bali city\b/gi, 'Ali Sethi')
      .replace(/\bali said\b/gi, 'Ali Sethi')
      .replace(/\bali sithi\b/gi, 'Ali Sethi')
      .replace(/\belise\b/gi, 'Ali Sethi')  // Common misheard name
      .replace(/\beli said\b/gi, 'Ali Sethi')
      .replace(/\bpritham\b/gi, 'Pritam')
      .replace(/\bthe guy who (sang|played|performed|did)\s+(.+?)\s+(is|if|when)/gi, '$2'); // Extract song reference

    // Add category-specific optimizations
    if (category === 'events' || category === 'concerts') {
      // Ensure we have key event-related terms
      if (!cleaned.toLowerCase().includes('concert') && 
          !cleaned.toLowerCase().includes('show') && 
          !cleaned.toLowerCase().includes('performance') &&
          !cleaned.toLowerCase().includes('tour')) {
        cleaned = `${cleaned} concert`;
      }
    }

    return cleaned.trim();
  }

  async search(request: SearchRequest): Promise<SearchResponse> {
    console.log('🔍 Search Orchestrator Request:', request);

    // Check cache first
    const cacheKey = this.getCacheKey(request);
    const cachedResult = this.getCachedResult(cacheKey);
    if (cachedResult) {
      return cachedResult;
    }

    // Handle travel-specific searches
    if (request.category === 'flights') {
      const flightResults = await this.searchFlights(request.query);
      const response: SearchResponse = {
        results: flightResults,
        totalResults: flightResults.length,
        searchedAt: new Date().toISOString(),
        cached: false
      };
      this.setCachedResult(cacheKey, response);
      return response;
    }

    if (request.category === 'hotels') {
      const hotelResults = await this.searchHotels(request.query);
      const response: SearchResponse = {
        results: hotelResults,
        totalResults: hotelResults.length,
        searchedAt: new Date().toISOString(),
        cached: false
      };
      this.setCachedResult(cacheKey, response);
      return response;
    }

    if (request.category === 'cars') {
      const carResults = await this.searchCars(request.query);
      const response: SearchResponse = {
        results: carResults,
        totalResults: carResults.length,
        searchedAt: new Date().toISOString(),
        cached: false
      };
      this.setCachedResult(cacheKey, response);
      return response;
    }

    // Clean and optimize the search query
    let searchQuery = this.cleanSearchQuery(request.query, request.category);
    
    // Add location context
    if (request.city) {
      searchQuery = `${searchQuery} ${request.city}`;
    }

    // Add date context for time-sensitive queries
    const now = new Date();
    const today = now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    
    // Check if query mentions "today", "tonight", "this weekend"
    const lowerQuery = request.query.toLowerCase();
    let startDateTime: string | undefined;
    let endDateTime: string | undefined;

    if (lowerQuery.includes('today') || lowerQuery.includes('tonight')) {
      searchQuery = `${searchQuery} ${today}`;
      // Set Ticketmaster date range for today
      const startOfDay = new Date(now);
      startOfDay.setHours(0, 0, 0, 0);
      const endOfDay = new Date(now);
      endOfDay.setHours(23, 59, 59, 999);
      startDateTime = startOfDay.toISOString();
      endDateTime = endOfDay.toISOString();
    } else if (lowerQuery.includes('this weekend')) {
      searchQuery = `${searchQuery} weekend ${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
      // Set Ticketmaster date range for this weekend
      const daysUntilSaturday = (6 - now.getDay() + 7) % 7;
      const saturday = new Date(now);
      saturday.setDate(now.getDate() + daysUntilSaturday);
      saturday.setHours(0, 0, 0, 0);
      const sunday = new Date(saturday);
      sunday.setDate(saturday.getDate() + 1);
      sunday.setHours(23, 59, 59, 999);
      startDateTime = saturday.toISOString();
      endDateTime = sunday.toISOString();
    } else if (request.dateRange?.start) {
      const startDate = new Date(request.dateRange.start);
      searchQuery = `${searchQuery} ${startDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
      startDateTime = request.dateRange.start;
      endDateTime = request.dateRange.end;
    } else if (request.category === 'events' || request.category === 'concerts') {
      // For event queries without specific dates, include current month/year for relevance
      searchQuery = `${searchQuery} ${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
    }

    console.log('🔍 Original query:', request.query);
    console.log('🌐 Optimized Search Query:', searchQuery);

    // DUAL SEARCH STRATEGY: Run both Ticketmaster and Brave Search in parallel
    const results: SearchResult[] = [];

    try {
      // For activity queries, search Viator for tours/experiences
      if (request.category === 'activities') {
        const viatorResults = await this.searchActivitiesViator(request.query);
        results.push(...viatorResults);
      }

      // For event/concert queries, search Ticketmaster first (more accurate and real-time)
      if (request.category === 'events' || request.category === 'concerts') {
        try {
          // Extract ONLY the artist/event name for Ticketmaster (they're very picky!)
          let ticketmasterKeyword = searchQuery;
          
          // Aggressively remove ALL filler words - keep only names
          ticketmasterKeyword = ticketmasterKeyword
            .replace(/\b(is|are|can|you|find|search|look|check|for|about|in|at|the|a|an|if|when|where|who|what|tonight|today|this weekend|performing|playing)\b/gi, '')
            .replace(/\b(concert|show|performance|event|tour|date|schedule)\b/gi, '')
            .replace(/\b\d{4}\b/g, '') // Remove years
            .replace(/\b(january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(,?\s+\d{4})?\b/gi, '') // Dates
            .replace(/\b(san francisco|new york|los angeles|chicago|seattle|boston|SF|NYC|LA)\b/gi, '') // Cities
            .replace(/[,;!?]/g, '') // Remove punctuation
            .replace(/\s+/g, ' ') // Normalize whitespace
            .trim();

          // If we stripped everything, use just the main words from the original
          if (ticketmasterKeyword.length < 2) {
            // Extract proper nouns (capitalized words) from original query
            const words = request.query.split(/\s+/);
            const properNouns = words.filter(w => /^[A-Z][a-z]+/.test(w));
            if (properNouns.length > 0) {
              ticketmasterKeyword = properNouns.join(' ');
            }
          }

          // Try with date filter first
          let ticketmasterResults = await ticketmasterAPI.searchEvents({
            keyword: ticketmasterKeyword,
            city: request.city,
            stateCode: request.city?.toLowerCase().includes('san francisco') ? 'CA' : undefined,
            startDateTime,
            endDateTime,
            classificationName: 'music',
            size: 10
          });

          // If no results with date filter, try without date restrictions (broaden search)
          if (ticketmasterResults.events.length === 0 && ticketmasterKeyword) {
            console.log('🎫 No results with date filter, trying broader search...');
            ticketmasterResults = await ticketmasterAPI.searchEvents({
              keyword: ticketmasterKeyword,
              classificationName: 'music',
              size: 20
            });
          }

          console.log(`🎫 Ticketmaster: ${ticketmasterResults.events.length} events found`);

          // Convert Ticketmaster events to SearchResults
          for (const event of ticketmasterResults.events) {
            const venue = event._embedded?.venues?.[0];
            const venueName = venue 
              ? `${venue.name}, ${venue.city?.name || ''}`
              : 'Venue TBA';
            
            const priceInfo = event.priceRanges?.[0]
              ? `$${event.priceRanges[0].min}-$${event.priceRanges[0].max}`
              : undefined;

            const dateStr = event.dates.start.localDate;
            const timeStr = event.dates.start.localTime;
            const formattedDate = timeStr ? `${dateStr} at ${timeStr}` : dateStr;

            results.push({
              title: event.name,
              url: event.url,
              description: `${formattedDate} • ${venueName}${event.info ? ` • ${event.info}` : ''}`,
              date: formattedDate,
              venue: venueName,
              price: priceInfo,
              source: 'Ticketmaster',
              confidence: 0.95, // High confidence for official event data
              retrievedAt: new Date().toISOString()
            });
          }
        } catch (tmError) {
          console.error('⚠️ Ticketmaster search failed, continuing with Brave Search:', tmError);
        }
      }

      // Run Brave Search (for broader context and articles)
      if (this.braveApiKey) {
        try {
          const response = await axios.get(`${this.baseUrl}/web/search`, {
            headers: {
              'X-Subscription-Token': this.braveApiKey,
              'Accept': 'application/json',
              'Accept-Encoding': 'gzip'
            },
            params: {
              q: searchQuery,
              count: 20,
              country: 'us',
              search_lang: 'en',
              safesearch: 'moderate',
              // For time-sensitive queries like events, prefer recent results
              freshness: request.category === 'events' || request.category === 'concerts' ? 'pm' : undefined,
              text_decorations: true,
              spellcheck: true
            }
          });

          const data = response.data;
          console.log('✅ Brave Search API Response:', {
            resultsCount: data.web?.results?.length || 0,
            hasNews: !!data.news,
            hasLocations: !!data.locations
          });

          // Process web results
          if (data.web?.results) {
            for (const result of data.web.results.slice(0, 10)) {
              results.push({
                title: result.title || '',
                url: result.url || '',
                description: result.description || '',
                date: result.page_age || result.age || undefined,
                source: 'Brave Search - Web',
                confidence: 0.8,
                retrievedAt: new Date().toISOString()
              });
            }
          }

          // Process news results (often have event information)
          if (data.news?.results) {
            for (const result of data.news.results.slice(0, 5)) {
              results.push({
                title: result.title || '',
                url: result.url || '',
                description: result.description || '',
                date: result.age || result.breaking ? 'Recent' : undefined,
                source: 'Brave Search - News',
                confidence: 0.9,
                retrievedAt: new Date().toISOString()
              });
            }
          }

          // Process location results (for local events/venues)
          if (data.locations?.results) {
            for (const result of data.locations.results.slice(0, 3)) {
              results.push({
                title: result.title || '',
                url: result.url || '',
                description: result.description || result.address || '',
                venue: result.address,
                source: 'Brave Search - Local',
                confidence: 0.85,
                retrievedAt: new Date().toISOString()
              });
            }
          }
        } catch (braveError: any) {
          console.error('⚠️ Brave Search failed:', braveError.message);
        }
      }

      // Prepare final response
      const searchResponse: SearchResponse = {
        results,
        totalResults: results.length,
        searchedAt: new Date().toISOString(),
        cached: false
      };

      console.log(`📊 Combined Results: ${results.length} total (Ticketmaster + Brave Search)`);

      // Cache the result
      this.setCachedResult(cacheKey, searchResponse);

      return searchResponse;

    } catch (error: any) {
      console.error('❌ Search Orchestrator Error:', error.message);
      
      // Return empty results instead of throwing
      return {
        results: [],
        totalResults: 0,
        searchedAt: new Date().toISOString(),
        cached: false
      };
    }
  }

  // Parse natural language travel queries
  private parseTravelQuery(query: string): TravelSearchParams {
    const lowerQuery = query.toLowerCase();
    const params: TravelSearchParams = {
      travelers: 1,
      rooms: 1
    };

    // Temporal keywords that mark the end of location extraction
    const months = 'january|february|march|april|may|june|july|august|september|october|november|december';
    // Include all temporal patterns: "on June 1", "in April", "in April 2025", "tomorrow", etc.
    const temporalKeywords = `(?:tomorrow|today|tonight|next\\s+week|next\\s+month|on\\s+(?:${months}\\s+\\d{1,2}(?:st|nd|rd|th)?)?|in\\s+(?:${months}(?:\\s+\\d{4})?)|from\\s+(?:${months}|\\d)|returning|\\d{1,2}/\\d)`;

    // Extract origin and destination from "from X to Y" pattern (only if NOT a date range)
    // Include all temporal guards: "on", "in <Month>", "from", "tomorrow", etc.
    const fromToMatch = lowerQuery.match(new RegExp(`from\\s+([a-z\\s]+?)\\s+to\\s+([a-z\\s]+?)(?:\\s+(?:on|in|from|returning|tomorrow|today|next|${months}|\\d)|\\s*$)`, 'i'));
    if (fromToMatch) {
      const origin = fromToMatch[1].trim();
      const destination = fromToMatch[2].trim();
      
      // Check if this is actually a date range (origin starts with month or number)
      const isDateRange = new RegExp(`^(${months}|\\d)`, 'i').test(origin);
      
      if (!isDateRange) {
        params.origin = origin;
        params.destination = destination;
      }
    }

    // Alternative: "flights to Paris" or "hotels in Tokyo" - STOP at temporal keywords
    if (!params.destination) {
      const toMatch = lowerQuery.match(new RegExp(`(?:to|in)\\s+([a-z\\s]+?)(?:\\s+${temporalKeywords}|\\s+for\\s+\\d|\\s*$)`, 'i'));
      if (toMatch) {
        params.destination = toMatch[1].trim();
      }
    }

    // Extract location from "car rental in X" or "rental in X" patterns
    if (!params.destination && !params.origin) {
      const rentalMatch = lowerQuery.match(new RegExp(`(?:rental|rent|hire).*?\\s+(?:in|at)\\s+([a-z\\s]+?)(?:\\s+${temporalKeywords}|\\s*$)`, 'i'));
      if (rentalMatch) {
        params.origin = rentalMatch[1].trim();
        params.destination = rentalMatch[1].trim(); // Same location for pickup/dropoff
      }
    }

    // Extract dates
    const today = new Date();
    
    // Check for relative dates
    if (lowerQuery.includes('tomorrow')) {
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      params.departDate = tomorrow.toISOString().split('T')[0];
    } else if (lowerQuery.includes('next week')) {
      const nextWeek = new Date(today);
      nextWeek.setDate(today.getDate() + 7);
      params.departDate = nextWeek.toISOString().split('T')[0];
    } else if (lowerQuery.includes('next month')) {
      const nextMonth = new Date(today);
      nextMonth.setMonth(today.getMonth() + 1);
      params.departDate = nextMonth.toISOString().split('T')[0];
    }
    
    // Check for explicit month/day patterns
    const monthDayMatch = lowerQuery.match(/on\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{4}))?/i);
    if (monthDayMatch) {
      const months: Record<string, number> = {
        january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
        july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
      };
      const month = months[monthDayMatch[1].toLowerCase()];
      const day = parseInt(monthDayMatch[2]);
      const year = monthDayMatch[3] ? parseInt(monthDayMatch[3]) : today.getFullYear();
      
      const date = new Date(year, month, day);
      params.departDate = date.toISOString().split('T')[0];
    }
    
    // Check for spelled-out date range: "from June 1 to June 5"
    const spelledDateRangeMatch = lowerQuery.match(/from\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?\s+to\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})(?:st|nd|rd|th)?/i);
    if (spelledDateRangeMatch) {
      const months: Record<string, number> = {
        january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
        july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
      };
      
      const startMonth = months[spelledDateRangeMatch[1].toLowerCase()];
      const startDay = parseInt(spelledDateRangeMatch[2]);
      const startYear = today.getFullYear();
      params.departDate = new Date(startYear, startMonth, startDay).toISOString().split('T')[0];
      
      const endMonth = months[spelledDateRangeMatch[3].toLowerCase()];
      const endDay = parseInt(spelledDateRangeMatch[4]);
      const endYear = today.getFullYear();
      params.returnDate = new Date(endYear, endMonth, endDay).toISOString().split('T')[0];
    }
    // Check for numeric date range: "from 5/20 to 5/25"
    else {
      const dateRangeMatch = lowerQuery.match(/from\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s+to\s+(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)/i);
      if (dateRangeMatch) {
      // Parse start date
      const startParts = dateRangeMatch[1].split('/');
      const startMonth = parseInt(startParts[0]) - 1;
      const startDay = parseInt(startParts[1]);
      const startYear = startParts[2] ? 
        (startParts[2].length === 2 ? 2000 + parseInt(startParts[2]) : parseInt(startParts[2])) : 
        today.getFullYear();
      params.departDate = new Date(startYear, startMonth, startDay).toISOString().split('T')[0];
      
      // Parse end date
      const endParts = dateRangeMatch[2].split('/');
      const endMonth = parseInt(endParts[0]) - 1;
      const endDay = parseInt(endParts[1]);
      const endYear = endParts[2] ? 
        (endParts[2].length === 2 ? 2000 + parseInt(endParts[2]) : parseInt(endParts[2])) : 
        today.getFullYear();
      params.returnDate = new Date(endYear, endMonth, endDay).toISOString().split('T')[0];
      } 
      // Check for single MM/DD/YYYY or MM/DD format (if no range found)
      else {
        const slashDateMatch = lowerQuery.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
        if (slashDateMatch) {
          const month = parseInt(slashDateMatch[1]) - 1; // 0-indexed
          const day = parseInt(slashDateMatch[2]);
          const year = slashDateMatch[3] ? 
            (slashDateMatch[3].length === 2 ? 2000 + parseInt(slashDateMatch[3]) : parseInt(slashDateMatch[3])) : 
            today.getFullYear();
          
          const date = new Date(year, month, day);
          params.departDate = date.toISOString().split('T')[0];
        }
      }
    }
    
    // Extract return date (for round trips)
    const returnMatch = lowerQuery.match(/return(?:ing)?\s+on\s+(january|february|march|april|may|june|july|august|september|october|november|december)\s+(\d{1,2})/i);
    if (returnMatch) {
      const months: Record<string, number> = {
        january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
        july: 6, august: 7, september: 8, october: 9, november: 10, december: 11
      };
      const month = months[returnMatch[1].toLowerCase()];
      const day = parseInt(returnMatch[2]);
      const year = today.getFullYear();
      
      const date = new Date(year, month, day);
      params.returnDate = date.toISOString().split('T')[0];
    }
    
    // For hotel searches, extract check-in/check-out
    if (lowerQuery.includes('hotel') || lowerQuery.includes('stay')) {
      if (params.departDate) {
        params.checkIn = params.departDate;
      }
      if (params.returnDate) {
        params.checkOut = params.returnDate;
      }
      // If no return/checkout, default to 2 nights
      if (params.checkIn && !params.checkOut) {
        const checkInDate = new Date(params.checkIn);
        checkInDate.setDate(checkInDate.getDate() + 2);
        params.checkOut = checkInDate.toISOString().split('T')[0];
      }
    }

    // Extract traveler count
    const travelerMatch = lowerQuery.match(/(\d+)\s+(?:people|travelers|passengers|guests)/i);
    if (travelerMatch) {
      params.travelers = parseInt(travelerMatch[1]);
      params.rooms = Math.ceil(params.travelers / 2); // Estimate rooms
    }

    return params;
  }

  // Map city/airport names to IATA codes
  private async resolveIATACode(location: string): Promise<string | null> {
    // Common city-to-IATA mappings
    const iataMap: Record<string, string> = {
      'new york': 'JFK',
      'nyc': 'JFK',
      'los angeles': 'LAX',
      'la': 'LAX',
      'san francisco': 'SFO',
      'sf': 'SFO',
      'chicago': 'ORD',
      'boston': 'BOS',
      'miami': 'MIA',
      'seattle': 'SEA',
      'atlanta': 'ATL',
      'dallas': 'DFW',
      'houston': 'IAH',
      'washington': 'DCA',
      'dc': 'DCA',
      'denver': 'DEN',
      'las vegas': 'LAS',
      'vegas': 'LAS',
      'orlando': 'MCO',
      'phoenix': 'PHX',
      'paris': 'CDG',
      'london': 'LHR',
      'tokyo': 'NRT',
      'dubai': 'DXB',
      'singapore': 'SIN',
      'hong kong': 'HKG',
      'sydney': 'SYD',
      'toronto': 'YYZ',
      'vancouver': 'YVR',
      'mexico city': 'MEX',
      'barcelona': 'BCN',
      'madrid': 'MAD',
      'rome': 'FCO',
      'milan': 'MXP',
      'amsterdam': 'AMS',
      'frankfurt': 'FRA',
      'munich': 'MUC',
      'zurich': 'ZRH',
      'vienna': 'VIE',
      'istanbul': 'IST',
      'cairo': 'CAI',
      'johannesburg': 'JNB',
      'sao paulo': 'GRU',
      'rio': 'GIG',
      'buenos aires': 'EZE',
      'delhi': 'DEL',
      'mumbai': 'BOM',
      'bangkok': 'BKK',
      'seoul': 'ICN',
      'beijing': 'PEK',
      'shanghai': 'PVG'
    };

    const normalized = location.toLowerCase().trim();
    
    // Check if it's already a valid IATA code (3 letters uppercase)
    if (/^[A-Z]{3}$/.test(location.toUpperCase())) {
      return location.toUpperCase();
    }

    // Check mapping
    if (iataMap[normalized]) {
      return iataMap[normalized];
    }

    // If no match found, return first 3 letters as fallback (will likely fail but at least try)
    console.warn(`⚠️ Could not resolve IATA code for "${location}", using fallback`);
    return location.toUpperCase().substring(0, 3);
  }

  // Search for flights using natural language
  async searchFlights(query: string): Promise<SearchResult[]> {
    const params = this.parseTravelQuery(query);
    const results: SearchResult[] = [];

    if (!params.origin || !params.destination) {
      return results;
    }

    try {
      // Resolve IATA codes
      const originCode = await this.resolveIATACode(params.origin);
      const destCode = await this.resolveIATACode(params.destination);

      if (!originCode || !destCode) {
        console.error('Could not resolve IATA codes');
        return results;
      }

      const unifiedSearch = new UnifiedFlightSearch();
      const flightResults = await unifiedSearch.searchFlights({
        origin: originCode,
        destination: destCode,
        departureDate: params.departDate || new Date().toISOString().split('T')[0],
        returnDate: params.returnDate,
        adults: params.travelers || 1
      });

      if (flightResults.flights && flightResults.flights.length > 0) {
        for (const flight of flightResults.flights.slice(0, 10)) {
          results.push({
            title: `${flight.airline} - ${flight.origin} to ${flight.destination}`,
            url: flight.bookingUrl || '',
            description: `${flight.duration} • ${flight.stops === 0 ? 'Nonstop' : `${flight.stops} stop(s)`} • Departs ${flight.departureTime}`,
            price: flight.price ? `$${flight.price}` : undefined,
            source: `Flight Search - ${flightResults.source}`,
            confidence: 0.95,
            retrievedAt: new Date().toISOString()
          });
        }
      }
    } catch (error) {
      console.error('Flight search error:', error);
    }

    return results;
  }

  // Search for hotels using natural language
  async searchHotels(query: string): Promise<SearchResult[]> {
    const params = this.parseTravelQuery(query);
    const results: SearchResult[] = [];
    const expediaService = new ExpediaService();

    if (!params.destination) {
      return results;
    }

    try {
      const today = new Date();
      const checkIn = params.checkIn || params.departDate || new Date(today.setDate(today.getDate() + 7)).toISOString().split('T')[0];
      const checkOut = params.checkOut || params.returnDate || new Date(today.setDate(today.getDate() + 2)).toISOString().split('T')[0];

      const hotels = await expediaService.searchHotels({
        destination: params.destination,
        checkIn,
        checkOut,
        rooms: params.rooms || 1,
        guests: params.travelers || 1
      });

      for (const hotel of hotels.slice(0, 10)) {
        results.push({
          title: hotel.name,
          url: hotel.deepLink,
          description: `${hotel.rating}-star • ${hotel.reviewScore}/10 rating • ${hotel.amenities.slice(0, 3).join(', ')}`,
          price: hotel.price ? `$${hotel.price}` : undefined,
          source: 'Hotel Search - Expedia',
          confidence: 0.9,
          retrievedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Hotel search error:', error);
    }

    return results;
  }

  // Search for car rentals using natural language
  async searchCars(query: string): Promise<SearchResult[]> {
    const params = this.parseTravelQuery(query);
    const results: SearchResult[] = [];
    const expediaService = new ExpediaService();

    if (!params.destination && !params.origin) {
      return results;
    }

    try {
      const location = params.destination || params.origin || '';
      const today = new Date();
      const pickupDate = params.departDate || new Date(today.setDate(today.getDate() + 7)).toISOString().split('T')[0];
      const dropoffDate = params.returnDate || new Date(today.setDate(today.getDate() + 2)).toISOString().split('T')[0];

      const cars = await expediaService.searchCars({
        pickupLocation: location,
        dropoffLocation: location,
        pickupDate,
        dropoffDate,
        pickupTime: '10:00',
        dropoffTime: '10:00'
      });

      for (const car of cars.slice(0, 10)) {
        results.push({
          title: car.name,
          url: car.deepLink,
          description: car.description,
          price: car.price ? `$${car.price}` : undefined,
          source: 'Car Rental - Expedia',
          confidence: 0.9,
          retrievedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Car rental search error:', error);
    }

    return results;
  }

  // Search for activities using natural language
  async searchActivitiesViator(query: string): Promise<SearchResult[]> {
    const params = this.parseTravelQuery(query);
    const results: SearchResult[] = [];

    if (!params.destination) {
      return results;
    }

    try {
      const activities = await viatorService.searchActivities({
        destination: params.destination,
        date: params.departDate,
        travelers: params.travelers
      });

      for (const activity of activities.slice(0, 10)) {
        results.push({
          title: activity.name,
          url: activity.bookingUrl,
          description: `${activity.duration} • ${activity.rating}/5 rating (${activity.reviewCount} reviews)`,
          price: activity.price ? `$${activity.price}` : undefined,
          source: 'Activities - Viator',
          confidence: 0.9,
          retrievedAt: new Date().toISOString()
        });
      }
    } catch (error) {
      console.error('Viator activity search error:', error);
    }

    return results;
  }

  // Helper method to detect if a query needs real-time search
  static shouldSearch(query: string): { needsSearch: boolean; category?: string } {
    const lowerQuery = query.toLowerCase();
    
    // Flight keywords
    const flightKeywords = [
      'flight', 'fly', 'flying', 'airplane', 'plane', 'airfare', 'airline'
    ];
    
    // Hotel keywords
    const hotelKeywords = [
      'hotel', 'stay', 'accommodation', 'lodging', 'resort', 'check in', 'book a room'
    ];
    
    // Car rental keywords
    const carKeywords = [
      'car rental', 'rent a car', 'hire a car', 'rental car', 'vehicle rental'
    ];
    
    // Activity keywords - CHECK FIRST (tours, sightseeing, etc.)
    const activityKeywords = [
      'activity', 'activities', 'things to do', 'attractions', 'visit', 'see', 'explore', 
      'tour', 'tours', 'sightseeing', 'excursion', 'day trip', 'guided tour', 'city tour',
      'what to do', 'what can i do', 'what should i do', 'places to visit', 'must see'
    ];
    
    // Event/Concert keywords - concerts, shows, live performances
    const eventKeywords = [
      'concert', 'show', 'performance', 'event', 'happening', 'festival',
      'live music', 'playing', 'performing', 'coming to', 'schedule',
      'when is', 'what time', 'tickets', 'venue', 'program', 'concert tour', 'world tour'
    ];
    
    // Restaurant/Food keywords
    const restaurantKeywords = [
      'restaurant', 'eat', 'food', 'dining', 'cafe', 'bar', 'brunch', 'lunch', 'dinner'
    ];

    // Check for flight queries
    if (flightKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'flights' };
    }

    // Check for hotel queries
    if (hotelKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'hotels' };
    }

    // Check for car rental queries
    if (carKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'cars' };
    }

    // Check for activity queries FIRST (before events, since "tour" can mean both)
    if (activityKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'activities' };
    }

    // Check for event/concert queries
    if (eventKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'events' };
    }

    // Check for restaurant queries
    if (restaurantKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'restaurants' };
    }

    return { needsSearch: false };
  }
}

export const searchOrchestrator = new SearchOrchestrator();
