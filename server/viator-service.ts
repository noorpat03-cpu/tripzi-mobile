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
    const cityName = params.destination.split(',')[0].trim();
    
    // Build search URL with destination and optional dates
    const searchParams = new URLSearchParams();
    searchParams.append('text', params.destination); // Pre-fill search with destination
    
    // Add dates if provided (Viator uses startDate format: YYYY-MM-DD)
    if (params.date) {
      searchParams.append('startDate', params.date);
    }
    
    // Add affiliate tracking parameters
    const affiliateParams = this.getAffiliateParams(params.destination);
    const allParams = `${searchParams.toString()}&${affiliateParams}`;
    
    // Use Viator's search results page with pre-populated destination and dates
    const viatorUrl = `https://www.viator.com/searchResults/all?${allParams}`;
    
    console.log(`[Viator] Generating search URL with destination "${params.destination}"${params.date ? ` and date ${params.date}` : ''} -> ${viatorUrl}`);
    
    return [{
      id: 'viator-affiliate',
      name: `Activities & Tours in ${cityName}`,
      description: `Discover tours and activities in ${params.destination}. Browse 345,000+ experiences on Viator.`,
      bookingUrl: viatorUrl,
      isAffiliate: true,
      supplier: 'Viator'
    }];
  }
}

export const viatorService = new ViatorService();
