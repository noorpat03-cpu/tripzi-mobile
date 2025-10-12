export class EgyptAirParser {
  static parse(emailContent: string): any[] {
    const bookings: any[] = [];
    const lines = emailContent.split('\n').map(l => l.trim()).filter(l => l);
    
    // Extract confirmation code
    let confirmationCode = '';
    const confirmationPattern = /Airline Confirmation:\s*([A-Z0-9]{6})/i;
    const match = emailContent.match(confirmationPattern);
    if (match) {
      confirmationCode = match[1];
      console.log(`✓ Found EgyptAir confirmation code: ${confirmationCode}`);
    }
    
    // Extract flight segments using section headers
    const sections = emailContent.split(/(?=Egyptair -)/);
    
    for (const section of sections) {
      if (!section.includes('Flight Number:')) continue;
      
      // Extract route
      const routeMatch = section.match(/Egyptair - ([^-]+) - ([^\n]+)/);
      if (!routeMatch) continue;
      
      const [, fromCity, toCity] = routeMatch;
      
      // Extract airports
      const fromMatch = section.match(/From:\s*\n\s*([A-Z]{3})\s*\n\s*([^\n]+)/);
      const toMatch = section.match(/To:\s*\n\s*([A-Z]{3})\s*\n\s*([^\n]+)/);
      
      if (!fromMatch || !toMatch) continue;
      
      const fromCode = fromMatch[1];
      const toCode = toMatch[1];
      
      // Extract times
      const timeMatch = section.match(/(\d{1,2}:\d{2}\s*[AP]M)\s+(\d{1,2}:\d{2}\s*[AP]M)/);
      const departureTime = timeMatch ? timeMatch[1] : '';
      const arrivalTime = timeMatch ? timeMatch[2] : '';
      
      // Extract date
      const dateMatch = section.match(/(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday),\s+([A-Za-z]+\s+\d{1,2},\s+\d{4})/);
      const dateStr = dateMatch ? dateMatch[2] : '';
      const flightDate = this.parseDate(dateStr);
      
      // Extract flight number
      const flightMatch = section.match(/Flight Number:\s*\n\s*(MS\s*\d+)/);
      const flightNumber = flightMatch ? flightMatch[1].replace(/\s+/g, ' ') : '';
      
      // Extract aircraft
      const aircraftMatch = section.match(/Aircraft Type:\s*([^\n]+)/);
      const aircraft = aircraftMatch ? aircraftMatch[1].trim() : '';
      
      // Extract duration
      const durationMatch = section.match(/Duration:\s*([^\n,]+)/);
      const duration = durationMatch ? durationMatch[1].trim() : '';
      
      // Extract seats
      const seatsMatch = section.match(/Seats:\s*([^\n]+)/);
      const seats = seatsMatch ? seatsMatch[1].trim() : '';
      
      // Extract class
      const classMatch = section.match(/Class of Travel:\s*([^\n]+)/);
      const travelClass = classMatch ? classMatch[1].trim() : 'Economy';
      
      bookings.push({
        type: 'flight' as const,
        title: `${flightNumber} ${fromCode} → ${toCode}`,
        confirmationNumber: confirmationCode || `CONF${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        startDate: flightDate,
        endDate: flightDate,
        startTime: departureTime,
        endTime: arrivalTime,
        location: `${fromCode} to ${toCode}`,
        notes: `${fromCity.trim()} to ${toCity.trim()}`,
        details: {
          airline: 'EgyptAir',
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
          class: travelClass,
          seats: seats,
          aircraft: aircraft,
          duration: duration,
        },
        status: 'confirmed' as const,
      });
    }
    
    console.log(`✓ Extracted ${bookings.length} flights from EgyptAir email`);
    return bookings;
  }
  
  private static parseDate(dateStr: string): string {
    if (!dateStr) return this.generateFallbackDate();
    
    const months: { [key: string]: string } = {
      'January': '01', 'February': '02', 'March': '03', 'April': '04',
      'May': '05', 'June': '06', 'July': '07', 'August': '08',
      'September': '09', 'October': '10', 'November': '11', 'December': '12',
    };
    
    const match = dateStr.match(/([A-Za-z]+)\s+(\d{1,2}),\s+(\d{4})/);
    if (match) {
      const [, monthName, day, year] = match;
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
