import axios from 'axios';
import { ApiUsageTracker } from './api-usage-tracker';

interface AerodataboxAirport {
  icao?: string;
  iata?: string;
  name: string;
  shortName?: string;
  municipalityName?: string;
  location: {
    lat: number;
    lon: number;
  };
  countryCode: string;
}

interface AerodataboxSearchResponse {
  items: AerodataboxAirport[];
}

export class AerodataboxService {
  private readonly baseUrl = 'https://aerodatabox.p.rapidapi.com';
  private readonly apiKey = process.env.RAPIDAPI_API_KEY;
  private readonly usageTracker = new ApiUsageTracker('rapidapi_aerodatabox');

  async searchAirports(keyword: string): Promise<AerodataboxAirport[]> {
    if (!this.apiKey) {
      console.log('[Aerodatabox] API key not configured, skipping');
      return [];
    }

    try {
      // Check API usage before making the call
      const usageCheck = await this.usageTracker.checkUsageBeforeCall();
      
      if (!usageCheck.allowed) {
        console.log('[Aerodatabox] API limit reached, falling back to Amadeus');
        return [];
      }

      // Increment usage BEFORE making the API call
      const usageResult = await this.usageTracker.incrementUsage();
      
      if (!usageResult.allowed) {
        console.log('[Aerodatabox] API limit exceeded during increment, falling back');
        return [];
      }
      
      if (usageResult.warning) {
        console.warn(`[Aerodatabox] ${usageResult.warning}`);
      }

      const response = await axios.get<AerodataboxSearchResponse>(
        `${this.baseUrl}/airports/search/term`,
        {
          params: {
            q: keyword,
            limit: 10
          },
          headers: {
            'X-RapidAPI-Key': this.apiKey,
            'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com'
          },
          timeout: 10000
        }
      );

      console.log(`[Aerodatabox] ✓ Found ${response.data.items?.length || 0} airports for "${keyword}"`);
      
      return response.data.items || [];
    } catch (error: any) {
      console.error('[Aerodatabox] Search failed:', error.response?.data || error.message);
      return [];
    }
  }

  async getAirportCode(cityName: string): Promise<string | null> {
    const airports = await this.searchAirports(cityName);
    
    if (airports.length === 0) {
      return null;
    }

    // Prefer IATA codes (3-letter codes used in flight bookings)
    const airportWithIata = airports.find(a => a.iata);
    
    if (airportWithIata?.iata) {
      console.log(`[Aerodatabox] Found IATA code for ${cityName}: ${airportWithIata.iata} (${airportWithIata.name})`);
      return airportWithIata.iata;
    }

    // Fallback to ICAO if no IATA available
    const airportWithIcao = airports.find(a => a.icao);
    
    if (airportWithIcao?.icao) {
      console.log(`[Aerodatabox] Found ICAO code for ${cityName}: ${airportWithIcao.icao} (${airportWithIcao.name})`);
      return airportWithIcao.icao;
    }

    return null;
  }
}
