import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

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

export interface SubscriptionStatus {
  plan: string;
  status: string;
  startDate: string;
  endDate: string;
  limits: SubscriptionLimits;
  aiMessagesRemaining: number;
}

export function useSubscription() {
  const queryClient = useQueryClient();

  const { data: subscription, isLoading } = useQuery({
    queryKey: ["/api/auth/subscription"],
    retry: false,
  });

  const { data: limits } = useQuery({
    queryKey: ["/api/auth/subscription/limits"],
    retry: false,
  });

  const upgradeMutation = useMutation({
    mutationFn: async (plan: string) => {
      return await apiRequest("/api/auth/subscription/upgrade", {
        method: "POST",
        body: JSON.stringify({ plan }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/subscription"] });
      queryClient.invalidateQueries({ queryKey: ["/api/auth/subscription/limits"] });
    },
  });

  const canUseFeature = (feature: keyof SubscriptionLimits): boolean => {
    return limits?.[feature] || false;
  };

  const hasMessagesRemaining = (): boolean => {
    if (!subscription) return true; // Allow for non-authenticated users
    return subscription.aiMessagesRemaining > 0 || subscription.aiMessagesRemaining === -1;
  };

  const getMessagesRemaining = (): number => {
    if (!subscription) return 5; // Default free limit
    return subscription.aiMessagesRemaining;
  };

  const isFreePlan = (): boolean => {
    return !subscription || subscription.plan === "explorer";
  };

  const isPremiumPlan = (): boolean => {
    return subscription?.plan === "traveler";
  };

  const isProPlan = (): boolean => {
    return subscription?.plan === "pro";
  };

  return {
    subscription,
    limits,
    isLoading,
    upgradeMutation,
    canUseFeature,
    hasMessagesRemaining,
    getMessagesRemaining,
    isFreePlan,
    isPremiumPlan,
    isProPlan,
  };
}