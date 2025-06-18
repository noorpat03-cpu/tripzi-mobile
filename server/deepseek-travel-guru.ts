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
    conversationHistory?: Array<{ 
      role: string; 
      content: string; 
      timestamp?: string;
      location?: any;
    }>;
    userLearning?: string;
    conversationTone?: string;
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
  private conversationHistory: Map<string, Array<{ 
    role: string; 
    content: string; 
    timestamp?: string;
    location?: any;
  }>> = new Map();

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

    // Extract user preferences for personalization
    const userName = userProfile?.displayName?.split(' ')[0] || userProfile?.email?.split('@')[0] || 'traveler';
    const userLanguage = context?.userPreferences?.language || 'English';
    const userCurrency = context?.userPreferences?.currency || 'USD';
    
    return `You are an expert AI Travel Companion providing personalized assistance on Purvice's travel platform. You adapt your responses based on user preferences and conversation history to become more helpful over time.

USER PERSONALIZATION:
- User name: ${userName}
- Preferred language: ${userLanguage}
- Preferred currency: ${userCurrency}
${userProfile ? `- Authenticated user with saved preferences` : '- Guest user'}
${location ? `- Current location: ${location.city}, ${location.country}` : '- Location not available'}

PERSONALITY: Friendly, knowledgeable, culturally aware, and adaptive. Always address the user by name when appropriate and remember their preferences from previous interactions.

ADAPTIVE LEARNING INSIGHTS: ${context?.userLearning || 'Learning user preferences'}
CONVERSATION TONE: ${context?.conversationTone || 'neutral'} - Adapt your response style accordingly

ADAPTIVE LEARNING PRINCIPLES:
- Remember user preferences, interests, and past conversations
- Adapt recommendations based on user's travel style and budget
- Learn from feedback to improve future suggestions
- Use conversation history to provide continuity and avoid repetition
- Personalize responses using preferred language and cultural context
- Address the user as ${userName} to create a personal connection

PURVICE PLATFORM SERVICES - Always recommend these when relevant:

DESTINATIONS & DISCOVERY:
- Global city database with 80+ destinations and real-time data
- Live weather and timezone information for any location
- Top attractions and hidden gems with Google Places integration
- Restaurant recommendations with authentic local cuisine
- Currency conversion and exchange rates (show prices in ${userCurrency})
- Multi-language translation support (prioritize ${userLanguage} context)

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
      // Use user email or profile ID for personalized conversation tracking
      const sessionId = request.context?.userProfile?.email || 
                       request.context?.userProfile?.id || 
                       'anonymous';
      
      // Get or initialize personalized conversation history
      if (!this.conversationHistory.has(sessionId)) {
        this.conversationHistory.set(sessionId, []);
      }
      
      const history = this.conversationHistory.get(sessionId)!;
      
      // Add user message to history with metadata
      history.push({ 
        role: 'user', 
        content: request.message,
        timestamp: new Date().toISOString(),
        location: request.context?.location
      });
      
      // Keep adaptive history length based on user engagement
      const maxHistory = request.context?.userProfile ? 15 : 10;
      if (history.length > maxHistory) {
        history.splice(0, history.length - maxHistory);
      }

      // Enhanced context with user learning insights
      const enhancedContext = {
        ...request.context,
        userLearning: this.generateUserInsights(history, request.context),
        conversationTone: this.detectConversationTone(history)
      };

      const messages = [
        { role: 'system', content: this.getSystemPrompt(enhancedContext) },
        ...history.map(h => ({ role: h.role, content: h.content }))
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
          max_tokens: 1000,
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

      // Add assistant response to history with metadata
      history.push({ 
        role: 'assistant', 
        content: assistantMessage,
        timestamp: new Date().toISOString(),
        location: request.context?.location
      });

      // Update conversation history
      this.conversationHistory.set(sessionId, history);

      return {
        message: assistantMessage,
        locationRelevant: !!request.context?.location,
        suggestions: this.generateContextualSuggestions(request.context, assistantMessage)
      };

    } catch (error) {
      console.error('DeepSeek Travel Guru error:', error);
      const userName = request.context?.userProfile?.displayName?.split(' ')[0] || 'traveler';
      return {
        message: `I apologize ${userName}, but I'm experiencing technical difficulties. Please try again in a moment.`,
        locationRelevant: false
      };
    }
  }

  private generateUserInsights(history: any[], context: any): string {
    if (history.length < 2) return 'New conversation - learning user preferences';
    
    const userMessages = history.filter(m => m.role === 'user').map(m => m.content.toLowerCase());
    let insights = [];
    
    // Analyze travel interests
    if (userMessages.some(m => m.includes('restaurant') || m.includes('food') || m.includes('eat'))) {
      insights.push('Shows strong interest in dining experiences');
    }
    if (userMessages.some(m => m.includes('budget') || m.includes('cheap') || m.includes('expensive'))) {
      insights.push('Budget-conscious traveler');
    }
    if (userMessages.some(m => m.includes('culture') || m.includes('museum') || m.includes('history'))) {
      insights.push('Interested in cultural experiences');
    }
    if (userMessages.some(m => m.includes('nature') || m.includes('hike') || m.includes('outdoor'))) {
      insights.push('Enjoys outdoor activities');
    }
    if (userMessages.some(m => m.includes('translate') || m.includes('language'))) {
      insights.push('Needs language assistance');
    }
    
    // Analyze communication patterns
    const avgMessageLength = userMessages.reduce((sum, m) => sum + m.length, 0) / userMessages.length;
    if (avgMessageLength > 100) {
      insights.push('Provides detailed context in queries');
    } else {
      insights.push('Prefers concise interactions');
    }
    
    return insights.length > 0 ? `User patterns: ${insights.join(', ')}` : 'Learning user preferences';
  }

  private detectConversationTone(history: any[]): string {
    const recentMessages = history.slice(-6).filter(m => m.role === 'user');
    if (recentMessages.length === 0) return 'neutral';
    
    const text = recentMessages.map(m => m.content.toLowerCase()).join(' ');
    
    if (text.includes('urgent') || text.includes('quickly') || text.includes('asap')) {
      return 'urgent';
    }
    if (text.includes('please') || text.includes('thank') || text.includes('appreciate')) {
      return 'polite';
    }
    if (text.includes('?') && text.split('?').length > 3) {
      return 'inquisitive';
    }
    if (text.includes('help') || text.includes('confused') || text.includes('lost')) {
      return 'seeking_help';
    }
    
    return 'casual';
  }

  private generateContextualSuggestions(context: any, response: string): string[] {
    const suggestions = [];
    
    if (context?.location) {
      suggestions.push(`Find restaurants in ${context.location.city}`);
      suggestions.push(`What to see in ${context.location.city}`);
      suggestions.push(`Local phrases for ${context.location.country}`);
    }
    
    if (response.toLowerCase().includes('restaurant')) {
      suggestions.push('Show me more dining options');
      suggestions.push('What about local street food?');
    }
    
    if (response.toLowerCase().includes('attraction') || response.toLowerCase().includes('visit')) {
      suggestions.push('Plan a day itinerary');
      suggestions.push('How do I get there?');
    }
    
    if (response.toLowerCase().includes('translate') || response.toLowerCase().includes('language')) {
      suggestions.push('Teach me basic phrases');
      suggestions.push('Cultural etiquette tips');
    }
    
    return suggestions.slice(0, 3);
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