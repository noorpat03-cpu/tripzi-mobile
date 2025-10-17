/**
 * Smart Affiliate Link Generator
 * Creates clean, beautiful links with embedded affiliate tracking
 * All affiliate parameters are hidden from users while maintaining full commission tracking
 */

interface FlightSearchParams {
  from: string;
  to: string;
  departDate: string;
  returnDate?: string;
  passengers?: number;
  cabinClass?: 'economy' | 'premium_economy' | 'business' | 'first';
}

interface HotelSearchParams {
  destination: string;
  checkIn: string;
  checkOut: string;
  guests?: number;
  rooms?: number;
}

interface ActivitySearchParams {
  destination: string;
  dateFrom?: string;
  dateTo?: string;
}

export class SmartLinkGenerator {
  // Affiliate IDs (all embedded automatically)
  private readonly KIWI_AFFILIATE_ID = process.env.KIWI_AFFILIATE_ID || 'tripziapp';
  private readonly EXPEDIA_AFFILIATE_ID = process.env.EXPEDIA_AFFILIATE_ID || 'AzQC32k'; // tpid parameter
  private readonly VIATOR_PARTNER_ID = 'P00272875';
  private readonly VIATOR_MCID = '42383';
  private readonly GETYOURGUIDE_PARTNER_ID = 'B6EHOUQ';

  /**
   * Generate beautiful Kiwi.com flight search link
   * Example output: "Search flights from Cairo to Dubai"
   */
  generateKiwiFlightLink(params: FlightSearchParams): { url: string; displayText: string } {
    const { from, to, departDate, returnDate, passengers = 1, cabinClass = 'economy' } = params;
    
    // Build Kiwi.com deep link with affiliate ID embedded
    const baseUrl = 'https://www.kiwi.com/deep';
    const queryParams = new URLSearchParams({
      affilid: this.KIWI_AFFILIATE_ID,
      from: from,
      to: to,
      departure: departDate,
      ...(returnDate && { return: returnDate }),
      passengers: passengers.toString(),
      cabin: cabinClass
    });

    const url = `${baseUrl}?${queryParams.toString()}`;
    
    // Create beautiful display text
    const tripType = returnDate ? 'Round-trip' : 'One-way';
    const displayText = `${tripType} flights: ${from} → ${to}`;

    return { url, displayText };
  }

  /**
   * Generate beautiful Expedia flight search link
   * Example output: "Compare flights on Expedia"
   */
  generateExpediaFlightLink(params: FlightSearchParams): { url: string; displayText: string } {
    const { from, to, departDate, returnDate, passengers = 1 } = params;
    
    // Expedia flight search format with affiliate tracking (tpid parameter)
    const baseUrl = 'https://www.expedia.com/Flights-Search';
    const queryParams = new URLSearchParams({
      flight_type: returnDate ? 'roundtrip' : 'oneway',
      trip: returnDate ? 'roundtrip' : 'oneway',
      leg1: `from:${from},to:${to},departure:${departDate}TANYT`,
      ...(returnDate && { leg2: `from:${to},to:${from},departure:${returnDate}TANYT` }),
      passengers: `adults:${passengers}`,
      mode: 'search',
      tpid: this.EXPEDIA_AFFILIATE_ID // Affiliate tracking parameter
    });

    const url = `${baseUrl}?${queryParams.toString()}`;
    const displayText = `Find flights on Expedia: ${from} → ${to}`;

    return { url, displayText };
  }

  /**
   * Generate beautiful hotel search links for both platforms
   */
  generateHotelLinks(params: HotelSearchParams): {
    expedia: { url: string; displayText: string };
    booking?: { url: string; displayText: string };
  } {
    const { destination, checkIn, checkOut, guests = 2, rooms = 1 } = params;

    // Expedia hotel search with affiliate tracking (tpid parameter)
    const expediaUrl = new URL('https://www.expedia.com/Hotel-Search');
    expediaUrl.searchParams.set('destination', destination);
    expediaUrl.searchParams.set('startDate', checkIn);
    expediaUrl.searchParams.set('endDate', checkOut);
    expediaUrl.searchParams.set('adults', guests.toString());
    expediaUrl.searchParams.set('rooms', rooms.toString());
    expediaUrl.searchParams.set('tpid', this.EXPEDIA_AFFILIATE_ID); // Affiliate tracking

    const expedia = {
      url: expediaUrl.toString(),
      displayText: `Hotels in ${destination} on Expedia`
    };

    return { expedia };
  }

