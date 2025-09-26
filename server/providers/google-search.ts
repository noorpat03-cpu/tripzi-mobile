import { load } from 'cheerio';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { Browser, Page, BrowserContext } from 'puppeteer';

// Add stealth plugin to evade detection
puppeteer.use(StealthPlugin());

export interface SearchedRestaurant {
  name: string;
  description: string;
  rating: number;
  reviewCount: number;
  priceLevel: string;
  estimatedTime: string;
  location: string;
  imageUrl: string;
  searchUrl: string;
}

interface SearchCache {
  [key: string]: {
    results: SearchedRestaurant[];
    timestamp: number;
  }
}

export class GoogleWebSearchProvider {
  private static instance: GoogleWebSearchProvider;
  private cache: SearchCache = {};
  private readonly cacheExpiryMs = 30 * 60 * 1000; // 30 minutes cache
  private readonly requestDelay = 3000; // 3 second delay between requests
  
  // Clear all cached search results
  public clearCache(): void {
    this.cache = {};
    console.log('[GoogleWebSearch] 🧹 Cache cleared - fresh searches will be performed');
  }
  private lastRequestTime = 0;
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private readonly maxRetries = 3;
  private isInitializing = false;

  private constructor() {}

  static getInstance(): GoogleWebSearchProvider {
    if (!GoogleWebSearchProvider.instance) {
      GoogleWebSearchProvider.instance = new GoogleWebSearchProvider();
    }
    return GoogleWebSearchProvider.instance;
  }

  /**
   * Initialize persistent browser with stealth plugin and user profile
   */
  private async initializePersistentBrowser(): Promise<void> {
    if (this.isInitializing) {
      // Wait for ongoing initialization
      while (this.isInitializing) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      return;
    }

    if (this.browser && this.context) {
      return; // Already initialized
    }

    this.isInitializing = true;
    
    try {
      console.log('[GoogleWebSearch] 🚀 Initializing persistent stealth browser');
      
      this.browser = await puppeteer.launch({
        headless: true,
        executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox', 
          '--disable-dev-shm-usage',
          '--disable-web-security',
          '--disable-features=VizDisplayCompositor',
          '--disable-extensions',
          '--disable-background-timer-throttling',
          '--disable-backgrounding-occluded-windows',
          '--disable-renderer-backgrounding',
          '--no-first-run',
          '--no-default-browser-check',
          '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        ]
      });

      // Create persistent context to maintain cookies and session
      this.context = await this.browser.createBrowserContext();
      console.log('[GoogleWebSearch] ✅ Persistent browser context created');
    } catch (error) {
      console.error('[GoogleWebSearch] ❌ Failed to initialize browser:', error);
      throw error;
    } finally {
      this.isInitializing = false;
    }
  }

  /**
   * Search for restaurants using Google web search
   */
  async searchRestaurantsByQuery(searchQuery: string, cityName: string): Promise<SearchedRestaurant[]> {
    try {
      const cacheKey = `${searchQuery}:${cityName}`;
      
      // Check cache first
      if (this.cache[cacheKey] && Date.now() - this.cache[cacheKey].timestamp < this.cacheExpiryMs) {
        console.log(`[GoogleWebSearch] 💾 Using cached results for: ${searchQuery}`);
        return this.cache[cacheKey].results;
      }

      console.log(`[GoogleWebSearch] 🔍 Searching Google for: ${searchQuery}`);
      
      // Rate limiting - respect Google's ToS
      await this.throttleRequest();
      
      const searchUrl = this.buildSearchUrl(searchQuery, cityName);
      const html = await this.fetchSearchResults(searchUrl);
      const restaurants = this.parseRestaurantResults(html, searchQuery, cityName);
      
      // Cache results
      this.cache[cacheKey] = {
        results: restaurants,
        timestamp: Date.now()
      };

      console.log(`[GoogleWebSearch] ✅ Found ${restaurants.length} restaurants for: ${searchQuery}`);
      return restaurants;
      
    } catch (error) {
      console.error(`[GoogleWebSearch] ❌ Error searching for: ${searchQuery}`, error);
      return [];
    }
  }

