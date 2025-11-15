/**
 * Location Normalizer - Expands state/province abbreviations for human-readable speech
 * 
 * CRITICAL: Rachel AI must sound conversational, not robotic
 * Saying "California" instead of "CA" makes her feel warm and natural
 * This normalizer expands abbreviations BEFORE they reach DeepSeek or TTS
 */

// U.S. State abbreviations → Full names
const US_STATES: Record<string, string> = {
  'AL': 'Alabama',
  'AK': 'Alaska',
  'AZ': 'Arizona',
  'AR': 'Arkansas',
  'CA': 'California',
  'CO': 'Colorado',
  'CT': 'Connecticut',
  'DE': 'Delaware',
  'FL': 'Florida',
  'GA': 'Georgia',
  'HI': 'Hawaii',
  'ID': 'Idaho',
  'IL': 'Illinois',
  'IN': 'Indiana',
  'IA': 'Iowa',
  'KS': 'Kansas',
  'KY': 'Kentucky',
  'LA': 'Louisiana',
  'ME': 'Maine',
  'MD': 'Maryland',
  'MA': 'Massachusetts',
  'MI': 'Michigan',
  'MN': 'Minnesota',
  'MS': 'Mississippi',
  'MO': 'Missouri',
  'MT': 'Montana',
  'NE': 'Nebraska',
  'NV': 'Nevada',
  'NH': 'New Hampshire',
  'NJ': 'New Jersey',
  'NM': 'New Mexico',
  'NY': 'New York',
  'NC': 'North Carolina',
  'ND': 'North Dakota',
  'OH': 'Ohio',
  'OK': 'Oklahoma',
  'OR': 'Oregon',
  'PA': 'Pennsylvania',
  'RI': 'Rhode Island',
  'SC': 'South Carolina',
  'SD': 'South Dakota',
  'TN': 'Tennessee',
  'TX': 'Texas',
  'UT': 'Utah',
  'VT': 'Vermont',
  'VA': 'Virginia',
  'WA': 'Washington',
  'WV': 'West Virginia',
  'WI': 'Wisconsin',
  'WY': 'Wyoming',
  'DC': 'District of Columbia',
  'AS': 'American Samoa',
  'GU': 'Guam',
  'MP': 'Northern Mariana Islands',
  'PR': 'Puerto Rico',
  'VI': 'U.S. Virgin Islands'
};

// Canadian provinces/territories
const CANADIAN_PROVINCES: Record<string, string> = {
  'AB': 'Alberta',
  'BC': 'British Columbia',
  'MB': 'Manitoba',
  'NB': 'New Brunswick',
  'NL': 'Newfoundland and Labrador',
  'NS': 'Nova Scotia',
  'ON': 'Ontario',
  'PE': 'Prince Edward Island',
  'QC': 'Quebec',
  'SK': 'Saskatchewan',
  'NT': 'Northwest Territories',
  'NU': 'Nunavut',
  'YT': 'Yukon'
};

// Australian states/territories
// NOTE: NT is renamed to NTA to avoid collision with Canadian Northwest Territories
const AUSTRALIAN_STATES: Record<string, string> = {
  'NSW': 'New South Wales',
  'VIC': 'Victoria',
  'QLD': 'Queensland',
  'WA': 'Western Australia',
  'SA': 'South Australia',
  'TAS': 'Tasmania',
  'ACT': 'Australian Capital Territory',
  'NTA': 'Northern Territory' // Use NTA to avoid NT collision with Canada
};

// Scoped region maps for context-aware expansion
const REGION_MAPS = {
  'United States': US_STATES,
  'USA': US_STATES,
  'US': US_STATES,
  'Canada': CANADIAN_PROVINCES,
  'CA': CANADIAN_PROVINCES, // Country code, not state
  'Australia': AUSTRALIAN_STATES,
  'AU': AUSTRALIAN_STATES,
};

/**
 * Expand state/province abbreviation to full name with optional country context
 * Example: "CA" → "California", "NY" → "New York"
 * 
 * CRITICAL: Handles collisions like NT (Canada Northwest Territories vs Australia Northern Territory)
 * When country is provided, uses country-specific mapping
 */
