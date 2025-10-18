/**
 * Booking Validation Service
 * Ensures data authenticity and quality for all booking types
 */

interface ValidationResult {
  isValid: boolean;
  warnings: string[];
  sanitizedData: any;
}

// Airline IATA codes mapping
const AIRLINE_CODES: { [key: string]: string[] } = {
  'MS': ['Egypt Air', 'EgyptAir', 'Egyptair'],
  'TK': ['Turkish Airlines', 'Turkish', 'Turk Hava Yollari'],
  'FR': ['Ryanair'],
  'BA': ['British Airways'],
  'LH': ['Lufthansa'],
  'AF': ['Air France'],
  'KL': ['KLM'],
  'EK': ['Emirates'],
  'QR': ['Qatar Airways'],
  'UA': ['United', 'United Airlines'],
  'AA': ['American Airlines', 'American'],
  'DL': ['Delta', 'Delta Airlines'],
  'EY': ['Etihad', 'Etihad Airways'],
  'SV': ['Saudia', 'Saudi Arabian Airlines'],
  'WY': ['Oman Air'],
  'GF': ['Gulf Air'],
  'RJ': ['Royal Jordanian'],
  'NP': ['Nile Air'],
  'SM': ['Air Cairo']
};

export class BookingValidator {
  
  /**
   * Validate flight booking data for authenticity
   */
  static validateFlightBooking(bookingData: any): ValidationResult {
    const warnings: string[] = [];
    const sanitizedData = { ...bookingData };
    
    // Extract flight details
    const airline = bookingData.details?.airline || bookingData.title || '';
    const flightNumber = bookingData.details?.flightNumber || '';
    const airlineIata = bookingData.details?.airlineIata || '';
    
    // 1. Validate flight number format and airline code match
    if (flightNumber && airline) {
      const flightNumberMatch = flightNumber.match(/^([A-Z]{2})[\s-]?(\d+)$/i);
      
      if (flightNumberMatch) {
        const extractedCode = flightNumberMatch[1].toUpperCase();
        const flightNum = flightNumberMatch[2];
        
        // Check if airline name matches the flight number code
        const validCodes = this.getAirlineCodeFromName(airline);
        
        if (validCodes.length > 0 && !validCodes.includes(extractedCode)) {
          warnings.push(`Flight number code "${extractedCode}" doesn't match airline "${airline}". Expected: ${validCodes.join(' or ')}`);
          
          // Auto-correct if we have a known airline
          if (validCodes[0]) {
            sanitizedData.details = {
              ...sanitizedData.details,
              flightNumber: `${validCodes[0]}${flightNum}`,
              airlineIata: validCodes[0]
            };
            console.log(`✓ Auto-corrected flight number: ${flightNumber} → ${validCodes[0]}${flightNum}`);
          }
        } else {
          // Valid match, ensure airlineIata is set
          sanitizedData.details = {
            ...sanitizedData.details,
            airlineIata: extractedCode
          };
        }
      } else if (flightNumber) {
        warnings.push(`Flight number "${flightNumber}" is not in standard format (e.g., MS60, TK1234)`);
      }
    }
    
    // 2. Check for empty critical fields
    if (!airline) {
      warnings.push('Airline name is missing');
      sanitizedData.details = {
        ...sanitizedData.details,
        airline: 'Information not available'
      };
    }
    
    if (!flightNumber) {
      warnings.push('Flight number is missing');
    }
    
    // 3. Validate airport codes
    const departureAirport = bookingData.details?.departure?.airport;
    const arrivalAirport = bookingData.details?.arrival?.airport;
    
    if (departureAirport && !this.isValidAirportCode(departureAirport)) {
      warnings.push(`Departure airport code "${departureAirport}" may be invalid (should be 3 letters)`);
    }
    
    if (arrivalAirport && !this.isValidAirportCode(arrivalAirport)) {
      warnings.push(`Arrival airport code "${arrivalAirport}" may be invalid (should be 3 letters)`);
    }
    
    // 4. Validate times
    if (!bookingData.details?.departure?.time) {
      sanitizedData.details = {
        ...sanitizedData.details,
        departure: {
          ...sanitizedData.details?.departure,
          time: bookingData.startTime || ''
        }
      };
    }
    
    if (!bookingData.details?.arrival?.time) {
      sanitizedData.details = {
        ...sanitizedData.details,
        arrival: {
          ...sanitizedData.details?.arrival,
          time: bookingData.endTime || ''
        }
      };
    }
    
    return {
      isValid: warnings.length === 0 || warnings.every(w => !w.includes('missing')),
      warnings,
      sanitizedData
    };
  }
  
  /**
   * Get valid airline codes for a given airline name
   */
  private static getAirlineCodeFromName(airlineName: string): string[] {
    const normalized = airlineName.toLowerCase().trim();
    
    for (const [code, names] of Object.entries(AIRLINE_CODES)) {
      if (names.some(name => normalized.includes(name.toLowerCase()))) {
        return [code];
      }
    }
    
    return [];
  }
  
  /**
   * Validate airport code format (3 uppercase letters)
   */
  private static isValidAirportCode(code: string): boolean {
    return /^[A-Z]{3}$/i.test(code);
  }
  
  /**
   * Validate hotel booking data
   */
  static validateHotelBooking(bookingData: any): ValidationResult {
    const warnings: string[] = [];
    const sanitizedData = { ...bookingData };
    
    // Check for required hotel fields
    if (!bookingData.title) {
      warnings.push('Hotel name is missing');
      sanitizedData.title = 'Hotel (Information not available)';
    }
    
    if (!bookingData.location) {
      warnings.push('Hotel location is missing');
      sanitizedData.location = 'Location not specified';
    }
    
    return {
      isValid: warnings.length === 0,
      warnings,
      sanitizedData
    };
  }
  
  /**
   * Validate train booking data
   */
  static validateTrainBooking(bookingData: any): ValidationResult {
    const warnings: string[] = [];
    const sanitizedData = { ...bookingData };
    
    // Check train operator and number
    if (!bookingData.details?.operator) {
      warnings.push('Train operator is missing');
    }
    
    if (!bookingData.details?.trainNumber) {
      warnings.push('Train number is missing');
    }
    
    return {
      isValid: warnings.length === 0,
      warnings,
      sanitizedData
    };
  }
  
  /**
   * Main validation entry point - routes to appropriate validator
   */
  static validateBooking(bookingData: any): ValidationResult {
    console.log(`[Validation] Checking ${bookingData.type} booking...`);
    
    let result: ValidationResult;
    
    switch (bookingData.type) {
      case 'flight':
        result = this.validateFlightBooking(bookingData);
        break;
      case 'hotel':
        result = this.validateHotelBooking(bookingData);
        break;
      case 'train':
        result = this.validateTrainBooking(bookingData);
        break;
      default:
        result = {
          isValid: true,
          warnings: [],
          sanitizedData: bookingData
        };
    }
    
    if (result.warnings.length > 0) {
      console.log(`[Validation] ⚠️ Warnings for ${bookingData.type} booking:`);
      result.warnings.forEach(w => console.log(`  - ${w}`));
    } else {
      console.log(`[Validation] ✓ ${bookingData.type} booking passed validation`);
    }
    
    return result;
  }
}
