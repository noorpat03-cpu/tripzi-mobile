import puppeteer, { Browser, Page } from 'puppeteer';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteerExtra.use(StealthPlugin());

export interface FlightScraperResult {
  flightNumber: string;
  status: 'on_time' | 'delayed' | 'cancelled' | 'departed' | 'arrived' | 'unknown';
  delayMinutes: number;
  gate?: string | null;
  terminal?: string | null;
  departureTime?: {
    scheduled: Date;
    estimated?: Date;
    actual?: Date;
  };
  arrivalTime?: {
    scheduled: Date;
    estimated?: Date;
    actual?: Date;
  };
  confidence: 'high' | 'medium' | 'low';
  source: string;
  timestamp: number;
  rawData?: any;
}

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0'
];

export abstract class BaseAirlineScraper {
  protected browser: Browser | null = null;
  protected abstract airlineCode: string;
  protected abstract airlineName: string;
  protected abstract flightStatusUrl: string;
  protected readonly timeout = 15000;

  protected async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async initializeBrowser(): Promise<Browser> {
    if (this.browser && this.browser.isConnected()) {
      return this.browser;
    }

    console.log(`🌐 [${this.airlineCode}] Initializing Puppeteer browser with stealth mode...`);
    
    this.browser = await puppeteerExtra.launch({
      headless: true,
      executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-accelerated-2d-canvas',
        '--disable-gpu',
        '--window-size=1920x1080',
        '--disable-blink-features=AutomationControlled'
      ]
    });

    return this.browser;
  }

  async initializePage(): Promise<Page> {
    const browser = await this.initializeBrowser();
    const page = await browser.newPage();

    const userAgent = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
    await page.setUserAgent(userAgent);

    const width = 1920 + Math.floor(Math.random() * 100);
    const height = 1080 + Math.floor(Math.random() * 100);
    await page.setViewport({ width, height });

    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });
    });

    console.log(`📄 [${this.airlineCode}] Page initialized with UA: ${userAgent.substring(0, 50)}...`);
    
    return page;
  }

  async detectCaptcha(page: Page): Promise<boolean> {
    const captchaSelectors = [
      'iframe[src*="recaptcha"]',
      'iframe[src*="hcaptcha"]',
      'iframe[src*="captcha"]',
      '#captcha',
      '.g-recaptcha',
      '.h-captcha',
      '[data-callback*="captcha"]'
    ];

    for (const selector of captchaSelectors) {
      try {
        const captcha = await page.$(selector);
        if (captcha) {
          console.warn(`🚫 [${this.airlineCode}] CAPTCHA detected: ${selector}`);
          return true;
        }
      } catch (error) {
        // Ignore selector errors
      }
    }

    return false;
  }

  parseDelay(delayText: string | null): number {
    if (!delayText) return 0;

    const delayMatch = delayText.match(/(\d+)\s*(?:min|minute|m)/i);
    if (delayMatch) {
      return parseInt(delayMatch[1], 10);
    }

    const hourMatch = delayText.match(/(\d+)\s*(?:h|hour)/i);
    if (hourMatch) {
      return parseInt(hourMatch[1], 10) * 60;
    }

    return 0;
  }

  calculateDelayFromTimes(scheduled: Date, estimated: Date): number {
    const delayMs = estimated.getTime() - scheduled.getTime();
    return Math.round(delayMs / (1000 * 60));
  }

  formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  formatDateForInput(date: Date, format: 'MM/DD/YYYY' | 'YYYY-MM-DD' | 'DD/MM/YYYY' = 'MM/DD/YYYY'): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    switch (format) {
      case 'MM/DD/YYYY':
        return `${month}/${day}/${year}`;
      case 'YYYY-MM-DD':
        return `${year}-${month}-${day}`;
      case 'DD/MM/YYYY':
        return `${day}/${month}/${year}`;
      default:
        return `${month}/${day}/${year}`;
    }
  }

  async takeScreenshot(page: Page, name: string): Promise<string | null> {
    try {
      const screenshotPath = `server/airline-scrapers/screenshots/${this.airlineCode}_${name}_${Date.now()}.png`;
      await page.screenshot({ path: screenshotPath, fullPage: true });
      console.log(`📸 [${this.airlineCode}] Screenshot saved: ${screenshotPath}`);
      return screenshotPath;
    } catch (error) {
      console.error(`❌ [${this.airlineCode}] Failed to take screenshot:`, error);
      return null;
    }
  }

  async closeBrowser(): Promise<void> {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      console.log(`🔒 [${this.airlineCode}] Browser closed`);
    }
  }

  abstract scrape(flightNumber: string, date: Date): Promise<FlightScraperResult | null>;

  async scrapeWithTimeout(flightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    return Promise.race([
      this.scrape(flightNumber, date),
      new Promise<null>((resolve) => 
        setTimeout(() => {
          console.warn(`⏱️ [${this.airlineCode}] Scraper timeout after ${this.timeout}ms`);
          resolve(null);
        }, this.timeout)
      )
    ]);
  }
}
