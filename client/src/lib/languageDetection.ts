/**
 * Language Detection Utility
 * Detects the language the USER is writing in (not destinations they mention)
 */

import { franc } from 'franc-min';

// ISO 639-3 to ISO 639-1 and BCP 47 mapping for common languages
const LANGUAGE_CODE_MAP: Record<string, string> = {
  'eng': 'en-US', // English
  'spa': 'es-ES', // Spanish
  'fra': 'fr-FR', // French
  'deu': 'de-DE', // German
  'ita': 'it-IT', // Italian
  'por': 'pt-PT', // Portuguese
  'rus': 'ru-RU', // Russian
  'jpn': 'ja-JP', // Japanese
  'kor': 'ko-KR', // Korean
  'cmn': 'zh-CN', // Chinese (Mandarin)
  'ara': 'ar-SA', // Arabic
  'hin': 'hi-IN', // Hindi
  'urd': 'ur-PK', // Urdu
  'tur': 'tr-TR', // Turkish
  'nld': 'nl-NL', // Dutch
  'pol': 'pl-PL', // Polish
  'swe': 'sv-SE', // Swedish
  'vie': 'vi-VN', // Vietnamese
  'tha': 'th-TH', // Thai
};

// Common destination/place name keywords to ignore
const DESTINATION_KEYWORDS = [
  'colombia', 'spain', 'france', 'germany', 'italy', 'japan', 'korea',
  'paris', 'london', 'tokyo', 'madrid', 'rome', 'berlin', 'barcelona',
  'mexico', 'argentina', 'brazil', 'peru', 'chile', 'portugal',
  'flight', 'hotel', 'restaurant', 'trip', 'travel', 'visit', 'go to'
];

export interface LanguageDetectionResult {
  code: string; // BCP 47 format (e.g., 'en-US', 'es-ES')
  confidence: 'high' | 'medium' | 'low';
  isEnglish: boolean;
}

/**
 * Detects the language of user's message text
 * @param text - The user's message
 * @param minLength - Minimum text length required for detection (default: 30)
 * @returns Language detection result
 */
export function detectUserMessageLanguage(
  text: string,
  minLength: number = 30
): LanguageDetectionResult {
  // Default to American English
  const defaultResult: LanguageDetectionResult = {
    code: 'en-US',
    confidence: 'high',
    isEnglish: true
  };

  // Clean the text
  const cleanText = text.trim();

  // If text is too short, detection is unreliable
  // Require at least 30 characters to avoid false positives from typos
  if (cleanText.length < minLength) {
    return defaultResult;
  }

  // Remove common destination keywords to avoid false positives
  let textToAnalyze = cleanText.toLowerCase();
  DESTINATION_KEYWORDS.forEach(keyword => {
    textToAnalyze = textToAnalyze.replace(new RegExp(`\\b${keyword}\\b`, 'gi'), '');
  });

  // If we removed too much text, use original
  if (textToAnalyze.trim().length < minLength) {
    textToAnalyze = cleanText;
  }

  try {
    // franc returns ISO 639-3 code or 'und' (undetermined)
    const detectedCode = franc(textToAnalyze, { minLength: 10 });

    console.log('🔍 Language detection:', {
      originalText: cleanText.substring(0, 50) + '...',
      analyzedText: textToAnalyze.substring(0, 50) + '...',
      detectedCode,
      textLength: textToAnalyze.length
    });

    // If undetermined or not in our map, default to English
    if (detectedCode === 'und' || !LANGUAGE_CODE_MAP[detectedCode]) {
      return defaultResult;
    }

    const bcp47Code = LANGUAGE_CODE_MAP[detectedCode];
    const isEnglish = detectedCode === 'eng';

    // Confidence based on text length and language
    let confidence: 'high' | 'medium' | 'low' = 'medium';
    if (textToAnalyze.length >= 50) {
      confidence = 'high';
    } else if (textToAnalyze.length < 20) {
      confidence = 'low';
    }

    return {
      code: bcp47Code,
      confidence,
      isEnglish
    };
  } catch (error) {
    console.error('❌ Language detection error:', error);
    return defaultResult;
  }
}

