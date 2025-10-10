// Puter.js Text-to-Speech Service
// Uses AWS Polly Generative engine for high-quality, natural-sounding voice
// Documentation: https://docs.puter.com/AI/txt2speech/

declare global {
  interface Window {
    puter?: {
      ai: {
        txt2speech: (
          text: string,
          options?: {
            voice?: string;
            engine?: 'standard' | 'neural' | 'generative';
            language?: string;
          }
        ) => Promise<HTMLAudioElement>;
      };
      auth: {
        isSignedIn: () => boolean;
        signIn: (options?: { attempt_temp_user_creation?: boolean }) => Promise<void>;
        signOut: () => Promise<void>;
        getUser: () => Promise<{ username: string; email?: string }>;
      };
    };
  }
}

export interface PuterTTSOptions {
  voice?: string; // Default: "Joanna"
  engine?: 'standard' | 'neural' | 'generative'; // Default: "generative"
  language?: string; // Default: "en-US"
}

export class PuterTTS {
  private defaultVoice = 'Joanna';
  private defaultEngine: 'generative' = 'generative'; // Use highest quality by default
  private maxChunkSize = 3000; // Puter.js limit

  constructor() {
    if (!this.isAvailable()) {
      console.warn('⚠️ Puter.js not loaded - TTS will not work');
    }
  }

  /**
   * Check if Puter.js is available
   */
  isAvailable(): boolean {
    return typeof window !== 'undefined' && !!window.puter?.ai?.txt2speech;
  }

  /**
   * Check if user is authenticated with Puter
   */
  isAuthenticated(): boolean {
    if (!this.isAvailable() || !window.puter?.auth) {
      return false;
    }
    return window.puter.auth.isSignedIn();
  }

  /**
   * Sign out of Puter account
   */
  async signOut(): Promise<void> {
    if (!this.isAvailable() || !window.puter?.auth) {
      throw new Error('Puter.js authentication is not available');
    }

    try {
      await window.puter.auth.signOut();
      console.log('✅ Signed out of Puter');
    } catch (error) {
      console.error('❌ Puter sign-out failed:', error);
      throw error;
    }
  }

  /**
   * Sign in to Puter silently with automatic temp user creation
   * This provides seamless UX - users never see Puter authentication
   * @param forceNew - If true, signs out first to create a fresh account
   * @returns Promise that resolves when sign-in is complete
   */
  async signIn(forceNew: boolean = false): Promise<void> {
    if (!this.isAvailable() || !window.puter?.auth) {
      throw new Error('Puter.js authentication is not available');
    }

    try {
      // If forcing new account, sign out first
      if (forceNew && this.isAuthenticated()) {
        console.log('🔄 Signing out of old Puter account to create fresh one...');
        await this.signOut();
      }

      // Silent authentication: automatically creates temporary Puter user
      // User never sees popup or knows about Puter infrastructure
      await window.puter.auth.signIn({
        attempt_temp_user_creation: true
      });
      console.log('✅ Puter authenticated silently (temp user)');
      
      // Get user info for logging
      const user = await window.puter.auth.getUser();
      console.log('🎙️ Puter temp user created:', user.username);
    } catch (error) {
      console.error('❌ Puter silent auth failed:', error);
      throw error;
    }
  }

  /**
   * Get authenticated user info
   */
  async getUser(): Promise<{ username: string; email?: string } | null> {
    if (!this.isAuthenticated() || !window.puter?.auth) {
      return null;
    }

    try {
      return await window.puter.auth.getUser();
    } catch (error) {
      console.error('❌ Failed to get Puter user:', error);
      return null;
    }
  }

  /**
   * Convert text to speech using Puter.js Generative engine
   * @param text - The text to convert to speech (max 3000 chars per chunk)
   * @param options - Optional voice, engine, and language settings
   * @returns Promise<HTMLAudioElement> - Audio element ready to play
   */
  async textToSpeech(
    text: string,
    options?: PuterTTSOptions
  ): Promise<HTMLAudioElement> {
    if (!this.isAvailable()) {
      throw new Error('Puter.js is not available. Make sure the script is loaded.');
    }

    // Enforce authentication before making TTS request
    if (!this.isAuthenticated()) {
      throw new Error('Puter authentication required. Please sign in first.');
    }

    // Validate text length
    if (!text || text.trim().length === 0) {
      throw new Error('Text cannot be empty');
    }

    const voice = options?.voice || this.defaultVoice;
    const engine = options?.engine || this.defaultEngine;
    const language = options?.language || 'en-US';

    console.log('🎤 Puter TTS request:', {
      engine,
      voice,
      language,
      text_length: text.length,
      text_preview: text.substring(0, 50) + (text.length > 50 ? '...' : ''),
    });

    try {
      // If text is too long, use only first chunk
      // (In production, you might want to split and queue multiple chunks)
      const textToSpeak = text.length > this.maxChunkSize 
        ? text.substring(0, this.maxChunkSize)
        : text;

      if (text.length > this.maxChunkSize) {
        console.warn(
          `⚠️ Text truncated from ${text.length} to ${this.maxChunkSize} characters (Puter.js limit)`
        );
      }

      const audio = await window.puter!.ai.txt2speech(textToSpeak, {
        voice,
        engine,
        language,
      });

      console.log('✅ Puter TTS successful - ready to play');
      return audio;
    } catch (error) {
      console.error('❌ Puter TTS error:', error);
      throw error;
    }
  }

