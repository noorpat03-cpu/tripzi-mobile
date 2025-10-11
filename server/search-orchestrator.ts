import axios from 'axios';
import { ticketmasterAPI, TicketmasterEvent } from './ticketmaster-api';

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
  category?: 'events' | 'concerts' | 'restaurants' | 'activities' | 'general';
  dateRange?: {
    start?: string;
    end?: string;
  };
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

  // Helper method to detect if a query needs real-time search
  static shouldSearch(query: string): { needsSearch: boolean; category?: string } {
    const lowerQuery = query.toLowerCase();
    
    // Event/Concert keywords
    const eventKeywords = [
      'concert', 'show', 'performance', 'event', 'happening', 'festival',
      'tour', 'live', 'playing', 'performing', 'coming to', 'schedule',
      'when is', 'what time', 'tickets', 'venue', 'program', 'find', 'search for'
    ];
    
    // Restaurant/Activity keywords
    const restaurantKeywords = [
      'restaurant', 'eat', 'food', 'dining', 'cafe', 'bar', 'brunch', 'lunch', 'dinner'
    ];
    
    const activityKeywords = [
      'activity', 'activities', 'things to do', 'attractions', 'visit', 'see', 'explore'
    ];

    // Check for event/concert queries
    if (eventKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'events' };
    }

    // Check for restaurant queries
    if (restaurantKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'restaurants' };
    }

    // Check for activity queries
    if (activityKeywords.some(keyword => lowerQuery.includes(keyword))) {
      return { needsSearch: true, category: 'activities' };
    }

    return { needsSearch: false };
  }
}

export const searchOrchestrator = new SearchOrchestrator();
