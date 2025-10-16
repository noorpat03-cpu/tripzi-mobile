import axios from 'axios';
import { ApiUsageTracker } from './api-usage-tracker';

interface BookingHotel {
  hotel_id: number;
  hotel_name: string;
  hotel_name_trans?: string;
  review_score?: number;
  review_nr?: number;
  max_photo_url?: string;
  min_total_price?: number;
  currency_code?: string;
  city?: string;
  country_trans?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  url?: string;
}

interface BookingSearchParams {
  destination: string;
  checkIn: string;
  checkOut: string;
  rooms?: number;
  guests?: number;
}

export class BookingRapidAPIService {
  private readonly baseUrl = 'https://booking-com.p.rapidapi.com';
  private readonly apiKey = process.env.RAPIDAPI_API_KEY;
  private readonly usageTracker = new ApiUsageTracker('rapidapi_booking');

  async searchHotels(params: BookingSearchParams): Promise<any[]> {
    if (!this.apiKey) {
      console.log('[Booking RapidAPI] API key not configured, skipping');
      return [];
    }

    try {
      console.log('[Booking RapidAPI] Searching hotels in:', params.destination);

      // Check API usage before making the call
      const usageCheck = await this.usageTracker.checkUsageBeforeCall();
      
      if (!usageCheck.allowed) {
        console.log('[Booking RapidAPI] API limit reached, skipping');
        return [];
      }

      // Increment usage BEFORE making the API call
      const usageResult = await this.usageTracker.incrementUsage();
      
      if (!usageResult.allowed) {
        console.log('[Booking RapidAPI] API limit exceeded during increment');
        return [];
      }
      
      if (usageResult.warning) {
        console.warn(`[Booking RapidAPI] ${usageResult.warning}`);
      }

      // Step 1: Get destination ID by searching for location
      const locationResponse = await axios.get(
        `${this.baseUrl}/v1/hotels/locations`,
        {
          params: {
            name: params.destination,
            locale: 'en-gb'
          },
          headers: {
            'X-RapidAPI-Key': this.apiKey,
            'X-RapidAPI-Host': 'booking-com.p.rapidapi.com'
          },
          timeout: 15000
        }
      );

      const locations = locationResponse.data;
      if (!locations || locations.length === 0) {
        console.warn('[Booking RapidAPI] Location not found:', params.destination);
        return [];
      }

      const destId = locations[0].dest_id;
      const destType = locations[0].dest_type || 'city';
      console.log(`[Booking RapidAPI] Found destination ID: ${destId} (${destType})`);

      // Step 2: Search hotels in the destination
      const hotelsResponse = await axios.get(
        `${this.baseUrl}/v1/hotels/search`,
        {
          params: {
            dest_id: destId,
            dest_type: destType,
            checkout_date: params.checkOut,
            checkin_date: params.checkIn,
            adults_number: params.guests || 2,
            room_number: params.rooms || 1,
            units: 'metric',
            locale: 'en-gb',
            currency: 'USD',
            order_by: 'popularity',
            filter_by_currency: 'USD',
            page_number: 0
          },
          headers: {
            'X-RapidAPI-Key': this.apiKey,
            'X-RapidAPI-Host': 'booking-com.p.rapidapi.com'
          },
          timeout: 15000
        }
      );

      const hotels = hotelsResponse.data?.result || [];
      console.log(`[Booking RapidAPI] ✓ Found ${hotels.length} hotels`);

      return hotels.map((hotel: BookingHotel) => ({
        id: `booking-${hotel.hotel_id}`,
        name: hotel.hotel_name_trans || hotel.hotel_name || '',
        description: hotel.address || '',
        rating: hotel.review_score ? hotel.review_score / 2 : 0, // Convert 10-scale to 5-scale
        reviewCount: hotel.review_nr || 0,
        price: hotel.min_total_price || 0,
        currency: hotel.currency_code || 'USD',
        image: hotel.max_photo_url || '',
        amenities: [],
        location: `${hotel.city || ''}${hotel.country_trans ? ', ' + hotel.country_trans : ''}`,
        deepLink: hotel.url || `https://www.booking.com/hotel/${params.destination}`,
        latitude: hotel.latitude,
        longitude: hotel.longitude,
        source: 'booking_rapidapi'
      }));
    } catch (error: any) {
      if (error.response?.status === 429) {
        console.warn('[Booking RapidAPI] Rate limit exceeded');
      } else if (error.response?.status === 403) {
        console.warn('[Booking RapidAPI] API access denied - check API key subscription');
      } else {
        console.error('[Booking RapidAPI] Search failed:', error.response?.data || error.message);
      }
      return [];
    }
  }
}

export const bookingRapidAPIService = new BookingRapidAPIService();
