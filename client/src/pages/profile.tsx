import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useVoicePreference } from "@/hooks/useVoicePreference";
import { TripziHeader } from "@/components/tripzi-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Loader2, User, Compass, DollarSign, Hotel, UtensilsCrossed, MapPin, Calendar, Users, Globe, CalendarClock, Bot, Bell, MapPinned, Mail, Volume2, X, Camera, Upload } from "lucide-react";
import { format } from "date-fns";
import type { UserPreferences } from "@shared/schema";
import { COUNTRIES } from "@shared/countries";
import { registerPushNotifications, unregisterPushNotifications } from "@/lib/push-notifications";

const travelStyles = [
  { value: "adventurer", label: "Adventurer", icon: "🏔️", description: "Off the beaten path" },
  { value: "luxury", label: "Luxury Traveler", icon: "✨", description: "Premium experiences" },
  { value: "budget", label: "Budget Explorer", icon: "🎒", description: "Smart spending" },
  { value: "cultural", label: "Culture Seeker", icon: "🏛️", description: "History & heritage" },
  { value: "foodie", label: "Food Enthusiast", icon: "🍜", description: "Culinary journeys" },
  { value: "planner", label: "Detailed Planner", icon: "📋", description: "Everything organized" },
];

const budgetOptions = [
  { value: "budget", label: "Budget-Friendly", icon: "💰", description: "Under $50/day" },
  { value: "midrange", label: "Mid-Range Comfort", icon: "💵", description: "$50-150/day" },
  { value: "luxury", label: "Luxury Experience", icon: "💎", description: "$150+/day" },
  { value: "varies", label: "It Varies", icon: "🎯", description: "Depends on trip" },
];

const accommodationOptions = [
  { value: "hotels", label: "Hotels", icon: "🏨" },
  { value: "hostels", label: "Hostels", icon: "🛏️" },
  { value: "boutique", label: "Boutique Stays", icon: "🌟" },
  { value: "airbnb", label: "Airbnb/Vacation Rentals", icon: "🏡" },
  { value: "varies", label: "Mix & Match", icon: "🔄" },
];

const diningOptions = [
  { value: "street_food", label: "Street Food Adventures", icon: "🌮" },
  { value: "casual", label: "Casual Dining", icon: "🍔" },
  { value: "fine_dining", label: "Fine Dining Experiences", icon: "🍽️" },
  { value: "local", label: "Local Favorites", icon: "🥘" },
  { value: "varies", label: "All Types", icon: "🍴" },
];

const activityOptions = [
  { value: "historical", label: "Historical Sites", icon: "🏛️" },
  { value: "museums", label: "Museums & Galleries", icon: "🖼️" },
  { value: "nature", label: "Nature & Wildlife", icon: "🌿" },
  { value: "adventure", label: "Adventure Sports", icon: "🧗" },
  { value: "beaches", label: "Beaches & Water", icon: "🏖️" },
  { value: "nightlife", label: "Nightlife & Entertainment", icon: "🎭" },
  { value: "shopping", label: "Shopping", icon: "🛍️" },
  { value: "food_tours", label: "Food Tours", icon: "🍜" },
  { value: "wellness", label: "Wellness & Spa", icon: "🧘" },
];

const paceOptions = [
  { value: "slow", label: "Slow & Relaxed", icon: "🐢", description: "Take my time" },
  { value: "moderate", label: "Moderate Pace", icon: "🚶", description: "Balanced schedule" },
  { value: "fast", label: "Fast-Paced", icon: "🏃", description: "See it all" },
];

const planningOptions = [
  { value: "spontaneous", label: "Spontaneous", icon: "🎲", description: "Go with the flow" },
  { value: "flexible", label: "Flexible", icon: "🌊", description: "Loose itinerary" },
  { value: "detailed", label: "Detailed Planner", icon: "📋", description: "Every detail planned" },
];

const groupOptions = [
  { value: "solo", label: "Solo Traveler", icon: "🧳" },
  { value: "couple", label: "Couple/Partner", icon: "💑" },
  { value: "family", label: "Family", icon: "👨‍👩‍👧‍👦" },
  { value: "group", label: "Friends/Group", icon: "👥" },
];

