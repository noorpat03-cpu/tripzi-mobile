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

interface AerodataboxFlightMovement {
  airport: {
    icao: string;
    iata: string;
    name: string;
    shortName?: string;
    municipalityName?: string;
    location?: {
      lat: number;
      lon: number;
    };
  };
  terminal?: string;
  gate?: string;
  scheduledTime: {
    utc: string;
    local: string;
  };
  revisedTime?: {
    utc: string;
    local: string;
  };
  actualTime?: {
    utc: string;
    local: string;
  };
  runwayTime?: {
    utc: string;
    local: string;
  };
  quality?: string[];
}

interface AerodataboxFlight {
  number: string;
  callSign?: string;
  status?: string;
  codeshareStatus?: string;
  isCargo: boolean;
  aircraft?: {
    model?: string;
    registration?: string;
    icao24?: string;
  };
  airline?: {
    name: string;
  };
  departure: AerodataboxFlightMovement;
  arrival: AerodataboxFlightMovement;
}

export interface FlightLookupResult {
  airline: string;
  flightNumber: string;
  status: string;
  departure: {
    airport: string;
    city: string;
    iata: string;
    scheduledTime: string;
    estimatedTime?: string;
    actualTime?: string;
    terminal?: string;
    gate?: string;
  };
  arrival: {
    airport: string;
    city: string;
    iata: string;
    scheduledTime: string;
    estimatedTime?: string;
    actualTime?: string;
    terminal?: string;
    gate?: string;
  };
  aircraft?: {
    model?: string;
    registration?: string;
  };
  duration?: string;
  // CRITICAL: Delay detection metadata
  delayDetection?: {
    hasRevisedTime: boolean; // True if API provided revisedTime (high confidence)
    statusIndicatesDelay: boolean; // True if status is "Delayed", "Late", etc.
    needsVerification: boolean; // True if delay data is unreliable/missing
    confidence: 'high' | 'medium' | 'low'; // Data confidence level
  };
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

