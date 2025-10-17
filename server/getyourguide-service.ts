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
    const cityName = params.destination.split(',')[0].trim();
    const citySlug = this.generateCitySlug(cityName);
    
    // Build affiliate URL with tracking parameters
    // Note: GetYourGuide requires location IDs for direct city links (e.g., paris-l16)
    // Since we don't have ID mappings, we redirect to homepage with affiliate tracking
    const campaign = `tripzi-${citySlug}`;
    const placement = 'booking-platform';
    
    const affiliateParams = new URLSearchParams({
      partner_id: this.partnerId,
      campaign,
      placement
    });
    
    // GetYourGuide homepage with affiliate tracking
    const getyourguideUrl = `https://www.getyourguide.com/?${affiliateParams.toString()}`;
    
    console.log(`[GetYourGuide] Generating affiliate homepage URL for "${params.destination}" -> ${getyourguideUrl}`);
    
    return [{
      id: 'getyourguide-affiliate',
      name: `Browse Activities on GetYourGuide`,
      description: `Discover 50,000+ tours and activities worldwide. Search for experiences in ${params.destination} on GetYourGuide.`,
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
