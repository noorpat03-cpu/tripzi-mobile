// Travel Buddy AI Visa Requirements API Integration
// Free tier: 120 requests/month
// Provides visa requirements, passport validity rules, and eVisa links

import { db } from './db';
import { visaRequirements } from '../shared/schema';
import { eq, and } from 'drizzle-orm';

interface VisaCheckRequest {
  passportCountry: string; // ISO 2-letter code (e.g., 'US', 'GB', 'IN')
  destinationCountry: string; // ISO 2-letter code
}

interface VisaRule {
  name: string; // e.g., 'Visa Free', 'Visa on Arrival', 'eVisa', 'Visa Required'
  duration?: string; // e.g., '90 days', '30 days'
  color: 'green' | 'blue' | 'yellow' | 'red'; // Status indicator
  link?: string; // Official eVisa/eTA application link
}

interface VisaCheckResponse {
  passport: {
    code: string;
    name: string;
  };
  destination: {
    code: string;
    name: string;
  };
  visa_rules: {
    primary_rule: VisaRule;
    secondary_rule?: VisaRule;
    exceptions?: string[];
  };
  passport_validity: {
    required_months: number; // Usually 6 months
    blank_pages: number; // Usually 1-2
  };
  additional_info?: {
    embassy_url?: string;
    currency?: string;
    phone_code?: string;
    timezone?: string;
  };
}

class VisaAPIService {
  private apiKey: string | undefined;
  private baseURL = 'https://api.travel-buddy.ai/v2';
  private requestCount = 0;
  private monthlyLimit = 120; // Free tier limit

  constructor() {
    this.apiKey = process.env.TRAVEL_BUDDY_API_KEY;
    
    if (!this.apiKey) {
      console.warn('⚠️ TRAVEL_BUDDY_API_KEY not configured. Visa checks will use fallback data.');
    } else {
      console.log('✅ Travel Buddy AI Visa API configured (120 free requests/month)');
    }
  }

  /**
   * Check visa requirements for a specific passport-destination pair
   * Database-first approach: checks local cache before calling external API
   */
  async checkVisaRequirements(
    passportCountry: string,
    destinationCountry: string
  ): Promise<VisaCheckResponse | null> {
    const passport = passportCountry.toUpperCase();
    const destination = destinationCountry.toUpperCase();

    // Step 1: Check database for existing data
    try {
      const cachedData = await db
        .select()
        .from(visaRequirements)
        .where(
          and(
            eq(visaRequirements.passportCountry, passport),
            eq(visaRequirements.destinationCountry, destination)
          )
        )
        .limit(1);

      if (cachedData.length > 0) {
        const cached = cachedData[0];
        const daysSinceUpdate = Math.floor(
          (Date.now() - new Date(cached.lastUpdated).getTime()) / (1000 * 60 * 60 * 24)
        );

        // If data is fresh (< 7 days), return cached data
        if (daysSinceUpdate < 7) {
          console.log(`✅ Using cached visa data for ${passport} → ${destination} (${daysSinceUpdate} days old)`);
          return this.transformDbToApiResponse(cached);
        } else {
          console.log(`⏰ Cached visa data for ${passport} → ${destination} is stale (${daysSinceUpdate} days old), refreshing...`);
        }
      }
    } catch (dbError) {
      console.error('Database error while checking visa cache:', dbError);
      // Continue to API call if database fails
    }

    // Step 2: Fetch fresh data from API (or fallback)
    let apiData: VisaCheckResponse | null = null;

    if (!this.apiKey) {
      console.log('⚠️ No API key configured, using fallback data');
      apiData = this.getFallbackVisaData(passport, destination);
    } else if (this.requestCount >= this.monthlyLimit) {
      console.warn('⚠️ Travel Buddy API monthly limit reached. Using fallback data.');
      apiData = this.getFallbackVisaData(passport, destination);
    } else {
      // Call external API
      try {
        const response = await fetch(
          `${this.baseURL}/visa/check?passport=${passport}&destination=${destination}`,
          {
            headers: {
              'Authorization': `Bearer ${this.apiKey}`,
              'Content-Type': 'application/json'
            }
          }
        );

        if (response.ok) {
          this.requestCount++;
          apiData = await response.json();
          console.log(`✅ Fetched fresh visa data from API for ${passport} → ${destination}`);
        } else {
          console.error('Visa API error:', response.status, response.statusText);
          apiData = this.getFallbackVisaData(passport, destination);
        }
      } catch (error) {
        console.error('Error calling visa API:', error);
        apiData = this.getFallbackVisaData(passport, destination);
      }
    }

    // Step 3: Store the result in database for future use
    if (apiData) {
      try {
        await this.storeVisaDataInDb(passport, destination, apiData);
      } catch (dbError) {
        console.error('Error storing visa data in database:', dbError);
        // Don't fail the request if database storage fails
      }
    }

    return apiData;
  }

