import axios from 'axios';

const BASE_URL = 'https://opensky-network.org/api';
const AUTH_URL = 'https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token';

export interface OpenSkyStateVector {
  icao24: string;
  callsign: string | null;
  origin_country: string;
  time_position: number | null;
  last_contact: number;
  longitude: number | null;
  latitude: number | null;
  baro_altitude: number | null;
  on_ground: boolean;
  velocity: number | null;
  true_track: number | null;
  vertical_rate: number | null;
  sensors: number[] | null;
  geo_altitude: number | null;
  squawk: string | null;
  spi: boolean;
  position_source: number;
}

interface OAuth2Token {
  access_token: string;
  expires_in: number;
  token_type: string;
}

export interface OpenSkyFlightPosition {
  icao24: string;
  callsign: string | null;
  latitude: number;
  longitude: number;
  altitude: number;
  velocity: number;
  heading: number;
  verticalRate: number;
  onGround: boolean;
  timestamp: number;
  squawk: string | null;
  emergency: boolean;
}

export interface OpenSkySearchParams {
  icao24?: string;
  callsign?: string;
  time?: number;
  bbox?: {
    lomin: number;
    lamin: number;
    lomax: number;
    lamax: number;
  };
}

export class OpenSkyAPI {
  private clientId?: string;
  private clientSecret?: string;
  private accessToken?: string;
  private tokenExpiry?: number;

  constructor(credentials?: { username: string; password: string }) {
    // OAuth2 client credentials (new accounts use client_id as username)
    this.clientId = credentials?.username;
    this.clientSecret = credentials?.password;
    
    if (this.clientId && this.clientSecret) {
      console.log('✅ OpenSky API authenticated (OAuth2) - 4,000 API credits/day (120,000/month)');
    } else {
      console.log('ℹ️ OpenSky API running in anonymous mode (400 requests/day limit)');
    }
  }

  private async getAccessToken(): Promise<string | null> {
    if (!this.clientId || !this.clientSecret) {
      return null;
    }

    // Return cached token if still valid (with 60s buffer)
    if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry - 60000) {
      return this.accessToken;
    }

