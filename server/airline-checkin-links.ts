export const AIRLINE_CHECKIN_LINKS: Record<string, string> = {
  // US Airlines
  'Alaska Airlines': 'https://reservations.alaskaair.com/checkin/',
  'American Airlines': 'https://www.aa.com/homePage.do',
  'Delta Air Lines': 'https://www.delta.com/mytrips/checkin',
  'United Airlines': 'https://www.united.com/en/us/checkin',
  'Southwest Airlines': 'https://www.southwest.com/air/check-in/',
  'JetBlue Airways': 'https://www.jetblue.com/check-in',
  'Spirit Airlines': 'https://www.spirit.com/check-in',
  'Frontier Airlines': 'https://www.flyfrontier.com/travel/check-in/',
  
  // International Airlines
  'Turkish Airlines': 'https://www.turkishairlines.com/en-int/online-services/check-in/',
  'EgyptAir': 'https://www.egyptair.com/en/fly/check-in/Pages/default.aspx',
  'Ryanair': 'https://www.ryanair.com/gb/en/check-in',
  'British Airways': 'https://www.britishairways.com/travel/olcilandingpageauthreq/public/en_gb',
  'Lufthansa': 'https://www.lufthansa.com/us/en/online-check-in',
  'Air France': 'https://www.airfrance.us/US/en/common/transverse/footer/footer-edito/online-check-in.htm',
  'KLM': 'https://www.klm.com/information/checkin/internet-checkin',
  'Emirates': 'https://www.emirates.com/us/english/before-you-fly/check-in-online/',
  'Qatar Airways': 'https://www.qatarairways.com/en/check-in.html',
  'Singapore Airlines': 'https://www.singaporeair.com/en_UK/us/travel-info/check-in/',
  
  // Add fallback
  'default': 'https://www.google.com/search?q={{airline}}+check+in'
};

export function getAirlineCheckInLink(airlineName: string): string {
  // Try exact match first
  if (AIRLINE_CHECKIN_LINKS[airlineName]) {
    return AIRLINE_CHECKIN_LINKS[airlineName];
  }
  
  // Try partial match (e.g., "Alaska" in "Alaska Airlines")
  const partialMatch = Object.keys(AIRLINE_CHECKIN_LINKS).find(key => 
    airlineName.toLowerCase().includes(key.toLowerCase()) ||
    key.toLowerCase().includes(airlineName.toLowerCase())
  );
  
  if (partialMatch) {
    return AIRLINE_CHECKIN_LINKS[partialMatch];
  }
  
  // Return search link as fallback
  return AIRLINE_CHECKIN_LINKS.default.replace('{{airline}}', encodeURIComponent(airlineName));
}
