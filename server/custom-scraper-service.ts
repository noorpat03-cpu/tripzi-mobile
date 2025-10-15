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

export class CustomScraperService {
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
      console.log('[Custom Scraper] Browser already initialized');
      return;
    }

    console.log('[Custom Scraper] Initializing Puppeteer...');
    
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
      
      console.log('[Custom Scraper] ✓ Browser initialized successfully');
    } catch (error: any) {
      console.error('[Custom Scraper] Failed to initialize browser:', error.message);
      throw new Error('Failed to initialize scraper browser');
    }
  }

  async close(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      console.log('[Custom Scraper] Browser closed');
    }
  }

  async scrapeGoogleFlights(params: {
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string;
    adults: number;
  }): Promise<any[]> {
    await this.initialize();

    const url = this.buildGoogleFlightsUrl(params);
    console.log('[Custom Scraper] Scraping Google Flights:', url);

    const page = await this.browser!.newPage();
    
    try {
      // Set viewport
      await page.setViewport(this.config.viewport);

      // Navigate to Google Flights
      await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: this.config.timeout
      });

      console.log('[Custom Scraper] Page loaded, waiting for flight cards...');

      // Wait for initial content
      await new Promise(resolve => setTimeout(resolve, 3000));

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
      
      console.log('[Custom Scraper] Page loaded, HTML length:', html.length);

      // Debug: Save HTML and screenshot
      try {
        fs.writeFileSync('/tmp/google-flights-debug.html', html);
        await page.screenshot({ path: '/tmp/google-flights-debug.png', fullPage: false });
        console.log('[Custom Scraper] Saved debug files: /tmp/google-flights-debug.html and .png');
      } catch (err) {
        console.log('[Custom Scraper] Could not save debug files:', err);
      }

      // Parse flights using Cheerio
      const flights = this.parseGoogleFlightsHTML(html);
      
      console.log(`[Custom Scraper] ✓ Extracted ${flights.length} flights`);
      
      return flights;
    } catch (error: any) {
      console.error('[Custom Scraper] Scraping failed:', error.message);
      throw new Error('Failed to scrape Google Flights');
    } finally {
      await page.close();
    }
  }

  private buildGoogleFlightsUrl(params: {
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string;
    adults: number;
  }): string {
    const { origin, destination, departureDate, returnDate, adults } = params;
    
    // Use simpler Google search format
    const baseUrl = 'https://www.google.com/search';
    const query = returnDate
      ? `flights from ${origin} to ${destination} ${departureDate} return ${returnDate}`
      : `flights from ${origin} to ${destination} ${departureDate}`;
    
    return `${baseUrl}?q=${encodeURIComponent(query)}`;
  }

  private parseGoogleFlightsHTML(html: string): any[] {
    const $ = cheerio.load(html);
    const flights: any[] = [];

    console.log('[Custom Scraper] Parsing HTML with Cheerio...');

    // Debug: Log all unique aria-label patterns
    const ariaLabels = new Set<string>();
    const fullAriaLabels: string[] = [];
    $('[aria-label]').each((i, el) => {
      const label = $(el).attr('aria-label');
      if (label) {
        // Collect full labels for detailed analysis
        if (label.toLowerCase().includes('leave') || label.toLowerCase().includes('depart') || 
            (label.includes('dollar') && label.length > 50)) {
          fullAriaLabels.push(label);
        }
        // Collect summary labels
        if (label.includes('flight') || label.includes('Flight') || label.includes('dollar') || label.includes('$')) {
          ariaLabels.add(label.substring(0, 150)); // First 150 chars
        }
      }
    });
    
    if (fullAriaLabels.length > 0) {
      console.log('[Custom Scraper] Found FULL flight aria-labels:');
      fullAriaLabels.slice(0, 3).forEach((label, i) => {
        console.log(`  [${i+1}] ${label.substring(0, 300)}${label.length > 300 ? '...' : ''}`);
      });
    } else if (ariaLabels.size > 0) {
      console.log('[Custom Scraper] Found aria-labels with flight/price keywords (but no full details):');
      Array.from(ariaLabels).slice(0, 5).forEach(label => {
        console.log('  ->', label);
      });
    } else {
      console.log('[Custom Scraper] No aria-labels with flight/price keywords found');
    }

    // Try multiple selector patterns
    const selectors = [
      '[aria-label*="From"][aria-label*="dollars"]',
      '[aria-label*="flight"]',
      '[role="link"][aria-label*="$"]',
      'li[role="listitem"]',
      '.pIav2d', // Common Google Flights class
      '[jsname]' // Google's internal attribute
    ];

    for (const selector of selectors) {
      const elements = $(selector);
      if (elements.length > 0) {
        console.log(`[Custom Scraper] Selector "${selector}" found ${elements.length} elements`);
        
        // Try parsing with this selector
        elements.slice(0, 10).each((index, element) => {
          const ariaLabel = $(element).attr('aria-label');
          
          if (!ariaLabel) return;

          try {
            const flight = this.parseFlightAriaLabel(ariaLabel);
            if (flight) {
              flights.push(flight);
            }
          } catch (error: any) {
            // Silent - only warn on first selector
          }
        });
        
        if (flights.length > 0) break;
      }
    }

    return flights;
  }

  private parseFlightAriaLabel(ariaLabel: string): any | null {
    // Enhanced regex to handle various formats
    const flightRegex = /From ([\d,]+(?:\.\d+)?) US dollars[^.]*?(Nonstop|[\d]+ stops?)[^.]*?with ([^.]+)\. Leaves ([^"]+) at ([^"]+) on ([^"]+) and arrives at ([^"]+) at ([^"]+) on ([^"]+)\. Total duration ([^.]+?)\./i;
    
    const match = ariaLabel.match(flightRegex);
    
    if (!match) return null;

    const [
      fullMatch,
      price,
      stops,
      airline,
      departureAirport,
      departureTime,
      departureDate,
      arrivalAirport,
      arrivalTime,
      arrivalDate,
      duration
    ] = match;

    return {
      price: Math.round(parseFloat(price.replace(/,/g, ''))),
      stops: this.parseStops(stops),
      airline: airline.trim(),
      departure: {
        airport: departureAirport.trim(),
        time: departureTime.trim(),
        date: departureDate.trim()
      },
      arrival: {
        airport: arrivalAirport.trim(),
        time: arrivalTime.trim(),
        date: arrivalDate.trim()
      },
      duration: duration.trim()
    };
  }

  private parseStops(stopsText: string): number {
    if (stopsText === 'Nonstop') return 0;
    const match = stopsText.match(/(\d+) stop/);
    return match ? parseInt(match[1]) : 0;
  }

  async getHealthStatus(): Promise<{
    healthy: boolean;
    browserInitialized: boolean;
    message: string;
  }> {
    return {
      healthy: this.browser !== null,
      browserInitialized: this.browser !== null,
      message: this.browser ? 'Scraper ready' : 'Browser not initialized'
    };
  }
}

// Singleton instance
let scraperInstance: CustomScraperService | null = null;

export function getCustomScraper(): CustomScraperService {
  if (!scraperInstance) {
    scraperInstance = new CustomScraperService();
  }
  return scraperInstance;
}
