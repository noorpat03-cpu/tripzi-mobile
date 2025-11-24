import cron from 'node-cron';
import { googleCloudOAuth } from './google-cloud-oauth';

/**
 * Gmail Token Keep-Alive Service
 * 
 * Purpose: Prevent Google OAuth refresh token expiration by using the Gmail API regularly
 * 
 * Why this is needed:
 * - Google Cloud apps in "Testing" mode expire refresh tokens after 7 days
 * - Even published apps can expire tokens after 6 months of inactivity
 * - This service keeps the token alive by making lightweight API calls every 3 days
 * 
 * Solution: Publish your app at console.cloud.google.com/apis/credentials/consent
 */
export class GmailTokenKeepaliveCron {
  private cronTask: cron.ScheduledTask | null = null;

  /**
   * Perform a lightweight Gmail API call to keep the refresh token alive
   */
  private async performKeepalive(): Promise<void> {
    try {
      if (!googleCloudOAuth.isConfigured()) {
        console.log('⚠️ [Gmail Keepalive] OAuth not configured, skipping');
        return;
      }

      console.log('🔄 [Gmail Keepalive] Refreshing token activity...');
      
      // Make a lightweight API call - just fetch the profile (very cheap)
      const gmail = await googleCloudOAuth.getGmailClient();
      const profile = await gmail.users.getProfile({ userId: 'me' });
      
      const email = profile.data.emailAddress;
      const messagesTotal = profile.data.messagesTotal;
      
      console.log('✅ [Gmail Keepalive] Token refreshed successfully');
      console.log(`📧 Account: ${email}`);
      console.log(`📨 Total messages: ${messagesTotal}`);
      console.log(`⏰ Next keepalive: ${new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toLocaleString()}`);
      
      // Log to help diagnose future issues
      console.log('🔐 [Gmail Keepalive] Token activity recorded - preventing 6-month expiration');
      
    } catch (error) {
      console.error('❌ [Gmail Keepalive] Error during keepalive:', error);
      if (error instanceof Error) {
        console.error('Error message:', error.message);
        
        // Check if it's an auth error (token already expired)
        if (error.message.includes('invalid_grant') || error.message.includes('Token has been expired')) {
          console.error('🚨 [Gmail Keepalive] CRITICAL: Refresh token has expired!');
          console.error('📋 Action required: Re-authorize at /api/gmail/oauth/authorize');
          console.error('💡 Prevention: Publish your app at console.cloud.google.com/apis/credentials/consent');
        }
      }
    }
  }

  /**
   * Start the keepalive cron job
   * Runs every 3 days to keep the token active
   */
  start(): void {
    if (this.cronTask) {
      console.log('⚠️ [Gmail Keepalive] Cron already running');
      return;
    }

    // Run every 3 days at 2 AM UTC
    // This is well within the 7-day testing mode limit and 6-month inactivity limit
    this.cronTask = cron.schedule('0 2 */3 * *', async () => {
      await this.performKeepalive();
    });

    console.log('✅ [Gmail Keepalive] Token keepalive cron started (every 3 days at 2 AM UTC)');
    console.log('📋 This prevents token expiration by making regular API calls');
    console.log('💡 For permanent fix: Publish your app in Google Cloud Console');
    
    // Run immediately on startup to verify it works
    this.performKeepalive();
  }

  /**
   * Stop the keepalive cron job
   */
  stop(): void {
    if (this.cronTask) {
      this.cronTask.stop();
      this.cronTask = null;
      console.log('🛑 [Gmail Keepalive] Cron stopped');
    }
  }
}

// Singleton instance
export const gmailTokenKeepaliveCron = new GmailTokenKeepaliveCron();
