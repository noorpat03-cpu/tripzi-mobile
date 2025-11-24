import { aerodataboxService } from './server/aerodatabox-service';
import { aviationstackAPI } from './server/aviationstack-api';

async function compareFlightAPIs() {
  console.log('\n🔍 COMPARING FLIGHT API ACCURACY');
  console.log('=' .repeat(60));
  console.log('Flight: Alaska Airlines AS362');
  console.log('Date: November 23, 2025');
  console.log('Route: BOS → SFO\n');
  
  console.log('📊 OFFICIAL DATA (Alaska Airlines / TripIt Pro):');
  console.log('  Actual Departure: 8:05 PM EST');
  console.log('  Estimated Arrival: 11:34 PM PST');
  console.log('  Gate: B17, Terminal 1');
  console.log('=' .repeat(60));
  
  // Query AeroDataBox
  console.log('\n🔹 Querying AeroDataBox API...');
  try {
    const aeroResults = await aerodataboxService.lookupFlight('Alaska Airlines', '362', '2025-11-23');
    
    if (aeroResults.length === 0) {
      console.log('❌ AeroDataBox: No data returned');
    } else {
      console.log(`✅ AeroDataBox: Found ${aeroResults.length} flight(s)`);
      aeroResults.forEach((flight, i) => {
        console.log(`\n  Flight #${i + 1}:`);
        console.log(`    Status: ${flight.status}`);
        console.log(`    Departure: ${flight.departure.scheduledTime} (scheduled)`);
        console.log(`    Departure: ${flight.departure.estimatedTime || 'N/A'} (estimated)`);
        console.log(`    Departure: ${flight.departure.actualTime || 'N/A'} (actual)`);
        console.log(`    Arrival: ${flight.arrival.scheduledTime} (scheduled)`);
        console.log(`    Arrival: ${flight.arrival.estimatedTime || 'N/A'} (estimated)`);
        console.log(`    Arrival: ${flight.arrival.actualTime || 'N/A'} (actual)`);
        console.log(`    Gate: ${flight.departure.gate || 'N/A'} / ${flight.arrival.gate || 'N/A'}`);
        console.log(`    Terminal: ${flight.departure.terminal || 'N/A'} / ${flight.arrival.terminal || 'N/A'}`);
        console.log(`    Delay Detection Confidence: ${flight.delayDetection?.confidence || 'N/A'}`);
      });
    }
  } catch (error: any) {
    console.log(`❌ AeroDataBox Error: ${error.message}`);
  }
  
  // Query Aviationstack
  console.log('\n\n🔸 Querying Aviationstack API...');
  try {
    const avioResult = await aviationstackAPI.getFlightStatus('AS', '362', '2025-11-23');
    
    if (!avioResult) {
      console.log('❌ Aviationstack: No data returned');
    } else {
      console.log('✅ Aviationstack: Data received');
      console.log(`    Status: ${avioResult.status}`);
      console.log(`    Departure Scheduled: ${avioResult.departureTime.scheduled}`);
      console.log(`    Departure Estimated: ${avioResult.departureTime.estimated || 'N/A'}`);
      console.log(`    Departure Actual: ${avioResult.departureTime.actual || 'N/A'}`);
      console.log(`    Arrival Scheduled: ${avioResult.arrivalTime.scheduled}`);
      console.log(`    Arrival Estimated: ${avioResult.arrivalTime.estimated || 'N/A'}`);
      console.log(`    Arrival Actual: ${avioResult.arrivalTime.actual || 'N/A'}`);
      console.log(`    Gate: ${avioResult.gate || 'N/A'} / ${avioResult.arrivalGate || 'N/A'}`);
      console.log(`    Terminal: ${avioResult.terminal || 'N/A'} / ${avioResult.arrivalTerminal || 'N/A'}`);
      console.log(`    Delay: ${avioResult.delayMinutes || 0} minutes`);
    }
  } catch (error: any) {
    console.log(`❌ Aviationstack Error: ${error.message}`);
  }
  
  console.log('\n' + '='.repeat(60));
  console.log('COMPARISON COMPLETE\n');
}

compareFlightAPIs().catch(console.error);
