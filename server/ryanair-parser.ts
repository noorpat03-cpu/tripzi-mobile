export class RyanairParser {
  static parse(emailContent: string): any[] {
    const bookings: any[] = [];
    
    // Extract confirmation/reservation code
    let confirmationCode = '';
    const reservationPattern = /Reservation:\s*([A-Z0-9]{6})/i;
    const match = emailContent.match(reservationPattern);
    if (match) {
      confirmationCode = match[1];
      console.log(`✓ Found Ryanair reservation code: ${confirmationCode}`);
    }
    
    // Extract flight number
    const flightPattern = /To\s+[^\n]+\s+(FR\d+)/i;
    const flightMatch = emailContent.match(flightPattern);
    const flightNumber = flightMatch ? flightMatch[1] : '';
    
    // Extract route
    const routePattern = /([A-Za-z\s]+)\s*-\s*([A-Za-z\s]+)\n/;
    const routeMatch = emailContent.match(routePattern);
    let fromCity = '';
    let toCity = '';
    if (routeMatch) {
      fromCity = routeMatch[1].trim();
      toCity = routeMatch[2].trim();
    }
    
    // Extract airport codes
    const airportPattern = /\(([A-Z]{3})\)\s*-\s*\(([A-Z]{3})\)/;
    const airportMatch = emailContent.match(airportPattern);
    const fromCode = airportMatch ? airportMatch[1] : '';
    const toCode = airportMatch ? airportMatch[2] : '';
    
    // Extract date
    const datePattern = /(Mon|Tue|Wed|Thu|Fri|Sat|Sun),\s+(\d{1,2})\s+([A-Za-z]{3})\s+(\d{2})/;
    const dateMatch = emailContent.match(datePattern);
    let flightDate = '';
    if (dateMatch) {
      const [, , day, month, year] = dateMatch;
      flightDate = this.parseDate(day, month, year);
    }
    
    // Extract times
    const departurePattern = /Departure time\s*-\s*(\d{1,2}:\d{2})/i;
    const arrivalPattern = /Arrival time\s*-\s*(\d{1,2}:\d{2})/i;
    const depMatch = emailContent.match(departurePattern);
    const arrMatch = emailContent.match(arrivalPattern);
    const departureTime = depMatch ? depMatch[1] : '';
    const arrivalTime = arrMatch ? arrMatch[1] : '';
    
    // Extract baggage
    const baggagePattern = /Checked Bag \((\d+kg)\)/i;
    const baggageMatch = emailContent.match(baggagePattern);
    const baggage = baggageMatch ? `Checked bag: ${baggageMatch[1]}` : '';
    
    // Extract seats
    const seatsPattern = /(\d+[A-Z]),/g;
    const seats: string[] = [];
    let seatMatch;
    while ((seatMatch = seatsPattern.exec(emailContent)) !== null) {
      if (!seats.includes(seatMatch[1])) {
        seats.push(seatMatch[1]);
      }
    }
    
    if (flightNumber && fromCode && toCode) {
      bookings.push({
        type: 'flight' as const,
        title: `${flightNumber} ${fromCode} → ${toCode}`,
        confirmationNumber: confirmationCode || `CONF${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        startDate: flightDate || this.generateFallbackDate(),
        endDate: flightDate || this.generateFallbackDate(),
        startTime: departureTime,
        endTime: arrivalTime,
        location: `${fromCode} to ${toCode}`,
        notes: `${fromCity} to ${toCity}`,
        details: {
          airline: 'Ryanair',
          flightNumber: flightNumber,
          fromAirport: fromCode,
          toAirport: toCode,
          departure: {
            airport: fromCode,
            time: departureTime,
          },
          arrival: {
            airport: toCode,
            time: arrivalTime,
          },
          class: 'Economy',
          seats: seats.join(', '),
          baggage: baggage,
        },
        status: 'confirmed' as const,
      });
    }
    
    console.log(`✓ Extracted ${bookings.length} flights from Ryanair email`);
    return bookings;
  }
  
  private static parseDate(day: string, monthAbbr: string, year: string): string {
    const months: { [key: string]: string } = {
      'Jan': '01', 'Feb': '02', 'Mar': '03', 'Apr': '04',
      'May': '05', 'Jun': '06', 'Jul': '07', 'Aug': '08',
      'Sep': '09', 'Oct': '10', 'Nov': '11', 'Dec': '12',
    };
    
    const month = months[monthAbbr] || '01';
    const fullYear = year.length === 2 ? `20${year}` : year;
    return `${fullYear}-${month}-${day.padStart(2, '0')}`;
  }
  
  private static generateFallbackDate(): string {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }
}
