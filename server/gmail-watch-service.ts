import { googleCloudOAuth } from './google-cloud-oauth';

interface WatchResponse {
  historyId: string;
  expiration: string;
}

class GmailWatchService {
  private watchData: WatchResponse | null = null;
  private watchRenewalInterval: NodeJS.Timeout | null = null;

  /**
   * Set up Gmail push notifications
   * Watch must be renewed every 7 days, we'll renew every 3 days to be safe
   */
  async setupWatch(): Promise<WatchResponse | null> {
    try {
      if (!googleCloudOAuth.isConfigured()) {
        console.warn('⚠️ Gmail Watch: OAuth not configured, skipping watch setup');
        return null;
      }

      const gmail = await googleCloudOAuth.getGmailClient();
      const topicName = process.env.GOOGLE_CLOUD_PUBSUB_TOPIC;

      if (!topicName) {
        console.error('❌ Gmail Watch: GOOGLE_CLOUD_PUBSUB_TOPIC not configured');
        console.log('📋 Example: projects/YOUR_PROJECT_ID/topics/gmail-push-notifications');
        return null;
      }

      console.log('📧 Gmail Watch: Setting up push notifications...');
      console.log('📋 Topic:', topicName);

      const response = await gmail.users.watch({
        userId: 'me',
        requestBody: {
          labelIds: ['INBOX'],
          topicName: topicName,
          labelFilterBehavior: 'INCLUDE',
        },
      });

      this.watchData = {
        historyId: response.data.historyId || '',
        expiration: response.data.expiration || '',
      };

      const expirationDate = new Date(parseInt(this.watchData.expiration));
      console.log('✅ Gmail Watch: Successfully set up push notifications');
      console.log('📅 Expiration:', expirationDate.toLocaleString());
      console.log('🆔 History ID:', this.watchData.historyId);

      return this.watchData;
    } catch (error) {
      console.error('❌ Gmail Watch: Error setting up watch:', error);
      if (error instanceof Error) {
        console.error('Error details:', error.message);
      }
      return null;
    }
  }

  /**
   * Renew the Gmail watch
   */
  async renewWatch(): Promise<void> {
    console.log('🔄 Gmail Watch: Renewing watch...');
    await this.setupWatch();
  }

  /**
   * Start automatic watch renewal (every 3 days)
   */
  startAutoRenewal(): void {
    if (this.watchRenewalInterval) {
      console.log('⚠️ Gmail Watch: Auto-renewal already running');
      return;
    }

    // Renew every 3 days (in milliseconds)
    const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

    this.watchRenewalInterval = setInterval(async () => {
      await this.renewWatch();
    }, THREE_DAYS_MS);

    console.log('✅ Gmail Watch: Auto-renewal scheduled (every 3 days)');
  }

  /**
   * Stop automatic watch renewal
   */
  stopAutoRenewal(): void {
    if (this.watchRenewalInterval) {
      clearInterval(this.watchRenewalInterval);
      this.watchRenewalInterval = null;
      console.log('🛑 Gmail Watch: Auto-renewal stopped');
    }
  }

  /**
   * Get current watch data
   */
  getWatchData(): WatchResponse | null {
    return this.watchData;
  }

  /**
   * Process new emails since last historyId
   */
  async processNewEmails(historyId: string): Promise<void> {
    try {
      const gmail = await googleCloudOAuth.getGmailClient();

      console.log('📧 Gmail Watch: Fetching history since', historyId);

      const historyResponse = await gmail.users.history.list({
        userId: 'me',
        startHistoryId: historyId,
        historyTypes: ['messageAdded'],
      });

      const history = historyResponse.data.history;
      if (!history || history.length === 0) {
        console.log('📧 Gmail Watch: No new messages in history');
        return;
      }

      console.log(`📧 Gmail Watch: Found ${history.length} history record(s)`);

      // Process each history record
      for (const record of history) {
        if (record.messagesAdded && record.messagesAdded.length > 0) {
          console.log(`📧 Gmail Watch: Processing ${record.messagesAdded.length} new message(s)`);
          
          for (const added of record.messagesAdded) {
            const messageId = added.message?.id;
            if (messageId) {
              await this.processMessage(messageId);
            }
          }
        }
      }

      // Update stored historyId
      if (historyResponse.data.historyId) {
        if (this.watchData) {
          this.watchData.historyId = historyResponse.data.historyId;
        }
      }
    } catch (error) {
      console.error('❌ Gmail Watch: Error processing new emails:', error);
    }
  }

  /**
   * Process a single message
   */
  private async processMessage(messageId: string): Promise<void> {
    try {
      const gmail = await googleCloudOAuth.getGmailClient();

      // Get full message with attachments
      const message = await gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full',
      });

      const headers = message.data.payload?.headers || [];
      const fromHeader = headers.find(h => h.name?.toLowerCase() === 'from');
      const subjectHeader = headers.find(h => h.name?.toLowerCase() === 'subject');

      const fromEmail = this.extractEmail(fromHeader?.value || '');
      const subject = subjectHeader?.value || 'No Subject';

      console.log(`📧 Processing email from: ${fromEmail}, subject: ${subject}`);

      // Import the email import handler and process
      const { handleEmailImportFromGmail } = await import('./email-import-handler');
      await handleEmailImportFromGmail(message.data, fromEmail, subject);

      // Mark as read
      await gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['UNREAD'],
        },
      });

      console.log(`✅ Email ${messageId} processed and marked as read`);
    } catch (error) {
      console.error(`❌ Error processing message ${messageId}:`, error);
    }
  }

  private extractEmail(fromString: string): string {
    const match = fromString.match(/<(.+?)>/);
    return match ? match[1].toLowerCase() : fromString.toLowerCase();
  }
}

// Singleton instance
export const gmailWatchService = new GmailWatchService();
