import {
  countries,
  destinations,
  restaurants,
  userPreferences,
  itineraries,
  currencyRates,
  translations,
  type Country,
  type Destination,
  type Restaurant,
  type UserPreferences,
  type Itinerary,
  type CurrencyRate,
  type Translation,
  type InsertCountry,
  type InsertDestination,
  type InsertRestaurant,
  type InsertUserPreferences,
  type InsertItinerary,
  type InsertCurrencyRate,
  type InsertTranslation,
} from "@shared/schema";

export interface IStorage {
  // Countries
  getAllCountries(): Promise<Country[]>;
  getCountryById(id: number): Promise<Country | undefined>;
  getCountryByCode(code: string): Promise<Country | undefined>;
  createCountry(country: InsertCountry): Promise<Country>;

  // Destinations
  getDestinationsByCountry(countryId: number): Promise<Destination[]>;
  getDestinationById(id: number): Promise<Destination | undefined>;
  createDestination(destination: InsertDestination): Promise<Destination>;

  // Restaurants
  getRestaurantsByCountry(countryId: number): Promise<Restaurant[]>;
  getRestaurantsByCuisine(countryId: number, cuisine: string): Promise<Restaurant[]>;
  getRestaurantById(id: number): Promise<Restaurant | undefined>;
  createRestaurant(restaurant: InsertRestaurant): Promise<Restaurant>;

  // User Preferences
  getUserPreferences(userId: string): Promise<UserPreferences | undefined>;
  createOrUpdateUserPreferences(preferences: InsertUserPreferences): Promise<UserPreferences>;

  // Itineraries
  getItinerariesByUser(userId: string): Promise<Itinerary[]>;
  getItineraryById(id: number): Promise<Itinerary | undefined>;
  createItinerary(itinerary: InsertItinerary): Promise<Itinerary>;
  updateItinerary(id: number, itinerary: Partial<InsertItinerary>): Promise<Itinerary | undefined>;

  // Currency Rates
  getCurrencyRate(baseCurrency: string, targetCurrency: string): Promise<CurrencyRate | undefined>;
  createOrUpdateCurrencyRate(rate: InsertCurrencyRate): Promise<CurrencyRate>;

  // Translations
  getTranslation(sourceText: string, sourceLang: string, targetLang: string): Promise<Translation | undefined>;
  createTranslation(translation: InsertTranslation): Promise<Translation>;
}

export class MemStorage implements IStorage {
  private countries: Map<number, Country> = new Map();
  private destinations: Map<number, Destination> = new Map();
  private restaurants: Map<number, Restaurant> = new Map();
  private userPreferences: Map<string, UserPreferences> = new Map();
  private itineraries: Map<number, Itinerary> = new Map();
  private currencyRates: Map<string, CurrencyRate> = new Map();
  private translations: Map<string, Translation> = new Map();

  private currentCountryId = 1;
  private currentDestinationId = 1;
  private currentRestaurantId = 1;
  private currentUserPreferencesId = 1;
  private currentItineraryId = 1;
  private currentCurrencyRateId = 1;
  private currentTranslationId = 1;

  constructor() {
    this.seedInitialData();
  }

