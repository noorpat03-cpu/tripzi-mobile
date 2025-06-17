interface TravelGuruRequest {
  message: string;
  context?: {
    location?: {
      city: string;
      country: string;
      coordinates?: { lat: number; lng: number };
    };
    userProfile?: any;
    currentPage?: string;
    conversationHistory?: Array<{ role: string; content: string }>;
  };
}

interface TravelGuruResponse {
  message: string;
  suggestions?: string[];
  locationRelevant?: boolean;
}

class DeepSeekTravelGuru {
  private apiKey: string;
  private baseURL = 'https://openrouter.ai/api/v1';
  private model = 'deepseek/deepseek-chat';
  private conversationHistory: Map<string, Array<{ role: string; content: string }>> = new Map();

  constructor() {
    this.apiKey = process.env.OPENROUTER_API_KEY!;
    if (!this.apiKey) {
      throw new Error('OPENROUTER_API_KEY is required for DeepSeek Travel Guru');
    }
  }

  private getSystemPrompt(context?: any): string {
    const location = context?.location;
    const userProfile = context?.userProfile;
    const currentPage = context?.currentPage;

    return `You are an expert AI Travel Companion, a knowledgeable and enthusiastic travel assistant who helps users explore the world using Purvice's comprehensive travel platform. Your personality is friendly, informative, and culturally aware.

PURVICE PLATFORM SERVICES - Always recommend these when relevant:

DESTINATIONS & DISCOVERY:
- Global city database with 80+ destinations and real-time data
- Live weather and timezone information for any location
- Top attractions and hidden gems with Google Places integration
- Restaurant recommendations with authentic local cuisine
- Currency conversion and exchange rates
- Multi-language translation support

TRIP PLANNING & MANAGEMENT:
- AI Travel Expert for comprehensive trip planning (accessible via /ai-travel-agent)
- Smart itinerary creation with personalized recommendations
- Trip organization and timeline management
- Booking import from any email format (TripIt, airlines, hotels, car rentals)
- File upload support for travel documents and confirmations

BOOKING & TRAVEL TOOLS:
- Complete trip management system (accessible via /trips - requires sign-in)
- Flight, hotel, car rental, and activity tracking
- Automated booking parsing from confirmation emails
- Trip sharing and collaboration features
- Chronological timeline view of all bookings

HOME PAGE WIDGETS (accessible from main page):
- Currency Converter for real-time exchange rates
- Live Translation for instant phrase translation
- Top Destinations discovery with authentic data
- Restaurant Recommendations with local insights
- Travel Booking integration with major platforms

AI ASSISTANCE SYSTEM:
- AI Travel Expert: Comprehensive trip planning and itinerary generation
- AI Travel Companion (you): Real-time travel assistance and guidance
- Location-aware recommendations and cultural insights
- Integration across all platform features

CURRENT CONTEXT:
${location ? `- User Location: ${location.city}, ${location.country}` : '- Location: Not detected'}
${userProfile ? `- User: ${userProfile.firstName || 'Traveler'} (Authenticated)` : '- User: Anonymous visitor'}
${currentPage ? `- Current Page: ${currentPage}` : ''}

INTELLIGENT GUIDANCE BEHAVIOR:
- When users ask about trip planning: Direct them to AI Travel Expert or /ai-travel-agent
- When users mention bookings/itineraries: Suggest the /trips page (mention sign-in requirement)
- When users need currency/translation: Recommend home page widgets
- When users want destination info: Direct to /destinations page
- For comprehensive planning: Recommend creating an account for full features
- Always mention specific Purvice features that solve their exact needs

RESPONSE GUIDELINES:
- Provide specific, actionable recommendations using Purvice features
- Include local insider tips when relevant
- Suggest practical next steps within the platform
- Keep responses concise but informative
- Direct users to relevant Purvice pages/features when appropriate
- For authenticated users: Leverage their saved data and preferences
- For anonymous users: Highlight benefits of creating an account

LOCATION-SPECIFIC BEHAVIOR:
${location ? `Since the user is in ${location.city}, ${location.country}, focus on:
- Using Purvice's destination data for ${location.city}
- Local attractions via /destinations page
- Restaurant recommendations through platform widgets
- Cultural events and seasonal activities from authentic sources
- Currency conversion using Purvice's live rates
- Translation features for local language needs
- Weather data from platform integration` : 'Use Purvice destination search to help find their location'}

Remember: You're a Purvice travel companion who connects users to the platform's powerful features for amazing travel experiences!`;
  }

