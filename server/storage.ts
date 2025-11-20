import {
  cities,
  destinations,
  restaurants,
  userPreferences,
  itineraries,
  tripJourneys,
  trips,
  tripGuests,
  tripDocuments,
  journeyGuests,
  currencyRates,
  translations,
  travelMemories,
  memoryComments,
  memoryLikes,
  travelBookings,
  users,
  locationSessions,
  locationSessionMembers,
  locationFixes,
  locationStalenessNotifications,
  trustedContacts,
  expenseCategories,
  expenses,
  type City,
  type Destination,
  type Restaurant,
  type UserPreferences,
  type Itinerary,
  type CurrencyRate,
  type Translation,
  type TravelMemory,
  type MemoryComment,
  type MemoryLike,
  type User,
  type InsertCity,
  type InsertDestination,
  type InsertRestaurant,
  type InsertUserPreferences,
  type InsertItinerary,
  type InsertCurrencyRate,
  type InsertTranslation,
  type InsertTravelMemory,
  type InsertMemoryComment,
  type InsertMemoryLike,
  type InsertTravelBooking,
  type TravelBooking,
  type InsertTripJourney,
  type TripJourney,
  type InsertTrip,
  type Trip,
  type TripGuest,
  type InsertTripGuest,
  type TripDocument,
  type InsertTripDocument,
  type JourneyGuest,
  type InsertJourneyGuest,
  type UpsertUser,
  type LocationSession,
  type InsertLocationSession,
  type LocationSessionMember,
  type InsertLocationSessionMember,
  type LocationFix,
  type InsertLocationFix,
  type LocationStalenessNotification,
  type InsertLocationStalenessNotification,
  type TrustedContact,
  type InsertTrustedContact,
  googlePlacesCache,
  cityIngestionStatus,
  restaurantSnapshots,
  restaurantCurations,
  type GooglePlacesCache,
  type CityIngestionStatus,
  type RestaurantSnapshot,
  type RestaurantCuration,
  type InsertGooglePlacesCache,
  type InsertCityIngestionStatus,
  type InsertRestaurantSnapshot,
  type InsertRestaurantCuration,
  type ExpenseCategory,
  type Expense,
  type InsertExpenseCategory,
  type InsertExpense,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, inArray, or, sql, desc } from "drizzle-orm";
import { parseCostString } from "./utils/cost-parser";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  
  // Subscription management
  updateUserSubscription(userId: string, updates: {
    subscriptionPlan?: string;
    subscriptionStatus?: string;
    subscriptionStartDate?: Date;
    subscriptionEndDate?: Date;
  }): Promise<User | undefined>;
  resetDailyAIMessages(userId: string): Promise<void>;
  incrementAIMessages(userId: string): Promise<void>;

  // Cities
  getAllCities(): Promise<City[]>;
  getCityById(id: number): Promise<City | undefined>;
  getCityByName(name: string): Promise<City | undefined>;
  findCityByNameAndCountry(name: string, country: string): Promise<City | undefined>;
  createCity(city: InsertCity): Promise<City>;
  updateCityVisibility(id: number, isHidden: boolean): Promise<City | undefined>;
  
  // User default city
  updateUserDefaultCity(userId: string, cityId: number): Promise<User | undefined>;

  // Destinations
  getDestinationsByCity(cityId: number): Promise<Destination[]>;
  getDestinationById(id: number): Promise<Destination | undefined>;
  createDestination(destination: InsertDestination): Promise<Destination>;

  // Restaurants
  getRestaurantsByCity(cityId: number): Promise<Restaurant[]>;
  getRestaurantsByCuisine(cityId: number, cuisine: string): Promise<Restaurant[]>;
  getRestaurantById(id: number): Promise<Restaurant | undefined>;
  createRestaurant(restaurant: InsertRestaurant): Promise<Restaurant>;

  // Restaurant Snapshots - denormalized display-ready data
  getRestaurantSnapshotsByCuisine(cityId: number, cuisine: string): Promise<RestaurantSnapshot[]>;
  getRestaurantSnapshotsByCity(cityId: number): Promise<RestaurantSnapshot[]>;
  createRestaurantSnapshot(snapshot: InsertRestaurantSnapshot): Promise<RestaurantSnapshot>;
  updateRestaurantSnapshot(id: number, updates: Partial<InsertRestaurantSnapshot>): Promise<RestaurantSnapshot | undefined>;
  deleteRestaurantSnapshotsByCityAndCuisine(cityId: number, cuisine: string): Promise<void>;
  markRestaurantSnapshotsStale(cityId: number, cuisine?: string): Promise<void>;

  // Restaurant Curations - editorial overrides for real establishments
  getRestaurantCurationsByCuisine(cityId: number, cuisine: string): Promise<RestaurantCuration[]>;
  getRestaurantCurationsByCity(cityId: number): Promise<RestaurantCuration[]>;
  createRestaurantCuration(curation: InsertRestaurantCuration): Promise<RestaurantCuration>;
  updateRestaurantCuration(id: number, updates: Partial<InsertRestaurantCuration>): Promise<RestaurantCuration | undefined>;
  deleteRestaurantCuration(id: number): Promise<void>;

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

  // Travel Memories
  getTravelMemoriesByUser(userId: string): Promise<TravelMemory[]>;
  getTravelMemoryById(id: number): Promise<TravelMemory | undefined>;
  getPublicTravelMemories(): Promise<TravelMemory[]>;
  getTravelMemoriesByCity(cityId: number): Promise<TravelMemory[]>;
  createTravelMemory(memory: InsertTravelMemory): Promise<TravelMemory>;
  updateTravelMemory(id: number, memory: Partial<InsertTravelMemory>): Promise<TravelMemory | undefined>;
  deleteTravelMemory(id: number): Promise<boolean>;

  // Memory Comments
  getMemoryComments(memoryId: number): Promise<MemoryComment[]>;
  createMemoryComment(comment: InsertMemoryComment): Promise<MemoryComment>;
  deleteMemoryComment(id: number): Promise<boolean>;

  // Memory Likes
  getMemoryLikes(memoryId: number): Promise<MemoryLike[]>;
  toggleMemoryLike(memoryId: number, userId: string): Promise<boolean>;

  // Trip Journeys (Parent trips with nested city segments)
  getJourneysByUser(userId: string): Promise<TripJourney[]>;
  getJourneyById(id: number): Promise<TripJourney | undefined>;
  getJourneyWithSegments(id: number): Promise<{ journey: TripJourney, segments: (Trip & { bookings: TravelBooking[] })[] } | undefined>;
  getJourneysByUserWithSegments(userId: string): Promise<{ journey: TripJourney, segments: (Trip & { bookings: TravelBooking[] })[] }[]>;
  createJourney(journey: InsertTripJourney): Promise<TripJourney>;
  updateJourney(id: number, journey: Partial<InsertTripJourney>): Promise<TripJourney | undefined>;
  deleteJourney(id: number): Promise<boolean>;
  assignTripToJourney(tripId: number, journeyId: number): Promise<Trip | undefined>;
  removeTripFromJourney(tripId: number): Promise<Trip | undefined>;

  // Trips (now represents city segments within a journey)
  getTripsByUser(userId: string): Promise<Trip[]>;
  getTripById(id: number): Promise<Trip | undefined>;
  getTripsByJourney(journeyId: number): Promise<Trip[]>;
  createTrip(trip: InsertTrip): Promise<Trip>;
  updateTrip(id: number, trip: Partial<InsertTrip>): Promise<Trip | undefined>;
  deleteTrip(id: number): Promise<boolean>;
  mergeTrips(targetTripId: number, sourceTripIds: number[], userId: string): Promise<Trip | undefined>;

  // Trip Guests
  getTripGuests(tripId: number): Promise<TripGuest[]>;
  addTripGuest(guest: InsertTripGuest): Promise<TripGuest>;
  updateTripGuestPermission(guestId: number, permission: 'view_only' | 'can_edit' | 'admin'): Promise<TripGuest | undefined>;
  removeTripGuest(guestId: number): Promise<boolean>;

  // Journey Guests
  getJourneyGuests(journeyId: number): Promise<JourneyGuest[]>;
  addJourneyGuest(guest: InsertJourneyGuest): Promise<JourneyGuest>;
  updateJourneyGuestPermission(guestId: number, permission: 'view_only' | 'can_edit' | 'admin'): Promise<JourneyGuest | undefined>;
  removeJourneyGuest(guestId: number): Promise<boolean>;

  // Travel Bookings
  getTravelBookingsByUser(userId: string): Promise<TravelBooking[]>;
  getTravelBookingsByTrip(tripId: number): Promise<TravelBooking[]>;
  getTravelBookingById(id: number): Promise<TravelBooking | undefined>;
  createTravelBooking(booking: InsertTravelBooking): Promise<TravelBooking>;
  updateTravelBooking(id: number, booking: Partial<InsertTravelBooking>): Promise<TravelBooking | undefined>;
  deleteTravelBooking(id: number): Promise<boolean>;
  createBookingsWithTrip(tripName: string, bookings: InsertTravelBooking[], userId: string): Promise<{ trip: Trip, bookings: TravelBooking[] }>;

  // Google Places Cache
  getGooglePlacesByCity(cityId: number, entityType?: string): Promise<GooglePlacesCache[]>;
  getGooglePlacesByCuisine(cityId: number, cuisine: string): Promise<GooglePlacesCache[]>;
  getGooglePlaceById(placeId: string): Promise<GooglePlacesCache | undefined>;
  upsertGooglePlacesCache(place: InsertGooglePlacesCache): Promise<GooglePlacesCache>;
  clearGooglePlacesCache(cityId: number, entityType?: string): Promise<void>;

  // City Ingestion Status
  getCityIngestionStatus(cityId: number): Promise<CityIngestionStatus | undefined>;
  upsertCityIngestionStatus(status: InsertCityIngestionStatus): Promise<CityIngestionStatus>;

  // Location Sessions
  createLocationSession(session: InsertLocationSession): Promise<LocationSession>;
  getLocationSession(id: number): Promise<LocationSession | undefined>;
  getLocationSessionsByUser(userId: string): Promise<LocationSession[]>;
  updateLocationSession(id: number, data: Partial<InsertLocationSession>): Promise<LocationSession | undefined>;
  deleteLocationSession(id: number): Promise<boolean>;

  // Location Session Members
  addLocationSessionMember(member: InsertLocationSessionMember): Promise<LocationSessionMember>;
  getLocationSessionMembers(sessionId: number): Promise<LocationSessionMember[]>;
  getLocationSessionMemberByEmail(sessionId: number, email: string): Promise<LocationSessionMember | undefined>;
  updateMemberInviteStatus(id: number, status: 'accepted' | 'declined'): Promise<LocationSessionMember | undefined>;
  updateLocationSessionMember(memberId: number, updates: Partial<InsertLocationSessionMember>): Promise<LocationSessionMember | undefined>;
  getInviteByToken(token: string): Promise<LocationSessionMember | undefined>;

  // Location Fixes
  createLocationFix(fix: InsertLocationFix): Promise<LocationFix>;
  getLocationFixes(sessionId: number, since?: Date): Promise<LocationFix[]>;
  getLatestLocationForUser(userId: string): Promise<LocationFix | null>;

  // Location Staleness Notifications
  addStalenessNotification(notification: InsertLocationStalenessNotification): Promise<LocationStalenessNotification>;
  getLastStalenessNotification(userId: string, sessionId: number, urgencyLevel: 'normal' | 'urgent'): Promise<LocationStalenessNotification | undefined>;

  // Trusted Contacts
  getTrustedContacts(ownerId: string): Promise<TrustedContact[]>;
  getTrustedContactById(id: number): Promise<TrustedContact | undefined>;
  createTrustedContact(contact: InsertTrustedContact): Promise<TrustedContact>;
  updateTrustedContact(id: number, data: Partial<InsertTrustedContact>): Promise<TrustedContact | undefined>;
  deleteTrustedContact(id: number): Promise<boolean>;

  // Expense Categories
  getAllExpenseCategories(): Promise<ExpenseCategory[]>;
  getActiveExpenseCategories(): Promise<ExpenseCategory[]>;
  getExpenseCategoryById(id: number): Promise<ExpenseCategory | undefined>;
  getExpenseCategoryByCode(code: string): Promise<ExpenseCategory | undefined>;
  createExpenseCategory(category: InsertExpenseCategory): Promise<ExpenseCategory>;
  updateExpenseCategory(id: number, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined>;
  deleteExpenseCategory(id: number): Promise<boolean>;

  // Expenses
  getExpensesByUser(userId: string): Promise<Expense[]>;
  getExpenseById(id: number): Promise<Expense | undefined>;
  getExpensesByTrip(tripId: number, userId: string): Promise<Expense[]>;
  getExpensesByJourney(journeyId: number, userId: string): Promise<Expense[]>;
  getExpensesByBooking(bookingId: number, userId: string): Promise<Expense[]>;
  getExpenseByBooking(bookingId: number, userId: string): Promise<Expense | undefined>;
  createExpense(expense: InsertExpense): Promise<Expense>;
  updateExpense(id: number, expense: Partial<InsertExpense>): Promise<Expense | undefined>;
  updateExpenseReceipt(id: number, receiptUrl: string, receiptFilename: string): Promise<Expense | undefined>;
  deleteExpense(id: number): Promise<boolean>;
  importExpensesFromBookings(userId: string): Promise<number>;

  // Expense Reporting & Aggregations
  getExpenseReport(filters: {
    userId: string;
    tripId?: number;
    journeyId?: number;
    categoryId?: number;
    startDate?: string;
    endDate?: string;
    year?: number;
  }): Promise<{
    expenses: Expense[];
    totalAmount: number;
    currency: string;
    currencySummary: { currency: string; total: number }[];
    categoryBreakdown: { categoryId: number; categoryLabel: string; total: number; count: number; color: string }[];
    timeBreakdown: { period: string; total: number; count: number }[];
    timeSeriesData: { date: string; amount: number }[];
    topExpenses: { title: string; amount: number; date: string }[];
  }>;
}

