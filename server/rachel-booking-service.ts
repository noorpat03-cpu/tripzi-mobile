/**
 * Rachel Booking Service
 * Provides Rachel AI with access to all booking search capabilities
 * and smart link generation for proactive travel assistance
 */

import { smartLinkGenerator } from './smart-link-generator';

interface SearchContext {
  origin?: string;
  destination?: string;
  startDate?: string;
  endDate?: string;
  passengers?: number;
  rooms?: number;
  guests?: number;
  eventKeyword?: string; // For event searches (concerts, sports, etc.)
}

export class RachelBookingService {
  /**
   * Search flights using the unified flight search system
   * Returns actual flight data + affiliate links
   */
  async searchFlights(context: SearchContext): Promise<any> {
    try {
      if (!context.origin || !context.destination || !context.startDate) {
        throw new Error('Missing required flight search parameters');
      }

      const { UnifiedFlightSearch } = await import('./unified-flight-search');
      const { AirportSearchService } = await import('./airport-search-service');
      
      const unifiedSearch = new UnifiedFlightSearch();
      const airportSearchService = new AirportSearchService();

      // Convert city names to airport codes
      const departureIata = await airportSearchService.getAirportCode(context.origin);
      const arrivalIata = await airportSearchService.getAirportCode(context.destination);

      // Search flights
      const searchResult = await unifiedSearch.searchFlights({
        originLocationCode: departureIata,
        destinationLocationCode: arrivalIata,
        departureDate: context.startDate,
        returnDate: context.endDate,
        adults: context.passengers || 1
      });

      // Generate affiliate links
      const affiliateLinks = smartLinkGenerator.generateComprehensiveLinks({
        flight: {
          from: departureIata,
          to: arrivalIata,
          departDate: context.startDate,
          returnDate: context.endDate,
          passengers: context.passengers || 1
        }
      });

      return {
        flights: searchResult.flights.slice(0, 5), // Top 5 results
        source: searchResult.source,
        affiliateLinks: affiliateLinks.flights,
        summary: {
          totalFlights: searchResult.flights.length,
          route: `${context.origin} → ${context.destination}`,
          cheapestPrice: Math.min(...searchResult.flights.map((f: any) => parseFloat(f.price.total))),
          dates: context.endDate ? 'round-trip' : 'one-way'
        }
      };
    } catch (error) {
      console.error('[Rachel Booking] Flight search error:', error);
      
      // Fallback: Just return affiliate links
      return {
        flights: [],
        affiliateLinks: smartLinkGenerator.generateComprehensiveLinks({
          flight: {
            from: context.origin || '',
            to: context.destination || '',
            departDate: context.startDate || '',
            returnDate: context.endDate,
            passengers: context.passengers || 1
          }
        }).flights,
        error: 'Could not fetch real-time prices, but here are search links'
      };
    }
  }

  /**
   * Search hotels using the 4-tier hotel search system
   * Returns actual hotel data + affiliate links
   */
  async searchHotels(context: SearchContext): Promise<any> {
    try {
      if (!context.destination || !context.startDate || !context.endDate) {
        throw new Error('Missing required hotel search parameters');
      }

      const THRESHOLD = 10;
      let hotels: any[] = [];

      // Tier 1: Amadeus Hotel API
      try {
        const { amadeusHotelService } = await import("./amadeus-hotel-service");
        
        const amadeusHotels = await amadeusHotelService.searchHotels({
          destination: context.destination,
          checkIn: context.startDate,
          checkOut: context.endDate,
          guests: context.guests || 2
        });

        hotels = amadeusHotels.map((h: any) => ({ ...h, source: 'Amadeus' }));
      } catch (error) {
        console.warn('[Rachel Booking] Amadeus hotel search failed:', error);
      }

      // Tier 3: Google Scraper (if needed)
      if (hotels.length < THRESHOLD) {
        try {
          const { hotelScraperService } = await import("./hotel-scraper-service");
          await hotelScraperService.initialize();
          
          const scrapedHotels = await hotelScraperService.scrapeGoogleHotels({
            destination: context.destination,
            checkIn: context.startDate,
            checkOut: context.endDate
          });

          const existingNames = new Set(hotels.map(h => h.name.toLowerCase()));
          const uniqueScraped = scrapedHotels.filter((h: any) => !existingNames.has(h.name.toLowerCase()));
          
          hotels = [...hotels, ...uniqueScraped.map((h: any) => ({ ...h, source: 'Google' }))];
        } catch (error) {
          console.warn('[Rachel Booking] Google scraper failed:', error);
        }
      }

      // Generate affiliate links
      const affiliateLinks = smartLinkGenerator.generateHotelLinks({
        destination: context.destination,
        checkIn: context.startDate,
        checkOut: context.endDate,
        guests: context.guests || 2,
        rooms: context.rooms || 1
      });

      return {
        hotels: hotels.slice(0, 10), // Top 10 results
        affiliateLinks,
        summary: {
          totalHotels: hotels.length,
          destination: context.destination,
          checkIn: context.startDate,
          checkOut: context.endDate,
          cheapestPrice: hotels.length > 0 ? Math.min(...hotels.map(h => parseFloat(h.price || '999'))) : null
        }
      };
    } catch (error) {
      console.error('[Rachel Booking] Hotel search error:', error);
      
      // Fallback: Just return affiliate links
      return {
        hotels: [],
        affiliateLinks: smartLinkGenerator.generateHotelLinks({
          destination: context.destination || '',
          checkIn: context.startDate || '',
          checkOut: context.endDate || '',
          guests: context.guests || 2,
          rooms: context.rooms || 1
        }),
        error: 'Could not fetch real-time prices, but here are search links'
      };
    }
  }

