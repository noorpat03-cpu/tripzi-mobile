import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { z } from "zod";
import { insertUserPreferencesSchema, insertItinerarySchema } from "@shared/schema";
import { fetchDestinationsForCity, fetchRestaurantsForCity } from "./places-api";

export async function registerRoutes(app: Express): Promise<Server> {
  // Cities
  app.get("/api/cities", async (req, res) => {
    try {
      const cities = await storage.getAllCities();
      res.json(cities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch cities" });
    }
  });

  app.get("/api/cities/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const city = await storage.getCityById(id);
      if (!city) {
        return res.status(404).json({ message: "City not found" });
      }
      res.json(city);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch city" });
    }
  });

  // Destinations
  app.get("/api/destinations/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      
      // First check if we have cached destinations
      let destinations = await storage.getDestinationsByCity(cityId);
      
      if (destinations.length === 0) {
        // Get city info to fetch from Google Places API
        const city = await storage.getCityById(cityId);
        if (!city) {
          return res.status(404).json({ message: "City not found" });
        }

        // Fetch and store authentic destinations from Google Places API
        const newDestinations = await fetchDestinationsForCity(city.name, cityId);
        
        // Store destinations in database
        for (const destination of newDestinations) {
          await storage.createDestination(destination);
        }
        
        destinations = await storage.getDestinationsByCity(cityId);
      }
      
      res.json(destinations);
    } catch (error) {
      console.error('Destinations API error:', error);
      res.status(500).json({ message: "Failed to fetch destinations" });
    }
  });

  // Restaurants
  app.get("/api/restaurants/:cityId", async (req, res) => {
    try {
      const cityId = parseInt(req.params.cityId);
      
      // Get city info to fetch from Google Places API
      const city = await storage.getCityById(cityId);
      if (!city) {
        return res.status(404).json({ message: "City not found" });
      }

      // Fetch authentic restaurants from Google Places API
      const restaurants = await fetchRestaurantsForCity(city.name, cityId);
      res.json(restaurants);
    } catch (error) {
      console.error('Restaurants API error:', error);
      res.status(500).json({ message: "Failed to fetch restaurants" });
    }
  });

  // User Preferences
  app.get("/api/user/preferences", async (req, res) => {
    try {
      const userId = req.sessionID || "anonymous";
      const preferences = await storage.getUserPreferences(userId);
      res.json(preferences);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user preferences" });
    }
  });

  app.post("/api/user/preferences", async (req, res) => {
    try {
      const userId = req.sessionID || "anonymous";
      const validatedData = insertUserPreferencesSchema.parse({
        ...req.body,
        userId
      });
      
      const preferences = await storage.createOrUpdateUserPreferences(validatedData);
      res.json(preferences);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update user preferences" });
    }
  });

  // Currency Conversion
  app.get("/api/currency/convert", async (req, res) => {
    try {
      const { from, to, amount } = req.query;
      
      if (!from || !to || !amount) {
        return res.status(400).json({ message: "Missing required parameters: from, to, amount" });
      }

      const amountNum = parseFloat(amount as string);
      if (isNaN(amountNum)) {
        return res.status(400).json({ message: "Invalid amount" });
      }

      // Fetch real exchange rates from exchangerate-api.com (free tier)
      const apiUrl = `https://api.exchangerate-api.com/v4/latest/${from}`;
      
      try {
        const response = await fetch(apiUrl);
        const data = await response.json();
        
        if (!data.rates || !data.rates[to as string]) {
          return res.status(404).json({ message: "Currency not supported" });
        }
        
        const rate = data.rates[to as string];
        const convertedAmount = amountNum * rate;
        
        // Cache the rate in database for future use
        await storage.createOrUpdateCurrencyRate({
          baseCurrency: from as string,
          targetCurrency: to as string,
          rate: rate
        });
        
        res.json({
          from: from as string,
          to: to as string,
          amount: amountNum,
          convertedAmount,
          rate: rate,
          updatedAt: new Date().toISOString()
        });
      } catch (fetchError) {
        // Fallback to cached rate if API fails
        const cachedRate = await storage.getCurrencyRate(from as string, to as string);
        if (cachedRate) {
          const convertedAmount = amountNum * cachedRate.rate;
          res.json({
            from: from as string,
            to: to as string,
            amount: amountNum,
            convertedAmount,
            rate: cachedRate.rate,
            updatedAt: cachedRate.updatedAt
          });
        } else {
          return res.status(503).json({ message: "Currency conversion service temporarily unavailable" });
        }
      }
    } catch (error) {
      console.error('Currency conversion error:', error);
      res.status(500).json({ message: "Failed to convert currency" });
    }
  });

  // Translation
  app.post("/api/translate", async (req, res) => {
    try {
      const { text, sourceLang, targetLang } = req.body;
      
      if (!text || !sourceLang || !targetLang) {
        return res.status(400).json({ message: "Missing required fields: text, sourceLang, targetLang" });
      }

      // Check if translation already exists in cache
      let translation = await storage.getTranslation(text, sourceLang, targetLang);
      
      if (!translation) {
        // Use Google Translate API for real translation
        const apiKey = process.env.GOOGLE_TRANSLATE_API_KEY;
        if (!apiKey) {
          return res.status(503).json({ message: "Translation service not configured" });
        }

        try {
          const translateUrl = `https://translation.googleapis.com/language/translate/v2?key=${apiKey}`;
          const response = await fetch(translateUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              q: text,
              source: sourceLang,
              target: targetLang,
              format: 'text'
            })
          });

          const data = await response.json();
          console.log('Google Translate API response:', data);
          
          if (!response.ok) {
            console.error('Google Translate API error:', data);
            throw new Error(`API error: ${data.error?.message || 'Unknown error'}`);
          }

          const translatedText = data.data.translations[0].translatedText;

          // Cache the translation
          translation = await storage.createTranslation({
            sourceText: text,
            sourceLang,
            targetLang,
            translatedText
          });

          res.json({
            sourceText: text,
            translatedText,
            sourceLang,
            targetLang
          });
        } catch (fetchError) {
          console.error('Translation API error:', fetchError);
          // Fallback to basic translations for common phrases
          const basicTranslations: Record<string, Record<string, string>> = {
            "hello": { "ja": "こんにちは", "es": "hola", "fr": "bonjour", "de": "hallo", "ar": "مرحبا" },
            "thank you": { "ja": "ありがとう", "es": "gracias", "fr": "merci", "de": "danke", "ar": "شكرا" },
            "how much does this cost?": { "ja": "これはいくらですか？", "es": "¿cuánto cuesta esto?", "fr": "combien ça coûte?", "de": "was kostet das?", "ar": "كم سعر هذا؟" },
            "excuse me": { "ja": "すみません", "es": "disculpe", "fr": "excusez-moi", "de": "entschuldigung", "ar": "المعذرة" },
            "where is the bathroom?": { "ja": "トイレはどこですか？", "es": "¿dónde está el baño?", "fr": "où sont les toilettes?", "de": "wo ist die toilette?", "ar": "أين دورة المياه؟" }
          };

          const translatedText = basicTranslations[text.toLowerCase()]?.[targetLang] || `[Translation not available: ${text}]`;
          
          translation = await storage.createTranslation({
            sourceText: text,
            sourceLang,
            targetLang,
            translatedText
          });

          res.json({
            sourceText: text,
            translatedText,
            sourceLang,
            targetLang
          });
        }
      } else {
        // Use cached translation
        res.json({
          sourceText: text,
          translatedText: translation.translatedText,
          sourceLang,
          targetLang
        });
      }
    } catch (error) {
      console.error('Translation error:', error);
      res.status(500).json({ message: "Failed to translate text" });
    }
  });

  // Itineraries
  app.get("/api/itineraries", async (req, res) => {
    try {
      const userId = req.sessionID || "anonymous";
      const itineraries = await storage.getItinerariesByUser(userId);
      res.json(itineraries);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch itineraries" });
    }
  });

  app.post("/api/itineraries", async (req, res) => {
    try {
      const userId = req.sessionID || "anonymous";
      const validatedData = insertItinerarySchema.parse({
        ...req.body,
        userId
      });
      
      const itinerary = await storage.createItinerary(validatedData);
      res.json(itinerary);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to create itinerary" });
    }
  });

  app.put("/api/itineraries/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const validatedData = insertItinerarySchema.partial().parse(req.body);
      
      const itinerary = await storage.updateItinerary(id, validatedData);
      if (!itinerary) {
        return res.status(404).json({ message: "Itinerary not found" });
      }
      
      res.json(itinerary);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid data", errors: error.errors });
      }
      res.status(500).json({ message: "Failed to update itinerary" });
    }
  });

  // AI Recommendations (mock)
  app.get("/api/recommendations/:countryId", async (req, res) => {
    try {
      const countryId = parseInt(req.params.countryId);
      const userId = req.sessionID || "anonymous";
      
      // Mock AI recommendations based on user preferences and destination data
      const destinations = await storage.getDestinationsByCountry(countryId);
      const restaurants = await storage.getRestaurantsByCountry(countryId);
      const userPrefs = await storage.getUserPreferences(userId);
      
      const recommendations = {
        personalizedTips: [
          "Based on your interests, visit teamLab Borderless for digital art experiences",
          "Weather alert: Rain expected tomorrow - indoor activities recommended",
          "Perfect timing for cherry blossom season - visit Ueno Park"
        ],
        topPicks: destinations.slice(0, 3),
        recommendedRestaurants: restaurants.slice(0, 3),
        hiddenGems: destinations.slice(-2)
      };
      
      res.json(recommendations);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate recommendations" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
