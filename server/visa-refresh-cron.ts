import cron from 'node-cron';
import { db } from './db';
import { visaRequirements } from '../shared/schema';
import { visaAPIService } from './visa-api';

class VisaRefreshCron {
  private isActive: boolean = false;

  start(): void {
    if (this.isActive) {
      console.log('🛂 Visa refresh cron already active');
      return;
    }

    // Run every Sunday at 2 AM UTC to refresh all visa data
    cron.schedule('0 2 * * 0', async () => {
      await this.refreshAllVisaData();
    }, {
      timezone: "UTC"
    });

    this.isActive = true;
    console.log('🛂 Visa refresh cron scheduled - runs every Sunday at 2 AM UTC');
  }

  async refreshAllVisaData(): Promise<void> {
    try {
      console.log('🔄 Starting weekly visa data refresh...');
      
      // Get all stored visa requirements
      const allVisaRecords = await db.select().from(visaRequirements);
      
      if (allVisaRecords.length === 0) {
        console.log('✅ No visa data to refresh');
        return;
      }

      console.log(`📋 Refreshing ${allVisaRecords.length} visa requirement records...`);

      let successCount = 0;
      let errorCount = 0;
      let unchangedCount = 0;

      for (const record of allVisaRecords) {
        try {
          const daysSinceUpdate = Math.floor(
            (Date.now() - new Date(record.lastUpdated).getTime()) / (1000 * 60 * 60 * 24)
          );

          // Only refresh if older than 7 days
          if (daysSinceUpdate < 7) {
            unchangedCount++;
            continue;
          }

          console.log(`🔄 Refreshing ${record.passportCountry} → ${record.destinationCountry} (${daysSinceUpdate} days old)`);
          
          // This will fetch fresh data and update the database
          await visaAPIService.checkVisaRequirements(
            record.passportCountry,
            record.destinationCountry
          );
          
          successCount++;
          
          // Rate limiting: wait 100ms between API calls to avoid overwhelming the service
          await new Promise(resolve => setTimeout(resolve, 100));
        } catch (error) {
          console.error(`❌ Error refreshing ${record.passportCountry} → ${record.destinationCountry}:`, error);
          errorCount++;
        }
      }

      console.log(`✅ Visa refresh complete: ${successCount} refreshed, ${unchangedCount} already fresh, ${errorCount} errors`);
      
      // Reset monthly counter at the start of each month (first Sunday)
      const now = new Date();
      if (now.getDate() <= 7) {
        visaAPIService.resetMonthlyCounter();
      }
    } catch (error) {
      console.error('❌ Error in visa refresh cron:', error);
    }
  }

  async runNow(): Promise<void> {
    await this.refreshAllVisaData();
  }
}

export const visaRefreshCron = new VisaRefreshCron();
