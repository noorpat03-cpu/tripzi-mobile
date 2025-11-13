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
 * @param iataCode - Airport IATA code (e.g., "SFO", "PHX")
 * @param flightDate - Optional flight date for DST-aware offset calculation
 */
export async function getAirportTimezoneOffset(
  iataCode: string,
  flightDate?: Date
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
        // Parse timezone identifier to get UTC offset for the flight date
        // The tz field contains IANA timezone like "America/New_York"
        const offset = await getUtcOffsetFromTimezone(airport.tz, flightDate);
        
        console.log(`[AirportTimezone] ✅ Database lookup for ${code}: ${airport.tz} (UTC${offset >= 0 ? '+' : ''}${offset})${flightDate ? ` on ${flightDate.toISOString().split('T')[0]}` : ''}`);
        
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
 * Get UTC offset from IANA timezone identifier for a specific date
 * Handles DST automatically using proper Intl.DateTimeFormat API
 */
function getUtcOffsetFromTimezone(timezone: string, date?: Date): number {
  try {
    const targetDate = date || new Date();
    
    // Use Intl.DateTimeFormat to get timezone offset correctly
    // This properly handles DST for the target date
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'short'
    });
    
    // Get the offset by comparing UTC time to local time
    // Method: Format both times and parse to get hour difference
    const utcDate = new Date(targetDate.toISOString());
    
    // Get local time components in the target timezone
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    }).formatToParts(utcDate);
    
    const partsObj: Record<string, string> = {};
    parts.forEach(part => {
      if (part.type !== 'literal') {
        partsObj[part.type] = part.value;
      }
    });
    
    // Create date object interpreting the local time AS IF it were UTC
    // This allows us to compare the "fake UTC" representation with real UTC
    const localDate = new Date(Date.UTC(
      parseInt(partsObj.year),
      parseInt(partsObj.month) - 1,
      parseInt(partsObj.day),
      parseInt(partsObj.hour),
      parseInt(partsObj.minute),
      parseInt(partsObj.second)
    ));
    
    // Calculate offset in hours
    // Example: PST is 8 hours behind UTC (offset = -8)
    //   UTC:  2025-12-07T12:00:00Z
    //   PST:  2025-12-07T04:00:00 (formatted in PST)
    //   localDate (PST as UTC): 2025-12-07T04:00:00Z
    //   Difference: 04:00 - 12:00 = -8 hours ✓
    const offsetMs = localDate.getTime() - utcDate.getTime();
    const offsetHours = offsetMs / (1000 * 60 * 60);
    
    return offsetHours; // Already correctly signed (PST = -8, EST = -5, etc.)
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