  /**
   * Extract country code from destination string
   * Supports 28 Ticketmaster countries worldwide
   */
  private extractCountryCode(destination?: string): string | undefined {
    if (!destination) return undefined;
    
    const countryMapping: { [key: string]: string } = {
      // Americas
      'united states': 'US', 'usa': 'US', 'us': 'US',
      'canada': 'CA', 'mexico': 'MX', 'brazil': 'BR', 'chile': 'CL', 'peru': 'PE',
      // Europe
      'united kingdom': 'GB', 'uk': 'GB', 'britain': 'GB', 'england': 'GB',
      'ireland': 'IE', 'germany': 'DE', 'france': 'FR', 'spain': 'ES', 
      'italy': 'IT', 'netherlands': 'NL', 'belgium': 'BE', 'austria': 'AT',
      'switzerland': 'CH', 'denmark': 'DK', 'finland': 'FI', 'norway': 'NO',
      'sweden': 'SE', 'poland': 'PL', 'czech republic': 'CZ', 'turkey': 'TR',
      // Asia/Pacific
      'australia': 'AU', 'new zealand': 'NZ', 'uae': 'AE', 'dubai': 'AE',
      // Africa
      'south africa': 'ZA'
    };

    const lowerDest = destination.toLowerCase();
    
    // Check if destination contains country name
    for (const [country, code] of Object.entries(countryMapping)) {
      if (lowerDest.includes(country)) {
        return code;
      }
    }

    return undefined;
  }

  /**
   * Search events using Ticketmaster
   * Returns event information with direct links (no affiliate tracking)
   * Supports 28 countries worldwide
   */
  async searchEvents(context: SearchContext): Promise<any> {
    try {
      if (!context.destination && !context.eventKeyword) {
        throw new Error('Missing destination or event keyword');
      }

      const { ticketmasterAPI } = await import('./ticketmaster-api');

      // Parse destination to get city and country
      const city = context.destination?.split(',')[0].trim();
      const countryCode = this.extractCountryCode(context.destination);
      
      const searchResult = await ticketmasterAPI.searchEvents({
        keyword: context.eventKeyword,
        city: city,
        countryCode: countryCode, // International support!
        startDateTime: context.startDate ? `${context.startDate}T00:00:00Z` : undefined,
        endDateTime: context.endDate ? `${context.endDate}T23:59:59Z` : undefined,
        size: 10,
        sort: 'date,asc'
      });

      return {
        events: searchResult.events.slice(0, 10),
        summary: {
          totalEvents: searchResult.totalElements,
          location: city || 'Multiple cities',
          keyword: context.eventKeyword,
          dateRange: context.startDate && context.endDate 
            ? `${context.startDate} to ${context.endDate}`
            : 'All dates'
        }
      };
    } catch (error) {
      console.error('[Rachel Booking] Event search error:', error);
      return {
        events: [],
        error: 'Could not search events at this time'
      };
    }
  }

