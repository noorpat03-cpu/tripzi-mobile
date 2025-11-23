import { BaseAirlineScraper, FlightScraperResult } from '../base-scraper';
import { Page } from 'puppeteer';

export class AlaskaAirlinesScraper extends BaseAirlineScraper {
  protected airlineCode = 'AS';
  protected airlineName = 'Alaska Airlines';
  protected flightStatusUrl = 'https://www.alaskaair.com/flight-status';

  async scrape(flightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    const page = await this.initializePage();
    
    try {
      console.log(`✈️ [${this.airlineCode}] Scraping flight ${flightNumber} on ${this.formatDate(date)}`);
      
      const cleanFlightNumber = flightNumber.replace(/^AS/i, '');
      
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

  private async scrapeViaForm(page: Page, cleanFlightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    try {
      await page.goto(this.flightStatusUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      await this.delay(1000);

      console.log(`🔍 [${this.airlineCode}] Searching for form in main DOM and Shadow DOM`);

      const formInput = await page.evaluateHandle(() => {
        const searchInShadow = (root: Document | ShadowRoot): HTMLInputElement | null => {
          const selectors = [
            'input[name="flightNumber"]',
            'input[id*="flight"]',
            'input[placeholder*="flight" i]',
            'input[placeholder*="Flight"]',
            'input[type="text"]',
            'input[type="number"]'
          ];

          for (const selector of selectors) {
            const input = root.querySelector(selector) as HTMLInputElement;
            if (input) {
              console.log(`Found input with selector: ${selector}`);
              return input;
            }
          }

          const elements = root.querySelectorAll('*');
          for (const el of Array.from(elements)) {
            if ((el as any).shadowRoot) {
              const result = searchInShadow((el as any).shadowRoot);
              if (result) return result;
            }
          }
          
          return null;
        };
        
        return searchInShadow(document);
      });

      const inputExists = await page.evaluate((handle: any) => handle !== null, formInput);
      
      if (!inputExists) {
        console.warn(`⚠️ [${this.airlineCode}] Flight search form not found in DOM or Shadow DOM`);
        await this.takeScreenshot(page, 'no_form');
        return null;
      }

      console.log(`✅ [${this.airlineCode}] Found flight input field`);

      await page.evaluate((flightNum: string, handle: any) => {
        if (handle) {
          handle.value = flightNum;
          handle.dispatchEvent(new Event('input', { bubbles: true }));
          handle.dispatchEvent(new Event('change', { bubbles: true }));
        }
      }, cleanFlightNumber, formInput);

      await this.delay(1000);

      const searchButton = await page.evaluateHandle(() => {
        const searchInShadow = (root: Document | ShadowRoot): HTMLElement | null => {
          const selectors = [
            'button[type="submit"]',
            'button:has-text("Search")',
            'input[type="submit"]',
            'button[class*="search"]',
            'button[class*="submit"]'
          ];

          for (const selector of selectors) {
            const button = root.querySelector(selector) as HTMLElement;
            if (button) return button;
          }

          const elements = root.querySelectorAll('*');
          for (const el of Array.from(elements)) {
            if ((el as any).shadowRoot) {
              const result = searchInShadow((el as any).shadowRoot);
              if (result) return result;
            }
          }
          
          return null;
        };
        
        return searchInShadow(document);
      });

      const buttonExists = await page.evaluate((handle: any) => handle !== null, searchButton);
      
      if (buttonExists) {
        await page.evaluate((handle: any) => {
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
      const getText = (selector: string): string | null => {
        const element = document.querySelector(selector);
        return element?.textContent?.trim() || null;
      };

      const getTextFromShadow = (): string[] => {
        const texts: string[] = [];
        
        const searchInShadow = (root: Document | ShadowRoot) => {
          const elements = root.querySelectorAll('*');
          for (const el of Array.from(elements)) {
            if (el.textContent && el.children.length === 0) {
              const text = el.textContent.trim();
              if (text && text.length > 0 && text.length < 200) {
                texts.push(text);
              }
            }
            
            if ((el as any).shadowRoot) {
              searchInShadow((el as any).shadowRoot);
            }
          }
        };
        
        searchInShadow(document);
        return texts;
      };

      const getAllText = (): string => {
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
