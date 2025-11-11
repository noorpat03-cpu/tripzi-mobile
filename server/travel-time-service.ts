/**
 * Travel Time Service - Calculate drive time to airport
 * Uses user's current location (if available) or home address
 * Powered by Mapbox Directions API (free tier: 100k requests/month)
 */

import axios from 'axios';
import { db } from './db';
import { users, locationHistory } from '../shared/schema';
import { eq, and, desc, gte } from 'drizzle-orm';

interface TravelTimeResult {
  durationMinutes: number;
  distanceMiles: number;
  departureLocation: string;
  route: string;
  trafficLevel: 'light' | 'moderate' | 'heavy' | 'unknown';
  source: 'current_location' | 'home_address' | 'unavailable';
}

export class TravelTimeService {
  private static readonly MAPBOX_API_KEY = process.env.VITE_MAPBOX_ACCESS_TOKEN;
  private static readonly MAPBOX_DIRECTIONS_URL = 'https://api.mapbox.com/directions/v5/mapbox/driving-traffic';
  
  /**
   * Get travel time from user's location to airport
   */
  static async getTravelTimeToAirport(
    userId: string,
    airportCode: string,
    departureTime: Date
  ): Promise<TravelTimeResult | null> {
    try {
      // Step 1: Get user's current location (if sharing) or fall back to home address
      const userLocation = await this.getUserLocation(userId);
      if (!userLocation) {
        console.warn(`[TravelTime] No location found for user ${userId}`);
        return null;
      }
      
      // Step 2: Get airport coordinates
      const airportCoords = await this.getAirportCoordinates(airportCode);
      if (!airportCoords) {
        console.warn(`[TravelTime] No coordinates found for airport ${airportCode}`);
        return null;
      }
      
      // Step 3: Calculate route using Mapbox Directions API
      const travelTime = await this.calculateRoute(
        userLocation.coordinates,
        airportCoords,
        departureTime
      );
      
      if (!travelTime) {
        return null;
      }
      
      return {
        ...travelTime,
        departureLocation: userLocation.address,
        source: userLocation.source
      };
      
    } catch (error) {
      console.error('[TravelTime] Error calculating travel time:', error);
      return null;
    }
  }
  
  /**
   * Get user's current location (shared location or home address)
   */
  private static async getUserLocation(userId: string): Promise<{
    coordinates: [number, number];
    address: string;
    source: 'current_location' | 'home_address';
  } | null> {
    try {
      // Try shared location first (last 30 minutes)
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const recentLocation = await db.query.locationHistory.findFirst({
        where: and(
          eq(locationHistory.userId, userId),
          gte(locationHistory.timestamp, thirtyMinutesAgo)
        ),
        orderBy: desc(locationHistory.timestamp)
      });
      
      if (recentLocation && recentLocation.latitude && recentLocation.longitude) {
        console.log(`[TravelTime] Using current location for user ${userId}`);
        return {
          coordinates: [recentLocation.longitude, recentLocation.latitude],
          address: recentLocation.address || 'Current location',
          source: 'current_location'
        };
      }
      
      // Fall back to home address from user profile
      const user = await db.query.users.findFirst({
        where: eq(users.id, userId)
      });
      
      if (user?.homeAirport || user?.preferences?.homeCity) {
        // Use home airport coordinates or geocode home city
        const homeAirport = user.homeAirport;
        if (homeAirport) {
          const homeCoords = await this.getAirportCoordinates(homeAirport);
          if (homeCoords) {
            console.log(`[TravelTime] Using home airport ${homeAirport} for user ${userId}`);
            return {
              coordinates: homeCoords,
              address: `Home (${homeAirport})`,
              source: 'home_address'
            };
          }
        }
      }
      
      return null;
    } catch (error) {
      console.error('[TravelTime] Error getting user location:', error);
      return null;
    }
  }
  
