import cron from 'node-cron';
import { gmailImportService } from './gmail-import-service';
import { googleCloudOAuth } from './google-cloud-oauth';

class GmailPollingCron {
  private cronJob: cron.ScheduledTask | null = null;

  async start() {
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

    // Log which Gmail account we're accessing
    try {
      const email = await googleCloudOAuth.getAuthenticatedEmail();
      console.log(`✅ [Gmail Cron] Gmail polling started (every 5 minutes)`);
      if (email) {
        console.log(`📧 [Gmail Cron] Monitoring inbox: ${email}`);
      }
    } catch (error) {
      console.log('✅ [Gmail Cron] Gmail polling started (every 5 minutes)');
    }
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
