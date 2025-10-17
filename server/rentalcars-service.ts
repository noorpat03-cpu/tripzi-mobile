import axios from 'axios';

interface RentalCarsSearchParams {
  pickupLocation: string;
  dropoffLocation: string;
  pickupDate: string;
  dropoffDate: string;
  pickupTime: string;
  dropoffTime: string;
}

export class RentalCarsService {
  private affiliateId: string;
  
  constructor() {
    // RentalCars.com affiliate program (Commission Junction or Travelpayouts)
    this.affiliateId = process.env.RENTALCARS_AFFILIATE_ID || '';
  }

  async searchCars(params: RentalCarsSearchParams) {
    // RentalCars.com doesn't support full search parameter pre-fill via URL
    // They support location-based deep links (airport/city) but not dates/times
    // Generate location-based affiliate links
    return this.generateLocationBasedLinks(params);
  }

  private generateLocationBasedLinks(params: RentalCarsSearchParams) {
    const pickupLink = this.generateLocationDeepLink(params.pickupLocation);
    const pickupAirportLink = this.tryGenerateAirportLink(params.pickupLocation);
    
    const results = [
      {
        id: 'rentalcars-pickup',
        name: `Search Car Rentals in ${params.pickupLocation}`,
        description: `Find and compare car rental options in ${params.pickupLocation}. Enter your dates on RentalCars.com to see real-time availability and pricing.`,
        price: 0,
        currency: 'USD',
        image: '',
        features: ['Compare 900+ companies', 'Free cancellation', 'No hidden fees', 'Price match guarantee'],
        supplier: 'RentalCars.com',
        deepLink: pickupLink,
        isAffiliate: true
      }
    ];

    // Add airport-specific link if available
    if (pickupAirportLink) {
      results.push({
        id: 'rentalcars-airport',
        name: `Airport Car Rentals - ${params.pickupLocation}`,
        description: `Airport pickup available. RentalCars.com compares 900+ car rental companies to find you the best deal.`,
        price: 0,
        currency: 'USD',
        image: '',
        features: ['Airport pickup', 'Fast-track service', 'Meet & greet', 'Premium fleet'],
        supplier: 'RentalCars.com',
        deepLink: pickupAirportLink,
        isAffiliate: true
      });
    }

    return results;
  }

  private generateLocationDeepLink(location: string): string {
    // RentalCars.com location-based deep link format
    // Format: https://www.rentalcars.com/en/search/{location}
    const baseUrl = 'https://www.rentalcars.com/en';
    const encodedLocation = encodeURIComponent(location);
    
    // Try to extract country code if available
    const locationParts = location.split(',').map(s => s.trim());
    const city = locationParts[0];
    
    // Simple URL structure - let RentalCars handle the search
    let finalUrl = `${baseUrl}/?affiliateCode=${this.affiliateId}&adplat=desktop&preflang=en&cor=us&redirected=true&dropCity=${encodedLocation}`;
    
    console.log('[RentalCars] Generated location link:', finalUrl);
    return finalUrl;
  }

  private tryGenerateAirportLink(location: string): string | null {
    // Common airport codes mapping (partial list)
    const airportCodes: Record<string, { code: string; country: string }> = {
      'madrid': { code: 'mad', country: 'es' },
      'barcelona': { code: 'bcn', country: 'es' },
      'seville': { code: 'svq', country: 'es' },
      'london': { code: 'lhr', country: 'gb' },
      'paris': { code: 'cdg', country: 'fr' },
      'new york': { code: 'jfk', country: 'us' },
      'los angeles': { code: 'lax', country: 'us' },
      'miami': { code: 'mia', country: 'us' },
      'dubai': { code: 'dxb', country: 'ae' },
      'tokyo': { code: 'nrt', country: 'jp' },
      'rome': { code: 'fco', country: 'it' },
      'amsterdam': { code: 'ams', country: 'nl' }
    };

    const cityName = location.split(',')[0].trim().toLowerCase();
    const airportInfo = airportCodes[cityName];

    if (airportInfo) {
      const baseUrl = 'https://www.rentalcars.com/en/airport';
      const url = `${baseUrl}/${airportInfo.country}/${airportInfo.code}?affiliateCode=${this.affiliateId}`;
      console.log('[RentalCars] Generated airport link:', url);
      return url;
    }

    return null;
  }
}

export const rentalCarsService = new RentalCarsService();
