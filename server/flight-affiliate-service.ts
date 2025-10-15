/**
 * Flight Affiliate Deep-Linking Service
 * Generates white-labeled affiliate links for Kiwi.com (via AWIN) and Expedia
 * Tracks clicks and potential commission revenue
 */

import { getCityFromAirport } from './airport-city-mapping';

interface FlightSearchParams {
  departureAirport: string;
  arrivalAirport: string;
  date: string;
  returnDate?: string;
  passengers?: number;
  tripType?: 'one-way' | 'round-trip';
}

interface AffiliateLink {
  provider: 'kiwi' | 'expedia';
  url: string;
  displayText: string;
  commission: string;
}

class FlightAffiliateService {
  private kiwiAffiliateId: string | undefined;
  private expediaPublisherId: string | undefined;

  constructor() {
    this.kiwiAffiliateId = process.env.KIWI_AFFILIATE_ID;
    this.expediaPublisherId = process.env.EXPEDIA_AFFILIATE_ID || '11011401014';
  }

  /**
   * Smart route coverage detection for Kiwi.com
   * Returns true if Kiwi is likely to have this route in their system
   * Returns false for domestic/regional routes they don't support
   */
  private isKiwiRouteLikelySupported(departureAirport: string, arrivalAirport: string): boolean {
    const departure = getCityFromAirport(departureAirport);
    const arrival = getCityFromAirport(arrivalAirport);

    // If we can't determine country (unknown airports), show Kiwi link anyway
    if (!departure || !arrival) {
      console.log(`[Affiliate] Unknown airport codes, showing Kiwi link: ${departureAirport} → ${arrivalAirport}`);
      return true;
    }

    // International routes: Always show Kiwi (they excel at these)
    if (departure.country !== arrival.country) {
      console.log(`[Affiliate] International route detected (${departure.country} → ${arrival.country}), showing Kiwi link`);
      return true;
    }

    // Domestic routes: Check if Kiwi likely supports this country
    const domesticRoutesSupportedCountries = [
      'United States',
      'United Kingdom',
      'Germany',
      'France',
      'Spain',
      'Italy',
      'Australia',
      'Canada'
      // Major markets where Kiwi has good domestic coverage
    ];

    const isSupported = domesticRoutesSupportedCountries.includes(departure.country);
    
    if (!isSupported) {
      console.log(`[Affiliate] Domestic route in ${departure.country} (${departureAirport} → ${arrivalAirport}) - Kiwi likely doesn't support, hiding link`);
    } else {
      console.log(`[Affiliate] Domestic route in ${departure.country} - Kiwi likely supports, showing link`);
    }

    return isSupported;
  }

  /**
   * Generate Kiwi.com direct affiliate link
   * Commission: 2-4% on bookings
   * Uses Kiwi.com's direct affiliate program with affilid and syndic_visitor_id
   */
  generateKiwiLink(params: FlightSearchParams): AffiliateLink | null {
    if (!this.kiwiAffiliateId) {
      console.warn('[Affiliate] Kiwi.com affiliate ID not configured - using non-affiliate link');
    }

    // Generate unique visitor ID for tracking (format: D-[timestamp]-[random])
    const timestamp = Date.now();
    const randomPart = Math.random().toString(36).substring(2, 15).toUpperCase();
    const syndicVisitorId = `D-${timestamp}-${randomPart}`;

    // Extract date from ISO string and format as YYYY-MM-DD
    const departureDate = params.date.split('T')[0];
    const returnDate = params.returnDate ? params.returnDate.split('T')[0] : departureDate;

    // Build Kiwi.com path-based URL: /results/FROM/TO/DATERANGE
    // Format: https://www.kiwi.com/en/search/results/SVQ/SFO/2026-01-05_2026-01-05
    const dateRange = params.tripType === 'round-trip' && params.returnDate
      ? `${departureDate}_${returnDate}`
      : `${departureDate}_${departureDate}`;

    // Build base path URL
    const basePath = `https://www.kiwi.com/en/search/results/${params.departureAirport}/${params.arrivalAirport}/${dateRange}`;

    // Add query parameters for adults and affiliate tracking
    const queryParams = new URLSearchParams({
      adults: (params.passengers || 1).toString(),
      affilid: (this.kiwiAffiliateId || 'syndic').trim(), // Trim to remove any spaces
      syndic_visitor_id: syndicVisitorId
    });

    return {
      provider: 'kiwi',
      url: `${basePath}?${queryParams.toString()}`,
      displayText: 'Search on Kiwi.com',
      commission: '2-4% on bookings'
    };
  }

