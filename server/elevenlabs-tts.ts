import fetch from 'node-fetch';

export class ElevenLabsTTS {
  private apiKey: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';

  constructor() {
    this.apiKey = process.env.ELEVENLABS_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ ELEVENLABS_API_KEY not configured - TTS will fall back to browser voices');
    }
  }

  async textToSpeech(text: string, voiceId: string = 'pNInz6obpgDQGcFmaJgB', modelId: string = 'eleven_turbo_v2'): Promise<Buffer> {
    if (!this.apiKey) {
      throw new Error('ElevenLabs API key not configured');
    }

    const url = `${this.baseUrl}/text-to-speech/${voiceId}`;
    
    const requestBody = {
      text: text,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.8,
        style: 0.2,
        use_speaker_boost: true
      }
    };

    console.log('🎤 ElevenLabs TTS request:', {
      voice_id: voiceId,
      model_id: modelId,
      text_length: text.length,
      text_preview: text.substring(0, 50) + '...'
    });

    // Retry logic for better reliability
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`🔄 ElevenLabs attempt ${attempt}/${maxRetries}`);
        
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Accept': 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': this.apiKey,
          },
          body: JSON.stringify(requestBody),
          timeout: 15000, // 15 second timeout
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`❌ ElevenLabs attempt ${attempt} failed:`, response.status, errorText);
          
          // If it's a 500 error, retry; otherwise, fail immediately
          if (response.status >= 500 && attempt < maxRetries) {
            console.log(`🔄 Retrying due to server error (${response.status})...`);
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
            continue;
          }
          
          throw new Error(`ElevenLabs API error: ${response.status} - ${errorText}`);
        }

        const audioBuffer = await response.buffer();
        console.log(`✅ ElevenLabs TTS successful on attempt ${attempt} - audio size:`, audioBuffer.length, 'bytes');
        
        return audioBuffer;
        
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        console.error(`❌ ElevenLabs attempt ${attempt} error:`, lastError.message);
        
        // If it's the last attempt, throw the error
        if (attempt === maxRetries) {
          break;
        }
        
        // Wait before retrying (exponential backoff)
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }

    // If we get here, all retries failed
    throw lastError || new Error('ElevenLabs TTS failed after all retries');
  }

  async getVoices() {
    if (!this.apiKey) {
      throw new Error('ElevenLabs API key not configured');
    }

    const response = await fetch(`${this.baseUrl}/voices`, {
      headers: {
        'xi-api-key': this.apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch voices: ${response.statusText}`);
    }

    return response.json();
  }

  isConfigured(): boolean {
    return !!this.apiKey;
  }
}

export const elevenLabsTTS = new ElevenLabsTTS();