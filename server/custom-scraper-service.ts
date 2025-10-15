import puppeteer, { Browser, Page } from 'puppeteer';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import * as cheerio from 'cheerio';

// Puppeteer Extra with Stealth (avoids bot detection)
const puppeteerExtra = require('puppeteer-extra');
puppeteerExtra.use(StealthPlugin());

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

    console.log('[Custom Scraper] Initializing Puppeteer with stealth mode...');
    
    try {
      this.browser = await puppeteerExtra.launch({
        headless: this.config.headless,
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

      // Wait for flight results to load
      await page.waitForSelector('[role="link"][aria-label*="flight"]', {
        timeout: this.config.timeout
      });

      // Get page HTML
      const html = await page.content();
      
      console.log('[Custom Scraper] Page loaded, HTML length:', html.length);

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
    
    const baseUrl = 'https://www.google.com/travel/flights';
    const searchParams = new URLSearchParams({
      hl: 'en',
      curr: 'USD'
    });
    
    // Build flight search string
    if (returnDate) {
      searchParams.append('q', `Flights from ${origin} to ${destination} departing ${departureDate} returning ${returnDate} ${adults} passenger${adults > 1 ? 's' : ''}`);
    } else {
      searchParams.append('q', `Flights from ${origin} to ${destination} on ${departureDate} ${adults} passenger${adults > 1 ? 's' : ''}`);
    }
    
    return `${baseUrl}?${searchParams.toString()}`;
  }

  private parseGoogleFlightsHTML(html: string): any[] {
    const $ = cheerio.load(html);
    const flights: any[] = [];

    console.log('[Custom Scraper] Parsing HTML with Cheerio...');

    // Find all flight cards by aria-label pattern
    $('[aria-label*="From"][aria-label*="dollars"]').each((index, element) => {
      const ariaLabel = $(element).attr('aria-label');
      
      if (!ariaLabel) return;

      try {
        const flight = this.parseFlightAriaLabel(ariaLabel);
        if (flight) {
          flights.push(flight);
        }
      } catch (error: any) {
        console.warn('[Custom Scraper] Failed to parse flight:', error.message);
      }
    });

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
