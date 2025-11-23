import puppeteer from 'puppeteer';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteerExtra.use(StealthPlugin());

async function debugShadowDOM() {
  console.log('🔍 Debugging Alaska Airlines Shadow DOM...');
  
  const browser = await puppeteerExtra.launch({
    headless: true,
    executablePath: '/nix/store/zi4f80l169xlmivz8vja8wlphq74qqk0-chromium-125.0.6422.141/bin/chromium-browser',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
  });

  try {
    const page = await browser.newPage();
    await page.setUserAgent('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36');
    
    console.log('📄 Loading page...');
    await page.goto('https://www.alaskaair.com/flight-status', { waitUntil: 'networkidle2' });
    await new Promise(r => setTimeout(r, 5000)); // Extra wait for JS

    console.log('\n🌑 Searching inside Shadow DOMs...');
    const shadowData = await page.evaluate(() => {
      const results: any[] = [];
      
      // Function to recursively search Shadow DOMs
      function searchShadow(root: Document | ShadowRoot, path: string = 'document') {
        // Look for all elements
        const allElements = root.querySelectorAll('*');
        allElements.forEach(el => {
          // Check if element has shadow root
          if ((el as any).shadowRoot) {
            const tagName = el.tagName.toLowerCase();
            const newPath = `${path} > ${tagName}`;
            
            // Search for flight-related elements in this shadow root
            const shadowRoot = (el as any).shadowRoot;
            const inputs = shadowRoot.querySelectorAll('input');
            const forms = shadowRoot.querySelectorAll('form');
            const buttons = shadowRoot.querySelectorAll('button');
            
            if (inputs.length > 0 || forms.length > 0) {
              results.push({
                path: newPath,
                forms: forms.length,
                inputs: Array.from(inputs).map((inp: any) => ({
                  type: inp.type,
                  name: inp.name,
                  id: inp.id,
                  placeholder: inp.placeholder,
                  className: inp.className
                })),
                buttons: Array.from(buttons).map((btn: any) => ({
                  text: btn.textContent?.trim(),
                  type: btn.type,
                  className: btn.className
                })),
                innerHTML: shadowRoot.innerHTML.substring(0, 2000)
              });
            }
            
            // Recursively search nested shadow roots
            searchShadow(shadowRoot, newPath);
          }
        });
      }
      
      searchShadow(document);
      return results;
    });

    console.log(`\nFound ${shadowData.length} Shadow DOMs with forms/inputs:`);
    shadowData.forEach((data, i) => {
      console.log(`\n--- Shadow DOM ${i + 1}: ${data.path} ---`);
      console.log(`Forms: ${data.forms}`);
      console.log(`Inputs: ${data.inputs.length}`);
      data.inputs.forEach((inp: any, j: number) => {
        console.log(`  Input ${j + 1}:`, JSON.stringify(inp));
      });
      console.log(`Buttons: ${data.buttons.length}`);
      data.buttons.slice(0, 3).forEach((btn: any, j: number) => {
        console.log(`  Button ${j + 1}: "${btn.text}" (type: ${btn.type})`);
      });
      console.log(`HTML preview: ${data.innerHTML.substring(0, 500)}...`);
    });

    // Also search for dynamically loaded content
    console.log('\n🔄 Checking for dynamic content...');
    const pageText = await page.evaluate(() => document.body.innerText);
    console.log('Page text includes "Flight number"?', pageText.includes('Flight number'));
    console.log('Page text includes "Search"?', pageText.includes('Search'));

    await page.screenshot({ path: 'server/airline-scrapers/screenshots/debug_shadow.png', fullPage: true });
    console.log('\n✅ Screenshot saved!');

  } finally {
    await browser.close();
  }
}

debugShadowDOM().catch(console.error);
