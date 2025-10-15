import { AerodataboxService } from './aerodatabox-service';
import { AmadeusService } from './amadeus-service';

/**
 * Two-step airport search service with intelligent fallback
 * Step 1: RapidAPI Aerodatabox (Pro subscription, more quota)
 * Step 2: Amadeus API (2,000/month limit, conserve for flight search)
 */
export class AirportSearchService {
  private readonly aerodatabox = new AerodataboxService();
  private readonly amadeus = new AmadeusService();

  async getAirportCode(cityName: string): Promise<string> {
    console.log(`[Airport Search] Looking up airport code for: ${cityName}`);

    // Step 1: Try RapidAPI Aerodatabox first (Pro subscription)
    try {
      const rapidApiCode = await this.aerodatabox.getAirportCode(cityName);
      
      if (rapidApiCode) {
        console.log(`[Airport Search] ✓ Found via RapidAPI: ${rapidApiCode}`);
        return rapidApiCode;
      }
    } catch (error: any) {
      console.log('[Airport Search] RapidAPI failed, falling back to Amadeus');
    }

    // Step 2: Fallback to Amadeus (conserves quota for flight searches)
    console.log('[Airport Search] Falling back to Amadeus API');
    const amadeusCode = await this.amadeus.getAirportCode(cityName);
    console.log(`[Airport Search] ✓ Found via Amadeus: ${amadeusCode}`);
    
    return amadeusCode;
  }
}
