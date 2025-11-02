// Comprehensive Airport Data Service
// Uses mwgg/Airports - 29k+ airports worldwide (FREE, MIT License)
// Auto-refreshes weekly to get latest airport updates

import { readFile, writeFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';

interface Airport {
  icao: string;
  iata: string;
  name: string;
  city: string;
  state?: string;
  country: string;
  elevation: number;
  lat: number;
  lon: number;
  tz: string;
}

interface AirportIndex {
  [key: string]: Airport;
}

const AIRPORTS_DATA_URL = 'https://raw.githubusercontent.com/mwgg/Airports/master/airports.json';
const CACHE_FILE_PATH = path.join(process.cwd(), 'server', 'cached-airports.json');
const CACHE_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

let airportsCache: AirportIndex | null = null;
let lastFetchTime: number = 0;

export class AirportDataService {
  
  // Load airports from cache or fetch fresh data
  async getAirports(): Promise<AirportIndex> {
    const now = Date.now();
    
    // Return cached data if still fresh
    if (airportsCache && (now - lastFetchTime < CACHE_DURATION_MS)) {
      return airportsCache;
    }
    
    // Try to load from disk cache first
    if (existsSync(CACHE_FILE_PATH)) {
      try {
        const fileData = await readFile(CACHE_FILE_PATH, 'utf-8');
        const cached = JSON.parse(fileData);
        
        // Check if disk cache is still fresh
        if (cached.timestamp && (now - cached.timestamp < CACHE_DURATION_MS)) {
          console.log('[AirportData] ✅ Loaded from disk cache - 29k+ airports');
          airportsCache = cached.data;
          lastFetchTime = cached.timestamp;
          return airportsCache;
        }
      } catch (error) {
        console.error('[AirportData] Error reading cache file:', error);
      }
    }
    
    // Fetch fresh data from GitHub
    console.log('[AirportData] 🔄 Fetching fresh airport data from GitHub...');
    try {
      const response = await fetch(AIRPORTS_DATA_URL);
      if (!response.ok) {
        throw new Error(`GitHub fetch failed: ${response.status}`);
      }
      
      const data: AirportIndex = await response.json();
      
      // Save to disk cache
      await writeFile(
        CACHE_FILE_PATH,
        JSON.stringify({ data, timestamp: now }, null, 2),
        'utf-8'
      );
      
      airportsCache = data;
      lastFetchTime = now;
      
      const count = Object.keys(data).length;
      console.log(`[AirportData] ✅ Fetched ${count.toLocaleString()} airports from GitHub`);
      
      return airportsCache;
    } catch (error) {
      console.error('[AirportData] ⚠️ Failed to fetch from GitHub:', error);
      
      // If fetch fails, try to use stale disk cache
      if (existsSync(CACHE_FILE_PATH)) {
        try {
          const fileData = await readFile(CACHE_FILE_PATH, 'utf-8');
          const cached = JSON.parse(fileData);
          console.log('[AirportData] 📦 Using stale cache as fallback');
          airportsCache = cached.data;
          lastFetchTime = cached.timestamp;
          return airportsCache;
        } catch (cacheError) {
          console.error('[AirportData] Failed to read stale cache:', cacheError);
        }
      }
      
      throw new Error('Unable to load airport data');
    }
  }
  
  // Get airport by IATA code
  async getAirportByCode(code: string): Promise<Airport | null> {
    const airports = await this.getAirports();
    const codeUpper = code.toUpperCase();
    
    // Search through all airports for exact IATA match
    for (const airport of Object.values(airports)) {
      if (airport.iata && airport.iata.toUpperCase() === codeUpper) {
        return airport;
      }
    }
    
    return null;
  }
  
  // Search airports by query (IATA code, city, or name)
  async searchAirports(query: string, limit: number = 10): Promise<Airport[]> {
    const airports = await this.getAirports();
    const queryLower = query.toLowerCase();
    
    const results: Airport[] = [];
    
    // First pass: exact IATA matches (highest priority)
    for (const airport of Object.values(airports)) {
      if (airport.iata && airport.iata.toLowerCase() === queryLower) {
        results.push(airport);
      }
    }
    
    // Second pass: starts with matches for IATA, city, or name
    if (results.length < limit) {
      for (const airport of Object.values(airports)) {
        if (results.length >= limit) break;
        
        // Skip if already in results
        if (results.some(r => r.icao === airport.icao)) continue;
        
        const iataMatch = airport.iata && airport.iata.toLowerCase().startsWith(queryLower);
        const cityMatch = airport.city && airport.city.toLowerCase().startsWith(queryLower);
        const nameMatch = airport.name && airport.name.toLowerCase().startsWith(queryLower);
        
        if (iataMatch || cityMatch || nameMatch) {
          results.push(airport);
        }
      }
    }
    
    // Third pass: contains matches
    if (results.length < limit) {
      for (const airport of Object.values(airports)) {
        if (results.length >= limit) break;
        
        // Skip if already in results
        if (results.some(r => r.icao === airport.icao)) continue;
        
        const iataMatch = airport.iata && airport.iata.toLowerCase().includes(queryLower);
        const cityMatch = airport.city && airport.city.toLowerCase().includes(queryLower);
        const nameMatch = airport.name && airport.name.toLowerCase().includes(queryLower);
        
        if (iataMatch || cityMatch || nameMatch) {
          results.push(airport);
        }
      }
    }
    
    // Filter out airports without IATA codes (landing strips, heliports, etc.)
    // and return only commercial airports
    return results
      .filter(airport => airport.iata && airport.iata.length === 3)
      .slice(0, limit);
  }
  
  // Force refresh airport data
  async refreshAirportData(): Promise<void> {
    console.log('[AirportData] 🔄 Forcing airport data refresh...');
    lastFetchTime = 0; // Reset cache timestamp
    airportsCache = null; // Clear memory cache
    await this.getAirports();
  }
}

// Export singleton instance
export const airportDataService = new AirportDataService();