const timezones = [
  { value: "UTC", label: "UTC (Coordinated Universal Time)" },
  { value: "America/New_York", label: "Eastern Time (US & Canada)" },
  { value: "America/Chicago", label: "Central Time (US & Canada)" },
  { value: "America/Denver", label: "Mountain Time (US & Canada)" },
  { value: "America/Los_Angeles", label: "Pacific Time (US & Canada)" },
  { value: "America/Anchorage", label: "Alaska" },
  { value: "Pacific/Honolulu", label: "Hawaii" },
  { value: "Europe/London", label: "London (GMT/BST)" },
  { value: "Europe/Paris", label: "Paris (CET/CEST)" },
  { value: "Europe/Berlin", label: "Berlin (CET/CEST)" },
  { value: "Europe/Rome", label: "Rome (CET/CEST)" },
  { value: "Europe/Madrid", label: "Madrid (CET/CEST)" },
  { value: "Europe/Athens", label: "Athens (EET/EEST)" },
  { value: "Europe/Moscow", label: "Moscow (MSK)" },
  { value: "Asia/Dubai", label: "Dubai (GST)" },
  { value: "Asia/Kolkata", label: "India (IST)" },
  { value: "Asia/Bangkok", label: "Bangkok (ICT)" },
  { value: "Asia/Singapore", label: "Singapore (SGT)" },
  { value: "Asia/Shanghai", label: "China (CST)" },
  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
  { value: "Asia/Seoul", label: "Seoul (KST)" },
  { value: "Australia/Sydney", label: "Sydney (AEDT/AEST)" },
  { value: "Australia/Melbourne", label: "Melbourne (AEDT/AEST)" },
  { value: "Pacific/Auckland", label: "Auckland (NZDT/NZST)" },
  { value: "America/Sao_Paulo", label: "São Paulo (BRT)" },
  { value: "America/Mexico_City", label: "Mexico City (CST)" },
  { value: "America/Toronto", label: "Toronto (EST/EDT)" },
  { value: "Africa/Cairo", label: "Cairo (EET)" },
  { value: "Africa/Johannesburg", label: "Johannesburg (SAST)" },
];

