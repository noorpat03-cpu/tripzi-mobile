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
    'es-ES': ['speak in spanish', 'habla en español', 'switch to spanish', 'talk in spanish', 'speak spanish'],
    'fr-FR': ['speak in french', 'parle en français', 'switch to french', 'talk in french', 'speak french'],
    'de-DE': ['speak in german', 'sprich deutsch', 'switch to german', 'talk in german', 'speak german'],
    'it-IT': ['speak in italian', 'parla in italiano', 'switch to italian', 'talk in italian', 'speak italian'],
    'pt-PT': ['speak in portuguese', 'fala em português', 'switch to portuguese', 'talk in portuguese', 'speak portuguese'],
    'ja-JP': ['speak in japanese', '日本語で話して', 'switch to japanese', 'talk in japanese', 'speak japanese'],
    'ko-KR': ['speak in korean', '한국어로 말해', 'switch to korean', 'talk in korean', 'speak korean'],
    'zh-CN': ['speak in chinese', '说中文', 'switch to chinese', 'talk in chinese', 'speak chinese'],
    'ar-SA': ['speak in arabic', 'تحدث بالعربية', 'switch to arabic', 'talk in arabic', 'speak arabic'],
    'hi-IN': ['speak in hindi', 'हिंदी में बोलो', 'switch to hindi', 'talk in hindi', 'speak hindi'],
    'ur-PK': ['speak in urdu', 'اردو میں بولو', 'switch to urdu', 'talk in urdu', 'speak urdu'],
    'ru-RU': ['speak in russian', 'говори по-русски', 'switch to russian', 'talk in russian', 'speak russian'],
    'en-US': ['speak in english', 'habla en inglés', 'switch to english', 'talk in english', 'speak english', 'back to english']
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