  private seedInitialData() {
    // Seed comprehensive countries list
    const countriesToSeed: InsertCountry[] = [
      { name: "Afghanistan", code: "AF", currency: "AFN", currencySymbol: "؋", language: "Dari", flagUrl: "https://flagcdn.com/w40/af.png" },
      { name: "Albania", code: "AL", currency: "ALL", currencySymbol: "L", language: "Albanian", flagUrl: "https://flagcdn.com/w40/al.png" },
      { name: "Algeria", code: "DZ", currency: "DZD", currencySymbol: "د.ج", language: "Arabic", flagUrl: "https://flagcdn.com/w40/dz.png" },
      { name: "Argentina", code: "AR", currency: "ARS", currencySymbol: "$", language: "Spanish", flagUrl: "https://flagcdn.com/w40/ar.png" },
      { name: "Armenia", code: "AM", currency: "AMD", currencySymbol: "֏", language: "Armenian", flagUrl: "https://flagcdn.com/w40/am.png" },
      { name: "Australia", code: "AU", currency: "AUD", currencySymbol: "$", language: "English", flagUrl: "https://flagcdn.com/w40/au.png" },
      { name: "Austria", code: "AT", currency: "EUR", currencySymbol: "€", language: "German", flagUrl: "https://flagcdn.com/w40/at.png" },
      { name: "Azerbaijan", code: "AZ", currency: "AZN", currencySymbol: "₼", language: "Azerbaijani", flagUrl: "https://flagcdn.com/w40/az.png" },
      { name: "Bahrain", code: "BH", currency: "BHD", currencySymbol: ".د.ب", language: "Arabic", flagUrl: "https://flagcdn.com/w40/bh.png" },
      { name: "Bangladesh", code: "BD", currency: "BDT", currencySymbol: "৳", language: "Bengali", flagUrl: "https://flagcdn.com/w40/bd.png" },
      { name: "Belgium", code: "BE", currency: "EUR", currencySymbol: "€", language: "Dutch", flagUrl: "https://flagcdn.com/w40/be.png" },
      { name: "Brazil", code: "BR", currency: "BRL", currencySymbol: "R$", language: "Portuguese", flagUrl: "https://flagcdn.com/w40/br.png" },
      { name: "Bulgaria", code: "BG", currency: "BGN", currencySymbol: "лв", language: "Bulgarian", flagUrl: "https://flagcdn.com/w40/bg.png" },
      { name: "Cambodia", code: "KH", currency: "KHR", currencySymbol: "៛", language: "Khmer", flagUrl: "https://flagcdn.com/w40/kh.png" },
      { name: "Canada", code: "CA", currency: "CAD", currencySymbol: "$", language: "English", flagUrl: "https://flagcdn.com/w40/ca.png" },
      { name: "Chile", code: "CL", currency: "CLP", currencySymbol: "$", language: "Spanish", flagUrl: "https://flagcdn.com/w40/cl.png" },
      { name: "China", code: "CN", currency: "CNY", currencySymbol: "¥", language: "Chinese", flagUrl: "https://flagcdn.com/w40/cn.png" },
      { name: "Colombia", code: "CO", currency: "COP", currencySymbol: "$", language: "Spanish", flagUrl: "https://flagcdn.com/w40/co.png" },
      { name: "Croatia", code: "HR", currency: "EUR", currencySymbol: "€", language: "Croatian", flagUrl: "https://flagcdn.com/w40/hr.png" },
      { name: "Czech Republic", code: "CZ", currency: "CZK", currencySymbol: "Kč", language: "Czech", flagUrl: "https://flagcdn.com/w40/cz.png" },
      { name: "Denmark", code: "DK", currency: "DKK", currencySymbol: "kr", language: "Danish", flagUrl: "https://flagcdn.com/w40/dk.png" },
      { name: "Egypt", code: "EG", currency: "EGP", currencySymbol: "£", language: "Arabic", flagUrl: "https://flagcdn.com/w40/eg.png" },
      { name: "Estonia", code: "EE", currency: "EUR", currencySymbol: "€", language: "Estonian", flagUrl: "https://flagcdn.com/w40/ee.png" },
      { name: "Finland", code: "FI", currency: "EUR", currencySymbol: "€", language: "Finnish", flagUrl: "https://flagcdn.com/w40/fi.png" },
      { name: "France", code: "FR", currency: "EUR", currencySymbol: "€", language: "French", flagUrl: "https://flagcdn.com/w40/fr.png" },
      { name: "Georgia", code: "GE", currency: "GEL", currencySymbol: "₾", language: "Georgian", flagUrl: "https://flagcdn.com/w40/ge.png" },
      { name: "Germany", code: "DE", currency: "EUR", currencySymbol: "€", language: "German", flagUrl: "https://flagcdn.com/w40/de.png" },
      { name: "Ghana", code: "GH", currency: "GHS", currencySymbol: "₵", language: "English", flagUrl: "https://flagcdn.com/w40/gh.png" },
      { name: "Greece", code: "GR", currency: "EUR", currencySymbol: "€", language: "Greek", flagUrl: "https://flagcdn.com/w40/gr.png" },
      { name: "Hungary", code: "HU", currency: "HUF", currencySymbol: "Ft", language: "Hungarian", flagUrl: "https://flagcdn.com/w40/hu.png" },
      { name: "Iceland", code: "IS", currency: "ISK", currencySymbol: "kr", language: "Icelandic", flagUrl: "https://flagcdn.com/w40/is.png" },
      { name: "India", code: "IN", currency: "INR", currencySymbol: "₹", language: "Hindi", flagUrl: "https://flagcdn.com/w40/in.png" },
      { name: "Indonesia", code: "ID", currency: "IDR", currencySymbol: "Rp", language: "Indonesian", flagUrl: "https://flagcdn.com/w40/id.png" },
      { name: "Iran", code: "IR", currency: "IRR", currencySymbol: "﷼", language: "Persian", flagUrl: "https://flagcdn.com/w40/ir.png" },
      { name: "Iraq", code: "IQ", currency: "IQD", currencySymbol: "ع.د", language: "Arabic", flagUrl: "https://flagcdn.com/w40/iq.png" },
      { name: "Ireland", code: "IE", currency: "EUR", currencySymbol: "€", language: "English", flagUrl: "https://flagcdn.com/w40/ie.png" },
      { name: "Israel", code: "IL", currency: "ILS", currencySymbol: "₪", language: "Hebrew", flagUrl: "https://flagcdn.com/w40/il.png" },
      { name: "Italy", code: "IT", currency: "EUR", currencySymbol: "€", language: "Italian", flagUrl: "https://flagcdn.com/w40/it.png" },
      { name: "Japan", code: "JP", currency: "JPY", currencySymbol: "¥", language: "Japanese", flagUrl: "https://flagcdn.com/w40/jp.png" },
      { name: "Jordan", code: "JO", currency: "JOD", currencySymbol: "د.ا", language: "Arabic", flagUrl: "https://flagcdn.com/w40/jo.png" },
      { name: "Kazakhstan", code: "KZ", currency: "KZT", currencySymbol: "₸", language: "Kazakh", flagUrl: "https://flagcdn.com/w40/kz.png" },
      { name: "Kenya", code: "KE", currency: "KES", currencySymbol: "Sh", language: "English", flagUrl: "https://flagcdn.com/w40/ke.png" },
      { name: "South Korea", code: "KR", currency: "KRW", currencySymbol: "₩", language: "Korean", flagUrl: "https://flagcdn.com/w40/kr.png" },
      { name: "Kuwait", code: "KW", currency: "KWD", currencySymbol: "د.ك", language: "Arabic", flagUrl: "https://flagcdn.com/w40/kw.png" },
      { name: "Latvia", code: "LV", currency: "EUR", currencySymbol: "€", language: "Latvian", flagUrl: "https://flagcdn.com/w40/lv.png" },
      { name: "Lebanon", code: "LB", currency: "LBP", currencySymbol: "ل.ل", language: "Arabic", flagUrl: "https://flagcdn.com/w40/lb.png" },
      { name: "Lithuania", code: "LT", currency: "EUR", currencySymbol: "€", language: "Lithuanian", flagUrl: "https://flagcdn.com/w40/lt.png" },
      { name: "Luxembourg", code: "LU", currency: "EUR", currencySymbol: "€", language: "French", flagUrl: "https://flagcdn.com/w40/lu.png" },
      { name: "Malaysia", code: "MY", currency: "MYR", currencySymbol: "RM", language: "Malay", flagUrl: "https://flagcdn.com/w40/my.png" },
      { name: "Mexico", code: "MX", currency: "MXN", currencySymbol: "$", language: "Spanish", flagUrl: "https://flagcdn.com/w40/mx.png" },
      { name: "Morocco", code: "MA", currency: "MAD", currencySymbol: "د.م.", language: "Arabic", flagUrl: "https://flagcdn.com/w40/ma.png" },
      { name: "Netherlands", code: "NL", currency: "EUR", currencySymbol: "€", language: "Dutch", flagUrl: "https://flagcdn.com/w40/nl.png" },
      { name: "New Zealand", code: "NZ", currency: "NZD", currencySymbol: "$", language: "English", flagUrl: "https://flagcdn.com/w40/nz.png" },
      { name: "Nigeria", code: "NG", currency: "NGN", currencySymbol: "₦", language: "English", flagUrl: "https://flagcdn.com/w40/ng.png" },
      { name: "Norway", code: "NO", currency: "NOK", currencySymbol: "kr", language: "Norwegian", flagUrl: "https://flagcdn.com/w40/no.png" },
      { name: "Oman", code: "OM", currency: "OMR", currencySymbol: "ر.ع.", language: "Arabic", flagUrl: "https://flagcdn.com/w40/om.png" },
      { name: "Pakistan", code: "PK", currency: "PKR", currencySymbol: "₨", language: "Urdu", flagUrl: "https://flagcdn.com/w40/pk.png" },
      { name: "Peru", code: "PE", currency: "PEN", currencySymbol: "S/", language: "Spanish", flagUrl: "https://flagcdn.com/w40/pe.png" },
      { name: "Philippines", code: "PH", currency: "PHP", currencySymbol: "₱", language: "Filipino", flagUrl: "https://flagcdn.com/w40/ph.png" },
      { name: "Poland", code: "PL", currency: "PLN", currencySymbol: "zł", language: "Polish", flagUrl: "https://flagcdn.com/w40/pl.png" },
      { name: "Portugal", code: "PT", currency: "EUR", currencySymbol: "€", language: "Portuguese", flagUrl: "https://flagcdn.com/w40/pt.png" },
      { name: "Qatar", code: "QA", currency: "QAR", currencySymbol: "ر.ق", language: "Arabic", flagUrl: "https://flagcdn.com/w40/qa.png" },
      { name: "Romania", code: "RO", currency: "RON", currencySymbol: "lei", language: "Romanian", flagUrl: "https://flagcdn.com/w40/ro.png" },
      { name: "Russia", code: "RU", currency: "RUB", currencySymbol: "₽", language: "Russian", flagUrl: "https://flagcdn.com/w40/ru.png" },
      { name: "Saudi Arabia", code: "SA", currency: "SAR", currencySymbol: "ر.س", language: "Arabic", flagUrl: "https://flagcdn.com/w40/sa.png" },
      { name: "Singapore", code: "SG", currency: "SGD", currencySymbol: "$", language: "English", flagUrl: "https://flagcdn.com/w40/sg.png" },
      { name: "Slovakia", code: "SK", currency: "EUR", currencySymbol: "€", language: "Slovak", flagUrl: "https://flagcdn.com/w40/sk.png" },
      { name: "Slovenia", code: "SI", currency: "EUR", currencySymbol: "€", language: "Slovenian", flagUrl: "https://flagcdn.com/w40/si.png" },
      { name: "South Africa", code: "ZA", currency: "ZAR", currencySymbol: "R", language: "English", flagUrl: "https://flagcdn.com/w40/za.png" },
      { name: "Spain", code: "ES", currency: "EUR", currencySymbol: "€", language: "Spanish", flagUrl: "https://flagcdn.com/w40/es.png" },
      { name: "Sri Lanka", code: "LK", currency: "LKR", currencySymbol: "Rs", language: "Sinhala", flagUrl: "https://flagcdn.com/w40/lk.png" },
      { name: "Sweden", code: "SE", currency: "SEK", currencySymbol: "kr", language: "Swedish", flagUrl: "https://flagcdn.com/w40/se.png" },
      { name: "Switzerland", code: "CH", currency: "CHF", currencySymbol: "Fr", language: "German", flagUrl: "https://flagcdn.com/w40/ch.png" },
      { name: "Taiwan", code: "TW", currency: "TWD", currencySymbol: "$", language: "Chinese", flagUrl: "https://flagcdn.com/w40/tw.png" },
      { name: "Thailand", code: "TH", currency: "THB", currencySymbol: "฿", language: "Thai", flagUrl: "https://flagcdn.com/w40/th.png" },
      { name: "Turkey", code: "TR", currency: "TRY", currencySymbol: "₺", language: "Turkish", flagUrl: "https://flagcdn.com/w40/tr.png" },
      { name: "Ukraine", code: "UA", currency: "UAH", currencySymbol: "₴", language: "Ukrainian", flagUrl: "https://flagcdn.com/w40/ua.png" },
      { name: "United Arab Emirates", code: "AE", currency: "AED", currencySymbol: "د.إ", language: "Arabic", flagUrl: "https://flagcdn.com/w40/ae.png" },
      { name: "United Kingdom", code: "GB", currency: "GBP", currencySymbol: "£", language: "English", flagUrl: "https://flagcdn.com/w40/gb.png" },
      { name: "United States", code: "US", currency: "USD", currencySymbol: "$", language: "English", flagUrl: "https://flagcdn.com/w40/us.png" },
      { name: "Uruguay", code: "UY", currency: "UYU", currencySymbol: "$", language: "Spanish", flagUrl: "https://flagcdn.com/w40/uy.png" },
      { name: "Venezuela", code: "VE", currency: "VES", currencySymbol: "Bs", language: "Spanish", flagUrl: "https://flagcdn.com/w40/ve.png" },
      { name: "Vietnam", code: "VN", currency: "VND", currencySymbol: "₫", language: "Vietnamese", flagUrl: "https://flagcdn.com/w40/vn.png" },
      { name: "Zimbabwe", code: "ZW", currency: "ZWL", currencySymbol: "$", language: "English", flagUrl: "https://flagcdn.com/w40/zw.png" }
    ];

    countriesToSeed.forEach(country => {
      this.createCountry(country);
    });

    // Seed destinations for Japan (countryId: 1)
    const destinationsToSeed: InsertDestination[] = [
      {
        countryId: 1,
        name: "Shibuya Crossing",
        description: "World's busiest pedestrian crossing",
        category: "Landmark",
        rating: 4.8,
        imageUrl: "https://images.unsplash.com/photo-1545558014-8692077e9b5c?w=400&h=250&fit=crop",
        estimatedDuration: "1 hour",
        cost: "Free"
      },
      {
        countryId: 1,
        name: "Senso-ji Temple",
        description: "Tokyo's oldest Buddhist temple",
        category: "Cultural",
        rating: 4.9,
        imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=250&fit=crop",
        estimatedDuration: "2 hours",
        cost: "Free"
      },
      {
        countryId: 1,
        name: "Tokyo Skytree",
        description: "Tallest structure in Japan",
        category: "Observation",
        rating: 4.7,
        imageUrl: "https://images.unsplash.com/photo-1526481280693-3bfa7568e0f3?w=400&h=250&fit=crop",
        estimatedDuration: "2 hours",
        cost: "¥2,100"
      },
      {
        countryId: 1,
        name: "Tsukiji Outer Market",
        description: "Fresh seafood and street food",
        category: "Food Market",
        rating: 4.6,
        imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=400&h=250&fit=crop",
        estimatedDuration: "1.5 hours",
        cost: "¥3,000"
      }
    ];

    destinationsToSeed.forEach(destination => {
      this.createDestination(destination);
    });

    // Seed restaurants for Japan (countryId: 1)
    const restaurantsToSeed: InsertRestaurant[] = [
      {
        countryId: 1,
        name: "Sukiyabashi Jiro",
        description: "World-renowned sushi master",
        cuisine: "sushi",
        rating: 4.9,
        reviewCount: 1200,
        priceLevel: "$$$$$",
        estimatedTime: "45 min",
        location: "Ginza",
        imageUrl: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=400&h=250&fit=crop"
      },
      {
        countryId: 1,
        name: "Ichiran Ramen",
        description: "Famous tonkotsu ramen chain",
        cuisine: "ramen",
        rating: 4.5,
        reviewCount: 3800,
        priceLevel: "$$",
        estimatedTime: "15 min",
        location: "Shibuya",
        imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=250&fit=crop"
      },
      {
        countryId: 1,
        name: "Daikokuya Tempura",
        description: "Traditional tempura since 1887",
        cuisine: "tempura",
        rating: 4.7,
        reviewCount: 892,
        priceLevel: "$$$",
        estimatedTime: "30 min",
        location: "Asakusa",
        imageUrl: "https://images.unsplash.com/photo-1580822184713-fc5400e7fe10?w=400&h=250&fit=crop"
      },
      {
        countryId: 1,
        name: "Kozasa",
        description: "Hidden gem for fresh sashimi",
        cuisine: "sushi",
        rating: 4.8,
        reviewCount: 456,
        priceLevel: "$$$$",
        estimatedTime: "25 min",
        location: "Tsukiji",
        imageUrl: "https://images.unsplash.com/photo-1547036967-23d11aacaee0?w=400&h=250&fit=crop"
      },
      {
        countryId: 1,
        name: "Menya Saimi",
        description: "Award-winning miso ramen",
        cuisine: "ramen",
        rating: 4.6,
        reviewCount: 2100,
        priceLevel: "$$",
        estimatedTime: "20 min",
        location: "Shinjuku",
        imageUrl: "https://images.unsplash.com/photo-1617093727343-374698b1b08d?w=400&h=250&fit=crop"
      },
      {
        countryId: 1,
        name: "Kyubei",
        description: "Historic sushi restaurant",
        cuisine: "sushi",
        rating: 4.7,
        reviewCount: 987,
        priceLevel: "$$$$",
        estimatedTime: "40 min",
        location: "Ginza",
        imageUrl: "https://images.unsplash.com/photo-1553621042-f6e147245754?w=400&h=250&fit=crop"
      }
    ];

    restaurantsToSeed.forEach(restaurant => {
      this.createRestaurant(restaurant);
    });

    // Seed comprehensive currency rates
    const currencyRatesToSeed: InsertCurrencyRate[] = [
      // USD base rates
      { baseCurrency: "USD", targetCurrency: "AFN", rate: 68.45 },
      { baseCurrency: "USD", targetCurrency: "ALL", rate: 92.15 },
      { baseCurrency: "USD", targetCurrency: "DZD", rate: 134.52 },
      { baseCurrency: "USD", targetCurrency: "ARS", rate: 350.20 },
      { baseCurrency: "USD", targetCurrency: "AMD", rate: 387.90 },
      { baseCurrency: "USD", targetCurrency: "AUD", rate: 1.53 },
      { baseCurrency: "USD", targetCurrency: "EUR", rate: 0.92 },
      { baseCurrency: "USD", targetCurrency: "AZN", rate: 1.70 },
      { baseCurrency: "USD", targetCurrency: "BHD", rate: 0.38 },
      { baseCurrency: "USD", targetCurrency: "BDT", rate: 110.25 },
      { baseCurrency: "USD", targetCurrency: "BRL", rate: 5.12 },
      { baseCurrency: "USD", targetCurrency: "BGN", rate: 1.80 },
      { baseCurrency: "USD", targetCurrency: "KHR", rate: 4095.50 },
      { baseCurrency: "USD", targetCurrency: "CAD", rate: 1.37 },
      { baseCurrency: "USD", targetCurrency: "CLP", rate: 890.75 },
      { baseCurrency: "USD", targetCurrency: "CNY", rate: 7.28 },
      { baseCurrency: "USD", targetCurrency: "COP", rate: 4180.30 },
      { baseCurrency: "USD", targetCurrency: "CZK", rate: 22.85 },
      { baseCurrency: "USD", targetCurrency: "DKK", rate: 6.87 },
      { baseCurrency: "USD", targetCurrency: "EGP", rate: 31.05 },
      { baseCurrency: "USD", targetCurrency: "GEL", rate: 2.69 },
      { baseCurrency: "USD", targetCurrency: "GHS", rate: 12.85 },
      { baseCurrency: "USD", targetCurrency: "HUF", rate: 358.90 },
      { baseCurrency: "USD", targetCurrency: "ISK", rate: 137.45 },
      { baseCurrency: "USD", targetCurrency: "INR", rate: 83.25 },
      { baseCurrency: "USD", targetCurrency: "IDR", rate: 15685.50 },
      { baseCurrency: "USD", targetCurrency: "IRR", rate: 42150.00 },
      { baseCurrency: "USD", targetCurrency: "IQD", rate: 1310.50 },
      { baseCurrency: "USD", targetCurrency: "ILS", rate: 3.68 },
      { baseCurrency: "USD", targetCurrency: "JPY", rate: 149.50 },
      { baseCurrency: "USD", targetCurrency: "JOD", rate: 0.71 },
      { baseCurrency: "USD", targetCurrency: "KZT", rate: 448.75 },
      { baseCurrency: "USD", targetCurrency: "KES", rate: 129.80 },
      { baseCurrency: "USD", targetCurrency: "KRW", rate: 1315.25 },
      { baseCurrency: "USD", targetCurrency: "KWD", rate: 0.31 },
      { baseCurrency: "USD", targetCurrency: "LBP", rate: 15075.00 },
      { baseCurrency: "USD", targetCurrency: "MYR", rate: 4.48 },
      { baseCurrency: "USD", targetCurrency: "MXN", rate: 17.25 },
      { baseCurrency: "USD", targetCurrency: "MAD", rate: 9.95 },
      { baseCurrency: "USD", targetCurrency: "NZD", rate: 1.64 },
      { baseCurrency: "USD", targetCurrency: "NGN", rate: 1285.50 },
      { baseCurrency: "USD", targetCurrency: "NOK", rate: 10.85 },
      { baseCurrency: "USD", targetCurrency: "OMR", rate: 0.38 },
      { baseCurrency: "USD", targetCurrency: "PKR", rate: 278.45 },
      { baseCurrency: "USD", targetCurrency: "PEN", rate: 3.78 },
      { baseCurrency: "USD", targetCurrency: "PHP", rate: 55.85 },
      { baseCurrency: "USD", targetCurrency: "PLN", rate: 4.15 },
      { baseCurrency: "USD", targetCurrency: "QAR", rate: 3.64 },
      { baseCurrency: "USD", targetCurrency: "RON", rate: 4.58 },
      { baseCurrency: "USD", targetCurrency: "RUB", rate: 95.75 },
      { baseCurrency: "USD", targetCurrency: "SAR", rate: 3.75 },
      { baseCurrency: "USD", targetCurrency: "SGD", rate: 1.35 },
      { baseCurrency: "USD", targetCurrency: "ZAR", rate: 18.45 },
      { baseCurrency: "USD", targetCurrency: "LKR", rate: 298.50 },
      { baseCurrency: "USD", targetCurrency: "SEK", rate: 10.75 },
      { baseCurrency: "USD", targetCurrency: "CHF", rate: 0.89 },
      { baseCurrency: "USD", targetCurrency: "TWD", rate: 31.85 },
      { baseCurrency: "USD", targetCurrency: "THB", rate: 35.25 },
      { baseCurrency: "USD", targetCurrency: "TRY", rate: 32.45 },
      { baseCurrency: "USD", targetCurrency: "UAH", rate: 37.25 },
      { baseCurrency: "USD", targetCurrency: "AED", rate: 3.67 },
      { baseCurrency: "USD", targetCurrency: "GBP", rate: 0.79 },
      { baseCurrency: "USD", targetCurrency: "UYU", rate: 39.85 },
      { baseCurrency: "USD", targetCurrency: "VES", rate: 36.25 },
      { baseCurrency: "USD", targetCurrency: "VND", rate: 24350.00 },
      { baseCurrency: "USD", targetCurrency: "ZWL", rate: 6425.50 },
      
      // EUR base rates
      { baseCurrency: "EUR", targetCurrency: "USD", rate: 1.09 },
      { baseCurrency: "EUR", targetCurrency: "JPY", rate: 162.85 },
      { baseCurrency: "EUR", targetCurrency: "GBP", rate: 0.86 },
      { baseCurrency: "EUR", targetCurrency: "CNY", rate: 7.94 },
      { baseCurrency: "EUR", targetCurrency: "CAD", rate: 1.49 },
      
      // GBP base rates
      { baseCurrency: "GBP", targetCurrency: "USD", rate: 1.27 },
      { baseCurrency: "GBP", targetCurrency: "EUR", rate: 1.16 },
      { baseCurrency: "GBP", targetCurrency: "JPY", rate: 189.87 },
      
      // Other major pairs
      { baseCurrency: "JPY", targetCurrency: "USD", rate: 0.0067 },
      { baseCurrency: "CNY", targetCurrency: "USD", rate: 0.137 },
      { baseCurrency: "CAD", targetCurrency: "USD", rate: 0.73 },
      { baseCurrency: "AUD", targetCurrency: "USD", rate: 0.65 }
    ];

    currencyRatesToSeed.forEach(rate => {
      this.createOrUpdateCurrencyRate(rate);
    });
  }

