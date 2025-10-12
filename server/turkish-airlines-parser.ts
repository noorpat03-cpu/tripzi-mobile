export class TurkishAirlinesParser {
  static parse(emailContent: string): any[] {
    const bookings: any[] = [];
    const lines = emailContent.split('\n').map(l => l.trim()).filter(l => l);
    
    // Extract reservation code (most important!)
    let reservationCode = '';
    const reservationPatterns = [
      /Reservation code[:\s]+([A-Z0-9]{6})/i,
      /reservation code\s*\n+\s*([A-Z0-9]{6})/i,
      /Dear.*?\s+([A-Z0-9]{6})\s*$/m,
    ];
    
    const fullText = emailContent;
    for (const pattern of reservationPatterns) {
      const match = fullText.match(pattern);
      if (match) {
        reservationCode = match[1];
        console.log(`✓ Found Turkish Airlines reservation code: ${reservationCode}`);
        break;
      }
    }
    
    // Extract flight segments
    const flightSegments: any[] = [];
    
    // Pattern: "San Francisco (SFO) - Cairo (CAI)"
    const routePattern = /([A-Za-z\s]+)\s*\(([A-Z]{3})\)\s*[-–]\s*([A-Za-z\s]+)\s*\(([A-Z]{3})\)/g;
    let routeMatch;
    
    while ((routeMatch = routePattern.exec(fullText)) !== null) {
      const [, fromCity, fromCode, toCity, toCode] = routeMatch;
      
      // Find the date for this segment
      const datePattern = /(\d{1,2}\s+\w+\s+\d{4})/;
      const contextStart = Math.max(0, routeMatch.index - 200);
      const contextEnd = Math.min(fullText.length, routeMatch.index + 500);
      const context = fullText.slice(contextStart, contextEnd);
      
      const dateMatch = context.match(datePattern);
      const date = dateMatch ? this.parseDate(dateMatch[1]) : '';
      
      // Find times
      const timePattern = /(\d{1,2}:\d{2})\s*(?:PST|GMT|IST)?/g;
      const times: string[] = [];
      let timeMatch;
      while ((timeMatch = timePattern.exec(context)) !== null) {
        times.push(timeMatch[1]);
      }
      
      // Find connecting flight numbers
      const flightPattern = /TK\s*(\d+)/gi;
      const flights: string[] = [];
      let flightMatch;
      while ((flightMatch = flightPattern.exec(context)) !== null) {
        flights.push(`TK ${flightMatch[1]}`);
      }
      
      // Extract class
      const classPattern = /Economy Class\s*\(([A-Z])\)/i;
      const classMatch = context.match(classPattern);
      const travelClass = classMatch ? `Economy Class (${classMatch[1]})` : 'Economy Class';
      
      // Extract baggage
      const baggagePattern = /Check-in Baggage\s*:\s*(\d+\s*pieces?\s*x\s*\d+\s*kg)/i;
      const baggageMatch = context.match(baggagePattern);
      const baggage = baggageMatch ? baggageMatch[1] : '';
      
      flightSegments.push({
        from: fromCode,
        to: toCode,
        fromCity,
        toCity,
        date,
        times,
        flights,
        class: travelClass,
        baggage,
      });
    }
    
    // Create booking for each flight segment
    flightSegments.forEach((segment, index) => {
      const flightNumber = segment.flights[0] || 'Flight';
      const departureTime = segment.times[0] || '';
      const arrivalTime = segment.times[1] || '';
      
      bookings.push({
        type: 'flight' as const,
        title: `${flightNumber} ${segment.from} → ${segment.to}`,
        confirmationNumber: reservationCode || `CONF${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        startDate: segment.date || this.generateFallbackDate(),
        endDate: segment.date || this.generateFallbackDate(),
        startTime: departureTime,
        endTime: arrivalTime,
        location: `${segment.from} to ${segment.to}`,
        notes: `${segment.fromCity} to ${segment.toCity}`,
        details: {
          airline: 'Turkish Airlines',
          flightNumber: flightNumber,
          fromAirport: segment.from,
          toAirport: segment.to,
          departure: {
            airport: segment.from,
            time: departureTime,
          },
          arrival: {
            airport: segment.to,
            time: arrivalTime,
          },
          class: segment.class,
          baggage: segment.baggage,
        },
        status: 'confirmed' as const,
      });
    });
    
    console.log(`✓ Extracted ${bookings.length} flights from Turkish Airlines email`);
    return bookings;
  }
  
  private static parseDate(dateStr: string): string {
    const months: { [key: string]: string } = {
      'January': '01', 'February': '02', 'March': '03', 'April': '04',
      'May': '05', 'June': '06', 'July': '07', 'August': '08',
      'September': '09', 'October': '10', 'November': '11', 'December': '12',
    };
    
    const match = dateStr.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);
    if (match) {
      const [, day, monthName, year] = match;
      const month = months[monthName] || '01';
      return `${year}-${month}-${day.padStart(2, '0')}`;
    }
    
    return this.generateFallbackDate();
  }
  
  private static generateFallbackDate(): string {
    const today = new Date();
    return today.toISOString().split('T')[0];
  }
}