  async lookupFlight(
    airline: string,
    flightNumber: string,
    date?: string
  ): Promise<FlightLookupResult[]> {
    if (!this.apiKey) {
      console.log('[Aerodatabox] API key not configured, skipping flight lookup');
      return [];
    }

    try {
      // Import airline data service to convert airline name to IATA code
      const { AirlineDataService } = await import('./shared-data-utils');
      
      // Format flight number (remove airline code if included)
      const cleanFlightNumber = flightNumber.replace(/^[A-Z]{2,3}/i, '');
      
      // Convert airline name to IATA code (e.g., "Southwest" → "WN")
      const airlineCode = AirlineDataService.getAirlineCode(airline);
      const fullFlightNumber = `${airlineCode}${cleanFlightNumber}`;
      
      console.log(`✈️ [Aerodatabox] Looking up flight ${fullFlightNumber} (${airline} ${cleanFlightNumber}) ${date ? `on ${date}` : 'today'}`);

      // Check API usage before making the call
      const usageCheck = await this.usageTracker.checkUsageBeforeCall();
      
      if (!usageCheck.allowed) {
        console.log('[Aerodatabox] API limit reached, cannot lookup flight');
        return [];
      }

      // Increment usage BEFORE making the API call
      const usageResult = await this.usageTracker.incrementUsage();
      
      if (!usageResult.allowed) {
        console.log('[Aerodatabox] API limit exceeded during increment');
        return [];
      }
      
      if (usageResult.warning) {
        console.warn(`[Aerodatabox] ${usageResult.warning}`);
      }

      // Build endpoint URL
      let endpoint = `${this.baseUrl}/flights/number/${fullFlightNumber}`;
      if (date) {
        endpoint += `/${date}`;
      }

      const response = await axios.get<AerodataboxFlight[]>(endpoint, {
        headers: {
          'X-RapidAPI-Key': this.apiKey,
          'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com'
        },
        timeout: 10000
      });

      if (!response.data || response.data.length === 0) {
        console.log(`⚠️ [Aerodatabox] No flight data found for ${fullFlightNumber}`);
        return [];
      }

      console.log(`✈️ [Aerodatabox] Found ${response.data.length} flight(s) for ${fullFlightNumber} on ${date || 'today'}`);
      
      // Process ALL flights, not just the first one
      const results: FlightLookupResult[] = response.data.map((flight, index) => {
        // LOG RAW DATA for debugging
        console.log(`📊 [Aerodatabox] RAW FLIGHT DATA #${index + 1} for ${fullFlightNumber}:`, JSON.stringify({
          flightNumber: flight.number,
          airline: flight.airline?.name,
          aircraft: flight.aircraft?.model,
          departure: {
            airport: flight.departure.airport.iata,
            scheduledLocal: flight.departure.scheduledTime?.local,
            scheduledUTC: flight.departure.scheduledTime?.utc,
            revisedTimeLocal: flight.departure.revisedTime?.local,
            revisedTimeUTC: flight.departure.revisedTime?.utc,
            terminal: flight.departure.terminal,
            gate: flight.departure.gate
          },
          arrival: {
            airport: flight.arrival.airport.iata,
            scheduledLocal: flight.arrival.scheduledTime?.local,
            scheduledUTC: flight.arrival.scheduledTime?.utc,
            revisedTimeLocal: flight.arrival.revisedTime?.local,
            revisedTimeUTC: flight.arrival.revisedTime?.utc,
            terminal: flight.arrival.terminal,
            gate: flight.arrival.gate
          },
          status: flight.status
        }, null, 2));
        
        // CRITICAL: Delay detection metadata
        const hasRevisedTime = !!(flight.departure.revisedTime || flight.arrival.revisedTime);
        
        // Status-based delay detection (fallback when revisedTime is missing)
        const delayStatusKeywords = ['delayed', 'late', 'postponed', 'rescheduled'];
        const statusIndicatesDelay = flight.status 
          ? delayStatusKeywords.some(keyword => flight.status.toLowerCase().includes(keyword))
          : false;
        
        // Determine if we need verification from another source
        const needsVerification = !hasRevisedTime; // No revisedTime = unreliable delay data
        
        // Confidence level based on data quality
        let confidence: 'high' | 'medium' | 'low';
        if (hasRevisedTime) {
          confidence = 'high'; // revisedTime is the most reliable indicator
        } else if (statusIndicatesDelay) {
          confidence = 'medium'; // Status indicates delay but no revised time
        } else {
          confidence = 'low'; // No delay indicators - may be missing data
        }
        
        if (needsVerification) {
          console.warn(`⚠️ [Aerodatabox] ${fullFlightNumber}: Missing revisedTime field - delay detection unreliable (confidence: ${confidence})`);
        }
        
        if (statusIndicatesDelay && !hasRevisedTime) {
          console.warn(`⚠️ [Aerodatabox] ${fullFlightNumber}: Status "${flight.status}" indicates delay but no revisedTime - needs verification`);
        }
        
        // Extract city names from airport data
        const departureCity = flight.departure.airport.municipalityName || 
                             flight.departure.airport.shortName || 
                             flight.departure.airport.name;
        const arrivalCity = flight.arrival.airport.municipalityName || 
                           flight.arrival.airport.shortName || 
                           flight.arrival.airport.name;

        // Calculate flight duration
        let duration: string | undefined;
        if (flight.departure.scheduledTime?.utc && flight.arrival.scheduledTime?.utc) {
          const depTime = new Date(flight.departure.scheduledTime.utc);
          const arrTime = new Date(flight.arrival.scheduledTime.utc);
          const durationMs = arrTime.getTime() - depTime.getTime();
          const hours = Math.floor(durationMs / (1000 * 60 * 60));
          const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
          duration = `${hours}h ${minutes}m`;
        }

        // CRITICAL: AeroDataBox doesn't provide "actualTime" field - only "revisedTime"
        // For departed flights (EnRoute, Landed), revisedTime IS the actual departure time
        // For in-flight arrivals, revisedTime is the estimated arrival time
        const flightHasDeparted = ['EnRoute', 'Landing', 'Landed', 'Arrived', 'Diverted'].some(
          s => flight.status?.toLowerCase()?.includes(s.toLowerCase())
        );
        
        // Use revisedTime as actual time when flight has departed
        const actualDepartureTime = flightHasDeparted 
          ? (flight.departure.revisedTime?.local || flight.departure.actualTime?.local)
          : flight.departure.actualTime?.local;
          
        // For arrival, use revisedTime only when landed
        const flightHasLanded = ['Landed', 'Arrived'].some(
          s => flight.status?.toLowerCase()?.includes(s.toLowerCase())  
        );
        const actualArrivalTime = flightHasLanded
          ? (flight.arrival.revisedTime?.local || flight.arrival.actualTime?.local)
          : flight.arrival.actualTime?.local;
        
        console.log(`🔍 [Aerodatabox] ${fullFlightNumber} status="${flight.status}" hasDeparted=${flightHasDeparted} - actualDep=${actualDepartureTime || 'null'}`);

        return {
          airline: flight.airline?.name || airline,
          flightNumber: flight.number,
          status: flight.status || 'Unknown',
          departure: {
            airport: flight.departure.airport.name,
            city: departureCity,
            iata: flight.departure.airport.iata,
            scheduledTime: flight.departure.scheduledTime.local,
            estimatedTime: flight.departure.revisedTime?.local,
            actualTime: actualDepartureTime,
            terminal: flight.departure.terminal,
            gate: flight.departure.gate
          },
          arrival: {
            airport: flight.arrival.airport.name,
            city: arrivalCity,
            iata: flight.arrival.airport.iata,
            scheduledTime: flight.arrival.scheduledTime.local,
            estimatedTime: flight.arrival.revisedTime?.local,
            actualTime: actualArrivalTime,
            terminal: flight.arrival.terminal,
            gate: flight.arrival.gate
          },
          aircraft: flight.aircraft ? {
            model: flight.aircraft.model,
            registration: flight.aircraft.registration
          } : undefined,
          duration,
          delayDetection: {
            hasRevisedTime,
            statusIndicatesDelay,
            needsVerification,
            confidence
          }
        };
      });

      results.forEach((result, index) => {
        console.log(`✅ [Aerodatabox] Flight #${index + 1}: ${result.departure.iata} → ${result.arrival.iata} | Depart: ${result.departure.scheduledTime} | Aircraft: ${result.aircraft?.model || 'N/A'} | Duration: ${result.duration || 'N/A'}`);
      });
      
      return results;
    } catch (error: any) {
      console.error('❌ [Aerodatabox] Flight lookup failed:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        airline,
        flightNumber
      });

      if (error.response?.status === 429) {
        console.warn('⚠️ [Aerodatabox] API rate limit exceeded');
      }

      return [];
    }
  }
}

export const aerodataboxService = new AerodataboxService();
