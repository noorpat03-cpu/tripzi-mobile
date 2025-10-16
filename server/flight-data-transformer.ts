// Transforms scraped flight data to Amadeus-compatible format
import { AirportDataService, AirlineDataService, DateTimeUtils } from './shared-data-utils';

export interface ScrapedFlight {
  price: number;
  stops: number;
  airline: string;
  departure: {
    airport: string;
    time: string;
    date: string;
  };
  arrival: {
    airport: string;
    time: string;
    date: string;
  };
  duration: string;
}

export interface AmadeusCompatibleFlight {
  id: string;
  price: {
    total: string;
    currency: string;
  };
  itineraries: Array<{
    duration: string;
    segments: Array<{
      departure: {
        iataCode: string;
        at: string;
        originalTime?: string; // Preserve original time from scraper for accurate display
      };
      arrival: {
        iataCode: string;
        at: string;
        originalTime?: string; // Preserve original time from scraper for accurate display
      };
      carrierCode: string;
      number: string;
      aircraft: {
        code: string;
      };
      duration: string;
      numberOfStops: number;
    }>;
  }>;
  validatingAirlineCodes: string[];
  numberOfBookableSeats: number;
  source: string;
}

export class FlightDataTransformer {
  static transformToAmadeusFormat(
    scrapedFlights: ScrapedFlight[],
    searchYear?: number
  ): AmadeusCompatibleFlight[] {
    return scrapedFlights.map((flight, index) => ({
      id: `custom-scraper-${Date.now()}-${index}`,
      price: {
        total: flight.price.toString(),
        currency: 'USD'
      },
      itineraries: [{
        duration: DateTimeUtils.convertDurationToISO(flight.duration),
        segments: [{
          departure: {
            iataCode: AirportDataService.getAirportCode(flight.departure.airport),
            at: DateTimeUtils.parseFlightDateTime(
              flight.departure.date,
              flight.departure.time,
              searchYear
            ),
            // Preserve original time for display
            originalTime: flight.departure.time
          },
          arrival: {
            iataCode: AirportDataService.getAirportCode(flight.arrival.airport),
            at: DateTimeUtils.parseFlightDateTime(
              flight.arrival.date,
              flight.arrival.time,
              searchYear
            ),
            // Preserve original time for display
            originalTime: flight.arrival.time
          },
          carrierCode: AirlineDataService.getAirlineCode(flight.airline),
          number: this.generateFlightNumber(flight.departure.time),
          aircraft: {
            code: '320' // Default
          },
          duration: DateTimeUtils.convertDurationToISO(flight.duration),
          numberOfStops: flight.stops
        }]
      }],
      validatingAirlineCodes: [AirlineDataService.getAirlineCode(flight.airline)],
      numberOfBookableSeats: 9,
      source: 'custom-scraper'
    }));
  }

  static extractSearchYear(departureDate: string): number {
    // Extract year from date string (YYYY-MM-DD format)
    const yearMatch = departureDate.match(/^(\d{4})-/);
    return yearMatch ? parseInt(yearMatch[1]) : new Date().getFullYear();
  }

  static generateFlightNumber(departureTime: string): string {
    // Generate flight number from departure time
    // Input: "6:15 AM" or "14:30" or "2:45 PM"
    // Output: "0615" or "1430" or "1445"
    
    try {
      // Parse time string
      const timeMatch = departureTime.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (!timeMatch) {
        // Fallback: use timestamp-based number
        return String(Date.now() % 10000).padStart(4, '0');
      }
      
      let hours = parseInt(timeMatch[1]);
      const minutes = parseInt(timeMatch[2]);
      const period = timeMatch[3]?.toUpperCase();
      
      // Convert to 24-hour format if AM/PM is present
      if (period === 'PM' && hours !== 12) {
        hours += 12;
      } else if (period === 'AM' && hours === 12) {
        hours = 0;
      }
      
      // Format as 4-digit number (HHMM)
      const flightNumber = `${String(hours).padStart(2, '0')}${String(minutes).padStart(2, '0')}`;
      return flightNumber;
    } catch (error) {
      // Fallback to random 4-digit number
      return String(Math.floor(1000 + Math.random() * 9000));
    }
  }
}