  /**
   * Store visa API response in database
   */
  private async storeVisaDataInDb(
    passportCountry: string,
    destinationCountry: string,
    apiData: VisaCheckResponse
  ): Promise<void> {
    const primaryRule = apiData.visa_rules.primary_rule;
    
    const visaData = {
      passportCountry,
      destinationCountry,
      visaRequired: primaryRule.name,
      allowedStay: primaryRule.duration || null,
      visaFreeStay: primaryRule.duration || null,
      requirements: apiData.visa_rules.exceptions?.join(', ') || null,
      processingTime: primaryRule.name.includes('eVisa') ? '1-5 days' : 
                     primaryRule.name.includes('eTA') ? 'instant' : 
                     primaryRule.name === 'Visa Required' ? '5-15 days' : null,
      eVisaUrl: primaryRule.link || null,
      additionalInfo: apiData.additional_info?.embassy_url || null,
      color: primaryRule.color,
      lastUpdated: new Date()
    };

    // Upsert: update if exists, insert if not
    const existing = await db
      .select()
      .from(visaRequirements)
      .where(
        and(
          eq(visaRequirements.passportCountry, passportCountry),
          eq(visaRequirements.destinationCountry, destinationCountry)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(visaRequirements)
        .set(visaData)
        .where(
          and(
            eq(visaRequirements.passportCountry, passportCountry),
            eq(visaRequirements.destinationCountry, destinationCountry)
          )
        );
      console.log(`📝 Updated visa cache for ${passportCountry} → ${destinationCountry}`);
    } else {
      await db.insert(visaRequirements).values(visaData);
      console.log(`📝 Stored new visa cache for ${passportCountry} → ${destinationCountry}`);
    }
  }

  /**
   * Transform database record to API response format
   */
  private transformDbToApiResponse(dbData: typeof visaRequirements.$inferSelect): VisaCheckResponse {
    return {
      passport: {
        code: dbData.passportCountry,
        name: this.getCountryName(dbData.passportCountry)
      },
      destination: {
        code: dbData.destinationCountry,
        name: this.getCountryName(dbData.destinationCountry)
      },
      visa_rules: {
        primary_rule: {
          name: dbData.visaRequired,
          duration: dbData.allowedStay || undefined,
          color: (dbData.color as 'green' | 'blue' | 'yellow' | 'red') || 'yellow',
          link: dbData.eVisaUrl || undefined
        }
      },
      passport_validity: {
        required_months: 6,
        blank_pages: 2
      },
      additional_info: dbData.additionalInfo ? {
        embassy_url: dbData.additionalInfo
      } : undefined
    };
  }

  /**
   * Fallback visa data based on common patterns
   * This provides basic guidance when API is unavailable
   */
  private getFallbackVisaData(
    passportCountry: string,
    destinationCountry: string
  ): VisaCheckResponse | null {
    const passport = passportCountry.toUpperCase();
    const destination = destinationCountry.toUpperCase();

    // Common visa-free patterns
    const visaFreePatterns = {
      // US passport holders
      'US': {
        visaFree: ['GB', 'FR', 'DE', 'IT', 'ES', 'PT', 'NL', 'BE', 'CH', 'AT', 'IE', 'GR', 'MX', 'CA', 'JP', 'KR', 'SG', 'MY', 'TH', 'PH', 'AU', 'NZ', 'IL', 'AE', 'SA', 'AR', 'BR', 'CL', 'CO', 'PE'],
        eVisa: ['IN', 'TR', 'EG', 'KE', 'TZ', 'ZA', 'VN'],
        eTA: ['CA', 'AU'],
        visaRequired: ['CN', 'RU', 'CU', 'BY', 'TM', 'SY', 'IQ', 'IR', 'KP']
      },
      // UK passport holders (similar to US)
      'GB': {
        visaFree: ['US', 'FR', 'DE', 'IT', 'ES', 'PT', 'NL', 'BE', 'CH', 'AT', 'IE', 'GR', 'MX', 'CA', 'JP', 'KR', 'SG', 'MY', 'TH', 'PH', 'AU', 'NZ', 'IL', 'AE', 'SA', 'AR', 'BR', 'CL', 'CO', 'PE'],
        eVisa: ['IN', 'TR', 'EG', 'KE', 'TZ', 'ZA', 'VN'],
        eTA: ['CA', 'AU', 'US'],
        visaRequired: ['CN', 'RU', 'CU', 'BY', 'TM', 'SY', 'IQ', 'IR', 'KP']
      },
      // Indian passport holders
      'IN': {
        visaFree: ['MV', 'NP', 'BT', 'FJ', 'MU', 'VU', 'SN', 'TT', 'JM', 'BB', 'IL'],
        eVisa: ['TR', 'EG', 'KE', 'TZ', 'ZA', 'TH', 'MY', 'SG', 'VN'],
        visaRequired: ['US', 'GB', 'CA', 'AU', 'NZ', 'FR', 'DE', 'IT', 'ES', 'JP', 'KR', 'CN', 'RU', 'BR']
      }
    };

    const patterns = visaFreePatterns[passport] || visaFreePatterns['US']; // Default to US patterns

    let primaryRule: VisaRule;
    
    if (patterns.visaFree.includes(destination)) {
      primaryRule = {
        name: 'Visa Free',
        duration: passport === 'US' || passport === 'GB' ? '90 days' : '30-90 days',
        color: 'green'
      };
    } else if (patterns.eVisa && patterns.eVisa.includes(destination)) {
      primaryRule = {
        name: 'eVisa',
        duration: '30 days',
        color: 'blue',
        link: `https://www.visahq.com/${passport.toLowerCase()}/visa/${destination.toLowerCase()}/`
      };
    } else if (patterns.eTA && patterns.eTA.includes(destination)) {
      primaryRule = {
        name: 'eTA Required',
        duration: 'Multiple entry',
        color: 'blue',
        link: destination === 'US' ? 'https://esta.cbp.dhs.gov/' : 
              destination === 'CA' ? 'https://www.canada.ca/en/immigration-refugees-citizenship/services/visit-canada/eta.html' :
              destination === 'AU' ? 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/electronic-travel-authority-601' : undefined
      };
    } else if (patterns.visaRequired && patterns.visaRequired.includes(destination)) {
      primaryRule = {
        name: 'Visa Required',
        color: 'red',
        link: `https://www.visahq.com/${passport.toLowerCase()}/visa/${destination.toLowerCase()}/`
      };
    } else {
      // Default to visa on arrival
      primaryRule = {
        name: 'Visa on Arrival',
        duration: '30 days',
        color: 'yellow'
      };
    }

    return {
      passport: {
        code: passport,
        name: this.getCountryName(passport)
      },
      destination: {
        code: destination,
        name: this.getCountryName(destination)
      },
      visa_rules: {
        primary_rule: primaryRule
      },
      passport_validity: {
        required_months: 6,
        blank_pages: 2
      }
    };
  }

  /**
   * Get country name from ISO code (basic mapping)
   */
  private getCountryName(code: string): string {
    const countries: Record<string, string> = {
      'US': 'United States',
      'GB': 'United Kingdom',
      'IN': 'India',
      'CN': 'China',
      'FR': 'France',
      'DE': 'Germany',
      'IT': 'Italy',
      'ES': 'Spain',
      'JP': 'Japan',
      'KR': 'South Korea',
      'AU': 'Australia',
      'CA': 'Canada',
      'MX': 'Mexico',
      'BR': 'Brazil',
      'AR': 'Argentina',
      'RU': 'Russia',
      'TR': 'Turkey',
      'EG': 'Egypt',
      'TH': 'Thailand',
      'SG': 'Singapore',
      'MY': 'Malaysia',
      'AE': 'UAE',
      'SA': 'Saudi Arabia',
      'IL': 'Israel',
      'NZ': 'New Zealand',
      'CH': 'Switzerland',
      'AT': 'Austria',
      'NL': 'Netherlands',
      'BE': 'Belgium',
      'PT': 'Portugal',
      'GR': 'Greece',
      'IE': 'Ireland',
      'VN': 'Vietnam',
      'PH': 'Philippines',
      'KE': 'Kenya',
      'ZA': 'South Africa',
      'TZ': 'Tanzania'
    };
    return countries[code] || code;
  }

  /**
   * Get visa requirements summary for Rachel to use in conversations
   */
  async getVisaSummary(
    passportCountry: string,
    destinationCountry: string
  ): Promise<string> {
    const visaData = await this.checkVisaRequirements(passportCountry, destinationCountry);
    
    if (!visaData) {
      return `I'd recommend checking the visa requirements for ${destinationCountry} with the official embassy website or visadb.io, since visa rules can change.`;
    }

    const rule = visaData.visa_rules.primary_rule;
    const destination = visaData.destination.name;
    
    let summary = '';
    
    if (rule.name === 'Visa Free') {
      summary = `Great news! ${visaData.passport.name} passport holders can enter ${destination} visa-free for up to ${rule.duration || '90 days'}.`;
    } else if (rule.name === 'Visa on Arrival') {
      summary = `You can get a visa on arrival in ${destination}! It's usually valid for ${rule.duration || '30 days'} and you can get it at the airport when you land.`;
    } else if (rule.name === 'eVisa' || rule.name.includes('eTA')) {
      summary = `You'll need an ${rule.name} for ${destination}. The good news is it's super easy - you apply online${rule.link ? ` at ${rule.link}` : ''}, and it usually takes 1-3 business days to get approved.`;
    } else if (rule.name === 'Visa Required') {
      summary = `You'll need to apply for a visa at the ${destination} embassy or consulate before your trip. I'd recommend starting the application at least 2-3 weeks before your travel date.`;
    }
    
    // Add passport validity reminder
    if (visaData.passport_validity.required_months >= 6) {
      summary += ` Important reminder: Your passport needs to be valid for at least ${visaData.passport_validity.required_months} months beyond your travel dates!`;
    }
    
    return summary;
  }

  /**
   * Reset monthly request counter (call this at the start of each month)
   */
  resetMonthlyCounter(): void {
    this.requestCount = 0;
    console.log('✅ Visa API monthly request counter reset');
  }

  /**
   * Get current usage stats
   */
  getUsageStats(): { used: number; limit: number; remaining: number } {
    return {
      used: this.requestCount,
      limit: this.monthlyLimit,
      remaining: this.monthlyLimit - this.requestCount
    };
  }
}

// Export singleton instance
export const visaAPIService = new VisaAPIService();
