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
      // First, search for destination ID
      const destResponse = await axios.post(
        `${this.baseUrl}/destinations/search`,
        { searchTerm: params.destination },
        {
          headers: {
            'Accept': 'application/json',
            'Accept-Language': 'en',
            'exp-api-key': this.apiKey
          }
        }
      );

      const destinationId = destResponse.data.destinations?.[0]?.destinationId;
      
      if (!destinationId) {
        console.warn('Destination not found in Viator');
        return this.generateAffiliateLinks(params);
      }

      // Search for products/activities
      const searchBody: any = {
        filtering: {
          destination: [destinationId]
        },
        pagination: {
          start: 1,
          count: 20
        }
      };

      if (params.category && params.category !== 'all') {
        searchBody.filtering.tags = [params.category];
      }

      const response = await axios.post(
        `${this.baseUrl}/products/search`,
        searchBody,
        {
          headers: {
            'Accept': 'application/json',
            'Accept-Language': 'en',
            'exp-api-key': this.apiKey
          }
        }
      );

      const products = response.data.products || [];
      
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
    // Generate Viator search URL
    const destination = params.destination.toLowerCase().replace(/\s+/g, '-');
    const viatorUrl = `https://www.viator.com/${destination}/d`;
    
    return [{
      id: 'viator-affiliate',
      name: `Activities in ${params.destination}`,
      description: 'Browse and book tours and activities on Viator',
      bookingUrl: viatorUrl,
      isAffiliate: true
    }];
  }
}

export const viatorService = new ViatorService();
