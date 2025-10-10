import axios from 'axios';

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

    if (!this.braveApiKey) {
      throw new Error('BRAVE_SEARCH_API_KEY is not configured');
    }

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
    if (lowerQuery.includes('today') || lowerQuery.includes('tonight')) {
      searchQuery = `${searchQuery} ${today}`;
    } else if (lowerQuery.includes('this weekend')) {
      searchQuery = `${searchQuery} weekend ${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
    } else if (request.dateRange?.start) {
      const startDate = new Date(request.dateRange.start);
      searchQuery = `${searchQuery} ${startDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
    } else if (request.category === 'events' || request.category === 'concerts') {
      // For event queries without specific dates, include current month/year for relevance
      searchQuery = `${searchQuery} ${now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
    }

    console.log('🔍 Original query:', request.query);
    console.log('🌐 Optimized Brave Search Query:', searchQuery);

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

      // Transform Brave Search results to our format
      const results: SearchResult[] = [];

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

      const searchResponse: SearchResponse = {
        results,
        totalResults: results.length,
        searchedAt: new Date().toISOString(),
        cached: false
      };

      // Cache the result
      this.setCachedResult(cacheKey, searchResponse);

      return searchResponse;

    } catch (error: any) {
      console.error('❌ Brave Search API Error:', error.response?.data || error.message);
      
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
      'when is', 'what time', 'tickets', 'venue', 'program'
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
