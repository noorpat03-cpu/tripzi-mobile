/**
 * Rachel Learning Service
 * 
 * Enables Rachel AI to learn from user interactions and remember preferences
 * across sessions. This creates a personalized, context-aware travel companion.
 * 
 * Key capabilities:
 * - Store explicit user statements ("I prefer window seats")
 * - Infer preferences from booking patterns (always books Delta)
 * - Track corrections ("Actually, I'm vegetarian, not vegan")
 * - Build confidence over time through validation
 * - Provide learned context for personalized responses
 */

import { db } from "./db";
import { rachelLearnings, rachelConversations, userPreferences, travelBookings } from "@shared/schema";
import { eq, and, desc, gte, sql } from "drizzle-orm";
import type { RachelLearning, InsertRachelLearning, RachelConversation, InsertRachelConversation } from "@shared/schema";

// Learning categories and their common patterns
// EXPANDED: More flexible patterns to capture natural language variations
const LEARNING_PATTERNS = {
  travel_preference: [
    // Seat preferences - multiple phrasings
    { pattern: /\b(?:i\s+)?(?:prefer|like|love|want|need|always\s+(?:get|take|book)|usually\s+(?:get|take|book)|tend\s+to\s+(?:get|take|book))\s+(?:the\s+|a\s+)?(window|aisle|middle)\s*(?:seat)?/i, key: 'seat_preference' },
    { pattern: /\b(window|aisle|middle)\s+(?:seat\s+)?(?:is\s+)?(?:my\s+)?(?:preference|favorite|go-to)/i, key: 'seat_preference' },
    { pattern: /\bgive\s+me\s+(?:the\s+|a\s+)?(window|aisle|middle)/i, key: 'seat_preference' },
    
    // Airline preferences - expanded
    { pattern: /\b(?:i\s+)?(?:prefer|like|love|fly|always\s+fly|usually\s+fly|tend\s+to\s+fly|book\s+with|use)\s+(?:with\s+)?(delta|united|american|southwest|jetblue|alaska|spirit|frontier|british\s+airways?|lufthansa|emirates|qatar|singapore|air\s+france|klm)/i, key: 'airline_preference' },
    { pattern: /\b(?:my\s+)?(?:go-to|favorite|preferred)\s+airline\s+is\s+(delta|united|american|southwest|jetblue|alaska|spirit|frontier)/i, key: 'airline_preference' },
    { pattern: /\b(delta|united|american|southwest|jetblue|alaska)\s+(?:is\s+)?(?:my\s+)?(?:preferred|favorite|go-to)/i, key: 'airline_preference' },
    
    // Flight time preferences - expanded
    { pattern: /\b(?:i\s+)?(?:prefer|like|take|book|fly|tend\s+to\s+(?:take|book|fly))\s+(?:the\s+)?(morning|early|afternoon|evening|late|red-eye|overnight|first\s+flight|last\s+flight)\s*(?:flights?)?/i, key: 'flight_time_preference' },
    { pattern: /\b(?:i\s+)?(?:hate|avoid|don't\s+like|never\s+take)\s+(?:the\s+)?(morning|early|afternoon|evening|late|red-eye|overnight)\s*(?:flights?)?/i, key: 'flight_time_avoidance' },
    
    // Cabin preferences - expanded
    { pattern: /\b(?:i\s+)?(?:prefer|like|book|fly|always\s+(?:book|fly)|usually\s+(?:book|fly))\s+(?:in\s+)?(extra\s+legroom|business|first\s+class|economy|premium\s+economy|basic\s+economy|comfort\s+plus)/i, key: 'cabin_preference' },
    
    // Luggage preferences - expanded
    { pattern: /\b(?:i\s+)?(?:always|usually|prefer\s+to|like\s+to|tend\s+to)\s+(?:just\s+)?(check\s+(?:a\s+)?bag|carry[- ]on\s+only|travel\s+light|pack\s+light)/i, key: 'luggage_preference' },
    { pattern: /\bi\s+(?:never|don't)\s+check\s+(?:bags?|luggage)/i, key: 'luggage_preference', value: 'carry-on only' },
  ],
  dietary: [
    // Dietary restrictions - expanded
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(vegetarian|vegan|pescatarian|gluten[- ]free|dairy[- ]free|kosher|halal|keto|paleo)/i, key: 'dietary_restriction' },
    { pattern: /\b(?:i\s+)?(?:eat|follow)\s+(?:a\s+)?(vegetarian|vegan|pescatarian|gluten[- ]free|dairy[- ]free|kosher|halal|keto|paleo)\s+(?:diet)?/i, key: 'dietary_restriction' },
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:allergic|have\s+(?:an?\s+)?allergy)\s+to\s+([\w\s,]+?)(?:\.|,|$)/i, key: 'food_allergy' },
    { pattern: /\b(?:i\s+)?(?:can't|cannot|don't)\s+eat\s+([\w\s,]+?)(?:\.|,|$)/i, key: 'food_restriction' },
    { pattern: /\b(?:i\s+)?(?:love|prefer|enjoy|like)\s+(spicy|mild|local|street|authentic|fine\s+dining)\s+food/i, key: 'food_preference' },
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:a\s+)?foodie/i, key: 'food_preference', value: 'adventurous eater' },
  ],
  accommodation: [
    // Hotel chain preferences - expanded
    { pattern: /\b(?:i\s+)?(?:prefer|like|love|stay\s+at|usually\s+stay\s+at|always\s+stay\s+at|book\s+with)\s+(?:the\s+)?(hilton|marriott|hyatt|ihg|wyndham|airbnb|vrbo|hostel|boutique\s+hotels?|luxury\s+hotels?|budget\s+hotels?)/i, key: 'accommodation_preference' },
    { pattern: /\b(hilton|marriott|hyatt|airbnb)\s+(?:is\s+)?(?:my\s+)?(?:go-to|favorite|preferred)/i, key: 'accommodation_preference' },
    
    // Room preferences - expanded
    { pattern: /\b(?:i\s+)?(?:prefer|like|need|always\s+get|usually\s+get)\s+(?:a\s+)?(king|queen|two\s+(?:double\s+)?beds?|suite|room\s+with\s+(?:a\s+)?view|ocean\s+view|balcony)/i, key: 'room_preference' },
    
    // Amenity preferences - expanded
    { pattern: /\b(?:i\s+)?(?:need|want|prefer|like|must\s+have)\s+(?:a\s+)?(gym|pool|breakfast|free\s+breakfast|late\s+checkout|early\s+check-in|spa|wifi|parking)/i, key: 'amenity_preference' },
  ],
  activity: [
    // Activity preferences - expanded
    { pattern: /\b(?:i\s+)?(?:love|enjoy|prefer|like|into)\s+(hiking|museums?|beaches?|nightlife|shopping|adventure|relaxation|sightseeing|photography|art|history|architecture|nature|wildlife|food\s+tours?)/i, key: 'activity_preference' },
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:a\s+)?(beach\s+person|city\s+person|mountain\s+person|outdoors?y|adventurous|foodie)/i, key: 'activity_preference' },
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:an?\s+)?(early\s+bird|night\s+owl|morning\s+person|not\s+a\s+morning\s+person)/i, key: 'schedule_preference' },
    { pattern: /\b(?:i\s+)?(?:prefer|like)\s+(guided\s+tours?|self[- ]guided|private\s+tours?|group\s+tours?|solo\s+exploration)/i, key: 'tour_preference' },
  ],
  companion: [
    // Travel companion - expanded
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:traveling|going|flying)\s+(?:with\s+)?(?:my\s+)?(wife|husband|partner|spouse|kids?|children|family|friends?|colleagues?|girlfriend|boyfriend|fiancee?)/i, key: 'travel_companion' },
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:traveling|going|flying)\s+(alone|solo|by\s+myself)/i, key: 'travel_companion' },
    { pattern: /\b(?:this\s+is\s+)?(?:a\s+)?(solo\s+trip|couples?\s+trip|family\s+trip|group\s+trip|business\s+trip|work\s+trip)/i, key: 'trip_type' },
    { pattern: /\b(?:my\s+)?(?:wife|husband|partner|kid|child|daughter|son)\s+is\s+(\d+)\s*(?:years?\s+old)?/i, key: 'companion_age' },
    { pattern: /\b(?:i\s+)?(?:have|travel\s+with)\s+(?:a\s+)?(\d+)[- ]year[- ]old/i, key: 'companion_age' },
    { pattern: /\b(?:we\s+)?need\s+(wheelchair|accessibility|special\s+assistance|mobility\s+assistance)/i, key: 'accessibility_need' },
  ],
  health: [
    // Health concerns - expanded
    { pattern: /\b(?:i\s+)?(?:have|get|suffer\s+from|deal\s+with)\s+(motion\s+sickness|jet\s+lag|mobility\s+issues?|anxiety|claustrophobia)/i, key: 'health_concern' },
    { pattern: /\b(?:i\s+)?need\s+(?:to\s+)?(?:take|bring|carry)\s+(?:my\s+)?(medication|insulin|medicine|meds)/i, key: 'medication_need' },
  ],
  budget: [
    // Budget preferences - expanded
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:on\s+)?(?:a\s+)?(tight|limited|flexible|generous|unlimited)\s+budget/i, key: 'budget_level' },
    { pattern: /\b(?:i\s+)?(?:want\s+to|like\s+to|prefer\s+to)\s+(splurge\s+on|save\s+on|spend\s+more\s+on|spend\s+less\s+on)\s+(food|accommodation|experiences|flights|hotels?)/i, key: 'spending_priority' },
    { pattern: /\b(?:budget|price)\s+(?:is\s+)?(?:not\s+)?(?:a\s+)?(?:concern|issue|problem)/i, key: 'budget_level' },
    { pattern: /\b(?:i(?:'m|\s+am)\s+)?(?:looking\s+for|want)\s+(budget|cheap|affordable|mid-range|luxury|upscale)/i, key: 'budget_level' },
  ],
  communication_style: [
    // Communication preferences - expanded
    { pattern: /\b(?:please\s+)?(?:keep\s+it|be|make\s+it)\s+(brief|concise|short|detailed|thorough)/i, key: 'response_length_preference' },
    { pattern: /\b(?:i\s+)?(?:prefer|like|want)\s+(bullet\s+points?|lists?|paragraphs?|short\s+answers?|detailed\s+answers?)/i, key: 'format_preference' },
    { pattern: /\b(?:don't|please\s+don't|stop)\s+(?:send(?:ing)?|spam(?:ming)?)\s+(?:me\s+)?(?:too\s+many\s+)?(?:notifications?|messages?|emails?)/i, key: 'notification_preference', value: 'minimal' },
    { pattern: /\b(?:i\s+)?(?:want|like)\s+(?:more|frequent)\s+(?:notifications?|updates?)/i, key: 'notification_preference', value: 'frequent' },
  ],
  feedback: [
    // Feedback/corrections - these help identify when user is correcting Rachel
    { pattern: /\b(?:no|actually|not\s+quite),?\s+(?:i\s+)?(?:prefer|meant|want|like)/i, key: 'correction_detected' },
    { pattern: /\b(?:that's\s+)?(?:wrong|incorrect|not\s+right|not\s+what\s+i\s+(?:meant|said))/i, key: 'correction_detected' },
  ],
};

// Confidence boost values
const CONFIDENCE_BOOSTS = {
  explicit_statement: 0.3,      // User directly stated something
  booking_pattern: 0.15,        // Inferred from behavior
  conversation_inference: 0.1,  // Inferred from context
  correction: 0.4,              // User corrected Rachel - very reliable
  feedback: 0.25,               // Direct feedback about suggestions
  preference_setting: 0.35,     // Set in preferences UI
  validation: 0.1,              // Each time the preference is validated
};

export class RachelLearningService {
  /**
   * Record a new learning or update existing one
   */
  static async recordLearning(learning: InsertRachelLearning): Promise<RachelLearning> {
    console.log(`[Rachel Learning] Recording: ${learning.category}/${learning.key} = ${learning.value} (confidence: ${learning.confidence})`);
    
    // Check if this learning already exists
    const existing = await db.query.rachelLearnings.findFirst({
      where: and(
        eq(rachelLearnings.userId, learning.userId),
        eq(rachelLearnings.category, learning.category),
        eq(rachelLearnings.key, learning.key)
      )
    });

    if (existing) {
      // Update existing learning
      const newConfidence = Math.min(1.0, existing.confidence + (learning.confidence * 0.3));
      
      if (existing.value === learning.value) {
        // Same value - increase confidence (validation)
        const [updated] = await db.update(rachelLearnings)
          .set({
            confidence: newConfidence,
            validationCount: existing.validationCount + 1,
            lastValidated: new Date(),
          })
          .where(eq(rachelLearnings.id, existing.id))
          .returning();
        
        console.log(`[Rachel Learning] Validated: ${learning.key} (confidence now ${newConfidence.toFixed(2)})`);
        return updated;
      } else {
        // Different value - this is a correction
        const [updated] = await db.update(rachelLearnings)
          .set({
            value: learning.value,
            confidence: learning.source === 'correction' ? 0.9 : 0.6, // Corrections are highly reliable
            source: learning.source || 'correction',
            context: learning.context,
            contradictionCount: existing.contradictionCount + 1,
            lastValidated: new Date(),
          })
          .where(eq(rachelLearnings.id, existing.id))
          .returning();
        
        console.log(`[Rachel Learning] Updated (correction): ${learning.key} = ${learning.value}`);
        return updated;
      }
    }

    // Create new learning
    const [inserted] = await db.insert(rachelLearnings)
      .values(learning)
      .returning();
    
    console.log(`[Rachel Learning] New learning recorded: ${learning.key} = ${learning.value}`);
    return inserted;
  }

  /**
   * Extract learnings from a user message
   * Uses expanded regex patterns to capture natural language variations
   */
  static extractLearningsFromMessage(
    userId: string,
    message: string,
    tripId?: number
  ): InsertRachelLearning[] {
    const learnings: InsertRachelLearning[] = [];
    
    // First, check if this message contains a correction
    const isCorrection = LEARNING_PATTERNS.feedback?.some(
      ({ pattern }) => pattern.test(message)
    ) || false;

    for (const [category, patterns] of Object.entries(LEARNING_PATTERNS)) {
      // Skip the feedback category - it's just for detection
      if (category === 'feedback') continue;
      
      for (const patternDef of patterns) {
        const { pattern, key, value: staticValue } = patternDef as { pattern: RegExp; key: string; value?: string };
        const match = message.match(pattern);
        if (match) {
          // Use static value from pattern definition if provided, otherwise use captured group
          const extractedValue = staticValue || match[1] || match[0];
          
          learnings.push({
            userId,
            category: category as InsertRachelLearning['category'],
            key,
            value: extractedValue.toLowerCase().trim(),
            confidence: isCorrection ? CONFIDENCE_BOOSTS.correction : CONFIDENCE_BOOSTS.explicit_statement,
            source: isCorrection ? 'correction' : 'explicit_statement',
            context: message.substring(0, 200),
            tripId: tripId || null,
          });
        }
      }
    }

    return learnings;
  }

  /**
   * Get all active learnings for a user
   */
  static async getUserLearnings(userId: string): Promise<RachelLearning[]> {
    return db.query.rachelLearnings.findMany({
      where: and(
        eq(rachelLearnings.userId, userId),
        eq(rachelLearnings.isActive, true),
        gte(rachelLearnings.confidence, 0.3) // Only return reasonably confident learnings
      ),
      orderBy: [desc(rachelLearnings.confidence), desc(rachelLearnings.validationCount)],
    });
  }

  /**
   * Get learnings by category
   */
  static async getLearningsByCategory(
    userId: string,
    category: InsertRachelLearning['category']
  ): Promise<RachelLearning[]> {
    return db.query.rachelLearnings.findMany({
      where: and(
        eq(rachelLearnings.userId, userId),
        eq(rachelLearnings.category, category),
        eq(rachelLearnings.isActive, true)
      ),
      orderBy: [desc(rachelLearnings.confidence)],
    });
  }

  /**
   * Generate a context string of learnings for inclusion in AI prompts
   */
  static async generateLearningContext(userId: string): Promise<string> {
    const learnings = await this.getUserLearnings(userId);
    
    if (learnings.length === 0) {
      return '';
    }

    // Group learnings by category
    const grouped = learnings.reduce((acc, l) => {
      if (!acc[l.category]) acc[l.category] = [];
      acc[l.category].push(l);
      return acc;
    }, {} as Record<string, RachelLearning[]>);

    // Generate readable context
    let context = "\n<user_learned_preferences>\nBased on past interactions, I've learned the following about this user:\n\n";

    const categoryLabels: Record<string, string> = {
      travel_preference: 'Travel Preferences',
      dietary: 'Dietary Needs',
      accommodation: 'Accommodation Preferences',
      activity: 'Activity Preferences',
      companion: 'Travel Companions',
      health: 'Health Considerations',
      budget: 'Budget & Spending',
      communication_style: 'Communication Preferences',
      scheduling: 'Scheduling Preferences',
      destination: 'Destination Preferences',
      packing: 'Packing Habits',
      feedback: 'Past Feedback',
      other: 'Other Preferences',
    };

    for (const [category, items] of Object.entries(grouped)) {
      const label = categoryLabels[category] || category;
      context += `**${label}:**\n`;
      for (const item of items) {
        const confidenceLabel = item.confidence >= 0.8 ? '✓' : item.confidence >= 0.5 ? '~' : '?';
        context += `  ${confidenceLabel} ${item.key.replace(/_/g, ' ')}: ${item.value}\n`;
      }
      context += '\n';
    }

    context += "Use these preferences to personalize your responses. If any seem outdated or contradicted, ask for clarification.\n</user_learned_preferences>";

    return context;
  }

  /**
   * Record a conversation message and extract learnings
   */
  static async recordConversation(
    userId: string,
    role: 'user' | 'rachel',
    message: string,
    tripId?: number,
    sessionId?: string
  ): Promise<RachelConversation> {
    let extractedInsights: Array<{ category: string; key: string; value: string; confidence: number }> | null = null;

    // Only extract learnings from user messages
    if (role === 'user') {
      const learnings = this.extractLearningsFromMessage(userId, message, tripId);
      
      if (learnings.length > 0) {
        // Record each learning
        for (const learning of learnings) {
          await this.recordLearning(learning);
        }
        
        extractedInsights = learnings.map(l => ({
          category: l.category,
          key: l.key,
          value: l.value,
          confidence: l.confidence,
        }));

        console.log(`[Rachel Learning] Extracted ${learnings.length} insights from user message`);
      }
    }

    // Record the conversation
    const [conversation] = await db.insert(rachelConversations)
      .values({
        userId,
        tripId: tripId || null,
        role,
        message,
        extractedInsights,
        sessionId,
      })
      .returning();

    return conversation;
  }

  /**
   * Get recent conversation history for context
   */
  static async getRecentConversations(
    userId: string,
    limit: number = 10
  ): Promise<RachelConversation[]> {
    return db.query.rachelConversations.findMany({
      where: eq(rachelConversations.userId, userId),
      orderBy: [desc(rachelConversations.createdAt)],
      limit,
    });
  }

  /**
   * Learn from booking patterns
   * Called after each booking is added to identify patterns
   */
  static async learnFromBookings(userId: string): Promise<void> {
    console.log(`[Rachel Learning] Analyzing booking patterns for user ${userId}`);

    // Get user's bookings
    const bookings = await db.query.travelBookings.findMany({
      where: eq(travelBookings.userId, userId),
      orderBy: [desc(travelBookings.createdAt)],
      limit: 50, // Look at last 50 bookings
    });

    if (bookings.length < 3) {
      console.log(`[Rachel Learning] Not enough bookings to identify patterns`);
      return;
    }

    // Analyze flight bookings
    const flights = bookings.filter(b => b.type === 'flight');
    if (flights.length >= 3) {
      // Airline preference
      const airlines: Record<string, number> = {};
      for (const flight of flights) {
        const airline = flight.confirmationNumber?.split(' ')[0] || 
                       (flight.details as any)?.airline ||
                       flight.title?.split(' ')[0];
        if (airline) {
          airlines[airline] = (airlines[airline] || 0) + 1;
        }
      }

      const topAirline = Object.entries(airlines)
        .sort((a, b) => b[1] - a[1])[0];
      
      if (topAirline && topAirline[1] >= 3) {
        await this.recordLearning({
          userId,
          category: 'travel_preference',
          key: 'frequent_airline',
          value: topAirline[0],
          confidence: Math.min(0.8, 0.3 + (topAirline[1] * 0.1)),
          source: 'booking_pattern',
          context: `Booked ${topAirline[0]} ${topAirline[1]} times in recent history`,
        });
      }
    }

    // Analyze hotel bookings
    const hotels = bookings.filter(b => b.type === 'hotel');
    if (hotels.length >= 2) {
      // Hotel chain preference
      const chains: Record<string, number> = {};
      for (const hotel of hotels) {
        const hotelName = hotel.title?.toLowerCase() || '';
        const chainKeywords = ['hilton', 'marriott', 'hyatt', 'ihg', 'wyndham', 'airbnb', 'vrbo'];
        for (const chain of chainKeywords) {
          if (hotelName.includes(chain)) {
            chains[chain] = (chains[chain] || 0) + 1;
            break;
          }
        }
      }

      const topChain = Object.entries(chains)
        .sort((a, b) => b[1] - a[1])[0];
      
      if (topChain && topChain[1] >= 2) {
        await this.recordLearning({
          userId,
          category: 'accommodation',
          key: 'preferred_hotel_chain',
          value: topChain[0],
          confidence: Math.min(0.7, 0.2 + (topChain[1] * 0.15)),
          source: 'booking_pattern',
          context: `Stayed at ${topChain[0]} ${topChain[1]} times`,
        });
      }
    }

    console.log(`[Rachel Learning] Booking pattern analysis complete`);
  }

  /**
   * Sync learnings from user preferences table
   */
  static async syncFromUserPreferences(userId: string): Promise<void> {
    const prefs = await db.query.userPreferences.findFirst({
      where: eq(userPreferences.userId, userId)
    });

    if (!prefs) return;

    const prefsToSync = [
      { category: 'travel_preference', key: 'travel_style', value: prefs.travelStyle },
      { category: 'budget', key: 'budget_level', value: prefs.budgetPreference },
      { category: 'accommodation', key: 'accommodation_style', value: prefs.accommodationStyle },
      { category: 'dietary', key: 'dining_preference', value: prefs.diningPreference },
      { category: 'companion', key: 'group_preference', value: prefs.groupPreference },
      { category: 'activity', key: 'travel_pace', value: prefs.travelPace },
      { category: 'scheduling', key: 'planning_style', value: prefs.planningStyle },
    ] as const;

    for (const pref of prefsToSync) {
      if (pref.value) {
        await this.recordLearning({
          userId,
          category: pref.category as InsertRachelLearning['category'],
          key: pref.key,
          value: pref.value,
          confidence: CONFIDENCE_BOOSTS.preference_setting,
          source: 'preference_setting',
          context: 'Synced from user preferences',
        });
      }
    }

    // Sync activity interests as individual learnings
    if (prefs.activityInterests && prefs.activityInterests.length > 0) {
      for (const interest of prefs.activityInterests) {
        await this.recordLearning({
          userId,
          category: 'activity',
          key: 'interest',
          value: interest,
          confidence: CONFIDENCE_BOOSTS.preference_setting,
          source: 'preference_setting',
          context: 'Synced from activity interests',
        });
      }
    }

    console.log(`[Rachel Learning] Synced preferences for user ${userId}`);
  }

  /**
   * Record positive/negative feedback about Rachel's suggestion
   */
  static async recordFeedback(
    userId: string,
    context: string,
    isPositive: boolean,
    feedbackDetail?: string
  ): Promise<void> {
    await this.recordLearning({
      userId,
      category: 'feedback',
      key: isPositive ? 'liked_suggestion' : 'disliked_suggestion',
      value: feedbackDetail || context.substring(0, 100),
      confidence: isPositive ? 0.7 : 0.8, // Negative feedback is very reliable
      source: 'feedback',
      context: context.substring(0, 200),
    });
  }

  /**
   * Deactivate a learning (user explicitly said it's no longer relevant)
   */
  static async deactivateLearning(learningId: number): Promise<void> {
    await db.update(rachelLearnings)
      .set({ isActive: false })
      .where(eq(rachelLearnings.id, learningId));
    
    console.log(`[Rachel Learning] Deactivated learning ${learningId}`);
  }

  /**
   * Get learning statistics for a user
   */
  static async getLearningStats(userId: string): Promise<{
    totalLearnings: number;
    byCategory: Record<string, number>;
    averageConfidence: number;
    mostConfidentLearning: RachelLearning | null;
  }> {
    const learnings = await this.getUserLearnings(userId);
    
    const byCategory = learnings.reduce((acc, l) => {
      acc[l.category] = (acc[l.category] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    const avgConfidence = learnings.length > 0
      ? learnings.reduce((sum, l) => sum + l.confidence, 0) / learnings.length
      : 0;

    return {
      totalLearnings: learnings.length,
      byCategory,
      averageConfidence: avgConfidence,
      mostConfidentLearning: learnings[0] || null,
    };
  }
}

export default RachelLearningService;
