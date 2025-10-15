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
      };
      arrival: {
        iataCode: string;
        at: string;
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
            )
          },
          arrival: {
            iataCode: AirportDataService.getAirportCode(flight.arrival.airport),
            at: DateTimeUtils.parseFlightDateTime(
              flight.arrival.date,
              flight.arrival.time,
              searchYear
            )
          },
          carrierCode: AirlineDataService.getAirlineCode(flight.airline),
          number: '0000', // Not available from scraping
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
}