  /**
   * Get supported languages
   * Full list from AWS Polly: https://docs.puter.com/AI/txt2speech/
   */
  getSupportedLanguages(): string[] {
    return [
      'arb', // Arabic (Standard)
      'ar-AE', // Arabic (UAE)
      'ca-ES', // Catalan
      'yue-CN', // Chinese (Cantonese)
      'cmn-CN', // Chinese (Mandarin)
      'da-DK', // Danish
      'nl-BE', // Dutch (Belgian)
      'nl-NL', // Dutch
      'en-AU', // English (Australian)
      'en-GB', // English (British)
      'en-IN', // English (Indian)
      'en-IE', // English (Irish)
      'en-NZ', // English (New Zealand)
      'en-ZA', // English (South African)
      'en-US', // English (US)
      'en-GB-WLS', // English (Welsh)
      'fi-FI', // Finnish
      'fr-FR', // French
      'fr-BE', // French (Belgian)
      'fr-CA', // French (Canadian)
      'de-DE', // German
      'de-AT', // German (Austrian)
      'de-CH', // German (Swiss)
      'hi-IN', // Hindi
      'is-IS', // Icelandic
      'it-IT', // Italian
      'ja-JP', // Japanese
      'ko-KR', // Korean
      'nb-NO', // Norwegian
      'pl-PL', // Polish
      'pt-BR', // Portuguese (Brazilian)
      'pt-PT', // Portuguese (European)
      'ro-RO', // Romanian
      'ru-RU', // Russian
      'es-ES', // Spanish (European)
      'es-MX', // Spanish (Mexican)
      'es-US', // Spanish (US)
      'sv-SE', // Swedish
      'tr-TR', // Turkish
      'cy-GB', // Welsh
      'cs-CZ', // Czech
    ];
  }

  /**
   * Map language codes to Puter-supported codes
   * Returns null if no suitable mapping exists (use browser fallback)
   */
  mapLanguageCode(langCode: string): string | null {
    const code = langCode.toLowerCase();
    const supportedLanguages = this.getSupportedLanguages().map(l => l.toLowerCase());
    
    // If already supported, return as-is
    if (supportedLanguages.includes(code)) {
      return langCode;
    }

    // Language mapping for unsupported codes
    const languageMap: Record<string, string> = {
      // Arabic variants → Standard Arabic
      'ar': 'arb',
      'ar-sa': 'arb', // Saudi Arabia
      'ar-eg': 'arb', // Egypt
      'ar-ma': 'arb', // Morocco
      'ar-iq': 'arb', // Iraq
      'ar-dz': 'arb', // Algeria
      'ar-tn': 'arb', // Tunisia
      'ar-ly': 'arb', // Libya
      
      // Urdu → No mapping (uses Arabic script, not supported by Puter)
      // Will fall back to browser voice which may have better Urdu support
      
      // English variants
      'en': 'en-US',
      
      // Spanish variants
      'es': 'es-ES',
      'es-ar': 'es-MX', // Argentina
      'es-cl': 'es-MX', // Chile
      'es-co': 'es-MX', // Colombia
      
      // French variants
      'fr': 'fr-FR',
      
      // German variants  
      'de': 'de-DE',
      
      // Portuguese variants
      'pt': 'pt-PT',
      
      // Chinese variants
      'zh': 'cmn-CN',
      'zh-cn': 'cmn-CN',
      'zh-tw': 'cmn-CN',
    };

    const mapped = languageMap[code];
    if (mapped) {
      console.log(`🗺️ Mapped language code: ${langCode} → ${mapped}`);
      return mapped;
    }

    // No mapping found - use browser fallback
    console.log(`⚠️ Language ${langCode} not supported by Puter - will use browser fallback`);
    return null;
  }

