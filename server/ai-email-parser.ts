import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface ParsedBooking {
  type: 'flight' | 'hotel' | 'car' | 'train' | 'activity';
  confirmationNumber: string;
  travelers: Array<{
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    frequentFlyerNumber?: string;
  }>;
  
  // Flight-specific
  flights?: Array<{
    airline: string;
    flightNumber: string;
    departureAirport: string;
    arrivalAirport: string;
    departureCity: string;
    arrivalCity: string;
    departureDate: string;
    departureTime: string;
    arrivalDate: string;
    arrivalTime: string;
    duration?: string;
    aircraft?: string;
    class?: string;
    seatNumber?: string;
    terminal?: string;
    gate?: string;
  }>;
  
  // Hotel-specific
  hotel?: {
    name: string;
    address: string;
    city: string;
    checkInDate: string;
    checkInTime?: string;
    checkOutDate: string;
    checkOutTime?: string;
    roomType?: string;
    numberOfNights?: number;
  };
  
  // Car-specific
  car?: {
    company: string;
    pickupLocation: string;
    pickupCity: string;
    dropoffLocation: string;
    dropoffCity: string;
    pickupDate: string;
    pickupTime: string;
    dropoffDate: string;
    dropoffTime: string;
    carType?: string;
  };
  
  // Train-specific
  train?: {
    operator: string;
    trainNumber: string;
    departureStation: string;
    arrivalStation: string;
    departureCity: string;
    arrivalCity: string;
    departureDate: string;
    departureTime: string;
    arrivalDate: string;
    arrivalTime: string;
    class?: string;
    seatNumber?: string;
    carNumber?: string;
  };
  
  // Payment details
  totalCost?: number;
  currency?: string;
  paymentMethod?: string;
  
  // Source info
  source?: string; // e.g., "United Airlines", "Expedia", "Booking.com", "American Express"
}

