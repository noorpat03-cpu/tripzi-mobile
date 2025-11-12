import type { FlightLookupResult } from './aerodatabox-service';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { execSync } from 'child_process';

// Use stealth plugin for comprehensive bot detection evasion
puppeteer.use(StealthPlugin());

export class FlightScraperService {
  /**
   * Scrape flight data from FlightAware.com using Puppeteer (JavaScript-enabled)
   * FREE, no API limits, handles dynamic content
   */
  async lookupFlight(
    airline: string,
    flightNumber: string,
    date?: string
  ): Promise<FlightLookupResult | null> {
    let browser;
    try {
      // Import airline data service to convert airline name to IATA code
      const { AirlineDataService } = await import('./shared-data-utils');
      
      // Format flight number (remove airline code if included)
      const cleanFlightNumber = flightNumber.replace(/^[A-Z]{2,3}/i, '');
      
      // Convert airline name to IATA code (e.g., "Southwest" → "WN")
      const airlineCode = AirlineDataService.getAirlineCode(airline);
      const flightIdent = `${airlineCode}${cleanFlightNumber}`;
      
      console.log(`🔍 [Flight Scraper] Looking up ${flightIdent} (${airline} ${cleanFlightNumber}) via Puppeteer web scraping (FREE, unlimited)`);

      // Get system Chromium path (NixOS-compatible)
      // This avoids all the libxkbcommon.so.0 dependency issues
      let chromiumPath;
      try {
        chromiumPath = execSync('which chromium').toString().trim();
        console.log(`[Flight Scraper] Using system Chromium: ${chromiumPath}`);
      } catch (error) {
        console.warn('[Flight Scraper] System chromium not found, falling back to bundled Chrome');
        chromiumPath = undefined;
      }

      // Launch browser with stealth plugin (comprehensive bot detection evasion)
      browser = await puppeteer.launch({
        executablePath: chromiumPath,
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--window-size=1920,1080'
        ]
      });

      const page = await browser.newPage();
      
      // Set viewport
      await page.setViewport({ width: 1920, height: 1080 });
      
      // Navigate to FlightAware flight page
      const url = `https://www.flightaware.com/live/flight/${flightIdent}`;
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
      
      // Wait for page content to fully load
      await page.waitForSelector('body', { timeout: 5000 });
      
      // Debug: Log page title and HTML structure
      const pageDebug = await page.evaluate(() => ({
        title: document.title,
        hasFlightData: !!document.querySelector('.flightPageSummary'),
        bodyText: document.body?.innerText?.substring(0, 500) || 'No body text',
        htmlSnippet: document.documentElement.outerHTML.substring(0, 1000)
      }));
      console.log('[Flight Scraper] Page debug:', JSON.stringify(pageDebug, null, 2));
      
      // Extract flight data using page evaluation
      const flightData = await page.evaluate(() => {
        // Get route from page title or main content
        const pageTitle = document.title;
        const routeMatch = pageTitle.match(/([A-Z]{3})\s*-\s*([A-Z]{3})/);
        
        if (!routeMatch) return null;
        
        const departureIata = routeMatch[1];
        const arrivalIata = routeMatch[2];
        
        // Try to extract times and status from the page
        const statusElement = document.querySelector('.flightPageSummaryStatus');
        const status = statusElement?.textContent?.trim() || 'Scheduled';
        
        // Extract airport names
        const airportLinks = Array.from(document.querySelectorAll('.flightPageSummaryAirports a'));
        const departureAirport = airportLinks[0]?.textContent?.trim() || `${departureIata} Airport`;
        const arrivalAirport = airportLinks[1]?.textContent?.trim() || `${arrivalIata} Airport`;
        
        return {
          departureIata,
          arrivalIata,
          status,
          departureAirport,
          arrivalAirport,
          departureCity: departureAirport.split('(')[0].trim(),
          arrivalCity: arrivalAirport.split('(')[0].trim()
        };
      });
      
      await browser.close();
      
      if (!flightData) {
        console.log(`⚠️ [Flight Scraper] Could not extract route information for ${flightIdent}`);
        return null;
      }
      
      const { departureIata, arrivalIata, status, departureAirport, arrivalAirport, departureCity, arrivalCity } = flightData;
      
      // Create basic result with route info (times will come from AeroDataBox fallback if needed)
      const result: FlightLookupResult = {
        airline: airline,
        flightNumber: flightIdent,
        status: status,
        departure: {
          airport: departureAirport,
          city: departureCity,
          iata: departureIata,
          scheduledTime: new Date().toISOString() // Placeholder - will use AeroDataBox for precise times
        },
        arrival: {
          airport: arrivalAirport,
          city: arrivalCity,
          iata: arrivalIata,
          scheduledTime: new Date().toISOString() // Placeholder - will use AeroDataBox for precise times
        }
      };

      console.log(`✅ [Flight Scraper] Found ${flightIdent}: ${departureIata} → ${arrivalIata} (${status}) - FREE unlimited Puppeteer scraping`);
      
      return result;
    } catch (error: any) {
      if (browser) {
        await browser.close().catch(() => {});
      }
      
      console.error('❌ [Flight Scraper] Puppeteer scraping failed:', {
        message: error.message,
        airline,
        flightNumber
      });

      return null;
    }
  }
}

export const flightScraperService = new FlightScraperService();
