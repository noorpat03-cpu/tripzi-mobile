interface CitySearchResult {
  name: string;
  country: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  population?: number;
  region?: string;
}

interface GeoNamesResponse {
  geonames: Array<{
    name: string;
    countryName: string;
    countryCode: string;
    lat: string;
    lng: string;
    population: number;
    adminName1?: string;
    fcl: string;
    fcode: string;
  }>;
}

export async function searchCitiesGlobally(query: string): Promise<CitySearchResult[]> {
  try {
    // Using GeoNames API for comprehensive global city search
    const response = await fetch(
      `http://api.geonames.org/searchJSON?q=${encodeURIComponent(query)}&maxRows=20&featureClass=P&orderby=population&username=demo`,
      {
        headers: {
          'Accept': 'application/json',
        },
      }
    );

    if (!response.ok) {
      console.warn('GeoNames API not available, using fallback');
      return getFallbackCitySearch(query);
    }

    const data: GeoNamesResponse = await response.json();
    
    return data.geonames
      .filter(city => 
        city.fcl === 'P' && // Only populated places
        city.fcode.startsWith('PPL') && // Cities, towns, villages
        city.population > 10000 // Minimum population threshold
      )
      .map(city => ({
        name: city.name,
        country: city.countryName,
        countryCode: city.countryCode,
        latitude: parseFloat(city.lat),
        longitude: parseFloat(city.lng),
        population: city.population,
        region: city.adminName1
      }))
      .slice(0, 12); // Limit to 12 results

  } catch (error) {
    console.error('Error searching cities:', error);
    return getFallbackCitySearch(query);
  }
}

