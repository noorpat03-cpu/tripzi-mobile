/**
 * Flight Affiliate Deep-Linking Service
 * Generates white-labeled affiliate links for Kiwi.com (via AWIN) and Expedia
 * Tracks clicks and potential commission revenue
 */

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
  private awinPublisherId: string | undefined;
  private kiwiAwinMerchantId: string = '19856'; // Kiwi.com US merchant ID on AWIN
  private expediaPublisherId: string | undefined;

  constructor() {
    this.awinPublisherId = process.env.AWIN_PUBLISHER_ID;
    this.expediaPublisherId = process.env.EXPEDIA_AFFILIATE_ID || '11011401014';
  }

  /**
   * Generate Kiwi.com affiliate deep-link via AWIN
   * Commission: 2-4% on bookings
   */
  generateKiwiLink(params: FlightSearchParams): AffiliateLink | null {
    if (!this.awinPublisherId) {
      console.warn('[Affiliate] AWIN Publisher ID not configured - using non-affiliate link');
    }

    // Step 1: Build Kiwi.com deep link
    const kiwiDeepLinkParams = new URLSearchParams({
      from: params.departureAirport,
      to: params.arrivalAirport,
      departure: params.date,
    });

    // Add return date for round-trip
    if (params.tripType === 'round-trip' && params.returnDate) {
      kiwiDeepLinkParams.append('return', params.returnDate);
    }

    const kiwiDeepLink = `https://www.kiwi.com/deep?${kiwiDeepLinkParams.toString()}`;

    // Step 2: URL-encode the Kiwi.com deep link
    const encodedKiwiUrl = encodeURIComponent(kiwiDeepLink);

    // Step 3: Build AWIN tracking link
    const awinParams = new URLSearchParams({
      awinmid: this.kiwiAwinMerchantId,
      awinaffid: this.awinPublisherId || 'tripzi',
      clickref: 'tripzi_flight_search',
      ued: encodedKiwiUrl
    });

    return {
      provider: 'kiwi',
      url: `https://www.awin1.com/cread.php?${awinParams.toString()}`,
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
   */
  generateAllAffiliateLinks(params: FlightSearchParams): AffiliateLink[] {
    const links: AffiliateLink[] = [];

    // Add Kiwi.com link (2-4% commission via AWIN)
    const kiwiLink = this.generateKiwiLink(params);
    if (kiwiLink) {
      links.push(kiwiLink);
    }

    // Add Expedia link (3-6% commission)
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
        configured: !!this.awinPublisherId,
        status: this.awinPublisherId 
          ? 'Active - 2-4% commission via AWIN' 
          : 'AWIN Publisher ID not configured'
      },
      expedia: {
        configured: !!this.expediaPublisherId,
        status: 'Active - 3-6% commission'
      }
    };
  }
}

export const flightAffiliateService = new FlightAffiliateService();
