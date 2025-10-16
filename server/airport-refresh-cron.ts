import cron from 'node-cron';
import { airportDataService } from './airport-data-service';

class AirportRefreshCron {
  private isActive: boolean = false;

  start(): void {
    if (this.isActive) {
      console.log('✈️ Airport refresh cron already active');
      return;
    }

    // Run every Sunday at 3 AM UTC to refresh airport data from GitHub
    cron.schedule('0 3 * * 0', async () => {
      await this.refreshAirportData();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log('✈️ Airport refresh cron scheduled - runs every Sunday at 3 AM UTC');
  }

  async refreshAirportData(): Promise<void> {
    try {
      console.log('🔄 Starting weekly airport data refresh from GitHub...');
      await airportDataService.refreshAirportData();
      console.log('✅ Airport data refresh complete - 29k+ airports updated');
    } catch (error) {
      console.error('❌ Error in airport refresh cron:', error);
    }
  }

  async runNow(): Promise<void> {
    await this.refreshAirportData();
  }
}

export const airportRefreshCron = new AirportRefreshCron();
