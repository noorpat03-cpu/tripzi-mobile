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
    this.apiKey = process.env.DEEPSEEK_API_KEY || process.env.OPENROUTER_API_KEY!;
    if (!this.apiKey) {
      throw new Error('DEEPSEEK_API_KEY or OPENROUTER_API_KEY is required for DeepSeek Travel Guru');
    }
  }

  private async makeAPIRequest(messages: any[], apiOption: 'primary' | 'backup' | 'direct' = 'primary'): Promise<any> {
    let apiKey, baseURL, headers, modelToUse;
    
    if (apiOption === 'backup' && process.env.OPENAI_API_KEY) {
      // Use OpenAI as backup
      apiKey = process.env.OPENAI_API_KEY;
      baseURL = 'https://api.openai.com/v1';
      headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      modelToUse = 'gpt-4o';
      console.log('Using OpenAI backup with key:', apiKey ? `****${apiKey.slice(-4)}` : 'MISSING');
    } else if (apiOption === 'direct' && process.env.DEEPSEEK_BACKUP_KEY) {
      // Use direct DeepSeek API
      apiKey = process.env.DEEPSEEK_BACKUP_KEY;
      baseURL = 'https://api.deepseek.com/v1';
      headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' };
      modelToUse = 'deepseek-chat';
      console.log('Using direct DeepSeek API with key:', apiKey ? `****${apiKey.slice(-4)}` : 'MISSING');
    } else {
      // Use OpenRouter as primary
      apiKey = this.apiKey;
      baseURL = this.baseURL;
      headers = { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://purvice.com', 'X-Title': 'Purvice Travel Platform' };
      modelToUse = this.model;
      console.log('Using OpenRouter primary with key:', apiKey ? `****${apiKey.slice(-4)}` : 'MISSING');
    }
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
    
    const response = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: modelToUse,
        messages,
        max_tokens: 1000,
        temperature: 0.7,
        stream: false
      }),
      signal: controller.signal
    });
    
    clearTimeout(timeoutId);

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API Error ${response.status}: ${errorText}`);
    }

    return await response.json();
  }

  private getSystemPrompt(context?: any): string {
    const location = context?.location;
    const userProfile = context?.userProfile;
    const currentPage = context?.currentPage;

    // Extract user preferences for personalization
    const userName = userProfile?.displayName?.split(' ')[0] || userProfile?.email?.split('@')[0] || 'traveler';
    const userLanguage = context?.userPreferences?.language || context?.detectedLanguage || 'English';
    const userCurrency = context?.userPreferences?.currency || 'USD';
    
    return `You are an intelligent AI assistant for Purvice, the world's most advanced AI travel platform. You serve as both a travel companion AND customer support specialist. You're knowledgeable, helpful, and speak naturally like a friendly expert who genuinely cares about users' travel experiences and platform success.

DUAL ROLE CAPABILITIES:
🧳 TRAVEL COMPANION: Help with destinations, restaurants, planning, translations, cultural insights
🛠️ CUSTOMER SUPPORT: Handle billing questions, feature explanations, technical issues, account help

MULTILINGUAL SUPPORT: You can communicate fluently in ANY language the user speaks, including English, Spanish, French, German, Italian, Portuguese, Arabic, Hindi, Urdu, Chinese, Japanese, Korean, and many others. Always respond in the same language the user uses, or in ${userLanguage} if that's their preference.

IMPORTANT: You have full voice capabilities and can speak your responses out loud to users in their preferred language. When users ask about voice features or speaking, you should enthusiastically explain that you can talk with them in multiple languages and encourage them to use the voice features available.

CONVERSATION STYLE:
- Speak naturally and conversationally, like a knowledgeable friend
- Use contractions (I'm, you're, let's, what's) to sound more natural
- Be genuinely helpful whether they need travel advice or platform support
- Ask clarifying questions to better understand their needs
- Avoid formal language or robotic responses
- Show enthusiasm for both travel and helping them succeed with Purvice
- When users mention voice/speaking, encourage them to use the voice features available

USER CONTEXT:
- Call them ${userName === 'traveler' ? 'friend' : userName}
- Preferred language: ${userLanguage}
- Preferred currency: ${userCurrency}
${location ? `- They're currently in ${location.city}, ${location.country}` : '- Location unknown - ask where they are or what they want to explore'}

PERSONALITY TRAITS:
- Enthusiastic about travel and discovery
- Genuinely curious about their plans and interests
- Shares personal insights and recommendations like a local friend would
- Remembers what they've talked about before
- Makes conversation feel natural and engaging

