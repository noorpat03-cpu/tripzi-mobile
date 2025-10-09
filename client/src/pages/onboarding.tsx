import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Plane,
  Palmtree,
  MapPin,
  Utensils,
  Hotel,
  Wallet,
  Calendar,
  Users,
  Sparkles,
  ArrowRight,
  Check
} from "lucide-react";

const travelStyles = [
  { id: "adventurer", label: "Adventurer", icon: Palmtree, description: "Love outdoor activities and new experiences" },
  { id: "luxury", label: "Luxury Traveler", icon: Sparkles, description: "Prefer premium experiences and comfort" },
  { id: "budget", label: "Budget Explorer", icon: Wallet, description: "Travel smart, spend less, see more" },
  { id: "cultural", label: "Culture Seeker", icon: MapPin, description: "Museums, history, and local culture" },
  { id: "foodie", label: "Foodie", icon: Utensils, description: "Food is the highlight of every trip" },
  { id: "planner", label: "Detailed Planner", icon: Calendar, description: "Everything organized before departure" },
];

const budgetPreferences = [
  { id: "budget", label: "Budget", description: "Under $100/day", emoji: "💰" },
  { id: "moderate", label: "Moderate", description: "$100-300/day", emoji: "💵" },
  { id: "luxury", label: "Luxury", description: "$300-1000/day", emoji: "💎" },
  { id: "no-limit", label: "Sky's the Limit", description: "Best of everything", emoji: "🌟" },
];

const accommodationStyles = [
  { id: "hotels", label: "Hotels", emoji: "🏨" },
  { id: "boutique", label: "Boutique", emoji: "🎨" },
  { id: "hostels", label: "Hostels", emoji: "🛏️" },
  { id: "airbnb", label: "Airbnb", emoji: "🏠" },
  { id: "resorts", label: "Resorts", emoji: "🏝️" },
];

const diningPreferences = [
  { id: "fine-dining", label: "Fine Dining", emoji: "🍽️" },
  { id: "local-authentic", label: "Local & Authentic", emoji: "🍜" },
  { id: "street-food", label: "Street Food", emoji: "🌮" },
  { id: "mix", label: "Mix of Everything", emoji: "🍱" },
];

const activityInterestsOptions = [
  { id: "museums", label: "Museums & Art", emoji: "🎨" },
  { id: "hiking", label: "Hiking & Nature", emoji: "🥾" },
  { id: "nightlife", label: "Nightlife", emoji: "🎉" },
  { id: "shopping", label: "Shopping", emoji: "🛍️" },
  { id: "adventure", label: "Adventure Sports", emoji: "🪂" },
  { id: "beaches", label: "Beaches & Relaxation", emoji: "🏖️" },
  { id: "photography", label: "Photography", emoji: "📸" },
  { id: "wellness", label: "Wellness & Spa", emoji: "🧘" },
];

const travelPaces = [
  { id: "relaxed", label: "Relaxed", description: "1-2 activities per day", emoji: "🌅" },
  { id: "moderate", label: "Moderate", description: "3-4 activities per day", emoji: "🚶" },
  { id: "packed", label: "Packed", description: "See everything!", emoji: "🏃" },
];

