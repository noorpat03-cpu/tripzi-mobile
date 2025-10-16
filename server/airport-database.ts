// FREE Static Airport Database
// Comprehensive list of major international airports worldwide
// ZERO COST - No API calls required

interface Airport {
  iata: string;
  name: string;
  city: string;
  country: string;
}

const AIRPORTS: Airport[] = [
  // North America - United States
  { iata: "ATL", name: "Hartsfield-Jackson Atlanta International Airport", city: "Atlanta", country: "US" },
  { iata: "LAX", name: "Los Angeles International Airport", city: "Los Angeles", country: "US" },
  { iata: "ORD", name: "O'Hare International Airport", city: "Chicago", country: "US" },
  { iata: "DFW", name: "Dallas/Fort Worth International Airport", city: "Dallas", country: "US" },
  { iata: "JFK", name: "John F. Kennedy International Airport", city: "New York", country: "US" },
  { iata: "DEN", name: "Denver International Airport", city: "Denver", country: "US" },
  { iata: "SFO", name: "San Francisco International Airport", city: "San Francisco", country: "US" },
  { iata: "LAS", name: "Harry Reid International Airport", city: "Las Vegas", country: "US" },
  { iata: "SEA", name: "Seattle-Tacoma International Airport", city: "Seattle", country: "US" },
  { iata: "MCO", name: "Orlando International Airport", city: "Orlando", country: "US" },
  { iata: "MIA", name: "Miami International Airport", city: "Miami", country: "US" },
  { iata: "EWR", name: "Newark Liberty International Airport", city: "Newark", country: "US" },
  { iata: "PHX", name: "Phoenix Sky Harbor International Airport", city: "Phoenix", country: "US" },
  { iata: "IAH", name: "George Bush Intercontinental Airport", city: "Houston", country: "US" },
  { iata: "BOS", name: "Logan International Airport", city: "Boston", country: "US" },
  { iata: "MSP", name: "Minneapolis-St Paul International Airport", city: "Minneapolis", country: "US" },
  { iata: "DTW", name: "Detroit Metropolitan Airport", city: "Detroit", country: "US" },
  { iata: "FLL", name: "Fort Lauderdale-Hollywood International Airport", city: "Fort Lauderdale", country: "US" },
  { iata: "LGA", name: "LaGuardia Airport", city: "New York", country: "US" },
  { iata: "PHL", name: "Philadelphia International Airport", city: "Philadelphia", country: "US" },
  { iata: "SAN", name: "San Diego International Airport", city: "San Diego", country: "US" },
  { iata: "PDX", name: "Portland International Airport", city: "Portland", country: "US" },
  { iata: "IAD", name: "Washington Dulles International Airport", city: "Washington", country: "US" },
  { iata: "DCA", name: "Ronald Reagan Washington National Airport", city: "Washington", country: "US" },
  { iata: "AUS", name: "Austin-Bergstrom International Airport", city: "Austin", country: "US" },
  { iata: "HNL", name: "Daniel K. Inouye International Airport", city: "Honolulu", country: "US" },

  // North America - Canada
  { iata: "YYZ", name: "Toronto Pearson International Airport", city: "Toronto", country: "CA" },
  { iata: "YVR", name: "Vancouver International Airport", city: "Vancouver", country: "CA" },
  { iata: "YUL", name: "Montréal-Pierre Elliott Trudeau International Airport", city: "Montreal", country: "CA" },
  { iata: "YYC", name: "Calgary International Airport", city: "Calgary", country: "CA" },
  { iata: "YOW", name: "Ottawa Macdonald-Cartier International Airport", city: "Ottawa", country: "CA" },

  // North America - Mexico
  { iata: "MEX", name: "Mexico City International Airport", city: "Mexico City", country: "MX" },
  { iata: "CUN", name: "Cancún International Airport", city: "Cancun", country: "MX" },
  { iata: "GDL", name: "Guadalajara International Airport", city: "Guadalajara", country: "MX" },

  // Europe - United Kingdom
  { iata: "LHR", name: "London Heathrow Airport", city: "London", country: "GB" },
  { iata: "LGW", name: "London Gatwick Airport", city: "London", country: "GB" },
  { iata: "MAN", name: "Manchester Airport", city: "Manchester", country: "GB" },
  { iata: "EDI", name: "Edinburgh Airport", city: "Edinburgh", country: "GB" },
  { iata: "STN", name: "London Stansted Airport", city: "London", country: "GB" },
  { iata: "LTN", name: "London Luton Airport", city: "London", country: "GB" },

  // Europe - France
  { iata: "CDG", name: "Charles de Gaulle Airport", city: "Paris", country: "FR" },
  { iata: "ORY", name: "Paris Orly Airport", city: "Paris", country: "FR" },
  { iata: "NCE", name: "Nice Côte d'Azur Airport", city: "Nice", country: "FR" },
  { iata: "LYS", name: "Lyon-Saint Exupéry Airport", city: "Lyon", country: "FR" },

  // Europe - Germany
  { iata: "FRA", name: "Frankfurt Airport", city: "Frankfurt", country: "DE" },
  { iata: "MUC", name: "Munich Airport", city: "Munich", country: "DE" },
  { iata: "TXL", name: "Berlin Tegel Airport", city: "Berlin", country: "DE" },
  { iata: "DUS", name: "Düsseldorf Airport", city: "Dusseldorf", country: "DE" },
  { iata: "HAM", name: "Hamburg Airport", city: "Hamburg", country: "DE" },

  // Europe - Spain
  { iata: "MAD", name: "Adolfo Suárez Madrid-Barajas Airport", city: "Madrid", country: "ES" },
  { iata: "BCN", name: "Barcelona-El Prat Airport", city: "Barcelona", country: "ES" },
  { iata: "PMI", name: "Palma de Mallorca Airport", city: "Palma de Mallorca", country: "ES" },
  { iata: "AGP", name: "Málaga-Costa del Sol Airport", city: "Malaga", country: "ES" },

  // Europe - Italy
  { iata: "FCO", name: "Leonardo da Vinci-Fiumicino Airport", city: "Rome", country: "IT" },
  { iata: "MXP", name: "Milan Malpensa Airport", city: "Milan", country: "IT" },
  { iata: "VCE", name: "Venice Marco Polo Airport", city: "Venice", country: "IT" },
  { iata: "NAP", name: "Naples International Airport", city: "Naples", country: "IT" },

  // Europe - Netherlands
  { iata: "AMS", name: "Amsterdam Airport Schiphol", city: "Amsterdam", country: "NL" },

  // Europe - Other
  { iata: "ZRH", name: "Zurich Airport", city: "Zurich", country: "CH" },
  { iata: "VIE", name: "Vienna International Airport", city: "Vienna", country: "AT" },
  { iata: "BRU", name: "Brussels Airport", city: "Brussels", country: "BE" },
  { iata: "CPH", name: "Copenhagen Airport", city: "Copenhagen", country: "DK" },
  { iata: "ARN", name: "Stockholm Arlanda Airport", city: "Stockholm", country: "SE" },
  { iata: "OSL", name: "Oslo Airport", city: "Oslo", country: "NO" },
  { iata: "HEL", name: "Helsinki-Vantaa Airport", city: "Helsinki", country: "FI" },
  { iata: "DUB", name: "Dublin Airport", city: "Dublin", country: "IE" },
  { iata: "LIS", name: "Lisbon Portela Airport", city: "Lisbon", country: "PT" },
  { iata: "ATH", name: "Athens International Airport", city: "Athens", country: "GR" },
  { iata: "IST", name: "Istanbul Airport", city: "Istanbul", country: "TR" },
  { iata: "WAW", name: "Warsaw Chopin Airport", city: "Warsaw", country: "PL" },
  { iata: "PRG", name: "Václav Havel Airport Prague", city: "Prague", country: "CZ" },

  // Middle East
  { iata: "DXB", name: "Dubai International Airport", city: "Dubai", country: "AE" },
  { iata: "AUH", name: "Abu Dhabi International Airport", city: "Abu Dhabi", country: "AE" },
  { iata: "DOH", name: "Hamad International Airport", city: "Doha", country: "QA" },
  { iata: "TLV", name: "Ben Gurion Airport", city: "Tel Aviv", country: "IL" },
  { iata: "JED", name: "King Abdulaziz International Airport", city: "Jeddah", country: "SA" },
  { iata: "RUH", name: "King Khalid International Airport", city: "Riyadh", country: "SA" },

  // Asia - China
  { iata: "PEK", name: "Beijing Capital International Airport", city: "Beijing", country: "CN" },
  { iata: "PVG", name: "Shanghai Pudong International Airport", city: "Shanghai", country: "CN" },
  { iata: "CAN", name: "Guangzhou Baiyun International Airport", city: "Guangzhou", country: "CN" },
  { iata: "CTU", name: "Chengdu Shuangliu International Airport", city: "Chengdu", country: "CN" },
  { iata: "HKG", name: "Hong Kong International Airport", city: "Hong Kong", country: "HK" },

  // Asia - Japan
  { iata: "HND", name: "Tokyo Haneda Airport", city: "Tokyo", country: "JP" },
  { iata: "NRT", name: "Narita International Airport", city: "Tokyo", country: "JP" },
  { iata: "KIX", name: "Kansai International Airport", city: "Osaka", country: "JP" },
  { iata: "NGO", name: "Chubu Centrair International Airport", city: "Nagoya", country: "JP" },

  // Asia - South Korea
  { iata: "ICN", name: "Incheon International Airport", city: "Seoul", country: "KR" },

  // Asia - Southeast Asia
  { iata: "SIN", name: "Singapore Changi Airport", city: "Singapore", country: "SG" },
  { iata: "BKK", name: "Suvarnabhumi Airport", city: "Bangkok", country: "TH" },
  { iata: "DMK", name: "Don Mueang International Airport", city: "Bangkok", country: "TH" },
  { iata: "KUL", name: "Kuala Lumpur International Airport", city: "Kuala Lumpur", country: "MY" },
  { iata: "CGK", name: "Soekarno-Hatta International Airport", city: "Jakarta", country: "ID" },
  { iata: "MNL", name: "Ninoy Aquino International Airport", city: "Manila", country: "PH" },
  { iata: "HAN", name: "Noi Bai International Airport", city: "Hanoi", country: "VN" },
  { iata: "SGN", name: "Tan Son Nhat International Airport", city: "Ho Chi Minh City", country: "VN" },

  // Asia - India
  { iata: "DEL", name: "Indira Gandhi International Airport", city: "Delhi", country: "IN" },
  { iata: "BOM", name: "Chhatrapati Shivaji Maharaj International Airport", city: "Mumbai", country: "IN" },
  { iata: "BLR", name: "Kempegowda International Airport", city: "Bangalore", country: "IN" },
  { iata: "HYD", name: "Rajiv Gandhi International Airport", city: "Hyderabad", country: "IN" },
  { iata: "MAA", name: "Chennai International Airport", city: "Chennai", country: "IN" },

  // Africa - Egypt
  { iata: "CAI", name: "Cairo International Airport", city: "Cairo", country: "EG" },
  { iata: "LXR", name: "Luxor International Airport", city: "Luxor", country: "EG" },
  { iata: "HRG", name: "Hurghada International Airport", city: "Hurghada", country: "EG" },
  { iata: "SSH", name: "Sharm El Sheikh International Airport", city: "Sharm El Sheikh", country: "EG" },
  { iata: "ASW", name: "Aswan International Airport", city: "Aswan", country: "EG" },

  // Africa - Other
  { iata: "JNB", name: "O.R. Tambo International Airport", city: "Johannesburg", country: "ZA" },
  { iata: "CPT", name: "Cape Town International Airport", city: "Cape Town", country: "ZA" },
  { iata: "CMN", name: "Mohammed V International Airport", city: "Casablanca", country: "MA" },
  { iata: "CAI", name: "Cairo International Airport", city: "Cairo", country: "EG" },
  { iata: "ADD", name: "Addis Ababa Bole International Airport", city: "Addis Ababa", country: "ET" },

  // Oceania
  { iata: "SYD", name: "Sydney Kingsford Smith Airport", city: "Sydney", country: "AU" },
  { iata: "MEL", name: "Melbourne Airport", city: "Melbourne", country: "AU" },
  { iata: "BNE", name: "Brisbane Airport", city: "Brisbane", country: "AU" },
  { iata: "PER", name: "Perth Airport", city: "Perth", country: "AU" },
  { iata: "AKL", name: "Auckland Airport", city: "Auckland", country: "NZ" },

  // South America
  { iata: "GRU", name: "São Paulo-Guarulhos International Airport", city: "Sao Paulo", country: "BR" },
  { iata: "GIG", name: "Rio de Janeiro-Galeão International Airport", city: "Rio de Janeiro", country: "BR" },
  { iata: "EZE", name: "Ministro Pistarini International Airport", city: "Buenos Aires", country: "AR" },
  { iata: "SCL", name: "Arturo Merino Benítez International Airport", city: "Santiago", country: "CL" },
  { iata: "BOG", name: "El Dorado International Airport", city: "Bogota", country: "CO" },
  { iata: "LIM", name: "Jorge Chávez International Airport", city: "Lima", country: "PE" },
];

export function getAirportDatabase(): Airport[] {
  return AIRPORTS;
}
