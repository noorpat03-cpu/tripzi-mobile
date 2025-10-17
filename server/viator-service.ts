import axios from 'axios';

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
    if (!this.apiKey) {
      console.warn('Viator API key not configured');
      return this.generateAffiliateLinks(params);
    }

    try {
      // Use /search/freetext endpoint to find destination and products in one call
      const response = await axios.post(
        `${this.baseUrl}/search/freetext`,
        {
          searchTerm: params.destination,
          searchTypes: ['PRODUCTS'],
          pagination: {
            offset: 0,
            limit: 20
          }
        },
        {
          headers: {
            'Accept': 'application/json',
            'Accept-Language': 'en',
            'exp-api-key': this.apiKey
          }
        }
      );

      const products = response.data?.products || [];
      
      if (products.length === 0) {
        console.warn('No activities found in Viator for:', params.destination);
        return this.generateAffiliateLinks(params);
      }

      // Get affiliate tracking parameters
      const affiliateParams = this.getAffiliateParams(params.destination);

      return products.map((product: any) => {
        const baseUrl = product.productUrl || `https://www.viator.com/${product.productCode}`;
        const bookingUrl = `${baseUrl}${baseUrl.includes('?') ? '&' : '?'}${affiliateParams}`;
        
        return {
          id: product.productCode,
          name: product.title,
          description: product.description || '',
          duration: product.duration || '',
          rating: product.rating || 0,
          reviewCount: product.reviews?.totalReviews || 0,
          price: product.pricing?.summary?.fromPrice || 0,
          currency: product.pricing?.currency || 'USD',
          image: product.images?.[0]?.variants?.[0]?.url || '',
          category: product.productOptions?.[0]?.description || 'Activity',
          bookingUrl,
          supplier: 'Viator'
        };
      });
    } catch (error) {
      console.error('Viator search error:', error);
      return this.generateAffiliateLinks(params);
    }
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
