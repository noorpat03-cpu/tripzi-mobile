/**
 * OpenSky Service Wrapper - Simplified interface for FlightWatch
 */

import { OpenSkyAPI, OpenSkyStateVector } from './opensky-api';

export class OpenSkyService {
  private api: OpenSkyAPI;

  constructor() {
    // Initialize with OAuth2 credentials if available
    const credentials = process.env.OPENSKY_CLIENT_ID && process.env.OPENSKY_CLIENT_SECRET
      ? {
          username: process.env.OPENSKY_CLIENT_ID,
          password: process.env.OPENSKY_CLIENT_SECRET
        }
      : undefined;

    this.api = new OpenSkyAPI(credentials);
  }

  /**
   * Get current state of an aircraft by ICAO24 hex code
   */
  async getAircraftState(icao24: string): Promise<OpenSkyStateVector | null> {
    try {
      const position = await this.api.getFlightByIcao24(icao24);
      
      if (!position) {
        return null;
      }

      // Convert to StateVector format
      const stateVector: OpenSkyStateVector = {
        icao24: position.icao24,
        callsign: position.callsign,
        origin_country: '', // Not provided by getFlightByIcao24
        time_position: position.timestamp,
        last_contact: position.timestamp,
        longitude: position.longitude,
        latitude: position.latitude,
        baro_altitude: position.altitude,
        on_ground: position.onGround,
        velocity: position.velocity,
        true_track: position.heading,
        vertical_rate: position.verticalRate,
        sensors: null,
        geo_altitude: position.altitude,
        squawk: position.squawk,
        spi: position.emergency,
        position_source: 0,
      };

      return stateVector;
    } catch (error) {
      console.error(`❌ [OpenSkyService] Error fetching aircraft ${icao24}:`, error);
      return null;
    }
  }
}