  /**
   * Get airport coordinates from database
   */
  private static async getAirportCoordinates(iataCode: string): Promise<[number, number] | null> {
    try {
      const { airportDataService } = await import('./airport-data-service');
      const airports = await airportDataService.getAirports();
      
      const code = iataCode.toUpperCase();
      for (const airport of Object.values(airports)) {
        if (airport.iata === code && airport.lat && airport.lon) {
          return [airport.lon, airport.lat];
        }
      }
      
      return null;
    } catch (error) {
      console.error(`[TravelTime] Error looking up airport ${iataCode}:`, error);
      return null;
    }
  }
  
  /**
   * Calculate route using Mapbox Directions API with traffic
   */
  private static async calculateRoute(
    origin: [number, number],
    destination: [number, number],
    departureTime: Date
  ): Promise<Omit<TravelTimeResult, 'departureLocation' | 'source'> | null> {
    try {
      if (!this.MAPBOX_API_KEY) {
        console.warn('[TravelTime] Mapbox API key not configured');
        return null;
      }
      
      const coordinates = `${origin[0]},${origin[1]};${destination[0]},${destination[1]}`;
      const url = `${this.MAPBOX_DIRECTIONS_URL}/${coordinates}`;
      
      const response = await axios.get(url, {
        params: {
          access_token: this.MAPBOX_API_KEY,
          geometries: 'geojson',
          overview: 'simplified',
          steps: false,
          annotations: 'duration,distance'
        },
        timeout: 5000
      });
      
      if (!response.data.routes || response.data.routes.length === 0) {
        console.warn('[TravelTime] No route found');
        return null;
      }
      
      const route = response.data.routes[0];
      const durationMinutes = Math.ceil(route.duration / 60);
      const distanceMiles = Math.round(route.distance / 1609.34 * 10) / 10; // meters to miles, 1 decimal
      
      // Determine traffic level based on duration vs. distance
      // Average highway speed: 60 mph = 1 mile/minute
      // Average city speed: 30 mph = 0.5 mile/minute
      const avgSpeed = distanceMiles / durationMinutes; // miles per minute
      let trafficLevel: 'light' | 'moderate' | 'heavy' | 'unknown' = 'unknown';
      
      if (avgSpeed > 0.8) { // > 48 mph
        trafficLevel = 'light';
      } else if (avgSpeed > 0.5) { // 30-48 mph
        trafficLevel = 'moderate';
      } else if (avgSpeed > 0) { // < 30 mph
        trafficLevel = 'heavy';
      }
      
      console.log(`[TravelTime] Route calculated: ${durationMinutes} min, ${distanceMiles} mi (${trafficLevel} traffic)`);
      
      return {
        durationMinutes,
        distanceMiles,
        route: route.geometry ? JSON.stringify(route.geometry) : '',
        trafficLevel
      };
      
    } catch (error: any) {
      if (error.response?.status === 429) {
        console.error('[TravelTime] Mapbox API rate limit exceeded');
      } else {
        console.error('[TravelTime] Error calculating route:', error.message);
      }
      return null;
    }
  }
  
  /**
   * Format travel time into human-readable string
   */
  static formatTravelTime(result: TravelTimeResult): string {
    const { durationMinutes, distanceMiles, departureLocation, trafficLevel } = result;
    
    const hours = Math.floor(durationMinutes / 60);
    const mins = durationMinutes % 60;
    
    let timeStr = '';
    if (hours > 0) {
      timeStr = `${hours} hour${hours > 1 ? 's' : ''}`;
      if (mins > 0) {
        timeStr += ` ${mins} min`;
      }
    } else {
      timeStr = `${mins} minutes`;
    }
    
    const trafficEmoji = {
      'light': '🟢',
      'moderate': '🟡',
      'heavy': '🔴',
      'unknown': '⚪'
    }[trafficLevel];
    
    const trafficText = {
      'light': '(light traffic)',
      'moderate': '(moderate traffic)',
      'heavy': '(heavy traffic expected)',
      'unknown': ''
    }[trafficLevel];
    
    return `${trafficEmoji} **${timeStr}** from ${departureLocation} - ${distanceMiles} miles ${trafficText}`;
  }
}
