export class TripItEnhancedParser {
  static parse(content: string): any[] {
    const bookings: any[] = [];
    const lines = content.split('\n').map(l => l.trim()).filter(l => l);
    
    // Process content by sections
    let currentSection: any = null;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Detect flight section: "SVQ → IST" or "IST → SFO"
      const routePattern = /^([A-Z]{3})\s*(?:→|->)\s*([A-Z]{3})$/;
      const routeMatch = line.match(routePattern);
      
      if (routeMatch) {
        // Save previous section if exists
        if (currentSection) {
          bookings.push(this.buildBooking(currentSection));
        }
        
        // Start new flight section
        currentSection = {
          type: 'flight',
          fromAirport: routeMatch[1],
          toAirport: routeMatch[2],
        };
        continue;
      }
      
      // Detect hotel section: "Hotel-" or "Lodging"
      if (line.toLowerCase().includes('hotel') || line.toLowerCase() === 'lodging') {
        if (currentSection) {
          bookings.push(this.buildBooking(currentSection));
        }
        
        currentSection = {
          type: 'hotel',
          title: lines[i - 1] || line, // Previous line usually has hotel name
        };
        continue;
      }
      
      // Extract flight number: "TK 1300 (Turkish Airlines)"
      const flightPattern = /^(TK|MS|FR|UA|EK|AA|DL)\s*(\d+)\s*\(([^)]+)\)/i;
      const flightMatch = line.match(flightPattern);
      if (flightMatch && currentSection?.type === 'flight') {
        currentSection.flightNumber = `${flightMatch[1]} ${flightMatch[2]}`;
        currentSection.airline = flightMatch[3];
        continue;
      }
      
      // Extract confirmation: "Confirmation T4LWS8" or "Confirmation 73246031800286"
      const confirmPattern = /Confirmation\s+([A-Z0-9]+)/i;
      const confirmMatch = line.match(confirmPattern);
      if (confirmMatch && currentSection) {
        currentSection.confirmation = confirmMatch[1];
        continue;
      }
      
      // Extract departure: "Depart Sevilla Jan 4" and "5:45 PM GMT+1"
      if (line.match(/^Depart\s+/i) && currentSection?.type === 'flight') {
        const departMatch = line.match(/Depart\s+([A-Za-z\s]+)\s+([A-Za-z]+\s+\d+)/i);
        if (departMatch) {
          currentSection.departCity = departMatch[1].trim();
          currentSection.departDateStr = departMatch[2].trim();
        }
        
        // Next line usually has time
        const nextLine = lines[i + 1];
        if (nextLine) {
          const timeMatch = nextLine.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
          if (timeMatch) {
            currentSection.departTime = timeMatch[1];
          }
        }
        continue;
      }
      
      // Extract arrival: "Arrive Istanbul Jan 5" and "12:20 AM GMT+3"
      if (line.match(/^Arrive\s+/i) && currentSection?.type === 'flight') {
        const arriveMatch = line.match(/Arrive\s+([A-Za-z\s]+)\s+([A-Za-z]+\s+\d+)/i);
        if (arriveMatch) {
          currentSection.arriveCity = arriveMatch[1].trim();
          currentSection.arriveDateStr = arriveMatch[2].trim();
        }
        
        // Next line usually has time
        const nextLine = lines[i + 1];
        if (nextLine) {
          const timeMatch = nextLine.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
          if (timeMatch) {
            currentSection.arriveTime = timeMatch[1];
          }
        }
        continue;
      }
      
      // Extract duration
      if (line.match(/Duration\s+\d+\s+hr/i) && currentSection?.type === 'flight') {
        const durationMatch = line.match(/Duration\s+(\d+\s+hr[,\s]*\d*\s*min)/i);
        if (durationMatch) {
          currentSection.duration = durationMatch[1];
        }
        continue;
      }
      
      // Extract check-out for hotels
      if (line.toLowerCase().includes('check out') && currentSection?.type === 'hotel') {
        // Next line usually has date
        const nextLine = lines[i + 1];
        if (nextLine) {
          const dateMatch = nextLine.match(/([A-Za-z]+,\s+[A-Za-z]+\s+\d+)/i);
          if (dateMatch) {
            currentSection.checkOutDateStr = dateMatch[1];
          }
        }
        
        // Time might be on next line
        const timeLine = lines[i + 2];
        if (timeLine) {
          const timeMatch = timeLine.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
          if (timeMatch) {
            currentSection.checkOutTime = timeMatch[1];
          }
        }
        continue;
      }
      