  private async throttleRequest(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;
    
    if (timeSinceLastRequest < this.requestDelay) {
      const delay = this.requestDelay - timeSinceLastRequest;
      console.log(`[GoogleWebSearch] ⏳ Throttling request, waiting ${delay}ms`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    this.lastRequestTime = Date.now();
  }

  /**
   * Analyze page state to detect consent screens, CAPTCHA, and search results
   */
  private async analyzePageState(page: Page): Promise<{hasConsent: boolean, hasCaptcha: boolean, hasResults: boolean}> {
    const pageTitle = await page.title();
    const url = page.url();
    
    console.log(`[GoogleWebSearch] 🔍 Analyzing page: "${pageTitle}" at ${url}`);
    
    // Check for various page elements
    const [hasConsent, hasCaptcha, hasResults] = await Promise.all([
      // Consent indicators
      page.$('button[aria-label*="Accept"], button[aria-label*="I agree"], button:has-text("I agree"), button:has-text("Accept all"), [data-consent-btn], .VfPpkd-LgbsSe[jsname="b3VHJd"]').then(el => !!el),
      // CAPTCHA indicators  
      page.$('#recaptcha, .g-recaptcha, [data-captcha], iframe[src*="recaptcha"]').then(el => !!el),
      // Search result indicators
      page.$('#search .g, [data-ved], .yuRUbf, .tF2Cxc, .MjjYud').then(el => !!el)
    ]);
    
    console.log(`[GoogleWebSearch] 📊 Page state: consent=${hasConsent}, captcha=${hasCaptcha}, results=${hasResults}`);
    
    return { hasConsent, hasCaptcha, hasResults };
  }

  /**
   * Handle consent screens by clicking accept buttons
   */
  private async handleConsentScreen(page: Page): Promise<void> {
    try {
      // Try different consent button selectors
      const consentSelectors = [
        'button[aria-label*="Accept"]',
        'button[aria-label*="I agree"]', 
        'button:has-text("I agree")',
        'button:has-text("Accept all")',
        '[data-consent-btn]',
        '.VfPpkd-LgbsSe[jsname="b3VHJd"]',
        'button[jsname="b3VHJd"]'
      ];
      
      for (const selector of consentSelectors) {
        const button = await page.$(selector);
        if (button) {
          console.log(`[GoogleWebSearch] 🍪 Clicking consent button: ${selector}`);
          await button.click();
          await new Promise(resolve => setTimeout(resolve, 1000)); // Wait for action
          return;
        }
      }
      
      console.log('[GoogleWebSearch] ⚠️ No consent button found to click');
    } catch (error) {
      console.error('[GoogleWebSearch] ❌ Error handling consent:', error);
      throw error;
    }
  }

  /**
   * Wait for search results to fully load
   */
  private async waitForSearchResults(page: Page): Promise<void> {
    try {
      console.log('[GoogleWebSearch] ⏳ Waiting for search results to load...');
      
      // Wait for search results container and actual results
      await page.waitForSelector('#search', { timeout: 10000 });
      await page.waitForSelector('#search .g, [data-ved], .yuRUbf', { timeout: 10000 });
      
      // Additional wait for dynamic content
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      console.log('[GoogleWebSearch] ✅ Search results loaded');
    } catch (error) {
      console.log('[GoogleWebSearch] ⚠️ Timeout waiting for search results, proceeding with available content');
    }
  }

  /**
   * Validate SERP quality before parsing
   */
  private async validateSERP(html: string): Promise<void> {
    const hasSearchContainer = html.includes('id="search"');
    const hasResults = html.includes('data-ved') || html.includes('class="g"');
    const hasRestaurantContent = html.toLowerCase().includes('restaurant');
    
    console.log(`[GoogleWebSearch] 🔍 SERP validation: container=${hasSearchContainer}, results=${hasResults}, restaurants=${hasRestaurantContent}`);
    
    if (!hasSearchContainer) {
      throw new Error('Invalid SERP: No search container found');
    }
    
    if (!hasResults) {
      throw new Error('Invalid SERP: No search results found');
    }
    
    // Don't require restaurant content as it might be in different languages or formats
    console.log('[GoogleWebSearch] ✅ SERP validation passed');
  }

  private buildSearchUrl(searchQuery: string, cityName: string): string {
    const encodedQuery = encodeURIComponent(`${searchQuery} ${cityName}`);
    return `https://www.google.com/search?q=${encodedQuery}&hl=en&gl=us&num=10`;
  }

  /**
   * Debug HTML structure to understand Google's current format
   */
  private debugHTMLStructure(html: string, searchType: string): void {
    const $ = load(html);
    
    console.log(`[GoogleWebSearch] 🔍 Debugging HTML structure for ${searchType}:`);
    console.log(`  📄 Total HTML length: ${html.length}`);
    
    // Check for various Google page elements
    const bodyClasses = $('body').attr('class') || 'none';
    const htmlClasses = $('html').attr('class') || 'none';
    console.log(`  🏷️ Body classes: ${bodyClasses}`);
    console.log(`  🏷️ HTML classes: ${htmlClasses}`);
    
    // Check for search containers
    const searchContainer = $('#search').length;
    const searchResults = $('.g').length;
    const dataVed = $('[data-ved]').length;
    const yuRUbf = $('.yuRUbf').length;
    const tF2Cxc = $('.tF2Cxc').length;
    console.log(`  🔍 Search containers: #search=${searchContainer}, .g=${searchResults}, [data-ved]=${dataVed}`);
    console.log(`  🔍 Result elements: .yuRUbf=${yuRUbf}, .tF2Cxc=${tF2Cxc}`);
    
    // Look for any divs that might be results
    const allDivs = $('div').length;
    const divsWithClasses = $('div[class]').length;
    const divsWithIds = $('div[id]').length;
    console.log(`  📦 Div elements: total=${allDivs}, with-classes=${divsWithClasses}, with-ids=${divsWithIds}`);
    
    // Check for restaurant-related content
    const restaurantText = html.toLowerCase().includes('restaurant');
    const italianText = html.toLowerCase().includes('italian');
    const tokyoText = html.toLowerCase().includes('tokyo');
    console.log(`  🍽️ Content check: restaurant=${restaurantText}, italian=${italianText}, tokyo=${tokyoText}`);
    
    // Sample first 1000 chars for manual inspection
    const sample = html.substring(0, 1000).replace(/\s+/g, ' ');
    console.log(`  📖 HTML sample (first 1000 chars): ${sample}`);
    
    // Look for any anchor tags that might be restaurant links
    const allLinks = $('a').length;
    const linksWithHref = $('a[href]').length;
    console.log(`  🔗 Links: total=${allLinks}, with-href=${linksWithHref}`);
    
    // Check for specific Google result patterns
    const patterns = [
      'div[jscontroller]',
      'div[jsname]', 
      'div[data-async-context]',
      '.MjjYud',
      '.kvH3mc',
      '.VwiC3b'
    ];
    
    patterns.forEach(pattern => {
      const count = $(pattern).length;
      console.log(`  🎯 Pattern ${pattern}: ${count} elements`);
    });
  }

  /**
   * Cleanup persistent browser resources
   */
  public async cleanup(): Promise<void> {
    if (this.context) {
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      console.log('[GoogleWebSearch] 🔚 Closing persistent browser');
      await this.browser.close();
      this.browser = null;
    }
  }

  /**
   * Fetch search results using persistent browser with consent handling and SERP validation
   */
  private async fetchSearchResults(url: string): Promise<string> {
    let page: Page | null = null;
    let retryCount = 0;

    while (retryCount < this.maxRetries) {
      try {
        // Initialize persistent browser if needed
        await this.initializePersistentBrowser();
        
        if (!this.context) {
          throw new Error('Browser context not available');
        }

        // Create new page in persistent context
        page = await this.context.newPage();

        // Set realistic viewport and headers
        await page.setViewport({ width: 1366, height: 768 });
        await page.setExtraHTTPHeaders({
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        });

        console.log(`[GoogleWebSearch] 🌐 Loading search page: ${url}`);
        
        // Navigate to search page
        await page.goto(url, { 
          waitUntil: 'networkidle2', 
          timeout: 30000 
        });

        // Check page state and handle consent/CAPTCHA
        const pageState = await this.analyzePageState(page);
        
        if (pageState.hasConsent) {
          console.log('[GoogleWebSearch] 🍪 Handling consent screen...');
          await this.handleConsentScreen(page);
          
          // Wait for redirect after consent
          await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 10000 }).catch(() => {
            console.log('[GoogleWebSearch] ⚠️ No navigation after consent, continuing...');
          });
          
          // Re-analyze page state after consent
          const newState = await this.analyzePageState(page);
          if (newState.hasCaptcha) {
            throw new Error('CAPTCHA detected after consent - manual intervention required');
          }
        }

        if (pageState.hasCaptcha) {
          throw new Error('CAPTCHA detected - search quotas exceeded or bot detection triggered');
        }

        if (!pageState.hasResults) {
          // Re-check after a delay - sometimes results load slowly
          await new Promise(resolve => setTimeout(resolve, 2000));
          const finalState = await this.analyzePageState(page);
          
          if (!finalState.hasResults) {
            const pageTitle = await page.title();
            const currentUrl = page.url();
            console.log(`[GoogleWebSearch] ❌ No search results found. Title: "${pageTitle}", URL: ${currentUrl}`);
            throw new Error(`No search results detected on page: ${pageTitle}`);
          }
        }

        // Wait for search results to fully load
        await this.waitForSearchResults(page);

        // Extract HTML
        const html = await page.content();
        
        // Debug: Save HTML sample for analysis
        this.debugHTMLStructure(html, 'tokyo-italian');
        
        // Validate SERP quality
        await this.validateSERP(html);
        
        // Cleanup page but keep browser context for reuse
        if (page) {
          await page.close();
        }
        
        console.log(`[GoogleWebSearch] ✅ Successfully fetched valid SERP (${html.length} chars)`);
        return html;

      } catch (error) {
        retryCount++;
        console.error(`[GoogleWebSearch] ❌ Attempt ${retryCount}/${this.maxRetries} failed:`, error);
        
        // Cleanup page
        if (page) {
          await page.close().catch(() => {});
        }

        if (retryCount === this.maxRetries) {
          throw new Error(`Failed to fetch search results after ${this.maxRetries} attempts: ${error}`);
        }

        // Exponential backoff
        const delay = Math.min(1000 * Math.pow(2, retryCount) + Math.random() * 1000, 10000);
        console.log(`[GoogleWebSearch] ⏳ Retrying in ${delay}ms...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw new Error('Unexpected end of retry loop');
  }

  private parseRestaurantResults(html: string, searchQuery: string, cityName: string): SearchedRestaurant[] {
    const $ = load(html);
    const restaurants: SearchedRestaurant[] = [];
    
    console.log(`[GoogleWebSearch] 🔍 Parsing HTML (length: ${html.length}) for restaurant results...`);
    
    // DEBUG: Analyze HTML structure to understand Google's 2025 format
    this.debugHTMLStructure(html, `${searchQuery}-${cityName}`);
    
    // Debug: Check for common Google page types
    const isConsentPage = html.includes('consent') || html.includes('cookie') || html.includes('privacy');
    const isCaptcha = html.includes('captcha') || html.includes('recaptcha');
    const hasSearchResults = html.includes('search') && (html.includes('result') || html.includes('link'));
    const isMobile = html.includes('mobile') || html.includes('viewport');
    console.log(`[GoogleWebSearch] 🔍 Page type: consent=${isConsentPage}, captcha=${isCaptcha}, hasResults=${hasSearchResults}, mobile=${isMobile}`);
    
    // Debug: Look for any div elements at all
    const allDivs = $('div').length;
    const allLinks = $('a').length;
    const allSpans = $('span').length;
    console.log(`[GoogleWebSearch] 🔍 Basic elements: ${allDivs} divs, ${allLinks} links, ${allSpans} spans`);
    
    // Parse Google search result cards using 2025 selectors with fallbacks
    const resultSelectors = [
      '.g',                     // Classic Google result container (still used)
      'div[data-ved]',          // Data attribute based containers
      'div[data-hveid]',        // Alternative data attribute containers
      '.yuRUbf',                // Modern Google result container
      '.tF2Cxc',                // New result wrapper
      '[data-result-index]',    // Numbered results
      '.commercial-unit-desktop-top' // Business listing containers
    ];

    let totalElements = 0;
    
    resultSelectors.forEach(selector => {
      const elements = $(selector);
      console.log(`[GoogleWebSearch] 🔍 Found ${elements.length} elements with selector "${selector}"`);
      totalElements += elements.length;
      
      elements.each((_, element) => {
        try {
          const result = this.extractRestaurantFromElement($, element, searchQuery, cityName);
          if (result && this.isValidRestaurant(result)) {
            restaurants.push(result);
            console.log(`[GoogleWebSearch] ✅ Extracted restaurant: "${result.name}"`);
          }
        } catch (error) {
          console.log(`[GoogleWebSearch] ⚠️ Error parsing element: ${error}`);
        }
      });
    });
    
    console.log(`[GoogleWebSearch] 📊 Processed ${totalElements} total elements, found ${restaurants.length} restaurants`);

    // Deduplicate by name and return top 5
    const uniqueRestaurants = this.deduplicateRestaurants(restaurants);
    return uniqueRestaurants.slice(0, 5);
  }

  private extractRestaurantFromElement($: any, element: any, searchQuery: string, cityName: string): SearchedRestaurant | null {
    const $el = $(element);
    
    // Extract name using modern Google selectors with fallbacks
    let name = '';
    
    // Try modern Google title selectors first
    const titleSelectors = [
      '.LC20lb',              // Modern Google title class
      'h3 a',                 // Classic heading link
      'a h3',                 // Alternative heading link
      '.r a h3',              // Classic result link heading
      '[role="heading"] a',   // Semantic heading with role
      'h3',                   // Direct heading fallback
      '.yuRUbf a'             // Modern result container link
    ];
    
    for (const selector of titleSelectors) {
      const element = $el.find(selector).first();
      if (element.length) {
        name = element.text().trim();
        if (name && name.length >= 2) break;
      }
    }
    
    if (!name || name.length < 2) {
      console.log(`[GoogleWebSearch] ⚠️ No valid name found in element`);
      return null;
    }
    
    console.log(`[GoogleWebSearch] 🏷️ Found potential restaurant name: "${name}"`);
    
    // Extract URL using modern Google selectors
    let searchUrl = '';
    
    const linkSelectors = [
      '.yuRUbf a',           // Modern Google link container
      'a[href]',             // Any link
      '.r a',                // Classic result link
      '.TbwUpd cite',        // Citation with link
      'cite.qLRx3b'          // Modern citation class
    ];
    
    for (const selector of linkSelectors) {
      const linkElement = $el.find(selector).first();
      if (linkElement.length) {
        const href = linkElement.attr('href') || '';
        if (href) {
          searchUrl = href.startsWith('/url?q=') 
            ? decodeURIComponent(href.split('/url?q=')[1]?.split('&')[0] || '')
            : href.startsWith('http') ? href : '';
          if (searchUrl) break;
        }
      }
    }
    
    // Fallback URL if none found
    if (!searchUrl) {
      searchUrl = `https://www.google.com/search?q=${encodeURIComponent(name + ' ' + cityName)}`;
    }

    // Extract description using modern Google selectors
    let description = '';
    
    const descriptionSelectors = [
      '.VwiC3b',             // Modern Google snippet class
      '.IsZvec',             // Alternative snippet class
      '.s',                  // Classic snippet class
      '.st',                 // Alternative classic snippet
      'span[data-ved] span'  // Data attribute based snippet
    ];
    
    for (const selector of descriptionSelectors) {
      const descElement = $el.find(selector).first();
      if (descElement.length) {
        const text = descElement.text().trim();
        if (text.length > 20 && (
          text.includes('restaurant') || 
          text.includes('dining') || 
          text.includes('food') ||
          text.includes('cuisine') ||
          text.includes('menu') ||
          text.includes('eat') ||
          text.includes('serve') ||
          text.includes('dish')
        )) {
          description = text;
          break;
        }
      }
    }
    
    // Fallback description if none found
    if (!description || description.length < 10) {
      description = `${name} is a restaurant in ${cityName} offering quality dining experience.`;
    }

    // Extract rating (look for rating patterns)
    let rating = 4.0;
    let reviewCount = 0;
    
    $el.find('span').each((_: number, span: any) => {
      const text = $(span).text();
      const ratingMatch = text.match(/(\d+\.?\d*)\s*\/?\s*5?\s*★?/);
      const reviewMatch = text.match(/(\d{1,5})\s*(reviews?|ratings?)/i);
      
      if (ratingMatch) {
        const parsedRating = parseFloat(ratingMatch[1]);
        if (parsedRating >= 1 && parsedRating <= 5) {
          rating = parsedRating;
        }
      }
      
      if (reviewMatch) {
        reviewCount = parseInt(reviewMatch[1]);
      }
    });

    // Determine price level based on keywords
    const priceLevel = this.inferPriceLevel(description + ' ' + name);
    
    // Generate location from city name
    const location = this.extractLocation(description, cityName);

    return {
      name,
      description,
      rating,
      reviewCount,
      priceLevel,
      estimatedTime: '30-45 min',
      location,
      imageUrl: this.getImageForCuisine('restaurant'),
      searchUrl
    };
  }

  private isValidRestaurant(result: SearchedRestaurant): boolean {
    // Filter out clearly non-restaurant results
    const blacklistTerms = [
      'delivery', 'uber eats', 'doordash', 'grubhub', 'foodpanda',
      'app store', 'download', 'reviews app', 'booking.com',
      'tripadvisor.com', 'yelp.com', 'zomato.com'
    ];
    
    const lowerName = result.name.toLowerCase();
    const lowerDesc = result.description.toLowerCase();
    
    // Check if it's a delivery service or app
    for (const term of blacklistTerms) {
      if (lowerName.includes(term) || lowerDesc.includes(term)) {
        return false;
      }
    }
    
    // Must have a reasonable name length
    if (result.name.length < 2 || result.name.length > 100) {
      return false;
    }
    
    return true;
  }

  private deduplicateRestaurants(restaurants: SearchedRestaurant[]): SearchedRestaurant[] {
    const seen = new Set<string>();
    return restaurants.filter(restaurant => {
      const key = restaurant.name.toLowerCase().trim();
      if (seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
  }

  private inferPriceLevel(text: string): string {
    const lower = text.toLowerCase();
    
    if (lower.includes('fine dining') || lower.includes('luxury') || lower.includes('expensive') || 
        lower.includes('michelin') || lower.includes('upscale') || lower.includes('premium')) {
      return '$$$$';
    }
    
    if (lower.includes('mid-range') || lower.includes('moderate') || lower.includes('casual dining')) {
      return '$$$';
    }
    
    if (lower.includes('budget') || lower.includes('cheap') || lower.includes('affordable') || 
        lower.includes('fast food') || lower.includes('quick service')) {
      return '$';
    }
    
    return '$$'; // Default to moderate pricing
  }

  private extractLocation(description: string, cityName: string): string {
    // Look for location indicators in description
    const locationMatch = description.match(/(?:in|at|near|on)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)/);
    if (locationMatch) {
      return locationMatch[1];
    }
    
    // Default to city center
    return `${cityName} Center`;
  }

  private getImageForCuisine(cuisineType: string): string {
    const imageMap: Record<string, string> = {
      'restaurant': 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=600&h=400',
      'chinese': 'https://images.unsplash.com/photo-1526318896980-cf78c088247c?w=600&h=400',
      'indian': 'https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=600&h=400',
      'italian': 'https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=600&h=400',
      'japanese': 'https://images.unsplash.com/photo-1579952363873-27d3bfad9c0d?w=600&h=400',
      'mexican': 'https://images.unsplash.com/photo-1565299585323-38174c13e7d5?w=600&h=400',
      'american': 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600&h=400'
    };
    
    return imageMap[cuisineType.toLowerCase()] || imageMap['restaurant'];
  }
}