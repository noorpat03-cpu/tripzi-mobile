import { AlaskaAirlinesScraper } from './airline-scrapers/airlines/alaska-scraper.js';

async function testAlaskaScraper() {
  console.log('🧪 Testing Alaska Airlines Scraper with API Endpoint\n');
  
  const scraper = new AlaskaAirlinesScraper();
  
  // Test with today's date
  const today = new Date();
  console.log(`📅 Testing with date: ${today.toISOString().split('T')[0]}\n`);
  
  // Test AS362
  console.log('=' .repeat(60));
  console.log('Test 1: AS362 (today)');
  console.log('='.repeat(60));
  
  try {
    const result1 = await scraper.scrape('AS362', today);
    
    if (result1) {
      console.log('\n✅ SUCCESS! Flight data retrieved:');
      console.log(JSON.stringify(result1, null, 2));
    } else {
      console.log('\n⚠️ No flight data found for AS362 today');
      console.log('This is expected if the flight doesn\'t operate today\n');
    }
  } catch (error) {
    console.error('❌ Error testing AS362:', error);
  }
  
  // Close the browser
  await scraper.closeBrowser();
  
  console.log('\n🏁 Test complete!');
}

testAlaskaScraper().catch(console.error);
