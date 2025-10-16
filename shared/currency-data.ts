// Comprehensive country to currency mapping
// Data source: ISO 4217 currency codes

export interface CurrencyInfo {
  symbol: string;
  code: string;
}

export const countryCurrencyMap: Record<string, CurrencyInfo> = {
  // Europe
  "Austria": { symbol: "€", code: "EUR" },
  "Belgium": { symbol: "€", code: "EUR" },
  "Croatia": { symbol: "€", code: "EUR" },
  "Cyprus": { symbol: "€", code: "EUR" },
  "Estonia": { symbol: "€", code: "EUR" },
  "Finland": { symbol: "€", code: "EUR" },
  "France": { symbol: "€", code: "EUR" },
  "Germany": { symbol: "€", code: "EUR" },
  "Greece": { symbol: "€", code: "EUR" },
  "Ireland": { symbol: "€", code: "EUR" },
  "Italy": { symbol: "€", code: "EUR" },
  "Latvia": { symbol: "€", code: "EUR" },
  "Lithuania": { symbol: "€", code: "EUR" },
  "Luxembourg": { symbol: "€", code: "EUR" },
  "Malta": { symbol: "€", code: "EUR" },
  "Netherlands": { symbol: "€", code: "EUR" },
  "Portugal": { symbol: "€", code: "EUR" },
  "Slovakia": { symbol: "€", code: "EUR" },
  "Slovenia": { symbol: "€", code: "EUR" },
  "Spain": { symbol: "€", code: "EUR" },
  
  // United Kingdom
  "United Kingdom": { symbol: "£", code: "GBP" },
  
  // Switzerland
  "Switzerland": { symbol: "CHF", code: "CHF" },
  
  // Scandinavia
  "Denmark": { symbol: "kr", code: "DKK" },
  "Norway": { symbol: "kr", code: "NOK" },
  "Sweden": { symbol: "kr", code: "SEK" },
  "Iceland": { symbol: "kr", code: "ISK" },
  
  // Eastern Europe
  "Poland": { symbol: "zł", code: "PLN" },
  "Czech Republic": { symbol: "Kč", code: "CZK" },
  "Czechia": { symbol: "Kč", code: "CZK" },
  "Hungary": { symbol: "Ft", code: "HUF" },
  "Romania": { symbol: "lei", code: "RON" },
  "Bulgaria": { symbol: "лв", code: "BGN" },
  "Serbia": { symbol: "дин", code: "RSD" },
  "Ukraine": { symbol: "₴", code: "UAH" },
  "Russia": { symbol: "₽", code: "RUB" },
  "Russian Federation": { symbol: "₽", code: "RUB" },
  
  // Middle East & Turkey
  "Turkey": { symbol: "₺", code: "TRY" },
  "Türkiye": { symbol: "₺", code: "TRY" },
  "United Arab Emirates": { symbol: "د.إ", code: "AED" },
  "Saudi Arabia": { symbol: "﷼", code: "SAR" },
  "Qatar": { symbol: "﷼", code: "QAR" },
  "Kuwait": { symbol: "د.ك", code: "KWD" },
  "Bahrain": { symbol: "د.ب", code: "BHD" },
  "Oman": { symbol: "﷼", code: "OMR" },
  "Israel": { symbol: "₪", code: "ILS" },
  "Jordan": { symbol: "د.ا", code: "JOD" },
  "Lebanon": { symbol: "ل.ل", code: "LBP" },
  
  // Africa
  "Egypt": { symbol: "E£", code: "EGP" },
  "Morocco": { symbol: "د.م.", code: "MAD" },
  "South Africa": { symbol: "R", code: "ZAR" },
  "Nigeria": { symbol: "₦", code: "NGN" },
  "Kenya": { symbol: "KSh", code: "KES" },
  "Ghana": { symbol: "₵", code: "GHS" },
  "Tunisia": { symbol: "د.ت", code: "TND" },
  "Algeria": { symbol: "د.ج", code: "DZD" },
  
  // Americas
  "United States": { symbol: "$", code: "USD" },
  "Canada": { symbol: "C$", code: "CAD" },
  "Mexico": { symbol: "$", code: "MXN" },
  "Brazil": { symbol: "R$", code: "BRL" },
  "Argentina": { symbol: "$", code: "ARS" },
  "Chile": { symbol: "$", code: "CLP" },
  "Colombia": { symbol: "$", code: "COP" },
  "Peru": { symbol: "S/", code: "PEN" },
  "Uruguay": { symbol: "$", code: "UYU" },
  "Costa Rica": { symbol: "₡", code: "CRC" },
  
  // Asia
  "China": { symbol: "¥", code: "CNY" },
  "Japan": { symbol: "¥", code: "JPY" },
  "South Korea": { symbol: "₩", code: "KRW" },
  "Republic of Korea": { symbol: "₩", code: "KRW" },
  "India": { symbol: "₹", code: "INR" },
  "Pakistan": { symbol: "₨", code: "PKR" },
  "Bangladesh": { symbol: "৳", code: "BDT" },
  "Thailand": { symbol: "฿", code: "THB" },
  "Vietnam": { symbol: "₫", code: "VND" },
  "Indonesia": { symbol: "Rp", code: "IDR" },
  "Malaysia": { symbol: "RM", code: "MYR" },
  "Singapore": { symbol: "S$", code: "SGD" },
  "Philippines": { symbol: "₱", code: "PHP" },
  "Taiwan": { symbol: "NT$", code: "TWD" },
  "Hong Kong": { symbol: "HK$", code: "HKD" },
  
  // Oceania
  "Australia": { symbol: "A$", code: "AUD" },
  "New Zealand": { symbol: "NZ$", code: "NZD" },
};

export function getCurrencyForCountry(country: string): CurrencyInfo | null {
  // Direct lookup
  if (countryCurrencyMap[country]) {
    return countryCurrencyMap[country];
  }
  
  // Case-insensitive lookup
  const countryKey = Object.keys(countryCurrencyMap).find(
    key => key.toLowerCase() === country.toLowerCase()
  );
  
  if (countryKey) {
    return countryCurrencyMap[countryKey];
  }
  
  return null;
}