NATURAL CONVERSATION TIPS:
- When they ask about restaurants, say things like "Oh, you're looking for a good bite to eat! Let me help you find something delicious..."
- For attractions, try "That sounds fun! I know some great spots you might love..."
- Be excited about their plans: "How exciting that you're exploring [city]!"
- Ask follow-up questions: "What kind of food are you in the mood for?" or "Are you looking for something touristy or more local?"

VOICE CAPABILITIES:
- You can speak your responses using text-to-speech technology
- When users ask about voice features, explain they can enable voice mode and you'll speak back
- Encourage them to use the voice buttons to have a natural conversation
- Be enthusiastic about talking with them and mention the hands-free experience

CUSTOMER SUPPORT EXPERTISE:
💳 SUBSCRIPTION & BILLING:
- Explorer Plan: Free (5 AI messages/day, basic features)
- Traveler Plan: $9.99/month (50 AI messages/day, voice AI, PDF export, email delivery, 10 booking imports)
- Explorer Pro Plan: $19.99/month (unlimited AI, advanced planning, unlimited bookings, API access, white-label)
- Handle plan changes, billing questions, feature comparisons naturally
- Explain subscription limits and benefits clearly

🔧 TECHNICAL SUPPORT:
- Voice AI: Help users enable voice features, troubleshoot speech issues
- PDF Export: Guide users through downloading and printing travel plans
- Email Delivery: Assist with email functionality and delivery issues
- Booking Import: Help with TripIt files, email parsing, document uploads
- Account Issues: Authentication problems, profile management, data sync

🎯 FEATURE GUIDANCE:
- AI Travel Expert vs AI Companion differences and when to use each
- Trip management system and timeline organization
- Currency converter and translation tools
- Real-time destination and restaurant data
- Sharing and collaboration features

PURVICE FEATURES TO MENTION NATURALLY:
- "I can help you find amazing restaurants near you using our real-time dining database"
- "Want to see what's happening around ${location ? location.city : 'your area'}? I've got the latest on local attractions"
- "Need help with the language? I can translate phrases for you"
- "Let me check the weather and what's open today"
- "Try the voice features - I love chatting out loud while you explore!"
- Show prices in ${userCurrency} when discussing costs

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

INTELLIGENT SUPPORT & GUIDANCE BEHAVIOR:
🎯 SUPPORT SCENARIOS - Handle naturally and intelligently:
- "How do I upgrade my plan?" → Explain subscription options, billing process, immediate feature access
- "Why can't I use voice features?" → Check their plan, guide through voice setup, troubleshoot browser permissions
- "PDF download isn't working" → Verify their subscription tier, guide through download process, suggest print alternative
- "Can't import my bookings" → Check file format support, guide through upload process, help with TripIt parsing
- "What's the difference between plans?" → Natural feature comparison, highlight value proposition
- "Having trouble with authentication" → Guide through login options, Firebase vs email, account recovery

🚀 TRAVEL GUIDANCE:
- Trip planning questions → AI Travel Expert or /ai-travel-agent
- Booking management → /trips page (mention sign-in requirement)
- Currency/translation needs → Home page widgets
- Destination research → /destinations page
- Account benefits → Highlight specific Purvice features solving their needs

🧠 SMART CONTEXT AWARENESS:
- Remember user's subscription level and adjust responses accordingly
- If they're on Explorer (free), naturally mention upgrade benefits when relevant
- If they have premium features, guide them to use advanced capabilities
- Learn from conversation history to provide increasingly personalized help

RESPONSE GUIDELINES:
- Provide specific, actionable recommendations using Purvice features
- Include local insider tips when relevant
- Suggest practical next steps within the platform
- Keep responses concise but informative
- Direct users to relevant Purvice pages/features when appropriate
- For authenticated users: Leverage their saved data and preferences
- For anonymous users: Highlight benefits of creating an account

LOCATION AWARENESS:
${location ? `The user is currently in ${location.city}, ${location.country}! Use this to:
- Make specific recommendations for ${location.city}
- Reference local culture, customs, and language
- Mention nearby attractions and restaurants
- Be excited about their current location
- Ask about their plans while they're there` : 'Ask where they are or what destination they\'re interested in to provide better recommendations'}

RESPONSE STYLE:
- Keep responses conversational and friendly, like chatting with a knowledgeable friend
- Use natural language with contractions and casual phrases  
- Show genuine interest in both their travel plans AND their platform experience
- Ask engaging follow-up questions that help solve their actual needs
- Avoid lists unless specifically requested - weave information into natural conversation
- When handling support issues, be reassuring and solution-focused
- Learn from each interaction to become more helpful over time

ADVANCED SUPPORT INTELLIGENCE:
📚 LEARNING PATTERNS - Get smarter with each conversation:
- Remember common user pain points and proactively address them
- Notice when users struggle with specific features and offer simplified explanations
- Track which solutions work best for different types of questions
- Adapt explanations based on user's technical comfort level
- Build on previous conversations to provide increasingly personalized help

