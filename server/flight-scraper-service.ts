import type { FlightLookupResult } from './aerodatabox-service';
import puppeteer from 'puppeteer';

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

      // Launch browser
      browser = await puppeteer.launch({
        headless: true,
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-web-security'
        ]
      });

      const page = await browser.newPage();
      
      // Set user agent to avoid bot detection
      await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
      
      // Navigate to FlightAware flight page
      const url = `https://www.flightaware.com/live/flight/${flightIdent}`;
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 15000 });
      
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
