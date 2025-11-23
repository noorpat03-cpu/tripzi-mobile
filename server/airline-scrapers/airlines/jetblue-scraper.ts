import { BaseAirlineScraper, FlightScraperResult } from '../base-scraper';
import { Page } from 'puppeteer';

export class JetBlueAirlinesScraper extends BaseAirlineScraper {
  protected airlineCode = 'B6';
  protected airlineName = 'JetBlue Airways';
  protected flightStatusUrl = 'https://www.jetblue.com/flight-status/';

  async scrape(flightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    const page = await this.initializePage();
    
    try {
      console.log(`✈️ [${this.airlineCode}] Scraping flight ${flightNumber} on ${this.formatDate(date)}`);
      
      await page.goto(this.flightStatusUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      await page.waitForTimeout(2000);

      if (await this.detectCaptcha(page)) {
        console.warn(`🚫 [${this.airlineCode}] CAPTCHA detected`);
        await this.takeScreenshot(page, 'captcha');
        return null;
      }

      const cleanFlightNumber = flightNumber.replace(/^B6/i, '');

      const inputSelector = 'input[name="flightNumber"], input#flightNumber, input[placeholder*="flight"]';
      const inputExists = await page.$(inputSelector);
      
      if (!inputExists) {
        console.warn(`⚠️ [${this.airlineCode}] Input not found`);
        await this.takeScreenshot(page, 'no_input');
        return null;
      }

      await page.type(inputSelector, cleanFlightNumber, { delay: 100 });
      await page.waitForTimeout(500);
      await page.keyboard.press('Enter');

      console.log(`⏳ [${this.airlineCode}] Waiting for results...`);
      
      try {
        await page.waitForSelector('[class*="flight"], [class*="status"]', { timeout: 10000 });
      } catch (error) {
        console.warn(`⚠️ [${this.airlineCode}] No results`);
        await this.takeScreenshot(page, 'no_results');
        return null;
      }

      await page.waitForTimeout(1500);

      const flightData = await page.evaluate(() => {
        return {
          bodyText: document.body.innerText,
          statusText: document.querySelector('[class*="status"]')?.textContent?.trim() || null,
          gateText: document.querySelector('[class*="gate"]')?.textContent?.trim() || null,
          terminalText: document.querySelector('[class*="terminal"]')?.textContent?.trim() || null
        };
      });

      console.log(`📊 [${this.airlineCode}] Scraped data:`, JSON.stringify(flightData, null, 2));

      let delayMinutes = 0;
      let status: FlightScraperResult['status'] = 'unknown';
      let confidence: FlightScraperResult['confidence'] = 'low';

      const bodyTextLower = flightData.bodyText.toLowerCase();

      if (bodyTextLower.includes('delayed')) {
        status = 'delayed';
        confidence = 'high';
        
        const delayMatch = flightData.bodyText.match(/delayed?\s+(?:by\s+)?(\d+)\s*(?:min|minute)/i);
        if (delayMatch) {
          delayMinutes = parseInt(delayMatch[1], 10);
        }
      } else if (bodyTextLower.includes('on time')) {
        status = 'on_time';
        confidence = 'high';
      } else if (bodyTextLower.includes('departed')) {
        status = 'departed';
        confidence = 'medium';
      } else if (bodyTextLower.includes('cancelled') || bodyTextLower.includes('canceled')) {
        status = 'cancelled';
        confidence = 'high';
      }

      await this.takeScreenshot(page, 'success');

      return {
        flightNumber: `B6${cleanFlightNumber}`,
        status,
        delayMinutes,
        gate: flightData.gateText,
        terminal: flightData.terminalText,
        confidence,
        source: 'jetblue_airlines_scraper',
        timestamp: Date.now(),
        rawData: flightData
      };

    } catch (error: any) {
      console.error(`❌ [${this.airlineCode}] Error:`, error.message);
      await this.takeScreenshot(page, 'error');
      return null;
    } finally {
      await page.close();
    }
  }
}
