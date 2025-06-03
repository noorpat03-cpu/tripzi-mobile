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
    // Seed countries
    const countriesToSeed: InsertCountry[] = [
      {
        name: "Japan",
        code: "JP",
        currency: "JPY",
        currencySymbol: "¥",
        language: "Japanese",
        flagUrl: "https://images.unsplash.com/photo-1528164344705-47542687000d?w=32&h=24&fit=crop"
      },
      {
        name: "United States",
        code: "US",
        currency: "USD",
        currencySymbol: "$",
        language: "English",
        flagUrl: "https://images.unsplash.com/photo-1562808179-7b65c4b3f4bf?w=32&h=24&fit=crop"
      },
      {
        name: "France",
        code: "FR",
        currency: "EUR",
        currencySymbol: "€",
        language: "French",
        flagUrl: "https://images.unsplash.com/photo-1551632436-cbf8dd35adfa?w=32&h=24&fit=crop"
      },
      {
        name: "United Kingdom",
        code: "GB",
        currency: "GBP",
        currencySymbol: "£",
        language: "English",
        flagUrl: "https://images.unsplash.com/photo-1486664397118-6ad4dc51f3b8?w=32&h=24&fit=crop"
      }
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

    // Seed currency rates
    const currencyRatesToSeed: InsertCurrencyRate[] = [
      { baseCurrency: "USD", targetCurrency: "JPY", rate: 149.50 },
      { baseCurrency: "USD", targetCurrency: "EUR", rate: 0.92 },
      { baseCurrency: "USD", targetCurrency: "GBP", rate: 0.79 },
      { baseCurrency: "EUR", targetCurrency: "USD", rate: 1.09 },
      { baseCurrency: "EUR", targetCurrency: "JPY", rate: 162.85 },
      { baseCurrency: "GBP", targetCurrency: "USD", rate: 1.27 },
      { baseCurrency: "GBP", targetCurrency: "JPY", rate: 189.87 }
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
