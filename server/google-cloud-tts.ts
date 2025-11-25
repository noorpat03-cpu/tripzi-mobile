import { TextToSpeechClient, protos } from '@google-cloud/text-to-speech';
import { createHash } from 'crypto';

interface CacheEntry {
  audioBuffer: Buffer;
  timestamp: number;
  accessCount: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  size: number;
  totalRequests: number;
}

export class GoogleCloudTTS {
  private client: TextToSpeechClient | null = null;
  private apiKey: string;
  
  // In-memory cache for TTS responses
  private voiceCache: Map<string, CacheEntry> = new Map();
  private cacheStats: CacheStats = { hits: 0, misses: 0, size: 0, totalRequests: 0 };
  private readonly MAX_CACHE_ENTRIES = 500; // ~50MB at 100KB per entry
  private readonly CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  constructor() {
    this.apiKey = process.env.GOOGLE_CLOUD_TTS_API_KEY || '';
    
    if (!this.apiKey) {
      console.warn('⚠️ GOOGLE_CLOUD_TTS_API_KEY not configured - TTS will fall back to browser voices');
    } else {
      // Initialize client with API key authentication
      this.client = new TextToSpeechClient({
        apiKey: this.apiKey,
      });
      console.log('✅ Google Cloud TTS initialized with voice caching enabled');
    }
  }
  
  /**
   * Generate cache key from voice name and cleaned text
   */
  private getCacheKey(voiceName: string, cleanedText: string): string {
    const textHash = createHash('sha256').update(cleanedText).digest('hex').substring(0, 16);
    return `${voiceName}:${textHash}`;
  }
  
  /**
   * Get cached audio if available and not expired
   */
  private getCachedAudio(cacheKey: string): Buffer | null {
    const entry = this.voiceCache.get(cacheKey);
    if (!entry) return null;
    
    // Check if cache entry is expired
    const age = Date.now() - entry.timestamp;
    if (age > this.CACHE_TTL_MS) {
      this.voiceCache.delete(cacheKey);
      this.cacheStats.size--;
      return null;
    }
    
    // Update access count for LRU tracking
    entry.accessCount++;
    return entry.audioBuffer;
  }
  
  /**
   * Store audio in cache, evicting LRU entries if necessary
   */
  private setCachedAudio(cacheKey: string, audioBuffer: Buffer): void {
    // If cache is full, remove least recently used entries
    if (this.voiceCache.size >= this.MAX_CACHE_ENTRIES) {
      // Find entries with lowest access count
      const entries = Array.from(this.voiceCache.entries());
      entries.sort((a, b) => a[1].accessCount - b[1].accessCount);
      
      // Remove bottom 10% to make room
      const toRemove = Math.floor(this.MAX_CACHE_ENTRIES * 0.1);
      for (let i = 0; i < toRemove; i++) {
        this.voiceCache.delete(entries[i][0]);
        this.cacheStats.size--;
      }
      
      console.log(`🗑️ Voice cache eviction: removed ${toRemove} LRU entries`);
    }
    
    // Add new entry
    this.voiceCache.set(cacheKey, {
      audioBuffer,
      timestamp: Date.now(),
      accessCount: 1
    });
    this.cacheStats.size++;
  }
  
  /**
   * Get cache statistics
   */
  getCacheStats(): CacheStats {
    return {
      ...this.cacheStats,
      hitRate: this.cacheStats.totalRequests > 0 
        ? (this.cacheStats.hits / this.cacheStats.totalRequests * 100).toFixed(1) + '%'
        : '0%'
    } as any;
  }

