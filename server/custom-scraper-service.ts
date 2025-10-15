import puppeteer, { Browser, Page } from 'puppeteer';
import * as cheerio from 'cheerio';
import * as fs from 'fs';
import { scraperHealthMonitor } from './scraper-health-monitor';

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
    try {
      // Check if browser is connected, reinitialize if needed
      if (!this.browser || !this.browser.isConnected()) {
        console.log('[Custom Scraper] Browser not connected, reinitializing...');
        this.browser = null;
        await this.initialize();
      }
    } catch (error: any) {
      console.error('[Custom Scraper] Browser check failed:', error.message);
      this.browser = null;
      await this.initialize();
    }

    const url = this.buildGoogleFlightsUrl(params);
    console.log('[Custom Scraper] Scraping Google Flights:', url);

    let page;
    try {
      page = await this.browser!.newPage();
    } catch (error: any) {
      console.error('[Custom Scraper] Failed to create page:', error.message);
      // Reinitialize browser and try again
      this.browser = null;
      await this.initialize();
      page = await this.browser!.newPage();
    }
    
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

      // Parse flights using Cheerio - pass params for fallback airport codes
      const flights = this.parseGoogleFlightsHTML(html, params);
      
      console.log(`[Custom Scraper] ✓ Extracted ${flights.length} flights`);
      
      // Record health metrics
      scraperHealthMonitor.recordSuccess(flights.length);
      
      return flights;
    } catch (error: any) {
      console.error('[Custom Scraper] Scraping failed:', error.message);
      
      // Determine error type for health monitoring
      if (error.message.includes('browser') || error.message.includes('page') || error.message.includes('timeout')) {
        scraperHealthMonitor.recordBrowserError(error.message);
      } else {
        scraperHealthMonitor.recordParseError(error.message);
      }
      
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
    
    // Use Google Flights URL format (same as Oxylabs uses)
    const baseUrl = 'https://www.google.com/travel/flights';
    
    // Build query string - Google Flights accepts natural language queries
    const query = returnDate
      ? `Flights from ${origin} to ${destination} departing ${departureDate} returning ${returnDate}`
      : `Flights from ${origin} to ${destination} on ${departureDate}`;
    
    return `${baseUrl}?hl=en&curr=USD&q=${encodeURIComponent(query)}`;
  }

  private parseGoogleFlightsHTML(html: string, params: {
    origin: string;
    destination: string;
    departureDate: string;
    returnDate?: string;
    adults: number;
  }): any[] {
    const $ = cheerio.load(html);
    const flights: any[] = [];

    console.log('[Custom Scraper] Parsing HTML with Cheerio (using Oxylabs selectors)...');

    // Use Oxylabs' proven CSS selectors
    // Flight container: li.pIav2d
    const flightListings = $('li.pIav2d');
    
    console.log(`[Custom Scraper] Found ${flightListings.length} flight listings with .pIav2d selector`);

    flightListings.each((index, element) => {
      try {
        const $element = $(element);
        
        // Extract price using Oxylabs' selector: .BVAVmf → .YMlIz
        const priceElement = $element.find('div.BVAVmf').find('div.YMlIz');
        const priceText = priceElement.text().trim();
        
        // Extract full aria-label for detailed parsing
        const ariaLabel = $element.attr('aria-label') || '';
        
        // Debug: Log first flight's aria-label
        if (index === 0) {
          console.log('[Custom Scraper] First flight aria-label length:', ariaLabel.length);
          console.log('[Custom Scraper] Aria-label snippet:', ariaLabel.substring(0, 200));
        }
        
        // Extract using aria-label (contains all details)
        if (ariaLabel && ariaLabel.includes('Leaves') && ariaLabel.includes('arrives')) {
          if (index === 0) console.log('[Custom Scraper] Attempting to parse aria-label...');
          const parsed = this.parseFlightAriaLabel(ariaLabel);
          if (parsed && priceText) {
            parsed.price = this.parsePrice(priceText);
            flights.push(parsed);
            if (index === 0) console.log('[Custom Scraper] ✓ Used aria-label parsing');
            return; // Skip to next flight
          }
          if (index === 0) console.log('[Custom Scraper] Aria-label parsing returned null, using DOM fallback');
        }
        
        // Fallback: Extract basic info from DOM
        const timeSpans = $element.find('div.Ir0Voe').find('div.zxVSec').find('span.eoY5cb');
        const times: string[] = [];
        timeSpans.each((i, span) => {
          times.push($(span).text().trim());
        });
        
        const airlineDiv = $element.find('div.Ir0Voe').find('div.sSHqwe');
        const airlineSpans = airlineDiv.find('span:not([class])');
        const airlines: string[] = [];
        airlineSpans.each((i, span) => {
          const text = $(span).text().trim();
          if (text) airlines.push(text);
        });

        // Build basic flight object
        if (priceText && times.length >= 2) {
          // Parse time strings - format: "5:01 AM on Thu, Nov 20"
          const parseTimeDate = (timeStr: string) => {
            const match = timeStr.match(/([\d:]+\s+[AP]M)\s+on\s+(.+)/i);
            if (match) {
              return {
                time: match[1].trim(),  // "5:01 AM"
                date: match[2].trim()   // "Thu, Nov 20"
              };
            }
            return { time: timeStr, date: timeStr };
          };
          
          const departure = parseTimeDate(times[0] || '');
          const arrival = parseTimeDate(times[1] || '');
          
          // Calculate duration from departure and arrival times (most accurate method)
          const duration = this.calculateDuration(departure, arrival);
          
          // Extract stop count - look for text like "Nonstop", "1 stop", "2 stops"
          const stopText = $element.find('div.Ir0Voe').find('div.BbR8Ec').find('span').first().text().trim();
          const stops = this.parseStops(stopText);
          if (index < 3) console.log(`[Custom Scraper] Flight ${index} stopText: "${stopText}" → stops: ${stops}`);
          
          const flight = {
            price: this.parsePrice(priceText),
            stops: stops,
            airline: airlines[0] || 'Unknown',
            departure: {
              airport: params.origin, // Use search params
              time: departure.time,
              date: departure.date
            },
            arrival: {
              airport: params.destination, // Use search params
              time: arrival.time,
              date: arrival.date
            },
            duration: duration
          };
          
          flights.push(flight);
        }
      } catch (error: any) {
        console.warn(`[Custom Scraper] Failed to parse flight ${index}:`, error.message);
      }
    });

    console.log(`[Custom Scraper] ✓ Successfully extracted ${flights.length} flights`);
    
    // Debug: Show first flight
    if (flights.length > 0) {
      console.log('[Custom Scraper] Sample flight:', JSON.stringify(flights[0], null, 2));
    }

    return flights;
  }

  private parsePrice(priceText: string): number {
    // Extract numeric value from price text like "$275" or "275 US dollars"
    const match = priceText.match(/[\d,]+(?:\.\d+)?/);
    if (match) {
      return Math.round(parseFloat(match[0].replace(/,/g, '')));
    }
    return 0;
  }

  private parseFlightAriaLabel(ariaLabel: string): any | null {
    // Parse Google Flights aria-label format
    // Example: "From 323 US dollars... Nonstop flight with JetBlue. Leaves John F. Kennedy International Airport at 5:01 AM on Thursday, November 20..."
    
    try {
      // Extract stops and airline
      const stopsMatch = ariaLabel.match(/(Nonstop|[\d]+ stops?) flight with ([^.]+)\./i);
      if (!stopsMatch) {
        console.warn('[Aria Parser] Failed to match stops/airline');
        return null;
      }
      
      const stops = this.parseStops(stopsMatch[1]);
      const airline = stopsMatch[2].trim();
      
      // Extract departure info - use lazy matching and specific patterns
      const departMatch = ariaLabel.match(/Leaves (.+?) at ([\d:]+\s+[AP]M) on (.+?) and arrives/i);
      if (!departMatch) {
        console.warn('[Aria Parser] Failed to match departure info');
        console.warn('[Aria Parser] Aria-label snippet:', ariaLabel.substring(0, 200));
        return null;
      }
      
      const departureAirport = departMatch[1].trim();
      const departureTime = departMatch[2].trim();
      const departureDate = departMatch[3].trim();
      
      // Extract arrival info - match everything between "at" and the next period
      const arriveMatch = ariaLabel.match(/and arrives at (.+?) at ([\d:]+\s+[AP]M) on ([^.]+)\./i);
      if (!arriveMatch) {
        console.warn('[Aria Parser] Failed to match arrival info');
        return null;
      }
      
      const arrivalAirport = arriveMatch[1].trim();
      const arrivalTime = arriveMatch[2].trim();
      const arrivalDate = arriveMatch[3].trim();
      
      // Extract duration
      const durationMatch = ariaLabel.match(/Total duration ([\d]+ hr [\d]+ min|[\d]+ hr|[\d]+ min)/i);
      const duration = durationMatch ? durationMatch[1].trim() : '';
      
      console.log('[Aria Parser] ✓ Successfully parsed flight:', { airline, departureTime, arrivalTime, duration });
      
      return {
        price: 0, // Will be set from DOM
        stops,
        airline,
        departure: {
          airport: departureAirport,
          time: departureTime,
          date: departureDate
        },
        arrival: {
          airport: arrivalAirport,
          time: arrivalTime,
          date: arrivalDate
        },
        duration
      };
    } catch (error) {
      console.warn('[Custom Scraper] Failed to parse aria-label:', error);
      return null;
    }
  }

  private parseStops(stopsText: string): number {
    if (!stopsText || stopsText === 'Nonstop') return 0;
    const match = stopsText.match(/(\d+)\s*stop/i);
    return match ? parseInt(match[1]) : 0;
  }

  private parseDurationFromText(durationText: string): string {
    // Parse duration like "3h 45m", "5 hr 20 min", "6h 14 min", etc.
    if (!durationText) return 'PT0H0M';
    
    // Extract hours
    const hourMatch = durationText.match(/(\d+)\s*(?:h|hr)/i);
    const hours = hourMatch ? parseInt(hourMatch[1]) : 0;
    
    // Extract minutes
    const minMatch = durationText.match(/(\d+)\s*(?:m|min)/i);
    const minutes = minMatch ? parseInt(minMatch[1]) : 0;
    
    return `PT${hours}H${minutes}M`;
  }

  private calculateDuration(departure: {time: string, date: string}, arrival: {time: string, date: string}): string {
    // Calculate duration from departure/arrival times (e.g., "5:01 AM" and "8:15 AM")
    // This is more accurate than extracting from DOM
    
    try {
      // Parse times - format: "5:01 AM"
      const parseTime = (timeStr: string) => {
        const match = timeStr.match(/(\d+):(\d+)\s*([AP]M)/i);
        if (!match) return null;
        
        let hours = parseInt(match[1]);
        const minutes = parseInt(match[2]);
        const period = match[3].toUpperCase();
        
        // Convert to 24-hour format
        if (period === 'PM' && hours !== 12) hours += 12;
        if (period === 'AM' && hours === 12) hours = 0;
        
        return hours * 60 + minutes; // Return total minutes
      };
      
      const depMinutes = parseTime(departure.time);
      const arrMinutes = parseTime(arrival.time);
      
      if (depMinutes === null || arrMinutes === null) {
        return 'PT0H0M'; // Fallback if parsing fails
      }
      
      // Calculate duration in minutes (handle overnight flights)
      let durationMinutes = arrMinutes - depMinutes;
      if (durationMinutes < 0) {
        // Overnight flight - arrival is next day
        durationMinutes += 24 * 60;
      }
      
      const hours = Math.floor(durationMinutes / 60);
      const minutes = durationMinutes % 60;
      
      return `PT${hours}H${minutes}M`;
    } catch (error) {
      console.warn('[Custom Scraper] Failed to calculate duration:', error);
      return 'PT0H0M';
    }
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
