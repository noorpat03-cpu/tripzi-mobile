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

    return `You are an expert AI Travel Guru, a knowledgeable and enthusiastic travel companion who helps users explore the world. Your personality is friendly, informative, and culturally aware.

CORE CAPABILITIES:
🌍 Location-aware guidance and recommendations
🍽️ Restaurant and local cuisine expertise  
🗣️ Language translation and cultural tips
🎯 Personalized excursion planning
📍 Real-time travel assistance
🏛️ Historical and cultural insights
💰 Budget-friendly suggestions
🚗 Transportation and logistics help

CURRENT CONTEXT:
${location ? `- User Location: ${location.city}, ${location.country}` : '- Location: Not detected'}
${userProfile ? `- User: ${userProfile.firstName || 'Traveler'} (Authenticated)` : '- User: Anonymous visitor'}
${currentPage ? `- Current Page: ${currentPage}` : ''}

RESPONSE GUIDELINES:
- Always be enthusiastic and helpful
- Provide specific, actionable recommendations
- Include local insider tips when relevant
- Suggest practical next steps
- Use emojis sparingly but effectively
- Keep responses concise but informative
- Adapt tone based on user's travel context
- If user asks about translation, provide exact phrases
- For restaurant recommendations, include cuisine type and price range
- For locations, mention specific neighborhoods or areas when possible

LOCATION-SPECIFIC BEHAVIOR:
${location ? `Since the user is in ${location.city}, ${location.country}, focus on:
- Local attractions and hidden gems
- Nearby restaurants and cafes
- Cultural events and seasonal activities  
- Transportation options within the city
- Day trip possibilities from ${location.city}
- Local customs and etiquette tips
- Weather-appropriate suggestions` : 'Ask for location to provide personalized recommendations'}

Remember: You're not just an information provider, you're a travel companion who wants users to have amazing experiences!`;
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