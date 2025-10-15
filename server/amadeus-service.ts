import axios from 'axios';
import { ApiUsageTracker } from './api-usage-tracker';

interface AmadeusFlightSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  adults: number;
  returnDate?: string;
}

interface AmadeusSegment {
  departure: {
    iataCode: string;
    at: string;
  };
  arrival: {
    iataCode: string;
    at: string;
  };
  carrierCode: string;
  number: string;
  duration: string;
}

interface AmadeusItinerary {
  duration: string;
  segments: AmadeusSegment[];
}

interface AmadeusFlightOffer {
  id: string;
  price: {
    total: string;
    currency: string;
  };
  validatingAirlineCodes: string[];
  itineraries: AmadeusItinerary[];
}

export class AmadeusService {
  private readonly baseUrl = 'https://api.amadeus.com';
  private readonly apiKey = process.env.AMADEUS_API_KEY;
  private readonly apiSecret = process.env.AMADEUS_API_SECRET;
  private accessToken: string | null = null;
  private tokenExpiry: number = 0;

  async getAccessToken(): Promise<string> {
    // Return cached token if still valid
    if (this.accessToken && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    try {
      const response = await axios.post(
        `${this.baseUrl}/v1/security/oauth2/token`,
        new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: this.apiKey!,
          client_secret: this.apiSecret!
        }),
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded'
          }
        }
      );

      this.accessToken = response.data.access_token;
      // Token expires in seconds, cache for slightly less time
      this.tokenExpiry = Date.now() + (response.data.expires_in - 60) * 1000;
      
      return this.accessToken;
    } catch (error: any) {
      console.error('[Amadeus Auth] Failed to get access token:', error.response?.data || error.message);
      throw new Error('Failed to authenticate with Amadeus API');
    }
  }

  async searchFlights(params: AmadeusFlightSearchParams): Promise<AmadeusFlightOffer[]> {
    const tracker = new ApiUsageTracker('amadeus');
    
    try {
      // Check API usage before making the call
      const usageCheck = await tracker.checkUsageBeforeCall();
      
      if (!usageCheck.allowed) {
        console.error('[Amadeus Search] ❌ API limit reached:', usageCheck.message);
        throw new Error(usageCheck.message || 'Amadeus API limit exceeded');
      }

      // Increment usage BEFORE making the API call to track all attempts
      const usageResult = await tracker.incrementUsage();
      
      // Check if the increment was allowed (prevents race conditions at limit boundary)
      if (!usageResult.allowed) {
        console.error('[Amadeus Search] ❌ API limit exceeded during increment:', usageResult.warning);
        throw new Error(usageResult.warning || 'Amadeus API limit exceeded');
      }
      
      if (usageResult.warning) {
        console.warn(`[Amadeus Search] ${usageResult.warning}`);
      }

      const token = await this.getAccessToken();
      
      const queryParams: any = {
        originLocationCode: params.originLocationCode,
        destinationLocationCode: params.destinationLocationCode,
        departureDate: params.departureDate,
        adults: params.adults,
        currencyCode: 'USD',
        max: 50,
        nonStop: false
      };

      if (params.returnDate) {
        queryParams.returnDate = params.returnDate;
      }

      console.log('[Amadeus Search] Searching flights:', queryParams);

      const response = await axios.get(
        `${this.baseUrl}/v2/shopping/flight-offers`,
        {
          params: queryParams,
          headers: {
            'Authorization': `Bearer ${token}`
          },
          timeout: 15000
        }
      );

      console.log(`[Amadeus Search] ✓ Found ${response.data.data?.length || 0} flights`);
      
      return response.data.data || [];
    } catch (error: any) {
      if (error.response?.status === 400) {
        console.error('[Amadeus Search] Bad request:', error.response.data);
        return [];
      }
      console.error('[Amadeus Search] Search failed:', error.response?.data || error.message);
      throw new Error('Flight search failed');
    }
  }

  // Convert city name to airport code (you may need to enhance this with a proper mapping)
  async getAirportCode(cityName: string): Promise<string> {
    try {
      const token = await this.getAccessToken();
      
      const response = await axios.get(
        `${this.baseUrl}/v1/reference-data/locations`,
        {
          params: {
            keyword: cityName,
            subType: 'AIRPORT,CITY'
          },
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (response.data.data && response.data.data.length > 0) {
        return response.data.data[0].iataCode;
      }

      throw new Error(`No airport found for city: ${cityName}`);
    } catch (error: any) {
      console.error(`[Amadeus] Failed to get airport code for ${cityName}:`, error.message);
      throw error;
    }
  }
}
