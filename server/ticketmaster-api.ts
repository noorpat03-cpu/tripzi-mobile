import axios from 'axios';

const TICKETMASTER_API_KEY = process.env.TICKETMASTER_API_KEY;
const BASE_URL = 'https://app.ticketmaster.com/discovery/v2';

export interface TicketmasterEvent {
  id: string;
  name: string;
  url: string;
  dates: {
    start: {
      localDate: string;
      localTime?: string;
      dateTime?: string;
    };
    timezone?: string;
  };
  _embedded?: {
    venues?: Array<{
      name: string;
      city?: { name: string };
      state?: { name: string };
      country?: { name: string };
      address?: { line1: string };
    }>;
    attractions?: Array<{
      name: string;
      id: string;
    }>;
  };
  priceRanges?: Array<{
    min: number;
    max: number;
    currency: string;
  }>;
  info?: string;
  pleaseNote?: string;
  images?: Array<{
    url: string;
    width: number;
    height: number;
  }>;
  classifications?: Array<{
    segment?: { name: string };
    genre?: { name: string };
    subGenre?: { name: string };
  }>;
}

export interface TicketmasterSearchParams {
  keyword?: string;
  city?: string;
  stateCode?: string;
  countryCode?: string;
  startDateTime?: string;
  endDateTime?: string;
  classificationName?: string;
  size?: number;
  sort?: string;
}

export interface TicketmasterSearchResponse {
  events: TicketmasterEvent[];
  totalElements: number;
  page: {
    size: number;
    totalElements: number;
    totalPages: number;
    number: number;
  };
}

export class TicketmasterAPI {
  private apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = apiKey || TICKETMASTER_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ Ticketmaster API key not configured');
    }
  }

  async searchEvents(params: TicketmasterSearchParams): Promise<TicketmasterSearchResponse> {
    if (!this.apiKey) {
      throw new Error('Ticketmaster API key not configured');
    }

    try {
      console.log('🎫 Ticketmaster API Search:', params);

      const queryParams: any = {
        apikey: this.apiKey,
        size: params.size || 20,
        sort: params.sort || 'date,asc'
      };

      if (params.keyword) queryParams.keyword = params.keyword;
      if (params.city) queryParams.city = params.city;
      if (params.stateCode) queryParams.stateCode = params.stateCode;
      if (params.countryCode) queryParams.countryCode = params.countryCode;
      if (params.startDateTime) queryParams.startDateTime = params.startDateTime;
      if (params.endDateTime) queryParams.endDateTime = params.endDateTime;
      if (params.classificationName) queryParams.classificationName = params.classificationName;

      const response = await axios.get(`${BASE_URL}/events.json`, {
        params: queryParams,
        timeout: 10000
      });

      const events = response.data._embedded?.events || [];
      const page = response.data.page || {
        size: 0,
        totalElements: 0,
        totalPages: 0,
        number: 0
      };

      console.log(`✅ Ticketmaster found ${events.length} events (total: ${page.totalElements})`);

      return {
        events,
        totalElements: page.totalElements,
        page
      };
    } catch (error: any) {
      console.error('❌ Ticketmaster API Error:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });

      // Return empty results instead of throwing
      return {
        events: [],
        totalElements: 0,
        page: {
          size: 0,
          totalElements: 0,
          totalPages: 0,
          number: 0
        }
      };
    }
  }

  formatEventForContext(event: TicketmasterEvent): string {
    const venue = event._embedded?.venues?.[0];
    const attraction = event._embedded?.attractions?.[0];
    const date = event.dates.start.localDate;
    const time = event.dates.start.localTime || '';
    const location = venue 
      ? `${venue.name}, ${venue.city?.name || ''}, ${venue.state?.name || venue.country?.name || ''}`
      : 'Venue TBA';
    
    const priceInfo = event.priceRanges?.[0]
      ? `$${event.priceRanges[0].min}-$${event.priceRanges[0].max}`
      : 'Price TBA';

    let formatted = `**${event.name}**\n`;
    formatted += `📅 ${date}${time ? ` at ${time}` : ''}\n`;
    formatted += `📍 ${location}\n`;
    formatted += `💵 ${priceInfo}\n`;
    formatted += `🎟️ ${event.url}\n`;
    
    if (event.info) {
      formatted += `ℹ️ ${event.info}\n`;
    }

    return formatted;
  }
}

export const ticketmasterAPI = new TicketmasterAPI();
