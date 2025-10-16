// Shared data utilities for all scrapers
// Comprehensive airport and airline mappings

export class AirportDataService {
  private static airportMap: Record<string, string> = {
    // New York
    'John F. Kennedy International Airport': 'JFK',
    'LaGuardia Airport': 'LGA',
    'Newark Liberty International Airport': 'EWR',
    // California
    'Los Angeles International Airport': 'LAX',
    'San Francisco International Airport': 'SFO',
    'San Diego International Airport': 'SAN',
    'Sacramento International Airport': 'SMF',
    'Oakland International Airport': 'OAK',
    'San Jose International Airport': 'SJC',
    'Burbank Bob Hope Airport': 'BUR',
    'Long Beach Airport': 'LGB',
    'Ontario International Airport': 'ONT',
    'John Wayne Airport': 'SNA',
    'Palm Springs International Airport': 'PSP',
    // Florida
    'Miami International Airport': 'MIA',
    'Orlando International Airport': 'MCO',
    'Fort Lauderdale-Hollywood International Airport': 'FLL',
    'Tampa International Airport': 'TPA',
    'Southwest Florida International Airport': 'RSW',
    'Jacksonville International Airport': 'JAX',
    'Palm Beach International Airport': 'PBI',
    // Texas
    'Dallas/Fort Worth International Airport': 'DFW',
    'George Bush Intercontinental Airport': 'IAH',
    'William P. Hobby Airport': 'HOU',
    'Austin-Bergstrom International Airport': 'AUS',
    'San Antonio International Airport': 'SAT',
    'Dallas Love Field': 'DAL',
    'El Paso International Airport': 'ELP',
    // Illinois
    "O'Hare International Airport": 'ORD',
    'Midway International Airport': 'MDW',
    // Georgia
    'Hartsfield-Jackson Atlanta International Airport': 'ATL',
    // Nevada
    'Harry Reid International Airport': 'LAS',
    'McCarran International Airport': 'LAS',
    'Reno-Tahoe International Airport': 'RNO',
    // Colorado
    'Denver International Airport': 'DEN',
    // Washington
    'Seattle-Tacoma International Airport': 'SEA',
    // Arizona
    'Phoenix Sky Harbor International Airport': 'PHX',
    // Massachusetts
    'Logan International Airport': 'BOS',
    // Pennsylvania
    'Philadelphia International Airport': 'PHL',
    'Pittsburgh International Airport': 'PIT',
    // North Carolina
    'Charlotte Douglas International Airport': 'CLT',
    // Michigan
    'Detroit Metropolitan Wayne County Airport': 'DTW',
    // Minnesota
    'Minneapolis-St Paul International Airport': 'MSP',
    // Missouri
    'Kansas City International Airport': 'MCI',
    'Lambert-St. Louis International Airport': 'STL',
    // Utah
    'Salt Lake City International Airport': 'SLC',
    // Tennessee
    'Nashville International Airport': 'BNA',
    'Memphis International Airport': 'MEM',
    // Oregon
    'Portland International Airport': 'PDX',
    // Hawaii
    'Daniel K. Inouye International Airport': 'HNL',
    'Kahului Airport': 'OGG',
    'Lihue Airport': 'LIH',
    'Kona International Airport': 'KOA',
    // International
    'London Heathrow Airport': 'LHR',
    'London Gatwick Airport': 'LGW',
    'Charles de Gaulle Airport': 'CDG',
    'Amsterdam Airport Schiphol': 'AMS',
    'Frankfurt Airport': 'FRA',
    'Munich Airport': 'MUC',
    'Barcelona-El Prat Airport': 'BCN',
    'Madrid-Barajas Airport': 'MAD',
    'Rome Fiumicino Airport': 'FCO',
    'Toronto Pearson International Airport': 'YYZ',
    'Vancouver International Airport': 'YVR',
    'Montreal-Pierre Elliott Trudeau International Airport': 'YUL',
    'Cancun International Airport': 'CUN',
    'Tokyo Haneda Airport': 'HND',
    'Tokyo Narita International Airport': 'NRT',
    'Beijing Capital International Airport': 'PEK',
    'Shanghai Pudong International Airport': 'PVG',
    'Hong Kong International Airport': 'HKG',
    'Singapore Changi Airport': 'SIN',
    'Sydney Kingsford Smith Airport': 'SYD',
    'Melbourne Airport': 'MEL',
    'Dubai International Airport': 'DXB',
    'Incheon International Airport': 'ICN'
  };