// Comprehensive fallback with world's major cities
function getFallbackCitySearch(query: string): CitySearchResult[] {
  const majorWorldCities: CitySearchResult[] = [
    // Europe
    { name: "London", country: "United Kingdom", countryCode: "GB", latitude: 51.5074, longitude: -0.1278 },
    { name: "Paris", country: "France", countryCode: "FR", latitude: 48.8566, longitude: 2.3522 },
    { name: "Berlin", country: "Germany", countryCode: "DE", latitude: 52.5200, longitude: 13.4050 },
    { name: "Madrid", country: "Spain", countryCode: "ES", latitude: 40.4168, longitude: -3.7038 },
    { name: "Rome", country: "Italy", countryCode: "IT", latitude: 41.9028, longitude: 12.4964 },
    { name: "Amsterdam", country: "Netherlands", countryCode: "NL", latitude: 52.3676, longitude: 4.9041 },
    { name: "Vienna", country: "Austria", countryCode: "AT", latitude: 48.2082, longitude: 16.3738 },
    { name: "Prague", country: "Czech Republic", countryCode: "CZ", latitude: 50.0755, longitude: 14.4378 },
    { name: "Barcelona", country: "Spain", countryCode: "ES", latitude: 41.3851, longitude: 2.1734 },
    { name: "Stockholm", country: "Sweden", countryCode: "SE", latitude: 59.3293, longitude: 18.0686 },
    { name: "Copenhagen", country: "Denmark", countryCode: "DK", latitude: 55.6761, longitude: 12.5683 },
    { name: "Warsaw", country: "Poland", countryCode: "PL", latitude: 52.2297, longitude: 21.0122 },
    { name: "Budapest", country: "Hungary", countryCode: "HU", latitude: 47.4979, longitude: 19.0402 },
    { name: "Brussels", country: "Belgium", countryCode: "BE", latitude: 50.8503, longitude: 4.3517 },
    { name: "Zurich", country: "Switzerland", countryCode: "CH", latitude: 47.3769, longitude: 8.5417 },
    { name: "Dublin", country: "Ireland", countryCode: "IE", latitude: 53.3498, longitude: -6.2603 },
    { name: "Oslo", country: "Norway", countryCode: "NO", latitude: 59.9139, longitude: 10.7522 },
    { name: "Helsinki", country: "Finland", countryCode: "FI", latitude: 60.1699, longitude: 24.9384 },
    
    // Asia
    { name: "Tokyo", country: "Japan", countryCode: "JP", latitude: 35.6762, longitude: 139.6503 },
    { name: "Seoul", country: "South Korea", countryCode: "KR", latitude: 37.5665, longitude: 126.9780 },
    { name: "Beijing", country: "China", countryCode: "CN", latitude: 39.9042, longitude: 116.4074 },
    { name: "Shanghai", country: "China", countryCode: "CN", latitude: 31.2304, longitude: 121.4737 },
    { name: "Hong Kong", country: "Hong Kong", countryCode: "HK", latitude: 22.3193, longitude: 114.1694 },
    { name: "Singapore", country: "Singapore", countryCode: "SG", latitude: 1.3521, longitude: 103.8198 },
    { name: "Bangkok", country: "Thailand", countryCode: "TH", latitude: 13.7563, longitude: 100.5018 },
    { name: "Mumbai", country: "India", countryCode: "IN", latitude: 19.0760, longitude: 72.8777 },
    { name: "Delhi", country: "India", countryCode: "IN", latitude: 28.7041, longitude: 77.1025 },
    { name: "Bangalore", country: "India", countryCode: "IN", latitude: 12.9716, longitude: 77.5946 },
    { name: "Manila", country: "Philippines", countryCode: "PH", latitude: 14.5995, longitude: 120.9842 },
    { name: "Jakarta", country: "Indonesia", countryCode: "ID", latitude: -6.2088, longitude: 106.8456 },
    { name: "Kuala Lumpur", country: "Malaysia", countryCode: "MY", latitude: 3.1390, longitude: 101.6869 },
    { name: "Ho Chi Minh City", country: "Vietnam", countryCode: "VN", latitude: 10.8231, longitude: 106.6297 },
    
    // Middle East & Africa
    { name: "Dubai", country: "United Arab Emirates", countryCode: "AE", latitude: 25.2048, longitude: 55.2708 },
    { name: "Istanbul", country: "Turkey", countryCode: "TR", latitude: 41.0082, longitude: 28.9784 },
    { name: "Cairo", country: "Egypt", countryCode: "EG", latitude: 30.0444, longitude: 31.2357 },
    { name: "Casablanca", country: "Morocco", countryCode: "MA", latitude: 33.5731, longitude: -7.5898 },
    { name: "Marrakech", country: "Morocco", countryCode: "MA", latitude: 31.6295, longitude: -7.9811 },
    { name: "Lagos", country: "Nigeria", countryCode: "NG", latitude: 6.5244, longitude: 3.3792 },
    { name: "Cape Town", country: "South Africa", countryCode: "ZA", latitude: -33.9249, longitude: 18.4241 },
    { name: "Johannesburg", country: "South Africa", countryCode: "ZA", latitude: -26.2041, longitude: 28.0473 },
    { name: "Nairobi", country: "Kenya", countryCode: "KE", latitude: -1.2921, longitude: 36.8219 },
    { name: "Tel Aviv", country: "Israel", countryCode: "IL", latitude: 32.0853, longitude: 34.7818 },
    { name: "Riyadh", country: "Saudi Arabia", countryCode: "SA", latitude: 24.7136, longitude: 46.6753 },
    { name: "Doha", country: "Qatar", countryCode: "QA", latitude: 25.2854, longitude: 51.5310 },
    
    // North America
    { name: "New York", country: "United States", countryCode: "US", latitude: 40.7128, longitude: -74.0060 },
    { name: "Los Angeles", country: "United States", countryCode: "US", latitude: 34.0522, longitude: -118.2437 },
    { name: "Chicago", country: "United States", countryCode: "US", latitude: 41.8781, longitude: -87.6298 },
    { name: "San Francisco", country: "United States", countryCode: "US", latitude: 37.7749, longitude: -122.4194 },
    { name: "Toronto", country: "Canada", countryCode: "CA", latitude: 43.6532, longitude: -79.3832 },
    { name: "Vancouver", country: "Canada", countryCode: "CA", latitude: 49.2827, longitude: -123.1207 },
    { name: "Mexico City", country: "Mexico", countryCode: "MX", latitude: 19.4326, longitude: -99.1332 },
    
    // South America
    { name: "São Paulo", country: "Brazil", countryCode: "BR", latitude: -23.5505, longitude: -46.6333 },
    { name: "Rio de Janeiro", country: "Brazil", countryCode: "BR", latitude: -22.9068, longitude: -43.1729 },
    { name: "Buenos Aires", country: "Argentina", countryCode: "AR", latitude: -34.6118, longitude: -58.3960 },
    { name: "Lima", country: "Peru", countryCode: "PE", latitude: -12.0464, longitude: -77.0428 },
    { name: "Bogotá", country: "Colombia", countryCode: "CO", latitude: 4.7110, longitude: -74.0721 },
    { name: "Santiago", country: "Chile", countryCode: "CL", latitude: -33.4489, longitude: -70.6693 },
    
    // Oceania
    { name: "Sydney", country: "Australia", countryCode: "AU", latitude: -33.8688, longitude: 151.2093 },
    { name: "Melbourne", country: "Australia", countryCode: "AU", latitude: -37.8136, longitude: 144.9631 },
    { name: "Auckland", country: "New Zealand", countryCode: "NZ", latitude: -36.8485, longitude: 174.7633 },
    
    // Russia & Eastern Europe
    { name: "Moscow", country: "Russia", countryCode: "RU", latitude: 55.7558, longitude: 37.6176 },
    { name: "Saint Petersburg", country: "Russia", countryCode: "RU", latitude: 59.9311, longitude: 30.3609 },
    { name: "Kiev", country: "Ukraine", countryCode: "UA", latitude: 50.4501, longitude: 30.5234 },
  ];

  const queryLower = query.toLowerCase();
  return majorWorldCities
    .filter(city => 
      city.name.toLowerCase().includes(queryLower) ||
      city.country.toLowerCase().includes(queryLower)
    )
    .slice(0, 12);
}