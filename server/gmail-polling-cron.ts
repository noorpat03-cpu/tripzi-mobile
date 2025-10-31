import cron from 'node-cron';
import { gmailImportService } from './gmail-import-service';

class GmailPollingCron {
  private cronJob: cron.ScheduledTask | null = null;

  start() {
    // Check for new emails every 5 minutes
    this.cronJob = cron.schedule('*/5 * * * *', async () => {
      try {
        console.log('🔄 [Gmail Cron] Starting scheduled Gmail check...');
        await gmailImportService.checkForNewEmails();
        console.log('✅ [Gmail Cron] Completed Gmail check');
      } catch (error) {
        console.error('❌ [Gmail Cron] Error during Gmail check:', error);
      }
    });

    console.log('✅ [Gmail Cron] Gmail polling started (every 5 minutes)');
  }

  stop() {
    if (this.cronJob) {
      this.cronJob.stop();
      console.log('🛑 [Gmail Cron] Gmail polling stopped');
    }
  }

  // Manual trigger for immediate check
  async triggerNow(): Promise<void> {
    console.log('🔄 [Gmail Cron] Manual trigger initiated...');
    await gmailImportService.checkForNewEmails();
  }
}

export const gmailPollingCron = new GmailPollingCron();
