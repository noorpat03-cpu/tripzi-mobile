import { findCitySlug } from './getyourguide-city-mapping';

interface GetYourGuideSearchParams {
  destination: string;
  date?: string;
  travelers?: number;
  category?: string;
}

export class GetYourGuideService {
  private partnerId: string;
  
  constructor() {
    this.partnerId = process.env.GETYOURGUIDE_PARTNER_ID || 'B6EHOUQ';
  }

  async searchActivities(params: GetYourGuideSearchParams) {
    // GetYourGuide uses deep-linking to city pages
    // Format: getyourguide.com/{city-slug}?partner_id={ID}&campaign=tripzi-{city}
    return this.generateAffiliateLinks(params);
  }

  private generateAffiliateLinks(params: GetYourGuideSearchParams) {
    // Try to find city in our mapping (2,048 cities from GetYourGuide sitemap)
    // Pass full destination (with country/region) for better matching
    const citySlugWithId = findCitySlug(params.destination);
    
    const cityName = params.destination.split(',')[0].trim();
    const campaign = `tripzi-${cityName.toLowerCase().replace(/\s+/g, '-')}`;
    const placement = 'booking-platform';
    
    const affiliateParams = new URLSearchParams({
      partner_id: this.partnerId,
      campaign,
      placement
    });
    
    // Add date parameters if date is provided (format: YYYY-MM-DD)
    if (params.date) {
      affiliateParams.set('date_from', params.date);
      affiliateParams.set('date_to', params.date);
    }
    
    let getyourguideUrl: string;
    let description: string;
    
    if (citySlugWithId) {
      // Direct city link (e.g., cairo-l92) with dates
      getyourguideUrl = `https://www.getyourguide.com/${citySlugWithId}?${affiliateParams.toString()}`;
      description = `Discover tours and activities in ${params.destination}. Browse curated experiences on GetYourGuide.`;
      console.log(`[GetYourGuide] Direct city link for "${params.destination}" -> ${citySlugWithId}${params.date ? ` (date: ${params.date})` : ''}`);
    } else {
      // Fallback to homepage with affiliate tracking
      getyourguideUrl = `https://www.getyourguide.com/?${affiliateParams.toString()}`;
      description = `Discover 50,000+ tours and activities worldwide. Search for experiences in ${params.destination} on GetYourGuide.`;
      console.log(`[GetYourGuide] City "${params.destination}" not in mapping, using homepage fallback`);
    }
    
    return [{
      id: 'getyourguide-affiliate',
      name: `Activities in ${params.destination}`,
      description,
      bookingUrl: getyourguideUrl,
      isAffiliate: true,
      supplier: 'GetYourGuide',
      rating: 4.7,
      reviewCount: 0,
      price: 0,
      currency: 'USD'
    }];
  }

  private generateCitySlug(cityName: string): string {
    // Convert city name to GetYourGuide-compatible slug
    // Examples: "Paris" -> "paris", "New York" -> "new-york", "São Paulo" -> "sao-paulo"
    return cityName
      .toLowerCase()
      .normalize('NFD') // Decompose accented characters
      .replace(/[\u0300-\u036f]/g, '') // Remove diacritics
      .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/-+/g, '-') // Replace multiple hyphens with single
      .trim();
  }
}

export const getYourGuideService = new GetYourGuideService();
