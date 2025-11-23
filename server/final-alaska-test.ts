import puppeteer from 'puppeteer';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteerExtra.use(StealthPlugin());

async function finalTest() {
  console.log('🔍 Final comprehensive test of Alaska Airlines flight status...\n');
  
  const browser = await puppeteerExtra.launch({
    headless: true,
    executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--window-size=1920,1080']
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1920, height: 1080 });
    await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36');
    
    console.log('📄 Loading flight status page...');
    await page.goto('https://www.alaskaair.com/flight-status/AS362/2025-11-23', { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });

    console.log('⏳ Waiting for page to fully render (10 seconds)...');
    await new Promise(r => setTimeout(r, 10000));

    console.log('📸 Taking screenshot...');
    await page.screenshot({ path: 'server/airline-scrapers/screenshots/final_test.png', fullPage: true });

    console.log('\n🔍 Extracting ALL text from page...');
    const pageData = await page.evaluate(() => {
      // Get all text
      const bodyText = document.body.innerText;
      
      // Try to find specific elements
      const findText = (selector: string) => {
        const el = document.querySelector(selector);
        return el ? el.textContent?.trim() : null;
      };
      
      return {
        bodyText: bodyText.substring(0, 3000),
        fullBodyText: bodyText,
        title: document.title,
        url: window.location.href
      };
    });

    console.log(`\nPage title: ${pageData.title}`);
    console.log(`Current URL: ${pageData.url}`);
    console.log(`\nPage text (first 3000 chars):\n${pageData.bodyText}`);

    // Search for delay keywords
    const delayKeywords = ['delay', 'delayed', 'actual', 'scheduled', '7:33', '7:54', '362', 'BOS', 'SFO'];
    console.log('\n🔍 Searching for keywords:');
    delayKeywords.forEach(keyword => {
      const found = pageData.fullBodyText.toLowerCase().includes(keyword.toLowerCase());
      console.log(`  ${keyword}: ${found ? '✅ FOUND' : '❌ NOT FOUND'}`);
    });

    // Extract delay info if present
    const delayMatch = pageData.fullBodyText.match(/(\d+)\s*(?:min|minute).*delay/i);
    if (delayMatch) {
      console.log(`\n🎯 DELAY DETECTED: ${delayMatch[1]} minutes!`);
    }

  } finally {
    await browser.close();
    console.log('\n✅ Test complete!');
  }
}

finalTest().catch(console.error);
