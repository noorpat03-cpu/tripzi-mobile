import fetch from 'node-fetch';

// V3 Voice Presets with 80% discount profile
export const V3_VOICE_PRESETS = {
  'rachel': { voiceId: 'oWAxZDx7w5VEj9dCyTzz', name: 'Rachel - Professional', model: 'eleven_multilingual_v3' },
  'numa': { voiceId: 'IKne3meq5aSrNwlLFXcK', name: 'Numa - Premium Travel Guide', model: 'eleven_multilingual_v3' },
  'marcus': { voiceId: 'EXAVITQu4vr4xnSDxMaL', name: 'Marcus - Deep & Warm', model: 'eleven_multilingual_v3' },
  'sarah': { voiceId: '3SE7tTaEmiBYAMvL1KPH', name: 'Sarah - Bright & Friendly', model: 'eleven_multilingual_v3' },
  'james': { voiceId: 'pNInz6obpgDQGcFmaJgB', name: 'James - Calm & Assured', model: 'eleven_multilingual_v3' }
};

export class ElevenLabsTTS {
  private apiKey: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';
  private textCache: Map<string, Buffer> = new Map();

  constructor() {
    this.apiKey = process.env.ELEVENLABS_API_KEY || '';
    if (!this.apiKey) {
      console.warn('⚠️ ELEVENLABS_API_KEY not configured - TTS will fall back to browser voices');
    } else {
      console.log('✅ ElevenLabs V3 TTS initialized with premium voice presets (80% discount plan)');
    }
  }

  /**
   * Split long text into sentences for parallel processing
   */
  private splitIntoSentences(text: string, maxChunkSize: number = 300): string[] {
    const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
    const chunks: string[] = [];
    let currentChunk = '';
    
    for (const sentence of sentences) {
      const trimmedSentence = sentence.trim();
      
      if (currentChunk.length > 0 && (currentChunk.length + trimmedSentence.length + 1) > maxChunkSize) {
        chunks.push(currentChunk.trim());
        currentChunk = trimmedSentence;
      } else {
        currentChunk = currentChunk.length > 0 
          ? currentChunk + ' ' + trimmedSentence 
          : trimmedSentence;
      }
      
      if (currentChunk.length >= 250) {
        chunks.push(currentChunk.trim());
        currentChunk = '';
      }
    }
    
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks.length > 0 ? chunks : [text];
  }

  private getCacheKey(voiceId: string, text: string): string {
    return `${voiceId}:${text.substring(0, 100)}`;
  }

  async textToSpeech(text: string, voiceId: string = 'oWAxZDx7w5VEj9dCyTzz', modelId: string = 'eleven_multilingual_v3', languageCode?: string): Promise<Buffer> {
    if (!this.apiKey) {
      throw new Error('ElevenLabs API key not configured');
    }

    // Check cache first
    const cacheKey = this.getCacheKey(voiceId, text);
    const cached = this.textCache.get(cacheKey);
    if (cached) {
      console.log(`🎯 ElevenLabs cache HIT - returning ${cached.length} bytes`);
      return cached;
    }

    // For long text, use parallel chunk processing
    if (text.length > 300) {
      return this.textToSpeechChunked(text, voiceId, modelId, languageCode);
    }

    const url = `${this.baseUrl}/text-to-speech/${voiceId}`;
    
    const requestBody: any = {
      text: text,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.85,
        style: 0.3,
        use_speaker_boost: true
      }
    };

    if (languageCode && modelId === 'eleven_multilingual_v3') {
      requestBody.language_code = languageCode;
    }

    console.log('🎤 ElevenLabs V3 TTS request:', {
      voice_id: voiceId,
      model_id: modelId,
      text_length: text.length
    });

    const maxRetries = 3;
    let lastError: Error | null = null;
    const startTime = Date.now();

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Accept': 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': this.apiKey,
          },
          body: JSON.stringify(requestBody),
          timeout: 15000,
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.error(`❌ ElevenLabs attempt ${attempt} failed:`, response.status);
          
          if (response.status >= 500 && attempt < maxRetries) {
            await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
            continue;
          }
          
          throw new Error(`ElevenLabs API error: ${response.status}`);
        }

        const audioBuffer = await response.buffer();
        const latency = Date.now() - startTime;
        
        // Cache the result
        this.textCache.set(cacheKey, audioBuffer);
        
        console.log(`✅ ElevenLabs TTS success in ${latency}ms - audio size: ${audioBuffer.length} bytes`);
        return audioBuffer;
        
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        if (attempt === maxRetries) break;
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }

    throw lastError || new Error('ElevenLabs TTS failed after retries');
  }

  /**
   * ULTRA-LOW LATENCY: Process chunks in PARALLEL
   * First chunk ready in ~500ms, no pauses between chunks
   */
  private async textToSpeechChunked(text: string, voiceId: string, modelId: string, languageCode?: string): Promise<Buffer> {
    const chunks = this.splitIntoSentences(text, 300);
    console.log(`🔊 ElevenLabs chunked: ${chunks.length} chunks, processing IN PARALLEL for low latency`);

    const startTime = Date.now();
    
    // Generate ALL chunks in PARALLEL (not sequentially)
    const chunkPromises = chunks.map((chunk, index) =>
      this.textToSpeechSingle(chunk, voiceId, modelId, languageCode).then(buffer => {
        const latency = Date.now() - startTime;
        console.log(`  ✅ Chunk ${index + 1}/${chunks.length} ready in ${latency}ms`);
        return buffer;
      })
    );

    const audioBuffers = await Promise.all(chunkPromises);
    const totalLatency = Date.now() - startTime;
    console.log(`✅ All chunks ready in ${totalLatency}ms - concatenating...`);

    return Buffer.concat(audioBuffers);
  }

  /**
   * Single chunk TTS without chunking
   */
  private async textToSpeechSingle(text: string, voiceId: string, modelId: string, languageCode?: string): Promise<Buffer> {
    const cacheKey = this.getCacheKey(voiceId, text);
    const cached = this.textCache.get(cacheKey);
    if (cached) return cached;

    const url = `${this.baseUrl}/text-to-speech/${voiceId}`;
    const requestBody: any = {
      text: text,
      model_id: modelId,
      voice_settings: {
        stability: 0.5,
        similarity_boost: 0.85,
        style: 0.3,
        use_speaker_boost: true
      }
    };

    if (languageCode && modelId === 'eleven_multilingual_v3') {
      requestBody.language_code = languageCode;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': this.apiKey,
      },
      body: JSON.stringify(requestBody),
      timeout: 15000,
    });

    if (!response.ok) {
      throw new Error(`ElevenLabs API error: ${response.status}`);
    }

    const audioBuffer = await response.buffer();
    this.textCache.set(cacheKey, audioBuffer);
    return audioBuffer;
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