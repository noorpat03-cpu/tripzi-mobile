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

      return products.map((product: any) => ({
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
        bookingUrl: product.productUrl || `https://www.viator.com/${product.productCode}`,
        supplier: 'Viator'
      }));
    } catch (error) {
      console.error('Viator search error:', error);
      return this.generateAffiliateLinks(params);
    }
  }

  private generateAffiliateLinks(params: ViatorSearchParams) {
    // Extract city name from "City, Country" format  
    const cityName = params.destination.split(',')[0].trim();
    
    // Use Viator's main homepage - reliable URL that always works
    // Users can search for their destination on the homepage
    const viatorUrl = `https://www.viator.com/`;
    
    console.log(`[Viator] Generating homepage URL for "${params.destination}" -> ${viatorUrl}`);
    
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
