import { storage } from "./storage";

export interface SubscriptionLimits {
  aiMessagesPerDay: number;
  canUseVoiceAI: boolean;
  canExportPDF: boolean;
  canEmailItineraries: boolean;
  canShareItineraries: boolean;
  canImportBookings: boolean;
  maxBookingImports: number;
  canUseAdvancedAI: boolean;
  hasAPIAccess: boolean;
  hasPrioritySupport: boolean;
}

export const PLAN_LIMITS: Record<string, SubscriptionLimits> = {
  explorer: {
    aiMessagesPerDay: 5,
    canUseVoiceAI: false,
    canExportPDF: false,
    canEmailItineraries: false,
    canShareItineraries: false,
    canImportBookings: false,
    maxBookingImports: 0,
    canUseAdvancedAI: false,
    hasAPIAccess: false,
    hasPrioritySupport: false,
  },
  traveler: {
    aiMessagesPerDay: 50,
    canUseVoiceAI: true,
    canExportPDF: true,
    canEmailItineraries: true,
    canShareItineraries: true,
    canImportBookings: true,
    maxBookingImports: 10,
    canUseAdvancedAI: false,
    hasAPIAccess: false,
    hasPrioritySupport: true,
  },
  pro: {
    aiMessagesPerDay: -1, // unlimited
    canUseVoiceAI: true,
    canExportPDF: true,
    canEmailItineraries: true,
    canShareItineraries: true,
    canImportBookings: true,
    maxBookingImports: -1, // unlimited
    canUseAdvancedAI: true,
    hasAPIAccess: true,
    hasPrioritySupport: true,
  },
};

export class SubscriptionService {
  async getUserLimits(userId: string): Promise<SubscriptionLimits> {
    const user = await storage.getUser(userId);
    if (!user) {
      return PLAN_LIMITS.explorer; // Default to free plan
    }

    // Check if subscription is expired
    if (user.subscriptionEndDate && new Date() > user.subscriptionEndDate) {
      // Update user to free plan if subscription expired
      await storage.updateUserSubscription(userId, {
        subscriptionPlan: "explorer",
        subscriptionStatus: "expired",
      });
      return PLAN_LIMITS.explorer;
    }

    return PLAN_LIMITS[user.subscriptionPlan] || PLAN_LIMITS.explorer;
  }

  async canUseAIMessage(userId: string): Promise<{ allowed: boolean; remainingMessages?: number }> {
    // Unlimited AI for Noor Patel (permanent exception)
    if (userId === 'nTmdQdCIK8TfrfGzVG2dg9u3U7C3') {
      return { allowed: true };
    }
    
    const user = await storage.getUser(userId);
    if (!user) {
      return { allowed: false };
    }

    const limits = await this.getUserLimits(userId);
    
    // Check if unlimited (pro plan)
    if (limits.aiMessagesPerDay === -1) {
      return { allowed: true };
    }

    // Reset daily counter if needed
    const today = new Date().toDateString();
    const lastResetDate = user.lastMessageResetDate?.toDateString();
    
    if (lastResetDate !== today) {
      await storage.resetDailyAIMessages(userId);
      return { 
        allowed: true, 
        remainingMessages: limits.aiMessagesPerDay - 1 
      };
    }

    // Check if user has remaining messages
    const remaining = limits.aiMessagesPerDay - user.aiMessagesUsedToday;
    if (remaining > 0) {
      await storage.incrementAIMessages(userId);
      return { 
        allowed: true, 
        remainingMessages: remaining - 1 
      };
    }

    return { allowed: false, remainingMessages: 0 };
  }

  async canAccessFeature(userId: string, feature: keyof SubscriptionLimits): Promise<boolean> {
    const limits = await this.getUserLimits(userId);
    return Boolean(limits[feature]);
  }

  async upgradePlan(userId: string, newPlan: string): Promise<boolean> {
    if (!PLAN_LIMITS[newPlan]) {
      return false;
    }

    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1); // 1 month subscription

    await storage.updateUserSubscription(userId, {
      subscriptionPlan: newPlan,
      subscriptionStatus: "active",
      subscriptionStartDate: new Date(),
      subscriptionEndDate: endDate,
    });

    return true;
  }

  async getSubscriptionStatus(userId: string) {
    const user = await storage.getUser(userId);
    if (!user) {
      return null;
    }

    const limits = await this.getUserLimits(userId);
    const remaining = user.aiMessagesUsedToday ? 
      (limits.aiMessagesPerDay === -1 ? -1 : limits.aiMessagesPerDay - user.aiMessagesUsedToday) : 
      limits.aiMessagesPerDay;

    return {
      plan: user.subscriptionPlan,
      status: user.subscriptionStatus,
      startDate: user.subscriptionStartDate,
      endDate: user.subscriptionEndDate,
      limits,
      aiMessagesRemaining: remaining,
    };
  }
}

export const subscriptionService = new SubscriptionService();