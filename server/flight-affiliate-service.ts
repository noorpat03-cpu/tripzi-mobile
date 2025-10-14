/**
 * Flight Affiliate Deep-Linking Service
 * Generates white-labeled affiliate links for KAYAK and Expedia
 * Tracks clicks and potential commission revenue
 */

interface FlightSearchParams {
  departureAirport: string;
  arrivalAirport: string;
  date: string;
  passengers?: number;
  tripType?: 'one-way' | 'round-trip';
}

interface AffiliateLink {
  provider: 'kayak' | 'expedia';
  url: string;
  displayText: string;
  commission: string;
}

class FlightAffiliateService {
  private kayakAffiliateId: string | undefined;
  private expediaPublisherId: string | undefined;

  constructor() {
    this.kayakAffiliateId = process.env.KAYAK_AFFILIATE_ID;
    this.expediaPublisherId = process.env.EXPEDIA_AFFILIATE_ID || '11011401014'; // From your screenshot
  }

  /**
   * Generate KAYAK affiliate deep-link for flight search
   * Commission: 50% revenue share
   */
  generateKayakLink(params: FlightSearchParams): AffiliateLink | null {
    if (!this.kayakAffiliateId) {
      console.warn('[Affiliate] KAYAK affiliate ID not configured - using non-affiliate link');
    }

    // KAYAK deep-link format
    const baseUrl = 'https://www.kayak.com/flights';
    const searchUrl = `${params.departureAirport}-${params.arrivalAirport}/${params.date}`;
    
    const urlParams = new URLSearchParams({
      sort: 'bestflight_a',
      aff: this.kayakAffiliateId || 'tripzi',
      sid: 'tripzi_flight_search',
      utm_source: 'tripzi',
      utm_medium: 'affiliate',
      utm_campaign: 'flight_search'
    });

    return {
      provider: 'kayak',
      url: `${baseUrl}/${searchUrl}?${urlParams.toString()}`,
      displayText: 'Compare Prices on KAYAK',
      commission: '50% revenue share'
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

    // Add KAYAK link (50% commission)
    const kayakLink = this.generateKayakLink(params);
    if (kayakLink) {
      links.push(kayakLink);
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
    provider: 'kayak' | 'expedia',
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
  getAttributionText(provider: 'kayak' | 'expedia'): string {
    const attributions = {
      kayak: 'Search results powered by KAYAK',
      expedia: 'Booking powered by Expedia'
    };

    return attributions[provider];
  }

  /**
   * Check if affiliate programs are configured
   */
  getAffiliateStatus(): {
    kayak: { configured: boolean; status: string };
    expedia: { configured: boolean; status: string };
  } {
    return {
      kayak: {
        configured: !!this.kayakAffiliateId,
        status: this.kayakAffiliateId 
          ? 'Active - 50% revenue share' 
          : 'Pending approval'
      },
      expedia: {
        configured: !!this.expediaPublisherId,
        status: 'Active - 3-6% commission'
      }
    };
  }
}

export const flightAffiliateService = new FlightAffiliateService();
