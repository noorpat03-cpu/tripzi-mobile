import { TextToSpeechClient, protos } from '@google-cloud/text-to-speech';

export class GoogleCloudTTS {
  private client: TextToSpeechClient | null = null;
  private apiKey: string;

  constructor() {
    this.apiKey = process.env.GOOGLE_CLOUD_TTS_API_KEY || '';
    
    if (!this.apiKey) {
      console.warn('⚠️ GOOGLE_CLOUD_TTS_API_KEY not configured - TTS will fall back to browser voices');
    } else {
      // Initialize client with API key authentication
      this.client = new TextToSpeechClient({
        apiKey: this.apiKey,
      });
      console.log('✅ Google Cloud TTS initialized');
    }
  }

  /**
   * Clean text for speech - remove URLs, stage directions, emojis, and formatting
   */
  private cleanTextForSpeech(text: string): string {
    let cleaned = text;
    
    // CRITICAL: Remove ALL URLs (they sound terrible when spoken!)
    // Remove markdown-style URLs: [text](url)
    cleaned = cleaned.replace(/\[([^\]]+)\]\(https?:\/\/[^\)]+\)/g, '$1');
    
    // Remove plain URLs with or without parentheses
    cleaned = cleaned.replace(/\(https?:\/\/[^\s\)]+\)/g, '');
    cleaned = cleaned.replace(/https?:\/\/[^\s,\)]+/g, '');
    
    // Remove citation patterns like "(Sources: [Name])" 
    cleaned = cleaned.replace(/\(Sources?:[^)]+\)/gi, '');
    cleaned = cleaned.replace(/\*\(Sources?:[^)]+\)\*/gi, '');
    
    // Remove content between asterisks (*smiles*, *laughs*, etc.)
    cleaned = cleaned.replace(/\*[^*]+\*/g, '');
    
    // Remove markdown bold/italic formatting
    cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1'); // **bold** -> bold
    cleaned = cleaned.replace(/\*([^*]+)\*/g, '$1'); // *italic* -> italic
    
    // Remove stage directions in brackets [like this]
    cleaned = cleaned.replace(/\[([^\]]+)\]/g, '');
    
    // Remove hashtags and emoji placeholders
    cleaned = cleaned.replace(/#{1,6}\s/g, ''); // Remove markdown headers
    cleaned = cleaned.replace(/---/g, ''); // Remove horizontal rules
    
    // Clean up multiple dashes/separators
    cleaned = cleaned.replace(/\s*-{2,}\s*/g, ' ');
    
    // Remove extra whitespace
    cleaned = cleaned.replace(/\s+/g, ' ').trim();
    
    return cleaned;
  }

  async textToSpeech(
    text: string,
    languageCode: string = 'en-US',
    voiceName?: string,
    voiceGender?: 'MALE' | 'FEMALE' | 'NEUTRAL',
    pitch?: number,
    speakingRate?: number
  ): Promise<Buffer> {
    if (!this.client || !this.apiKey) {
      throw new Error('Google Cloud TTS not configured');
    }

    // Clean text for speech - remove stage directions and formatting
    const cleanedText = this.cleanTextForSpeech(text);

    // Build the voice selection parameters
    const voice: protos.google.cloud.texttospeech.v1.IVoiceSelectionParams = {
      languageCode: languageCode,
    };

    // Add voice name if specified (e.g., 'en-US-Neural2-F' for WaveNet female)
    if (voiceName) {
      voice.name = voiceName;
    } else if (voiceGender) {
      // Map string to enum
      voice.ssmlGender = voiceGender === 'MALE' 
        ? protos.google.cloud.texttospeech.v1.SsmlVoiceGender.MALE
        : voiceGender === 'FEMALE'
        ? protos.google.cloud.texttospeech.v1.SsmlVoiceGender.FEMALE
        : protos.google.cloud.texttospeech.v1.SsmlVoiceGender.NEUTRAL;
    }

    // Detect if using Chirp 3 HD voices (they don't support pitch/speakingRate)
    const isChirp3HD = voiceName?.includes('Chirp3-HD') || voiceName?.includes('Chirp3HD');

    // Configure audio output with personality-based adjustments
    const audioConfig: protos.google.cloud.texttospeech.v1.IAudioConfig = {
      audioEncoding: protos.google.cloud.texttospeech.v1.AudioEncoding.MP3,
      // Chirp 3 HD voices don't support speakingRate and pitch - use defaults only
      ...(isChirp3HD ? {} : {
        speakingRate: speakingRate || 1.0,
        pitch: pitch !== undefined ? pitch : 0.0,
      })
    };

    const request: protos.google.cloud.texttospeech.v1.ISynthesizeSpeechRequest = {
      input: { text: cleanedText },
      voice: voice,
      audioConfig: audioConfig,
    };

    console.log('🎤 Google Cloud TTS request:', {
      language: languageCode,
      voice: voiceName || `${voiceGender || 'FEMALE'} voice`,
      model: isChirp3HD ? 'Chirp 3 HD (premium quality)' : 'Neural2/WaveNet',
      supports_pitch_rate: !isChirp3HD,
      original_length: text.length,
      cleaned_length: cleanedText.length,
      text_preview: cleanedText.substring(0, 50) + '...'
    });

    try {
      const [response] = await this.client.synthesizeSpeech(request);
      
      if (!response.audioContent) {
        throw new Error('No audio content received from Google Cloud TTS');
      }

      // Convert Uint8Array to Buffer
      const audioBuffer = Buffer.from(response.audioContent as Uint8Array);
      
      console.log('✅ Google Cloud TTS successful - audio size:', audioBuffer.length, 'bytes');
      
      return audioBuffer;
      
    } catch (error) {
      console.error('❌ Google Cloud TTS error:', error);
      throw error;
    }
  }

  async listVoices(languageCode?: string) {
    if (!this.client || !this.apiKey) {
      throw new Error('Google Cloud TTS not configured');
    }

    try {
      const [response] = await this.client.listVoices({
        languageCode: languageCode,
      });

      return response.voices || [];
    } catch (error) {
      console.error('❌ Failed to list Google Cloud voices:', error);
      throw error;
    }
  }

  isConfigured(): boolean {
    return !!this.client && !!this.apiKey;
  }
}

export const googleCloudTTS = new GoogleCloudTTS();