  // Countries
  async getAllCountries(): Promise<Country[]> {
    return Array.from(this.countries.values());
  }

  async getCountryById(id: number): Promise<Country | undefined> {
    return this.countries.get(id);
  }

  async getCountryByCode(code: string): Promise<Country | undefined> {
    return Array.from(this.countries.values()).find(c => c.code === code);
  }

  async createCountry(insertCountry: InsertCountry): Promise<Country> {
    const id = this.currentCountryId++;
    const country: Country = { ...insertCountry, id };
    this.countries.set(id, country);
    return country;
  }

  // Destinations
  async getDestinationsByCountry(countryId: number): Promise<Destination[]> {
    return Array.from(this.destinations.values()).filter(d => d.countryId === countryId);
  }

  async getDestinationById(id: number): Promise<Destination | undefined> {
    return this.destinations.get(id);
  }

  async createDestination(insertDestination: InsertDestination): Promise<Destination> {
    const id = this.currentDestinationId++;
    const destination: Destination = { ...insertDestination, id };
    this.destinations.set(id, destination);
    return destination;
  }

  // Restaurants
  async getRestaurantsByCountry(countryId: number): Promise<Restaurant[]> {
    return Array.from(this.restaurants.values()).filter(r => r.countryId === countryId);
  }

  async getRestaurantsByCuisine(countryId: number, cuisine: string): Promise<Restaurant[]> {
    return Array.from(this.restaurants.values()).filter(r => 
      r.countryId === countryId && r.cuisine === cuisine
    );
  }