    try {
      const params = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: this.clientId,
        client_secret: this.clientSecret
      });

      const response = await axios.post<OAuth2Token>(AUTH_URL, params.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000
      });

      this.accessToken = response.data.access_token;
      this.tokenExpiry = Date.now() + (response.data.expires_in * 1000);
      
      console.log('✅ OpenSky OAuth2 token obtained (expires in 30 minutes)');
      return this.accessToken;
    } catch (error: any) {
      console.error('❌ Failed to obtain OpenSky OAuth2 token:', error.message);
      return null;
    }
  }

  private async getAuthHeaders(): Promise<Record<string, string>> {
    const token = await this.getAccessToken();
    if (token) {
      return { 'Authorization': `Bearer ${token}` };
    }
    return {};
  }

  async getFlightByIcao24(icao24: string): Promise<OpenSkyFlightPosition | null> {
    try {
      console.log(`✈️ OpenSky API: Fetching flight data for ICAO24 ${icao24}`);

      const authHeaders = await this.getAuthHeaders();
      const response = await axios.get(`${BASE_URL}/states/all`, {
        params: { icao24 },
        headers: authHeaders,
        timeout: 10000
      });

      const states = response.data.states as any[];
      if (!states || states.length === 0) {
        console.log(`⚠️ No flight data found for ICAO24 ${icao24}`);
        return null;
      }

      const state = states[0];
      const position = this.parseStateVector(state);
      
      console.log(`✅ OpenSky: Found flight ${position.callsign || icao24} at (${position.latitude}, ${position.longitude})`);
      
      return position;
    } catch (error: any) {
      console.error('❌ OpenSky API Error:', {
        message: error.message,
        status: error.response?.status,
        icao24
      });
      return null;
    }
  }

  async getFlightByCallsign(callsign: string): Promise<OpenSkyFlightPosition | null> {
    try {
      console.log(`✈️ OpenSky API: Fetching flight data for callsign ${callsign}`);

      const authHeaders = await this.getAuthHeaders();
      const response = await axios.get(`${BASE_URL}/states/all`, {
        headers: authHeaders,
        timeout: 10000
      });

      const states = response.data.states as any[];
      if (!states || states.length === 0) {
        console.log(`⚠️ No flight data found`);
        return null;
      }

      const matchingState = states.find((state) => 
        state[1]?.trim().toUpperCase() === callsign.trim().toUpperCase()
      );

      if (!matchingState) {
        console.log(`⚠️ No flight found with callsign ${callsign}`);
        return null;
      }

      const position = this.parseStateVector(matchingState);
      console.log(`✅ OpenSky: Found flight ${callsign} at (${position.latitude}, ${position.longitude})`);
      
      return position;
    } catch (error: any) {
      console.error('❌ OpenSky API Error:', {
        message: error.message,
        status: error.response?.status,
        callsign
      });
      return null;
    }
  }

  async searchFlightsByAirlineAndNumber(airline: string, flightNumber: string): Promise<OpenSkyFlightPosition[]> {
    try {
      const callsign = `${airline.toUpperCase()}${flightNumber}`.trim();
      console.log(`✈️ OpenSky API: Searching for flight ${airline} ${flightNumber} (callsign: ${callsign})`);

      const authHeaders = await this.getAuthHeaders();
      const response = await axios.get(`${BASE_URL}/states/all`, {
        headers: authHeaders,
        timeout: 10000
      });

      const states = response.data.states as any[];
      if (!states || states.length === 0) {
        return [];
      }

      const matchingStates = states.filter((state) => {
        const stateCallsign = state[1]?.trim().toUpperCase();
        return stateCallsign?.startsWith(callsign);
      });

      const positions = matchingStates
        .map((state) => this.parseStateVector(state))
        .filter((pos) => pos.latitude !== 0 && pos.longitude !== 0);

      console.log(`✅ OpenSky: Found ${positions.length} matching flights`);
      
      return positions;
    } catch (error: any) {
      console.error('❌ OpenSky API Error:', {
        message: error.message,
        status: error.response?.status,
        airline,
        flightNumber
      });
      return [];
    }
  }

  private parseStateVector(state: any[]): OpenSkyFlightPosition {
    const [
      icao24,
      callsign,
      origin_country,
      time_position,
      last_contact,
      longitude,
      latitude,
      baro_altitude,
      on_ground,
      velocity,
      true_track,
      vertical_rate,
      sensors,
      geo_altitude,
      squawk,
      spi,
      position_source
    ] = state;

    const isEmergency = squawk === '7700' || squawk === '7600' || squawk === '7500';

    return {
      icao24: icao24?.trim() || '',
      callsign: callsign?.trim() || null,
      latitude: latitude || 0,
      longitude: longitude || 0,
      altitude: geo_altitude || baro_altitude || 0,
      velocity: velocity || 0,
      heading: true_track || 0,
      verticalRate: vertical_rate || 0,
      onGround: on_ground || false,
      timestamp: last_contact || Date.now() / 1000,
      squawk: squawk?.trim() || null,
      emergency: isEmergency
    };
  }

  isEmergencySquawk(squawk: string | null): boolean {
    if (!squawk) return false;
    return ['7700', '7600', '7500'].includes(squawk);
  }

  getEmergencyType(squawk: string | null): string | null {
    switch (squawk) {
      case '7700':
        return 'GENERAL_EMERGENCY';
      case '7600':
        return 'RADIO_FAILURE';
      case '7500':
        return 'HIJACK';
      default:
        return null;
    }
  }

  formatPositionForContext(position: OpenSkyFlightPosition): string {
    let formatted = `**Flight ${position.callsign || position.icao24}**\n`;
    formatted += `📍 Position: ${position.latitude.toFixed(4)}°, ${position.longitude.toFixed(4)}°\n`;
    formatted += `✈️ Altitude: ${Math.round(position.altitude)}m (${Math.round(position.altitude * 3.28084)}ft)\n`;
    formatted += `💨 Speed: ${Math.round(position.velocity * 1.944)}kts\n`;
    formatted += `🧭 Heading: ${Math.round(position.heading)}°\n`;
    formatted += `📈 Vertical Rate: ${Math.round(position.verticalRate)}m/s\n`;
    formatted += `🛬 On Ground: ${position.onGround ? 'Yes' : 'No'}\n`;

    if (position.emergency) {
      formatted += `\n🚨 **EMERGENCY**: ${this.getEmergencyType(position.squawk)} (Squawk ${position.squawk})\n`;
    }

    return formatted;
  }
}

// Initialize with credentials from environment if available
const openskyCredentials = process.env.OPENSKY_CLIENT_ID && process.env.OPENSKY_CLIENT_SECRET
  ? {
      username: process.env.OPENSKY_CLIENT_ID,
      password: process.env.OPENSKY_CLIENT_SECRET
    }
  : undefined;

export const openskyAPI = new OpenSkyAPI(openskyCredentials);