  static getAirportCode(airportText: string): string {
    // First, try to extract 3-letter IATA code if present
    const codeMatch = airportText.match(/\b([A-Z]{3})\b/);
    if (codeMatch) return codeMatch[1];
    
    // Try exact match
    const exactMatch = this.airportMap[airportText];
    if (exactMatch) return exactMatch;
    
    // Try partial match (case-insensitive)
    const lowerText = airportText.toLowerCase();
    for (const [name, code] of Object.entries(this.airportMap)) {
      if (name.toLowerCase().includes(lowerText) || lowerText.includes(name.toLowerCase())) {
        return code;
      }
    }
    
    // Log unknown airport
    console.warn(`[Shared Data] Unknown airport: ${airportText}`);
    return 'XXX';
  }
}

export class AirlineDataService {
  private static airlineMap: Record<string, string> = {
    // US Airlines
    'American': 'AA',
    'American Airlines': 'AA',
    'Delta': 'DL',
    'Delta Air Lines': 'DL',
    'United': 'UA',
    'United Airlines': 'UA',
    'Southwest': 'WN',
    'Southwest Airlines': 'WN',
    'Alaska': 'AS',
    'Alaska Airlines': 'AS',
    'JetBlue': 'B6',
    'JetBlue Airways': 'B6',
    'Spirit': 'NK',
    'Spirit Airlines': 'NK',
    'Frontier': 'F9',
    'Frontier Airlines': 'F9',
    'Hawaiian': 'HA',
    'Hawaiian Airlines': 'HA',
    'Allegiant': 'G4',
    'Allegiant Air': 'G4',
    'Sun Country': 'SY',
    'Sun Country Airlines': 'SY',
    // International Airlines
    'Air Canada': 'AC',
    'WestJet': 'WS',
    'British Airways': 'BA',
    'Virgin Atlantic': 'VS',
    'Lufthansa': 'LH',
    'Air France': 'AF',
    'KLM': 'KL',
    'Iberia': 'IB',
    'Alitalia': 'AZ',
    'Swiss': 'LX',
    'Austrian': 'OS',
    'Brussels Airlines': 'SN',
    'Aer Lingus': 'EI',
    'Finnair': 'AY',
    'Icelandair': 'FI',
    'Norwegian': 'DY',
    'SAS': 'SK',
    'TAP Air Portugal': 'TP',
    'Qantas': 'QF',
    'Air New Zealand': 'NZ',
    'Emirates': 'EK',
    'Qatar Airways': 'QR',
    'Etihad': 'EY',
    'Turkish Airlines': 'TK',
    'Singapore Airlines': 'SQ',
    'Cathay Pacific': 'CX',
    'Japan Airlines': 'JL',
    'ANA': 'NH',
    'Korean Air': 'KE',
    'Asiana': 'OZ',
    'China Eastern': 'MU',
    'China Southern': 'CZ',
    'Air China': 'CA',
    'EVA Air': 'BR',
    'Thai Airways': 'TG',
    'Malaysia Airlines': 'MH',
    'Garuda Indonesia': 'GA',
    'Philippine Airlines': 'PR',
    'LATAM': 'LA',
    'Aeromexico': 'AM',
    'Copa Airlines': 'CM',
    'Avianca': 'AV',
    'Air India': 'AI',
    // Middle East & Africa Airlines
    'EgyptAir': 'MS',
    'Egypt Air': 'MS',
    'Nile Air': 'NP',
    'Air Cairo': 'SM',
    'Saudi Arabian Airlines': 'SV',
    'Saudia': 'SV',
    'Royal Jordanian': 'RJ',
    'Kuwait Airways': 'KU',
    'Gulf Air': 'GF',
    'Oman Air': 'WY',
    'Ethiopian Airlines': 'ET',
    'Kenya Airways': 'KQ',
    'South African Airways': 'SA',
    'Royal Air Maroc': 'AT'
  };

  static getAirlineCode(airlineName: string): string {
    // Try exact match first
    const exactMatch = this.airlineMap[airlineName];
    if (exactMatch) return exactMatch;
    
    // Try case-insensitive match
    const lowerName = airlineName.toLowerCase();
    for (const [name, code] of Object.entries(this.airlineMap)) {
      if (name.toLowerCase() === lowerName) {
        return code;
      }
    }
    
    // Try partial match
    for (const [name, code] of Object.entries(this.airlineMap)) {
      if (lowerName.includes(name.toLowerCase()) || name.toLowerCase().includes(lowerName)) {
        return code;
      }
    }
    
    // Log unknown airline
    console.warn(`[Shared Data] Unknown airline: ${airlineName}`);
    return 'XX';
  }

