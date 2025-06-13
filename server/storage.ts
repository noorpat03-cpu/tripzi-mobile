import {
  users,
  cities,
  destinations,
  restaurants,
  userPreferences,
  itineraries,
  currencyRates,
  translations,
  travelMemories,
  memoryComments,
  memoryLikes,
  type User,
  type UpsertUser,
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
} from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";

// Interface for storage operations
export interface IStorage {
  // User operations (mandatory for Replit Auth)
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;

  // Cities
  getAllCities(): Promise<City[]>;
  getCityById(id: number): Promise<City | undefined>;
  getCityByName(name: string): Promise<City | undefined>;
  createCity(city: InsertCity): Promise<City>;

  // Destinations
  getDestinationsByCity(cityId: number): Promise<Destination[]>;
  getDestinationById(id: number): Promise<Destination | undefined>;
  createDestination(destination: InsertDestination): Promise<Destination>;

  // Restaurants
  getRestaurantsByCity(cityId: number): Promise<Restaurant[]>;
  getRestaurantsByCuisine(cityId: number, cuisine: string): Promise<Restaurant[]>;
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

  // Travel Memories
  getTravelMemoriesByUser(userId: string): Promise<TravelMemory[]>;
  getTravelMemoryById(id: number): Promise<TravelMemory | undefined>;
  createTravelMemory(memory: InsertTravelMemory): Promise<TravelMemory>;
  updateTravelMemory(id: number, memory: Partial<InsertTravelMemory>): Promise<TravelMemory | undefined>;
  deleteTravelMemory(id: number): Promise<boolean>;

  // Memory Comments
  getCommentsByMemory(memoryId: number): Promise<MemoryComment[]>;
  createComment(comment: InsertMemoryComment): Promise<MemoryComment>;

  // Memory Likes
  getLikesByMemory(memoryId: number): Promise<MemoryLike[]>;
  createLike(like: InsertMemoryLike): Promise<MemoryLike>;
  deleteLike(memoryId: number, userId: string): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  // User operations (mandatory for Replit Auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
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

  // Cities
  async getAllCities(): Promise<City[]> {
    return await db.select().from(cities).where(eq(cities.isHidden, false));
  }

  async getCityById(id: number): Promise<City | undefined> {
    const [city] = await db.select().from(cities).where(eq(cities.id, id));
    return city;
  }

  async getCityByName(name: string): Promise<City | undefined> {
    const [city] = await db.select().from(cities).where(eq(cities.name, name));
    return city;
  }

  async createCity(insertCity: InsertCity): Promise<City> {
    const [city] = await db.insert(cities).values(insertCity).returning();
    return city;
  }

  // Destinations
  async getDestinationsByCity(cityId: number): Promise<Destination[]> {
    return await db.select().from(destinations).where(eq(destinations.cityId, cityId));
  }

  async getDestinationById(id: number): Promise<Destination | undefined> {
    const [destination] = await db.select().from(destinations).where(eq(destinations.id, id));
    return destination;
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
    return await db.select().from(restaurants).where(eq(restaurants.cityId, cityId));
  }

  async getRestaurantById(id: number): Promise<Restaurant | undefined> {
    const [restaurant] = await db.select().from(restaurants).where(eq(restaurants.id, id));
    return restaurant;
  }

  async createRestaurant(insertRestaurant: InsertRestaurant): Promise<Restaurant> {
    const [restaurant] = await db.insert(restaurants).values(insertRestaurant).returning();
    return restaurant;
  }

  // User Preferences
  async getUserPreferences(userId: string): Promise<UserPreferences | undefined> {
    const [preferences] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId));
    return preferences;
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
    return await db.select().from(itineraries)
      .where(eq(itineraries.userId, userId))
      .orderBy(desc(itineraries.createdAt));
  }

  async getItineraryById(id: number): Promise<Itinerary | undefined> {
    const [itinerary] = await db.select().from(itineraries).where(eq(itineraries.id, id));
    return itinerary;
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
    return updated;
  }

  // Simplified methods for basic functionality
  async getCurrencyRate(baseCurrency: string, targetCurrency: string): Promise<CurrencyRate | undefined> {
    return undefined; // Placeholder for now
  }

  async createOrUpdateCurrencyRate(insertRate: InsertCurrencyRate): Promise<CurrencyRate> {
    const [rate] = await db.insert(currencyRates).values(insertRate).returning();
    return rate;
  }

  async getTranslation(sourceText: string, sourceLang: string, targetLang: string): Promise<Translation | undefined> {
    return undefined; // Placeholder for now
  }

  async createTranslation(insertTranslation: InsertTranslation): Promise<Translation> {
    const [translation] = await db.insert(translations).values(insertTranslation).returning();
    return translation;
  }

  // Travel Memories
  async getTravelMemoriesByUser(userId: string): Promise<TravelMemory[]> {
    return await db.select().from(travelMemories)
      .where(eq(travelMemories.userId, userId))
      .orderBy(desc(travelMemories.visitDate));
  }

  async getTravelMemoryById(id: number): Promise<TravelMemory | undefined> {
    const [memory] = await db.select().from(travelMemories).where(eq(travelMemories.id, id));
    return memory;
  }

  async createTravelMemory(insertMemory: InsertTravelMemory): Promise<TravelMemory> {
    const [memory] = await db.insert(travelMemories).values(insertMemory).returning();
    return memory;
  }

  async updateTravelMemory(id: number, updateData: Partial<InsertTravelMemory>): Promise<TravelMemory | undefined> {
    const [updated] = await db
      .update(travelMemories)
      .set({ ...updateData, updatedAt: new Date() })
      .where(eq(travelMemories.id, id))
      .returning();
    return updated;
  }

  async deleteTravelMemory(id: number): Promise<boolean> {
    const result = await db.delete(travelMemories).where(eq(travelMemories.id, id));
    return (result.rowCount ?? 0) > 0;
  }

  // Memory Comments
  async getCommentsByMemory(memoryId: number): Promise<MemoryComment[]> {
    return await db.select().from(memoryComments)
      .where(eq(memoryComments.memoryId, memoryId))
      .orderBy(desc(memoryComments.createdAt));
  }

  async createComment(insertComment: InsertMemoryComment): Promise<MemoryComment> {
    const [comment] = await db.insert(memoryComments).values(insertComment).returning();
    return comment;
  }

  // Memory Likes
  async getLikesByMemory(memoryId: number): Promise<MemoryLike[]> {
    return await db.select().from(memoryLikes).where(eq(memoryLikes.memoryId, memoryId));
  }

  async createLike(insertLike: InsertMemoryLike): Promise<MemoryLike> {
    const [like] = await db.insert(memoryLikes).values(insertLike).returning();
    return like;
  }

  async deleteLike(memoryId: number, userId: string): Promise<boolean> {
    const result = await db.delete(memoryLikes)
      .where(eq(memoryLikes.memoryId, memoryId));
    return (result.rowCount ?? 0) > 0;
  }
}

export const storage = new DatabaseStorage();