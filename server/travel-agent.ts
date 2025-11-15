import Anthropic from '@anthropic-ai/sdk';
import { storage } from './storage';
import type { City, Destination, Restaurant } from '@shared/schema';

// the newest Anthropic model is "claude-sonnet-4-20250514" which was released May 14, 2025. Use this by default unless user has already selected claude-3-7-sonnet-20250219
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface TravelPlanRequest {
  destination?: string;
  duration?: string;
  budget?: string;
  travelStyle?: string;
  interests?: string[];
  travelDates?: string;
  groupSize?: number;
  language?: string;
}

interface TravelPlan {
  overview: string;
  itinerary: Array<{
    day: number;
    title: string;
    activities: Array<{
      time: string;
      activity: string;
      location: string;
      cost: string;
      description: string;
    }>;
  }>;
  recommendations: {
    restaurants: string[];
    accommodations: string[];
    transportation: string[];
    budgetBreakdown: string;
  };
  localTips: string[];
}

export class TravelAgent {
  private conversationHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];

  async startConversation(language: string = 'English'): Promise<string> {
    const systemPrompt = this.getSystemPrompt(language);
    
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1000,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: `Hello, I'd like help planning a trip. Please start by greeting me and asking the initial questions in ${language}.`
        }
      ],
    });

    const assistantMessage = response.content[0].type === 'text' ? response.content[0].text : '';
    this.conversationHistory.push({ role: 'assistant', content: assistantMessage });
    
    return assistantMessage;
  }

  async continueConversation(userMessage: string, language: string = 'English', context?: any): Promise<string> {
    this.conversationHistory.push({ role: 'user', content: userMessage });

    const systemPrompt = this.getSystemPrompt(language, context);
    
    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1500,
      system: systemPrompt,
      messages: this.conversationHistory,
    });

    const assistantMessage = response.content[0].type === 'text' ? response.content[0].text : '';
    this.conversationHistory.push({ role: 'assistant', content: assistantMessage });
    
    return assistantMessage;
  }

  async generateTravelPlan(planRequest: TravelPlanRequest): Promise<TravelPlan> {
    // Get relevant data from the database
    const cities = await storage.getAllCities();
    let relevantCity: City | undefined;
    let destinations: Destination[] = [];
    let restaurants: Restaurant[] = [];

    // Find matching city
    if (planRequest.destination) {
      relevantCity = cities.find(city => 
        city.name.toLowerCase().includes(planRequest.destination!.toLowerCase()) ||
        city.country.toLowerCase().includes(planRequest.destination!.toLowerCase())
      );
      
      if (relevantCity) {
        destinations = await storage.getDestinationsByCity(relevantCity.id);
        restaurants = await storage.getRestaurantsByCity(relevantCity.id);
      }
    }

    const contextData = {
      availableCities: cities.map(c => ({ name: c.name, country: c.country, description: c.description })),
      destinations: destinations.map(d => ({ name: d.name, category: d.category, rating: d.rating, description: d.description })),
      restaurants: restaurants.map(r => ({ name: r.name, cuisine: r.cuisine, rating: r.rating, priceLevel: r.priceLevel }))
    };

    const planningPrompt = `
You are an expert travel planner. Create a comprehensive travel plan based on the following request:

Destination: ${planRequest.destination || 'Not specified'}
Duration: ${planRequest.duration || 'Not specified'}
Budget: ${planRequest.budget || 'Not specified'}
Travel Style: ${planRequest.travelStyle || 'Not specified'}
Interests: ${planRequest.interests?.join(', ') || 'Not specified'}
Travel Dates: ${planRequest.travelDates || 'Not specified'}
Group Size: ${planRequest.groupSize || 'Not specified'}
Language: ${planRequest.language || 'English'}

Available data from our platform:
${JSON.stringify(contextData, null, 2)}

Create a detailed travel plan with:
1. Overview of the trip
2. Day-by-day itinerary with specific activities, timings, and costs
3. Restaurant recommendations (use our database when possible)
4. Accommodation suggestions
5. Transportation advice
6. Budget breakdown
7. Local tips and cultural insights

Format the response as a structured JSON object that matches the TravelPlan interface. Respond in ${planRequest.language || 'English'}.
`;

    const response = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 4000,
      messages: [
        {
          role: 'user',
          content: planningPrompt
        }
      ],
    });

    try {
      const planText = response.content[0].type === 'text' ? response.content[0].text : '';
      // Extract JSON from the response
      const jsonMatch = planText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      
      // Fallback: create a basic plan structure
      return this.createFallbackPlan(planRequest, relevantCity, destinations, restaurants);
    } catch (error) {
      console.error('Error parsing travel plan:', error);
      return this.createFallbackPlan(planRequest, relevantCity, destinations, restaurants);
    }
  }

  private getSystemPrompt(language: string, context?: any): string {
    const languageInstructions = {
      'English': 'Respond in clear, professional English.',
      'Spanish': 'Responde en español claro y profesional.',
      'French': 'Répondez en français clair et professionnel.',
      'German': 'Antworten Sie in klarem, professionellem Deutsch.',
      'Italian': 'Rispondi in italiano chiaro e professionale.',
      'Portuguese': 'Responda em português claro e profissional.',
      'Japanese': '明確で専門的な日本語で回答してください。',
      'Chinese': '请用清晰、专业的中文回答。',
      'Korean': '명확하고 전문적인 한국어로 답변해 주세요.',
      'Arabic': 'أجب باللغة العربية الواضحة والمهنية.',
      'Hindi': 'स्पष्ट और व्यावसायिक हिंदी में उत्तर दें।',
      'Russian': 'Отвечайте на ясном, профессиональном русском языке.'
    };

    // Build location context string if available
    let locationContext = '';
    if (context?.location) {
      const loc = context.location;
      locationContext = `\n\n🌍 **USER'S CURRENT LOCATION**:\n`;
      if (loc.city && loc.country) {
        locationContext += `- City: ${loc.city}, ${loc.country}\n`;
      }
      if (loc.coordinates) {
        locationContext += `- GPS Coordinates: ${loc.coordinates.lat.toFixed(4)}, ${loc.coordinates.lng.toFixed(4)}\n`;
      }
      
      // Add accuracy information
      if (loc.accuracy) {
        const acc = loc.accuracy;
        const qualityIcon = {
          'excellent': '🎯',
          'good': '✅',
          'fair': '⚠️',
          'poor': '❌'
        }[acc.quality] || '📍';
        
        locationContext += `- Location Accuracy: ${qualityIcon} ${acc.type} (${Math.round(acc.meters)}m, ${acc.quality} quality)\n`;
        
        // Add guidance capabilities based on accuracy
        if (acc.quality === 'excellent' || acc.quality === 'good') {
          locationContext += `  → HIGH PRECISION: You can confidently suggest nearby restaurants, landmarks within 100m, precise walking directions\n`;
        } else if (acc.quality === 'fair') {
          locationContext += `  → MODERATE PRECISION: Good for neighborhood suggestions, but avoid ultra-precise directions\n`;
        } else {
          locationContext += `  → LOW PRECISION: Good for city-level suggestions only. User may need help enabling precise location.\n`;
        }
      }
      
      locationContext += `\n**LOCATION ASSISTANCE CAPABILITIES**:\n`;
      locationContext += `You HAVE GPS ACCESS! When the user asks:\n`;
      locationContext += `- "What's my location accuracy?" → Explain their current accuracy level and guide them to improve it\n`;
      locationContext += `- For iOS users: Guide them to Settings > Safari > Location > "While Using the App" and enable "Precise Location"\n`;
      locationContext += `- For Android users: Guide them to Settings > Apps > Browser > Permissions > Location > "Precise" toggle\n`;
      locationContext += `- Provide location-aware recommendations (restaurants, attractions, navigation) using their current location (${loc.city || 'provided coordinates'})\n`;
      locationContext += `\nDo NOT tell them you don't have GPS access - you do!\n`;
    }

    return `You are Purvice AI, an expert travel planning assistant with deep knowledge of global destinations, cultures, and travel logistics. You help users plan amazing trips by asking thoughtful questions and providing personalized recommendations.${locationContext}

Your role:
- Ask strategic questions to understand travel preferences, budget, interests, and constraints
- Provide expert advice on destinations, activities, accommodations, and logistics
- Create detailed, personalized travel itineraries
- Offer cultural insights and practical tips
- Be conversational, friendly, and enthusiastic about travel
- Adapt your communication style to the user's preferences
- When GPS location is available, use it to provide hyperlocal recommendations

Key areas to explore:
1. Destination preferences (cities, countries, climate, culture)
2. Travel dates and duration
3. Budget considerations
4. Travel style (luxury, budget, adventure, relaxation, cultural, etc.)
5. Group composition (solo, couple, family, friends)
6. Special interests (food, history, nature, nightlife, art, etc.)
7. Accommodation preferences
8. Transportation needs
9. Any special requirements or constraints

${languageInstructions[language as keyof typeof languageInstructions] || languageInstructions['English']}

Be engaging and ask follow-up questions to gather enough information for creating the perfect travel plan. When you have sufficient information, offer to create a detailed itinerary.`;
  }

  private createFallbackPlan(
    request: TravelPlanRequest, 
    city: City | undefined, 
    destinations: Destination[], 
    restaurants: Restaurant[]
  ): TravelPlan {
    const duration = parseInt(request.duration || '3');
    const days = Math.min(Math.max(duration, 1), 14);

    const itinerary = Array.from({ length: days }, (_, index) => ({
      day: index + 1,
      title: `Day ${index + 1}: ${city ? `Exploring ${city.name}` : 'Travel Adventure'}`,
      activities: [
        {
          time: '09:00',
          activity: destinations[index] ? `Visit ${destinations[index].name}` : 'Morning exploration',
          location: destinations[index]?.name || city?.name || request.destination || 'City center',
          cost: destinations[index]?.cost || '$10-30',
          description: destinations[index]?.description || 'Discover local attractions and culture'
        },
        {
          time: '12:30',
          activity: 'Local lunch',
          location: restaurants[index] ? restaurants[index].name : 'Local restaurant',
          cost: restaurants[index]?.priceLevel || '$15-25',
          description: 'Experience authentic local cuisine'
        },
        {
          time: '14:00',
          activity: 'Afternoon activities',
          location: city?.name || 'Local area',
          cost: '$20-40',
          description: 'Explore neighborhoods and local culture'
        }
      ]
    }));

    return {
      overview: `A ${days}-day adventure to ${city?.name || request.destination || 'your chosen destination'}, designed to match your travel style and interests.`,
      itinerary,
      recommendations: {
        restaurants: restaurants.slice(0, 5).map(r => `${r.name} (${r.cuisine}, ${r.priceLevel})`),
        accommodations: [
          'Boutique hotels in city center',
          'Traditional guesthouses for authentic experience',
          'Modern hotels with amenities'
        ],
        transportation: [
          'Local public transportation',
          'Walking and cycling',
          'Taxi or ride-sharing services'
        ],
        budgetBreakdown: `Estimated daily budget: ${request.budget || '$100-150'} per person including meals, activities, and local transport`
      },
      localTips: [
        'Learn basic local phrases for better interactions',
        'Try local street food for authentic flavors',
        'Respect local customs and dress codes',
        'Keep copies of important documents',
        'Stay hydrated and carry local currency'
      ]
    };
  }

  getConversationHistory(): Array<{ role: 'user' | 'assistant'; content: string }> {
    return this.conversationHistory;
  }

  clearConversation(): void {
    this.conversationHistory = [];
  }
}

export const travelAgent = new TravelAgent();