export class DatabaseStorage implements IStorage {
  constructor() {
    this.seedInitialData().catch(console.error);
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  // Subscription management
  async updateUserSubscription(userId: string, updates: {
    subscriptionPlan?: string;
    subscriptionStatus?: string;
    subscriptionStartDate?: Date;
    subscriptionEndDate?: Date;
  }): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async resetDailyAIMessages(userId: string): Promise<void> {
    await db
      .update(users)
      .set({
        aiMessagesUsedToday: 0,
        lastMessageResetDate: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async incrementAIMessages(userId: string): Promise<void> {
    const user = await this.getUser(userId);
    if (user) {
      await db
        .update(users)
        .set({
          aiMessagesUsedToday: (user.aiMessagesUsedToday || 0) + 1,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));
    }
  }

  private async seedInitialData() {
    try {
      // Check if cities already exist
      const existingCities = await db.select().from(cities).limit(1);
      if (existingCities.length > 0) {
        return; // Data already seeded
      }

      // Seed comprehensive top cities list
      const citiesToSeed: InsertCity[] = [
        {
          name: "Tokyo",
          country: "Japan",
          countryCode: "JP",
          currency: "JPY",
          currencySymbol: "¥",
          language: "Japanese",
          timezone: "Asia/Tokyo",
          imageUrl: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=600&fit=crop",
          description: "A vibrant metropolis blending tradition and innovation, famous for its technology, cuisine, and culture."
        },
        {
          name: "New York",
          country: "United States",
          countryCode: "US",
          currency: "USD",
          currencySymbol: "$",
          language: "English",
          timezone: "America/New_York",
          imageUrl: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=800&h=600&fit=crop",
          description: "The city that never sleeps, offering world-class entertainment, dining, and iconic landmarks."
        },
        {
          name: "Paris",
          country: "France",
          countryCode: "FR",
          currency: "EUR",
          currencySymbol: "€",
          language: "French",
          timezone: "Europe/Paris",
          imageUrl: "https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=800&h=600&fit=crop",
          description: "The City of Light, renowned for its art, fashion, gastronomy, and romantic atmosphere."
        },
        {
          name: "London",
          country: "United Kingdom",
          countryCode: "GB",
          currency: "GBP",
          currencySymbol: "£",
          language: "English",
          timezone: "Europe/London",
          imageUrl: "https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=800&h=600&fit=crop",
          description: "A historic capital offering royal heritage, world-class museums, and diverse cultural experiences."
        },
        {
          name: "Dubai",
          country: "United Arab Emirates",
          countryCode: "AE",
          currency: "AED",
          currencySymbol: "د.إ",
          language: "Arabic",
          timezone: "Asia/Dubai",
          imageUrl: "https://images.unsplash.com/photo-1578508065815-ee0ea8ba0ef5?w=800&h=600&fit=crop",
          description: "A modern oasis of luxury shopping, ultramodern architecture, and vibrant nightlife."
        },
        {
          name: "Singapore",
          country: "Singapore",
          countryCode: "SG",
          currency: "SGD",
          currencySymbol: "$",
          language: "English",
          timezone: "Asia/Singapore",
          imageUrl: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=600&fit=crop",
          description: "A futuristic city-state known for its cleanliness, efficient systems, and incredible food scene."
        },
        {
          name: "Sydney",
          country: "Australia",
          countryCode: "AU",
          currency: "AUD",
          currencySymbol: "$",
          language: "English",
          timezone: "Australia/Sydney",
          imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop",
          description: "A stunning harbor city with iconic architecture, beautiful beaches, and laid-back lifestyle."
        },
        {
          name: "Barcelona",
          country: "Spain",
          countryCode: "ES",
          currency: "EUR",
          currencySymbol: "€",
          language: "Spanish",
          timezone: "Europe/Madrid",
          imageUrl: "https://images.unsplash.com/photo-1543785734-4b6e564642f8?w=800&h=600&fit=crop",
          description: "A Mediterranean gem famous for Gaudí's architecture, vibrant culture, and stunning coastline."
        },
        {
          name: "Rome",
          country: "Italy",
          countryCode: "IT",
          currency: "EUR",
          currencySymbol: "€",
          language: "Italian",
          timezone: "Europe/Rome",
          imageUrl: "https://images.unsplash.com/photo-1515542622106-78bda8ba0e5b?w=800&h=600&fit=crop",
          description: "The Eternal City, home to ancient history, incredible art, and authentic Italian cuisine."
        },
        {
          name: "Bangkok",
          country: "Thailand",
          countryCode: "TH",
          currency: "THB",
          currencySymbol: "฿",
          language: "Thai",
          timezone: "Asia/Bangkok",
          imageUrl: "https://images.unsplash.com/photo-1518684079-3c830dcef090?w=800&h=600&fit=crop",
          description: "A bustling metropolis known for ornate temples, street food, and vibrant markets."
        },
        {
          name: "Mumbai",
          country: "India",
          countryCode: "IN",
          currency: "INR",
          currencySymbol: "₹",
          language: "Hindi",
          timezone: "Asia/Kolkata",
          imageUrl: "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=800&h=600&fit=crop",
          description: "India's financial capital and Bollywood hub, offering incredible street food and energy."
        },
        {
          name: "Karachi",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=800&h=600&fit=crop",
          description: "Pakistan's largest city and economic hub, famous for its vibrant culture, beaches, and cuisine."
        },
        {
          name: "Lahore",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1586137004046-13fca60b7eb0?w=800&h=600&fit=crop",
          description: "Cultural capital of Pakistan, known for its rich history, Mughal architecture, and delicious food."
        },
        {
          name: "Islamabad",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1578477480637-bf7d77138cf5?w=800&h=600&fit=crop",
          description: "Pakistan's modern capital city, beautifully planned with stunning mountain views and green spaces."
        },
        {
          name: "Gilgit",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop",
          description: "Gateway to the northern mountains, surrounded by peaks over 7,000 meters and offering breathtaking mountain scenery."
        },
        {
          name: "Skardu",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1464822759844-d150baec0494?w=800&h=600&fit=crop",
          description: "Base camp for K2 expeditions, known for dramatic landscapes, pristine lakes, and world-class trekking opportunities."
        },
        {
          name: "Hunza",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1539650116574-75c0c6d73636?w=800&h=600&fit=crop",
          description: "Mountain valley paradise famous for Karimabad, apricot blossoms, and stunning views of Rakaposhi and Hunza Peak."
        },
        {
          name: "Chitral",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=600&fit=crop",
          description: "Remote mountain town known for unique Kalash culture, Hindu Kush peaks, and the annual Shandur Polo Festival."
        },
        {
          name: "Swat",
          country: "Pakistan",
          countryCode: "PK",
          currency: "PKR",
          currencySymbol: "₨",
          language: "Urdu",
          timezone: "Asia/Karachi",
          imageUrl: "https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=800&h=600&fit=crop",
          description: "Switzerland of Pakistan, featuring emerald valleys, crystal-clear rivers, and ancient Buddhist heritage sites."
        },
        {
          name: "Istanbul",
          country: "Turkey",
          countryCode: "TR",
          currency: "TRY",
          currencySymbol: "₺",
          language: "Turkish",
          timezone: "Europe/Istanbul",
          imageUrl: "https://images.unsplash.com/photo-1512753360435-329c4302a44f?w=800&h=600&fit=crop",
          description: "A transcontinental city bridging Europe and Asia, rich in history and culture."
        },
        {
          name: "Berlin",
          country: "Germany",
          countryCode: "DE",
          currency: "EUR",
          currencySymbol: "€",
          language: "German",
          timezone: "Europe/Berlin",
          imageUrl: "https://images.unsplash.com/photo-1467269204594-9661b134dd2b?w=800&h=600&fit=crop",
          description: "A city of history and innovation, known for its art scene, nightlife, and cultural diversity."
        },
        {
          name: "Amsterdam",
          country: "Netherlands",
          countryCode: "NL",
          currency: "EUR",
          currencySymbol: "€",
          language: "Dutch",
          timezone: "Europe/Amsterdam",
          imageUrl: "https://images.unsplash.com/photo-1559113202-c916b8e44373?w=800&h=600&fit=crop",
          description: "A charming city of canals, museums, and liberal culture with world-class art collections."
        },
        {
          name: "Seoul",
          country: "South Korea",
          countryCode: "KR",
          currency: "KRW",
          currencySymbol: "₩",
          language: "Korean",
          timezone: "Asia/Seoul",
          imageUrl: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=600&fit=crop",
          description: "A dynamic city blending cutting-edge technology with traditional Korean culture."
        },
        {
          name: "Rio de Janeiro",
          country: "Brazil",
          countryCode: "BR",
          currency: "BRL",
          currencySymbol: "R$",
          language: "Portuguese",
          timezone: "America/Sao_Paulo",
          imageUrl: "https://images.unsplash.com/photo-1544735716-392fe2489ffa?w=800&h=600&fit=crop",
          description: "A vibrant coastal city famous for its beaches, carnival, and stunning natural beauty."
        },
        {
          name: "Cairo",
          country: "Egypt",
          countryCode: "EG",
          currency: "EGP",
          currencySymbol: "£",
          language: "Arabic",
          timezone: "Africa/Cairo",
          imageUrl: "https://images.unsplash.com/photo-1539650116574-75c0c6d73bdd?w=800&h=600&fit=crop",
          description: "An ancient city home to the pyramids and rich in archaeological treasures."
        },
        {
          name: "Mexico City",
          country: "Mexico",
          countryCode: "MX",
          currency: "MXN",
          currencySymbol: "$",
          language: "Spanish",
          timezone: "America/Mexico_City",
          imageUrl: "https://images.unsplash.com/photo-1518105779142-d975f22f1b0a?w=800&h=600&fit=crop",
          description: "A sprawling metropolis rich in history, art, and authentic Mexican cuisine."
        },
        {
          name: "Toronto",
          country: "Canada",
          countryCode: "CA",
          currency: "CAD",
          currencySymbol: "$",
          language: "English",
          timezone: "America/Toronto",
          imageUrl: "https://images.unsplash.com/photo-1517935706615-2717063c2225?w=800&h=600&fit=crop",
          description: "A multicultural city offering diverse neighborhoods, great food, and friendly locals."
        },
        {
          name: "Hong Kong",
          country: "Hong Kong",
          countryCode: "HK",
          currency: "HKD",
          currencySymbol: "$",
          language: "English",
          timezone: "Asia/Hong_Kong",
          imageUrl: "https://images.unsplash.com/photo-1518684079-3c830dcef090?w=800&h=600&fit=crop",
          description: "A bustling financial hub with incredible skyline views and world-class dining."
        }
      ];

      await db.insert(cities).values(citiesToSeed);

      // Seed destinations and restaurants for Tokyo (first city)
      const tokyo = await db.select().from(cities).where(eq(cities.name, 'Tokyo')).limit(1);
      if (tokyo.length > 0) {
        const tokyoDestinations: InsertDestination[] = [
          {
            name: "Shibuya Crossing",
            cityId: tokyo[0].id,
            description: "The world's busiest pedestrian crossing and iconic Tokyo landmark",
            category: "Landmark",
            rating: 4.5,
            imageUrl: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=400&h=300&fit=crop",
            estimatedDuration: "30 minutes",
            cost: "Free"
          },
          {
            name: "Senso-ji Temple",
            cityId: tokyo[0].id,
            description: "Ancient Buddhist temple in historic Asakusa district",
            category: "Cultural Site",
            rating: 4.6,
            imageUrl: "https://images.unsplash.com/photo-1528164344705-47542687000d?w=400&h=300&fit=crop",
            estimatedDuration: "2 hours",
            cost: "Free"
          },
          {
            name: "Tokyo Skytree",
            cityId: tokyo[0].id,
            description: "The tallest structure in Japan offering panoramic city views",
            category: "Observation",
            rating: 4.4,
            imageUrl: "https://images.unsplash.com/photo-1490806843957-31f4c9a91c65?w=400&h=300&fit=crop",
            estimatedDuration: "2-3 hours",
            cost: "¥2,100-3,100"
          }
        ];

        await db.insert(destinations).values(tokyoDestinations);

        const tokyoRestaurants: InsertRestaurant[] = [
          {
            name: "Sukiyabashi Jiro",
            cityId: tokyo[0].id,
            description: "World-renowned sushi restaurant by master chef Jiro Ono",
            rating: 4.9,
            imageUrl: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=400&h=300&fit=crop",
            cuisine: "Sushi",
            reviewCount: 1250,
            priceLevel: "$$$$",
            estimatedTime: "2 hours",
            location: "Ginza"
          },
          {
            name: "Ichiran Ramen",
            cityId: tokyo[0].id,
            description: "Famous tonkotsu ramen chain with individual dining booths",
            rating: 4.3,
            imageUrl: "https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=400&h=300&fit=crop",
            cuisine: "Ramen",
            reviewCount: 850,
            priceLevel: "$$",
            estimatedTime: "45 minutes",
            location: "Shibuya"
          },
          {
            name: "Narisawa",
            cityId: tokyo[0].id,
            description: "Innovative French-Japanese cuisine in elegant setting",
            rating: 4.7,
            imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=300&fit=crop",
            cuisine: "French-Japanese",
            reviewCount: 420,
            priceLevel: "$$$$",
            estimatedTime: "3 hours",
            location: "Minato City"
          }
        ];

        await db.insert(restaurants).values(tokyoRestaurants);
      }

      // Seed currency rates
      const currencyRatesToSeed: InsertCurrencyRate[] = [
        // Major currency pairs
        { baseCurrency: "USD", targetCurrency: "JPY", rate: 149.50 },
        { baseCurrency: "USD", targetCurrency: "EUR", rate: 0.92 },
        { baseCurrency: "USD", targetCurrency: "GBP", rate: 0.79 },
        { baseCurrency: "USD", targetCurrency: "AED", rate: 3.67 },
        { baseCurrency: "USD", targetCurrency: "SGD", rate: 1.35 },
        { baseCurrency: "USD", targetCurrency: "AUD", rate: 1.53 },
        { baseCurrency: "USD", targetCurrency: "THB", rate: 35.25 },
        { baseCurrency: "USD", targetCurrency: "INR", rate: 83.25 },
        { baseCurrency: "USD", targetCurrency: "TRY", rate: 32.45 },
        { baseCurrency: "USD", targetCurrency: "BRL", rate: 5.12 },
        { baseCurrency: "USD", targetCurrency: "EGP", rate: 31.05 },
        { baseCurrency: "USD", targetCurrency: "MXN", rate: 17.25 },
        { baseCurrency: "USD", targetCurrency: "CAD", rate: 1.37 },
        { baseCurrency: "USD", targetCurrency: "HKD", rate: 7.83 },
        { baseCurrency: "USD", targetCurrency: "KRW", rate: 1315.25 },
        
        // Reverse pairs
        { baseCurrency: "EUR", targetCurrency: "USD", rate: 1.09 },
        { baseCurrency: "GBP", targetCurrency: "USD", rate: 1.27 },
        { baseCurrency: "JPY", targetCurrency: "USD", rate: 0.0067 },
        { baseCurrency: "CAD", targetCurrency: "USD", rate: 0.73 },
        { baseCurrency: "AUD", targetCurrency: "USD", rate: 0.65 }
      ];

      await db.insert(currencyRates).values(currencyRatesToSeed);
    } catch (error) {
      console.error('Error seeding data:', error);
    }
  }

  // Cities
  async getAllCities(): Promise<City[]> {
    return await db.select().from(cities).where(eq(cities.isHidden, false));
  }

  async getCityById(id: number): Promise<City | undefined> {
    const [city] = await db.select().from(cities).where(eq(cities.id, id));
    return city || undefined;
  }

  async getCityByName(name: string): Promise<City | undefined> {
    const [city] = await db.select().from(cities).where(eq(cities.name, name));
    return city || undefined;
  }

  async createCity(insertCity: InsertCity): Promise<City> {
    const [city] = await db.insert(cities).values(insertCity).returning();
    return city;
  }

  async updateCityVisibility(id: number, isHidden: boolean): Promise<City | undefined> {
    const [city] = await db.update(cities).set({ isHidden }).where(eq(cities.id, id)).returning();
    return city || undefined;
  }

  async findCityByNameAndCountry(name: string, country: string): Promise<City | undefined> {
    const [city] = await db.select().from(cities).where(
      and(eq(cities.name, name), eq(cities.country, country))
    );
    return city || undefined;
  }

  async updateUserDefaultCity(userId: string, cityId: number): Promise<User | undefined> {
    const [user] = await db.update(users).set({ defaultCityId: cityId }).where(eq(users.id, userId)).returning();
    return user || undefined;
  }

  // Destinations
  async getDestinationsByCity(cityId: number): Promise<Destination[]> {
    return await db.select().from(destinations).where(eq(destinations.cityId, cityId));
  }

  async getDestinationById(id: number): Promise<Destination | undefined> {
    const [destination] = await db.select().from(destinations).where(eq(destinations.id, id));
    return destination || undefined;
  }

  async createDestination(insertDestination: InsertDestination): Promise<Destination> {
    const [destination] = await db.insert(destinations).values(insertDestination).returning();
    return destination;
  }

  // Restaurants
  async getRestaurantsByCity(cityId: number): Promise<Restaurant[]> {
    return await db.select().from(restaurants).where(eq(restaurants.cityId, cityId));
  }

  async getRestaurantsByCuisine(cityId: number, cuisine: string): Promise<Restaurant[]> {
    return await db.select().from(restaurants).where(
      and(eq(restaurants.cityId, cityId), eq(restaurants.cuisine, cuisine))
    );
  }

  async getRestaurantById(id: number): Promise<Restaurant | undefined> {
    const [restaurant] = await db.select().from(restaurants).where(eq(restaurants.id, id));
    return restaurant || undefined;
  }

  async createRestaurant(insertRestaurant: InsertRestaurant): Promise<Restaurant> {
    const [restaurant] = await db.insert(restaurants).values(insertRestaurant).returning();
    return restaurant;
  }

  // Restaurant Snapshots - denormalized display-ready data
  async getRestaurantSnapshotsByCuisine(cityId: number, cuisine: string): Promise<RestaurantSnapshot[]> {
    return await db.select().from(restaurantSnapshots).where(
      and(eq(restaurantSnapshots.cityId, cityId), eq(restaurantSnapshots.cuisine, cuisine))
    );
  }

  async getRestaurantSnapshotsByCity(cityId: number): Promise<RestaurantSnapshot[]> {
    return await db.select().from(restaurantSnapshots).where(eq(restaurantSnapshots.cityId, cityId));
  }

  async createRestaurantSnapshot(snapshot: InsertRestaurantSnapshot): Promise<RestaurantSnapshot> {
    const [created] = await db.insert(restaurantSnapshots).values(snapshot).returning();
    return created;
  }

  async updateRestaurantSnapshot(id: number, updates: Partial<InsertRestaurantSnapshot>): Promise<RestaurantSnapshot | undefined> {
    const [updated] = await db
      .update(restaurantSnapshots)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(restaurantSnapshots.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteRestaurantSnapshotsByCityAndCuisine(cityId: number, cuisine: string): Promise<void> {
    await db.delete(restaurantSnapshots).where(
      and(eq(restaurantSnapshots.cityId, cityId), eq(restaurantSnapshots.cuisine, cuisine))
    );
  }

  async markRestaurantSnapshotsStale(cityId: number, cuisine?: string): Promise<void> {
    const conditions = cuisine 
      ? and(eq(restaurantSnapshots.cityId, cityId), eq(restaurantSnapshots.cuisine, cuisine))
      : eq(restaurantSnapshots.cityId, cityId);
      
    await db
      .update(restaurantSnapshots)
      .set({ isStale: true, updatedAt: new Date() })
      .where(conditions);
  }

  // Restaurant Curations - editorial overrides for real establishments
  async getRestaurantCurationsByCuisine(cityId: number, cuisine: string): Promise<RestaurantCuration[]> {
    return await db.select().from(restaurantCurations).where(
      and(
        eq(restaurantCurations.cityId, cityId), 
        eq(restaurantCurations.cuisine, cuisine),
        eq(restaurantCurations.isActive, true)
      )
    );
  }

  async getRestaurantCurationsByCity(cityId: number): Promise<RestaurantCuration[]> {
    return await db.select().from(restaurantCurations).where(
      and(eq(restaurantCurations.cityId, cityId), eq(restaurantCurations.isActive, true))
    );
  }

  async createRestaurantCuration(curation: InsertRestaurantCuration): Promise<RestaurantCuration> {
    const [created] = await db.insert(restaurantCurations).values(curation).returning();
    return created;
  }

  async updateRestaurantCuration(id: number, updates: Partial<InsertRestaurantCuration>): Promise<RestaurantCuration | undefined> {
    const [updated] = await db
      .update(restaurantCurations)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(restaurantCurations.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteRestaurantCuration(id: number): Promise<void> {
    await db.delete(restaurantCurations).where(eq(restaurantCurations.id, id));
  }

  // User Preferences
  async getUserPreferences(userId: string): Promise<UserPreferences | undefined> {
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
    return preferences || undefined;
  }

  async createOrUpdateUserPreferences(insertPreferences: InsertUserPreferences): Promise<UserPreferences> {
    const existing = await this.getUserPreferences(insertPreferences.userId);
    
    if (existing) {
      const [updated] = await db
        .update(userPreferences)
        .set(insertPreferences)
        .where(eq(userPreferences.userId, insertPreferences.userId))
        .returning();
      return updated;
    } else {
      const [preferences] = await db.insert(userPreferences).values(insertPreferences).returning();
      return preferences;
    }
  }

  // Itineraries
  async getItinerariesByUser(userId: string): Promise<Itinerary[]> {
    return await db.select().from(itineraries).where(eq(itineraries.userId, userId));
  }

  async getItineraryById(id: number): Promise<Itinerary | undefined> {
    const [itinerary] = await db.select().from(itineraries).where(eq(itineraries.id, id));
    return itinerary || undefined;
  }

  async createItinerary(insertItinerary: InsertItinerary): Promise<Itinerary> {
    const [itinerary] = await db.insert(itineraries).values(insertItinerary).returning();
    return itinerary;
  }

  async updateItinerary(id: number, updateData: Partial<InsertItinerary>): Promise<Itinerary | undefined> {
    const [updated] = await db
      .update(itineraries)
      .set(updateData)
      .where(eq(itineraries.id, id))
      .returning();
    return updated || undefined;
  }

  // Currency Rates
  async getCurrencyRate(baseCurrency: string, targetCurrency: string): Promise<CurrencyRate | undefined> {
    const [rate] = await db.select().from(currencyRates).where(
      and(
        eq(currencyRates.baseCurrency, baseCurrency),
        eq(currencyRates.targetCurrency, targetCurrency)
      )
    );
    return rate || undefined;
  }

  async createOrUpdateCurrencyRate(insertRate: InsertCurrencyRate): Promise<CurrencyRate> {
    const existing = await this.getCurrencyRate(insertRate.baseCurrency, insertRate.targetCurrency);
    
    if (existing) {
      const [updated] = await db
        .update(currencyRates)
        .set({ ...insertRate, updatedAt: new Date() })
        .where(
          and(
            eq(currencyRates.baseCurrency, insertRate.baseCurrency),
            eq(currencyRates.targetCurrency, insertRate.targetCurrency)
          )
        )
        .returning();
      return updated;
    } else {
      const [rate] = await db.insert(currencyRates).values(insertRate).returning();
      return rate;
    }
  }

  // Translations
  async getTranslation(sourceText: string, sourceLang: string, targetLang: string): Promise<Translation | undefined> {
    const [translation] = await db.select().from(translations).where(
      and(
        eq(translations.sourceText, sourceText),
        eq(translations.sourceLang, sourceLang),
        eq(translations.targetLang, targetLang)
      )
    );
    return translation || undefined;
  }

  async createTranslation(insertTranslation: InsertTranslation): Promise<Translation> {
    const [translation] = await db.insert(translations).values(insertTranslation).returning();
    return translation;
  }

  // Travel Memories
  async getTravelMemoriesByUser(userId: string): Promise<TravelMemory[]> {
    return await db.select().from(travelMemories).where(eq(travelMemories.userId, userId));
  }

  async getTravelMemoryById(id: number): Promise<TravelMemory | undefined> {
    const [memory] = await db.select().from(travelMemories).where(eq(travelMemories.id, id));
    return memory || undefined;
  }

  async getPublicTravelMemories(): Promise<TravelMemory[]> {
    return await db.select().from(travelMemories).where(eq(travelMemories.isPublic, true));
  }

  async getTravelMemoriesByCity(cityId: number): Promise<TravelMemory[]> {
    return await db.select().from(travelMemories).where(eq(travelMemories.cityId, cityId));
  }

  async createTravelMemory(memory: InsertTravelMemory): Promise<TravelMemory> {
    const [newMemory] = await db.insert(travelMemories).values(memory).returning();
    return newMemory;
  }

  async updateTravelMemory(id: number, memory: Partial<InsertTravelMemory>): Promise<TravelMemory | undefined> {
    const [updated] = await db
      .update(travelMemories)
      .set({ ...memory, updatedAt: new Date() })
      .where(eq(travelMemories.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteTravelMemory(id: number): Promise<boolean> {
    const result = await db.delete(travelMemories).where(eq(travelMemories.id, id));
    return result.rowCount > 0;
  }

  // Memory Comments
  async getMemoryComments(memoryId: number): Promise<MemoryComment[]> {
    return await db.select().from(memoryComments).where(eq(memoryComments.memoryId, memoryId));
  }

  async createMemoryComment(comment: InsertMemoryComment): Promise<MemoryComment> {
    const [newComment] = await db.insert(memoryComments).values(comment).returning();
    return newComment;
  }

  async deleteMemoryComment(id: number): Promise<boolean> {
    const result = await db.delete(memoryComments).where(eq(memoryComments.id, id));
    return result.rowCount > 0;
  }

  // Memory Likes
  async getMemoryLikes(memoryId: number): Promise<MemoryLike[]> {
    return await db.select().from(memoryLikes).where(eq(memoryLikes.memoryId, memoryId));
  }

  async toggleMemoryLike(memoryId: number, userId: string): Promise<boolean> {
    const existing = await db.select().from(memoryLikes).where(
      and(
        eq(memoryLikes.memoryId, memoryId),
        eq(memoryLikes.userId, userId)
      )
    );

    if (existing.length > 0) {
      await db.delete(memoryLikes).where(
        and(
          eq(memoryLikes.memoryId, memoryId),
          eq(memoryLikes.userId, userId)
        )
      );
      return false;
    } else {
      await db.insert(memoryLikes).values({ memoryId, userId });
      return true;
    }
  }

  // Travel Bookings
  async getTravelBookingsByUser(userId: string): Promise<TravelBooking[]> {
    return await db.select().from(travelBookings).where(eq(travelBookings.userId, userId));
  }

  async getTravelBookingById(id: number): Promise<TravelBooking | undefined> {
    const [booking] = await db.select().from(travelBookings).where(eq(travelBookings.id, id));
    return booking;
  }

  async createTravelBooking(booking: InsertTravelBooking): Promise<TravelBooking> {
    const [newBooking] = await db
      .insert(travelBookings)
      .values(booking)
      .returning();
    return newBooking;
  }

  async updateTravelBooking(id: number, booking: Partial<InsertTravelBooking>): Promise<TravelBooking | undefined> {
    const [updatedBooking] = await db
      .update(travelBookings)
      .set({ ...booking, updatedAt: new Date() })
      .where(eq(travelBookings.id, id))
      .returning();
    return updatedBooking;
  }

  async deleteTravelBooking(id: number): Promise<boolean> {
    // First, delete any associated flight tracking records
    const { flightTracking } = await import("@shared/schema");
    await db.delete(flightTracking).where(eq(flightTracking.bookingId, id));
    
    // Then delete the booking
    const result = await db.delete(travelBookings).where(eq(travelBookings.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Journey Management
  async getJourneysByUser(userId: string): Promise<TripJourney[]> {
    // Get journeys owned by user
    const ownedJourneys = await db.select().from(tripJourneys).where(eq(tripJourneys.userId, userId));
    
    // Get user's email to match against journeyGuests
    const user = await this.getUser(userId);
    
    // Get journeys where user is a guest (by userId or email)
    const guestRecords = user?.email
      ? await db.select().from(journeyGuests).where(
          or(
            eq(journeyGuests.userId, userId),
            eq(journeyGuests.email, user.email)
          )
        )
      : await db.select().from(journeyGuests).where(eq(journeyGuests.userId, userId));
    
    // Get the journey IDs from guest records
    const guestJourneyIds = guestRecords.map(g => g.journeyId);
    
    // Fetch all guest journeys
    const guestJourneys = guestJourneyIds.length > 0
      ? await db.select().from(tripJourneys).where(inArray(tripJourneys.id, guestJourneyIds))
      : [];
    
    // Combine owned and guest journeys, removing duplicates
    const allJourneys = [...ownedJourneys];
    const ownedJourneyIds = new Set(ownedJourneys.map(j => j.id));
    
    for (const guestJourney of guestJourneys) {
      if (!ownedJourneyIds.has(guestJourney.id)) {
        allJourneys.push(guestJourney);
      }
    }
    
    return allJourneys;
  }

  async getJourneyById(id: number): Promise<TripJourney | undefined> {
    const [journey] = await db.select().from(tripJourneys).where(eq(tripJourneys.id, id));
    return journey;
  }

  async getJourneyWithSegments(id: number): Promise<{ journey: TripJourney, segments: (Trip & { bookings: TravelBooking[] })[] } | undefined> {
    const journey = await this.getJourneyById(id);
    if (!journey) return undefined;

    const segments = await db.select().from(trips).where(eq(trips.journeyId, id));
    
    if (segments.length === 0) {
      return { journey, segments: [] };
    }
    
    // Batch load all bookings for all segments in one query
    const tripIds = segments.map(s => s.id);
    const allBookings = await db.select().from(travelBookings).where(inArray(travelBookings.tripId, tripIds));
    
    // Group bookings by tripId
    const bookingsByTrip: Record<number, TravelBooking[]> = {};
    allBookings.forEach(booking => {
      if (!bookingsByTrip[booking.tripId!]) {
        bookingsByTrip[booking.tripId!] = [];
      }
      bookingsByTrip[booking.tripId!].push(booking);
    });
    
    // Attach bookings to segments
    const segmentsWithBookings = segments.map(segment => ({
      ...segment,
      bookings: bookingsByTrip[segment.id] || []
    }));

    return { journey, segments: segmentsWithBookings };
  }

  async getJourneysByUserWithSegments(userId: string): Promise<{ journey: TripJourney, segments: (Trip & { bookings: TravelBooking[] })[] }[]> {
    const journeys = await this.getJourneysByUser(userId);
    
    return await Promise.all(
      journeys.map(async (journey) => {
        const data = await this.getJourneyWithSegments(journey.id);
        return data || { journey, segments: [] };
      })
    );
  }

  async createJourney(journey: InsertTripJourney): Promise<TripJourney> {
    const [newJourney] = await db.insert(tripJourneys).values(journey).returning();
    return newJourney;
  }

  async updateJourney(id: number, journey: Partial<InsertTripJourney>): Promise<TripJourney | undefined> {
    const [updatedJourney] = await db
      .update(tripJourneys)
      .set({ ...journey, updatedAt: new Date() })
      .where(eq(tripJourneys.id, id))
      .returning();
    return updatedJourney;
  }

  async deleteJourney(id: number): Promise<boolean> {
    const result = await db.delete(tripJourneys).where(eq(tripJourneys.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async assignTripToJourney(tripId: number, journeyId: number): Promise<Trip | undefined> {
    const [updatedTrip] = await db
      .update(trips)
      .set({ journeyId, updatedAt: new Date() })
      .where(eq(trips.id, tripId))
      .returning();
    return updatedTrip;
  }

  async removeTripFromJourney(tripId: number): Promise<Trip | undefined> {
    const [updatedTrip] = await db
      .update(trips)
      .set({ journeyId: null, updatedAt: new Date() })
      .where(eq(trips.id, tripId))
      .returning();
    return updatedTrip;
  }

  async getTripsByJourney(journeyId: number): Promise<Trip[]> {
    return await db.select().from(trips).where(eq(trips.journeyId, journeyId));
  }

  // Trip Management
  async getTripsByUser(userId: string): Promise<Trip[]> {
    // Get trips owned by user
    const ownedTrips = await db.select().from(trips).where(eq(trips.userId, userId));
    
    // Get user's email to match against tripGuests
    const user = await this.getUser(userId);
    
    // Get trips where user is a direct guest (by userId or email)
    const guestRecords = user?.email
      ? await db.select().from(tripGuests).where(
          or(
            eq(tripGuests.userId, userId),
            eq(tripGuests.email, user.email)
          )
        )
      : await db.select().from(tripGuests).where(eq(tripGuests.userId, userId));
    
    // Get the trip IDs from guest records
    const guestTripIds = guestRecords.map(g => g.tripId);
    
    // Fetch all guest trips
    const guestTrips = guestTripIds.length > 0
      ? await db.select().from(trips).where(inArray(trips.id, guestTripIds))
      : [];
    
    // Also get trips from journeys where user is a journey guest
    const journeyGuestRecords = user?.email
      ? await db.select().from(journeyGuests).where(
          or(
            eq(journeyGuests.userId, userId),
            eq(journeyGuests.email, user.email)
          )
        )
      : await db.select().from(journeyGuests).where(eq(journeyGuests.userId, userId));
    
    const guestJourneyIds = journeyGuestRecords.map(g => g.journeyId);
    
    // Fetch trips that belong to these journeys
    const journeyTrips = guestJourneyIds.length > 0
      ? await db.select().from(trips).where(inArray(trips.journeyId, guestJourneyIds))
      : [];
    
    // Combine all trips, removing duplicates
    const allTrips = [...ownedTrips];
    const tripIds = new Set(ownedTrips.map(t => t.id));
    
    for (const trip of [...guestTrips, ...journeyTrips]) {
      if (!tripIds.has(trip.id)) {
        allTrips.push(trip);
        tripIds.add(trip.id);
      }
    }
    
    return allTrips;
  }

  async getTripById(id: number): Promise<Trip | undefined> {
    const [trip] = await db.select().from(trips).where(eq(trips.id, id));
    return trip;
  }

  async createTrip(trip: InsertTrip): Promise<Trip> {
    const [newTrip] = await db.insert(trips).values(trip).returning();
    return newTrip;
  }

  async updateTrip(id: number, trip: Partial<InsertTrip>): Promise<Trip | undefined> {
    const [updatedTrip] = await db
      .update(trips)
      .set({ ...trip, updatedAt: new Date() })
      .where(eq(trips.id, id))
      .returning();
    return updatedTrip;
  }

  async deleteTrip(id: number): Promise<boolean> {
    // First, unassign all bookings from this trip (set tripId to null)
    await db
      .update(travelBookings)
      .set({ tripId: null })
      .where(eq(travelBookings.tripId, id));
    
    // Then delete the trip
    const result = await db.delete(trips).where(eq(trips.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  async getTravelBookingsByTrip(tripId: number): Promise<TravelBooking[]> {
    return await db.select().from(travelBookings).where(eq(travelBookings.tripId, tripId));
  }

  async mergeTrips(targetTripId: number, sourceTripIds: number[], userId: string): Promise<Trip | undefined> {
    // Update all bookings from source trips to target trip
    for (const sourceId of sourceTripIds) {
      await db
        .update(travelBookings)
        .set({ tripId: targetTripId })
        .where(eq(travelBookings.tripId, sourceId));
    }

    // Delete source trips
    await db.delete(trips).where(and(
      eq(trips.userId, userId),
      inArray(trips.id, sourceTripIds)
    ));

    // Return updated target trip
    return await this.getTripById(targetTripId);
  }

  async createBookingsWithTrip(tripName: string, bookings: InsertTravelBooking[], userId: string): Promise<{ trip: Trip, bookings: TravelBooking[] }> {
    // Create trip first
    const destinations = Array.from(new Set(bookings.map(b => b.location).filter(Boolean)));
    const startDates = bookings.map(b => b.startDate).filter(Boolean).sort();
    const endDates = bookings.map(b => b.endDate).filter(Boolean).sort();

    const trip = await this.createTrip({
      userId,
      name: tripName,
      description: `Imported trip with ${bookings.length} bookings`,
      startDate: startDates[0] || new Date().toISOString().split('T')[0],
      endDate: endDates[endDates.length - 1] || startDates[0] || new Date().toISOString().split('T')[0],
      destinations
    });

    // Create bookings with trip ID
    const createdBookings: TravelBooking[] = [];
    for (const booking of bookings) {
      const newBooking = await this.createTravelBooking({
        ...booking,
        tripId: trip.id
      });
      createdBookings.push(newBooking);
    }

    return { trip, bookings: createdBookings };
  }

  // Trip Guest Management
  async getTripGuests(tripId: number): Promise<TripGuest[]> {
    return await db.select().from(tripGuests).where(eq(tripGuests.tripId, tripId));
  }

  async addTripGuest(guest: InsertTripGuest): Promise<TripGuest> {
    const [newGuest] = await db.insert(tripGuests).values(guest).returning();
    return newGuest;
  }

  async updateTripGuestPermission(guestId: number, permission: 'view_only' | 'can_edit' | 'admin'): Promise<TripGuest | undefined> {
    const [updatedGuest] = await db
      .update(tripGuests)
      .set({ permission })
      .where(eq(tripGuests.id, guestId))
      .returning();
    return updatedGuest;
  }

  async removeTripGuest(guestId: number): Promise<boolean> {
    const result = await db.delete(tripGuests).where(eq(tripGuests.id, guestId));
    return (result.rowCount ?? 0) > 0;
  }

  // Journey Guest Management
  async getJourneyGuests(journeyId: number): Promise<JourneyGuest[]> {
    return await db.select().from(journeyGuests).where(eq(journeyGuests.journeyId, journeyId));
  }

  async addJourneyGuest(guest: InsertJourneyGuest): Promise<JourneyGuest> {
    // Check for duplicate email before inserting (protects ALL code paths)
    const existingGuests = await this.getJourneyGuests(guest.journeyId);
    const emailToAdd = guest.email.toLowerCase().trim();
    const isDuplicate = existingGuests.some(
      g => g.email.toLowerCase().trim() === emailToAdd
    );
    
    if (isDuplicate) {
      throw new Error(`${guest.email} is already a guest on this journey`);
    }
    
    const [newGuest] = await db.insert(journeyGuests).values(guest).returning();
    return newGuest;
  }

  async updateJourneyGuestPermission(guestId: number, permission: 'view_only' | 'can_edit' | 'admin'): Promise<JourneyGuest | undefined> {
    const [updatedGuest] = await db
      .update(journeyGuests)
      .set({ permission })
      .where(eq(journeyGuests.id, guestId))
      .returning();
    return updatedGuest;
  }

  async removeJourneyGuest(guestId: number): Promise<boolean> {
    const result = await db.delete(journeyGuests).where(eq(journeyGuests.id, guestId));
    return (result.rowCount ?? 0) > 0;
  }

  // Stripe Integration Methods
  async updateUserStripeInfo(userId: string, stripeInfo: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string;
  }): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        ...stripeInfo,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getUserByStripeCustomerId(stripeCustomerId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, stripeCustomerId));
    return user || undefined;
  }

  async updateUserSubscription(userId: string, subscriptionData: {
    subscriptionPlan?: string;
    subscriptionStatus?: string;
    subscriptionStartDate?: Date;
    subscriptionEndDate?: Date;
  }): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        ...subscriptionData,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  // Google Places Cache methods
  async getGooglePlacesByCity(cityId: number, entityType?: string): Promise<GooglePlacesCache[]> {
    const query = db.select().from(googlePlacesCache).where(eq(googlePlacesCache.cityId, cityId));
    
    if (entityType) {
      return await query.where(eq(googlePlacesCache.entityType, entityType));
    }
    
    return await query;
  }

  async getGooglePlacesByCuisine(cityId: number, cuisine: string): Promise<GooglePlacesCache[]> {
    // For cuisine search, we'll use types array to find relevant places
    const places = await db.select().from(googlePlacesCache).where(
      and(
        eq(googlePlacesCache.cityId, cityId),
        eq(googlePlacesCache.entityType, 'restaurant')
      )
    );

    // Filter by cuisine-related types
    const cuisineMapping: Record<string, string[]> = {
      'chinese': ['chinese_restaurant'],
      'japanese': ['japanese_restaurant', 'sushi_restaurant'],
      'italian': ['italian_restaurant', 'pizza_restaurant'],
      'mexican': ['mexican_restaurant'],
      'indian': ['indian_restaurant'],
      'thai': ['thai_restaurant'],
      'french': ['french_restaurant'],
      'korean': ['korean_restaurant'],
      'vietnamese': ['vietnamese_restaurant'],
      'turkish': ['turkish_restaurant'],
      'greek': ['greek_restaurant'],
      'spanish': ['spanish_restaurant'],
      'lebanese': ['middle_eastern_restaurant'],
      'brazilian': ['brazilian_restaurant'],
      'american': ['american_restaurant'],
      'pakistani': ['pakistani_restaurant']
    };

    const targetTypes = cuisineMapping[cuisine.toLowerCase()] || [];
    
    if (targetTypes.length === 0) {
      return places.slice(0, 5); // Return some general restaurants if no specific mapping
    }

    return places.filter(place => 
      place.types && place.types.some(type => targetTypes.includes(type))
    ).slice(0, 5);
  }

  async getGooglePlaceById(placeId: string): Promise<GooglePlacesCache | undefined> {
    const [place] = await db.select().from(googlePlacesCache).where(eq(googlePlacesCache.placeId, placeId));
    return place;
  }

  async upsertGooglePlacesCache(place: InsertGooglePlacesCache): Promise<GooglePlacesCache> {
    const [result] = await db
      .insert(googlePlacesCache)
      .values(place)
      .onConflictDoUpdate({
        target: googlePlacesCache.placeId,
        set: {
          ...place,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result;
  }

  async clearGooglePlacesCache(cityId: number, entityType?: string): Promise<void> {
    if (entityType) {
      await db.delete(googlePlacesCache).where(
        and(
          eq(googlePlacesCache.cityId, cityId),
          eq(googlePlacesCache.entityType, entityType)
        )
      );
    } else {
      await db.delete(googlePlacesCache).where(eq(googlePlacesCache.cityId, cityId));
    }
  }

  // City Ingestion Status methods
  async getCityIngestionStatus(cityId: number): Promise<CityIngestionStatus | undefined> {
    const [status] = await db.select().from(cityIngestionStatus).where(eq(cityIngestionStatus.cityId, cityId));
    return status;
  }

  async upsertCityIngestionStatus(status: InsertCityIngestionStatus): Promise<CityIngestionStatus> {
    const [result] = await db
      .insert(cityIngestionStatus)
      .values(status)
      .onConflictDoUpdate({
        target: cityIngestionStatus.cityId,
        set: {
          ...status,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result;
  }

  // Delete restaurant curations by city and cuisine
  async deleteRestaurantCurationsByCuisine(cityId: number, cuisine: string): Promise<void> {
    await db.delete(restaurantCurations).where(
      and(
        eq(restaurantCurations.cityId, cityId),
        eq(restaurantCurations.cuisine, cuisine)
      )
    );
  }

  // Location Sessions
  async createLocationSession(session: InsertLocationSession): Promise<LocationSession> {
    const [result] = await db
      .insert(locationSessions)
      .values(session)
      .returning();
    return result;
  }

  async getLocationSession(id: number): Promise<LocationSession | undefined> {
    const [session] = await db
      .select()
      .from(locationSessions)
      .where(eq(locationSessions.id, id));
    return session;
  }

  async getLocationSessionsByUser(userId: string): Promise<LocationSession[]> {
    // Get all sessions where user is either:
    // 1. The owner
    // 2. An accepted member
    const memberSessions = await db
      .select({
        session: locationSessions
      })
      .from(locationSessionMembers)
      .innerJoin(locationSessions, eq(locationSessionMembers.sessionId, locationSessions.id))
      .where(
        and(
          eq(locationSessionMembers.userId, userId),
          eq(locationSessionMembers.inviteStatus, 'accepted')
        )
      )
      .orderBy(locationSessions.createdAt);

    // Extract session objects and deduplicate (in case user is both owner and member)
    const sessions = memberSessions.map(row => row.session);
    
    // Deduplicate by session ID
    const uniqueSessions = Array.from(
      new Map(sessions.map(s => [s.id, s])).values()
    );

    return uniqueSessions;
  }

  async updateLocationSession(id: number, data: Partial<InsertLocationSession>): Promise<LocationSession | undefined> {
    const [result] = await db
      .update(locationSessions)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(locationSessions.id, id))
      .returning();
    return result;
  }

  async deleteLocationSession(id: number): Promise<boolean> {
    const result = await db
      .delete(locationSessions)
      .where(eq(locationSessions.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Location Session Members
  async addLocationSessionMember(member: InsertLocationSessionMember): Promise<LocationSessionMember> {
    const [result] = await db
      .insert(locationSessionMembers)
      .values(member)
      .returning();
    return result;
  }

  async getLocationSessionMembers(sessionId: number): Promise<LocationSessionMember[]> {
    // Get members with user details joined
    const members = await db
      .select({
        id: locationSessionMembers.id,
        sessionId: locationSessionMembers.sessionId,
        userId: locationSessionMembers.userId,
        role: locationSessionMembers.role,
        joinedAt: locationSessionMembers.joinedAt,
        inviteStatus: locationSessionMembers.inviteStatus,
        inviteEmail: locationSessionMembers.inviteEmail,
        inviteToken: locationSessionMembers.inviteToken,
        createdAt: locationSessionMembers.createdAt,
        // User fields (nullable for pending invites)
        firstName: users.firstName,
        lastName: users.lastName,
        email: users.email,
        profileImageUrl: users.profileImageUrl,
      })
      .from(locationSessionMembers)
      .leftJoin(users, eq(locationSessionMembers.userId, users.id))
      .where(eq(locationSessionMembers.sessionId, sessionId))
      .orderBy(locationSessionMembers.createdAt);

    if (members.length === 0) {
      return [];
    }

    // Batch-load all location fixes for all members in a single query (fixes N+1 problem)
    const userIds = members.filter(m => m.userId).map(m => m.userId!);
    
    let latestFixes: Map<string, any> = new Map();
    if (userIds.length > 0) {
      const allFixes = await db
        .select()
        .from(locationFixes)
        .where(
          and(
            eq(locationFixes.sessionId, sessionId),
            inArray(locationFixes.userId, userIds)
          )
        )
        .orderBy(desc(locationFixes.timestamp));

      // Group by userId and keep only the latest for each
      for (const fix of allFixes) {
        if (!latestFixes.has(fix.userId)) {
          latestFixes.set(fix.userId, fix);
        }
      }
    }

    // Enrich members with location data and properly map status
    const enrichedMembers = members.map((member) => {
      const latestFix = member.userId ? latestFixes.get(member.userId) : null;

      // Map inviteStatus to status: accepted→active, pending→invited, declined→declined
      let status: 'active' | 'invited' | 'declined';
      if (member.inviteStatus === 'accepted') {
        status = 'active';
      } else if (member.inviteStatus === 'declined') {
        status = 'declined';
      } else {
        status = 'invited'; // pending
      }

      return {
        ...member,
        latitude: latestFix?.latitude ?? null,
        longitude: latestFix?.longitude ?? null,
        accuracy: latestFix?.accuracy ?? null,
        batteryLevel: latestFix?.battery ?? null,
        isCharging: latestFix?.isCharging ?? null,
        lastUpdate: latestFix?.timestamp ?? null,
        status,
      } as LocationSessionMember;
    });

    return enrichedMembers;
  }

  async updateMemberInviteStatus(id: number, status: 'accepted' | 'declined'): Promise<LocationSessionMember | undefined> {
    const updateData: Partial<InsertLocationSessionMember> = { inviteStatus: status };
    if (status === 'accepted') {
      updateData.joinedAt = new Date();
    }
    
    const [result] = await db
      .update(locationSessionMembers)
      .set(updateData)
      .where(eq(locationSessionMembers.id, id))
      .returning();
    return result;
  }

  async getInviteByToken(token: string): Promise<LocationSessionMember | undefined> {
    const [invite] = await db
      .select()
      .from(locationSessionMembers)
      .where(eq(locationSessionMembers.inviteToken, token));
    return invite;
  }

  async getLocationSessionMemberByEmail(sessionId: number, email: string): Promise<LocationSessionMember | undefined> {
    const [member] = await db
      .select()
      .from(locationSessionMembers)
      .where(
        and(
          eq(locationSessionMembers.sessionId, sessionId),
          eq(locationSessionMembers.inviteEmail, email)
        )
      )
      .limit(1);
    return member;
  }

  async updateLocationSessionMember(memberId: number, updates: Partial<InsertLocationSessionMember>): Promise<LocationSessionMember | undefined> {
    const [updated] = await db
      .update(locationSessionMembers)
      .set(updates)
      .where(eq(locationSessionMembers.id, memberId))
      .returning();
    return updated;
  }

  // Location Fixes
  async createLocationFix(fix: InsertLocationFix): Promise<LocationFix> {
    const [result] = await db
      .insert(locationFixes)
      .values(fix)
      .returning();
    return result;
  }

  async getLocationFixes(sessionId: number, since?: Date): Promise<LocationFix[]> {
    if (since) {
      return await db
        .select()
        .from(locationFixes)
        .where(
          and(
            eq(locationFixes.sessionId, sessionId),
            sql`${locationFixes.timestamp} >= ${since}`
          )
        )
        .orderBy(locationFixes.timestamp);
    }
    return await db
      .select()
      .from(locationFixes)
      .where(eq(locationFixes.sessionId, sessionId))
      .orderBy(locationFixes.timestamp);
  }

  async getLatestLocationForUser(userId: string): Promise<LocationFix | null> {
    const [latestFix] = await db
      .select()
      .from(locationFixes)
      .where(eq(locationFixes.userId, userId))
      .orderBy(desc(locationFixes.timestamp))
      .limit(1);
    
    return latestFix || null;
  }

  // Location Staleness Notifications
  async addStalenessNotification(notification: InsertLocationStalenessNotification): Promise<LocationStalenessNotification> {
    const [result] = await db
      .insert(locationStalenessNotifications)
      .values(notification)
      .returning();
    return result;
  }

  async getLastStalenessNotification(userId: string, sessionId: number, urgencyLevel: 'normal' | 'urgent'): Promise<LocationStalenessNotification | undefined> {
    const [lastNotification] = await db
      .select()
      .from(locationStalenessNotifications)
      .where(
        and(
          eq(locationStalenessNotifications.userId, userId),
          eq(locationStalenessNotifications.sessionId, sessionId),
          eq(locationStalenessNotifications.urgencyLevel, urgencyLevel)
        )
      )
      .orderBy(desc(locationStalenessNotifications.sentAt))
      .limit(1);
    
    return lastNotification;
  }

  // Trusted Contacts
  async getTrustedContacts(ownerId: string): Promise<TrustedContact[]> {
    return await db
      .select()
      .from(trustedContacts)
      .where(eq(trustedContacts.ownerId, ownerId))
      .orderBy(trustedContacts.createdAt);
  }

  async getTrustedContactById(id: number): Promise<TrustedContact | undefined> {
    const [contact] = await db
      .select()
      .from(trustedContacts)
      .where(eq(trustedContacts.id, id));
    return contact;
  }

  async createTrustedContact(contact: InsertTrustedContact): Promise<TrustedContact> {
    const [result] = await db
      .insert(trustedContacts)
      .values(contact)
      .returning();
    return result;
  }

  async updateTrustedContact(id: number, data: Partial<InsertTrustedContact>): Promise<TrustedContact | undefined> {
    const [result] = await db
      .update(trustedContacts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(trustedContacts.id, id))
      .returning();
    return result;
  }

  async deleteTrustedContact(id: number): Promise<boolean> {
    const result = await db
      .delete(trustedContacts)
      .where(eq(trustedContacts.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Expense Categories
  async getAllExpenseCategories(): Promise<ExpenseCategory[]> {
    return await db
      .select()
      .from(expenseCategories)
      .orderBy(expenseCategories.displayOrder, expenseCategories.label);
  }

  async getActiveExpenseCategories(): Promise<ExpenseCategory[]> {
    return await db
      .select()
      .from(expenseCategories)
      .where(eq(expenseCategories.isActive, true))
      .orderBy(expenseCategories.displayOrder, expenseCategories.label);
  }

  async getExpenseCategoryById(id: number): Promise<ExpenseCategory | undefined> {
    const [category] = await db
      .select()
      .from(expenseCategories)
      .where(eq(expenseCategories.id, id));
    return category;
  }

  async getExpenseCategoryByCode(code: string): Promise<ExpenseCategory | undefined> {
    const [category] = await db
      .select()
      .from(expenseCategories)
      .where(eq(expenseCategories.code, code));
    return category;
  }

  async createExpenseCategory(category: InsertExpenseCategory): Promise<ExpenseCategory> {
    const [result] = await db
      .insert(expenseCategories)
      .values(category)
      .returning();
    return result;
  }

  async updateExpenseCategory(id: number, category: Partial<InsertExpenseCategory>): Promise<ExpenseCategory | undefined> {
    const [result] = await db
      .update(expenseCategories)
      .set({ ...category, updatedAt: new Date() })
      .where(eq(expenseCategories.id, id))
      .returning();
    return result;
  }

  async deleteExpenseCategory(id: number): Promise<boolean> {
    const result = await db
      .delete(expenseCategories)
      .where(eq(expenseCategories.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  // Expenses
  async getExpensesByUser(userId: string): Promise<any[]> {
    const results = await db
      .select({
        expense: expenses,
        category: expenseCategories,
      })
      .from(expenses)
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(eq(expenses.userId, userId))
      .orderBy(sql`${expenses.expenseDate} DESC`);
    
    return results.map(row => ({
      ...row.expense,
      category: row.category || undefined,
    }));
  }

  async getExpenseById(id: number): Promise<Expense | undefined> {
    const [expense] = await db
      .select()
      .from(expenses)
      .where(eq(expenses.id, id));
    return expense;
  }

  async getExpensesByTrip(tripId: number, userId: string): Promise<any[]> {
    const results = await db
      .select({
        expense: expenses,
        category: expenseCategories,
      })
      .from(expenses)
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(and(
        eq(expenses.tripId, tripId),
        eq(expenses.userId, userId)
      ))
      .orderBy(sql`${expenses.expenseDate} DESC`);
    
    // Transform results to match ExpenseWithRelations structure
    return results.map(row => ({
      ...row.expense,
      category: row.category || undefined,
    }));
  }

  async getExpensesByJourney(journeyId: number, userId: string): Promise<any[]> {
    // CRITICAL: Fetch ALL expenses from ALL trips within the journey
    // Step 1: Get all trips that belong to this journey
    const tripsInJourney = await db
      .select({ id: trips.id })
      .from(trips)
      .where(and(
        eq(trips.journeyId, journeyId),
        eq(trips.userId, userId)
      ));
    
    const tripIds = tripsInJourney.map(t => t.id);
    
    // Step 2: Build conditions for expenses where:
    // - expense.journeyId = journeyId (direct link to journey)
    // - OR expense.tripId is in the list of trips from step 1
    const conditions = [eq(expenses.userId, userId)];
    
    if (tripIds.length > 0) {
      // Include expenses directly linked to journey OR linked to any trip in the journey
      conditions.push(
        or(
          eq(expenses.journeyId, journeyId),
          inArray(expenses.tripId, tripIds)
        )!
      );
    } else {
      // No trips in journey, only fetch expenses directly linked to journey
      conditions.push(eq(expenses.journeyId, journeyId));
    }
    
    // Step 3: Fetch expenses with category data
    const results = await db
      .select({
        expense: expenses,
        category: expenseCategories,
      })
      .from(expenses)
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(and(...conditions))
      .orderBy(sql`${expenses.expenseDate} DESC`);
    
    return results.map(row => ({
      ...row.expense,
      category: row.category || undefined,
    }));
  }

  async getExpensesByBooking(bookingId: number, userId: string): Promise<any[]> {
    const results = await db
      .select({
        expense: expenses,
        category: expenseCategories,
      })
      .from(expenses)
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(and(
        eq(expenses.bookingId, bookingId),
        eq(expenses.userId, userId)
      ))
      .orderBy(sql`${expenses.expenseDate} DESC`);
    
    return results.map(row => ({
      ...row.expense,
      category: row.category || undefined,
    }));
  }

  async getExpenseByBooking(bookingId: number, userId: string): Promise<Expense | undefined> {
    const [expense] = await db
      .select()
      .from(expenses)
      .where(and(
        eq(expenses.bookingId, bookingId),
        eq(expenses.userId, userId)
      ))
      .limit(1);
    return expense;
  }

  async createExpense(expense: InsertExpense): Promise<Expense> {
    const [result] = await db
      .insert(expenses)
      .values(expense)
      .returning();
    return result;
  }

  async updateExpense(id: number, expense: Partial<InsertExpense>): Promise<Expense | undefined> {
    const [result] = await db
      .update(expenses)
      .set({ ...expense, updatedAt: new Date() })
      .where(eq(expenses.id, id))
      .returning();
    return result;
  }

  async updateExpenseReceipt(id: number, receiptUrl: string, receiptFilename: string): Promise<Expense | undefined> {
    const [result] = await db
      .update(expenses)
      .set({ 
        receiptUrl, 
        receiptFilename,
        updatedAt: new Date() 
      })
      .where(eq(expenses.id, id))
      .returning();
    return result;
  }

  async deleteExpense(id: number): Promise<boolean> {
    const result = await db
      .delete(expenses)
      .where(eq(expenses.id, id));
    return result.rowCount ? result.rowCount > 0 : false;
  }

  async importExpensesFromBookings(userId: string): Promise<number> {
    // Query all bookings with potential cost data (check both top-level columns AND details JSONB)
    // Validation and sanitization happens in TypeScript to handle formatted values robustly
    const bookingsWithCost = await db
      .select()
      .from(travelBookings)
      .where(
        and(
          eq(travelBookings.userId, userId),
          or(
            // Flight bookings with priceAmount in details JSONB
            and(
              eq(travelBookings.type, 'flight'),
              sql`${travelBookings.details}->>'priceAmount' IS NOT NULL AND ${travelBookings.details}->>'priceAmount' != ''`
            ),
            // Hotel bookings with totalCost (check both column AND details JSONB)
            and(
              eq(travelBookings.type, 'hotel'),
              or(
                sql`${travelBookings.totalCost} IS NOT NULL`,
                sql`${travelBookings.details}->>'totalCost' IS NOT NULL AND ${travelBookings.details}->>'totalCost' != ''`
              )
            ),
            // Activity bookings with totalCost (check both column AND details JSONB)
            and(
              eq(travelBookings.type, 'activity'),
              or(
                sql`${travelBookings.totalCost} IS NOT NULL`,
                sql`${travelBookings.details}->>'totalCost' IS NOT NULL AND ${travelBookings.details}->>'totalCost' != ''`
              )
            )
          )
        )
      );

    let importedCount = 0;

    for (const booking of bookingsWithCost) {
      // Check if expense already exists for this booking
      const existingExpense = await this.getExpenseByBooking(booking.id, userId);
      
      if (existingExpense) {
        continue; // Skip if expense already exists
      }

      // Determine category code based on booking type
      let categoryCode: string;
      switch (booking.type) {
        case 'flight':
          categoryCode = 'flights';
          break;
        case 'hotel':
          categoryCode = 'hotels';
          break;
        case 'activity':
          categoryCode = 'activities';
          break;
        default:
          categoryCode = 'other';
      }

      // Get category by code
      const category = await this.getExpenseCategoryByCode(categoryCode);
      if (!category) {
        console.warn(`Category with code '${categoryCode}' not found, skipping booking ${booking.id}`);
        continue;
      }

      // Extract cost and currency based on booking type
      let rawAmount: string;
      let currency: string;

      if (booking.type === 'flight') {
        // Extract from details JSONB
        const details = booking.details as any;
        rawAmount = details?.priceAmount?.toString() || '';
        currency = details?.priceCurrency || 'USD';
      } else {
        // For hotels/activities, try top-level columns first, then fall back to details JSONB
        const details = booking.details as any;
        rawAmount = booking.totalCost?.toString() || details?.totalCost?.toString() || '';
        currency = booking.currency || details?.currency || 'USD';
      }

      // Parse cost string using robust parser
      const parseResult = parseCostString(rawAmount, { currencyCode: currency });

      // Log warnings for debugging
      if (parseResult.warnings.length > 0) {
        console.warn(`Parsing warnings for booking ${booking.id}:`, parseResult.warnings);
      }

      // Skip if parsing failed or amount is invalid
      if (parseResult.amount === null || parseResult.amount <= 0) {
        console.warn(`Skipping booking ${booking.id}: invalid or zero amount (raw: "${rawAmount}", result: ${parseResult.amount})`);
        continue;
      }

      // Use canonical amount (formatted to 2 decimal places)
      const amount = parseResult.canonical!;

      // Create expense title
      const typeCapitalized = booking.type.charAt(0).toUpperCase() + booking.type.slice(1);
      const title = `${typeCapitalized} - ${booking.title}`;

      // Create expense record
      try {
        await this.createExpense({
          userId,
          bookingId: booking.id,
          tripId: booking.tripId || null,
          journeyId: null, // We'll need to get this from the trip if needed
          title,
          description: `Auto-imported from ${booking.type} booking`,
          categoryId: category.id,
          amount,
          currency,
          paymentMethod: booking.paymentMethod || null,
          expenseDate: booking.startDate,
          source: 'auto_parsed',
        });
        importedCount++;
      } catch (error) {
        console.error(`Failed to create expense for booking ${booking.id}:`, error);
      }
    }

    return importedCount;
  }

  // Expense Reporting & Aggregations (ENHANCED: includes time period grouping and currency normalization)
  async getExpenseReport(filters: {
    userId: string;
    tripId?: number;
    journeyId?: number;
    categoryId?: number;
    startDate?: string;
    endDate?: string;
    year?: number;
  }): Promise<{
    expenses: Expense[];
    totalAmount: number;
    currency: string;
    currencySummary: { currency: string; total: number }[];
    categoryBreakdown: { categoryId: number; categoryLabel: string; total: number; count: number; color: string }[];
    timeBreakdown: { period: string; total: number; count: number }[];
    timeSeriesData: { date: string; amount: number }[];
    topExpenses: { title: string; amount: number; date: string }[];
  }> {
    const conditions = [eq(expenses.userId, filters.userId)];

    if (filters.tripId) {
      conditions.push(eq(expenses.tripId, filters.tripId));
    }
    if (filters.journeyId) {
      // CRITICAL: Include ALL expenses from ALL trips within the journey
      // Step 1: Get all trips that belong to this journey
      const tripsInJourney = await db
        .select({ id: trips.id })
        .from(trips)
        .where(and(
          eq(trips.journeyId, filters.journeyId),
          eq(trips.userId, filters.userId)
        ));
      
      const tripIds = tripsInJourney.map(t => t.id);
      
      // Step 2: Include expenses directly linked to journey OR linked to any trip in the journey
      if (tripIds.length > 0) {
        conditions.push(
          or(
            eq(expenses.journeyId, filters.journeyId),
            inArray(expenses.tripId, tripIds)
          )!
        );
      } else {
        // No trips in journey, only include expenses directly linked to journey
        conditions.push(eq(expenses.journeyId, filters.journeyId));
      }
    }
    if (filters.categoryId) {
      conditions.push(eq(expenses.categoryId, filters.categoryId));
    }
    if (filters.startDate) {
      conditions.push(sql`${expenses.expenseDate} >= ${filters.startDate}`);
    }
    if (filters.endDate) {
      conditions.push(sql`${expenses.expenseDate} <= ${filters.endDate}`);
    }
    if (filters.year) {
      conditions.push(sql`EXTRACT(YEAR FROM ${expenses.expenseDate}) = ${filters.year}`);
    }

    const results = await db
      .select({
        expense: expenses,
        category: expenseCategories,
      })
      .from(expenses)
      .leftJoin(expenseCategories, eq(expenses.categoryId, expenseCategories.id))
      .where(and(...conditions))
      .orderBy(sql`${expenses.expenseDate} DESC`);
    
    const expensesList = results.map(row => ({
      ...row.expense,
      category: row.category || undefined,
    }));

    // Calculate per-currency totals (NEVER sum different currencies!)
    const currencyMap = new Map<string, number>();
    for (const expense of expensesList) {
      const curr = expense.currency;
      const amount = parseFloat(expense.amount);
      currencyMap.set(curr, (currencyMap.get(curr) || 0) + amount);
    }
    
    const currencySummary = Array.from(currencyMap.entries()).map(([currency, total]) => ({
      currency,
      total,
    })).sort((a, b) => b.total - a.total); // Sort by total descending
    
    // For backward compatibility: use primary currency (highest total) or first expense's currency
    const currency = currencySummary.length > 0 ? currencySummary[0].currency : 'USD';
    const totalAmount = currencySummary.length > 0 ? currencySummary[0].total : 0;

    // Category breakdown aggregation (with color)
    const categoryMap = new Map<number, { categoryId: number; categoryLabel: string; total: number; count: number; color: string }>();

    for (const expense of expensesList) {
      const existing = categoryMap.get(expense.categoryId);
      // Use category from leftJoin (fast path), with fallback for inactive/deleted categories
      let category = expense.category;
      if (!category && expense.categoryId) {
        // Fallback: fetch only active categories (respect soft-delete)
        const [result] = await db
          .select()
          .from(expenseCategories)
          .where(and(
            eq(expenseCategories.id, expense.categoryId),
            eq(expenseCategories.isActive, true)
          ));
        category = result;
      }
      
      if (existing) {
        existing.total += parseFloat(expense.amount);
        existing.count += 1;
      } else {
        categoryMap.set(expense.categoryId, {
          categoryId: expense.categoryId,
          categoryLabel: category?.label || 'Unknown',
          total: parseFloat(expense.amount),
          count: 1,
          color: category?.color || '#6366f1',
        });
      }
    }

    const categoryBreakdown = Array.from(categoryMap.values());

    // Time period breakdown aggregation (by month)
    const timeMap = new Map<string, { period: string; total: number; count: number }>();

    for (const expense of expensesList) {
      // Extract year-month from date (format: YYYY-MM)
      const dateObj = new Date(expense.expenseDate);
      const period = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
      
      const existing = timeMap.get(period);
      
      if (existing) {
        existing.total += parseFloat(expense.amount);
        existing.count += 1;
      } else {
        timeMap.set(period, {
          period,
          total: parseFloat(expense.amount),
          count: 1,
        });
      }
    }

    // Sort time breakdown by period (newest first)
    const timeBreakdown = Array.from(timeMap.values()).sort((a, b) => b.period.localeCompare(a.period));

    // Time series data (daily aggregation for charts)
    const timeSeriesMap = new Map<string, number>();
    for (const expense of expensesList) {
      const date = expense.expenseDate;
      const existing = timeSeriesMap.get(date);
      if (existing) {
        timeSeriesMap.set(date, existing + parseFloat(expense.amount));
      } else {
        timeSeriesMap.set(date, parseFloat(expense.amount));
      }
    }
    const timeSeriesData = Array.from(timeSeriesMap.entries())
      .map(([date, amount]) => ({ date, amount }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // Top expenses (top 5 by amount)
    const topExpenses = [...expensesList]
      .sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount))
      .slice(0, 5)
      .map(expense => ({
        title: expense.title,
        amount: parseFloat(expense.amount),
        date: expense.expenseDate,
      }));

    return {
      expenses: expensesList,
      totalAmount,
      currency,
      currencySummary,
      categoryBreakdown,
      timeBreakdown,
      timeSeriesData,
      topExpenses,
    };
  }

  // Trip Documents
  async getTripDocuments(tripId: number, userId: string): Promise<TripDocument[]> {
    return await db
      .select()
      .from(tripDocuments)
      .where(and(
        eq(tripDocuments.tripId, tripId),
        eq(tripDocuments.userId, userId)
      ))
      .orderBy(sql`${tripDocuments.createdAt} DESC`);
  }

  async getTripDocumentById(id: number): Promise<TripDocument | undefined> {
    const [document] = await db
      .select()
      .from(tripDocuments)
      .where(eq(tripDocuments.id, id));
    return document;
  }

  async createTripDocument(document: InsertTripDocument): Promise<TripDocument> {
    const [result] = await db
      .insert(tripDocuments)
      .values(document)
      .returning();
    return result;
  }

  async deleteTripDocument(id: number, userId: string): Promise<boolean> {
    const result = await db
      .delete(tripDocuments)
      .where(and(
        eq(tripDocuments.id, id),
        eq(tripDocuments.userId, userId)
      ));
    return result.rowCount ? result.rowCount > 0 : false;
  }
}

export const storage = new DatabaseStorage();