import type { FlightLookupResult } from './aerodatabox-service';
import puppeteer from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import { execSync } from 'child_process';

// Use stealth plugin for comprehensive bot detection evasion
puppeteer.use(StealthPlugin());

export class FlightScraperService {
  /**
   * Multi-source scraper: Tries Flightradar24 (7+ days) → FlightStats (±3 days)
   * FREE, no API limits, handles dynamic content
   */
  async lookupFlight(
    airline: string,
    flightNumber: string,
    date?: string
  ): Promise<FlightLookupResult | null> {
    // Try Flightradar24 first (supports 7+ days in future)
    const fr24Result = await this.scrapeFlightradar24(airline, flightNumber, date);
    if (fr24Result) return fr24Result;
    
    // Fallback to FlightStats (only ±3 days from today)
    return await this.scrapeFlightStats(airline, flightNumber, date);
  }
  
  /**
   * Scrape from Flightradar24 - supports 7+ days of future flights
   */
  private async scrapeFlightradar24(
    airline: string,
    flightNumber: string,
    date?: string
  ): Promise<FlightLookupResult | null> {
    let browser;
    try {
      const { AirlineDataService } = await import('./shared-data-utils');
      const cleanFlightNumber = flightNumber.replace(/^[A-Z]{2,3}/i, '');
      const airlineCode = AirlineDataService.getAirlineCode(airline);
      const flightIdent = `${airlineCode}${cleanFlightNumber}`;
      
      console.log(`🔍 [FR24 Scraper] Trying Flightradar24 for ${flightIdent}...`);

      let chromiumPath;
      try {
        chromiumPath = execSync('which chromium').toString().trim();
      } catch (error) {
        chromiumPath = undefined;
      }

      browser = await puppeteer.launch({
        executablePath: chromiumPath,
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
      });

      const page = await browser.newPage();
      await page.setViewport({ width: 1920, height: 1080 });
      
      // Flightradar24 URL pattern
      const url = `https://www.flightradar24.com/data/flights/${flightIdent.toLowerCase()}`;
      console.log(`[FR24 Scraper] Loading: ${url}`);
      
      await page.goto(url, { waitUntil: 'networkidle0', timeout: 30000 });
      await page.waitForSelector('body', { timeout: 5000 });
      
      // Extract flight data from table
      const flightData = await page.evaluate((targetDate) => {
        // Check for error messages
        const bodyText = document.body.innerText;
        if (bodyText.includes('No flights found') || bodyText.includes('not available')) {
          return null;
        }
        
        // Parse target date if provided (format: YYYY-MM-DD)
        let searchDate = targetDate;
        if (!searchDate) {
          // Default to today
          const today = new Date();
          const dd = String(today.getDate()).padStart(2, '0');
          const mm = String(today.getMonth() + 1).padStart(2, '0');
          const yyyy = today.getFullYear();
          searchDate = `${yyyy}-${mm}-${dd}`;
        }
        
        // Convert to "DD MMM YYYY" format for matching (e.g., "13 Nov 2025")
        const [year, month, day] = searchDate.split('-');
        const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const targetDateStr = `${parseInt(day)} ${monthNames[parseInt(month) - 1]} ${year}`;
        
        // Find the table row containing the target date
        const rows = Array.from(document.querySelectorAll('tr'));
        const targetRow = rows.find(row => row.innerText.includes(targetDateStr));
        
        if (!targetRow) return null;
        
        // Extract data from row cells
        const cells = Array.from(targetRow.querySelectorAll('td'));
        if (cells.length < 4) return null;
        
        // Typical structure: Date | From | To | Aircraft | Flight Time | STD | ATD | STA | Status
        const fromText = cells[1]?.innerText || '';
        const toText = cells[2]?.innerText || '';
        const stdTime = cells[5]?.innerText || '';
        const staTime = cells[8]?.innerText || '';
        const status = cells[10]?.innerText || 'Scheduled';
        
        // Extract airport codes (e.g., "Boston (BOS)" → "BOS")
        const fromMatch = fromText.match(/\(([A-Z]{3})\)/);
        const toMatch = toText.match(/\(([A-Z]{3})\)/);
        
        if (!fromMatch || !toMatch) return null;
        
        return {
          departureIata: fromMatch[1],
          arrivalIata: toMatch[1],
          departureAirport: fromText.replace(/\s*\([A-Z]{3}\)/, ''),
          arrivalAirport: toText.replace(/\s*\([A-Z]{3}\)/, ''),
          departureTime: stdTime,
          arrivalTime: staTime,
          status: status
        };
      }, date);
      
      await browser.close();
      
      if (!flightData) {
        console.log(`⚠️ [FR24 Scraper] No data found for date: ${date || 'today'}`);
        return null;
      }
      
      const result: FlightLookupResult = {
        airline: airline,
        flightNumber: flightIdent,
        status: flightData.status,
        departure: {
          airport: flightData.departureAirport,
          city: flightData.departureIata,
          iata: flightData.departureIata,
          ...(flightData.departureTime && { scheduledTime: flightData.departureTime })
        },
        arrival: {
          airport: flightData.arrivalAirport,
          city: flightData.arrivalIata,
          iata: flightData.arrivalIata,
          ...(flightData.arrivalTime && { scheduledTime: flightData.arrivalTime })
        }
      };
      
      console.log(`✅ [FR24 Scraper] Found ${flightIdent}: ${flightData.departureIata} → ${flightData.arrivalIata} (${flightData.status})`);
      return result;
    } catch (error: any) {
      if (browser) await browser.close().catch(() => {});
      console.warn(`⚠️ [FR24 Scraper] Failed:`, error.message);
      return null;
    }
  }
  
