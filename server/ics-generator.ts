/**
 * ICS (iCalendar) Generator for Tripzi
 * Generates RFC 5545 compliant calendar events for bookings
 */

interface ICSBooking {
  type: 'flight' | 'hotel' | 'activity' | 'other';
  title: string;
  date: string;
  time?: string;
  location?: string;
  confirmationNumber?: string;
  details?: string;
}

/**
 * Format a date-time string to iCalendar format (YYYYMMDDTHHMMSS)
 * Uses floating time (no timezone) since bookings don't store timezone info
 * TODO: Add timezone support when booking schema includes timezone field
 * 
 * Assumes input is in YYYY-MM-DD format with optional HH:MM time
 */
function formatICSDateTime(date: string, time?: string): string {
  const dateOnly = date.replace(/-/g, '');
  
  if (time) {
    const timeOnly = time.replace(/:/g, '');
    // Use floating time (no 'Z' suffix) - calendar apps will use user's local timezone
    return `${dateOnly}T${timeOnly}00`;
  }
  
  // If no time provided, use all-day event format (DATE only, no time)
  return `${dateOnly}`;
}

/**
 * Escape special characters for iCalendar text fields
 * Per RFC 5545, escape commas, semicolons, and backslashes
 */
function escapeICSText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

/**
 * Generate a unique UID for the calendar event
 */
