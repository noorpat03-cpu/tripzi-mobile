import axios from 'axios';
import { fromZonedTime } from 'date-fns-tz';

const AVIATIONSTACK_API_KEY = process.env.AVIATIONSTACK_API_KEY;
const BASE_URL = 'https://api.aviationstack.com/v1';

export interface AviationstackFlight {
  flight_date: string;
  flight_status: 'scheduled' | 'active' | 'landed' | 'cancelled' | 'incident' | 'diverted';
  departure: {
    airport: string;
    timezone: string;
    iata: string;
    icao: string;
    terminal: string | null;
    gate: string | null;
    delay: number | null;
    scheduled: string;
    estimated: string;
    actual: string | null;
    estimated_runway: string | null;
    actual_runway: string | null;
  };
  arrival: {
    airport: string;
    timezone: string;
    iata: string;
    icao: string;
    terminal: string | null;
    gate: string | null;
    baggage: string | null;
    delay: number | null;
    scheduled: string;
    estimated: string;
    actual: string | null;
    estimated_runway: string | null;
    actual_runway: string | null;
  };
  airline: {
    name: string;
    iata: string;
    icao: string;
  };
  flight: {
    number: string;
    iata: string;
    icao: string;
    codeshared: any | null;
  };
  aircraft: {
    registration: string | null;
    iata: string | null;
    icao: string | null;
    icao24: string | null;
  } | null;
  live: {
    updated: string;
    latitude: number;
    longitude: number;
    altitude: number;
    direction: number;
    speed_horizontal: number;
    speed_vertical: number;
    is_ground: boolean;
  } | null;
}

export interface AviationstackSearchParams {
  flight_iata?: string;
  flight_icao?: string;
  flight_number?: string;
  airline_name?: string;
  dep_iata?: string;
  arr_iata?: string;
  flight_date?: string;
  limit?: number;
}

export interface AviationstackResponse {
  pagination: {
    limit: number;
    offset: number;
    count: number;
    total: number;
  };
  data: AviationstackFlight[];
}

export interface FlightStatusSummary {
  status: 'scheduled' | 'delayed' | 'boarding' | 'departed' | 'in_air' | 'landed' | 'cancelled' | 'diverted';
  departureTime: {
    scheduled: Date;
    estimated: Date | null;
    actual: Date | null;
  };
  arrivalTime: {
    scheduled: Date;
    estimated: Date | null;
    actual: Date | null;
  };
  delayMinutes: number | null;
  gate: string | null;
  terminal: string | null;
  arrivalGate: string | null;
  arrivalTerminal: string | null;
  baggageClaim: string | null;
  timezone: {
    departure: string;
    arrival: string;
  };
  icao24: string | null;
}