  /**
   * Scrape from FlightStats - supports ±3 days from today
   */
  private async scrapeFlightStats(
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
      
      // Calculate timezone-aware flight duration
      let duration: string | undefined;
      if (departureTime && arrivalTime) {
        try {
          const { getAirportTimezoneOffset } = await import('./airport-timezone-service');
          
          // Parse flight date for DST-aware offset calculation (only if date is provided)
          let flightDate: Date | undefined;
          if (date) {
            const dateParts = date.split('-');
            if (dateParts.length === 3) {
              const [year, month, day] = dateParts.map(Number);
              flightDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0)); // Noon UTC on flight date
            } else {
              console.warn(`[Flight Scraper] Invalid date format: ${date}, skipping DST adjustment`);
            }
          }
          
          // Get timezone offsets for both airports on the specific flight date (or current date if not provided)
          const depOffset = await getAirportTimezoneOffset(departureIata, flightDate);
          const arrOffset = await getAirportTimezoneOffset(arrivalIata, flightDate);
          
          if (depOffset && arrOffset) {
            // Parse time strings (format: "17:57 EST" or "5:38 PM")
            const parseTime = (timeStr: string): { hours: number; minutes: number } | null => {
              // Handle 24-hour format: "17:57" or with timezone: "17:57 EST"
              let match = timeStr.match(/(\d{1,2}):(\d{2})/);
              if (match) {
                return {
                  hours: parseInt(match[1]),
                  minutes: parseInt(match[2])
                };
              }
              
              // Handle 12-hour format: "5:38 PM"
              match = timeStr.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
              if (match) {
                let hours = parseInt(match[1]);
                const minutes = parseInt(match[2]);
                const period = match[3].toUpperCase();
                
                if (period === 'PM' && hours !== 12) hours += 12;
                if (period === 'AM' && hours === 12) hours = 0;
                
                return { hours, minutes };
              }
              
              return null;
            };
            
            const depTime = parseTime(departureTime);
            const arrTime = parseTime(arrivalTime);
            
            if (depTime && arrTime) {
              // Create Date objects in UTC using airport offsets
              const [year, month, day] = date.split('-').map(Number);
              
              // Convert local times to UTC
              const depUtc = new Date(Date.UTC(
                year,
                month - 1,
                day,
                depTime.hours - depOffset.utcOffset,
                depTime.minutes
              ));
              
              const arrUtc = new Date(Date.UTC(
                year,
                month - 1,
                day,
                arrTime.hours - arrOffset.utcOffset,
                arrTime.minutes
              ));
              
              // If arrival is "earlier" than departure, it crossed midnight
              if (arrUtc < depUtc) {
                arrUtc.setUTCDate(arrUtc.getUTCDate() + 1);
              }
              
              // Calculate duration in milliseconds
              const durationMs = arrUtc.getTime() - depUtc.getTime();
              const hours = Math.floor(durationMs / (1000 * 60 * 60));
              const minutes = Math.floor((durationMs % (1000 * 60 * 60)) / (1000 * 60));
              
              duration = `${hours}h ${minutes}m`;
              
              console.log(`⏱️ [Flight Duration] ${departureIata} (UTC${depOffset.utcOffset >= 0 ? '+' : ''}${depOffset.utcOffset}) → ${arrivalIata} (UTC${arrOffset.utcOffset >= 0 ? '+' : ''}${arrOffset.utcOffset}): ${duration}`);
            }
          }
        } catch (error) {
          console.warn(`[Flight Duration] Could not calculate timezone-aware duration:`, error);
          // Duration will remain undefined if calculation fails
        }
      }
      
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
        },
        ...(duration && { duration })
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
