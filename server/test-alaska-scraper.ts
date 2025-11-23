import { AlaskaAirlinesScraper } from './airline-scrapers/airlines/alaska-scraper.js';

async function testAlaskaScraper() {
  console.log('🧪 Testing Alaska Airlines scraper...');
  
  const scraper = new AlaskaAirlinesScraper();
  
  try {
    const result = await scraper.scrape('AS362', new Date('2025-11-24'));
    console.log('✅ Scraper result:', JSON.stringify(result, null, 2));
  } catch (error) {
    console.error('❌ Scraper error:', error);
  }
}

testAlaskaScraper();
