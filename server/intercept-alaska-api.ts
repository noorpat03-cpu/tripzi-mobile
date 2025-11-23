import puppeteer from 'puppeteer';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';
import fs from 'fs';

puppeteerExtra.use(StealthPlugin());

async function interceptAlaskaAPI() {
  console.log('🚀 Starting Alaska Airlines API Interceptor (ALL REQUESTS MODE)...\n');
  
  const browser = await puppeteerExtra.launch({
    headless: true,
    executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  const page = await browser.newPage();
  
  // Set user agent
  await page.setUserAgent('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
  
  // Capture ALL network requests and responses
  const allRequests: string[] = [];
  const apiCalls: any[] = [];
  
  page.on('request', request => {
    const url = request.url();
    allRequests.push(`${request.method()} ${url}`);
  });
  
  page.on('response', async response => {
    const url = response.url();
    const contentType = response.headers()['content-type'] || '';
    
    // Log any JSON API responses
    if (contentType.includes('json') && !url.includes('quantummetric') && !url.includes('googleadservices') && !url.includes('doubleclick')) {
      try {
        const text = await response.text();
        console.log(`\n📡 JSON API FOUND: ${url}`);
        console.log(`   Status: ${response.status()}`);
        console.log(`   Body: ${text.substring(0, 500)}${text.length > 500 ? '...' : ''}`);
        
        apiCalls.push({
          url,
          status: response.status(),
          contentType,
          body: text
        });
      } catch (e) {
        // Ignore errors
      }
    }
  });

  // Try yesterday's date (flight might operate on different days)
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const dateStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  
  console.log(`📅 Using date: ${dateStr} (yesterday)`);
  console.log(`\n🔗 Navigating to flight status search page...\n`);
  
  try {
    await page.goto('https://www.alaskaair.com/flight-status', { 
      waitUntil: 'networkidle2', 
      timeout: 30000 
    });
    
    console.log(`\n⏳ Page loaded, waiting for JavaScript to initialize...`);
    await new Promise(r => setTimeout(r, 3000));
    
    // Get page content to analyze
    const pageContent = await page.content();
    fs.writeFileSync('server/airline-scrapers/screenshots/alaska_page_source.html', pageContent);
    console.log(`📄 Page source saved to: server/airline-scrapers/screenshots/alaska_page_source.html`);
    
    // Try to find the data endpoint in the page source
    const dataEndpoints = pageContent.match(/https?:\/\/[^\s"']+(?:flight|status|api)[^\s"']*/gi) || [];
    console.log(`\n🔍 Found ${dataEndpoints.length} potential API endpoints in page source:`);
    dataEndpoints.slice(0, 10).forEach(endpoint => {
      console.log(`  - ${endpoint}`);
    });
    
    // Take a screenshot
    await page.screenshot({ path: 'server/airline-scrapers/screenshots/alaska_search_page.png', fullPage: true });
    console.log(`\n📸 Screenshot saved`);
    
  } catch (error) {
    console.error(`\n❌ Error:`, error);
  }
  
  await browser.close();
  
  // Save all requests to a file for analysis
  fs.writeFileSync('server/airline-scrapers/screenshots/alaska_all_requests.txt', allRequests.join('\n'));
  console.log(`\n📝 All ${allRequests.length} requests saved to: server/airline-scrapers/screenshots/alaska_all_requests.txt`);
  
  console.log(`\n\n========== API CALLS SUMMARY ==========\n`);
  console.log(`Total API calls captured: ${apiCalls.length}\n`);
  
  apiCalls.forEach((call, i) => {
    console.log(`\nAPI Call #${i + 1}:`);
    console.log(`  URL: ${call.url}`);
    console.log(`  Status: ${call.status}`);
    console.log(`  Body: ${call.body.substring(0, 300)}${call.body.length > 300 ? '...' : ''}`);
  });
  
  console.log(`\n✅ Interception complete!\n`);
}

interceptAlaskaAPI().catch(console.error);
