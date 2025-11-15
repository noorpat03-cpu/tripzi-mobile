// Voice gender mapping for Google Cloud TTS
// DEPRECATED: Old gender-based voice mappings - NO LONGER USED
// Rachel now uses personality-based voices (RACHEL_PERSONALITY_VOICES) which are ALWAYS female

// Rachel Personality Voice Mapping for Google Cloud TTS
// Each personality has a unique female voice with different characteristics
// This ensures Rachel ALWAYS sounds female regardless of userGender setting
export const RACHEL_PERSONALITY_VOICES: Record<string, Record<string, { voice: string; pitch?: number; speakingRate?: number }>> = {
  'en-US': {
    calm: { voice: 'en-US-Neural2-F', pitch: 0, speakingRate: 0.95 },          // Soft, soothing
    enthusiastic: { voice: 'en-US-Neural2-E', pitch: 1.5, speakingRate: 1.05 }, // Bright, energetic
    professional: { voice: 'en-US-Neural2-C', pitch: -1, speakingRate: 1.0 },   // Clear, authoritative
    warm: { voice: 'en-US-Neural2-A', pitch: 0.5, speakingRate: 0.98 }          // Friendly, welcoming
  },
  'en-GB': {
    calm: { voice: 'en-GB-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'en-GB-Neural2-C', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'en-GB-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'en-GB-Neural2-F', pitch: 0.5, speakingRate: 0.98 }
  },
  'es-ES': {
    calm: { voice: 'es-ES-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'es-ES-Neural2-C', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'es-ES-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'es-ES-Neural2-E', pitch: 0.5, speakingRate: 0.98 }
  },
  'es-US': {
    calm: { voice: 'es-US-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'es-US-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'es-US-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'es-US-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'fr-FR': {
    calm: { voice: 'fr-FR-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'fr-FR-Neural2-E', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'fr-FR-Neural2-C', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'fr-FR-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'fr-CA': {
    calm: { voice: 'fr-CA-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'fr-CA-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'fr-CA-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'fr-CA-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'de-DE': {
    calm: { voice: 'de-DE-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'de-DE-Neural2-F', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'de-DE-Neural2-C', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'de-DE-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'it-IT': {
    calm: { voice: 'it-IT-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'it-IT-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'it-IT-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'it-IT-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'pt-BR': {
    calm: { voice: 'pt-BR-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'pt-BR-Neural2-C', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'pt-BR-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'pt-BR-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'pt-PT': {
    calm: { voice: 'pt-PT-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'pt-PT-Neural2-D', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'pt-PT-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'pt-PT-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'ja-JP': {
    calm: { voice: 'ja-JP-Neural2-B', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'ja-JP-Neural2-D', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'ja-JP-Neural2-B', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'ja-JP-Neural2-B', pitch: 0.5, speakingRate: 0.98 }
  },
  'ko-KR': {
    calm: { voice: 'ko-KR-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'ko-KR-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'ko-KR-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'ko-KR-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'zh-CN': {
    calm: { voice: 'cmn-CN-Wavenet-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'cmn-CN-Wavenet-D', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'cmn-CN-Wavenet-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'cmn-CN-Wavenet-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'ru-RU': {
    calm: { voice: 'ru-RU-Wavenet-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'ru-RU-Wavenet-E', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'ru-RU-Wavenet-C', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'ru-RU-Wavenet-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'hi-IN': {
    calm: { voice: 'hi-IN-Neural2-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'hi-IN-Neural2-D', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'hi-IN-Neural2-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'hi-IN-Neural2-A', pitch: 0.5, speakingRate: 0.98 }
  },
  'ar-SA': {
    calm: { voice: 'ar-XA-Wavenet-A', pitch: 0, speakingRate: 0.95 },
    enthusiastic: { voice: 'ar-XA-Wavenet-D', pitch: 1.5, speakingRate: 1.05 },
    professional: { voice: 'ar-XA-Wavenet-A', pitch: -1, speakingRate: 1.0 },
    warm: { voice: 'ar-XA-Wavenet-A', pitch: 0.5, speakingRate: 0.98 }
  }
};

/**
 * Get voice configuration for Rachel's personality
 * CRITICAL: This ALWAYS returns female voices, ignoring userGender
 * Rachel's personality setting takes priority over any gender detection
 */
export function getVoiceForPersonality(
  languageCode: string,
  personality: 'calm' | 'enthusiastic' | 'professional' | 'warm' = 'calm'
): { voice: string; pitch?: number; speakingRate?: number } {
  // Get personality-specific voices for this language
  const personalityVoices = RACHEL_PERSONALITY_VOICES[languageCode];
  
  if (personalityVoices && personalityVoices[personality]) {
    return personalityVoices[personality];
  }
  
  // Fallback to calm female voice for this language
  if (personalityVoices && personalityVoices.calm) {
    return personalityVoices.calm;
  }
  
  // Ultimate fallback: English calm voice
  return RACHEL_PERSONALITY_VOICES['en-US'].calm;
}

export const VOICE_MAPPING = {
  // English - Neural2 voices
  'en-US': {
    male: 'en-US-Neural2-D',    // Male voice
    female: 'en-US-Neural2-F',  // Female voice (original default)
  },
  'en-GB': {
    male: 'en-GB-Neural2-B',
    female: 'en-GB-Neural2-A',
  },

  // Spanish - Neural2 voices
  'es-ES': {
    male: 'es-ES-Neural2-B',
    female: 'es-ES-Neural2-A',
  },
  'es-US': {
    male: 'es-US-Neural2-B',
    female: 'es-US-Neural2-A',
  },

  // French - Neural2 voices
  'fr-FR': {
    male: 'fr-FR-Neural2-B',
    female: 'fr-FR-Neural2-A',
  },
  'fr-CA': {
    male: 'fr-CA-Neural2-B',
    female: 'fr-CA-Neural2-A',
  },

  // German - Neural2 voices
  'de-DE': {
    male: 'de-DE-Neural2-B',
    female: 'de-DE-Neural2-A',
  },

  // Italian - Neural2 voices
  'it-IT': {
    male: 'it-IT-Neural2-C',
    female: 'it-IT-Neural2-A',
  },

  // Portuguese - Neural2 voices
  'pt-BR': {
    male: 'pt-BR-Neural2-B',
    female: 'pt-BR-Neural2-A',
  },
  'pt-PT': {
    male: 'pt-PT-Neural2-B',
    female: 'pt-PT-Neural2-A',
  },

  // Japanese - Neural2 voices
  'ja-JP': {
    male: 'ja-JP-Neural2-C',
    female: 'ja-JP-Neural2-B',
  },

  // Korean - Neural2 voices
  'ko-KR': {
    male: 'ko-KR-Neural2-C',
    female: 'ko-KR-Neural2-A',
  },

  // Chinese - Neural2 voices
  'zh-CN': {
    male: 'cmn-CN-Wavenet-B',    // Mandarin male (WaveNet)
    female: 'cmn-CN-Wavenet-A',  // Mandarin female (WaveNet)
  },

  // Russian - WaveNet voices (Neural2 not available)
  'ru-RU': {
    male: 'ru-RU-Wavenet-B',
    female: 'ru-RU-Wavenet-A',
  },

  // Hindi - Basic voices (Neural2/WaveNet not available)
  'hi-IN': {
    male: 'hi-IN-Neural2-B',     // Will fallback to basic if not available
    female: 'hi-IN-Neural2-A',   // Will fallback to basic if not available
  },

  // Urdu - Basic voices (Neural2/WaveNet not available)
  'ur-PK': {
    male: 'ur-PK-Neural2-B',     // Will fallback to basic if not available
    female: 'ur-PK-Neural2-A',   // Will fallback to basic if not available
  },

  // Arabic - WaveNet voices
  'ar-SA': {
    male: 'ar-XA-Wavenet-B',     // Standard Arabic male
    female: 'ar-XA-Wavenet-A',   // Standard Arabic female
  },
} as const;

/**
 * @deprecated Use getVoiceForPersonality instead - Rachel is ALWAYS female
 * This function exists for backward compatibility only and now ALWAYS returns female voices
 */
export function getVoiceForLanguageAndGender(
  languageCode: string, 
  userGender: 'male' | 'female' | null | undefined
): string {
  // CRITICAL FIX: ALWAYS return female voice, ignore userGender parameter
  // Rachel's identity is female regardless of user preference
  const gender = 'female'; // Force female - no male voices allowed
  
  const voiceConfig = VOICE_MAPPING[languageCode as keyof typeof VOICE_MAPPING];
  
  if (voiceConfig) {
    return voiceConfig[gender];
  }
  
  // Fallback: ALWAYS construct female voice name
  return `${languageCode}-Neural2-A`;
}

/**
 * @deprecated Use getVoiceForPersonality instead
 * Get appropriate gender for voice API - now ALWAYS returns 'FEMALE'
 */
export function getVoiceGender(userGender: 'male' | 'female' | null | undefined): 'MALE' | 'FEMALE' {
  // CRITICAL FIX: ALWAYS return FEMALE to ensure Rachel's voice is consistently female
  return 'FEMALE';
}