  static getAirlineName(airlineCode: string): string {
    // Find the first airline name that matches this code
    for (const [name, code] of Object.entries(this.airlineMap)) {
      if (code === airlineCode) {
        // Return the most specific name (longer name is usually more specific)
        return name;
      }
    }
    
    // If not found, return the code itself
    return airlineCode;
  }

  // Create a reverse mapping for faster lookups
  private static codeToNameMap: Record<string, string> | null = null;
  
  static getFullAirlineName(airlineCode: string): string {
    // Build reverse map on first use
    if (!this.codeToNameMap) {
      this.codeToNameMap = {};
      for (const [name, code] of Object.entries(this.airlineMap)) {
        // Prefer longer names (more specific)
        if (!this.codeToNameMap[code] || name.length > this.codeToNameMap[code].length) {
          this.codeToNameMap[code] = name;
        }
      }
    }
    
    return this.codeToNameMap[airlineCode] || airlineCode;
  }
}

export class DateTimeUtils {
  static convertDurationToISO(duration: string): string {
    // If already in ISO format (PT3H14M), return as-is
    if (duration.startsWith('PT') && duration.includes('H') && duration.includes('M')) {
      return duration;
    }
    
    // Handle: "6 hr 3 min", "1 day 3 hr 40 min", "45 min", "2 hr"
    let totalMinutes = 0;
    
    const dayMatch = duration.match(/(\d+)\s*day/i);
    if (dayMatch) {
      totalMinutes += parseInt(dayMatch[1]) * 24 * 60;
    }
    
    const hourMatch = duration.match(/(\d+)\s*hr/i);
    if (hourMatch) {
      totalMinutes += parseInt(hourMatch[1]) * 60;
    }
    
    const minMatch = duration.match(/(\d+)\s*min/i);
    if (minMatch) {
      totalMinutes += parseInt(minMatch[1]);
    }
    
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    
    return `PT${hours}H${minutes}M`;
  }

  static parseFlightDateTime(date: string, time: string, year?: number): string {
    try {
      // Use provided year or current year
      const actualYear = year || new Date().getFullYear();
      
      // Parse time (e.g., "6:15 AM")
      const timeMatch = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      if (!timeMatch) {
        console.warn(`[DateTimeUtils] Invalid time format: "${time}"`);
        return new Date().toISOString();
      }
      
      let hours = parseInt(timeMatch[1]);
      const minutes = parseInt(timeMatch[2]);
      const period = timeMatch[3]?.toUpperCase();
      
      // Convert to 24-hour format
      if (period === 'PM' && hours !== 12) {
        hours += 12;
      } else if (period === 'AM' && hours === 12) {
        hours = 0;
      }
      
      // Parse date (e.g., "Tue, Dec 23")
      const dateMatch = date.match(/\w+,\s*(\w+)\s*(\d+)/);
      if (!dateMatch) {
        console.warn(`[DateTimeUtils] Invalid date format: "${date}"`);
        return new Date().toISOString();
      }
      
      const month = dateMatch[1];
      const day = parseInt(dateMatch[2]);
      
      // Create ISO string in local time format (not UTC)
      // Format: YYYY-MM-DDTHH:mm:ss
      const monthMap: Record<string, string> = {
        'Jan': '01', 'Feb': '02', 'Mar': '03', 'Apr': '04',
        'May': '05', 'Jun': '06', 'Jul': '07', 'Aug': '08',
        'Sep': '09', 'Oct': '10', 'Nov': '11', 'Dec': '12'
      };
      
      const monthNum = monthMap[month] || '01';
      const dayStr = String(day).padStart(2, '0');
      const hoursStr = String(hours).padStart(2, '0');
      const minutesStr = String(minutes).padStart(2, '0');
      
      // Return as ISO string - this preserves the local time as-is
      const isoString = `${actualYear}-${monthNum}-${dayStr}T${hoursStr}:${minutesStr}:00`;
      
      console.log(`[DateTimeUtils] Parsed "${date} ${time}" → "${isoString}"`);
      return isoString;
    } catch (error) {
      console.warn(`[DateTimeUtils] Error parsing date "${date}" and time "${time}":`, error);
      return new Date().toISOString();
    }
  }
}
