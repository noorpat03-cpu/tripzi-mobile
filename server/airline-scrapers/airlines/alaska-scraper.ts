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
      
      await page.goto(this.flightStatusUrl, { 
        waitUntil: 'networkidle2',
        timeout: this.timeout 
      });

      await this.delay(1000);

      if (await this.detectCaptcha(page)) {
        console.warn(`🚫 [${this.airlineCode}] CAPTCHA detected, aborting scrape`);
        await this.takeScreenshot(page, 'captcha_detected');
        return null;
      }

      const cleanFlightNumber = flightNumber.replace(/^AS/i, '');

      const formExists = await page.$('input[name="flightNumber"], input#flightNumber, input[placeholder*="Flight"]');
      
      if (!formExists) {
        console.warn(`⚠️ [${this.airlineCode}] Flight search form not found`);
        await this.takeScreenshot(page, 'no_form');
        return null;
      }

      await page.type('input[name="flightNumber"], input#flightNumber, input[placeholder*="Flight"]', cleanFlightNumber, { delay: 100 });
      
      await this.delay(500);

      const dateInput = await page.$('input[type="date"], input[name="date"], input[placeholder*="Date"]');
      if (dateInput) {
        await page.type('input[type="date"], input[name="date"], input[placeholder*="Date"]', this.formatDateForInput(date, 'MM/DD/YYYY'));
      }

      await this.delay(500);

      const searchButton = await page.$('button[type="submit"], button:has-text("Search"), input[type="submit"]');
      if (searchButton) {
        await searchButton.click();
      } else {
        await page.keyboard.press('Enter');
      }

      console.log(`⏳ [${this.airlineCode}] Waiting for flight results...`);
      
      try {
        await page.waitForSelector('.flight-details, .flight-status, .status-container, [class*="flight"], [class*="status"]', { 
          timeout: 10000 
        });
      } catch (error) {
        console.warn(`⚠️ [${this.airlineCode}] No results found or page took too long`);
        await this.takeScreenshot(page, 'no_results');
        return null;
      }

      await this.delay(1000);

      if (await this.detectCaptcha(page)) {
        console.warn(`🚫 [${this.airlineCode}] CAPTCHA appeared after search`);
        await this.takeScreenshot(page, 'captcha_after_search');
        return null;
      }

      const flightData = await page.evaluate(() => {
        const getText = (selector: string): string | null => {
          const element = document.querySelector(selector);
          return element?.textContent?.trim() || null;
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
          bodyText: getAllText()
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
        } else if (flightData.delayText) {
          delayMinutes = this.parseDelay(flightData.delayText);
        }
        
        console.log(`⚠️ [${this.airlineCode}] DELAY DETECTED: ${delayMinutes} minutes`);
      } else if (bodyTextLower.includes('on time') || bodyTextLower.includes('on-time')) {
        status = 'on_time';
        confidence = 'high';
        console.log(`✅ [${this.airlineCode}] Flight is ON TIME`);
      } else if (bodyTextLower.includes('departed')) {
        status = 'departed';
        confidence = 'medium';
      } else if (bodyTextLower.includes('arrived')) {
        status = 'arrived';
        confidence = 'medium';
      } else if (bodyTextLower.includes('cancelled') || bodyTextLower.includes('canceled')) {
        status = 'cancelled';
        confidence = 'high';
      }

      const gate = flightData.gateText;
      const terminal = flightData.terminalText;

      await this.takeScreenshot(page, 'success');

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

    } catch (error: any) {
      console.error(`❌ [${this.airlineCode}] Scraper error:`, error.message);
      await this.takeScreenshot(page, 'error');
      return null;
    } finally {
      await page.close();
    }
  }
}
