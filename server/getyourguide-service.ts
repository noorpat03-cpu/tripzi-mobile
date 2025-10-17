import { findCitySlug } from './getyourguide-city-mapping';

interface GetYourGuideSearchParams {
  destination: string;
  date?: string;
  travelers?: number;
  category?: string;
}

// Cache for JIT-discovered location IDs (in-memory)
const jitLocationCache = new Map<string, string | null>();

export class GetYourGuideService {
  private partnerId: string;
  
  constructor() {
    this.partnerId = process.env.GETYOURGUIDE_PARTNER_ID || 'B6EHOUQ';
  }

  /**
   * Just-In-Time (JIT) discovery system for unmapped cities
   * Attempts to find GetYourGuide location ID by testing URL patterns
   */
  private async discoverLocationId(citySlug: string): Promise<string | null> {
    // Check cache first
    if (jitLocationCache.has(citySlug)) {
      return jitLocationCache.get(citySlug) || null;
    }

    console.log(`[GetYourGuide JIT] Attempting to discover location ID for "${citySlug}"...`);

    try {
      // Try to fetch the city page without location ID
      // GetYourGuide may redirect to the correct page with location ID
      const testUrl = `https://www.getyourguide.com/${citySlug}`;
      
      const response = await fetch(testUrl, {
        method: 'HEAD',
        redirect: 'manual', // Don't follow redirects automatically
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; TripziBot/1.0)'
        }
      });

      // Check if redirected to a location page
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (location) {
          // Extract location ID from redirect URL (e.g., /paris-l36/)
          const match = location.match(/\/([\w-]+)-l(\d+)/);
          if (match) {
            const locationId = match[2];
            const fullSlug = `${match[1]}-l${locationId}`;
            console.log(`[GetYourGuide JIT] ✅ Discovered location ID: ${fullSlug}`);
            jitLocationCache.set(citySlug, fullSlug);
            return fullSlug;
          }
        }
      }

      // If no redirect or pattern match, try alternate approach: search API
      // (Note: GetYourGuide doesn't have a public search API, so this is a placeholder)
      console.log(`[GetYourGuide JIT] ❌ Could not discover location ID for "${citySlug}"`);
      jitLocationCache.set(citySlug, null);
      return null;

    } catch (error) {
      console.error(`[GetYourGuide JIT] Error discovering location ID:`, error);
      jitLocationCache.set(citySlug, null);
      return null;
    }
  }

  async searchActivities(params: GetYourGuideSearchParams) {
    // GetYourGuide uses deep-linking to city pages
    // Format: getyourguide.com/{city-slug}?partner_id={ID}&campaign=tripzi-{city}
    return await this.generateAffiliateLinks(params);
  }

  private async generateAffiliateLinks(params: GetYourGuideSearchParams) {
    // Step 1: Try to find city in our static mapping (2,053 cities from GetYourGuide sitemap)
    // Pass full destination (with country/region) for better matching
    let citySlugWithId = findCitySlug(params.destination);
    
    // Step 2: If not found in static mapping, try JIT discovery
    if (!citySlugWithId) {
      const cityName = params.destination.split(',')[0].trim();
      const generatedSlug = this.generateCitySlug(cityName);
      citySlugWithId = await this.discoverLocationId(generatedSlug);
      
      if (citySlugWithId) {
        console.log(`[GetYourGuide] ✅ JIT discovery successful for "${params.destination}"`);
      }
    }
    
    const cityName = params.destination.split(',')[0].trim();
    const campaign = `tripzi-${cityName.toLowerCase().replace(/\s+/g, '-')}`;
    const placement = 'booking-platform';
    
    const affiliateParams = new URLSearchParams({
      partner_id: this.partnerId,
      campaign,
      placement
    });
    
    // Add date parameters if date is provided (format: YYYY-MM-DD)
    // Note: GetYourGuide's date picker may display dates 1 day earlier due to UTC timezone interpretation
    // The date IS correctly passed in the URL and activities shown are for the correct date
    // This is a GetYourGuide UI quirk, not a bug in our system
    if (params.date) {
      affiliateParams.set('date_from', params.date);
      affiliateParams.set('date_to', params.date);
    }
    
    let getyourguideUrl: string;
    let description: string;
    
    if (citySlugWithId) {
      // Direct city link (e.g., cairo-l92) with dates - from static mapping or JIT discovery
      getyourguideUrl = `https://www.getyourguide.com/${citySlugWithId}?${affiliateParams.toString()}`;
      description = `Discover tours and activities in ${params.destination}. Browse curated experiences on GetYourGuide.`;
      console.log(`[GetYourGuide] Direct city link for "${params.destination}" -> ${citySlugWithId}${params.date ? ` (date: ${params.date})` : ''}`);
    } else {
      // Fallback to homepage with affiliate tracking (only if JIT discovery also failed)
      getyourguideUrl = `https://www.getyourguide.com/?${affiliateParams.toString()}`;
      description = `Discover 50,000+ tours and activities worldwide. Search for experiences in ${params.destination} on GetYourGuide.`;
      console.log(`[GetYourGuide] City "${params.destination}" not found (static or JIT), using homepage fallback`);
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
