import { getAirportTimezoneOffset } from '../airport-timezone-service';
import { fromZonedTime } from 'date-fns-tz';

interface TimezoneCache {
  [airportCode: string]: {
    data: { timezone: string; offset: string } | null;
    timestamp: number;
  };
}

const timezoneCache: TimezoneCache = {};
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function getCachedAirportTimezone(iataCode: string): Promise<{ timezone: string; offset: string } | null> {
  const now = Date.now();
  const cached = timezoneCache[iataCode];
  
  if (cached && (now - cached.timestamp) < CACHE_TTL) {
    return cached.data;
  }
  
  try {
    const timezoneData = await getAirportTimezoneOffset(iataCode);
    timezoneCache[iataCode] = {
      data: timezoneData,
      timestamp: now
    };
    return timezoneData;
  } catch (error) {
    console.error(`[TimezoneHelpers] Failed to get timezone for ${iataCode}:`, error);
    timezoneCache[iataCode] = {
      data: null,
      timestamp: now
    };
    return null;
  }
}

export async function batchGetAirportTimezones(iataCodes: string[]): Promise<Map<string, { timezone: string; offset: string } | null>> {
  const uniqueCodes = [...new Set(iataCodes)];
  const results = await Promise.all(
    uniqueCodes.map(async (code) => {
      const tz = await getCachedAirportTimezone(code);
      return [code, tz] as [string, { timezone: string; offset: string } | null];
    })
  );
  
  return new Map(results);
}

function isValidIANATimezone(timezone: string): boolean {
  // Try to use the timezone with date-fns-tz directly
  // If it works, it's valid. This is the most pragmatic approach.
  try {
    // Test if date-fns-tz can use this timezone
    const testDate = '2025-01-01T12:00:00';
    fromZonedTime(testDate, timezone);
    return true;
  } catch (error) {
    console.warn(`[TimezoneHelpers] Invalid timezone rejected by date-fns-tz: "${timezone}"`);
    return false;
  }
}

function parseTimeString(time: string): { hours: number; minutes: number } | null {
  // Handle 12-hour format: "1:53 PM" or "01:53 PM"
  const match12h = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (match12h) {
    let [, hours, minutes, period] = match12h;
    let hour = parseInt(hours);
    const minute = parseInt(minutes);
    
    if (period.toUpperCase() === 'PM' && hour !== 12) hour += 12;
    if (period.toUpperCase() === 'AM' && hour === 12) hour = 0;
    
    return { hours: hour, minutes: minute };
  }
  
  // Handle 24-hour format: "13:53" or "01:53"
  const match24h = time.match(/^(\d{1,2}):(\d{2})$/);
  if (match24h) {
    const [, hours, minutes] = match24h;
    return { hours: parseInt(hours), minutes: parseInt(minutes) };
  }
  
  // Handle ISO timestamp: "2025-11-15T13:53:00Z" or "2025-11-15T13:53:00"
  const matchISO = time.match(/T(\d{2}):(\d{2}):/);
  if (matchISO) {
    const [, hours, minutes] = matchISO;
    return { hours: parseInt(hours), minutes: parseInt(minutes) };
  }
  
  console.warn(`[TimezoneHelpers] Could not parse time format: "${time}"`);
  return null;
}

export async function calculateFlightDuration(params: {
  departureAirport: string;
  arrivalAirport: string;
  departureDate: string;
  departureTime: string;
  arrivalDate: string;
  arrivalTime: string;
}): Promise<{
  durationMinutes: number;
  durationText: string;
  departureUtc: string | null;
  arrivalUtc: string | null;
  departureTimezone: string | null;
  arrivalTimezone: string | null;
} | null> {
  const { departureAirport, arrivalAirport, departureDate, departureTime, arrivalDate, arrivalTime } = params;
  
  const depTime = parseTimeString(departureTime);
  const arrTime = parseTimeString(arrivalTime);
  
  if (!depTime || !arrTime) {
    console.warn('[TimezoneHelpers] Invalid time format');
    return null;
  }
  
  try {
    const [depTZ, arrTZ] = await Promise.all([
      getCachedAirportTimezone(departureAirport),
      getCachedAirportTimezone(arrivalAirport)
    ]);
    
    if (!depTZ || !arrTZ) {
      console.warn('[TimezoneHelpers] Could not get timezone data for airports');
      return null;
    }
    
    // Validate that we have valid IANA timezone IDs, not static offsets
    if (!isValidIANATimezone(depTZ.timezone) || !isValidIANATimezone(arrTZ.timezone)) {
      console.warn(`[TimezoneHelpers] Invalid IANA timezone: dep=${depTZ.timezone}, arr=${arrTZ.timezone}`);
      return null;
    }
    
    const departureISOLocal = `${departureDate}T${depTime.hours.toString().padStart(2, '0')}:${depTime.minutes.toString().padStart(2, '0')}:00`;
    const arrivalISOLocal = `${arrivalDate}T${arrTime.hours.toString().padStart(2, '0')}:${arrTime.minutes.toString().padStart(2, '0')}:00`;
    
    const departureUtcDate = fromZonedTime(departureISOLocal, depTZ.timezone);
    let arrivalUtcDate = fromZonedTime(arrivalISOLocal, arrTZ.timezone);
    
    // If arrival UTC is before departure UTC, roll arrival forward until it's after departure
    // This handles overnight flights and multi-day long-haul flights
    let dayOffset = 0;
    const MAX_DAYS = 7; // Safety cap to prevent infinite loops (max 7-day flight duration)
    while (arrivalUtcDate < departureUtcDate && dayOffset < MAX_DAYS) {
      dayOffset++;
      const arrivalDateObj = new Date(arrivalDate);
      arrivalDateObj.setDate(arrivalDateObj.getDate() + dayOffset);
      const adjustedDate = arrivalDateObj.toISOString().split('T')[0];
      const adjustedArrivalLocal = `${adjustedDate}T${arrTime.hours.toString().padStart(2, '0')}:${arrTime.minutes.toString().padStart(2, '0')}:00`;
      arrivalUtcDate = fromZonedTime(adjustedArrivalLocal, arrTZ.timezone);
    }
    
    const durationMinutes = Math.round((arrivalUtcDate.getTime() - departureUtcDate.getTime()) / (1000 * 60));
    
    if (durationMinutes < 0) {
      console.warn('[TimezoneHelpers] Negative duration calculated');
      return null;
    }
    
    const hours = Math.floor(durationMinutes / 60);
    const minutes = durationMinutes % 60;
    const durationText = `${hours}h ${minutes}m`;
    
    return {
      durationMinutes,
      durationText,
      departureUtc: departureUtcDate.toISOString(),
      arrivalUtc: arrivalUtcDate.toISOString(),
      departureTimezone: depTZ.timezone,
      arrivalTimezone: arrTZ.timezone
    };
  } catch (error) {
    console.error('[TimezoneHelpers] Error calculating flight duration:', error);
    return null;
  }
}

export function clearTimezoneCache() {
  Object.keys(timezoneCache).forEach(key => delete timezoneCache[key]);
}

export function getTimezoneAbbreviation(timezone: string, date?: Date): string {
  try {
    const targetDate = date || new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'short'
    });
    
    const parts = formatter.formatToParts(targetDate);
    const timeZonePart = parts.find(part => part.type === 'timeZoneName');
    
    return timeZonePart?.value || '';
  } catch (error) {
    console.error(`[TimezoneHelpers] Error getting abbreviation for ${timezone}:`, error);
    return '';
  }
}