  /**
   * Search activities using GetYourGuide + Viator
   * Returns smart affiliate links
   */
  async searchActivities(context: SearchContext): Promise<any> {
    try {
      if (!context.destination) {
        throw new Error('Missing destination for activity search');
      }

      // Generate affiliate links (GetYourGuide uses slug discovery, Viator uses search)
      const affiliateLinks = smartLinkGenerator.generateComprehensiveLinks({
        activities: {
          destination: context.destination,
          dateFrom: context.startDate,
          dateTo: context.endDate
        }
      });

      // For GetYourGuide, try to get the proper city slug
      try {
        const { getYourGuideService } = await import('./getyourguide-service');
        const slug = await getYourGuideService.findCitySlug(context.destination);
        
        if (slug) {
          // Update GetYourGuide link with proper city URL
          let url = `https://www.getyourguide.com/${slug}/?partner_id=${process.env.GETYOURGUIDE_PARTNER_ID || 'B6EHOUQ'}`;
          if (context.startDate) url += `&date_from=${context.startDate}`;
          if (context.endDate) url += `&date_to=${context.endDate}`;
          
          affiliateLinks.activities.getyourguide.url = url;
        }
      } catch (error) {
        console.warn('[Rachel Booking] GetYourGuide slug discovery failed:', error);
      }

      return {
        affiliateLinks: affiliateLinks.activities,
        summary: {
          destination: context.destination,
          dates: context.startDate && context.endDate ? `${context.startDate} to ${context.endDate}` : 'Anytime'
        }
      };
    } catch (error) {
      console.error('[Rachel Booking] Activity search error:', error);
      return {
        affiliateLinks: null,
        error: 'Could not generate activity links'
      };
    }
  }

  /**
   * Comprehensive search for all booking types
   * This is what Rachel uses for complete travel planning
   */
  async searchAll(context: SearchContext): Promise<any> {
    const results: any = {};

    // Search flights if origin/destination provided
    if (context.origin && context.destination && context.startDate) {
      results.flights = await this.searchFlights(context);
    }

    // Search hotels if destination provided
    if (context.destination && context.startDate && context.endDate) {
      results.hotels = await this.searchHotels(context);
    }

    // Search events if keyword provided
    if (context.eventKeyword || (context.destination && (context.startDate || context.endDate))) {
      results.events = await this.searchEvents(context);
    }

    // Always search activities for destination
    if (context.destination) {
      results.activities = await this.searchActivities(context);
    }

    return results;
  }

