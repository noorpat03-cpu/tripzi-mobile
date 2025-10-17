import axios from 'axios';

interface ExpediaHotelSearchParams {
  destination: string;
  checkIn: string;
  checkOut: string;
  rooms: number;
  guests: number;
}

interface ExpediaCarSearchParams {
  pickupLocation: string;
  dropoffLocation: string;
  pickupDate: string;
  dropoffDate: string;
  pickupTime: string;
  dropoffTime: string;
}

export class ExpediaService {
  private apiKey: string;
  private affiliateId: string;
  
  constructor() {
    this.apiKey = process.env.EXPEDIA_API_KEY || '';
    this.affiliateId = process.env.EXPEDIA_AFFILIATE_ID || 'AzQC32k';
  }

  async searchHotels(params: ExpediaHotelSearchParams) {
    if (!this.apiKey) {
      console.warn('Expedia API key not configured');
      return this.generateHotelAffiliateLinks(params);
    }

    try {
      // Expedia Lodging Listings API endpoint
      const response = await axios.get('https://apim.expedia.com/hotels/listings', {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        params: {
          location: params.destination,
          checkin: params.checkIn,
          checkout: params.checkOut,
          rooms: params.rooms,
          adults: params.guests
        }
      });

      const hotels = response.data.results || [];
      
      return hotels.map((hotel: any) => ({
        id: hotel.id,
        name: hotel.name,
        description: hotel.description || '',
        rating: hotel.starRating || 0,
        reviewScore: hotel.guestRating || 0,
        reviewCount: hotel.reviewCount || 0,
        price: hotel.price?.amount || 0,
        currency: hotel.price?.currency || 'USD',
        image: hotel.image || '',
        amenities: hotel.amenities || [],
        location: hotel.location || '',
        deepLink: hotel.webLink || this.generateHotelDeepLink(params, hotel.id)
      }));
    } catch (error) {
      console.error('Expedia hotel search error:', error);
      return this.generateHotelAffiliateLinks(params);
    }
  }

  async searchCars(params: ExpediaCarSearchParams) {
    if (!this.apiKey) {
      console.warn('Expedia API key not configured');
      return this.generateCarAffiliateLinks(params);
    }

    try {
      // Expedia Car Rental API endpoint
      const response = await axios.get('https://apim.expedia.com/cars/search', {
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        params: {
          pickupLocation: params.pickupLocation,
          dropoffLocation: params.dropoffLocation,
          pickupDate: params.pickupDate,
          dropoffDate: params.dropoffDate,
          pickupTime: params.pickupTime,
          dropoffTime: params.dropoffTime
        }
      });

      const cars = response.data.results || [];
      
      return cars.map((car: any) => ({
        id: car.id,
        name: car.vehicleName,
        category: car.category || 'Standard',
        description: `${car.category} • ${car.transmission} • ${car.seats} seats`,
        price: car.price?.amount || 0,
        currency: car.price?.currency || 'USD',
        image: car.image || '',
        features: car.features || [],
        supplier: car.supplier || '',
        deepLink: car.webLink || this.generateCarDeepLink(params)
      }));
    } catch (error) {
      console.error('Expedia car search error:', error);
      return this.generateCarAffiliateLinks(params);
    }
  }

  private generateHotelDeepLink(params: ExpediaHotelSearchParams, hotelId?: string): string {
    const baseUrl = 'https://www.expedia.com/Hotel-Search';
    const urlParams = new URLSearchParams({
      destination: params.destination,
      startDate: params.checkIn,
      endDate: params.checkOut,
      rooms: params.rooms.toString(),
      adults: params.guests.toString(),
      tpid: this.affiliateId
    });

    if (hotelId) {
      urlParams.append('hotelId', hotelId);
    }

    return `${baseUrl}?${urlParams.toString()}`;
  }

  private generateCarDeepLink(params: ExpediaCarSearchParams): string {
    // Expedia car search uses specific URL format with loc1/loc2, date1/date2, time1/time2
    const baseUrl = 'https://www.expedia.com/carsearch';
    
    // Convert ISO date (YYYY-MM-DD) to Expedia format (MM/DD/YYYY)
    const formatExpediaDate = (isoDate: string) => {
      const [year, month, day] = isoDate.split('-');
      return `${month}/${day}/${year}`;
    };
    
    // Convert 24h time (HH:MM) to Expedia format (HH:MMAM/PM)
    const formatExpediaTime = (time24: string) => {
      const [hours, minutes] = time24.split(':');
      const hour = parseInt(hours);
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const hour12 = hour % 12 || 12;
      return `${hour12}:${minutes}${ampm}`;
    };
    
    const urlParams = new URLSearchParams({
      loc1: params.pickupLocation,
      loc2: params.dropoffLocation,
      date1: formatExpediaDate(params.pickupDate),
      time1: formatExpediaTime(params.pickupTime),
      date2: formatExpediaDate(params.dropoffDate),
      time2: formatExpediaTime(params.dropoffTime),
      tpid: this.affiliateId
    });

    const finalUrl = `${baseUrl}?${urlParams.toString()}`;
    console.log('[Expedia Car Search] Generated URL:', finalUrl);
    return finalUrl;
  }

  private generateHotelAffiliateLinks(params: ExpediaHotelSearchParams) {
    return [{
      id: 'expedia-affiliate-hotel',
      name: 'Search Hotels on Expedia',
      description: 'Browse and book hotels directly on Expedia.com',
      deepLink: this.generateHotelDeepLink(params),
      isAffiliate: true
    }];
  }

  private generateCarAffiliateLinks(params: ExpediaCarSearchParams) {
    return [{
      id: 'expedia-affiliate-car',
      name: 'Search Car Rentals on Expedia',
      description: 'Browse and book car rentals directly on Expedia.com',
      deepLink: this.generateCarDeepLink(params),
      isAffiliate: true
    }];
  }
}

export const expediaService = new ExpediaService();
