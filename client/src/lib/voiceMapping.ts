// Voice mapping system for Rachel AI
// Supports both male and female voices across all personalities and languages
// Defaults to female voice (Rachel's core identity) unless explicitly requested
//
// **VOICE QUALITY UPGRADE (Nov 2025):**
// - English (en-US): Now uses Chirp 3 HD voices - Google's most human-like TTS with natural intonation
// - Other languages: Still use Neural2 (high quality, more cost-effective for multilingual support)
// - Chirp 3 HD voices don't support pitch/speakingRate but have superior natural quality
// - Cost: ~$30/million chars (vs Neural2 $16/M, still 5-7x cheaper than ElevenLabs $165-220/M)

export type VoiceGender = 'male' | 'female';
export type VoicePersonality = 'calm' | 'enthusiastic' | 'professional' | 'warm';

export interface VoiceConfig {
  voice: string;
  pitch?: number;
  speakingRate?: number;
}

// Dual-gender voice profiles per personality and language
// Each personality has both male and female voice options
export const VOICE_PROFILES: Record<string, Record<VoicePersonality, Record<VoiceGender, VoiceConfig>>> = {
  'en-US': {
    calm: {
      female: { voice: 'en-US-Chirp3-HD-Kore' },      // Soft, natural intonation (Chirp 3 HD - most human-like!)
      male: { voice: 'en-US-Chirp3-HD-Achernar' }     // Calm male voice (Chirp 3 HD)
    },
    enthusiastic: {
      female: { voice: 'en-US-Chirp3-HD-Zephyr' },    // Bright, energetic (Chirp 3 HD)
      male: { voice: 'en-US-Chirp3-HD-Puck' }         // Enthusiastic male voice
    },
    professional: {
      female: { voice: 'en-US-Chirp3-HD-Leda' },      // Clear, professional (Chirp 3 HD)
      male: { voice: 'en-US-Chirp3-HD-Achird' }       // Professional male voice (Chirp 3 HD)
    },
    warm: {
      female: { voice: 'en-US-Chirp3-HD-Aoede' },     // Friendly, welcoming (Chirp 3 HD)
      male: { voice: 'en-US-Chirp3-HD-Orus' }         // Warm male voice
    }
  },
  'en-GB': {
    calm: {
      female: { voice: 'en-GB-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'en-GB-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'en-GB-Neural2-C', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'en-GB-Neural2-D', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'en-GB-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'en-GB-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'en-GB-Neural2-F', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'en-GB-Neural2-D', pitch: 0, speakingRate: 0.98 }
    }
  },
  'es-ES': {
    calm: {
      female: { voice: 'es-ES-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'es-ES-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'es-ES-Neural2-C', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'es-ES-Neural2-F', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'es-ES-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'es-ES-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'es-ES-Neural2-E', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'es-ES-Neural2-D', pitch: 0, speakingRate: 0.98 }
    }
  },
  'es-US': {
    calm: {
      female: { voice: 'es-US-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'es-US-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'es-US-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'es-US-Neural2-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'es-US-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'es-US-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'es-US-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'es-US-Neural2-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'fr-FR': {
    calm: {
      female: { voice: 'fr-FR-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'fr-FR-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'fr-FR-Neural2-E', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'fr-FR-Neural2-D', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'fr-FR-Neural2-C', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'fr-FR-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'fr-FR-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'fr-FR-Neural2-D', pitch: 0, speakingRate: 0.98 }
    }
  },
  'fr-CA': {
    calm: {
      female: { voice: 'fr-CA-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'fr-CA-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'fr-CA-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'fr-CA-Neural2-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'fr-CA-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'fr-CA-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'fr-CA-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'fr-CA-Neural2-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'de-DE': {
    calm: {
      female: { voice: 'de-DE-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'de-DE-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'de-DE-Neural2-F', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'de-DE-Neural2-D', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'de-DE-Neural2-C', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'de-DE-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'de-DE-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'de-DE-Neural2-D', pitch: 0, speakingRate: 0.98 }
    }
  },
  'it-IT': {
    calm: {
      female: { voice: 'it-IT-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'it-IT-Neural2-C', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'it-IT-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'it-IT-Neural2-D', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'it-IT-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'it-IT-Neural2-C', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'it-IT-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'it-IT-Neural2-D', pitch: 0, speakingRate: 0.98 }
    }
  },
  'pt-BR': {
    calm: {
      female: { voice: 'pt-BR-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'pt-BR-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'pt-BR-Neural2-C', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'pt-BR-Neural2-B', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'pt-BR-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'pt-BR-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'pt-BR-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'pt-BR-Neural2-B', pitch: 0, speakingRate: 0.98 }
    }
  },
  'pt-PT': {
    calm: {
      female: { voice: 'pt-PT-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'pt-PT-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'pt-PT-Neural2-D', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'pt-PT-Neural2-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'pt-PT-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'pt-PT-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'pt-PT-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'pt-PT-Neural2-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'ja-JP': {
    calm: {
      female: { voice: 'ja-JP-Neural2-B', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'ja-JP-Neural2-C', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'ja-JP-Neural2-D', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'ja-JP-Neural2-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'ja-JP-Neural2-B', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'ja-JP-Neural2-C', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'ja-JP-Neural2-B', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'ja-JP-Neural2-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'ko-KR': {
    calm: {
      female: { voice: 'ko-KR-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'ko-KR-Neural2-C', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'ko-KR-Neural2-B', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'ko-KR-Neural2-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'ko-KR-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'ko-KR-Neural2-C', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'ko-KR-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'ko-KR-Neural2-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'zh-CN': {
    calm: {
      female: { voice: 'cmn-CN-Wavenet-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'cmn-CN-Wavenet-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'cmn-CN-Wavenet-D', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'cmn-CN-Wavenet-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'cmn-CN-Wavenet-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'cmn-CN-Wavenet-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'cmn-CN-Wavenet-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'cmn-CN-Wavenet-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'ru-RU': {
    calm: {
      female: { voice: 'ru-RU-Wavenet-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'ru-RU-Wavenet-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'ru-RU-Wavenet-E', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'ru-RU-Wavenet-D', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'ru-RU-Wavenet-C', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'ru-RU-Wavenet-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'ru-RU-Wavenet-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'ru-RU-Wavenet-D', pitch: 0, speakingRate: 0.98 }
    }
  },
  'hi-IN': {
    calm: {
      female: { voice: 'hi-IN-Neural2-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'hi-IN-Neural2-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'hi-IN-Neural2-D', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'hi-IN-Neural2-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'hi-IN-Neural2-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'hi-IN-Neural2-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'hi-IN-Neural2-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'hi-IN-Neural2-C', pitch: 0, speakingRate: 0.98 }
    }
  },
  'ar-SA': {
    calm: {
      female: { voice: 'ar-XA-Wavenet-A', pitch: 0, speakingRate: 0.95 },
      male: { voice: 'ar-XA-Wavenet-B', pitch: -0.5, speakingRate: 0.95 }
    },
    enthusiastic: {
      female: { voice: 'ar-XA-Wavenet-D', pitch: 1.5, speakingRate: 1.05 },
      male: { voice: 'ar-XA-Wavenet-C', pitch: 1.0, speakingRate: 1.05 }
    },
    professional: {
      female: { voice: 'ar-XA-Wavenet-A', pitch: -1, speakingRate: 1.0 },
      male: { voice: 'ar-XA-Wavenet-B', pitch: -1.5, speakingRate: 1.0 }
    },
    warm: {
      female: { voice: 'ar-XA-Wavenet-A', pitch: 0.5, speakingRate: 0.98 },
      male: { voice: 'ar-XA-Wavenet-C', pitch: 0, speakingRate: 0.98 }
    }
  }
};

/**
 * Get voice configuration based on language, personality, and gender
 * Defaults to female voice (Rachel's core identity) if gender not specified
 * 
 * @param languageCode - Language code (e.g., 'en-US', 'es-ES')
 * @param personality - Voice personality ('calm', 'enthusiastic', 'professional', 'warm')
 * @param gender - Voice gender ('male' or 'female'), defaults to 'female'
 * @returns Voice configuration with voice name, pitch, and speaking rate
 */
export function getVoiceForPersonality(
  languageCode: string,
  personality: VoicePersonality = 'calm',
  gender: VoiceGender = 'female'
): VoiceConfig {
  // Get personality-specific voices for this language
  const personalityVoices = VOICE_PROFILES[languageCode];
  
  if (personalityVoices && personalityVoices[personality]) {
    const genderVoice = personalityVoices[personality][gender];
    if (genderVoice) {
      return genderVoice;
    }
  }
  
  // Fallback to calm voice for this language with specified gender
  if (personalityVoices && personalityVoices.calm) {
    const genderVoice = personalityVoices.calm[gender];
    if (genderVoice) {
      return genderVoice;
    }
  }
  
  // Ultimate fallback: English calm female voice (Rachel's default)
  return VOICE_PROFILES['en-US'].calm.female;
}

/**
 * Get voice name and gender for Google Cloud TTS API
 * Defaults to female voice (Rachel's core identity) if not specified
 * 
 * @param languageCode - Language code (e.g., 'en-US', 'es-ES')
 * @param gender - Preferred gender ('male' or 'female'), defaults to 'female'
 * @returns Object with voice name and API gender string
 */
export function getVoiceForLanguageAndGender(
  languageCode: string, 
  gender: VoiceGender = 'female'
): { voice: string; gender: 'MALE' | 'FEMALE' } {
  // Get calm personality voice with specified gender
  const voiceConfig = getVoiceForPersonality(languageCode, 'calm', gender);
  
  return {
    voice: voiceConfig.voice,
    gender: gender === 'male' ? 'MALE' : 'FEMALE'
  };
}

/**
 * Get API gender string from voice gender preference
 * Defaults to FEMALE (Rachel's core identity) if not specified
 * 
 * @param gender - Voice gender preference ('male' or 'female')
 * @returns API gender string ('MALE' or 'FEMALE')
 */
export function getVoiceGender(gender: VoiceGender = 'female'): 'MALE' | 'FEMALE' {
  return gender === 'male' ? 'MALE' : 'FEMALE';
}