  async getRestaurantById(id: number): Promise<Restaurant | undefined> {
    return this.restaurants.get(id);
  }

  async createRestaurant(insertRestaurant: InsertRestaurant): Promise<Restaurant> {
    const id = this.currentRestaurantId++;
    const restaurant: Restaurant = { ...insertRestaurant, id };
    this.restaurants.set(id, restaurant);
    return restaurant;
  }

  // User Preferences
  async getUserPreferences(userId: string): Promise<UserPreferences | undefined> {
    return this.userPreferences.get(userId);
  }

  async createOrUpdateUserPreferences(insertPreferences: InsertUserPreferences): Promise<UserPreferences> {
    const existing = this.userPreferences.get(insertPreferences.userId);
    if (existing) {
      const updated: UserPreferences = { 
        ...existing, 
        ...insertPreferences,
        id: existing.id,
        createdAt: existing.createdAt
      };
      this.userPreferences.set(insertPreferences.userId, updated);
      return updated;
    } else {
      const id = this.currentUserPreferencesId++;
      const preferences: UserPreferences = { 
        ...insertPreferences, 
        id,
        createdAt: new Date()
      };
      this.userPreferences.set(insertPreferences.userId, preferences);
      return preferences;
    }
  }

  // Itineraries
  async getItinerariesByUser(userId: string): Promise<Itinerary[]> {
    return Array.from(this.itineraries.values()).filter(i => i.userId === userId);
  }

