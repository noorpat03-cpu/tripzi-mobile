import { initializeFlightTrackingForBooking } from './initialize-flight-tracking.js';

async function main() {
  console.log('🛫 Manually initializing AS356 (booking 433)...');
  try {
    const result = await initializeFlightTrackingForBooking(433);
    if (result) {
      console.log('✅ AS356 initialized successfully!');
      console.log('Flight Number:', result.flightNumber);
      console.log('Scheduled Departure UTC:', result.scheduledDepartureUtc);
    } else {
      console.log('❌ Failed to initialize AS356 - returned null');
    }
  } catch (error: any) {
    console.error('❌ Error:', error.message);
  }
  process.exit(0);
}

main();
