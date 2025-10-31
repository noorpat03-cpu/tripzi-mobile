import { IStorage } from './storage';

interface BookingData {
  type: string;
  tripId?: number | null;
  startDate: string;
  endDate?: string | null;
  title?: string;
  location?: string;
  details?: any;
}

/**
 * Auto-assign a booking to an existing trip or create a new trip
 * @param userId - User ID
 * @param bookingData - Booking data (will be mutated to add tripId)
 * @param storage - Storage instance
 */
export async function autoAssignBookingToTrip(
  userId: string,
  bookingData: BookingData,
  storage: IStorage
): Promise<void> {
  // Only auto-assign for flights, trains, and hotels without existing tripId
  if ((bookingData.type !== 'flight' && bookingData.type !== 'train' && bookingData.type !== 'hotel') || bookingData.tripId || !bookingData.startDate) {
    return;
  }

  // Airport to city mapping - comprehensive US + international airports
  const airportToCity: { [key: string]: string } = {
    // US Major Airports
    'JFK': 'New York', 'LGA': 'New York', 'EWR': 'New York',
    'LAX': 'Los Angeles', 'SFO': 'San Francisco', 'ORD': 'Chicago',
    'BOS': 'Boston', 'DFW': 'Dallas', 'IAH': 'Houston', 'HOU': 'Houston',
    'ATL': 'Atlanta', 'MIA': 'Miami', 'MCO': 'Orlando', 'SEA': 'Seattle',
    'DEN': 'Denver', 'PHX': 'Phoenix', 'LAS': 'Las Vegas', 'MSP': 'Minneapolis',
    'DTW': 'Detroit', 'PHL': 'Philadelphia', 'CLT': 'Charlotte', 'SLC': 'Salt Lake City',
    'SAN': 'San Diego', 'PDX': 'Portland', 'TPA': 'Tampa', 'BWI': 'Baltimore',
    'DCA': 'Washington', 'IAD': 'Washington', 'AUS': 'Austin', 'BNA': 'Nashville',
    // International
    'LXR': 'Luxor', 'CAI': 'Cairo', 'IST': 'Istanbul', 'SAW': 'Istanbul',
    'ASW': 'Aswan', 'SSH': 'Sharm El Sheikh', 'HRG': 'Hurghada',
    'AUH': 'Abu Dhabi', 'DXB': 'Dubai', 'DOH': 'Doha',
    'LHR': 'London', 'LGW': 'London', 'CDG': 'Paris', 'ORY': 'Paris',
    'FCO': 'Rome', 'BCN': 'Barcelona', 'AMS': 'Amsterdam',
    'FRA': 'Frankfurt', 'MUC': 'Munich', 'ZRH': 'Zurich',
    'VIE': 'Vienna', 'SIN': 'Singapore', 'HKG': 'Hong Kong',
    'NRT': 'Tokyo', 'HND': 'Tokyo', 'MAD': 'Madrid', 'SVQ': 'Sevilla',
    'TNG': 'Tangier', 'CMN': 'Casablanca'
  };
  
  // Extract departure and arrival cities from flights or trains
  let departureCity = null;
  let arrivalCity = null;
  let departureAirportCode = null;
  let arrivalAirportCode = null;
  
  if (bookingData.type === 'flight') {
    departureAirportCode = bookingData.details?.departure?.airport;
    arrivalAirportCode = bookingData.details?.arrival?.airport;
    
    // Try multiple sources: IATA code mapping, city from details, or parsed from title
    departureCity = bookingData.details?.departure?.city || 
                   (departureAirportCode ? airportToCity[departureAirportCode] : null) ||
                   departureAirportCode;
    arrivalCity = bookingData.details?.arrival?.city || 
                 (arrivalAirportCode ? airportToCity[arrivalAirportCode] : null) ||
                 arrivalAirportCode;
                 
    // Clean city names (remove state/country info for better matching)
    if (departureCity && departureCity.includes(',')) {
      departureCity = departureCity.split(',')[0].trim();
    }
    if (arrivalCity && arrivalCity.includes(',')) {
      arrivalCity = arrivalCity.split(',')[0].trim();
    }
  } else if (bookingData.type === 'train') {
    // Parse train location (e.g., "Madrid to Seville" or station names)
    const location = bookingData.location || bookingData.title || '';
    const locationMatch = location.match(/^([^-]+?)(?:\s*-\s*.*?)?\s+to\s+([^-]+?)(?:\s*-|$)/i);
    if (locationMatch) {
      departureCity = locationMatch[1].trim();
      arrivalCity = locationMatch[2].trim();
    } else {
      // Try to parse from details
      departureCity = bookingData.details?.departureStation || bookingData.details?.trainDepartureStation || null;
      arrivalCity = bookingData.details?.arrivalStation || bookingData.details?.trainArrivalStation || null;
    }
  } else if (bookingData.type === 'hotel') {
    // For hotels, extract city from location
    const location = bookingData.location || bookingData.title || '';
    
    // Try to extract city from location (e.g., "Houston, TX", "Houston", "Paris, France")
    if (location.includes(',')) {
      arrivalCity = location.split(',')[0].trim();
    } else {
      arrivalCity = location.trim();
    }
    
    // For hotels, arrival city is the destination
    departureCity = null;
    
    console.log(`[Auto-detect] 🏨 Hotel location parsed: "${location}" → City: "${arrivalCity}"`);
  }
  
  const bookingDate = new Date(bookingData.startDate);
  
  // Find all matching trips
  const allTrips = await storage.getTripsByUser(userId);
  
  // PRIORITY 1: Check if departure city has an existing trip (prevent duplicates!)
  let matchingTrip = null;
  if (departureCity) {
    matchingTrip = allTrips.find(trip => {
      if (!trip.cityName && !trip.name) return false;
      
      const tripCity = trip.cityName || trip.name;
      const cityMatch = tripCity.toLowerCase().includes(departureCity.toLowerCase()) || 
                       departureCity.toLowerCase().includes(tripCity.toLowerCase());
      
      if (!cityMatch) return false;
      
      const tripStart = new Date(trip.startDate);
      const tripEnd = new Date(trip.endDate);
      
      // Booking should be within or near the trip dates (±1 day for departure)
      return bookingDate >= new Date(tripStart.getTime() - 24*60*60*1000) && 
             bookingDate <= new Date(tripEnd.getTime() + 24*60*60*1000);
    });
    
    if (matchingTrip) {
      bookingData.tripId = matchingTrip.id;
      console.log(`[Auto-detect] ✅ Linked departure ${bookingData.type} to existing ${departureCity} trip: ${matchingTrip.name || matchingTrip.cityName} (ID: ${matchingTrip.id})`);
    }
  }
  
  // PRIORITY 2: If no departure match, check arrival city
  if (!matchingTrip && arrivalCity) {
    matchingTrip = allTrips.find(trip => {
      if (!trip.cityName && !trip.name) return false;
      
      const tripCity = trip.cityName || trip.name;
      const cityMatch = tripCity.toLowerCase().includes(arrivalCity.toLowerCase()) || 
                       arrivalCity.toLowerCase().includes(tripCity.toLowerCase());
      
      if (!cityMatch) return false;
      
      const tripStart = new Date(trip.startDate);
      const tripEnd = new Date(trip.endDate);
      
      return bookingDate >= tripStart && bookingDate <= tripEnd;
    });
    
    if (matchingTrip) {
      bookingData.tripId = matchingTrip.id;
      console.log(`[Auto-detect] ✅ Linked arrival ${bookingData.type} to ${arrivalCity} trip: ${matchingTrip.name || matchingTrip.cityName} (ID: ${matchingTrip.id})`);
    }
  }
  
  // PRIORITY 3: Auto-create trip for arrival city if no match found
  if (!matchingTrip && arrivalCity && arrivalCity !== departureCity) {
    try {
      console.log(`[Auto-detect] 🏗️ Auto-creating trip for arrival city: ${arrivalCity}`);
      
      // Calculate trip dates based on flight dates
      const endDate = bookingData.endDate || bookingData.startDate;
      
      // Create new trip for arrival city
      const newTrip = await storage.createTrip({
        userId,
        name: `${arrivalCity} Trip`,
        startDate: bookingData.startDate,
        endDate,
        cityName: arrivalCity,
        description: `Auto-created from ${bookingData.type} booking`,
      });
      
      bookingData.tripId = newTrip.id;
      console.log(`[Auto-detect] ✅ Auto-created ${arrivalCity} trip (ID: ${newTrip.id}) and linked ${bookingData.type}`);
    } catch (err) {
      console.error(`[Auto-detect] ❌ Failed to auto-create trip for ${arrivalCity}:`, err);
    }
  } else if (!matchingTrip) {
    console.log(`[Auto-detect] ℹ️ No matching trip found for ${departureCity || '?'} → ${arrivalCity || '?'} on ${bookingData.startDate}`);
  }
}