  /**
   * Split text into optimal chunks for progressive TTS synthesis
   * Targets 250-300 characters per chunk, breaking on sentence boundaries
   * CRITICAL: Max 500 chars per chunk to avoid Google Cloud "sentence too long" errors
   */
  private chunkText(text: string, maxChunkSize: number = 300): string[] {
    // First pass: split by sentences
    const sentences = text.match(/[^.!?:\n]+[.!?:\n]+|[^.!?:\n]+$/g) || [text];
    const chunks: string[] = [];
    let currentChunk = '';
    
    for (let sentence of sentences) {
      sentence = sentence.trim();
      if (!sentence) continue;
      
      // Add period if missing (fixes run-on sentences from AI responses)
      if (!sentence.match(/[.!?:]$/)) {
        sentence += '.';
      }
      
      // If this sentence alone is too long, split it further
      if (sentence.length > maxChunkSize) {
        // Split by commas or colons for very long sentences
        const subSentences = sentence.split(/[,;:]/g).map(s => s.trim()).filter(s => s.length > 0);
        for (let sub of subSentences) {
          if (!sub.match(/[.!?:]$/)) sub += '.';
          if (currentChunk.length + sub.length + 1 > maxChunkSize && currentChunk.length > 0) {
            chunks.push(currentChunk.trim());
            currentChunk = sub;
          } else {
            currentChunk = currentChunk.length > 0 ? currentChunk + ' ' + sub : sub;
          }
        }
      } else if (currentChunk.length + sentence.length + 1 > maxChunkSize && currentChunk.length > 0) {
        chunks.push(currentChunk.trim());
        currentChunk = sentence;
      } else {
        currentChunk = currentChunk.length > 0 ? currentChunk + ' ' + sentence : sentence;
      }
    }
    
    if (currentChunk.trim().length > 0) {
      chunks.push(currentChunk.trim());
    }
    
    return chunks.length > 0 ? chunks : [text];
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

    // Determine effective voice name for caching
    const effectiveVoiceName = voiceName || `${languageCode}-${voiceGender || 'FEMALE'}`;
    
    // Detect if using Chirp 3 HD voices (they don't support pitch/speakingRate)
    const isChirp3HD = voiceName?.includes('Chirp3-HD') || voiceName?.includes('Chirp3HD');
    
    // Generate cache key (only voice name and text matter for Chirp 3 HD)
    const cacheKey = this.getCacheKey(effectiveVoiceName, cleanedText);
    
    // Track total requests
    this.cacheStats.totalRequests++;
    
    // Check cache first
    const cachedAudio = this.getCachedAudio(cacheKey);
    if (cachedAudio) {
      this.cacheStats.hits++;
      const hitRate = (this.cacheStats.hits / this.cacheStats.totalRequests * 100).toFixed(1);
      console.log(`🎯 Voice cache HIT (${hitRate}% hit rate) - size: ${cachedAudio.length} bytes, key: ${cacheKey.substring(0, 40)}...`);
      return cachedAudio;
    }
    
    // Cache miss - generate new audio
    this.cacheStats.misses++;
    const missRate = (this.cacheStats.misses / this.cacheStats.totalRequests * 100).toFixed(1);
    console.log(`❌ Voice cache MISS (${missRate}% miss rate) - synthesizing new audio`);

    // Build the voice selection parameters
    const voice: protos.google.cloud.texttospeech.v1.IVoiceSelectionParams = {
      languageCode: languageCode,
    };

    // Add voice name if specified (e.g., 'en-US-Chirp3-HD-F1')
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

    const startTime = Date.now();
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
      const latency = Date.now() - startTime;
      
      if (!response.audioContent) {
        throw new Error('No audio content received from Google Cloud TTS');
      }

      // Convert Uint8Array to Buffer
      const audioBuffer = Buffer.from(response.audioContent as Uint8Array);
      
      // Cache the result for future requests
      this.setCachedAudio(cacheKey, audioBuffer);
      
      console.log('✅ Google Cloud TTS successful - latency:', latency + 'ms', 'audio size:', audioBuffer.length, 'bytes', 'cached:', true);
      
      return audioBuffer;
      
    } catch (error) {
      console.error('❌ Google Cloud TTS error:', error);
      throw error;
    }
  }

  /**
   * Chunked text-to-speech for long text (>300 chars)
   * 
   * CACHE OPTIMIZATION: Splits text into chunks to maximize cache hits on repeated phrases
   * NOTE: This is NOT true progressive playback - it still waits for all chunks before returning
   * 
   * Benefits:
   * - Repeated phrases get instant cache hits (e.g., "Hi! How can I help you?")
   * - Smaller cache keys enable more reuse of common sentence fragments
   * - Better cache hit rates overall
   * 
   * Limitation: MP3 concatenation may cause glitches (duplicate headers)
   * Future: Implement true progressive playback with chunked HTTP response or client-side chunk requests
   */
  async textToSpeechChunked(
    text: string,
    languageCode: string = 'en-US',
    voiceName?: string,
    voiceGender?: 'MALE' | 'FEMALE' | 'NEUTRAL',
    pitch?: number,
    speakingRate?: number
  ): Promise<Buffer> {
    // For short text (<300 chars), use standard method
    if (text.length < 300) {
      return this.textToSpeech(text, languageCode, voiceName, voiceGender, pitch, speakingRate);
    }
    
    const startTime = Date.now();
    console.log(`📝 Chunked TTS: Splitting ${text.length} chars into chunks for cache optimization...`);
    console.log(`⚠️ Note: This is not progressive playback - full synthesis happens before return`);
    
    // Split text into optimal chunks
    const chunks = this.chunkText(text, 300);
    console.log(`📦 Created ${chunks.length} chunks:`, chunks.map(c => c.length + ' chars'));
    
    // ULTRA-LOW LATENCY: Process ALL chunks IN PARALLEL (not sequentially)
    // This eliminates waiting for each chunk - first chunk ready in ~500ms
    const effectiveVoiceName = voiceName || `${languageCode}-${voiceGender || 'FEMALE'}`;
    const startTotalTime = Date.now();
    
    const chunkPromises = chunks.map((chunk, index) => {
      const cleanedChunk = this.cleanTextForSpeech(chunk);
      const cacheKey = this.getCacheKey(effectiveVoiceName, cleanedChunk);
      const isCacheHit = !!this.voiceCache.get(cacheKey);
      
      return this.textToSpeech(
        chunk,
        languageCode,
        voiceName,
        voiceGender,
        pitch,
        speakingRate
      ).then(buffer => {
        const latency = Date.now() - startTotalTime;
        console.log(`  ✅ Chunk ${index + 1}/${chunks.length} ready in ${latency}ms (${isCacheHit ? 'CACHE HIT ⚡' : 'synthesized'})`);
        return buffer;
      }).catch((error: any) => {
        console.error(`❌ Chunk ${index + 1}/${chunks.length} failed:`, error.message);
        // Return empty buffer on error - don't break entire response
        return Buffer.alloc(0);
      });
    });

    // Wait for ALL chunks in parallel
    const audioBuffers = await Promise.all(chunkPromises);
    let totalCacheHits = 0;
    for (const chunk of chunks) {
      const cleanedChunk = this.cleanTextForSpeech(chunk);
      const cacheKey = this.getCacheKey(effectiveVoiceName, cleanedChunk);
      if (this.voiceCache.get(cacheKey)) totalCacheHits++;
    }
    
    // WARNING: MP3 concatenation may cause playback glitches due to duplicate headers
    // This is a known limitation - for production, consider PCM → MP3 conversion or streaming
    const combinedBuffer = Buffer.concat(audioBuffers);
    const totalLatency = Date.now() - startTime;
    const avgLatencyPerChunk = Math.round(totalLatency / chunks.length);
    const cacheHitRate = ((totalCacheHits / chunks.length) * 100).toFixed(1);
    
    console.log(`✅ Chunked TTS complete (cache optimization):`, {
      totalLatency: totalLatency + 'ms',
      avgPerChunk: avgLatencyPerChunk + 'ms',
      chunks: chunks.length,
      cacheHits: totalCacheHits,
      cacheHitRate: cacheHitRate + '%',
      totalSize: combinedBuffer.length + ' bytes',
      note: 'Not progressive - full buffer returned after all chunks synthesized'
    });
    
    return combinedBuffer;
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

  /**
   * PROGRESSIVE STREAMING TTS - Ultra-low latency voice playback
   * 
   * Instead of waiting for the full response, this generates audio for the FIRST
   * sentence immediately and streams subsequent chunks progressively.
   * 
   * Flow:
   * 1. Extract first sentence (for instant playback)
   * 2. Generate audio for first sentence
   * 3. Yield first chunk immediately
   * 4. Continue generating remaining chunks in parallel
   * 5. Yield each chunk as it completes
   * 
   * @param text Full text to synthesize
   * @param onChunkReady Callback for each audio chunk as it's ready
   * @returns Promise that resolves when all chunks are complete
   */
  async streamingTextToSpeech(
    text: string,
    languageCode: string = 'en-US',
    voiceName?: string,
    voiceGender?: 'MALE' | 'FEMALE' | 'NEUTRAL',
    pitch?: number,
    speakingRate?: number,
    onChunkReady?: (chunk: Buffer, isFirst: boolean, isLast: boolean, chunkIndex: number) => void
  ): Promise<{ totalChunks: number; totalLatency: number; firstChunkLatency: number }> {
    const startTime = Date.now();
    let firstChunkLatency = 0;
    
    // Clean and split text into sentences for streaming
    const cleanedText = this.cleanTextForSpeech(text);
    
    // For very short text, just do single call
    if (cleanedText.length < 100) {
      const audioBuffer = await this.textToSpeech(text, languageCode, voiceName, voiceGender, pitch, speakingRate);
      firstChunkLatency = Date.now() - startTime;
      onChunkReady?.(audioBuffer, true, true, 0);
      return { totalChunks: 1, totalLatency: firstChunkLatency, firstChunkLatency };
    }
    
    // Split into optimal chunks for streaming (smaller first chunk for faster start)
    const firstSentenceEnd = cleanedText.search(/[.!?]\s/);
    const firstChunkEnd = firstSentenceEnd > 20 && firstSentenceEnd < 150 
      ? firstSentenceEnd + 1 
      : Math.min(100, cleanedText.length);
    
    const firstChunk = cleanedText.substring(0, firstChunkEnd).trim();
    const remainingText = cleanedText.substring(firstChunkEnd).trim();
    
    console.log(`🚀 [StreamingTTS] Starting ultra-low-latency synthesis:`);
    console.log(`   First chunk: ${firstChunk.length} chars (target: <500ms)`);
    console.log(`   Remaining: ${remainingText.length} chars`);
    
    // PRIORITY 1: Generate first chunk IMMEDIATELY for instant voice start
    const firstChunkStart = Date.now();
    const firstAudioBuffer = await this.textToSpeech(
      firstChunk,
      languageCode,
      voiceName,
      voiceGender,
      pitch,
      speakingRate
    );
    firstChunkLatency = Date.now() - firstChunkStart;
    console.log(`⚡ [StreamingTTS] First chunk ready in ${firstChunkLatency}ms (target: <500ms)`);
    
    // Send first chunk immediately
    onChunkReady?.(firstAudioBuffer, true, !remainingText, 0);
    
    if (!remainingText) {
      return { totalChunks: 1, totalLatency: Date.now() - startTime, firstChunkLatency };
    }
    
    // PRIORITY 2: Generate remaining chunks and stream them
    const remainingChunks = this.chunkText(remainingText, 200); // Smaller chunks for faster streaming
    let chunkIndex = 1;
    
    for (const chunk of remainingChunks) {
      const chunkStart = Date.now();
      const audioBuffer = await this.textToSpeech(
        chunk,
        languageCode,
        voiceName,
        voiceGender,
        pitch,
        speakingRate
      );
      const chunkLatency = Date.now() - chunkStart;
      const isLast = chunkIndex === remainingChunks.length;
      
      console.log(`📦 [StreamingTTS] Chunk ${chunkIndex + 1}/${remainingChunks.length + 1}: ${chunkLatency}ms`);
      onChunkReady?.(audioBuffer, false, isLast, chunkIndex);
      chunkIndex++;
    }
    
    const totalLatency = Date.now() - startTime;
    console.log(`✅ [StreamingTTS] Complete:`, {
      totalChunks: remainingChunks.length + 1,
      firstChunkLatency: firstChunkLatency + 'ms',
      totalLatency: totalLatency + 'ms',
      saved: `${totalLatency - firstChunkLatency}ms of perceived wait time`
    });
    
    return { totalChunks: remainingChunks.length + 1, totalLatency, firstChunkLatency };
  }

  /**
   * FIRST-SENTENCE FAST PATH - Get just the first audio chunk as fast as possible
   * Returns only the first sentence/chunk for immediate playback
   */
  async getFirstChunkFast(
    text: string,
    languageCode: string = 'en-US',
    voiceName?: string,
    voiceGender?: 'MALE' | 'FEMALE' | 'NEUTRAL',
    pitch?: number,
    speakingRate?: number
  ): Promise<{ audio: Buffer; latency: number; remainingText: string }> {
    const startTime = Date.now();
    const cleanedText = this.cleanTextForSpeech(text);
    
    // Find natural break point for first chunk (first sentence or ~100 chars)
    const firstSentenceEnd = cleanedText.search(/[.!?]\s/);
    const chunkEnd = firstSentenceEnd > 20 && firstSentenceEnd < 150 
      ? firstSentenceEnd + 1 
      : Math.min(100, cleanedText.length);
    
    const firstChunk = cleanedText.substring(0, chunkEnd).trim();
    const remainingText = cleanedText.substring(chunkEnd).trim();
    
    console.log(`🚀 [FastPath] Generating first chunk: "${firstChunk.substring(0, 50)}..."`);
    
    const audio = await this.textToSpeech(
      firstChunk,
      languageCode,
      voiceName,
      voiceGender,
      pitch,
      speakingRate
    );
    
    const latency = Date.now() - startTime;
    console.log(`⚡ [FastPath] First audio ready in ${latency}ms`);
    
    return { audio, latency, remainingText };
  }
}

export const googleCloudTTS = new GoogleCloudTTS();
