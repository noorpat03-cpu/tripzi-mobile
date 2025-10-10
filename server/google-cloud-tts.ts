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

  async textToSpeech(
    text: string,
    languageCode: string = 'en-US',
    voiceName?: string,
    voiceGender?: 'MALE' | 'FEMALE' | 'NEUTRAL'
  ): Promise<Buffer> {
    if (!this.client || !this.apiKey) {
      throw new Error('Google Cloud TTS not configured');
    }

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

    // Configure audio output
    const audioConfig: protos.google.cloud.texttospeech.v1.IAudioConfig = {
      audioEncoding: protos.google.cloud.texttospeech.v1.AudioEncoding.MP3,
      speakingRate: 1.0, // Normal speed
      pitch: 0.0, // Normal pitch
    };

    const request: protos.google.cloud.texttospeech.v1.ISynthesizeSpeechRequest = {
      input: { text: text },
      voice: voice,
      audioConfig: audioConfig,
    };

    console.log('🎤 Google Cloud TTS request:', {
      language: languageCode,
      voice: voiceName || `${voiceGender || 'FEMALE'} voice`,
      text_length: text.length,
      text_preview: text.substring(0, 50) + '...'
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