export class AIEmailParser {
  /**
   * Uses Claude AI to intelligently parse booking confirmation emails
   * from ANY source (airlines, hotels, Expedia, Booking.com, American Express, etc.)
   */
  static async parseBookingEmail(emailBody: string, subject: string): Promise<ParsedBooking[]> {
    console.log('🤖 [AI Parser] Starting AI-powered email parsing...');
    console.log(`📧 Subject: ${subject}`);
    
    try {
      const response = await anthropic.messages.create({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 4000,
        temperature: 0, // Use 0 for deterministic extraction
        system: `You are an expert at extracting structured travel booking information from confirmation emails.

Your task is to analyze booking confirmation emails from ANY source (airlines, hotels, car rentals, trains, Expedia, Booking.com, American Express, etc.) and extract ALL booking details into a structured JSON format.

CRITICAL RULES:
1. Extract ALL travelers - don't miss any passenger/guest names
2. For flights, extract EVERY segment (outbound, return, connections)
3. Use ISO date format (YYYY-MM-DD) for all dates
4. Use 24-hour format (HH:MM) for times
5. Extract ALL confirmation numbers
6. If information is missing, use null (don't guess or hallucinate)
7. For multi-traveler bookings, list ALL travelers with their details
8. Extract airport codes (IATA) for flights
9. Identify the booking source (airline name, hotel chain, OTA like Expedia)

Return ONLY valid JSON array of bookings. No explanations, no markdown, just JSON.`,
        messages: [
          {
            role: 'user',
            content: `Extract ALL booking details from this confirmation email. Pay special attention to extracting ALL travelers.

Subject: ${subject}

Email Content:
${emailBody}

Return a JSON array of ParsedBooking objects with this structure:
{
  "type": "flight" | "hotel" | "car" | "train" | "activity",
  "confirmationNumber": "string",
  "source": "airline/hotel/OTA name",
  "travelers": [
    {
      "firstName": "string",
      "lastName": "string",
      "email": "string or null",
      "phone": "string or null",
      "frequentFlyerNumber": "string or null"
    }
  ],
  "flights": [ /* for flight bookings */
    {
      "airline": "string",
      "flightNumber": "string (e.g., UA776)",
      "departureAirport": "IATA code",
      "arrivalAirport": "IATA code",
      "departureCity": "full city name",
      "arrivalCity": "full city name",
      "departureDate": "YYYY-MM-DD",
      "departureTime": "HH:MM",
      "arrivalDate": "YYYY-MM-DD",
      "arrivalTime": "HH:MM",
      "duration": "string or null",
      "aircraft": "string or null",
      "class": "string or null",
      "seatNumber": "string or null"
    }
  ],
  "hotel": { /* for hotel bookings */ },
  "car": { /* for car rentals */ },
  "train": { /* for train bookings */ },
  "totalCost": number or null,
  "currency": "string or null"
}`
          }
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Unexpected response type from Claude');
      }

      // Extract JSON from response (Claude might wrap it in markdown)
      let jsonText = content.text.trim();
      
      // Remove markdown code blocks if present
      if (jsonText.startsWith('```json')) {
        jsonText = jsonText.replace(/^```json\s*/,'').replace(/\s*```$/,'');
      } else if (jsonText.startsWith('```')) {
        jsonText = jsonText.replace(/^```\s*/,'').replace(/\s*```$/,'');
      }

      const parsedBookings: ParsedBooking[] = JSON.parse(jsonText);
      
      console.log(`✅ [AI Parser] Successfully extracted ${parsedBookings.length} booking(s)`);
      
      // Log summary for debugging
      parsedBookings.forEach((booking, idx) => {
        console.log(`📋 Booking ${idx + 1}:`);
        console.log(`   Type: ${booking.type}`);
        console.log(`   Source: ${booking.source}`);
        console.log(`   Confirmation: ${booking.confirmationNumber}`);
        console.log(`   Travelers: ${booking.travelers?.length || 0}`);
        
        if (booking.flights) {
          console.log(`   Flights: ${booking.flights.length} segments`);
          booking.flights.forEach((flight, i) => {
            console.log(`     ${i + 1}. ${flight.airline} ${flight.flightNumber}: ${flight.departureAirport}→${flight.arrivalAirport} on ${flight.departureDate}`);
          });
        }
        
        if (booking.travelers) {
          console.log(`   Traveler Details:`);
          booking.travelers.forEach((traveler, i) => {
            console.log(`     ${i + 1}. ${traveler.firstName} ${traveler.lastName}`);
          });
        }
      });

      return parsedBookings;
      
    } catch (error) {
      console.error('❌ [AI Parser] Error parsing email with AI:', error);
      
      // If JSON parsing fails, log the raw response for debugging
      if (error instanceof SyntaxError) {
        console.error('❌ [AI Parser] Failed to parse JSON response');
      }
      
      throw error;
    }
  }
  
  /**
   * Convert AI-parsed bookings to database format
   * Stores booking-specific data in the `details` JSONB column
   */
  static convertToDBFormat(aiBooking: ParsedBooking, userId: string) {
    const dbBookings: any[] = [];
    
    if (aiBooking.type === 'flight' && aiBooking.flights) {
      aiBooking.flights.forEach((flight) => {
        const title = `${flight.airline} ${flight.flightNumber}: ${flight.departureCity} → ${flight.arrivalCity}`;
        const location = `${flight.departureAirport} → ${flight.arrivalAirport}`;
        
        dbBookings.push({
          userId,
          type: 'flight' as const,
          title,
          confirmationNumber: aiBooking.confirmationNumber,
          startDate: flight.departureDate,
          endDate: flight.arrivalDate,
          startTime: flight.departureTime,
          endTime: flight.arrivalTime,
          location,
          notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
          status: 'confirmed' as const,
          details: {
            // Flight-specific details
            airline: flight.airline,
            flightNumber: flight.flightNumber,
            departureAirport: flight.departureAirport,
            arrivalAirport: flight.arrivalAirport,
            departureCity: flight.departureCity,
            arrivalCity: flight.arrivalCity,
            duration: flight.duration,
            aircraft: flight.aircraft,
            class: flight.class,
            seatNumber: flight.seatNumber,
            terminal: flight.terminal,
            gate: flight.gate,
            
            // Booking metadata
            travelers: aiBooking.travelers,
            totalCost: aiBooking.totalCost,
            currency: aiBooking.currency,
            source: aiBooking.source,
          }
        });
      });
    } else if (aiBooking.type === 'hotel' && aiBooking.hotel) {
      const title = aiBooking.hotel.name;
      const location = `${aiBooking.hotel.city}`;
      
      dbBookings.push({
        userId,
        type: 'hotel' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: aiBooking.hotel.checkInDate,
        endDate: aiBooking.hotel.checkOutDate,
        startTime: aiBooking.hotel.checkInTime,
        endTime: aiBooking.hotel.checkOutTime,
        location,
        notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
        status: 'confirmed' as const,
        details: {
          hotelName: aiBooking.hotel.name,
          hotelAddress: aiBooking.hotel.address,
          roomType: aiBooking.hotel.roomType,
          numberOfNights: aiBooking.hotel.numberOfNights,
          travelers: aiBooking.travelers,
          totalCost: aiBooking.totalCost,
          currency: aiBooking.currency,
          source: aiBooking.source,
        }
      });
    } else if (aiBooking.type === 'car' && aiBooking.car) {
      const title = `${aiBooking.car.company} Car Rental`;
      const location = `${aiBooking.car.pickupCity}`;
      
      dbBookings.push({
        userId,
        type: 'car' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: aiBooking.car.pickupDate,
        endDate: aiBooking.car.dropoffDate,
        startTime: aiBooking.car.pickupTime,
        endTime: aiBooking.car.dropoffTime,
        location,
        notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
        status: 'confirmed' as const,
        details: {
          company: aiBooking.car.company,
          pickupLocation: aiBooking.car.pickupLocation,
          pickupCity: aiBooking.car.pickupCity,
          dropoffLocation: aiBooking.car.dropoffLocation,
          dropoffCity: aiBooking.car.dropoffCity,
          carType: aiBooking.car.carType,
          travelers: aiBooking.travelers,
          totalCost: aiBooking.totalCost,
          currency: aiBooking.currency,
          source: aiBooking.source,
        }
      });
    } else if (aiBooking.type === 'train' && aiBooking.train) {
      const title = `${aiBooking.train.operator} ${aiBooking.train.trainNumber}: ${aiBooking.train.departureCity} → ${aiBooking.train.arrivalCity}`;
      const location = `${aiBooking.train.departureStation} → ${aiBooking.train.arrivalStation}`;
      
      dbBookings.push({
        userId,
        type: 'train' as const,
        title,
        confirmationNumber: aiBooking.confirmationNumber,
        startDate: aiBooking.train.departureDate,
        endDate: aiBooking.train.arrivalDate,
        startTime: aiBooking.train.departureTime,
        endTime: aiBooking.train.arrivalTime,
        location,
        notes: aiBooking.source ? `Imported from ${aiBooking.source}` : undefined,
        status: 'confirmed' as const,
        details: {
          operator: aiBooking.train.operator,
          trainNumber: aiBooking.train.trainNumber,
          departureStation: aiBooking.train.departureStation,
          arrivalStation: aiBooking.train.arrivalStation,
          departureCity: aiBooking.train.departureCity,
          arrivalCity: aiBooking.train.arrivalCity,
          class: aiBooking.train.class,
          seatNumber: aiBooking.train.seatNumber,
          carNumber: aiBooking.train.carNumber,
          travelers: aiBooking.travelers,
          totalCost: aiBooking.totalCost,
          currency: aiBooking.currency,
          source: aiBooking.source,
        }
      });
    }
    
    return dbBookings;
  }
}
