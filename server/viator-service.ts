interface ViatorSearchParams {
  destination: string;
  date?: string;
  travelers?: number;
  category?: string;
}

export class ViatorService {
  private apiKey: string;
  private baseUrl = 'https://api.viator.com/partner';
  
  constructor() {
    this.apiKey = process.env.VIATOR_API_KEY || '';
  }

  async searchActivities(params: ViatorSearchParams) {
    // ALWAYS use homepage fallback with affiliate tracking
    // Reasons:
    // 1. Viator API frequently returns 500 errors (unreliable)
    // 2. Even when API succeeds, product URLs are broken (404 errors)
    // 3. Homepage with search works reliably and has full affiliate tracking
    return this.generateAffiliateLinks(params);
  }

  private getAffiliateParams(destination: string): string {
    const cityName = destination.split(',')[0].trim();
    const partnerId = process.env.VIATOR_PARTNER_ID || 'P00272875';
    const mcid = process.env.VIATOR_MCID || '42383';
    const medium = 'link';
    const campaign = `tripzi-${cityName.toLowerCase().replace(/\s+/g, '-')}`;
    
    return `pid=${partnerId}&mcid=${mcid}&medium=${medium}&campaign=${campaign}`;
  }

  private generateAffiliateLinks(params: ViatorSearchParams) {
    // Build affiliate URL with tracking parameters using shared helper
    const affiliateParams = this.getAffiliateParams(params.destination);
    const viatorUrl = `https://www.viator.com/?${affiliateParams}`;
    
    console.log(`[Viator] Generating affiliate homepage URL for "${params.destination}" -> ${viatorUrl}`);
    
    return [{
      id: 'viator-affiliate',
      name: `Browse Activities & Tours`,
      description: `Discover 345,000+ tours and activities worldwide. Search for experiences in ${params.destination} on Viator.`,
      bookingUrl: viatorUrl,
      isAffiliate: true,
      supplier: 'Viator'
    }];
  }
}

export const viatorService = new ViatorService();
