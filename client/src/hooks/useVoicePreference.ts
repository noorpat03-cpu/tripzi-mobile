import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { VoiceGender, VoicePersonality } from "@/lib/voiceMapping";
import { VOICE_PROFILE_VERSION } from "@/lib/voiceMapping";

// localStorage keys for session preferences
const STORAGE_KEYS = {
  GENDER: "rachel-voice-gender",
  PERSONALITY: "rachel-voice-personality",
  VERSION: "rachel-voice-profile-version",
} as const;

// Default voice settings
const DEFAULT_GENDER: VoiceGender = "female";
const DEFAULT_PERSONALITY: VoicePersonality = "calm";

interface UserPreferences {
  preferredVoiceGender?: VoiceGender | null;
  preferredVoicePersonality?: VoicePersonality | null;
  [key: string]: any;
}

/**
 * Custom hook for managing voice preferences with intelligent precedence logic.
 * 
 * Precedence: Session override > Profile preference > Default (female/calm)
 * 
 * @returns Voice preference state and management functions
 */
export function useVoicePreference() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  
  // Session state (from localStorage)
  const [sessionGender, setSessionGenderState] = useState<VoiceGender | null>(null);
  const [sessionPersonality, setSessionPersonalityState] = useState<VoicePersonality | null>(null);

  // Load user profile preferences
  const { data: userPreferences, isLoading: preferencesLoading } = useQuery<UserPreferences>({
    queryKey: ["/api/user/preferences"],
    enabled: isAuthenticated,
  });

  // Initialize session preferences from localStorage on mount
  // Also check voice profile version and invalidate cache if outdated
  useEffect(() => {
    try {
      const storedVersion = localStorage.getItem(STORAGE_KEYS.VERSION);
      const currentVersion = VOICE_PROFILE_VERSION.toString();
      
      // Check if voice profile version has changed
      if (storedVersion !== currentVersion) {
        console.log(`🔄 Voice profile version changed (${storedVersion} → ${currentVersion}), clearing cached preferences`);
        
        // Clear all cached voice preferences
        localStorage.removeItem(STORAGE_KEYS.GENDER);
        localStorage.removeItem(STORAGE_KEYS.PERSONALITY);
        localStorage.setItem(STORAGE_KEYS.VERSION, currentVersion);
        
        // Reset session state to defaults
        setSessionGenderState(null);
        setSessionPersonalityState(null);
        return;
      }
      
      // Load cached preferences if version matches
      const storedGender = localStorage.getItem(STORAGE_KEYS.GENDER) as VoiceGender | null;
      const storedPersonality = localStorage.getItem(STORAGE_KEYS.PERSONALITY) as VoicePersonality | null;
      
      if (storedGender && (storedGender === "male" || storedGender === "female")) {
        setSessionGenderState(storedGender);
      }
      
      if (storedPersonality && ["calm", "enthusiastic", "professional", "warm"].includes(storedPersonality)) {
        setSessionPersonalityState(storedPersonality);
      }
    } catch (error) {
      console.error("Error loading voice preferences from localStorage:", error);
    }
  }, []);

  // Clear session preferences on logout
  useEffect(() => {
    if (!isAuthenticated) {
      setSessionGenderState(null);
      setSessionPersonalityState(null);
      try {
        localStorage.removeItem(STORAGE_KEYS.GENDER);
        localStorage.removeItem(STORAGE_KEYS.PERSONALITY);
      } catch (error) {
        console.error("Error clearing voice preferences from localStorage:", error);
      }
    }
  }, [isAuthenticated]);

  // Mutation to save preferences to user profile
  const saveToProfileMutation = useMutation({
    mutationFn: async (preferences: { gender: VoiceGender; personality: VoicePersonality }) => {
      if (!isAuthenticated) {
        throw new Error("User must be authenticated to save profile preferences");
      }
      
      return await apiRequest("PATCH", "/api/user/preferences", {
        preferredVoiceGender: preferences.gender,
        preferredVoicePersonality: preferences.personality,
      });
    },
    onSuccess: () => {
      // Invalidate user preferences query to refetch
      queryClient.invalidateQueries({ queryKey: ["/api/user/preferences"] });
    },
  });

  // Set session gender (stored in localStorage and state)
  const setSessionGender = useCallback((gender: VoiceGender) => {
    setSessionGenderState(gender);
    try {
      localStorage.setItem(STORAGE_KEYS.GENDER, gender);
      localStorage.setItem(STORAGE_KEYS.VERSION, VOICE_PROFILE_VERSION.toString());
    } catch (error) {
      console.error("Error saving gender to localStorage:", error);
    }
  }, []);

  // Set session personality (stored in localStorage and state)
  const setSessionPersonality = useCallback((personality: VoicePersonality) => {
    setSessionPersonalityState(personality);
    try {
      localStorage.setItem(STORAGE_KEYS.PERSONALITY, personality);
      localStorage.setItem(STORAGE_KEYS.VERSION, VOICE_PROFILE_VERSION.toString());
    } catch (error) {
      console.error("Error saving personality to localStorage:", error);
    }
  }, []);

  // Save current session preferences to user profile
  const saveToProfile = useCallback(async () => {
    const currentGender = sessionGender || DEFAULT_GENDER;
    const currentPersonality = sessionPersonality || DEFAULT_PERSONALITY;
    
    await saveToProfileMutation.mutateAsync({
      gender: currentGender,
      personality: currentPersonality,
    });
  }, [sessionGender, sessionPersonality, saveToProfileMutation]);

  // Clear session preferences (revert to profile or default)
  const clearSessionPreference = useCallback(() => {
    setSessionGenderState(null);
    setSessionPersonalityState(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.GENDER);
      localStorage.removeItem(STORAGE_KEYS.PERSONALITY);
    } catch (error) {
      console.error("Error clearing voice preferences from localStorage:", error);
    }
  }, []);

  // Compute final voice settings based on precedence logic
  // Precedence: Session > Profile > Default
  const gender: VoiceGender = sessionGender 
    || userPreferences?.preferredVoiceGender 
    || DEFAULT_GENDER;
  
  const personality: VoicePersonality = sessionPersonality 
    || userPreferences?.preferredVoicePersonality 
    || DEFAULT_PERSONALITY;

  // Flags for precedence tracking
  const hasSessionOverride = sessionGender !== null || sessionPersonality !== null;
  const hasProfilePreference = Boolean(
    userPreferences?.preferredVoiceGender || userPreferences?.preferredVoicePersonality
  );

  // Loading state (wait for auth and preferences if authenticated)
  const isLoading = authLoading || (isAuthenticated && preferencesLoading);

  return {
    // Current active voice settings
    gender,
    personality,
    
    // State management
    isLoading,
    
    // Actions
    setSessionGender,
    setSessionPersonality,
    saveToProfile,
    clearSessionPreference,
    
    // Flags
    hasSessionOverride,
    hasProfilePreference,
  };
}