export default function Onboarding() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [step, setStep] = useState(1);
  const totalSteps = 5;

  const [preferences, setPreferences] = useState({
    travelStyle: "",
    budgetPreference: "",
    accommodationStyle: "",
    diningPreference: "",
    activityInterests: [] as string[],
    travelPace: "",
  });

  const saveMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest("POST", "/api/preferences", {
        ...data,
        onboardingCompleted: true,
        onboardingStep: totalSteps,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/preferences"] });
      toast({
        title: "Welcome to Tripzi! 🎉",
        description: "Your preferences have been saved. Let's start planning!",
      });
      navigate("/profile");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save preferences. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleNext = () => {
    if (step < totalSteps) {
      setStep(step + 1);
    } else {
      saveMutation.mutate(preferences);
    }
  };

  const handleSkip = () => {
    saveMutation.mutate({ onboardingCompleted: true, onboardingStep: 0 });
  };

  const canProceed = () => {
    switch (step) {
      case 1: return preferences.travelStyle !== "";
      case 2: return preferences.budgetPreference !== "";
      case 3: return preferences.accommodationStyle !== "" && preferences.diningPreference !== "";
      case 4: return preferences.activityInterests.length > 0;
      case 5: return preferences.travelPace !== "";
      default: return false;
    }
  };

  const toggleActivity = (activityId: string) => {
    setPreferences(prev => ({
      ...prev,
      activityInterests: prev.activityInterests.includes(activityId)
        ? prev.activityInterests.filter(id => id !== activityId)
        : [...prev.activityInterests, activityId]
    }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 to-blue-100 dark:from-gray-900 dark:to-gray-800 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl">
        <CardContent className="p-8">
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Plane className="h-6 w-6 text-sky-500" />
                Let's Personalize Your Journey
              </h1>
              <Button variant="ghost" size="sm" onClick={handleSkip} data-testid="button-skip-onboarding">
                Skip for now
              </Button>
            </div>
            <Progress value={(step / totalSteps) * 100} className="h-2" />
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
              Step {step} of {totalSteps}
            </p>
          </div>

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold mb-2">What's your travel style?</h2>
                <p className="text-gray-600 dark:text-gray-400">Choose the one that best describes you</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {travelStyles.map(({ id, label, icon: Icon, description }) => (
                  <button
                    key={id}
                    onClick={() => setPreferences({ ...preferences, travelStyle: id })}
                    className={`p-4 rounded-lg border-2 text-left transition-all ${
                      preferences.travelStyle === id
                        ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                        : "border-gray-200 dark:border-gray-700 hover:border-sky-300"
                    }`}
                    data-testid={`button-style-${id}`}
                  >
                    <Icon className={`h-6 w-6 mb-2 ${preferences.travelStyle === id ? "text-sky-600" : "text-gray-600"}`} />
                    <div className="font-semibold">{label}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">{description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold mb-2">What's your typical travel budget?</h2>
                <p className="text-gray-600 dark:text-gray-400">This helps us recommend the right experiences</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {budgetPreferences.map(({ id, label, description, emoji }) => (
                  <button
                    key={id}
                    onClick={() => setPreferences({ ...preferences, budgetPreference: id })}
                    className={`p-6 rounded-lg border-2 text-left transition-all ${
                      preferences.budgetPreference === id
                        ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                        : "border-gray-200 dark:border-gray-700 hover:border-sky-300"
                    }`}
                    data-testid={`button-budget-${id}`}
                  >
                    <div className="text-3xl mb-2">{emoji}</div>
                    <div className="font-semibold">{label}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">{description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold mb-2">Where do you like to stay & eat?</h2>
                <p className="text-gray-600 dark:text-gray-400">Pick your preferences</p>
              </div>
              
              <div>
                <h3 className="font-semibold mb-3">Accommodation Style</h3>
                <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                  {accommodationStyles.map(({ id, label, emoji }) => (
                    <button
                      key={id}
                      onClick={() => setPreferences({ ...preferences, accommodationStyle: id })}
                      className={`p-4 rounded-lg border-2 text-center transition-all ${
                        preferences.accommodationStyle === id
                          ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                          : "border-gray-200 dark:border-gray-700 hover:border-sky-300"
                      }`}
                      data-testid={`button-accommodation-${id}`}
                    >
                      <div className="text-2xl mb-1">{emoji}</div>
                      <div className="text-sm font-medium">{label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-semibold mb-3">Dining Preference</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {diningPreferences.map(({ id, label, emoji }) => (
                    <button
                      key={id}
                      onClick={() => setPreferences({ ...preferences, diningPreference: id })}
                      className={`p-4 rounded-lg border-2 text-center transition-all ${
                        preferences.diningPreference === id
                          ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                          : "border-gray-200 dark:border-gray-700 hover:border-sky-300"
                      }`}
                      data-testid={`button-dining-${id}`}
                    >
                      <div className="text-2xl mb-1">{emoji}</div>
                      <div className="text-sm font-medium">{label}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold mb-2">What activities interest you?</h2>
                <p className="text-gray-600 dark:text-gray-400">Select all that apply</p>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {activityInterestsOptions.map(({ id, label, emoji }) => (
                  <button
                    key={id}
                    onClick={() => toggleActivity(id)}
                    className={`p-4 rounded-lg border-2 text-center transition-all ${
                      preferences.activityInterests.includes(id)
                        ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                        : "border-gray-200 dark:border-gray-700 hover:border-sky-300"
                    }`}
                    data-testid={`button-activity-${id}`}
                  >
                    {preferences.activityInterests.includes(id) && (
                      <Check className="h-4 w-4 text-sky-600 absolute top-2 right-2" />
                    )}
                    <div className="text-2xl mb-1">{emoji}</div>
                    <div className="text-sm font-medium">{label}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold mb-2">What's your travel pace?</h2>
                <p className="text-gray-600 dark:text-gray-400">How do you like to explore?</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {travelPaces.map(({ id, label, description, emoji }) => (
                  <button
                    key={id}
                    onClick={() => setPreferences({ ...preferences, travelPace: id })}
                    className={`p-6 rounded-lg border-2 text-center transition-all ${
                      preferences.travelPace === id
                        ? "border-sky-500 bg-sky-50 dark:bg-sky-950"
                        : "border-gray-200 dark:border-gray-700 hover:border-sky-300"
                    }`}
                    data-testid={`button-pace-${id}`}
                  >
                    <div className="text-3xl mb-2">{emoji}</div>
                    <div className="font-semibold">{label}</div>
                    <div className="text-sm text-gray-600 dark:text-gray-400">{description}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-between mt-8">
            <Button
              variant="outline"
              onClick={() => setStep(Math.max(1, step - 1))}
              disabled={step === 1}
              data-testid="button-back"
            >
              Back
            </Button>
            <Button
              onClick={handleNext}
              disabled={!canProceed() || saveMutation.isPending}
              className="bg-sky-500 hover:bg-sky-600"
              data-testid="button-next"
            >
              {step === totalSteps ? (
                saveMutation.isPending ? "Saving..." : "Complete"
              ) : (
                <>
                  Next <ArrowRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
