// Gender detection utility - detects user gender from conversation patterns

export interface GenderDetectionResult {
  gender: 'male' | 'female' | null;
  confidence: 'high' | 'low';
  source: 'explicit' | 'pronoun' | 'name' | 'unknown';
}

// Common male and female names for reference detection
const MALE_NAMES = ['he', 'him', 'his', 'himself', 'man', 'guy', 'boy', 'male', 'gentleman', 'sir', 'mr', 'brother', 'son', 'father', 'dad', 'uncle', 'nephew'];
const FEMALE_NAMES = ['she', 'her', 'hers', 'herself', 'woman', 'girl', 'female', 'lady', 'madam', 'mrs', 'ms', 'miss', 'sister', 'daughter', 'mother', 'mom', 'aunt', 'niece'];

// Explicit gender statements
const MALE_EXPLICIT = [
  "i'm a man", "i am a man", "i'm male", "i am male", "i'm a guy", "i am a guy",
  "i'm a boy", "i am a boy", "i identify as male", "i identify as a man"
];

const FEMALE_EXPLICIT = [
  "i'm a woman", "i am a woman", "i'm female", "i am female", "i'm a girl", "i am a girl",
  "i'm a lady", "i am a lady", "i identify as female", "i identify as a woman"
];

/**
 * Detects gender from AI response message
 * @param aiMessage The AI's response message
 * @returns GenderDetectionResult with detected gender and confidence
 */
export function detectGenderFromAIMessage(aiMessage: string): GenderDetectionResult {
  const lowerMessage = aiMessage.toLowerCase();
  
  // Check for explicit gender references in AI's message about the user
  // e.g., "Sure, I'd be happy to help you plan your trip, sir!"
  // or "I see you're interested in adventure travel, ma'am!"
  
  // Check for gendered honorifics the AI uses
  if (lowerMessage.includes(' sir') || lowerMessage.includes(' mr.') || lowerMessage.includes(' mr ')) {
    return {
      gender: 'male',
      confidence: 'high',
      source: 'explicit'
    };
  }
  
  if (lowerMessage.includes(' ma\'am') || lowerMessage.includes(' madam') || 
      lowerMessage.includes(' mrs.') || lowerMessage.includes(' ms.') || lowerMessage.includes(' miss')) {
    return {
      gender: 'female',
      confidence: 'high',
      source: 'explicit'
    };
  }
  
  return {
    gender: null,
    confidence: 'low',
    source: 'unknown'
  };
}

/**
 * Detects gender from user's own message
 * @param userMessage The user's message
 * @returns GenderDetectionResult with detected gender and confidence
 */
export function detectGenderFromUserMessage(userMessage: string): GenderDetectionResult {
  const lowerMessage = userMessage.toLowerCase();
  
  // Check for explicit gender statements
  for (const pattern of MALE_EXPLICIT) {
    if (lowerMessage.includes(pattern)) {
      return {
        gender: 'male',
        confidence: 'high',
        source: 'explicit'
      };
    }
  }
  
  for (const pattern of FEMALE_EXPLICIT) {
    if (lowerMessage.includes(pattern)) {
      return {
        gender: 'female',
        confidence: 'high',
        source: 'explicit'
      };
    }
  }
  
  // Check for pronoun patterns when referring to self
  // e.g., "I'm traveling by myself and need recommendations"
  const selfReferencePatterns = [
    /\b(i'?m|i am)\s+a\s+(man|guy|boy|male)\b/i,
    /\b(i'?m|i am)\s+a\s+(woman|girl|lady|female)\b/i,
  ];
  
  for (const pattern of selfReferencePatterns) {
    const match = userMessage.match(pattern);
    if (match) {
      const term = match[2].toLowerCase();
      if (['man', 'guy', 'boy', 'male'].includes(term)) {
        return {
          gender: 'male',
          confidence: 'high',
          source: 'explicit'
        };
      }
      if (['woman', 'girl', 'lady', 'female'].includes(term)) {
        return {
          gender: 'female',
          confidence: 'high',
          source: 'explicit'
        };
      }
    }
  }
  
  return {
    gender: null,
    confidence: 'low',
    source: 'unknown'
  };
}

/**
 * Saves detected gender to localStorage
 * @param gender The detected gender
 */
export function saveUserGender(gender: 'male' | 'female'): void {
  if (typeof window !== 'undefined') {
    localStorage.setItem('aiCompanionUserGender', gender);
    console.log(`👤 User gender detected and saved: ${gender}`);
  }
}

/**
 * Gets saved user gender from localStorage
 * @returns The saved gender or null
 */
export function getSavedUserGender(): 'male' | 'female' | null {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('aiCompanionUserGender');
    return (saved as 'male' | 'female') || null;
  }
  return null;
}
