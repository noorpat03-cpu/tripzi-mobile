import axios from 'axios';

interface KiwiSearchParams {
  flyFrom: string;
  flyTo: string;
  dateFrom: string;
  dateTo: string;
  adults?: number;
  flightNumber?: string;
}

interface KiwiRoute {
  id: string;
  flyFrom: string;
  flyTo: string;
  airline: string;
  flight_no: number;
  operating_carrier: string;
  local_departure: string;
  local_arrival: string;
  duration: { total: number };
}

interface KiwiSearchResult {
  price: number;
  deep_link: string;
  route: KiwiRoute[];
  booking_token: string;
}

export class KiwiSearchService {
  private readonly baseUrl = 'https://api.skypicker.com';
  private readonly partnerId = process.env.KIWI_AFFILIATE_ID || 'picky';

  async searchFlights(params: KiwiSearchParams): Promise<KiwiSearchResult[]> {
    try {
      // Convert YYYY-MM-DD to DD/MM/YYYY for Kiwi.com API
      const convertDateFormat = (isoDate: string): string => {
        const [year, month, day] = isoDate.split('-');
        return `${day}/${month}/${year}`;
      };

      const dateFrom = convertDateFormat(params.dateFrom);
      const dateTo = params.dateTo ? convertDateFormat(params.dateTo) : dateFrom;

      const queryParams = new URLSearchParams({
        fly_from: params.flyFrom,
        fly_to: params.flyTo,
        date_from: dateFrom,
        date_to: dateTo,
        adults: String(params.adults || 1),
        partner: this.partnerId,
        curr: 'USD',
        locale: 'en',
        max_stopovers: '0',
        limit: '50',
        sort: 'price',
        ...(params.flightNumber && { flight_no: params.flightNumber })
      });

      console.log(`[Kiwi Search] Searching with date format: ${dateFrom} (converted from ${params.dateFrom}), adults: ${params.adults || 1}`);

      const response = await axios.get(`${this.baseUrl}/flights`, {
        params: queryParams,
        timeout: 10000
      });

      if (!response.data?.data) {
        console.log('[Kiwi Search] No flights found in response');
        return [];
      }

      return response.data.data.map((flight: any) => ({
        price: flight.price,
        deep_link: flight.deep_link,
        route: flight.route,
        booking_token: flight.booking_token
      }));
    } catch (error) {
      if (axios.isAxiosError(error)) {
        console.error('[Kiwi Search] API Error:', error.response?.status, error.response?.data);
      } else {
        console.error('[Kiwi Search] Error:', error);
      }
      return [];
    }
  }

  async getPricingForFlight(
    departureIata: string, 
    arrivalIata: string, 
    date: string, 
    flightNumber?: string
  ): Promise<{ price: number; deepLink: string } | null> {
    try {
      const results = await this.searchFlights({
        flyFrom: departureIata,
        flyTo: arrivalIata,
        dateFrom: date,
        dateTo: date,
        flightNumber
      });

      if (results.length === 0) {
        return null;
      }

      // If flight number specified, try to match exact flight
      if (flightNumber) {
        const exactMatch = results.find(r => 
          r.route.some(route => 
            route.flight_no === parseInt(flightNumber.replace(/\D/g, ''))
          )
        );
        
        if (exactMatch) {
          return {
            price: exactMatch.price,
            deepLink: exactMatch.deep_link
          };
        }
      }

      // Return cheapest option
      return {
        price: results[0].price,
        deepLink: results[0].deep_link
      };
    } catch (error) {
      console.error('[Kiwi Pricing] Error:', error);
      return null;
    }
  }

  async searchWithPricing(
    departureCity: string,
    arrivalCity: string,
    date: string,
    departureIata: string,
    arrivalIata: string
  ) {
    try {
      const results = await this.searchFlights({
        flyFrom: departureIata,
        flyTo: arrivalIata,
        dateFrom: date,
        dateTo: date,
        adults: 1
      });

      console.log(`[Kiwi Search] Found ${results.length} pricing options for ${departureIata} → ${arrivalIata}`);
      
      return results;
    } catch (error) {
      console.error('[Kiwi Search with Pricing] Error:', error);
      return [];
    }
  }
}

export const kiwiSearchService = new KiwiSearchService();