function generateUID(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(7)}@tripzi.app`;
}

/**
 * Get current timestamp in iCalendar format
 */
function getICSTimestamp(): string {
  const now = new Date();
  return now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

/**
 * Generate an ICS calendar event for a single booking
 */
export function generateBookingICS(booking: ICSBooking, journeyName: string): string {
  const startDateTime = formatICSDateTime(booking.date, booking.time);
  
  // Calculate end time (default to 1 hour for activities, all-day for no-time bookings)
  // TODO: Use booking.endDate and booking.endTime when available in schema
  let endDateTime: string;
  if (booking.type === 'hotel') {
    // Hotel checkout is typically next day at 11:00
    const checkoutDate = new Date(booking.date);
    checkoutDate.setDate(checkoutDate.getDate() + 1);
    endDateTime = formatICSDateTime(checkoutDate.toISOString().split('T')[0], '11:00');
  } else if (booking.time) {
    // Default to 1 hour duration for timed events (floating time, no UTC)
    // Use proper date arithmetic to handle midnight rollover (e.g., 23:30 → next day 00:30)
    const [year, month, day] = booking.date.split('-').map(Number);
    const [hours, minutes] = booking.time.split(':').map(Number);
    
    const startDate = new Date(year, month - 1, day, hours, minutes);
    const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // +1 hour
    
    const endYear = endDate.getFullYear();
    const endMonth = String(endDate.getMonth() + 1).padStart(2, '0');
    const endDay = String(endDate.getDate()).padStart(2, '0');
    const endHours = String(endDate.getHours()).padStart(2, '0');
    const endMinutes = String(endDate.getMinutes()).padStart(2, '0');
    
    endDateTime = `${endYear}${endMonth}${endDay}T${endHours}${endMinutes}00`;
  } else {
    // No time specified - use all-day event (next day)
    const nextDay = new Date(booking.date);
    nextDay.setDate(nextDay.getDate() + 1);
    endDateTime = formatICSDateTime(nextDay.toISOString().split('T')[0]);
  }
  
  const summary = escapeICSText(booking.title);
  const location = booking.location ? escapeICSText(booking.location) : '';
  
  // Build description with all available details
  let description = `Journey: ${escapeICSText(journeyName)}\\n`;
  if (booking.confirmationNumber) {
    description += `Confirmation: ${escapeICSText(booking.confirmationNumber)}\\n`;
  }
  if (booking.details) {
    description += `\\nDetails: ${escapeICSText(booking.details)}\\n`;
  }
  description += `\\nManaged by Tripzi - Your AI Travel Companion\\n`;
  description += `View in app: https://tripzi.app/trips`;
  
  const uid = generateUID();
  const timestamp = getICSTimestamp();
  
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tripzi//Rachel AI//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Tripzi Itinerary',
    'X-WR-TIMEZONE:UTC',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${timestamp}`,
    `DTSTART:${startDateTime}`,
    `DTEND:${endDateTime}`,
    `SUMMARY:${summary}`,
    location ? `LOCATION:${location}` : null,
    `DESCRIPTION:${description}`,
    'ORGANIZER;CN=Rachel from Tripzi:mailto:rachel@tripzi.app',
    'STATUS:CONFIRMED',
    'SEQUENCE:0',
    'TRANSP:OPAQUE',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(line => line !== null).join('\r\n');
  
  return ics;
}

/**
 * Generate multiple ICS files for all bookings
 * Returns an array of { filename, content } objects
 */
export function generateMultipleICS(
  bookings: ICSBooking[],
  journeyName: string
): Array<{ filename: string; content: string }> {
  return bookings.map((booking, index) => {
    const sanitizedTitle = booking.title
      .replace(/[^a-zA-Z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .toLowerCase()
      .substring(0, 50);
    
    const filename = `tripzi-${sanitizedTitle}-${index + 1}.ics`;
    const content = generateBookingICS(booking, journeyName);
    
    return { filename, content };
  });
}

/**
 * Generate a single combined ICS file with all bookings
 * Some calendar apps prefer a single file with multiple events
 */
export function generateCombinedICS(
  bookings: ICSBooking[],
  journeyName: string
): string {
  const timestamp = getICSTimestamp();
  
  const events = bookings.map(booking => {
    const startDateTime = formatICSDateTime(booking.date, booking.time);
    
    let endDateTime: string;
    if (booking.type === 'hotel') {
      const checkoutDate = new Date(booking.date);
      checkoutDate.setDate(checkoutDate.getDate() + 1);
      endDateTime = formatICSDateTime(checkoutDate.toISOString().split('T')[0], '11:00');
    } else if (booking.time) {
      // Default to 1 hour duration for timed events (floating time, no UTC)
      // Use proper date arithmetic to handle midnight rollover (e.g., 23:30 → next day 00:30)
      const [year, month, day] = booking.date.split('-').map(Number);
      const [hours, minutes] = booking.time.split(':').map(Number);
      
      const startDate = new Date(year, month - 1, day, hours, minutes);
      const endDate = new Date(startDate.getTime() + 60 * 60 * 1000); // +1 hour
      
      const endYear = endDate.getFullYear();
      const endMonth = String(endDate.getMonth() + 1).padStart(2, '0');
      const endDay = String(endDate.getDate()).padStart(2, '0');
      const endHours = String(endDate.getHours()).padStart(2, '0');
      const endMinutes = String(endDate.getMinutes()).padStart(2, '0');
      
      endDateTime = `${endYear}${endMonth}${endDay}T${endHours}${endMinutes}00`;
    } else {
      // No time specified - use all-day event (next day)
      const nextDay = new Date(booking.date);
      nextDay.setDate(nextDay.getDate() + 1);
      endDateTime = formatICSDateTime(nextDay.toISOString().split('T')[0]);
    }
    
    const summary = escapeICSText(booking.title);
    const location = booking.location ? escapeICSText(booking.location) : '';
    
    let description = `Journey: ${escapeICSText(journeyName)}\\n`;
    if (booking.confirmationNumber) {
      description += `Confirmation: ${escapeICSText(booking.confirmationNumber)}\\n`;
    }
    if (booking.details) {
      description += `\\nDetails: ${escapeICSText(booking.details)}\\n`;
    }
    description += `\\nManaged by Tripzi\\nView: https://tripzi.app/trips`;
    
    const uid = generateUID();
    
    return [
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${timestamp}`,
      `DTSTART:${startDateTime}`,
      `DTEND:${endDateTime}`,
      `SUMMARY:${summary}`,
      location ? `LOCATION:${location}` : null,
      `DESCRIPTION:${description}`,
      'ORGANIZER;CN=Rachel from Tripzi:mailto:rachel@tripzi.app',
      'STATUS:CONFIRMED',
      'SEQUENCE:0',
      'TRANSP:OPAQUE',
      'END:VEVENT'
    ].filter(line => line !== null).join('\r\n');
  });
  
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Tripzi//Rachel AI//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeICSText(journeyName)}`,
    'X-WR-TIMEZONE:UTC',
    ...events,
    'END:VCALENDAR'
  ].join('\r\n');
  
  return ics;
}