  /**
   * Generate Expedia affiliate deep-link for flight booking
   * Commission: 3-6% on flights, up to 10% on packages
   */
  generateExpediaLink(params: FlightSearchParams): AffiliateLink {
    // Expedia deep-link with Partnerize Publisher ID
    const baseUrl = 'https://www.expedia.com/Flights-Search';
    
    const urlParams = new URLSearchParams({
      'flight-type': params.tripType || 'on',
      'mode': 'search',
      'trip': params.tripType === 'round-trip' ? 'roundtrip' : 'oneway',
      'leg1': `from:${params.departureAirport},to:${params.arrivalAirport},departure:${params.date}TANYT`,
      'passengers': `adults:${params.passengers || 1}`,
      'siteid': '1',
      'pwaDialog': 'cpn-affiliate',
      'affcid': this.expediaPublisherId || '11011401014',
      'utm_source': 'tripzi',
      'utm_medium': 'affiliate',
      'utm_campaign': 'flight_booking'
    });

    return {
      provider: 'expedia',
      url: `${baseUrl}?${urlParams.toString()}`,
      displayText: 'Book on Expedia',
      commission: '3-6% on flights'
    };
  }

  /**
   * Generate both affiliate links for white-labeled search results
   * Smart filtering: Only shows Kiwi for routes they likely support
   */
  generateAllAffiliateLinks(params: FlightSearchParams): AffiliateLink[] {
    const links: AffiliateLink[] = [];

    // Smart Kiwi.com link: Only add if route is likely supported
    if (this.isKiwiRouteLikelySupported(params.departureAirport, params.arrivalAirport)) {
      const kiwiLink = this.generateKiwiLink(params);
      if (kiwiLink) {
        links.push(kiwiLink);
      }
    }

    // Always add Expedia link (broader coverage, 3-6% commission)
    const expediaLink = this.generateExpediaLink(params);
    links.push(expediaLink);

    return links;
  }

  /**
   * Track affiliate click for analytics
   */
  async trackAffiliateClick(
    provider: 'kiwi' | 'expedia',
    userId: string | null,
    searchParams: FlightSearchParams
  ): Promise<void> {
    try {
      // This would typically be saved to database
      const clickData = {
        provider,
        userId,
        searchParams,
        clickedAt: new Date().toISOString(),
        sessionId: `session_${Date.now()}`,
      };

      console.log('[Affiliate] Click tracked:', clickData);
      
      // TODO: Save to database for analytics
      // await db.insert(affiliateClicks).values(clickData);
    } catch (error) {
      console.error('[Affiliate] Error tracking click:', error);
    }
  }

  /**
   * Get attribution text for FTC compliance
   */
  getAttributionText(provider: 'kiwi' | 'expedia'): string {
    const attributions = {
      kiwi: 'Search results powered by Kiwi.com',
      expedia: 'Booking powered by Expedia'
    };

    return attributions[provider];
  }

  /**
   * Check if affiliate programs are configured
   */
  getAffiliateStatus(): {
    kiwi: { configured: boolean; status: string };
    expedia: { configured: boolean; status: string };
  } {
    return {
      kiwi: {
        configured: !!this.kiwiAffiliateId,
        status: this.kiwiAffiliateId 
          ? 'Active - 2-4% commission (direct affiliate)' 
          : 'Kiwi.com affiliate ID not configured'
      },
      expedia: {
        configured: !!this.expediaPublisherId,
        status: 'Active - 3-6% commission'
      }
    };
  }
}

export const flightAffiliateService = new FlightAffiliateService();
