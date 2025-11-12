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
      
      // Navigate to FlightStats flight page with specific date
      // FlightStats URL format: /v2/flight-tracker/{AIRLINE}/{FLIGHT}?year=YYYY&month=M&date=D
      let url = `https://www.flightstats.com/v2/flight-tracker/${airlineCode}/${cleanFlightNumber}`;
      
      if (date) {
        // Parse date string (format: YYYY-MM-DD)
        const dateParts = date.split('-');
        if (dateParts.length === 3) {
          const year = dateParts[0];
          const month = parseInt(dateParts[1], 10); // Remove leading zero
          const day = parseInt(dateParts[2], 10);   // Remove leading zero
          url += `?year=${year}&month=${month}&date=${day}`;
        }
      }
      
      console.log(`[Flight Scraper] Loading FlightStats: ${url}`);
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
      
      // Wait for page content to fully load
      await page.waitForSelector('body', { timeout: 5000 });
      
      // Extract flight data from FlightStats page
      const flightData = await page.evaluate(() => {
        // Check for "No Flight Information Available" or error messages
        const bodyText = document.body.innerText;
        if (bodyText.includes('No Flight Information Available') || 
            bodyText.includes('flight is not scheduled to fly') ||
            bodyText.includes('not found') ||
            bodyText.includes('OUT OF RANGE') ||
            bodyText.includes('Date is out of range')) {
          return null;
        }
        
        // FlightStats structure: Look for airport IATA codes in specific context
        // Target elements containing airport codes (more robust than body text)
        const airportLinks = Array.from(document.querySelectorAll('a[href*="/airport-conditions/"]'));
        const airportCodes = airportLinks
          .map(link => link.getAttribute('href')?.match(/\/([A-Z]{3})$/)?.[1])
          .filter(Boolean) as string[];
        
        if (airportCodes.length < 2) {
          // Fallback: Extract from page text if DOM parsing fails
          const airportMatches = bodyText.match(/\b([A-Z]{3})\b/g);
          if (!airportMatches || airportMatches.length < 2) return null;
          airportCodes.push(airportMatches[0], airportMatches[1]);
        }
        
        const departureIata = airportCodes[0];
        const arrivalIata = airportCodes[1];
        
        // Extract airport full names (e.g., "Boston Logan International Airport")
        const airportNameRegex = /([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s+(?:International\s+)?Airport/g;
        const airportNames = Array.from(bodyText.matchAll(airportNameRegex)).map(m => m[0]);
        
        const departureAirport = airportNames[0] || `${departureIata} Airport`;
        const arrivalAirport = airportNames[1] || `${arrivalIata} Airport`;
        
        // Determine flight status (look for status indicators)
        let status = 'Scheduled';
        if (bodyText.includes('Delayed')) status = 'Delayed';
        else if (bodyText.includes('Departed')) status = 'Departed';
        else if (bodyText.includes('Arrived')) status = 'Arrived';
        else if (bodyText.includes('Cancelled')) status = 'Cancelled';
        else if (bodyText.includes('Diverted')) status = 'Diverted';
        
        // Extract actual times if available (don't fabricate timestamps)
        // FlightStats shows times in format like "17:57 EST" and "21:50 PST"
        let departureTime: string | undefined;
        let arrivalTime: string | undefined;
        
        // Look for "Scheduled" or "Estimated" time labels
        const scheduledMatch = bodyText.match(/Scheduled\s+(\d{1,2}:\d{2}\s+[A-Z]{3})/);
        if (scheduledMatch) {
          departureTime = scheduledMatch[1];
        }
        
        const arrivalMatch = bodyText.match(/Arrival.*?(\d{1,2}:\d{2}\s+[A-Z]{3})/);
        if (arrivalMatch) {
          arrivalTime = arrivalMatch[1];
        }
        
        return {
          departureIata,
          arrivalIata,
          status,
          departureAirport,
          arrivalAirport,
          departureCity: departureIata,
          arrivalCity: arrivalIata,
          departureTime,
          arrivalTime
        };
      });
      
      await browser.close();
      
      if (!flightData) {
        console.log(`⚠️ [Flight Scraper] Could not extract route information for ${flightIdent} (flight not found or error page)`);
        return null;
      }
      
      const { departureIata, arrivalIata, status, departureAirport, arrivalAirport, departureCity, arrivalCity, departureTime, arrivalTime } = flightData;
      
      // Create result with route info and actual times if scraped
      // Don't fabricate timestamps - omit if not available
      const result: FlightLookupResult = {
        airline: airline,
        flightNumber: flightIdent,
        status: status,
        departure: {
          airport: departureAirport,
          city: departureCity,
          iata: departureIata,
          ...(departureTime && { scheduledTime: departureTime })
        },
        arrival: {
          airport: arrivalAirport,
          city: arrivalCity,
          iata: arrivalIata,
          ...(arrivalTime && { scheduledTime: arrivalTime })
        }
      };

      console.log(`✅ [Flight Scraper] Found ${flightIdent}: ${departureIata} → ${arrivalIata} (${status})${departureTime ? ` | Depart: ${departureTime}` : ''} - FREE unlimited scraping`);
      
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
