import { BaseAirlineScraper, FlightScraperResult } from '../base-scraper';
import { Page } from 'puppeteer';

export class AlaskaAirlinesScraper extends BaseAirlineScraper {
  protected airlineCode = 'AS';
  protected airlineName = 'Alaska Airlines';
  protected flightStatusUrl = 'https://www.alaskaair.com/flight-status';

  async scrape(flightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    console.log(`✈️ [${this.airlineCode}] Scraping flight ${flightNumber} on ${this.formatDate(date)}`);
    
    const cleanFlightNumber = flightNumber.replace(/^AS/i, '');
    
    // Try API method first (discovered via network interception)
    console.log(`🔌 [${this.airlineCode}] Attempting API-based scrape...`);
    const apiResult = await this.scrapeViaAPI(cleanFlightNumber, date);
    if (apiResult) {
      console.log(`✅ [${this.airlineCode}] Successfully retrieved data via API`);
      return apiResult;
    }
    
    // Fallback to browser-based scraping
    console.log(`⚠️ [${this.airlineCode}] API method failed, falling back to browser scraping...`);
    const page = await this.initializePage();
    
    try {
      const directUrl = `https://www.alaskaair.com/flight-status/AS${cleanFlightNumber}/${this.formatDate(date)}`;
      console.log(`🔗 [${this.airlineCode}] Attempting direct URL: ${directUrl}`);
      
      await page.goto(directUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      await this.delay(2000);

      if (await this.detectCaptcha(page)) {
        console.warn(`🚫 [${this.airlineCode}] CAPTCHA detected, aborting scrape`);
        await this.takeScreenshot(page, 'captcha_detected');
        return null;
      }

      const currentUrl = page.url();
      console.log(`📍 [${this.airlineCode}] Current URL: ${currentUrl}`);

      const hasFlightData = await page.evaluate(() => {
        const bodyText = document.body.innerText.toLowerCase();
        return bodyText.includes('flight') && 
               (bodyText.includes('status') || bodyText.includes('departure') || bodyText.includes('arrival'));
      });

      if (!hasFlightData) {
        console.log(`⚠️ [${this.airlineCode}] Direct URL didn't work, trying form-based approach`);
        return await this.scrapeViaForm(page, cleanFlightNumber, date);
      }

      await this.delay(1000);

      const flightData = await this.extractFlightData(page);
      console.log(`📊 [${this.airlineCode}] Scraped data:`, JSON.stringify(flightData, null, 2));

      const result = this.parseFlightData(flightData, cleanFlightNumber);
      
      await this.takeScreenshot(page, 'success');
      return result;

    } catch (error: any) {
      console.error(`❌ [${this.airlineCode}] Scraper error:`, error.message);
      await this.takeScreenshot(page, 'error');
      return null;
    } finally {
      await page.close();
    }
  }

  private async scrapeViaAPI(cleanFlightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    try {
      // Discovered API endpoint: SvelteKit __data.json pattern
      const apiUrl = `https://www.alaskaair.com/flight-status/AS${cleanFlightNumber}/${this.formatDate(date)}/__data.json`;
      console.log(`🌐 [${this.airlineCode}] Fetching API: ${apiUrl}`);
      
      const response = await fetch(apiUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'application/json',
          'Referer': 'https://www.alaskaair.com/flight-status'
        }
      });

      if (!response.ok) {
        console.warn(`⚠️ [${this.airlineCode}] API returned ${response.status}`);
        return null;
      }

      const data = await response.json();
      console.log(`📦 [${this.airlineCode}] API Response:`, JSON.stringify(data).substring(0, 500));

      // SvelteKit response format: { type: "data", nodes: [...] }
      if (data.type !== 'data' || !Array.isArray(data.nodes) || data.nodes.length < 2) {
        console.warn(`⚠️ [${this.airlineCode}] Unexpected API response format`);
        return null;
      }

      const flightNode = data.nodes[1];
      
      // Check for error response
      if (flightNode.type === 'error') {
        console.warn(`⚠️ [${this.airlineCode}] API error: ${flightNode.error?.message || 'Unknown error'}`);
        return null;
      }

      // Extract flight data from successful response
      const flightData = flightNode.data || flightNode;
      
      return this.parseAPIResponse(flightData, cleanFlightNumber);

    } catch (error: any) {
      console.error(`❌ [${this.airlineCode}] API fetch error:`, error.message);
      return null;
    }
  }

  private parseAPIResponse(data: any, cleanFlightNumber: string): FlightScraperResult {
    let status: FlightScraperResult['status'] = 'unknown';
    let delayMinutes = 0;
    let confidence: FlightScraperResult['confidence'] = 'high'; // API responses are high confidence
    let gate: string | null = null;
    let terminal: string | null = null;

    // Extract status
    const statusText = (data.status || data.flightStatus || data.state || '').toLowerCase();
    
    if (statusText.includes('delayed') || statusText.includes('delay')) {
      status = 'delayed';
    } else if (statusText.includes('on time') || statusText.includes('on-time') || statusText.includes('ontime')) {
      status = 'on_time';
    } else if (statusText.includes('departed')) {
      status = 'departed';
    } else if (statusText.includes('arrived')) {
      status = 'arrived';
    } else if (statusText.includes('cancelled') || statusText.includes('canceled')) {
      status = 'cancelled';
    }

    // Extract delay information
    if (data.delayMinutes !== undefined) {
      delayMinutes = parseInt(data.delayMinutes, 10);
    } else if (data.delay) {
      delayMinutes = this.parseDelay(data.delay.toString());
    }

    // Calculate delay from scheduled vs actual times if available
    if (delayMinutes === 0 && data.scheduledDeparture && data.actualDeparture) {
      try {
        const scheduled = new Date(data.scheduledDeparture);
        const actual = new Date(data.actualDeparture);
        delayMinutes = this.calculateDelayFromTimes(scheduled, actual);
        if (delayMinutes > 0) {
          status = 'delayed';
        }
      } catch (e) {
        // Ignore time parsing errors
      }
    }

    // Extract gate and terminal
    gate = data.gate || data.departureGate || null;
    terminal = data.terminal || data.departureTerminal || null;

    console.log(`📊 [${this.airlineCode}] Parsed API data: status=${status}, delay=${delayMinutes}min, gate=${gate}, terminal=${terminal}`);

    return {
      flightNumber: `AS${cleanFlightNumber}`,
      status,
      delayMinutes,
      gate,
      terminal,
      confidence,
      source: 'alaska_airlines_api',
      timestamp: Date.now(),
      rawData: data
    };
  }

  private async scrapeViaForm(page: Page, cleanFlightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    try {
      await page.goto(this.flightStatusUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      await this.delay(1000);

      console.log(`🔍 [${this.airlineCode}] Searching for form in main DOM and Shadow DOM`);

      const formInput = await page.evaluateHandle(() => {
        var selectors = [
          'input[name="flightNumber"]',
          'input[id*="flight"]',
          'input[placeholder*="flight" i]',
          'input[placeholder*="Flight"]',
          'input[type="text"]',
          'input[type="number"]'
        ];

        var toSearch = [document];
        while (toSearch.length > 0) {
          var root = toSearch.shift();
          
          for (var i = 0; i < selectors.length; i++) {
            var input = root.querySelector(selectors[i]);
            if (input) {
              console.log('Found input with selector: ' + selectors[i]);
              return input;
            }
          }

          var elements = root.querySelectorAll('*');
          for (var j = 0; j < elements.length; j++) {
            if (elements[j].shadowRoot) {
              toSearch.push(elements[j].shadowRoot);
            }
          }
        }
        
        return null;
      });

      const inputExists = await page.evaluate((handle) => handle !== null, formInput);
      
      if (!inputExists) {
        console.warn(`⚠️ [${this.airlineCode}] Flight search form not found in DOM or Shadow DOM`);
        await this.takeScreenshot(page, 'no_form');
        return null;
      }

      console.log(`✅ [${this.airlineCode}] Found flight input field`);

      await page.evaluate((flightNum, handle) => {
        if (handle) {
          handle.value = flightNum;
          handle.dispatchEvent(new Event('input', { bubbles: true }));
          handle.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, cleanFlightNumber, formInput);

      await this.delay(1000);

      const searchButton = await page.evaluateHandle(() => {
        var selectors = [
          'button[type="submit"]',
          'button:has-text("Search")',
          'input[type="submit"]',
          'button[class*="search"]',
          'button[class*="submit"]'
        ];

        var toSearch = [document];
        while (toSearch.length > 0) {
          var root = toSearch.shift();
          
          for (var i = 0; i < selectors.length; i++) {
            var button = root.querySelector(selectors[i]);
            if (button) return button;
          }

          var elements = root.querySelectorAll('*');
          for (var j = 0; j < elements.length; j++) {
            if (elements[j].shadowRoot) {
              toSearch.push(elements[j].shadowRoot);
            }
          }
        }
        
        return null;
      });

      const buttonExists = await page.evaluate((handle) => handle !== null, searchButton);
      
      if (buttonExists) {
        await page.evaluate((handle) => {
          if (handle) handle.click();
        }, searchButton);
      } else {
        await page.keyboard.press('Enter');
      }

      console.log(`⏳ [${this.airlineCode}] Waiting for flight results...`);
      
      await this.delay(3000);

      const flightData = await this.extractFlightData(page);
      console.log(`📊 [${this.airlineCode}] Scraped data:`, JSON.stringify(flightData, null, 2));

      const result = this.parseFlightData(flightData, cleanFlightNumber);
      
      await this.takeScreenshot(page, 'form_success');
      return result;

    } catch (error: any) {
      console.error(`❌ [${this.airlineCode}] Form scraper error:`, error.message);
      await this.takeScreenshot(page, 'form_error');
      return null;
    }
  }

  private async extractFlightData(page: Page): Promise<any> {
    return await page.evaluate(() => {
      var getText = function(selector) {
        var element = document.querySelector(selector);
        return element && element.textContent ? element.textContent.trim() : null;
      };

      var getTextFromShadow = function() {
        var texts = [];
        var toSearch = [document];
        
        while (toSearch.length > 0) {
          var root = toSearch.shift();
          var elements = root.querySelectorAll('*');
          
          for (var i = 0; i < elements.length; i++) {
            var el = elements[i];
            if (el.textContent && el.children.length === 0) {
              var text = el.textContent.trim();
              if (text && text.length > 0 && text.length < 200) {
                texts.push(text);
              }
            }
            
            if (el.shadowRoot) {
              toSearch.push(el.shadowRoot);
            }
          }
        }
        
        return texts;
      };

      var getAllText = function() {
        return document.body.innerText;
      };

      return {
        statusText: getText('.status, .flight-status, [class*="status"]'),
        delayText: getText('.delay, [class*="delay"]'),
        gateText: getText('.gate, [class*="gate"]'),
        terminalText: getText('.terminal, [class*="terminal"]'),
        departureText: getText('.departure-time, [class*="departure"]'),
        arrivalText: getText('.arrival-time, [class*="arrival"]'),
        bodyText: getAllText(),
        shadowTexts: getTextFromShadow()
      };
    });
  }

  private parseFlightData(flightData: any, cleanFlightNumber: string): FlightScraperResult {
    let delayMinutes = 0;
    let status: FlightScraperResult['status'] = 'unknown';
    let confidence: FlightScraperResult['confidence'] = 'low';

    const bodyTextLower = flightData.bodyText.toLowerCase();
    const allTexts = [flightData.bodyText, ...(flightData.shadowTexts || [])].join(' ').toLowerCase();

    if (allTexts.includes('delayed') || bodyTextLower.includes('delayed')) {
      status = 'delayed';
      confidence = 'high';
      
      const delayPatterns = [
        /delayed?\s+(?:by\s+)?(\d+)\s*(?:min|minute)/i,
        /(\d+)\s*(?:min|minute)s?\s+delayed?/i,
        /delay\s*:\s*(\d+)\s*(?:min|minute)/i,
        /(\d+)\s*(?:min|minute)s?\s+late/i
      ];

      for (const pattern of delayPatterns) {
        const match = flightData.bodyText.match(pattern) || allTexts.match(pattern);
        if (match) {
          delayMinutes = parseInt(match[1], 10);
          console.log(`⚠️ [${this.airlineCode}] DELAY DETECTED: ${delayMinutes} minutes (pattern match)`);
          break;
        }
      }

      if (delayMinutes === 0 && flightData.delayText) {
        delayMinutes = this.parseDelay(flightData.delayText);
        console.log(`⚠️ [${this.airlineCode}] DELAY DETECTED: ${delayMinutes} minutes (delay text)`);
      }

    } else if (allTexts.includes('on time') || allTexts.includes('on-time') || 
               bodyTextLower.includes('on time') || bodyTextLower.includes('on-time')) {
      status = 'on_time';
      confidence = 'high';
      console.log(`✅ [${this.airlineCode}] Flight is ON TIME`);
    } else if (allTexts.includes('departed') || bodyTextLower.includes('departed')) {
      status = 'departed';
      confidence = 'medium';
      console.log(`🛫 [${this.airlineCode}] Flight has DEPARTED`);
    } else if (allTexts.includes('arrived') || bodyTextLower.includes('arrived')) {
      status = 'arrived';
      confidence = 'medium';
      console.log(`🛬 [${this.airlineCode}] Flight has ARRIVED`);
    } else if (allTexts.includes('cancelled') || allTexts.includes('canceled') || 
               bodyTextLower.includes('cancelled') || bodyTextLower.includes('canceled')) {
      status = 'cancelled';
      confidence = 'high';
      console.log(`❌ [${this.airlineCode}] Flight is CANCELLED`);
    }

    const gate = flightData.gateText;
    const terminal = flightData.terminalText;

    return {
      flightNumber: `AS${cleanFlightNumber}`,
      status,
      delayMinutes,
      gate,
      terminal,
      confidence,
      source: 'alaska_airlines_scraper',
      timestamp: Date.now(),
      rawData: flightData
    };
  }
}