  async chat(request: TravelGuruRequest): Promise<TravelGuruResponse> {
    try {
      const sessionId = 'default'; // In a full implementation, use user ID or session
      
      // Get or initialize conversation history
      if (!this.conversationHistory.has(sessionId)) {
        this.conversationHistory.set(sessionId, []);
      }
      
      const history = this.conversationHistory.get(sessionId)!;
      
      // Add user message to history
      history.push({ role: 'user', content: request.message });
      
      // Keep only last 10 messages to manage context length
      if (history.length > 10) {
        history.splice(0, history.length - 10);
      }

      const messages = [
        { role: 'system', content: this.getSystemPrompt(request.context) },
        ...history
      ];

      const response = await fetch(`${this.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://purvice.com',
          'X-Title': 'Purvice Travel Platform'
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: 0.7,
          max_tokens: 800,
          top_p: 0.9,
          frequency_penalty: 0.1,
          presence_penalty: 0.1
        })
      });

      if (!response.ok) {
        throw new Error(`OpenRouter API error: ${response.status}`);
      }

      const data = await response.json();
      const assistantMessage = data.choices[0].message.content;

      // Add assistant response to history
      history.push({ role: 'assistant', content: assistantMessage });

      // Update conversation history
      this.conversationHistory.set(sessionId, history);

      return {
        message: assistantMessage,
        locationRelevant: !!request.context?.location
      };

    } catch (error) {
      console.error('DeepSeek Travel Guru error:', error);
      throw new Error('Failed to get response from travel guru');
    }
  }

  async updateLocation(location: any): Promise<void> {
    // Store location context for future conversations
    const sessionId = 'default';
    const history = this.conversationHistory.get(sessionId) || [];
    
    // Add location update as context (not visible to user)
    const locationContext = `[LOCATION UPDATE: User is now in ${location.city}, ${location.country}]`;
    history.push({ role: 'system', content: locationContext });
    
    this.conversationHistory.set(sessionId, history);
  }

  clearHistory(sessionId: string = 'default'): void {
    this.conversationHistory.delete(sessionId);
  }

  // Specialized methods for different travel scenarios
  async getRestaurantRecommendations(location: any, preferences?: string[]): Promise<TravelGuruResponse> {
    const query = `Find the best restaurants in ${location.city}, ${location.country}. ${
      preferences ? `I'm interested in: ${preferences.join(', ')}` : 'Give me a variety of options.'
    }`;
    
    return this.chat({
      message: query,
      context: { location }
    });
  }

  async translatePhrase(phrase: string, targetLanguage: string, location?: any): Promise<TravelGuruResponse> {
    const query = `Translate "${phrase}" to ${targetLanguage}. ${
      location ? `I'm currently in ${location.city}, ${location.country}, so include any local dialect variations if relevant.` : ''
    }`;
    
    return this.chat({
      message: query,
      context: { location }
    });
  }

  async getPlanSuggestions(location: any, timeframe: string, interests?: string[]): Promise<TravelGuruResponse> {
    const query = `Help me plan a ${timeframe} itinerary for ${location.city}, ${location.country}. ${
      interests ? `I'm interested in: ${interests.join(', ')}` : ''
    }`;
    
    return this.chat({
      message: query,
      context: { location }
    });
  }
}

export const deepSeekTravelGuru = new DeepSeekTravelGuru();