  /**
   * Generate beautiful GetYourGuide activity link with date pre-filling
   * Example output: "Explore activities in Cairo"
   */
  generateGetYourGuideLink(params: ActivitySearchParams): { url: string; displayText: string } {
    const { destination, dateFrom, dateTo } = params;
    
    // Note: We use the city slug discovery system from getyourguide-service.ts
    // For now, generate a base URL and the service will handle slug resolution
    let url = `https://www.getyourguide.com/s/?partner_id=${this.GETYOURGUIDE_PARTNER_ID}&q=${encodeURIComponent(destination)}`;
    
    // Add date parameters if provided
    if (dateFrom) {
      url += `&date_from=${dateFrom}`;
    }
    if (dateTo) {
      url += `&date_to=${dateTo}`;
    }

    const displayText = `Discover ${destination} tours & activities`;

    return { url, displayText };
  }

  /**
   * Generate beautiful Viator activity search link
   * Example output: "Find experiences in Barcelona"
   */
  generateViatorLink(params: ActivitySearchParams): { url: string; displayText: string } {
    const { destination, dateFrom, dateTo } = params;
    
    // Viator search with full affiliate tracking
    const baseUrl = 'https://www.viator.com/searchResults/all';
    const queryParams = new URLSearchParams({
      text: destination,
      pid: this.VIATOR_PARTNER_ID,
      mcid: this.VIATOR_MCID,
      medium: 'link',
      campaign: 'rachel_ai'
    });

    // Add dates to URL (Viator requires manual date selection, but we pre-populate)
    if (dateFrom) {
      queryParams.set('startDate', dateFrom);
    }
    if (dateTo) {
      queryParams.set('endDate', dateTo);
    }

    const url = `${baseUrl}?${queryParams.toString()}`;
    const displayText = `Explore ${destination} experiences on Viator`;

    return { url, displayText };
  }

  /**
   * Generate comprehensive booking links for a destination
   * Rachel can use this to provide multiple options at once
   */
  generateComprehensiveLinks(params: {
    flight?: FlightSearchParams;
    hotel?: HotelSearchParams;
    activities?: ActivitySearchParams;
  }) {
    const links: any = {};

    if (params.flight) {
      links.flights = {
        kiwi: this.generateKiwiFlightLink(params.flight),
        expedia: this.generateExpediaFlightLink(params.flight)
      };
    }

    if (params.hotel) {
      links.hotels = this.generateHotelLinks(params.hotel);
    }

    if (params.activities) {
      links.activities = {
        getyourguide: this.generateGetYourGuideLink(params.activities),
        viator: this.generateViatorLink(params.activities)
      };
    }

    return links;
  }

  /**
   * Format links for Rachel's conversational responses
   * Returns markdown-formatted text that looks beautiful when displayed
   */
  formatLinksForChat(links: any): string {
    let response = '';

    if (links.flights) {
      response += '✈️ **Flights:**\n';
      response += `• [${links.flights.kiwi.displayText}](${links.flights.kiwi.url})\n`;
      response += `• [${links.flights.expedia.displayText}](${links.flights.expedia.url})\n\n`;
    }

    if (links.hotels) {
      response += '🏨 **Hotels:**\n';
      response += `• [${links.hotels.expedia.displayText}](${links.hotels.expedia.url})\n\n`;
    }

    if (links.activities) {
      response += '🎯 **Activities & Tours:**\n';
      response += `• [${links.activities.getyourguide.displayText}](${links.activities.getyourguide.url})\n`;
      response += `• [${links.activities.viator.displayText}](${links.activities.viator.url})\n`;
    }

    return response.trim();
  }

  /**
   * Generate smart context-aware booking links based on user's trip
   * This is what Rachel will use to proactively help users
   */
  generateSmartLinksForTrip(trip: {
    cityName: string;
    startDate: string;
    endDate: string;
    hasFlights?: boolean;
    hasHotels?: boolean;
    departure?: { airport: string };
    arrival?: { airport: string };
  }) {
    const links: any = {};

    // Only suggest flights if they don't have them
    if (!trip.hasFlights && trip.departure?.airport && trip.arrival?.airport) {
      links.flights = {
        kiwi: this.generateKiwiFlightLink({
          from: trip.departure.airport,
          to: trip.arrival.airport,
          departDate: trip.startDate,
          returnDate: trip.endDate
        }),
        expedia: this.generateExpediaFlightLink({
          from: trip.departure.airport,
          to: trip.arrival.airport,
          departDate: trip.startDate,
          returnDate: trip.endDate
        })
      };
    }

    // Only suggest hotels if they don't have them
    if (!trip.hasHotels) {
      links.hotels = this.generateHotelLinks({
        destination: trip.cityName,
        checkIn: trip.startDate,
        checkOut: trip.endDate
      });
    }

    // Always suggest activities (can never have "enough" activities!)
    links.activities = {
      getyourguide: this.generateGetYourGuideLink({
        destination: trip.cityName,
        dateFrom: trip.startDate,
        dateTo: trip.endDate
      }),
      viator: this.generateViatorLink({
        destination: trip.cityName,
        dateFrom: trip.startDate,
        dateTo: trip.endDate
      })
    };

    return links;
  }
}

export const smartLinkGenerator = new SmartLinkGenerator();
