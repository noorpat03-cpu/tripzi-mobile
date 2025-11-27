import { useEffect, useState, useCallback } from "react";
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
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Loader2, User, Compass, DollarSign, Hotel, UtensilsCrossed, MapPin, Calendar, Users, Globe, CalendarClock, Bot, Bell, MapPinned, Mail, Volume2, X, Camera, Upload, Edit } from "lucide-react";
import { format } from "date-fns";
import type { UserPreferences } from "@shared/schema";
import { COUNTRIES } from "@shared/countries";
import { registerPushNotifications, unregisterPushNotifications } from "@/lib/push-notifications";
import Cropper from "react-easy-crop";
import type { Area, Point } from "react-easy-crop";
import imageCompression from "browser-image-compression";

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

interface UserProfile {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  userTimezone: string;
  homeTimezone: string | null;
}

async function createImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image));
    image.addEventListener("error", (error) => reject(error));
    image.src = url;
  });
}

async function getCroppedImg(
  imageSrc: string,
  pixelCrop: Area
): Promise<Blob> {
  const image = await createImage(imageSrc);
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("No 2d context");
  }

  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("Canvas is empty"));
        return;
      }
      resolve(blob);
    }, "image/webp", 0.95);
  });
}

export default function ProfilePage() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [isEditing, setIsEditing] = useState(false);
  const [passportExpiryOpen, setPassportExpiryOpen] = useState(false);
  
  const [isImageEditorOpen, setIsImageEditorOpen] = useState(false);
  const [selectedImageFile, setSelectedImageFile] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  
  const voicePreference = useVoicePreference();
  const [voiceFormData, setVoiceFormData] = useState({
    gender: "female" as "male" | "female",
    personality: "calm" as "calm" | "enthusiastic" | "professional" | "warm",
  });
  const [isSavingVoice, setIsSavingVoice] = useState(false);
  const [isPushToggling, setIsPushToggling] = useState(false);
  const [isGmailConnecting, setIsGmailConnecting] = useState(false);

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

  const { data: userProfile, isLoading: profileLoading } = useQuery<UserProfile>({
    queryKey: ['/api/user/profile'],
    enabled: isAuthenticated,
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
    onSuccess: async (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/preferences'] });
      toast({
        title: "Preferences Updated",
        description: "Your travel preferences have been saved successfully.",
      });
      setIsEditing(false);
      
      // Register push notifications if just enabled
      if (variables.pushNotificationsEnabled && preferences?.pushNotificationsEnabled === false) {
        console.log('[Profile] Push notifications enabled, registering subscription...');
        try {
          await registerPushNotifications();
          toast({
            title: "Push Notifications Enabled",
            description: "You'll now receive real-time updates on your device.",
          });
        } catch (error: any) {
          console.error('[Profile] Failed to register push subscription:', error);
          toast({
            title: "Push Registration Failed",
            description: error.message || "Could not enable push notifications. Please try again later.",
            variant: "destructive",
          });
        }
      }
      
      // Unregister push notifications if just disabled
      if (!variables.pushNotificationsEnabled && preferences?.pushNotificationsEnabled === true) {
        console.log('[Profile] Push notifications disabled, unregistering subscription...');
        try {
          await unregisterPushNotifications();
          toast({
            title: "Push Notifications Disabled",
            description: "You'll no longer receive push notifications.",
          });
        } catch (error: any) {
          console.error('[Profile] Failed to unregister push subscription:', error);
        }
      }
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not save your preferences. Please try again.",
        variant: "destructive",
      });
    },
  });
  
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
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/profile'] });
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

  // Gmail Connection Status
  const { data: gmailStatus, isLoading: gmailStatusLoading } = useQuery<{
    connected: boolean;
    email: string | null;
    connectedAt: string | null;
    lastSyncAt: string | null;
  }>({
    queryKey: ['/api/user/gmail/status'],
    enabled: isAuthenticated,
  });

  const handleGmailConnect = async () => {
    try {
      setIsGmailConnecting(true);
      const idToken = await user?.getIdToken();
      const response = await fetch('/api/user/gmail/connect', {
        headers: {
          'Authorization': `Bearer ${idToken}`,
        },
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      
      const data = await response.json();
      
      if (data.authUrl) {
        toast({
          title: "Redirecting to Google",
          description: "Please authorize Gmail access in the new window...",
        });
        window.location.href = data.authUrl;
      } else {
        throw new Error("No authorization URL received");
      }
    } catch (error: any) {
      setIsGmailConnecting(false);
      toast({
        title: "Connection Failed",
        description: error.message || "Could not initiate Gmail connection. Please try again.",
        variant: "destructive",
      });
    }
  };

  const disconnectGmailMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/user/gmail/disconnect", {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/user/gmail/status'] });
      toast({
        title: "Gmail Disconnected",
        description: "Your Gmail has been disconnected successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Disconnection Failed",
        description: error.message || "Could not disconnect Gmail. Please try again.",
        variant: "destructive",
      });
    },
  });

  const onCropComplete = useCallback((croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleSaveCroppedImage = async () => {
    if (!selectedImageFile || !croppedAreaPixels) return;

    setIsProcessing(true);
    try {
      const croppedBlob = await getCroppedImg(selectedImageFile, croppedAreaPixels);
      
      const croppedFile = new File([croppedBlob], "profile.webp", {
        type: "image/webp",
      });

      const options = {
        maxSizeMB: 0.5,
        maxWidthOrHeight: 600,
        useWebWorker: true,
        fileType: "image/webp",
        initialQuality: 0.85,
      };

      const compressedFile = await imageCompression(croppedFile, options);

      await uploadProfilePictureMutation.mutateAsync(compressedFile);

      setIsImageEditorOpen(false);
      setSelectedImageFile(null);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
    } catch (error) {
      console.error("Error processing image:", error);
      toast({
        title: "Processing Failed",
        description: "Could not process the image. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsProcessing(false);
    }
  };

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

      const reader = new FileReader();
      reader.addEventListener("load", () => {
        setSelectedImageFile(reader.result as string);
        setIsImageEditorOpen(true);
      });
      reader.readAsDataURL(file);
    }
    e.target.value = "";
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

  useEffect(() => {
    if (!voicePreference.isLoading) {
      setVoiceFormData({
        gender: voicePreference.gender,
        personality: voicePreference.personality,
      });
    }
  }, [voicePreference.gender, voicePreference.personality, voicePreference.isLoading]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const gmailStatus = urlParams.get('gmail');
    const errorReason = urlParams.get('reason');
    
    if (gmailStatus === 'connected') {
      toast({
        title: "Gmail Connected",
        description: "Your Gmail account has been successfully connected. We'll start importing your travel bookings automatically.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user/gmail/status'] });
      window.history.replaceState({}, '', '/profile');
    } else if (gmailStatus === 'error') {
      let errorMessage = "Could not connect your Gmail account. Please try again.";
      
      if (errorReason === 'csrf_detected') {
        errorMessage = "Security error detected. Please try connecting again.";
      } else if (errorReason === 'state_expired') {
        errorMessage = "Connection request expired. Please try again.";
      } else if (errorReason === 'no_session') {
        errorMessage = "Session expired. Please try connecting again.";
      } else if (errorReason === 'missing_code' || errorReason === 'missing_state') {
        errorMessage = "Invalid response from Google. Please try again.";
      } else if (errorReason === 'server_error') {
        errorMessage = "Server error occurred. Please try again later.";
      }
      
      toast({
        title: "Gmail Connection Failed",
        description: errorMessage,
        variant: "destructive",
      });
      window.history.replaceState({}, '', '/profile');
    }
  }, [toast]);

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
      voicePreference.setSessionGender(voiceFormData.gender);
      voicePreference.setSessionPersonality(voiceFormData.personality);
      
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

  if (authLoading || preferencesLoading || profileLoading) {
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
  const profilePictureUrl = userProfile?.profileImageUrl || "";

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
      <TripziHeader />
      
      <Dialog open={isImageEditorOpen} onOpenChange={setIsImageEditorOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit Profile Picture</DialogTitle>
            <DialogDescription>
              Adjust your photo by panning and zooming to get the perfect crop
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="relative w-full h-96 bg-gray-100 rounded-lg overflow-hidden">
              {selectedImageFile && (
                <Cropper
                  image={selectedImageFile}
                  crop={crop}
                  zoom={zoom}
                  aspect={1}
                  onCropChange={setCrop}
                  onCropComplete={onCropComplete}
                  onZoomChange={setZoom}
                  cropShape="round"
                  showGrid={false}
                />
              )}
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Zoom</label>
              <Slider
                value={[zoom]}
                onValueChange={(value) => setZoom(value[0])}
                min={1}
                max={3}
                step={0.1}
                className="w-full"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsImageEditorOpen(false);
                setSelectedImageFile(null);
                setCrop({ x: 0, y: 0 });
                setZoom(1);
                setCroppedAreaPixels(null);
              }}
              disabled={isProcessing || uploadProfilePictureMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveCroppedImage}
              disabled={isProcessing || uploadProfilePictureMutation.isPending}
              className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700"
            >
              {isProcessing || uploadProfilePictureMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {isProcessing ? "Optimizing..." : "Uploading..."}
                </>
              ) : (
                "Save"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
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
              <label 
                htmlFor="profile-picture-input" 
                className="absolute bottom-0 right-0 px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded-full flex items-center gap-1 cursor-pointer shadow-lg transition-colors text-xs text-white font-medium"
              >
                <Edit className="w-3 h-3" />
                Edit
              </label>
              <input
                id="profile-picture-input"
                type="file"
                accept="image/*"
                onChange={handleProfilePictureChange}
                className="hidden"
              />
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
              <p className="text-gray-600">{user?.displayName || user?.email}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => document.getElementById('profile-picture-input')?.click()}
                data-testid="button-change-photo"
              >
                <Upload className="w-3 h-3 mr-2" />
                Change Photo
              </Button>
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
                    <SelectTrigger 
                      className="w-full max-w-md"
                      data-testid="select-user-timezone"
                    >
                      <SelectValue placeholder="Select your timezone" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {timezones.map((tz) => (
                        <SelectItem 
                          key={tz.value} 
                          value={tz.value}
                          data-testid={`option-timezone-${tz.value}`}
                        >
                          {tz.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {formData.userTimezone && (
                    <p className="text-sm text-gray-600">
                      🌍 Selected: <span className="font-medium">{timezones.find(tz => tz.value === formData.userTimezone)?.label}</span>
                    </p>
                  )}
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <label className="text-sm font-medium text-gray-700 block">Notification Preferences</label>
                  
                  <div className="flex items-center justify-between" data-testid="control-push-notifications">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Push Notifications</div>
                        <div className="text-xs text-gray-500">Real-time updates on your device</div>
                      </div>
                    </div>
                    <Switch
                      checked={formData.pushNotificationsEnabled}
                      onCheckedChange={(checked) => isEditing && setFormData({ ...formData, pushNotificationsEnabled: checked })}
                      disabled={!isEditing}
                      data-testid="switch-push-notifications"
                    />
                  </div>

                  <div className="flex items-center justify-between" data-testid="control-email-notifications">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Email Notifications</div>
                        <div className="text-xs text-gray-500">Updates sent to your inbox</div>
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
                      <MapPin className="w-4 h-4 text-gray-600" />
                      <div>
                        <div className="text-sm font-medium">Journey Notifications</div>
                        <div className="text-xs text-gray-500">Location and travel alerts</div>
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

            <Card className="border-green-200 bg-gradient-to-br from-green-50/50 to-emerald-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mail className="w-5 h-5 text-green-600" />
                  Gmail Auto-Import
                </CardTitle>
                <CardDescription>
                  Automatically import travel bookings from your Gmail inbox
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {gmailStatusLoading ? (
                  <div className="flex items-center gap-2 text-gray-500">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading Gmail status...</span>
                  </div>
                ) : gmailStatus?.connected ? (
                  <>
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                          <Mail className="w-5 h-5 text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                            <span className="font-medium text-green-900">Connected</span>
                          </div>
                          <p className="text-sm text-gray-700 mb-1 break-all">{gmailStatus.email}</p>
                          <p className="text-xs text-gray-500">
                            Connected {gmailStatus.connectedAt ? new Date(gmailStatus.connectedAt).toLocaleDateString() : 'recently'}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <div className="flex items-start gap-2">
                        <span className="text-lg">✨</span>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-900 mb-1">Auto-Import Active</p>
                          <p className="text-xs text-gray-600">
                            Tripzi automatically scans your Gmail for flight confirmations, hotel bookings, 
                            and car rental emails from airlines and booking sites.
                          </p>
                        </div>
                      </div>
                    </div>
                    <Button
                      onClick={() => disconnectGmailMutation.mutate()}
                      disabled={disconnectGmailMutation.isPending}
                      variant="outline"
                      className="w-full border-red-200 text-red-600 hover:bg-red-50"
                      data-testid="button-disconnect-gmail"
                    >
                      {disconnectGmailMutation.isPending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Disconnecting...
                        </>
                      ) : (
                        <>
                          <X className="w-4 h-4 mr-2" />
                          Disconnect Gmail
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                      <div className="flex items-start gap-3 mb-3">
                        <span className="text-2xl">📧</span>
                        <div className="flex-1">
                          <p className="text-sm font-medium text-gray-900 mb-1">Connect Your Gmail</p>
                          <p className="text-xs text-gray-600 mb-3">
                            Let Tripzi automatically find and organize your travel bookings from:
                          </p>
                          <ul className="text-xs text-gray-600 space-y-1 mb-3">
                            <li className="flex items-center gap-2">
                              <span className="w-1 h-1 bg-blue-500 rounded-full"></span>
                              Airlines (Delta, United, Emirates, etc.)
                            </li>
                            <li className="flex items-center gap-2">
                              <span className="w-1 h-1 bg-blue-500 rounded-full"></span>
                              Hotels (Booking.com, Hotels.com, Marriott, etc.)
                            </li>
                            <li className="flex items-center gap-2">
                              <span className="w-1 h-1 bg-blue-500 rounded-full"></span>
                              Car Rentals (Hertz, Enterprise, etc.)
                            </li>
                          </ul>
                          <p className="text-xs text-gray-500 italic">
                            🔒 We only read travel-related emails. Your privacy is our priority.
                          </p>
                        </div>
                      </div>
                    </div>
                    <Button
                      onClick={handleGmailConnect}
                      disabled={isGmailConnecting}
                      className="w-full bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700"
                      data-testid="button-connect-gmail"
                    >
                      {isGmailConnecting ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Connecting...
                        </>
                      ) : (
                        <>
                          <Mail className="w-4 h-4 mr-2" />
                          Connect Gmail Account
                        </>
                      )}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border-violet-200 bg-gradient-to-br from-violet-50/50 to-purple-50/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Volume2 className="w-5 h-5 text-violet-600" />
                  Voice Preferences
                </CardTitle>
                <CardDescription>
                  Customize Rachel's voice for a personalized experience
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <label className="text-sm font-medium text-gray-700 block">Voice Gender</label>
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      onClick={() => setVoiceFormData({ ...voiceFormData, gender: "female" })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        voiceFormData.gender === "female"
                          ? "border-violet-500 bg-violet-50"
                          : "border-gray-200 bg-white"
                      } cursor-pointer hover:border-violet-300`}
                      data-testid="option-voice-female"
                    >
                      <div className="text-2xl mb-1">👩</div>
                      <div className="font-medium text-sm">Female Voice</div>
                      <div className="text-xs text-gray-500">Rachel (default)</div>
                    </div>
                    <div
                      onClick={() => setVoiceFormData({ ...voiceFormData, gender: "male" })}
                      className={`p-4 rounded-xl border-2 transition-all ${
                        voiceFormData.gender === "male"
                          ? "border-violet-500 bg-violet-50"
                          : "border-gray-200 bg-white"
                      } cursor-pointer hover:border-violet-300`}
                      data-testid="option-voice-male"
                    >
                      <div className="text-2xl mb-1">👨</div>
                      <div className="font-medium text-sm">Male Voice</div>
                      <div className="text-xs text-gray-500">Alternative option</div>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-gray-200">
                  <label className="text-sm font-medium text-gray-700 block">Voice Personality</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {(["calm", "enthusiastic", "professional", "warm"] as const).map((personality) => (
                      <div
                        key={personality}
                        onClick={() => setVoiceFormData({ ...voiceFormData, personality })}
                        className={`p-3 rounded-lg border-2 transition-all ${
                          voiceFormData.personality === personality
                            ? "border-violet-500 bg-violet-50"
                            : "border-gray-200 bg-white"
                        } cursor-pointer hover:border-violet-300`}
                        data-testid={`option-personality-${personality}`}
                      >
                        <div className="font-medium text-sm capitalize">{personality}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-gray-200">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">💡 Tip:</span> These settings affect Rachel's voice across all your devices. 
                      You can also change voice settings mid-conversation by asking Rachel directly.
                    </p>
                  </div>
                  
                  <div className="space-y-3">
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

        {/* Version Footer */}
        <div className="mt-8 pt-4 border-t border-gray-200 text-center">
          <p className="text-xs text-gray-400" data-testid="text-app-version">
            Tripzi v1.0.2
          </p>
        </div>
      </div>
    </div>
  );
}
