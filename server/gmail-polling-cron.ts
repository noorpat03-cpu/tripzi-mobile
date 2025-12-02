import cron from 'node-cron';
import { gmailImportService } from './gmail-import-service';
import { googleCloudOAuth } from './google-cloud-oauth';
import { PerUserGmailService } from './per-user-gmail-service';

class GmailPollingCron {
  private pollingCronJob: cron.ScheduledTask | null = null;
  private watchRenewalCronJob: cron.ScheduledTask | null = null;

  async start() {
    // Check for new emails every 5 minutes (fallback when Watch push notifications fail)
    this.pollingCronJob = cron.schedule('*/5 * * * *', async () => {
      try {
        console.log('🔄 [Gmail Cron] Starting scheduled per-user Gmail check...');
        // Use per-user service to process ALL connected users
        await PerUserGmailService.processAllUsersEmails();
        console.log('✅ [Gmail Cron] Completed per-user Gmail check');
      } catch (error) {
        console.error('❌ [Gmail Cron] Error during per-user Gmail check:', error);
        // Fallback to legacy single-user processing
        try {
          console.log('🔄 [Gmail Cron] Falling back to legacy Gmail import...');
          await gmailImportService.checkForNewEmails();
        } catch (fallbackError) {
          console.error('❌ [Gmail Cron] Fallback also failed:', fallbackError);
        }
      }
    });

    // Renew expiring Gmail Watches daily at 3 AM UTC
    this.watchRenewalCronJob = cron.schedule('0 3 * * *', async () => {
      try {
        console.log('🔄 [Gmail Watch] Starting watch renewal check...');
        await PerUserGmailService.renewExpiringWatches();
        console.log('✅ [Gmail Watch] Watch renewal check complete');
      } catch (error) {
        console.error('❌ [Gmail Watch] Error during watch renewal:', error);
      }
    });

    // Log status
    try {
      const email = await googleCloudOAuth.getAuthenticatedEmail();
      console.log(`✅ [Gmail Cron] Per-user Gmail polling started (every 5 minutes)`);
      console.log(`✅ [Gmail Watch] Watch renewal cron started (daily at 3 AM UTC)`);
      if (email) {
        console.log(`📧 [Gmail Cron] Legacy fallback monitoring: ${email}`);
      }
    } catch (error) {
      console.log('✅ [Gmail Cron] Per-user Gmail polling started (every 5 minutes)');
    }
  }

  stop() {
    if (this.pollingCronJob) {
      this.pollingCronJob.stop();
      console.log('🛑 [Gmail Cron] Gmail polling stopped');
    }
    if (this.watchRenewalCronJob) {
      this.watchRenewalCronJob.stop();
      console.log('🛑 [Gmail Watch] Watch renewal cron stopped');
    }
  }

  // Manual trigger for immediate check (all users)
  async triggerNow(): Promise<void> {
    console.log('🔄 [Gmail Cron] Manual trigger initiated...');
    await PerUserGmailService.processAllUsersEmails();
  }

  // Manual trigger for a specific user
  async triggerForUser(userId: string): Promise<void> {
    console.log(`🔄 [Gmail Cron] Manual trigger for user ${userId}...`);
    await PerUserGmailService.processUserEmails(userId);
  }
}

export const gmailPollingCron = new GmailPollingCron();