  /**
   * Get available voices for different languages
   * Note: This is a subset - full list at https://docs.aws.amazon.com/polly/latest/dg/available-voices.html
   */
  getPopularVoices(): Record<string, { name: string; gender: string }[]> {
    return {
      'en-US': [
        { name: 'Joanna', gender: 'Female' },
        { name: 'Matthew', gender: 'Male' },
        { name: 'Ivy', gender: 'Female' },
        { name: 'Justin', gender: 'Male' },
      ],
      'en-GB': [
        { name: 'Amy', gender: 'Female' },
        { name: 'Brian', gender: 'Male' },
        { name: 'Emma', gender: 'Female' },
      ],
      'es-ES': [
        { name: 'Lucia', gender: 'Female' },
        { name: 'Enrique', gender: 'Male' },
      ],
      'fr-FR': [
        { name: 'Celine', gender: 'Female' },
        { name: 'Mathieu', gender: 'Male' },
      ],
      'de-DE': [
        { name: 'Marlene', gender: 'Female' },
        { name: 'Hans', gender: 'Male' },
      ],
      'hi-IN': [
        { name: 'Aditi', gender: 'Female' },
        { name: 'Kajal', gender: 'Female' },
      ],
      'arb': [
        { name: 'Zeina', gender: 'Female' },
        { name: 'Hala', gender: 'Female' },
      ],
      'ar-AE': [
        { name: 'Hala', gender: 'Female' },
      ],
      'ja-JP': [
        { name: 'Mizuki', gender: 'Female' },
        { name: 'Takumi', gender: 'Male' },
      ],
      'ko-KR': [
        { name: 'Seoyeon', gender: 'Female' },
      ],
      'cmn-CN': [
        { name: 'Zhiyu', gender: 'Female' },
      ],
      'pt-BR': [
        { name: 'Camila', gender: 'Female' },
        { name: 'Ricardo', gender: 'Male' },
      ],
      'ru-RU': [
        { name: 'Tatyana', gender: 'Female' },
        { name: 'Maxim', gender: 'Male' },
      ],
      'it-IT': [
        { name: 'Bianca', gender: 'Female' },
        { name: 'Giorgio', gender: 'Male' },
      ],
    };
  }

  /**
   * Get the best voice for a given language
   * Returns null if no specific voice is found (will use Joanna as default)
   */
  getVoiceForLanguage(languageCode: string): string | null {
    const voices = this.getPopularVoices();
    const languageVoices = voices[languageCode];
    
    if (languageVoices && languageVoices.length > 0) {
      // Return first female voice (or first available)
      return languageVoices[0].name;
    }

    // Check for language prefix match (e.g., 'en' matches 'en-US')
    const langPrefix = languageCode.split('-')[0];
    for (const [code, voiceList] of Object.entries(voices)) {
      if (code.startsWith(langPrefix) && voiceList.length > 0) {
        return voiceList[0].name;
      }
    }

    return null; // Will use default voice
  }

  /**
   * Get the best engine for a given voice
   * Not all voices support all engines. This returns the best available.
   * Priority: generative > neural > standard
   * 
   * Engine support by voice:
   * - Generative: Only English voices (Joanna, Amy, Brian, etc.)
   * - Neural: Some English and other languages
   * - Standard: All voices (universal fallback)
   */
  getEngineForVoice(voice: string): 'generative' | 'neural' | 'standard' {
    // Voices that support "generative" engine (highest quality)
    // Only certain English voices support this
    const generativeVoices = [
      'Joanna', 'Matthew', 'Ruth', 'Stephen', // English (US)
      'Amy', 'Brian', 'Emma', // English (UK)
      'Olivia', 'Arthur', // English (other)
      'Aria', // English (NZ)
      'Ayanda', // English (SA)
    ];

    // Voices that support "neural" engine
    // These are voices that have neural but not generative
    const neuralVoices = [
      'Ivy', 'Justin', 'Kendra', 'Kimberly', 'Salli', // English (US)
      'Raveena', // English (IN)
      'Lupe', 'Mia', 'Penelope', // Spanish
      'Giorgio', 'Bianca', // Italian
      'Lea', 'Remi', // French
      'Vicki', 'Marlene', 'Hans', // German
      'Camila', 'Ricardo', 'Vitoria', // Portuguese
      'Conchita', 'Enrique', 'Lucia', // Spanish (EU)
    ];

    // If this voice supports generative, use it
    if (generativeVoices.includes(voice)) {
      return 'generative';
    }

    // If this voice supports neural, use it
    if (neuralVoices.includes(voice)) {
      return 'neural';
    }

    // Otherwise use standard (works for all voices)
    // This includes: Aditi (Hindi), Zeina (Arabic), and most international voices
    return 'standard';
  }
}

// Export singleton instance
export const puterTTS = new PuterTTS();
