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
      
      // Extract flight data using page evaluation (handles both current and historical flights)
      const flightData = await page.evaluate((requestedDate) => {
        // Parse requested date for comparison
        const targetDate = requestedDate ? new Date(requestedDate) : new Date();
        const today = new Date();
        const isHistorical = targetDate < today;
        
        // Helper to extract route from various page elements
        function extractRoute() {
          // Try page title first
          const pageTitle = document.title;
          const titleMatch = pageTitle.match(/([A-Z]{3})\s*-\s*([A-Z]{3})/);
          if (titleMatch) return { from: titleMatch[1], to: titleMatch[2] };
          
          // Try BOS / SFO format in text
          const bodyText = document.body.innerText;
          const bodyMatch = bodyText.match(/([A-Z]{3})[^\w]*([A-Z]{3})/);
          if (bodyMatch) return { from: bodyMatch[1], to: bodyMatch[2] };
          
          return null;
        }
        
        // For historical flights, check "Past flights" table
        if (isHistorical && requestedDate) {
          const pastFlightsTable = Array.from(document.querySelectorAll('table'))
            .find(table => table.innerText.includes('Past flights'));
          
          if (pastFlightsTable) {
            const rows = Array.from(pastFlightsTable.querySelectorAll('tr'));
            
            // Format target date to match FlightAware format (e.g., "10-Nov-2025")
            const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
            const targetDay = targetDate.getDate().toString().padStart(2, '0');
            const targetMonth = monthNames[targetDate.getMonth()];
            const targetYear = targetDate.getFullYear();
            const targetDateStr = `${targetDay}-${targetMonth}-${targetYear}`;
            
            // Find row matching the date
            for (const row of rows) {
              if (row.innerText.includes(targetDateStr)) {
                const cells = Array.from(row.querySelectorAll('td'));
                if (cells.length >= 3) {
                  const route = extractRoute();
                  if (!route) continue;
                  
                  const depText = cells[1]?.innerText || '';
                  const arrText = cells[2]?.innerText || '';
                  
                  return {
                    departureIata: route.from,
                    arrivalIata: route.to,
                    status: 'Arrived',
                    departureAirport: `${route.from} Airport`,
                    arrivalAirport: `${route.to} Airport`,
                    departureCity: route.from,
                    arrivalCity: route.to,
                    isHistorical: true
                  };
                }
              }
            }
          }
        }
        
        // For current/upcoming flights, use main page content
        const route = extractRoute();
        if (!route) return null;
        
        return {
          departureIata: route.from,
          arrivalIata: route.to,
          status: isHistorical ? 'Unknown' : 'Scheduled',
          departureAirport: `${route.from} Airport`,
          arrivalAirport: `${route.to} Airport`,
          departureCity: route.from,
          arrivalCity: route.to,
          isHistorical: false
        };
      }, date);
      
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
