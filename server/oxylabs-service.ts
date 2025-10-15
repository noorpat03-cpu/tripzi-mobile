import axios from 'axios';
import { ApiUsageTracker } from './api-usage-tracker';

interface OxylabsFlightSearchParams {
  originLocationCode: string;
  destinationLocationCode: string;
  departureDate: string;
  adults: number;
  returnDate?: string;
}

interface OxylabsFlightResult {
  price: number;
  currency: string;
  airline: string;
  flightNumber: string;
  departureTime: string;
  arrivalTime: string;
  duration: string;
  stops: number;
  deepLink?: string;
}

export class OxylabsService {
  private readonly baseUrl = 'https://realtime.oxylabs.io/v1/queries';
  private readonly username = process.env.OXYLABS_USERNAME;
  private readonly password = process.env.OXYLABS_PASSWORD;

  async searchFlights(params: OxylabsFlightSearchParams): Promise<any[]> {
    const tracker = new ApiUsageTracker('oxylabs');
    
    try {
      // Check API usage before making the call
      const usageCheck = await tracker.checkUsageBeforeCall();
      
      if (!usageCheck.allowed) {
        console.error('[Oxylabs Search] ❌ API limit reached:', usageCheck.message);
        const error: any = new Error(usageCheck.message || 'Oxylabs API limit exceeded');
        error.code = 'QUOTA_EXCEEDED';
        throw error;
      }

      // Build Google Flights URL for scraping
      const googleFlightsUrl = this.buildGoogleFlightsUrl(params);
      
      console.log('[Oxylabs Search] Scraping Google Flights:', googleFlightsUrl);

      // Make request to Oxylabs
      const response = await axios.post(
        this.baseUrl,
        {
          source: 'google',
          url: googleFlightsUrl,
          parse: true,
          render: 'html',
          context: [
            {
              key: 'filter_search_results',
              value: true
            }
          ]
        },
        {
          auth: {
            username: this.username!,
            password: this.password!
          },
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 30000 // Google Flights needs time to render
        }
      );

      console.log('[Oxylabs Search] Response status:', response.data?.job?.status);
      
      // Parse the scraped data
      const flights = this.parseGoogleFlightsData(response.data);
      
      // Only increment usage if we got actual data
      if (flights.length > 0) {
        const usageResult = await tracker.incrementUsage();
        if (usageResult.warning) {
          console.warn(`[Oxylabs Search] ${usageResult.warning}`);
        }
        console.log(`[Oxylabs Search] ✓ Found ${flights.length} flights (quota consumed)`);
      } else {
        console.warn('[Oxylabs Search] ⚠️ Parsing returned 0 flights (quota NOT consumed)');
        console.log('[Oxylabs Search] Raw response for debugging:', JSON.stringify(response.data, null, 2));
      }
      
      return flights;
    } catch (error: any) {
      // Don't consume quota on failures
      if (error.code === 'QUOTA_EXCEEDED') {
        throw error; // Pass through quota errors
      }
      
      if (error.response?.status === 401) {
        console.error('[Oxylabs Search] Authentication failed - check credentials');
        const authError: any = new Error('Oxylabs authentication failed');
        authError.code = 'AUTH_FAILED';
        throw authError;
      }
      if (error.response?.status === 403) {
        console.error('[Oxylabs Search] Free trial limit reached or subscription needed');
        const quotaError: any = new Error('Oxylabs API limit reached - upgrade needed');
        quotaError.code = 'QUOTA_EXCEEDED';
        throw quotaError;
      }
      console.error('[Oxylabs Search] Search failed:', error.response?.data || error.message);
      const searchError: any = new Error('Oxylabs flight search failed');
      searchError.code = 'SEARCH_FAILED';
      throw searchError;
    }
  }

  private buildGoogleFlightsUrl(params: OxylabsFlightSearchParams): string {
    const { originLocationCode, destinationLocationCode, departureDate, returnDate, adults } = params;
    
    // Google Flights URL format
    let url = `https://www.google.com/travel/flights?`;
    
    if (returnDate) {
      // Round trip
      url += `q=flights+from+${originLocationCode}+to+${destinationLocationCode}+on+${departureDate}+return+${returnDate}`;
    } else {
      // One way
      url += `q=flights+from+${originLocationCode}+to+${destinationLocationCode}+on+${departureDate}`;
    }
    
    url += `&passengers=${adults}`;
    
    return url;
  }

  private parseGoogleFlightsData(data: any): any[] {
    try {
      // Oxylabs returns parsed data in the results object
      const content = data?.results?.[0]?.content;
      
      if (!content) {
        console.warn('[Oxylabs Parse] No content in response');
        return [];
      }

      // The parsed data structure varies, so we'll extract what we can
      // This is a simplified parser - we'll enhance it after testing
      const flights: any[] = [];
      
      // Check if there's structured flight data
      if (content.organic_results) {
        for (const result of content.organic_results) {
          if (result.flights) {
            flights.push(...result.flights);
          }
        }
      }

      // Transform to our standard format
      return flights.map((flight, index) => ({
        id: `oxylabs-${index}`,
        price: {
          total: flight.price?.toString() || '0',
          currency: 'USD'
        },
        itineraries: this.transformItinerary(flight),
        validatingAirlineCodes: [flight.airline || 'XX'],
        source: 'oxylabs'
      }));
    } catch (error: any) {
      console.error('[Oxylabs Parse] Failed to parse response:', error.message);
      return [];
    }
  }

  private transformItinerary(flight: any): any[] {
    // Transform Oxylabs flight data to match Amadeus format
    return [{
      duration: flight.duration || 'PT0H0M',
      segments: [{
        departure: {
          iataCode: flight.departure?.airport || 'XXX',
          at: flight.departure?.time || new Date().toISOString()
        },
        arrival: {
          iataCode: flight.arrival?.airport || 'XXX',
          at: flight.arrival?.time || new Date().toISOString()
        },
        carrierCode: flight.airline || 'XX',
        number: flight.flightNumber || '0000',
        duration: flight.duration || 'PT0H0M'
      }]
    }];
  }

  async testConnection(): Promise<boolean> {
    try {
      console.log('[Oxylabs Test] Testing API connection...');
      
      const response = await axios.post(
        this.baseUrl,
        {
          source: 'google',
          url: 'https://www.google.com',
          parse: false
        },
        {
          auth: {
            username: this.username!,
            password: this.password!
          },
          headers: {
            'Content-Type': 'application/json'
          },
          timeout: 10000
        }
      );

      const success = response.data?.job?.status === 'done';
      console.log('[Oxylabs Test] Connection test:', success ? '✓ Success' : '✗ Failed');
      
      return success;
    } catch (error: any) {
      console.error('[Oxylabs Test] Connection test failed:', error.message);
      return false;
    }
  }
}
