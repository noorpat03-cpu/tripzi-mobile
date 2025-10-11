import cron from 'node-cron';
import { flightTrackingService } from './flight-tracking-service';

class FlightMonitoringCron {
  private isActive: boolean = false;

  start(): void {
    if (this.isActive) {
      console.log('✈️ Flight monitoring cron already active');
      return;
    }

    cron.schedule('*/30 * * * *', async () => {
      await this.checkActiveFlights();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log('✈️ Flight monitoring cron scheduled - runs every 30 minutes');
  }

  async checkActiveFlights(): Promise<void> {
    try {
      console.log('🔍 Starting flight monitoring check...');
      
      const flights = await flightTrackingService.getFlightsNeedingCheck();
      
      if (flights.length === 0) {
        console.log('✅ No flights currently need checking');
        return;
      }

      console.log(`📋 Checking ${flights.length} flights...`);

      let successCount = 0;
      let errorCount = 0;

      for (const flight of flights) {
        try {
          const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - Date.now()) / (1000 * 60 * 60);
          
          if (hoursUntilDeparture < 0 && hoursUntilDeparture > -6) {
            await flightTrackingService.updateFlightPositionFromOpenSky(flight.id);
            successCount++;
          } else if (hoursUntilDeparture >= 0 && hoursUntilDeparture < 24) {
            const status = await flightTrackingService.updateFlightStatusFromAviationStack(flight.id);
            
            if (status && status.delayMinutes && status.delayMinutes >= 30) {
              await flightTrackingService.createDelayAlert(flight.id, status.delayMinutes);
            }
            
            successCount++;
          }
          
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`❌ Error checking flight ${flight.airline}${flight.flightNumber}:`, error);
          errorCount++;
        }
      }

      console.log(`✅ Flight check complete: ${successCount} successful, ${errorCount} errors`);
    } catch (error) {
      console.error('❌ Error in flight monitoring cron:', error);
    }
  }

  async runNow(): Promise<void> {
    await this.checkActiveFlights();
  }
}

export const flightMonitoringCron = new FlightMonitoringCron();
