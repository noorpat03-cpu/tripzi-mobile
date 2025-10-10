// Voice gender mapping for Google Cloud TTS
// Maps language codes to male and female voice names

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

export function getVoiceForLanguageAndGender(
  languageCode: string, 
  userGender: 'male' | 'female' | null | undefined
): string {
  // Default to female if no gender specified (backward compatible)
  const gender = userGender === 'male' ? 'male' : 'female';
  
  const voiceConfig = VOICE_MAPPING[languageCode as keyof typeof VOICE_MAPPING];
  
  if (voiceConfig) {
    return voiceConfig[gender];
  }
  
  // Fallback: try to construct a voice name
  if (gender === 'male') {
    return `${languageCode}-Neural2-B`;
  } else {
    return `${languageCode}-Neural2-A`;
  }
}

// Get appropriate gender for voice API ('MALE' or 'FEMALE')
export function getVoiceGender(userGender: 'male' | 'female' | null | undefined): 'MALE' | 'FEMALE' {
  return userGender === 'male' ? 'MALE' : 'FEMALE';
}
