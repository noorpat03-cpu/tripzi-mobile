import { load } from 'cheerio';
import puppeteer, { Browser, Page } from 'puppeteer';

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
  private lastRequestTime = 0;
  private browser: Browser | null = null;
  private readonly maxRetries = 3;

  private constructor() {}

  static getInstance(): GoogleWebSearchProvider {
    if (!GoogleWebSearchProvider.instance) {
      GoogleWebSearchProvider.instance = new GoogleWebSearchProvider();
    }
    return GoogleWebSearchProvider.instance;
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

  private async ensureBrowser(): Promise<Browser> {
    if (!this.browser) {
      console.log('[GoogleWebSearch] 🚀 Starting Puppeteer browser for Google scraping');
      this.browser = await puppeteer.launch({
        headless: true,
        executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium', // Use system Chromium instead of downloaded Chrome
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
          '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
        ]
      });
    }
    return this.browser;
  }

  private async closeBrowser(): Promise<void> {
    if (this.browser) {
      console.log('[GoogleWebSearch] 🔚 Closing Puppeteer browser');
      await this.browser.close();
      this.browser = null;
    }
  }

  private buildSearchUrl(searchQuery: string, cityName: string): string {
    const encodedQuery = encodeURIComponent(`${searchQuery} ${cityName}`);
    return `https://www.google.com/search?q=${encodedQuery}&hl=en&gl=us&num=10`;
  }

  private async fetchSearchResults(url: string): Promise<string> {
    let page: Page | null = null;
    let retryCount = 0;

    while (retryCount < this.maxRetries) {
      try {
        const browser = await this.ensureBrowser();
        page = await browser.newPage();

        // Set realistic viewport and user agent
        await page.setViewport({ width: 1366, height: 768 });
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');

        // Set additional headers to look more like a real browser
        await page.setExtraHTTPHeaders({
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'gzip, deflate, br',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,image/apng,*/*;q=0.8',
          'Connection': 'keep-alive',
          'Upgrade-Insecure-Requests': '1',
        });

        console.log(`[GoogleWebSearch] 🌐 Loading search page: ${url}`);
        
        // Navigate with increased timeout and wait for network to be idle
        await page.goto(url, { 
          waitUntil: 'networkidle2', 
          timeout: 30000 
        });

        // Wait for page to load and check for search results or blocks
        try {
          await page.waitForSelector('div[data-ved], .g, [data-result-index], .RNNXgb, #recaptcha, [data-consent-btn]', { timeout: 15000 });
        } catch (error) {
          // If selectors fail, check what's actually on the page
          const pageTitle = await page.title();
          const url = page.url();
          console.log(`[GoogleWebSearch] ⚠️ Page title: "${pageTitle}", URL: ${url}`);
          
          // Check for CAPTCHA or consent screens
          const hasCaptcha = await page.$('#recaptcha') !== null;
          const hasConsent = await page.$('[data-consent-btn]') !== null;
          const hasResults = await page.$('.g, [data-ved]') !== null;
          
          console.log(`[GoogleWebSearch] 🔍 Page content: CAPTCHA=${hasCaptcha}, Consent=${hasConsent}, Results=${hasResults}`);
          
          if (!hasResults && !hasCaptcha && !hasConsent) {
            // If no recognizable content, still try to get the HTML for debugging
            const bodyText = await page.evaluate(() => document.body.innerText?.substring(0, 200) || 'No body text');
            console.log(`[GoogleWebSearch] 📄 Page preview: ${bodyText}`);
          }
          
          throw error;
        }

        // Small delay to mimic human behavior
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 2000));

        const html = await page.content();
        await page.close();
        
        console.log('[GoogleWebSearch] ✅ Successfully fetched search results with Puppeteer');
        return html;

      } catch (error) {
        retryCount++;
        console.error(`[GoogleWebSearch] ❌ Attempt ${retryCount}/${this.maxRetries} failed:`, error);
        
        if (page) {
          await page.close().catch(() => {});
        }

        if (retryCount === this.maxRetries) {
          // Close browser on final failure to reset state
          await this.closeBrowser();
          throw new Error(`Failed to fetch search results after ${this.maxRetries} attempts: ${error}`);
        }

        // Exponential backoff with jitter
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
    
    // Parse Google search result cards
    // Google uses various selectors for different result types
    const resultSelectors = [
      'div[data-ved]', // General result containers
      '.g', // Standard search results
      '[data-result-index]' // Numbered results
    ];

    resultSelectors.forEach(selector => {
      $(selector).each((_, element) => {
        try {
          const result = this.extractRestaurantFromElement($, element, searchQuery, cityName);
          if (result && this.isValidRestaurant(result)) {
            restaurants.push(result);
          }
        } catch (error) {
          // Skip individual parsing errors but continue processing
        }
      });
    });

    // Deduplicate by name and return top 5
    const uniqueRestaurants = this.deduplicateRestaurants(restaurants);
    return uniqueRestaurants.slice(0, 5);
  }

  private extractRestaurantFromElement($: any, element: any, searchQuery: string, cityName: string): SearchedRestaurant | null {
    const $el = $(element);
    
    // Extract basic info
    const nameElement = $el.find('h3').first();
    const name = nameElement.text().trim();
    
    if (!name || name.length < 2) return null;
    
    // Extract URL
    const linkElement = $el.find('a[href]').first();
    const href = linkElement.attr('href') || '';
    const searchUrl = href.startsWith('/url?q=') 
      ? decodeURIComponent(href.split('/url?q=')[1]?.split('&')[0] || '')
      : href.startsWith('http') ? href : `https://www.google.com/search?q=${encodeURIComponent(name + ' ' + cityName)}`;

    // Extract description
    const descriptionElement = $el.find('span').filter((_: number, el: any) => {
      const text = $(el).text();
      return text.length > 20 && (
        text.includes('restaurant') || 
        text.includes('dining') || 
        text.includes('food') ||
        text.includes('cuisine') ||
        text.includes('menu')
      );
    }).first();
    
    let description = descriptionElement.text().trim();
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