  /**
   * Generate formatted message for Rachel to send to users
   * Includes real data + beautiful affiliate links
   */
  formatBookingResponse(searchResults: any, context: SearchContext): string {
    let response = '';

    // Flights section
    if (searchResults.flights) {
      if (searchResults.flights.flights?.length > 0) {
        const { flights, summary } = searchResults.flights;
        response += `✈️ **I found ${summary.totalFlights} flights for ${summary.route}!**\n\n`;
        response += `**Top Options:**\n`;
        
        flights.slice(0, 3).forEach((flight: any, idx: number) => {
          response += `${idx + 1}. ${flight.airline} - $${flight.price.total} (${flight.duration})\n`;
        });

        response += `\n**Book here:**\n`;
        if (searchResults.flights.affiliateLinks?.kiwi) {
          response += `• [${searchResults.flights.affiliateLinks.kiwi.displayText}](${searchResults.flights.affiliateLinks.kiwi.url})\n`;
        }
        if (searchResults.flights.affiliateLinks?.expedia) {
          response += `• [${searchResults.flights.affiliateLinks.expedia.displayText}](${searchResults.flights.affiliateLinks.expedia.url})\n`;
        }
        response += '\n';
      } else if (searchResults.flights.affiliateLinks) {
        response += `✈️ **Search flights for ${context.origin} → ${context.destination}:**\n`;
        if (searchResults.flights.affiliateLinks.kiwi) {
          response += `• [${searchResults.flights.affiliateLinks.kiwi.displayText}](${searchResults.flights.affiliateLinks.kiwi.url})\n`;
        }
        if (searchResults.flights.affiliateLinks.expedia) {
          response += `• [${searchResults.flights.affiliateLinks.expedia.displayText}](${searchResults.flights.affiliateLinks.expedia.url})\n`;
        }
        response += '\n';
      }
    }

    // Hotels section
    if (searchResults.hotels) {
      if (searchResults.hotels.hotels?.length > 0) {
        const { hotels, summary } = searchResults.hotels;
        response += `🏨 **Found ${summary.totalHotels} hotels in ${summary.destination}!**\n\n`;
        response += `**Top Picks:**\n`;
        
        hotels.slice(0, 3).forEach((hotel: any, idx: number) => {
          response += `${idx + 1}. ${hotel.name}${hotel.price ? ` - $${hotel.price}/night` : ''}\n`;
          if (hotel.rating) response += `   ⭐ ${hotel.rating}/5\n`;
        });

        response += `\n**Book here:**\n`;
        if (searchResults.hotels.affiliateLinks?.expedia) {
          response += `• [${searchResults.hotels.affiliateLinks.expedia.displayText}](${searchResults.hotels.affiliateLinks.expedia.url})\n`;
        }
        response += '\n';
      } else if (searchResults.hotels.affiliateLinks) {
        response += `🏨 **Search hotels in ${context.destination}:**\n`;
        if (searchResults.hotels.affiliateLinks.expedia) {
          response += `• [${searchResults.hotels.affiliateLinks.expedia.displayText}](${searchResults.hotels.affiliateLinks.expedia.url})\n`;
        }
        response += '\n';
      }
    }

    // Events section
    if (searchResults.events) {
      if (searchResults.events.events?.length > 0) {
        const { events, summary } = searchResults.events;
        response += `🎫 **Found ${summary.totalEvents} events in ${summary.location}!**\n\n`;
        response += `**Upcoming Events:**\n`;
        
        events.slice(0, 5).forEach((event: any, idx: number) => {
          const venue = event._embedded?.venues?.[0];
          const date = event.dates?.start?.localDate || 'TBA';
          const time = event.dates?.start?.localTime || '';
          const priceRange = event.priceRanges?.[0] 
            ? `$${event.priceRanges[0].min}-$${event.priceRanges[0].max}` 
            : 'Price TBA';
          
          response += `${idx + 1}. **${event.name}**\n`;
          response += `   📅 ${date}${time ? ` at ${time}` : ''}\n`;
          if (venue) response += `   📍 ${venue.name}\n`;
          response += `   💵 ${priceRange}\n`;
          response += `   🎟️ [Get Tickets](${event.url})\n\n`;
        });
      }
    }

    // Activities section
    if (searchResults.activities?.affiliateLinks) {
      response += `🎯 **Explore ${context.destination} activities:**\n`;
      if (searchResults.activities.affiliateLinks.getyourguide) {
        response += `• [${searchResults.activities.affiliateLinks.getyourguide.displayText}](${searchResults.activities.affiliateLinks.getyourguide.url})\n`;
      }
      if (searchResults.activities.affiliateLinks.viator) {
        response += `• [${searchResults.activities.affiliateLinks.viator.displayText}](${searchResults.activities.affiliateLinks.viator.url})\n`;
      }
    }

    return response.trim();
  }

  /**
   * Analyze user's trip and proactively suggest missing bookings
   * This is Rachel's proactive intelligence
   */
  analyzeTrip(trip: any): {
    missing: string[];
    suggestions: string;
    smartLinks: any;
  } {
    const missing = [];
    
    if (!trip.hasFlights) missing.push('flights');
    if (!trip.hasHotels) missing.push('hotels');
    
    // Generate smart suggestions
    let suggestions = '';
    const smartLinks = smartLinkGenerator.generateSmartLinksForTrip(trip);

    if (missing.length > 0) {
      suggestions = `I noticed your ${trip.cityName} trip needs ${missing.join(' and ')}. `;
      
      if (missing.includes('flights')) {
        suggestions += `I can help you find flights! `;
      }
      if (missing.includes('hotels')) {
        suggestions += `Need accommodation recommendations? `;
      }
      
      suggestions += `Let me know and I'll search for you! 🎯`;
    } else {
      suggestions = `Your ${trip.cityName} trip looks complete! Want to explore activities and experiences?`;
    }

    return {
      missing,
      suggestions,
      smartLinks
    };
  }
}

export const rachelBookingService = new RachelBookingService();
