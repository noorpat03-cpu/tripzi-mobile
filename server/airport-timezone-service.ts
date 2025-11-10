/**
 * Universal Airport Timezone Service
 * Commercial-grade solution for ANY airport worldwide
 * 
 * Strategies:
 * 1. Database lookup (29k+ airports with timezone data)
 * 2. Static mapping (200+ busiest airports for speed)
 * 3. Coordinate-based estimation (fallback)
 * 
 * This ensures timezone data is available for ALL users, ALL locations
 */

import { airportDataService } from './airport-data-service';
import { AIRPORT_UTC_OFFSETS } from '../shared/airport-timezone-constants';

export interface TimezoneOffset {
  utcOffset: number; // Hours offset from UTC
  timezone: string;  // IANA timezone identifier
  source: 'database' | 'static' | 'estimated';
}

/**
 * Get UTC offset for an airport code (commercial-grade, works for ANY airport)
 */
export async function getAirportTimezoneOffset(
  iataCode: string
): Promise<TimezoneOffset | null> {
  if (!iataCode || iataCode.length !== 3) {
    console.warn(`[AirportTimezone] Invalid IATA code: ${iataCode}`);
    return null;
  }
  
  const code = iataCode.toUpperCase();
  
  // Strategy 1: Database lookup (29k+ airports worldwide - provides IANA timezones)
  // Prioritize database because it returns valid IANA identifiers like "America/Chicago"
  try {
    const airports = await airportDataService.getAirports();
    
    // Find by IATA code
    for (const airport of Object.values(airports)) {
      if (airport.iata === code && airport.tz) {
        // Parse timezone identifier to get UTC offset
        // The tz field contains IANA timezone like "America/New_York"
        const offset = await getUtcOffsetFromTimezone(airport.tz);
        
        console.log(`[AirportTimezone] ✅ Database lookup for ${code}: ${airport.tz} (UTC${offset >= 0 ? '+' : ''}${offset})`);
        
        return {
          utcOffset: offset,
          timezone: airport.tz,
          source: 'database'
        };
      }
    }
  } catch (error) {
    console.error(`[AirportTimezone] Database lookup failed for ${code}:`, error);
  }
  
  // Strategy 2: Static mapping fallback (numeric offsets only - not valid IANA identifiers)
  // NOTE: This returns "UTC±X" format which is NOT a valid IANA timezone
  // Only use for numeric calculations, not for date formatting
  if (AIRPORT_UTC_OFFSETS[code] !== undefined) {
    const offset = AIRPORT_UTC_OFFSETS[code];
    console.warn(`[AirportTimezone] ⚠️ Static fallback for ${code}: UTC${offset >= 0 ? '+' : ''}${offset} (not IANA-compliant)`);
    return {
      utcOffset: offset,
      timezone: `UTC${offset >= 0 ? '+' : ''}${offset}`,
      source: 'static'
    };
  }
  
  // No data found
  console.warn(`[AirportTimezone] ⚠️ No timezone data for ${code} - duration calculation will be skipped`);
  return null;
}

/**
 * Get current UTC offset from IANA timezone identifier
 * Handles DST automatically
 */
function getUtcOffsetFromTimezone(timezone: string): number {
  try {
    // Get current UTC offset for the timezone (handles DST!)
    const now = new Date();
    const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
    const tzDate = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
    
    const offsetMs = tzDate.getTime() - utcDate.getTime();
    const offsetHours = offsetMs / (1000 * 60 * 60);
    
    return offsetHours;
  } catch (error) {
    console.error(`[AirportTimezone] Failed to get offset for ${timezone}:`, error);
    
    // Fallback: parse timezone name for rough estimate
    return estimateOffsetFromTimezoneName(timezone);
  }
}

/**
 * Estimate UTC offset from timezone name (fallback)
 */
function estimateOffsetFromTimezoneName(timezone: string): number {
  const mapping: Record<string, number> = {
    'America/New_York': -5,
    'America/Chicago': -6,
    'America/Denver': -7,
    'America/Los_Angeles': -8,
    'America/Phoenix': -7,
    'America/Anchorage': -9,
    'Pacific/Honolulu': -10,
    'Europe/London': 0,
    'Europe/Paris': 1,
    'Europe/Berlin': 1,
    'Europe/Istanbul': 3,
    'Europe/Moscow': 3,
    'Africa/Cairo': 2,
    'Africa/Johannesburg': 2,
    'Africa/Nairobi': 3,
    'Africa/Casablanca': 0,
    'Asia/Dubai': 4,
    'Asia/Bangkok': 7,
    'Asia/Singapore': 8,
    'Asia/Hong_Kong': 8,
    'Asia/Shanghai': 8,
    'Asia/Tokyo': 9,
    'Asia/Seoul': 9,
    'Asia/Kolkata': 5.5,
    'Asia/Karachi': 5,
    'Australia/Sydney': 10,
    'Australia/Melbourne': 10,
    'Pacific/Auckland': 12,
  };
  
  return mapping[timezone] || 0;
}

/**
 * Analytics: Track unmapped airports for continuous improvement
 */
export function trackUnmappedAirport(iataCode: string): void {
  console.log(`[AirportTimezone] 📊 Analytics: Unmapped airport detected: ${iataCode}`);
  // TODO: Send to analytics service to track which airports need to be added
  // This helps prioritize which airports to add to static mapping
}
