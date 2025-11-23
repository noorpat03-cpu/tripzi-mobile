#!/usr/bin/env tsx
import { aviationstackAPI } from './aviationstack-api';

async function testAviationstackAPI() {
  console.log('🧪 Testing Aviationstack API...\n');
  
  // Test 1: Check API key
  console.log('📌 Test 1: API Key Status');
  const apiKey = process.env.AVIATIONSTACK_API_KEY;
  if (!apiKey) {
    console.log('❌ AVIATIONSTACK_API_KEY not found in environment');
    process.exit(1);
  }
  console.log(`✅ API Key found: ${apiKey.substring(0, 10)}...${apiKey.substring(apiKey.length - 4)}`);
  console.log(`   Length: ${apiKey.length} characters\n`);
  
  // Test 2: Test with AS362 (Alaska Airlines flight with known 21-min delay)
  console.log('📌 Test 2: AS362 Flight Status (Alaska Airlines BOS→SFO)');
  console.log('   Expected: 21-minute delay detected');
  
  const as362Status = await aviationstackAPI.getFlightStatus('AS', '362', '2025-11-24');
  
  if (as362Status) {
    console.log('\n✅ AS362 DATA RETRIEVED:');
    console.log(`   Status: ${as362Status.status}`);
    console.log(`   Delay: ${as362Status.delayMinutes || 0} minutes`);
    console.log(`   Scheduled Departure: ${as362Status.departureTime.scheduled.toLocaleString()}`);
    console.log(`   Estimated Departure: ${as362Status.departureTime.estimated?.toLocaleString() || 'N/A'}`);
    console.log(`   Actual Departure: ${as362Status.departureTime.actual?.toLocaleString() || 'N/A'}`);
    console.log(`   Departure Timezone: ${as362Status.timezone.departure}`);
    console.log(`   Arrival Timezone: ${as362Status.timezone.arrival}`);
    
    if (as362Status.delayMinutes && as362Status.delayMinutes >= 15) {
      console.log('\n🎉 SUCCESS: Delay detected! Aviationstack API is working correctly.');
      console.log(`   Delay threshold (15min) met: ${as362Status.delayMinutes}min delay`);
    } else if (as362Status.delayMinutes && as362Status.delayMinutes > 0) {
      console.log(`\n⚠️  Delay detected but below threshold: ${as362Status.delayMinutes}min (threshold: 15min)`);
    } else {
      console.log('\n⚠️  No delay detected - flight shows as on-time');
      console.log('   This could mean:');
      console.log('   1. The delay has been resolved');
      console.log('   2. Aviationstack hasn\'t updated yet (30-60 sec delay)');
      console.log('   3. The flight date/number is incorrect');
    }
  } else {
    console.log('\n❌ FAILED: Could not retrieve AS362 status');
    console.log('   Possible causes:');
    console.log('   1. API key still activating (wait 5-10 minutes)');
    console.log('   2. Flight date incorrect (check date format: YYYY-MM-DD)');
    console.log('   3. API endpoint error');
  }
  
  // Test 3: Search for any active Alaska Airlines flights
  console.log('\n📌 Test 3: Search Alaska Airlines Active Flights');
  const asFlights = await aviationstackAPI.searchFlights({
    airline_name: 'Alaska',
    limit: 3
  });
  
  if (asFlights.length > 0) {
    console.log(`\n✅ Found ${asFlights.length} Alaska Airlines flights:`);
    asFlights.forEach((flight, idx) => {
      console.log(`\n   Flight ${idx + 1}:`);
      console.log(`   ${flight.airline.name} ${flight.flight.number}`);
      console.log(`   ${flight.departure.iata} → ${flight.arrival.iata}`);
      console.log(`   Status: ${flight.flight_status}`);
      console.log(`   Departure Delay: ${flight.departure.delay || 0} min`);
      console.log(`   Arrival Delay: ${flight.arrival.delay || 0} min`);
    });
  } else {
    console.log('\n⚠️  No Alaska flights found (API might be activating)');
  }
  
  console.log('\n' + '='.repeat(70));
  console.log('🏁 Test Complete');
  console.log('='.repeat(70));
}

testAviationstackAPI()
  .then(() => {
    console.log('\n✅ All tests finished');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Test failed with error:', error);
    process.exit(1);
  });