export class AviationstackAPI {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || AVIATIONSTACK_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ AviationStack API key not configured (100 free calls/month available)');
    }
  }

  async getFlightStatus(
    airline: string,
    flightNumber: string,
    date?: string
  ): Promise<FlightStatusSummary | null> {
    if (!this.apiKey) {
      console.error('❌ AviationStack API key required');
      return null;
    }

    try {
      const flightIata = `${airline.toUpperCase()}${flightNumber}`;
      console.log(`✈️ AviationStack API: Fetching status for ${flightIata} on ${date || 'today'}`);

      const params: AviationstackSearchParams = {
        flight_iata: flightIata,
        limit: 1
      };

      if (date) {
        params.flight_date = date;
      }

      const response = await axios.get<AviationstackResponse>(`${BASE_URL}/flights`, {
        params: {
          access_key: this.apiKey,
          ...params
        },
        timeout: 10000
      });

      if (!response.data.data || response.data.data.length === 0) {
        console.log(`⚠️ No flight data found for ${flightIata}`);
        return null;
      }

      const flight = response.data.data[0];
      
      // Log raw API response for debugging
      console.log(`📊 [AviationStack] Raw API response for ${flightIata}:`, {
        flight_status: flight.flight_status,
        departure: {
          scheduled: flight.departure.scheduled,
          estimated: flight.departure.estimated,
          actual: flight.departure.actual,
          delay: flight.departure.delay
        },
        arrival: {
          scheduled: flight.arrival.scheduled,
          estimated: flight.arrival.estimated,
          actual: flight.arrival.actual,
          delay: flight.arrival.delay
        }
      });
      
      const summary = this.parseFlightStatus(flight);

      console.log(`✅ AviationStack: Flight ${flightIata} status: ${summary.status}`, {
        scheduledArrival: summary.arrivalTime.scheduled,
        estimatedArrival: summary.arrivalTime.estimated,
        delayMinutes: summary.delayMinutes
      });
      
      return summary;
    } catch (error: any) {
      console.error('❌ AviationStack API Error:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        airline,
        flightNumber
      });

      if (error.response?.status === 429) {
        console.warn('⚠️ AviationStack API rate limit exceeded - consider upgrading plan');
      }

      return null;
    }
  }

  async searchFlights(params: AviationstackSearchParams): Promise<AviationstackFlight[]> {
    if (!this.apiKey) {
      console.error('❌ AviationStack API key required');
      return [];
    }

    try {
      console.log(`✈️ AviationStack API: Searching flights with params:`, params);

      const response = await axios.get<AviationstackResponse>(`${BASE_URL}/flights`, {
        params: {
          access_key: this.apiKey,
          ...params
        },
        timeout: 10000
      });

      const flights = response.data.data || [];
      console.log(`✅ AviationStack: Found ${flights.length} flights`);
      
      return flights;
    } catch (error: any) {
      console.error('❌ AviationStack API Error:', {
        message: error.message,
        status: error.response?.status,
        params
      });
      return [];
    }
  }

  async getInboundAircraftStatus(
    airlineIataCode: string,
    flightNumber: string,
    date: string,
    departureAirport: string
  ): Promise<{
    flightNumber: string;
    status: string;
    delayMinutes: number | null;
  } | null> {
    if (!this.apiKey) {
      return null;
    }

    try {
      console.log(`[AviationStack] Querying inbound flights: airline=${airlineIataCode}, arriving at ${departureAirport}, date=${date}`);

      const response = await axios.get<AviationstackResponse>(`${BASE_URL}/flights`, {
        params: {
          access_key: this.apiKey,
          arr_iata: departureAirport,
          airline_iata: airlineIataCode,
          flight_date: date,
          limit: 10
        },
        timeout: 10000
      });

      if (!response.data?.data || response.data.data.length === 0) {
        console.log(`[AviationStack] No inbound flights found for ${airlineIataCode} arriving at ${departureAirport}`);
        return null;
      }

      // Find the flight arriving closest to (but before) our departure flight
      // This is likely the inbound aircraft
      const arrivals = response.data.data
        .filter((f: any) => f.arrival?.actual || f.arrival?.estimated)
        .sort((a: any, b: any) => {
          const timeA = new Date(a.arrival.actual || a.arrival.estimated).getTime();
          const timeB = new Date(b.arrival.actual || b.arrival.estimated).getTime();
          return timeB - timeA; // Most recent first
        });

      if (arrivals.length === 0) {
        console.log(`[AviationStack] No arrivals with actual/estimated times for ${airlineIataCode}`);
        return null;
      }

      const inbound = arrivals[0];
      const scheduledArrival = new Date(inbound.arrival.scheduled);
      const actualArrival = new Date(inbound.arrival.actual || inbound.arrival.estimated);
      const delayMinutes = Math.round((actualArrival.getTime() - scheduledArrival.getTime()) / 60000);

      const inboundFlightNumber = `${inbound.airline.iata}${inbound.flight.number}`;
      console.log(`✅ [AviationStack] Found inbound: ${inboundFlightNumber}, delay: ${delayMinutes}min`);

      return {
        flightNumber: inboundFlightNumber,
        status: inbound.flight_status,
        delayMinutes: delayMinutes > 0 ? delayMinutes : null
      };
    } catch (error: any) {
      console.error('❌ AviationStack inbound aircraft error:', error);
      return null;
    }
  }


  private parseFlightStatus(flight: AviationstackFlight): FlightStatusSummary {
    const departureDelay = flight.departure.delay || 0;
    const arrivalDelay = flight.arrival.delay || 0;
    const totalDelay = Math.max(departureDelay, arrivalDelay);

    let status: FlightStatusSummary['status'] = 'scheduled';

    switch (flight.flight_status) {
      case 'active':
        status = flight.live?.is_ground ? 'departed' : 'in_air';
        break;
      case 'landed':
        status = 'landed';
        break;
      case 'cancelled':
        status = 'cancelled';
        break;
      case 'diverted':
        status = 'diverted';
        break;
      case 'scheduled':
        status = totalDelay > 30 ? 'delayed' : 'scheduled';
        break;
    }

    // CRITICAL: Aviationstack returns times in LOCAL timezone formatted as UTC!
    // e.g., "2025-11-23T19:33:00+00:00" means 7:33 PM local time, NOT 7:33 PM UTC
    // We need to parse these as local times and convert to actual UTC
    
    const parseAviationstackTime = (timeStr: string, timezone: string): Date => {
      // Parse the "UTC" string as if it's a local time in the airport's timezone
      const localDate = new Date(timeStr);
      const year = localDate.getUTCFullYear();
      const month = localDate.getUTCMonth();
      const day = localDate.getUTCDate();
      const hours = localDate.getUTCHours();
      const minutes = localDate.getUTCMinutes();
      const seconds = localDate.getUTCSeconds();
      
      // Create a date object representing this time in the local timezone
      const localDateObj = new Date(year, month, day, hours, minutes, seconds);
      
      // Convert from local timezone to UTC
      const utcResult = fromZonedTime(localDateObj, timezone);
      
      // VALIDATION: Log conversion for debugging timezone issues
      console.log(`🕐 [Timezone Convert] "${timeStr}" in ${timezone} → ${utcResult.toISOString()}`);
      
      return utcResult;
    };
    
    const scheduledDep = parseAviationstackTime(flight.departure.scheduled, flight.departure.timezone);
    const scheduledArr = parseAviationstackTime(flight.arrival.scheduled, flight.arrival.timezone);
    
    let estimatedDep: Date | null = null;
    if (flight.departure.estimated && flight.departure.estimated !== flight.departure.scheduled) {
      estimatedDep = parseAviationstackTime(flight.departure.estimated, flight.departure.timezone);
    } else if (departureDelay > 0) {
      // Calculate estimated time from delay field
      estimatedDep = new Date(scheduledDep.getTime() + departureDelay * 60 * 1000);
    }
    
    let estimatedArr: Date | null = null;
    if (flight.arrival.estimated && flight.arrival.estimated !== flight.arrival.scheduled) {
      estimatedArr = parseAviationstackTime(flight.arrival.estimated, flight.arrival.timezone);
    } else if (flight.departure.actual || estimatedDep) {
      // Better calculation: actual_departure + scheduled_flight_duration = estimated_arrival
      // This accounts for the fact that the flight will maintain its scheduled duration
      // from the actual (delayed) departure time, rather than adding delay to scheduled arrival
      const actualDep = flight.departure.actual 
        ? parseAviationstackTime(flight.departure.actual, flight.departure.timezone)
        : estimatedDep;
      
      if (actualDep) {
        // Calculate scheduled flight duration
        const scheduledDuration = scheduledArr.getTime() - scheduledDep.getTime();
        // Apply it from actual departure
        estimatedArr = new Date(actualDep.getTime() + scheduledDuration);
      }
    } else if (totalDelay > 0) {
      // Fallback: add delay to scheduled arrival if we don't have actual departure
      const delayToUse = arrivalDelay > 0 ? arrivalDelay : totalDelay;
      estimatedArr = new Date(scheduledArr.getTime() + delayToUse * 60 * 1000);
    }

    return {
      status,
      departureTime: {
        scheduled: scheduledDep,
        estimated: estimatedDep,
        actual: flight.departure.actual ? parseAviationstackTime(flight.departure.actual, flight.departure.timezone) : null
      },
      arrivalTime: {
        scheduled: scheduledArr,
        estimated: estimatedArr,
        actual: flight.arrival.actual ? parseAviationstackTime(flight.arrival.actual, flight.arrival.timezone) : null
      },
      delayMinutes: totalDelay > 0 ? totalDelay : null,
      gate: flight.departure.gate || null,
      terminal: flight.departure.terminal || null,
      arrivalGate: flight.arrival.gate || null,
      arrivalTerminal: flight.arrival.terminal || null,
      baggageClaim: flight.arrival.baggage || null,
      timezone: {
        departure: flight.departure.timezone,
        arrival: flight.arrival.timezone
      },
      icao24: flight.aircraft?.icao24 || null
    };
  }

  formatStatusForContext(flight: AviationstackFlight): string {
    const status = this.parseFlightStatus(flight);
    
    let formatted = `**${flight.airline.name} ${flight.flight.number}**\n`;
    formatted += `📍 ${flight.departure.iata} → ${flight.arrival.iata}\n`;
    formatted += `✈️ Status: ${status.status.toUpperCase()}\n\n`;

    formatted += `**Departure (${flight.departure.airport})**\n`;
    formatted += `⏰ Scheduled: ${new Date(flight.departure.scheduled).toLocaleString()}\n`;
    if (flight.departure.estimated) {
      formatted += `🕒 Estimated: ${new Date(flight.departure.estimated).toLocaleString()}\n`;
    }
    if (flight.departure.actual) {
      formatted += `✅ Actual: ${new Date(flight.departure.actual).toLocaleString()}\n`;
    }
    if (flight.departure.gate) {
      formatted += `🚪 Gate: ${flight.departure.gate}\n`;
    }
    if (flight.departure.terminal) {
      formatted += `🏢 Terminal: ${flight.departure.terminal}\n`;
    }
    if (flight.departure.delay && flight.departure.delay > 0) {
      formatted += `⏱️ Delay: ${flight.departure.delay} minutes\n`;
    }

    formatted += `\n**Arrival (${flight.arrival.airport})**\n`;
    formatted += `⏰ Scheduled: ${new Date(flight.arrival.scheduled).toLocaleString()}\n`;
    if (flight.arrival.estimated) {
      formatted += `🕒 Estimated: ${new Date(flight.arrival.estimated).toLocaleString()}\n`;
    }
    if (flight.arrival.actual) {
      formatted += `✅ Actual: ${new Date(flight.arrival.actual).toLocaleString()}\n`;
    }
    if (flight.arrival.gate) {
      formatted += `🚪 Gate: ${flight.arrival.gate}\n`;
    }
    if (flight.arrival.terminal) {
      formatted += `🏢 Terminal: ${flight.arrival.terminal}\n`;
    }

    if (flight.live) {
      formatted += `\n**Live Position**\n`;
      formatted += `📍 ${flight.live.latitude.toFixed(4)}°, ${flight.live.longitude.toFixed(4)}°\n`;
      formatted += `✈️ Altitude: ${Math.round(flight.live.altitude)}m\n`;
      formatted += `💨 Speed: ${Math.round(flight.live.speed_horizontal)}km/h\n`;
      formatted += `🧭 Direction: ${Math.round(flight.live.direction)}°\n`;
    }

    return formatted;
  }
}

export const aviationstackAPI = new AviationstackAPI();
