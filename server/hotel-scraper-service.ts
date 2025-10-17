import puppeteer, { Browser, Page } from 'puppeteer';
import * as cheerio from 'cheerio';
import * as fs from 'fs';

interface ScraperConfig {
  headless: boolean;
  timeout: number;
  viewport: {
    width: number;
    height: number;
  };
}

export class HotelScraperService {
  private browser: Browser | null = null;
  private config: ScraperConfig = {
    headless: true,
    timeout: 30000,
    viewport: {
      width: 1920,
      height: 1080
    }
  };

  async initialize(): Promise<void> {
    if (this.browser) {
      console.log('[Hotel Scraper] Browser already initialized');
      return;
    }

    console.log('[Hotel Scraper] Initializing Puppeteer...');
    
    try {
      this.browser = await puppeteer.launch({
        headless: this.config.headless,
        executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-accelerated-2d-canvas',
          '--no-first-run',
          '--no-zygote',
          '--disable-gpu'
        ]
      });
      
      console.log('[Hotel Scraper] ✓ Browser initialized successfully');
    } catch (error: any) {
      console.error('[Hotel Scraper] Failed to initialize browser:', error.message);
      throw new Error('Failed to initialize hotel scraper browser');
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      console.log('[Hotel Scraper] Browser closed');
    }
  }

  async scrapeGoogleHotels(params: {
    destination: string;
    checkIn: string;
    checkOut: string;
    rooms: number;
    guests: number;
  }): Promise<any[]> {
    try {
      // Check if browser is connected, reinitialize if needed
      if (!this.browser || !this.browser.isConnected()) {
        console.log('[Hotel Scraper] Browser not connected, reinitializing...');
        this.browser = null;
        await this.initialize();
      }
    } catch (error: any) {
      console.error('[Hotel Scraper] Browser check failed:', error.message);
      this.browser = null;
      await this.initialize();
    }

    const url = this.buildGoogleHotelsUrl(params);
    console.log('[Hotel Scraper] Scraping Google Hotels:', url);

    let page;
    try {
      page = await this.browser!.newPage();
    } catch (error: any) {
      console.error('[Hotel Scraper] Failed to create page:', error.message);
      // Reinitialize browser and try again
      this.browser = null;
      await this.initialize();
      page = await this.browser!.newPage();
    }
    
    try {
      // Set viewport
      await page.setViewport(this.config.viewport);

      // Navigate to Google Hotels
      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: this.config.timeout
      });

      console.log('[Hotel Scraper] Page loaded, waiting for hotel cards...');

      // Wait for initial content
      await new Promise(resolve => setTimeout(resolve, 4000));

      // Scroll down to trigger lazy loading
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight / 2);
      });
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Scroll down more
      await page.evaluate(() => {
        window.scrollTo(0, document.body.scrollHeight);
      });
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Get page HTML
      const html = await page.content();
      
      console.log('[Hotel Scraper] Page loaded, HTML length:', html.length);

      // Debug: Save HTML and screenshot
      try {
        fs.writeFileSync('/tmp/google-hotels-debug.html', html);
        await page.screenshot({ path: '/tmp/google-hotels-debug.png', fullPage: false });
        console.log('[Hotel Scraper] Saved debug files: /tmp/google-hotels-debug.html and .png');
      } catch (err) {
        console.log('[Hotel Scraper] Could not save debug files:', err);
      }

      // Extract hotels directly from DOM using Puppeteer evaluate
      const hotels = await page.evaluate((destination) => {
        const hotelData: any[] = [];
        
        // Find all elements with aria-labels containing price patterns
        // Handles multiple currencies and formats: $88, €90, £120, ₹5000, $1,299.50
        const priceElements = Array.from(document.querySelectorAll('[aria-label*="Prices starting from"], [aria-label*="Starting at"], [aria-label*="From"]'));
        
        priceElements.forEach((element, index) => {
          const ariaLabel = element.getAttribute('aria-label') || '';
          
          // Extract price and hotel name from aria-label
          // Flexible regex for any currency and number format
          // Matches: "Prices starting from $88, Hotel Name" or "Starting at €90, Hotel"
          const pricePatterns = [
            /Prices starting from\s*([€£¥₹$]?)[\s]*([\d,]+\.?\d*)\s*,\s*(.+)/i,
            /Starting at\s*([€£¥₹$]?)[\s]*([\d,]+\.?\d*)\s*,\s*(.+)/i,
            /From\s*([€£¥₹$]?)[\s]*([\d,]+\.?\d*)\s*,\s*(.+)/i
          ];
          
          let match = null;
          for (const pattern of pricePatterns) {
            match = ariaLabel.match(pattern);
            if (match) break;
          }
          
          if (match) {
            // Extract currency symbol (or default to $) and clean price
            const currencySymbol = match[1] || '$';
            const priceString = match[2].replace(/,/g, ''); // Remove commas
            const price = parseFloat(priceString);
            const hotelName = match[3].trim();
            
            // Map currency symbol to code
            const currencyMap: { [key: string]: string } = {
              '$': 'USD',
              '€': 'EUR',
              '£': 'GBP',
              '¥': 'JPY',
              '₹': 'INR'
            };
            const currency = currencyMap[currencySymbol] || 'USD';
            
            // Try to find rating nearby
            let rating = 0;
            const parentElement = element.parentElement;
            if (parentElement) {
              const ratingElement = parentElement.querySelector('[aria-label*="stars"]');
              if (ratingElement) {
                const ratingText = ratingElement.getAttribute('aria-label') || '';
                const ratingMatch = ratingText.match(/([\d.]+)\s*stars?/);
                if (ratingMatch) {
                  rating = parseFloat(ratingMatch[1]);
                }
              }
            }
            
            // Try to extract property-specific URL
            let deepLink = '';
            // Check if element itself is an anchor tag
            if (element.tagName === 'A') {
              deepLink = (element as HTMLAnchorElement).href;
            } else {
              // Check if element or parent is a link
              const linkElement = element.closest('a');
              if (linkElement) {
                deepLink = linkElement.href;
              }
            }
            
            hotelData.push({
              id: `google-hotel-${index}`,
              name: hotelName,
              description: `Hotel in ${destination}`,
              rating: rating,
              reviewCount: 0,
              price: price,
              currency: currency,
              image: '',
              amenities: [],
              location: destination,
              deepLink: deepLink, // Property-specific URL
              latitude: 0,
              longitude: 0,
              source: 'google_scraper'
            });
          }
        });
        
        return hotelData;
      }, params.destination);
      
      console.log(`[Hotel Scraper] ✓ Extracted ${hotels.length} hotels from DOM`);
      
      // Fill in generic search URL for hotels without property-specific links
      const hotelsWithLinks = hotels.map(hotel => ({
        ...hotel,
        deepLink: hotel.deepLink || this.buildGoogleHotelsUrl(params)
      }));
      
      return hotelsWithLinks;
    } catch (error: any) {
      console.error('[Hotel Scraper] Scraping failed:', error.message);
      throw new Error('Failed to scrape Google Hotels');
    } finally {
      await page.close();
    }
  }

  private buildGoogleHotelsUrl(params: {
    destination: string;
    checkIn: string;
    checkOut: string;
    rooms: number;
    guests: number;
  }): string {
    const { destination, checkIn, checkOut, rooms, guests } = params;
    
    // Google Hotels URL format
    const baseUrl = 'https://www.google.com/travel/hotels';
    
    // Build query parameters
    const queryParams = new URLSearchParams({
      q: `hotels in ${destination}`,
      ts: 'CAESABoAKgIKAA',
      hl: 'en-US',
      gl: 'us'
    });

    // Add dates if provided
    if (checkIn && checkOut) {
      queryParams.set('checkin', checkIn);
      queryParams.set('checkout', checkOut);
    }

    // Add guests
    if (guests) {
      queryParams.set('adults', guests.toString());
    }

    return `${baseUrl}?${queryParams.toString()}`;
  }

  private parseGoogleHotelsHTML(html: string, params: any): any[] {
    const $ = cheerio.load(html);
    const hotels: any[] = [];

    // Try multiple selectors for hotel cards
    const selectors = [
      '.qCaQMc', // Main hotel card
      '[data-hotel-id]', // Hotels with data attribute
      '.hmHBZd', // Alternative hotel card
      '.YpBaxf' // Another possible selector
    ];

    let hotelElements: cheerio.Cheerio<cheerio.Element> | null = null;
    
    for (const selector of selectors) {
      const elements = $(selector);
      if (elements.length > 0) {
        console.log(`[Hotel Scraper] Found ${elements.length} hotels using selector: ${selector}`);
        hotelElements = elements;
        break;
      }
    }

    if (!hotelElements || hotelElements.length === 0) {
      console.warn('[Hotel Scraper] No hotel cards found with any selector');
      return [];
    }

    hotelElements.each((index, element) => {
      try {
        const $card = $(element);

        // Extract hotel name
        const name = $card.find('.BgYkof, .NX44Pc, h2, h3').first().text().trim();
        
        // Extract price - try multiple selectors
        let priceText = $card.find('.prw4hc, .kixHKb, [data-price]').first().text().trim();
        
        // Parse price
        const priceMatch = priceText.match(/\$?(\d+[\d,]*)/);
        const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : 0;

        // Extract rating
        const ratingText = $card.find('.KFi5wf, .lA0BZ, [aria-label*="star"]').first().text().trim();
        const ratingMatch = ratingText.match(/([\d.]+)/);
        const rating = ratingMatch ? parseFloat(ratingMatch[1]) : 0;

        // Extract review count
        const reviewText = $card.find('.sSHqwe, .jdzyld').first().text().trim();
        const reviewMatch = reviewText.match(/([\d,]+)/);
        const reviewCount = reviewMatch ? parseInt(reviewMatch[1].replace(/,/g, '')) : 0;

        // Extract description/amenities
        const description = $card.find('.JFaVxb, .KS7AEc').first().text().trim();

        // Extract image
        const imageUrl = $card.find('img').first().attr('src') || '';

        // Only add hotels with names and prices
        if (name && price > 0) {
          hotels.push({
            id: `google-hotel-${index}`,
            name: name,
            description: description || `Hotel in ${params.destination}`,
            rating: rating,
            reviewCount: reviewCount,
            price: price,
            currency: 'USD',
            image: imageUrl,
            amenities: [],
            location: params.destination,
            deepLink: this.buildGoogleHotelsUrl(params),
            latitude: 0,
            longitude: 0,
            source: 'google_scraper'
          });
        }
      } catch (error: any) {
        console.error(`[Hotel Scraper] Error parsing hotel card ${index}:`, error.message);
      }
    });

    return hotels;
  }
}

export const hotelScraperService = new HotelScraperService();