      // Extract address for hotels (usually starts with location icon or has city name)
      if (currentSection?.type === 'hotel' && (line.includes(',') || line.includes('Türkiye') || line.includes('Turkey'))) {
        if (!currentSection.address && line.length > 10) {
          currentSection.address = line;
        }
      }
    }
    
    // Don't forget the last section
    if (currentSection) {
      bookings.push(this.buildBooking(currentSection));
    }
    
    console.log(`✓ TripIt Enhanced Parser extracted ${bookings.length} bookings`);
    return bookings;
  }
  
  private static buildBooking(section: any): any {
    if (section.type === 'flight') {
      const startDate = this.parseDate(section.departDateStr || '');
      const endDate = this.parseDate(section.arriveDateStr || '') || startDate;
      
      return {
        type: 'flight' as const,
        title: `${section.flightNumber || 'Flight'} ${section.fromAirport} → ${section.toAirport}`,
        confirmationNumber: section.confirmation || `CONF${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        startDate,
        endDate,
        startTime: section.departTime || '',
        endTime: section.arriveTime || '',
        location: `${section.fromAirport} to ${section.toAirport}`,
        notes: `${section.departCity || section.fromAirport} to ${section.arriveCity || section.toAirport}`,
        details: {
          airline: section.airline || 'Airline',
          flightNumber: section.flightNumber || '',
          fromAirport: section.fromAirport,
          toAirport: section.toAirport,
          departure: {
            airport: section.fromAirport,
            time: section.departTime || '',
          },
          arrival: {
            airport: section.toAirport,
            time: section.arriveTime || '',
          },
          duration: section.duration || '',
        },
        status: 'confirmed' as const,
      };
    } else if (section.type === 'hotel') {
      const endDate = this.parseDate(section.checkOutDateStr || '');
      const startDate = this.subtractDays(endDate, 1); // Assume 1 night if not specified
      
      return {
        type: 'hotel' as const,
        title: section.title || 'Hotel',
        confirmationNumber: section.confirmation || `CONF${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
        startDate,
        endDate,
        startTime: '',
        endTime: section.checkOutTime || '',
        location: section.address || '',
        notes: 'Hotel booking',
        details: {
          checkOutTime: section.checkOutTime || '',
          address: section.address || '',
        },
        status: 'confirmed' as const,
      };
    }
    
    return null;
  }
  
  private static parseDate(dateStr: string): string {
    if (!dateStr) return this.generateFallbackDate();
    
    const months: { [key: string]: string } = {
      'Jan': '01', 'Feb': '02', 'Mar': '03', 'Apr': '04',
      'May': '05', 'Jun': '06', 'Jul': '07', 'Aug': '08',
      'Sep': '09', 'Oct': '10', 'Nov': '11', 'Dec': '12',
      'January': '01', 'February': '02', 'March': '03', 'April': '04',
      'May': '05', 'June': '06', 'July': '07', 'August': '08',
      'September': '09', 'October': '10', 'November': '11', 'December': '12',
    };
    
    // Try "Jan 4" format (assume current year or next year)
    const shortMatch = dateStr.match(/([A-Za-z]+)\s+(\d+)/);
    if (shortMatch) {
      const monthName = shortMatch[1];
      const day = shortMatch[2];
      const month = months[monthName];
      
      if (month) {
        // Assume 2025 for these bookings
        return `2025-${month}-${day.padStart(2, '0')}`;
      }
    }
    
    // Try "Mon, Jan 5" format
    const dayMatch = dateStr.match(/[A-Za-z]+,\s+([A-Za-z]+)\s+(\d+)/);
    if (dayMatch) {
      const monthName = dayMatch[1];
      const day = dayMatch[2];
      const month = months[monthName];
      
      if (month) {
        return `2025-${month}-${day.padStart(2, '0')}`;
      }
    }
    
    return this.generateFallbackDate();
  }
  
  private static subtractDays(dateStr: string, days: number): string {
    if (!dateStr) return this.generateFallbackDate();
    
    const date = new Date(dateStr);
    date.setDate(date.getDate() - days);
    return date.toISOString().split('T')[0];
  }
  
  private static generateFallbackDate(): string {
    return new Date().toISOString().split('T')[0];
  }
}
