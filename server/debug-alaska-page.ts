import puppeteer from 'puppeteer';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteerExtra.use(StealthPlugin());

async function debugAlaskaPage() {
  console.log('🔍 Starting Alaska Airlines page debug...');
  
  const browser = await puppeteerExtra.launch({
    headless: true,
    executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-blink-features=AutomationControlled',
      '--window-size=1920,1080'
    ]
  });

  try {
    const page = await browser.newPage();
    
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36');
    
    console.log('📄 Navigating to Alaska Airlines flight status page...');
    await page.goto('https://www.alaskaair.com/flight-status', { 
      waitUntil: 'networkidle2',
      timeout: 30000 
    });

    await new Promise(resolve => setTimeout(resolve, 3000)); // Wait for dynamic content

    console.log('\n📸 Taking initial screenshot...');
    await page.screenshot({ path: 'server/airline-scrapers/screenshots/debug_initial.png' });

    // Check for iframes
    console.log('\n🖼️ Checking for iframes...');
    const iframes = await page.$$('iframe');
    console.log(`Found ${iframes.length} iframes`);
    
    for (let i = 0; i < iframes.length; i++) {
      const frame = iframes[i];
      const src = await frame.evaluate((el: any) => el.src);
      const id = await frame.evaluate((el: any) => el.id);
      const name = await frame.evaluate((el: any) => el.name);
      console.log(`  Iframe ${i}: src="${src}", id="${id}", name="${name}"`);
    }

    // Check for Shadow DOMs
    console.log('\n🌑 Checking for Shadow DOMs...');
    const shadowHosts = await page.evaluate(() => {
      const hosts: any[] = [];
      const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_ELEMENT
      );
      
      let node;
      while (node = walker.nextNode()) {
        if ((node as any).shadowRoot) {
          hosts.push({
            tagName: (node as any).tagName,
            id: (node as any).id,
            className: (node as any).className,
            innerHTML: (node as any).shadowRoot.innerHTML.substring(0, 200)
          });
        }
      }
      return hosts;
    });
    
    console.log(`Found ${shadowHosts.length} shadow DOMs:`);
    shadowHosts.forEach((host, i) => {
      console.log(`  Shadow ${i}: <${host.tagName} id="${host.id}" class="${host.className}">`);
      console.log(`    Content preview: ${host.innerHTML.substring(0, 100)}...`);
    });

    // Search for flight-related elements
    console.log('\n🔍 Searching for flight-related elements...');
    const elements = await page.evaluate(() => {
      const selectors = [
        'input[name="flightNumber"]',
        'input[id*="flight"]',
        'input[placeholder*="flight"]',
        'input[placeholder*="Flight"]',
        'input[type="text"]',
        '[class*="flight-status"]',
        '[id*="flight-status"]',
        'form',
        '[data-testid*="flight"]'
      ];
      
      const found: any = {};
      selectors.forEach(sel => {
        const els = document.querySelectorAll(sel);
        if (els.length > 0) {
          found[sel] = els.length;
        }
      });
      return found;
    });
    
    console.log('Found elements:', JSON.stringify(elements, null, 2));

    // Get page HTML structure (first 5000 chars)
    console.log('\n📋 Page HTML structure (first 5000 chars):');
    const html = await page.content();
    console.log(html.substring(0, 5000));

    // Try to find any forms
    console.log('\n📝 Looking for forms...');
    const forms = await page.$$('form');
    console.log(`Found ${forms.length} forms in main DOM`);
    
    for (let i = 0; i < forms.length; i++) {
      const formHtml = await forms[i].evaluate((el: any) => el.outerHTML.substring(0, 500));
      console.log(`  Form ${i}: ${formHtml}...`);
    }

    // Check all input fields
    console.log('\n⌨️ All input fields:');
    const inputs = await page.$$('input');
    console.log(`Found ${inputs.length} input fields`);
    
    for (let i = 0; i < Math.min(inputs.length, 10); i++) {
      const input = inputs[i];
      const attrs = await input.evaluate((el: any) => ({
        type: el.type,
        name: el.name,
        id: el.id,
        placeholder: el.placeholder,
        className: el.className
      }));
      console.log(`  Input ${i}:`, JSON.stringify(attrs));
    }

    await page.screenshot({ path: 'server/airline-scrapers/screenshots/debug_final.png' });
    console.log('\n✅ Debug complete! Screenshots saved.');

  } catch (error: any) {
    console.error('❌ Debug error:', error.message);
  } finally {
    await browser.close();
  }
}

debugAlaskaPage().catch(console.error);
