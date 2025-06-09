interface GooglePlacesResponse {
  candidates: Array<{
    formatted_address: string;
    geometry: {
      location: {
        lat: number;
        lng: number;
      };
    };
    name: string;
    place_id: string;
    types: string[];
  }>;
  status: string;
}

interface CityValidationResult {
  isValid: boolean;
  suggestedData?: {
    name: string;
    country: string;
    latitude: number;
    longitude: number;
    formattedAddress: string;
  };
  error?: string;
}

function normalizeCountryName(country: string): string {
  const countryMappings: { [key: string]: string } = {
    "USA": "United States",
    "US": "United States",
    "United States of America": "United States",
    "UK": "United Kingdom",
    "Britain": "United Kingdom",
    "Great Britain": "United Kingdom",
    "UAE": "United Arab Emirates",
    "Russia": "Russian Federation",
    "South Korea": "Republic of Korea",
    "North Korea": "Democratic People's Republic of Korea"
  };
  
  return countryMappings[country] || country;
}

export async function validateCityWithGooglePlaces(cityName: string, country?: string): Promise<CityValidationResult> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  
  if (!apiKey) {
    return {
      isValid: false,
      error: "Google Places API key not configured"
    };
  }

  try {
    const query = country ? `${cityName}, ${country}` : cityName;
    const url = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(query)}&inputtype=textquery&fields=formatted_address,geometry,name,place_id,types&language=en&key=${apiKey}`;
    
    const response = await fetch(url);
    const data: GooglePlacesResponse = await response.json();

    if (data.status !== 'OK' || !data.candidates || data.candidates.length === 0) {
      return {
        isValid: false,
        error: "City not found in Google Places database"
      };
    }

    const candidate = data.candidates[0];
    
    // Check if it's actually a city/locality
    const cityTypes = ['locality', 'administrative_area_level_1', 'administrative_area_level_2', 'political'];
    const hasValidType = candidate.types.some(type => cityTypes.includes(type));
    
    if (!hasValidType) {
      return {
        isValid: false,
        error: "Location is not recognized as a city"
      };
    }

    // Extract country from formatted address
    const addressParts = candidate.formatted_address.split(', ');
    const extractedCountry = addressParts[addressParts.length - 1];
    
    // Normalize country names for consistency
    const normalizedCountry = normalizeCountryName(extractedCountry);

    return {
      isValid: true,
      suggestedData: {
        name: candidate.name,
        country: normalizedCountry,
        latitude: candidate.geometry.location.lat,
        longitude: candidate.geometry.location.lng,
        formattedAddress: candidate.formatted_address
      }
    };

  } catch (error) {
    console.error('Error validating city with Google Places:', error);
    return {
      isValid: false,
      error: "Failed to validate city"
    };
  }
}

export function getTimezoneFromCoordinates(latitude: number, longitude: number): string {
  // Simple timezone mapping based on longitude
  // This is a basic implementation - for production, you'd use a proper timezone API
  const timezoneMap: { [key: string]: string } = {
    // Americas
    "-180,-60": "America/Los_Angeles",
    "-120,-60": "America/Denver", 
    "-90,-60": "America/Chicago",
    "-75,-60": "America/New_York",
    "-45,-60": "America/Sao_Paulo",
    
    // Europe/Africa
    "0,60": "Europe/London",
    "15,60": "Europe/Berlin",
    "30,60": "Europe/Moscow",
    "45,60": "Asia/Dubai",
    
    // Asia
    "75,150": "Asia/Kolkata",
    "105,150": "Asia/Bangkok",
    "120,150": "Asia/Singapore",
    "135,150": "Asia/Tokyo",
    
    // Pacific
    "150,180": "Pacific/Auckland"
  };

  // Find closest timezone based on longitude
  let closestTimezone = "UTC";
  let minDistance = Infinity;

  for (const [range, timezone] of Object.entries(timezoneMap)) {
    const [minLng, maxLng] = range.split(',').map(Number);
    if (longitude >= minLng && longitude < maxLng) {
      closestTimezone = timezone;
      break;
    }
  }

  return closestTimezone;
}

export function getCurrencyForCountry(country: string): string {
  const currencyMap: { [key: string]: string } = {
    "United States": "USD",
    "Canada": "CAD",
    "United Kingdom": "GBP",
    "Germany": "EUR",
    "France": "EUR",
    "Italy": "EUR",
    "Spain": "EUR",
    "Japan": "JPY",
    "China": "CNY",
    "India": "INR",
    "Pakistan": "PKR",
    "United Arab Emirates": "AED",
    "Singapore": "SGD",
    "Australia": "AUD",
    "Switzerland": "CHF",
    "South Korea": "KRW",
    "Thailand": "THB",
    "Malaysia": "MYR",
    "Morocco": "MAD",
    "Saudi Arabia": "SAR",
    "Egypt": "EGP",
    "Turkey": "TRY",
    "South Africa": "ZAR",
    "Nigeria": "NGN",
    "Ghana": "GHS",
    "Kenya": "KES",
    "Tunisia": "TND",
    "Algeria": "DZD"
  };

  return currencyMap[country] || "USD";
}

export function getLanguageForCountry(country: string): string {
  const languageMap: { [key: string]: string } = {
    "United States": "en",
    "Canada": "en",
    "United Kingdom": "en",
    "Germany": "de",
    "France": "fr",
    "Italy": "it",
    "Spain": "es",
    "Japan": "ja",
    "China": "zh",
    "India": "hi",
    "Pakistan": "ur",
    "United Arab Emirates": "ar",
    "Singapore": "en",
    "Australia": "en",
    "Switzerland": "de",
    "South Korea": "ko",
    "Thailand": "th",
    "Malaysia": "en",
    "Morocco": "ar",
    "Saudi Arabia": "ar",
    "Egypt": "ar",
    "Turkey": "tr",
    "South Africa": "en",
    "Nigeria": "en",
    "Ghana": "en",
    "Kenya": "en",
    "Tunisia": "ar",
    "Algeria": "ar"
  };

  return languageMap[country] || "en";
}