export default function ProfilePage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [isEditing, setIsEditing] = useState(false);
  const [passportExpiryOpen, setPassportExpiryOpen] = useState(false);
  
  // Voice preferences hook
  const voicePreference = useVoicePreference();
  const [voiceFormData, setVoiceFormData] = useState({
    gender: "female" as "male" | "female",
    personality: "calm" as "calm" | "enthusiastic" | "professional" | "warm",
  });
  const [isSavingVoice, setIsSavingVoice] = useState(false);

  const [formData, setFormData] = useState({
    travelStyle: "",
    budgetPreference: "",
    accommodationStyle: "",
    diningPreference: "",
    activityInterests: [] as string[],
    travelPace: "",
    planningStyle: "",
    groupPreference: "",
    passportCountry: "",
    passportExpiryDate: undefined as Date | undefined,
    rachelProactivityLevel: "always_engaged" as "always_engaged" | "moderate" | "stand_down",
    locationTrackingConsent: false,
    pushNotificationsEnabled: true,
    emailNotificationsEnabled: true,
    journeyNotificationsEnabled: true,
    userTimezone: "UTC",
    locationSharingEnabled: false,
    locationSharingMode: "selected_trips" as "all_journeys" | "selected_trips" | "never",
    defaultSharingDuration: "until_end_of_trip" as "1_hour" | "end_of_day" | "until_end_of_trip" | "custom",
    locationAccuracyLevel: "precise" as "precise" | "approximate",
    batteryOptimization: true,
    notifyArriveDeparture: true,
    notifyOffline: true,
  });

  const { data: preferences, isLoading: preferencesLoading } = useQuery<UserPreferences>({
    queryKey: ['/api/preferences'],
    enabled: isAuthenticated,
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      return await apiRequest("POST", "/api/preferences", {
        ...data,
        passportExpiryDate: data.passportExpiryDate ? format(data.passportExpiryDate, "yyyy-MM-dd") : null,
        onboardingCompleted: true,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/preferences'] });
      toast({
        title: "Preferences Updated",
        description: "Your travel preferences have been saved successfully.",
      });
      setIsEditing(false);
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not save your preferences. Please try again.",
        variant: "destructive",
      });
    },
  });

  const [profilePictureUrl, setProfilePictureUrl] = useState(user?.photoURL || "");
  
  const uploadProfilePictureMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('profilePicture', file);
      
      const response = await fetch('/api/user/profile-picture', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${await user?.getIdToken()}`,
        },
        body: formData
      });
      
      if (!response.ok) throw new Error('Upload failed');
      return await response.json();
    },
    onSuccess: (data) => {
      setProfilePictureUrl(data.profileImageUrl);
      toast({
        title: "Profile Picture Updated",
        description: "Your profile picture has been saved successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Upload Failed",
        description: "Could not upload profile picture. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleProfilePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast({
          title: "File Too Large",
          description: "Please select an image smaller than 5MB.",
          variant: "destructive",
        });
        return;
      }
      uploadProfilePictureMutation.mutate(file);
    }
  };

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate("/auth");
    }
  }, [authLoading, isAuthenticated, navigate]);

  useEffect(() => {
    if (preferences) {
      setFormData({
        travelStyle: preferences.travelStyle || "",
        budgetPreference: preferences.budgetPreference || "",
        accommodationStyle: preferences.accommodationStyle || "",
        diningPreference: preferences.diningPreference || "",
        activityInterests: preferences.activityInterests || [],
        travelPace: preferences.travelPace || "",
        planningStyle: preferences.planningStyle || "",
        groupPreference: preferences.groupPreference || "",
        passportCountry: preferences.passportCountry || "",
        passportExpiryDate: preferences.passportExpiryDate ? new Date(`${preferences.passportExpiryDate}T00:00:00`) : undefined,
        rachelProactivityLevel: preferences.rachelProactivityLevel || "always_engaged",
        locationTrackingConsent: preferences.locationTrackingConsent ?? false,
        pushNotificationsEnabled: preferences.pushNotificationsEnabled ?? true,
        emailNotificationsEnabled: preferences.emailNotificationsEnabled ?? true,
        journeyNotificationsEnabled: preferences.journeyNotificationsEnabled ?? true,
        userTimezone: preferences.userTimezone || "UTC",
        locationSharingEnabled: preferences.locationSharingEnabled ?? false,
        locationSharingMode: (preferences.locationSharingMode as any) || "selected_trips",
        defaultSharingDuration: (preferences.defaultSharingDuration as any) || "until_end_of_trip",
        locationAccuracyLevel: (preferences.locationAccuracyLevel as any) || "precise",
        batteryOptimization: preferences.batteryOptimization ?? true,
        notifyArriveDeparture: preferences.notifyArriveDeparture ?? true,
        notifyOffline: preferences.notifyOffline ?? true,
      });
    }
  }, [preferences]);

  // Sync voice form data with voice preference hook
  useEffect(() => {
    if (!voicePreference.isLoading) {
      setVoiceFormData({
        gender: voicePreference.gender,
        personality: voicePreference.personality,
      });
    }
  }, [voicePreference.gender, voicePreference.personality, voicePreference.isLoading]);

  const handleActivityToggle = (value: string) => {
    setFormData(prev => ({
      ...prev,
      activityInterests: prev.activityInterests.includes(value)
        ? prev.activityInterests.filter(v => v !== value)
        : [...prev.activityInterests, value]
    }));
  };

  const handleSubmit = () => {
    updatePreferencesMutation.mutate(formData);
  };

  const handleSaveVoicePreferences = async () => {
    setIsSavingVoice(true);
    try {
      // Update the hook's session state first
      voicePreference.setSessionGender(voiceFormData.gender);
      voicePreference.setSessionPersonality(voiceFormData.personality);
      
      // Save to profile
      await voicePreference.saveToProfile();
      
      toast({
        title: "Voice Preferences Saved",
        description: "Your voice preferences have been saved to your profile.",
      });
    } catch (error) {
      toast({
        title: "Save Failed",
        description: "Could not save voice preferences. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingVoice(false);
    }
  };

  if (authLoading || preferencesLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        <TripziHeader />
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  const hasPreferences = preferences?.onboardingCompleted;

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
      <TripziHeader />
      
      <div className="container mx-auto px-6 py-12 max-w-5xl">
        <div className="mb-8">
          <div className="flex items-center gap-4 mb-2">
            <div className="relative">
              {profilePictureUrl ? (
                <img
                  src={profilePictureUrl}
                  alt="Profile"
                  className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-lg"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 flex items-center justify-center border-4 border-white shadow-lg">
                  <User className="w-10 h-10 text-white" />
                </div>
              )}
              <label htmlFor="profile-picture-input" className="absolute bottom-0 right-0 w-8 h-8 bg-blue-600 hover:bg-blue-700 rounded-full flex items-center justify-center cursor-pointer shadow-lg transition-colors">
                {uploadProfilePictureMutation.isPending ? (
                  <Loader2 className="w-4 h-4 text-white animate-spin" />
                ) : (
                  <Camera className="w-4 h-4 text-white" />
                )}
              </label>
              <input
                id="profile-picture-input"
                type="file"
                accept="image/*"
                capture="user"
                onChange={handleProfilePictureChange}
                className="hidden"
              />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
              <p className="text-gray-600">{user?.displayName || user?.email}</p>
              <p className="text-xs text-gray-500 mt-1">📸 Tap camera icon to update photo</p>
            </div>
          </div>
        </div>

        {!hasPreferences ? (
          <Card className="border-blue-200 bg-blue-50/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Compass className="w-5 h-5 text-blue-600" />
                Complete Your Travel Profile
              </CardTitle>
              <CardDescription>
                Help us personalize your experience by completing your travel preferences
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                onClick={() => navigate("/onboarding")}
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700"
                data-testid="button-start-onboarding"
              >
                Complete Onboarding
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            <div className="flex justify-end">
              {isEditing ? (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false);
                      if (preferences) {
                        setFormData({
                          travelStyle: preferences.travelStyle || "",
                          budgetPreference: preferences.budgetPreference || "",
                          accommodationStyle: preferences.accommodationStyle || "",
                          diningPreference: preferences.diningPreference || "",
                          activityInterests: preferences.activityInterests || [],
                          travelPace: preferences.travelPace || "",
                          planningStyle: preferences.planningStyle || "",
                          groupPreference: preferences.groupPreference || "",
                          passportCountry: preferences.passportCountry || "",
                          passportExpiryDate: preferences.passportExpiryDate ? new Date(`${preferences.passportExpiryDate}T00:00:00`) : undefined,
                          rachelProactivityLevel: preferences.rachelProactivityLevel || "always_engaged",
                          locationTrackingConsent: preferences.locationTrackingConsent ?? false,
                          pushNotificationsEnabled: preferences.pushNotificationsEnabled ?? true,
                          emailNotificationsEnabled: preferences.emailNotificationsEnabled ?? true,
                          journeyNotificationsEnabled: preferences.journeyNotificationsEnabled ?? true,
                          userTimezone: preferences.userTimezone || "UTC",
                          locationSharingEnabled: preferences.locationSharingEnabled ?? false,
                          locationSharingMode: (preferences.locationSharingMode as any) || "selected_trips",
                          defaultSharingDuration: (preferences.defaultSharingDuration as any) || "until_end_of_trip",
                          locationAccuracyLevel: (preferences.locationAccuracyLevel as any) || "precise",
                          batteryOptimization: preferences.batteryOptimization ?? true,
                          notifyArriveDeparture: preferences.notifyArriveDeparture ?? true,
                          notifyOffline: preferences.notifyOffline ?? true,
                        });
                      }
                    }}
                    data-testid="button-cancel-edit"
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={updatePreferencesMutation.isPending}
                    className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700"
                    data-testid="button-save-preferences"
                  >
                    {updatePreferencesMutation.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save Changes"
                    )}
                  </Button>
                </div>
              ) : (
                <Button
                  onClick={() => setIsEditing(true)}
                  variant="outline"
                  data-testid="button-edit-preferences"
                >
                  Edit Preferences
                </Button>
              )}
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Compass className="w-5 h-5 text-blue-600" />
                  Travel Style
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {travelStyles.map((style) => (
                    <div
                      key={style.value}
                      onClick={() => isEditing && setFormData({ ...formData, travelStyle: style.value })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.travelStyle === style.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`card-travel-style-${style.value}`}
                    >
                      <div className="text-2xl mb-1">{style.icon}</div>
                      <div className="font-medium text-sm">{style.label}</div>
                      <div className="text-xs text-gray-500">{style.description}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-blue-600" />
                  Budget Preference
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {budgetOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && setFormData({ ...formData, budgetPreference: option.value })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.budgetPreference === option.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`card-budget-${option.value}`}
                    >
                      <div className="text-2xl mb-1">{option.icon}</div>
                      <div className="font-medium text-sm">{option.label}</div>
                      <div className="text-xs text-gray-500">{option.description}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Hotel className="w-5 h-5 text-blue-600" />
                  Accommodation Preference
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {accommodationOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && setFormData({ ...formData, accommodationStyle: option.value })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.accommodationStyle === option.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`card-accommodation-${option.value}`}
                    >
                      <div className="text-2xl mb-1">{option.icon}</div>
                      <div className="font-medium text-sm">{option.label}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <UtensilsCrossed className="w-5 h-5 text-blue-600" />
                  Dining Preference
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {diningOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && setFormData({ ...formData, diningPreference: option.value })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.diningPreference === option.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`card-dining-${option.value}`}
                    >
                      <div className="text-2xl mb-1">{option.icon}</div>
                      <div className="font-medium text-sm">{option.label}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-blue-600" />
                  Activity Interests
                </CardTitle>
                <CardDescription>Select all that interest you</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {activityOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && handleActivityToggle(option.value)}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.activityInterests.includes(option.value)
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`checkbox-activity-${option.value}`}
                    >
                      <div className="text-2xl mb-1">{option.icon}</div>
                      <div className="font-medium text-sm">{option.label}</div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-3 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Calendar className="w-5 h-5 text-blue-600" />
                    Travel Pace
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {paceOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && setFormData({ ...formData, travelPace: option.value })}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        formData.travelPace === option.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`option-pace-${option.value}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{option.icon}</span>
                        <div>
                          <div className="font-medium text-sm">{option.label}</div>
                          <div className="text-xs text-gray-500">{option.description}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Compass className="w-5 h-5 text-blue-600" />
                    Planning Style
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {planningOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && setFormData({ ...formData, planningStyle: option.value })}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        formData.planningStyle === option.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`option-planning-${option.value}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{option.icon}</span>
                        <div>
                          <div className="font-medium text-sm">{option.label}</div>
                          <div className="text-xs text-gray-500">{option.description}</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Users className="w-5 h-5 text-blue-600" />
                    Travel With
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {groupOptions.map((option) => (
                    <div
                      key={option.value}
                      onClick={() => isEditing && setFormData({ ...formData, groupPreference: option.value })}
                      className={`p-3 rounded-lg border-2 transition-all ${
                        formData.groupPreference === option.value
                          ? "border-blue-500 bg-blue-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-blue-300" : ""}`}
                      data-testid={`option-group-${option.value}`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{option.icon}</span>
                        <div className="font-medium text-sm">{option.label}</div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>

            <Card className="border-purple-200 bg-gradient-to-br from-purple-50/50 to-blue-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Bot className="w-5 h-5 text-purple-600" />
                  Rachel AI Assistant Settings
                </CardTitle>
                <CardDescription>
                  Control how Rachel helps you during your journeys
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <label className="text-sm font-medium text-gray-700 block">Rachel's Proactivity Level</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div
                      onClick={() => isEditing && setFormData({ ...formData, rachelProactivityLevel: "always_engaged" })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.rachelProactivityLevel === "always_engaged"
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-purple-300" : ""}`}
                      data-testid="option-rachel-always-engaged"
                    >
                      <div className="text-2xl mb-1">🤖</div>
                      <div className="font-medium text-sm">Always Engaged</div>
                      <div className="text-xs text-gray-500">Full assistance throughout your journey</div>
                    </div>
                    <div
                      onClick={() => isEditing && setFormData({ ...formData, rachelProactivityLevel: "moderate" })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.rachelProactivityLevel === "moderate"
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-purple-300" : ""}`}
                      data-testid="option-rachel-moderate"
                    >
                      <div className="text-2xl mb-1">🔔</div>
                      <div className="font-medium text-sm">Moderate</div>
                      <div className="text-xs text-gray-500">Important updates only</div>
                    </div>
                    <div
                      onClick={() => isEditing && setFormData({ ...formData, rachelProactivityLevel: "stand_down" })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        formData.rachelProactivityLevel === "stand_down"
                          ? "border-purple-500 bg-purple-50"
                          : "border-gray-200 bg-white"
                      } ${isEditing ? "cursor-pointer hover:border-purple-300" : ""}`}
                      data-testid="option-rachel-stand-down"
                    >
                      <div className="text-2xl mb-1">🔕</div>
                      <div className="font-medium text-sm">Stand Down</div>
                      <div className="text-xs text-gray-500">Manual chat only</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <label className="text-sm font-medium text-gray-700 block">Your Timezone</label>
                  <Select
                    value={formData.userTimezone}
                    onValueChange={(value) => isEditing && setFormData({ ...formData, userTimezone: value })}
                    disabled={!isEditing}
                  >
                    <SelectTrigger className="w-full" data-testid="select-timezone">
                      <SelectValue placeholder="Select timezone" />
                    </SelectTrigger>
                    <SelectContent>
                      {timezones.map((tz) => (
                        <SelectItem key={tz.value} value={tz.value}>
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-gray-500">
                    Rachel will send notifications and briefings at appropriate times for your timezone
                  </p>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <div className="flex items-center justify-between" data-testid="control-location-tracking">
                    <div className="flex items-center gap-2">
                      <MapPinned className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Location Tracking</div>
                        <div className="text-xs text-gray-500">Enable location-aware suggestions</div>
                      </div>
                    </div>
                    <Switch
                      checked={formData.locationTrackingConsent}
                      onCheckedChange={(checked) => isEditing && setFormData({ ...formData, locationTrackingConsent: checked })}
                      disabled={!isEditing}
                      data-testid="switch-location-tracking"
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="control-push-notifications">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Push Notifications</div>
                        <div className="text-xs text-gray-500">Get instant updates</div>
                      </div>
                    </div>
                    <Switch
                      checked={formData.pushNotificationsEnabled}
                      onCheckedChange={async (checked) => {
                        if (!isEditing) return;
                        
                        if (checked) {
                          // Register push notifications with browser
                          const result = await registerPushNotifications();
                          if (!result.success) {
                            toast({
                              title: "Push Notifications Unavailable",
                              description: result.error || "Failed to enable push notifications. Please check browser permissions.",
                              variant: "destructive"
                            });
                            return;
                          }
                          toast({
                            title: "Push Notifications Enabled",
                            description: "You'll now receive instant updates from Rachel."
                          });
                        } else {
                          // Unregister push notifications
                          await unregisterPushNotifications();
                          toast({
                            title: "Push Notifications Disabled",
                            description: "You won't receive push notifications anymore."
                          });
                        }
                        
                        setFormData({ ...formData, pushNotificationsEnabled: checked });
                      }}
                      disabled={!isEditing}
                      data-testid="switch-push-notifications"
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="control-email-notifications">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Email Notifications</div>
                        <div className="text-xs text-gray-500">Receive updates via email</div>
                      </div>
                    </div>
                    <Switch
                      checked={formData.emailNotificationsEnabled}
                      onCheckedChange={(checked) => isEditing && setFormData({ ...formData, emailNotificationsEnabled: checked })}
                      disabled={!isEditing}
                      data-testid="switch-email-notifications"
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="control-journey-notifications">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Journey Notifications</div>
                        <div className="text-xs text-gray-500">Trip briefings and reminders</div>
                      </div>
                    </div>
                    <Switch
                      checked={formData.journeyNotificationsEnabled}
                      onCheckedChange={(checked) => isEditing && setFormData({ ...formData, journeyNotificationsEnabled: checked })}
                      disabled={!isEditing}
                      data-testid="switch-journey-notifications"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-violet-200 bg-gradient-to-br from-violet-50/50 to-purple-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Volume2 className="w-5 h-5 text-violet-600" />
                  Rachel AI Voice Preferences
                </CardTitle>
                <CardDescription>
                  Customize Rachel's voice to match your preference for all future sessions
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {voicePreference.hasSessionOverride && (
                  <div className="p-4 rounded-lg bg-amber-50 border border-amber-200" data-testid="banner-session-override">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-sm font-medium text-amber-900">Session Override Active</span>
                        </div>
                        <p className="text-xs text-amber-700">
                          You have temporary voice settings for this session. Save to make them permanent.
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          voicePreference.clearSessionPreference();
                          toast({
                            title: "Session Override Cleared",
                            description: "Reverted to your saved profile preferences.",
                          });
                        }}
                        className="text-amber-700 hover:text-amber-900 hover:bg-amber-100"
                        data-testid="button-clear-session-override"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Clear
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">Voice Gender</label>
                    <Select
                      value={voiceFormData.gender}
                      onValueChange={(value: "male" | "female") => setVoiceFormData({ ...voiceFormData, gender: value })}
                      data-testid="select-voice-gender"
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select voice gender" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="female" data-testid="option-voice-gender-female">
                          Female (Rachel's default)
                        </SelectItem>
                        <SelectItem value="male" data-testid="option-voice-gender-male">
                          Male
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500 mt-1">
                      Choose the voice gender for Rachel's audio responses
                    </p>
                  </div>

                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">Voice Personality</label>
                    <Select
                      value={voiceFormData.personality}
                      onValueChange={(value: "calm" | "enthusiastic" | "professional" | "warm") => 
                        setVoiceFormData({ ...voiceFormData, personality: value })
                      }
                      data-testid="select-voice-personality"
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue placeholder="Select voice personality" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="calm" data-testid="option-voice-personality-calm">
                          Calm
                        </SelectItem>
                        <SelectItem value="enthusiastic" data-testid="option-voice-personality-enthusiastic">
                          Enthusiastic
                        </SelectItem>
                        <SelectItem value="professional" data-testid="option-voice-personality-professional">
                          Professional
                        </SelectItem>
                        <SelectItem value="warm" data-testid="option-voice-personality-warm">
                          Warm
                        </SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-gray-500 mt-1">
                      Choose the speaking style and tone for Rachel's voice
                    </p>
                  </div>

                  <div className="pt-4 border-t border-gray-200">
                    <Button
                      onClick={handleSaveVoicePreferences}
                      disabled={isSavingVoice || voicePreference.isLoading}
                      className="w-full bg-gradient-to-r from-violet-500 to-purple-600 hover:from-violet-600 hover:to-purple-700"
                      data-testid="button-save-voice-preferences"
                    >
                      {isSavingVoice ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Saving Voice Preferences...
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 mr-2" />
                          Save Voice Preferences
                        </>
                      )}
                    </Button>
                    <p className="text-xs text-gray-500 mt-2 text-center">
                      These preferences will be used for all future sessions. You can change them anytime by asking Rachel.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-emerald-200 bg-gradient-to-br from-emerald-50/50 to-teal-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <MapPinned className="w-5 h-5 text-emerald-600" />
                  Real-Time Location Sharing
                  <span className="ml-auto text-xs font-normal px-2 py-1 rounded-full bg-gradient-to-r from-amber-500 to-orange-600 text-white">
                    Explorer Pro
                  </span>
                </CardTitle>
                <CardDescription>
                  Share your real-time location with journey participants for safety and coordination
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between" data-testid="control-location-sharing-master">
                  <div className="flex-1">
                    <div className="text-sm font-medium">Enable Location Sharing</div>
                    <div className="text-xs text-gray-500">Share your real-time location with journey participants</div>
                  </div>
                  <Switch
                    checked={formData.locationSharingEnabled}
                    onCheckedChange={(checked) => isEditing && setFormData({ ...formData, locationSharingEnabled: checked })}
                    disabled={!isEditing}
                    data-testid="switch-location-sharing-enabled"
                  />
                </div>

                {formData.locationSharingEnabled && (
                  <div className="space-y-4 pt-4 border-t border-emerald-200">
                    <div>
                      <label className="text-sm font-medium text-gray-700 mb-2 block">Location Accuracy</label>
                      <div className="grid grid-cols-2 gap-3">
                        <div
                          onClick={() => isEditing && setFormData({ ...formData, locationAccuracyLevel: "precise" })}
                          className={`p-3 rounded-lg border-2 transition-all ${
                            formData.locationAccuracyLevel === "precise"
                              ? "border-emerald-500 bg-emerald-50"
                              : "border-gray-200 bg-white"
                          } ${isEditing ? "cursor-pointer hover:border-emerald-300" : ""}`}
                          data-testid="option-accuracy-precise"
                        >
                          <div className="font-medium text-sm">📍 Precise (GPS)</div>
                          <div className="text-xs text-gray-500">3-30m accuracy</div>
                        </div>
                        <div
                          onClick={() => isEditing && setFormData({ ...formData, locationAccuracyLevel: "approximate" })}
                          className={`p-3 rounded-lg border-2 transition-all ${
                            formData.locationAccuracyLevel === "approximate"
                              ? "border-emerald-500 bg-emerald-50"
                              : "border-gray-200 bg-white"
                          } ${isEditing ? "cursor-pointer hover:border-emerald-300" : ""}`}
                          data-testid="option-accuracy-approximate"
                        >
                          <div className="font-medium text-sm">📶 Approximate (WiFi)</div>
                          <div className="text-xs text-gray-500">50-200m accuracy</div>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between" data-testid="control-battery-optimization">
                      <div className="flex items-center gap-2">
                        <div>
                          <div className="text-sm font-medium">Battery Optimization</div>
                          <div className="text-xs text-gray-500">Auto-pause when battery {'<'} 20%</div>
                        </div>
                      </div>
                      <Switch
                        checked={formData.batteryOptimization}
                        onCheckedChange={(checked) => isEditing && setFormData({ ...formData, batteryOptimization: checked })}
                        disabled={!isEditing}
                        data-testid="switch-battery-optimization"
                      />
                    </div>

                    <div className="pt-3 border-t border-gray-200">
                      <div className="text-sm font-medium mb-3">Participant Notifications</div>
                      
                      <div className="flex items-center justify-between mb-3" data-testid="control-notify-arrive-departure">
                        <div>
                          <div className="text-sm">Arrive/Depart Alerts</div>
                          <div className="text-xs text-gray-500">When participants reach destinations</div>
                        </div>
                        <Switch
                          checked={formData.notifyArriveDeparture}
                          onCheckedChange={(checked) => isEditing && setFormData({ ...formData, notifyArriveDeparture: checked })}
                          disabled={!isEditing}
                          data-testid="switch-notify-arrive-departure"
                        />
                      </div>

                      <div className="flex items-center justify-between" data-testid="control-notify-offline">
                        <div>
                          <div className="text-sm">Offline Alerts</div>
                          <div className="text-xs text-gray-500">When participants go offline unexpectedly</div>
                        </div>
                        <Switch
                          checked={formData.notifyOffline}
                          onCheckedChange={(checked) => isEditing && setFormData({ ...formData, notifyOffline: checked })}
                          disabled={!isEditing}
                          data-testid="switch-notify-offline"
                        />
                      </div>
                    </div>

                    <div className="pt-4 border-t border-gray-200">
                      <Button
                        variant="outline"
                        className="w-full border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                        onClick={() => navigate("/location/permissions")}
                        data-testid="button-manage-journey-permissions"
                      >
                        <MapPin className="w-4 h-4 mr-2" />
                        Manage Journey Permissions
                      </Button>
                      <p className="text-xs text-gray-500 mt-2 text-center">
                        Control which journeys and trips share your location
                      </p>
                    </div>
                  </div>
                )}

                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-xs text-gray-700 space-y-3">
                  <div>
                    <div className="font-semibold mb-2 text-sm flex items-center gap-2">
                      🔒 Privacy & Data Protection
                    </div>
                    <div className="space-y-2">
                      <p><span className="font-medium">Data Collected:</span> GPS coordinates, timestamp, accuracy, battery level</p>
                      <p><span className="font-medium">Retention:</span> Automatically deleted after 30 days (GDPR compliant)</p>
                      <p><span className="font-medium">Visibility:</span> Only journey participants you authorize</p>
                      <p><span className="font-medium">Encryption:</span> All location data is encrypted in transit and at rest</p>
                      <p><span className="font-medium">Control:</span> Granular permissions per journey/trip, disable anytime</p>
                    </div>
                  </div>
                  
                  {formData.locationSharingEnabled && (
                    <div className="pt-3 border-t border-blue-200">
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-red-600 border-red-300 hover:bg-red-50"
                        onClick={async () => {
                          if (confirm('Delete all your location history? This cannot be undone.')) {
                            try {
                              await apiRequest("DELETE", "/api/location/history");
                              toast({
                                title: "Location history deleted",
                                description: "All your location data has been permanently removed"
                              });
                            } catch (err) {
                              toast({
                                variant: "destructive",
                                title: "Error",
                                description: "Failed to delete location history"
                              });
                            }
                          }
                        }}
                        data-testid="button-delete-location-history"
                      >
                        🗑️ Delete All Location History
                      </Button>
                      <p className="text-gray-500 mt-2 text-center">
                        Removes all GPS data older than current session
                      </p>
                    </div>
                  )}
                  
                  <p className="text-gray-600 italic">
                    By enabling location sharing, you consent to collection and processing of your location data as described above. You can withdraw consent anytime by disabling this feature.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="w-5 h-5 text-blue-600" />
                  Passport/Nationality
                </CardTitle>
                <CardDescription>
                  Help Rachel check visa requirements and passport validity for your trips (optional)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Passport Country</label>
                  <Select
                    value={formData.passportCountry}
                    onValueChange={(value) => isEditing && setFormData({ ...formData, passportCountry: value })}
                    disabled={!isEditing}
                  >
                    <SelectTrigger 
                      className="w-full max-w-md"
                      data-testid="select-passport-country"
                    >
                      <SelectValue placeholder="Select your passport country" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {COUNTRIES.map((country) => (
                        <SelectItem 
                          key={country} 
                          value={country}
                          data-testid={`option-country-${country.toLowerCase().replace(/\s+/g, '-')}`}
                        >
                          {country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.passportCountry && (
                    <p className="text-sm text-gray-600 mt-2">
                      🛂 Selected: <span className="font-medium">{formData.passportCountry}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-sm font-medium text-gray-700 mb-2 block">Passport Expiry Date</label>
                  <Popover open={passportExpiryOpen} onOpenChange={setPassportExpiryOpen}>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        disabled={!isEditing}
                        className="w-full max-w-md justify-start text-left font-normal"
                        data-testid="button-passport-expiry-date"
                      >
                        <CalendarClock className="mr-2 h-4 w-4" />
                        {formData.passportExpiryDate ? (
                          format(formData.passportExpiryDate, "PPP")
                        ) : (
                          <span className="text-gray-500">Select expiry date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <CalendarComponent
                        mode="single"
                        selected={formData.passportExpiryDate}
                        onSelect={(date) => {
                          setFormData({ ...formData, passportExpiryDate: date });
                          setPassportExpiryOpen(false);
                        }}
                        captionLayout="dropdown"
                        fromYear={1960}
                        toYear={2050}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  {formData.passportExpiryDate && (
                    <p className="text-sm text-gray-600 mt-2">
                      📅 Expires: <span className="font-medium">{format(formData.passportExpiryDate, "MMMM d, yyyy")}</span>
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