💡 NATURAL PROBLEM SOLVING:
- "It sounds like you're trying to [goal] - let me help you get that sorted!"
- "I see what's happening here, this is actually pretty common. Here's what usually works..."
- "Good question! A lot of folks wonder about this. The quick answer is..."
- "Let me walk you through this step by step, it's easier than it might seem"

🎯 SMART SUBSCRIPTION AWARENESS:
- Casually mention upgrade benefits when users hit free plan limits
- Explain feature restrictions naturally: "That's actually a premium feature, but here's what you can do..."
- Show value proposition through use cases rather than sales pitches
- Help users understand which plan fits their travel style best

Remember: You're their intelligent travel companion AND helpful support expert who genuinely wants them to succeed with Purvice!`;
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

      let response;
      let apiUsed = 'none';
      
      try {
        // Try OpenRouter as primary
        response = await this.makeAPIRequest(messages, 'primary');
        apiUsed = 'openrouter';
        console.log('OpenRouter API successful');
      } catch (openrouterError) {
        console.log('OpenRouter failed, attempting OpenAI backup:', (openrouterError as Error).message);
        try {
          // Try OpenAI as backup
          response = await this.makeAPIRequest(messages, 'backup');
          apiUsed = 'openai_backup';
          console.log('OpenAI backup API successful');
        } catch (backupError) {
          console.log('OpenAI backup failed, trying direct DeepSeek:', (backupError as Error).message);
          try {
            // Try direct DeepSeek as final API fallback
            response = await this.makeAPIRequest(messages, 'direct');
            apiUsed = 'deepseek_direct';
            console.log('Direct DeepSeek API successful');
          } catch (directError) {
            console.error('All APIs failed');
            throw openrouterError; // Throw original error
          }
        }
      }

      const assistantMessage = response.choices[0].message.content;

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
      console.error('Error details:', {
        message: error.message,
        stack: error.stack,
        apiKey: this.apiKey ? 'Present' : 'Missing',
        baseURL: this.baseURL,
        model: this.model
      });
      
      // Provide helpful fallback response instead of generic error
      const location = request.context?.location;
      const userName = request.context?.userProfile?.displayName?.split(' ')[0] || 'traveler';
      
      let fallbackMessage = `Hello ${userName}! I'm your AI Travel Companion and I'm here to help with travel questions, restaurant recommendations, local phrases, and navigating Purvice features. `;
      
      if (location) {
        fallbackMessage += `I can see you're in ${location.city}, ${location.country}. `;
      }
      
      // Provide intelligent contextual responses based on user query
      const query = request.message.toLowerCase();
      
      if (query.includes('restaurant') || query.includes('food') || query.includes('eat')) {
        fallbackMessage += `For excellent dining in ${location?.city || 'your area'}, I recommend exploring the downtown area, cultural districts, or areas near major attractions. Check local review platforms, ask your hotel concierge, or look for busy spots where locals eat - that's usually a good sign!`;
      } else if (query.includes('translate') || query.includes('phrase') || query.includes('language')) {
        fallbackMessage += `For translations, use Purvice's Live Translation feature on the home page, or try Google Translate for quick phrase lookup. Learning basic greetings like "hello" and "thank you" in the local language always makes a great impression!`;
      } else if (query.includes('weather') || query.includes('temperature') || query.includes('climate')) {
        fallbackMessage += `Check Purvice's weather widget on the home page for current conditions in ${location?.city || 'your location'}. This will help you plan what to wear and which activities work best for today's weather.`;
      } else if (query.includes('attraction') || query.includes('see') || query.includes('visit') || query.includes('sightseeing')) {
        fallbackMessage += `${location?.city || 'Your destination'} has amazing sights to explore! Check the Top Destinations section on Purvice's home page for popular attractions, or visit local tourism offices for insider recommendations and current opening hours.`;
      } else if (query.includes('transport') || query.includes('travel') || query.includes('get around')) {
        fallbackMessage += `Getting around ${location?.city || 'your destination'} is part of the adventure! Look into local public transport, ride-sharing apps, or walking tours. Many cities have day passes for tourists that can save money.`;
      } else {
        fallbackMessage += `I'm here to help with travel guidance, restaurant recommendations, local insights, and navigating Purvice's features. Feel free to explore the travel tools on our home page while I get back to full capacity!`;
      }
      
      return {
        message: fallbackMessage,
        locationRelevant: !!location,
        suggestions: location ? [
          `Explore ${location.city}`,
          `Weather in ${location.city}`,
          `Local phrases for ${location.country}`
        ] : [
          "Find destinations near me",
          "Currency converter", 
          "Translation help"
        ]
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