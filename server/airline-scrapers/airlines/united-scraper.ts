import { BaseAirlineScraper, FlightScraperResult } from '../base-scraper';
import { Page } from 'puppeteer';

export class UnitedAirlinesScraper extends BaseAirlineScraper {
  protected airlineCode = 'UA';
  protected airlineName = 'United Airlines';
  protected flightStatusUrl = 'https://www.united.com/en/us/flightstatus';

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

      const cleanFlightNumber = flightNumber.replace(/^UA/i, '');

      const inputSelector = 'input[name="flightNumber"], input#flightNumber, input[placeholder*="Flight number"]';
      await page.waitForSelector(inputSelector, { timeout: 5000 }).catch(() => null);
      
      if (!(await page.$(inputSelector))) {
        console.warn(`⚠️ [${this.airlineCode}] Flight number input not found`);
        await this.takeScreenshot(page, 'no_input');
        return null;
      }

      await page.type(inputSelector, cleanFlightNumber, { delay: 100 });
      await page.waitForTimeout(500);

      await page.keyboard.press('Enter');

      console.log(`⏳ [${this.airlineCode}] Waiting for results...`);
      
      try {
        await page.waitForSelector('[class*="flight"], [class*="status"], .flight-details', { 
          timeout: 10000 
        });
      } catch (error) {
        console.warn(`⚠️ [${this.airlineCode}] No results found`);
        await this.takeScreenshot(page, 'no_results');
        return null;
      }

      await page.waitForTimeout(1500);

      const flightData = await page.evaluate(() => {
        const bodyText = document.body.innerText;
        
        return {
          bodyText,
          statusText: document.querySelector('[class*="status"]')?.textContent?.trim() || null,
          delayText: document.querySelector('[class*="delay"]')?.textContent?.trim() || null,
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
      } else if (bodyTextLower.includes('on time') || bodyTextLower.includes('on-time')) {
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
        flightNumber: `UA${cleanFlightNumber}`,
        status,
        delayMinutes,
        gate: flightData.gateText,
        terminal: flightData.terminalText,
        confidence,
        source: 'united_airlines_scraper',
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