export function expandStateAbbreviation(
  abbreviation: string | undefined | null,
  country?: string | null
): string {
  if (!abbreviation) return '';
  
  const normalized = abbreviation.trim().toUpperCase();
  
  // If country context provided, use country-specific map
  if (country) {
    const countryNormalized = country.trim();
    const regionMap = REGION_MAPS[countryNormalized as keyof typeof REGION_MAPS];
    if (regionMap && regionMap[normalized]) {
      return regionMap[normalized];
    }
  }
  
  // Fallback: Try US first (most common), then Canada, then Australia
  // This prioritizes US "CA" (California) over Canadian "CA"
  if (US_STATES[normalized]) return US_STATES[normalized];
  if (CANADIAN_PROVINCES[normalized]) return CANADIAN_PROVINCES[normalized];
  if (AUSTRALIAN_STATES[normalized]) return AUSTRALIAN_STATES[normalized];
  
  // No match found, return original
  return abbreviation;
}

/**
 * Normalize location string for conversational speech
 * Examples:
 *   "Danville, CA" → "Danville, California"
 *   "Phoenix, AZ" → "Phoenix, Arizona"
 *   "New York, NY" → "New York, New York" (grammatically correct!)
 * 
 * @param locationString - Location string to normalize
 * @param country - Optional country context for disambiguation (US, Canada, Australia)
 */
export function normalizeLocationString(
  locationString: string | undefined | null,
  country?: string | null
): string {
  if (!locationString) return '';
  
  // Pattern: "City, STATE" or "City, PROVINCE"
  const cityStatePattern = /^(.+?),\s*([A-Z]{2,3})$/;
  const match = locationString.trim().match(cityStatePattern);
  
  if (match) {
    const [, city, abbreviation] = match;
    const fullName = expandStateAbbreviation(abbreviation, country);
    return `${city}, ${fullName}`;
  }
  
  return locationString;
}

/**
 * Normalize location object for Rachel AI context
 * Expands state/province abbreviations in all location fields
 * Uses country context to resolve ambiguous abbreviations (e.g., NT)
 */
export function normalizeLocationObject(location: any): any {
  if (!location) return location;
  
  const normalized = { ...location };
  const country = normalized.country || normalized.countryName || null;
  
  // Expand state/province in location string
  if (normalized.location) {
    normalized.location = normalizeLocationString(normalized.location, country);
  }
  
  // Expand state/province field if exists
  if (normalized.state) {
    normalized.state = expandStateAbbreviation(normalized.state, country);
  }
  
  // Expand city field if it contains state abbreviation
  if (normalized.city && typeof normalized.city === 'string') {
    normalized.city = normalizeLocationString(normalized.city, country);
  }
  
  // Expand cityName if exists (sometimes used instead of city)
  if (normalized.cityName && typeof normalized.cityName === 'string') {
    normalized.cityName = normalizeLocationString(normalized.cityName, country);
  }
  
  // Expand country subdivisions (for international support)
  if (normalized.countrySubdivision) {
    normalized.countrySubdivision = expandStateAbbreviation(normalized.countrySubdivision, country);
  }
  
  return normalized;
}

/**
 * Normalize all location data in Rachel's context
 * Ensures every location string is human-readable
 */
export function normalizeContextLocations(context: any): any {
  if (!context) return context;
  
  const normalized = { ...context };
  
  // Normalize current location
  if (normalized.location) {
    normalized.location = normalizeLocationObject(normalized.location);
  }
  
  // Normalize journey history
  if (normalized.journeyHistory) {
    normalized.journeyHistory = normalized.journeyHistory.map((journey: any) => ({
      ...journey,
      trips: journey.trips?.map((trip: any) => normalizeLocationObject(trip))
    }));
  }
  
  // Normalize trip history
  if (normalized.tripHistory) {
    normalized.tripHistory = normalized.tripHistory.map((trip: any) => 
      normalizeLocationObject(trip)
    );
  }
  
  // Normalize journey state
  if (normalized.journeyState) {
    if (normalized.journeyState.currentCity) {
      normalized.journeyState.currentCity = normalizeLocationString(
        normalized.journeyState.currentCity
      );
    }
    
    // Normalize bookings in journey state
    ['todaysBookings', 'upcomingBookings', 'activeFlights'].forEach(key => {
      if (normalized.journeyState[key]) {
        normalized.journeyState[key] = normalized.journeyState[key].map((booking: any) =>
          normalizeLocationObject(booking)
        );
      }
    });
  }
  
  // Normalize location context (GPS-based)
  if (normalized.locationContext) {
    if (normalized.locationContext.nearbyPOIs) {
      normalized.locationContext.nearbyPOIs = normalized.locationContext.nearbyPOIs.map(
        (poi: any) => normalizeLocationObject(poi)
      );
    }
    
    if (normalized.locationContext.discoverablePOIs) {
      normalized.locationContext.discoverablePOIs = normalized.locationContext.discoverablePOIs.map(
        (poi: any) => normalizeLocationObject(poi)
      );
    }
  }
  
  return normalized;
}
