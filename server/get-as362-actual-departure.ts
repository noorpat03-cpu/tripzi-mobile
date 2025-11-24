import { FlightTrackingService } from './flight-tracking-service';

async function getAS362ActualDeparture() {
  const service = new FlightTrackingService();
  
  console.log('🔍 Fetching actual departure time for AS362...');
  
  // Flight tracking ID is 37 for AS362
  const result = await service.updateFlightStatusDualSource(37);
  
  if (result) {
    console.log('\n✅ Flight status updated successfully!');
    console.log('\nDeparture Times:');
    console.log(`  Scheduled: ${result.scheduledDeparture}`);
    console.log(`  Estimated: ${result.estimatedDeparture || 'N/A'}`);
    console.log(`  Actual: ${result.actualDeparture || 'N/A'}`);
    console.log('\nArrival Times:');
    console.log(`  Scheduled: ${result.scheduledArrival}`);
    console.log(`  Estimated: ${result.estimatedArrival || 'N/A'}`);
    console.log(`  Actual: ${result.actualArrival || 'N/A'}`);
    console.log(`\nDelay: ${result.delayMinutes || 0} minutes`);
    console.log(`Status: ${result.status}`);
  } else {
    console.log('❌ Failed to fetch flight status');
  }
  
  process.exit(0);
}

getAS362ActualDeparture().catch(console.error);