/**
 * Checks if user explicitly requested a language change
 * Examples: "speak in Spanish", "habla en español", "switch to French"
 */
export function detectExplicitLanguageRequest(text: string): string | null {
  const lowerText = text.toLowerCase().trim();

  // Patterns for explicit language requests
  const patterns: Record<string, string[]> = {
    'es-ES': ['speak in spanish', 'speak spanish', 'talk in spanish', 'talk to me in spanish', 'speak to me in spanish', 'can you speak spanish', 'can you speak in spanish', 'can you speak to me in spanish', 'can you talk in spanish', 'can you talk to me in spanish', 'say something in spanish', 'switch to spanish', 'habla en español', 'use spanish', 'actually speak in spanish', 'actually speak spanish'],
    'fr-FR': ['speak in french', 'speak french', 'talk in french', 'talk to me in french', 'speak to me in french', 'can you speak french', 'can you speak in french', 'can you speak to me in french', 'can you talk in french', 'can you talk to me in french', 'say something in french', 'switch to french', 'parle en français', 'use french', 'actually speak in french', 'actually speak french'],
    'de-DE': ['speak in german', 'speak german', 'talk in german', 'talk to me in german', 'say something in german', 'switch to german', 'sprich deutsch', 'use german'],
    'it-IT': ['speak in italian', 'speak italian', 'talk in italian', 'talk to me in italian', 'say something in italian', 'switch to italian', 'parla in italiano', 'use italian'],
    'pt-PT': ['speak in portuguese', 'speak portuguese', 'talk in portuguese', 'talk to me in portuguese', 'say something in portuguese', 'switch to portuguese', 'fala em português', 'use portuguese'],
    'ja-JP': ['speak in japanese', 'speak japanese', 'talk in japanese', 'talk to me in japanese', 'say something in japanese', 'switch to japanese', '日本語で話して', 'use japanese'],
    'ko-KR': ['speak in korean', 'speak korean', 'talk in korean', 'talk to me in korean', 'say something in korean', 'switch to korean', '한국어로 말해', 'use korean'],
    'zh-CN': ['speak in chinese', 'speak chinese', 'talk in chinese', 'talk to me in chinese', 'say something in chinese', 'switch to chinese', '说中文', 'use chinese'],
    'ar-SA': ['speak in arabic', 'speak arabic', 'talk in arabic', 'talk to me in arabic', 'speak to me in arabic', 'can you speak arabic', 'can you speak in arabic', 'can you speak to me in arabic', 'can you talk in arabic', 'can you talk to me in arabic', 'say something in arabic', 'switch to arabic', 'تحدث بالعربية', 'use arabic', 'actually speak in arabic', 'actually speak arabic', 'actually talk in arabic'],
    'hi-IN': ['speak in hindi', 'speak hindi', 'talk in hindi', 'talk to me in hindi', 'say something in hindi', 'say it in hindi', 'switch to hindi', 'हिंदी में बोलो', 'use hindi'],
    'ur-PK': ['speak in urdu', 'speak urdu', 'talk in urdu', 'talk to me in urdu', 'say something in urdu', 'say it in urdu', 'switch to urdu', 'اردو میں بولو', 'use urdu'],
    'ru-RU': ['speak in russian', 'speak russian', 'talk in russian', 'talk to me in russian', 'say something in russian', 'switch to russian', 'говори по-русски', 'use russian'],
    'en-US': ['speak in english', 'speak english', 'talk in english', 'talk to me in english', 'say something in english', 'switch to english', 'habla en inglés', 'use english', 'back to english']
  };

  for (const [languageCode, keywords] of Object.entries(patterns)) {
    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        console.log(`✅ Explicit language request detected: ${languageCode} (matched: "${keyword}")`);
        return languageCode;
      }
    }
  }

  return null;
}