  async getItineraryById(id: number): Promise<Itinerary | undefined> {
    return this.itineraries.get(id);
  }

  async createItinerary(insertItinerary: InsertItinerary): Promise<Itinerary> {
    const id = this.currentItineraryId++;
    const itinerary: Itinerary = { 
      ...insertItinerary, 
      id,
      createdAt: new Date()
    };
    this.itineraries.set(id, itinerary);
    return itinerary;
  }

  async updateItinerary(id: number, updateData: Partial<InsertItinerary>): Promise<Itinerary | undefined> {
    const existing = this.itineraries.get(id);
    if (!existing) return undefined;
    
    const updated: Itinerary = { ...existing, ...updateData };
    this.itineraries.set(id, updated);
    return updated;
  }

  // Currency Rates
  async getCurrencyRate(baseCurrency: string, targetCurrency: string): Promise<CurrencyRate | undefined> {
    const key = `${baseCurrency}-${targetCurrency}`;
    return this.currencyRates.get(key);
  }

  async createOrUpdateCurrencyRate(insertRate: InsertCurrencyRate): Promise<CurrencyRate> {
    const key = `${insertRate.baseCurrency}-${insertRate.targetCurrency}`;
    const existing = this.currencyRates.get(key);
    
    if (existing) {
      const updated: CurrencyRate = { 
        ...existing, 
        rate: insertRate.rate,
        updatedAt: new Date()
      };
      this.currencyRates.set(key, updated);
      return updated;
    } else {
      const id = this.currentCurrencyRateId++;
      const rate: CurrencyRate = { 
        ...insertRate, 
        id,
        updatedAt: new Date()
      };
      this.currencyRates.set(key, rate);
      return rate;
    }
  }

  // Translations
  async getTranslation(sourceText: string, sourceLang: string, targetLang: string): Promise<Translation | undefined> {
    const key = `${sourceText}-${sourceLang}-${targetLang}`;
    return this.translations.get(key);
  }

  async createTranslation(insertTranslation: InsertTranslation): Promise<Translation> {
    const key = `${insertTranslation.sourceText}-${insertTranslation.sourceLang}-${insertTranslation.targetLang}`;
    const id = this.currentTranslationId++;
    const translation: Translation = { 
      ...insertTranslation, 
      id,
      createdAt: new Date()
    };
    this.translations.set(key, translation);
    return translation;
  }
}

export const storage = new MemStorage();
