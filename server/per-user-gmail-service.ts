import { db } from './db';
import { users } from '@shared/schema';
import { eq, isNotNull, and, lt } from 'drizzle-orm';
import { googleCloudOAuth } from './google-cloud-oauth';
import { handleEmailImportFromGmail } from './email-import-handler';

interface UserGmailConnection {
  id: string;
  email: string | null;
  connectedGmailEmail: string | null;
  gmailRefreshToken: string | null;
  gmailHistoryId: string | null;
  gmailWatchExpiration: Date | null;
  gmailWatchResourceId: string | null;
}

export class PerUserGmailService {
  private static processedMessageIds = new Map<string, Set<string>>();

  /**
   * Clear the in-memory processed message cache
   * This allows reprocessing of previously processed emails
   */
  static clearCache(userId?: string): { cleared: number } {
    if (userId) {
      const count = this.processedMessageIds.get(userId)?.size || 0;
      this.processedMessageIds.delete(userId);
      console.log(`🧹 [Per-User Gmail] Cleared cache for user ${userId}: ${count} message IDs`);
      return { cleared: count };
    }
    
    let total = 0;
    this.processedMessageIds.forEach((set) => { total += set.size; });
    this.processedMessageIds.clear();
    console.log(`🧹 [Per-User Gmail] Cleared all cache: ${total} message IDs for all users`);
    return { cleared: total };
  }

  static async processUserEmails(userId: string): Promise<{ processed: number; skipped: number }> {
    try {
      console.log(`📧 [Per-User Gmail] Processing emails for user: ${userId}`);

      const [user] = await db.select({
        id: users.id,
        email: users.email,
        connectedGmailEmail: users.connectedGmailEmail,
        gmailRefreshToken: users.gmailRefreshToken,
        gmailHistoryId: users.gmailHistoryId,
      })
        .from(users)
        .where(eq(users.id, userId));

      if (!user?.gmailRefreshToken || !user?.connectedGmailEmail) {
        console.log(`📧 [Per-User Gmail] User ${userId} has no Gmail connected`);
        return { processed: 0, skipped: 0 };
      }

      const { gmail } = await googleCloudOAuth.getUserGmailClient(user.gmailRefreshToken);

      // Get current profile to fetch fresh historyId for incremental sync
      const profile = await gmail.users.getProfile({ userId: 'me' });
      const freshHistoryId = profile.data.historyId || '';

      const query = 'is:unread';
      const listResponse = await gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: 50,
      });

      const messages = listResponse.data.messages || [];

      if (messages.length === 0) {
        // Still update historyId even when no messages found
        await db.update(users)
          .set({ 
            gmailLastSyncAt: new Date(),
            gmailHistoryId: freshHistoryId,
          })
          .where(eq(users.id, userId));
        console.log(`📧 [Per-User Gmail] No unread emails for user ${userId}, historyId updated to ${freshHistoryId}`);
        return { processed: 0, skipped: 0 };
      }

      console.log(`📧 [Per-User Gmail] Found ${messages.length} unread email(s) for user ${userId}`);

      if (!this.processedMessageIds.has(userId)) {
        this.processedMessageIds.set(userId, new Set());
      }
      const userProcessedIds = this.processedMessageIds.get(userId)!;

      let processed = 0;
      let skipped = 0;

      for (const message of messages) {
        if (!message.id) continue;

        if (userProcessedIds.has(message.id)) {
          skipped++;
          continue;
        }

        try {
          await this.processMessage(gmail, message.id, userId, user.connectedGmailEmail);
          userProcessedIds.add(message.id);
          processed++;
        } catch (error) {
          console.error(`❌ [Per-User Gmail] Error processing message ${message.id}:`, error);
        }
      }

      // Always update historyId after full sync to enable incremental sync next time
      await db.update(users)
        .set({ 
          gmailLastSyncAt: new Date(),
          gmailHistoryId: freshHistoryId,
        })
        .where(eq(users.id, userId));

      console.log(`📧 [Per-User Gmail] User ${userId}: Processed ${processed}, skipped ${skipped}, historyId updated to ${freshHistoryId}`);
      return { processed, skipped };
    } catch (error) {
      console.error(`❌ [Per-User Gmail] Error processing emails for user ${userId}:`, error);
      throw error;
    }
  }

  static async processUserHistoryPush(
    gmailEmail: string,
    newHistoryId: string
  ): Promise<{ processed: number }> {
    let userId: string | undefined;
    
    try {
      console.log(`📧 [Gmail Push] Received push notification for: ${gmailEmail}, historyId: ${newHistoryId}`);

      const [user] = await db.select({
        id: users.id,
        email: users.email,
        connectedGmailEmail: users.connectedGmailEmail,
        gmailRefreshToken: users.gmailRefreshToken,
        gmailHistoryId: users.gmailHistoryId,
      })
        .from(users)
        .where(eq(users.connectedGmailEmail, gmailEmail));

      if (!user?.gmailRefreshToken) {
        console.log(`📧 [Gmail Push] No user found for Gmail: ${gmailEmail}`);
        return { processed: 0 };
      }

      userId = user.id;
      const startHistoryId = user.gmailHistoryId || '';

      if (!startHistoryId) {
        console.log(`📧 [Gmail Push] No historyId stored for user ${user.id}, doing full sync`);
        const result = await this.processUserEmails(user.id);
        return { processed: result.processed };
      }

      let messages: string[];
      let latestHistoryId: string;

      try {
        const historyResult = await googleCloudOAuth.getUserGmailHistory(
          user.gmailRefreshToken,
          startHistoryId
        );
        messages = historyResult.messages;
        latestHistoryId = historyResult.newHistoryId;
      } catch (historyError: any) {
        // Handle historyIdTooOld error - Gmail rejects the historyId if too old (>7 days)
        const errorMessage = historyError?.message?.toLowerCase() || '';
        const errorCode = historyError?.code || historyError?.response?.status;
        
        if (errorCode === 404 || errorMessage.includes('historyid') || errorMessage.includes('not found')) {
          console.log(`⚠️ [Gmail Push] HistoryId ${startHistoryId} is too old/invalid for user ${user.id}, doing full sync`);
          
          // Get fresh historyId from profile
          const { gmail } = await googleCloudOAuth.getUserGmailClient(user.gmailRefreshToken);
          const profile = await gmail.users.getProfile({ userId: 'me' });
          const freshHistoryId = profile.data.historyId || '';
          
          // Update the stored historyId
          await db.update(users)
            .set({ gmailHistoryId: freshHistoryId })
            .where(eq(users.id, user.id));
          
          // Do a full sync instead
          const result = await this.processUserEmails(user.id);
          return { processed: result.processed };
        }
        
        throw historyError; // Re-throw other errors
      }

      console.log(`📧 [Gmail Push] Found ${messages.length} new message(s) since historyId ${startHistoryId}`);

      if (messages.length === 0) {
        await db.update(users)
          .set({ gmailHistoryId: latestHistoryId })
          .where(eq(users.id, user.id));
        return { processed: 0 };
      }

      const { gmail } = await googleCloudOAuth.getUserGmailClient(user.gmailRefreshToken);

      let processed = 0;
      for (const messageId of messages) {
        try {
          await this.processMessage(gmail, messageId, user.id, user.connectedGmailEmail!);
          processed++;
        } catch (error) {
          console.error(`❌ [Gmail Push] Error processing message ${messageId}:`, error);
        }
      }

      await db.update(users)
        .set({
          gmailHistoryId: latestHistoryId,
          gmailLastSyncAt: new Date(),
        })
        .where(eq(users.id, user.id));

      console.log(`✅ [Gmail Push] Processed ${processed} new email(s) for user ${user.id}`);
      return { processed };
    } catch (error) {
      console.error(`❌ [Gmail Push] Error processing push for ${gmailEmail}:`, error);
      
      // If we have the userId and it's a general error, try a full sync as recovery
      if (userId) {
        console.log(`🔄 [Gmail Push] Attempting recovery full sync for user ${userId}`);
        try {
          const result = await this.processUserEmails(userId);
          return { processed: result.processed };
        } catch (recoveryError) {
          console.error(`❌ [Gmail Push] Recovery sync also failed:`, recoveryError);
        }
      }
      
      throw error;
    }
  }

  private static async processMessage(
    gmail: any,
    messageId: string,
    userId: string,
    connectedGmailEmail: string
  ): Promise<void> {
    try {
      const messageResponse = await gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full',
      });

      const message = messageResponse.data;

      const headers = message.payload?.headers || [];
      const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from');
      const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject');

      const fromEmail = this.extractEmail(fromHeader?.value || '');
      const subject = subjectHeader?.value || 'No Subject';

      console.log(`📧 [Per-User Gmail] Processing: ${subject} from ${fromEmail}`);

      let emailBody = this.extractEmailBody(message.payload);

      // Parameters: message, fromEmail, subject, emailBody, connectedGmailEmail
      const result = await handleEmailImportFromGmail(
        message,            // Full Gmail message object (for attachments)
        fromEmail,          // Sender's email
        subject,            // Email subject
        emailBody,          // Parsed email body text
        connectedGmailEmail // User's connected Gmail for lookup
      );
      
      // Mark email as read if bookings were created
      if (result.bookingsCreated > 0) {
        try {
          await gmail.users.messages.modify({
            userId: 'me',
            id: messageId,
            requestBody: {
              removeLabelIds: ['UNREAD'],
            },
          });
          console.log(`✅ [Per-User Gmail] Marked email as read: ${subject}`);
        } catch (markReadError) {
          console.error(`⚠️ [Per-User Gmail] Failed to mark email as read:`, markReadError);
          // Don't throw - marking as read is not critical
        }
      }
    } catch (error) {
      console.error(`❌ [Per-User Gmail] Error processing message ${messageId}:`, error);
      throw error;
    }
  }

  private static extractEmail(fromValue: string): string {
    const match = fromValue.match(/<([^>]+)>/);
    return match ? match[1] : fromValue.trim();
  }

  private static extractEmailBody(payload: any): string {
    if (!payload) return '';

    if (payload.body?.data) {
      try {
        return Buffer.from(payload.body.data, 'base64').toString('utf-8');
      } catch {
        return '';
      }
    }

    if (payload.parts) {
      for (const part of payload.parts) {
        if (part.mimeType === 'text/plain' && part.body?.data) {
          try {
            return Buffer.from(part.body.data, 'base64').toString('utf-8');
          } catch {
            continue;
          }
        }
      }

      for (const part of payload.parts) {
        if (part.mimeType === 'text/html' && part.body?.data) {
          try {
            return Buffer.from(part.body.data, 'base64').toString('utf-8');
          } catch {
            continue;
          }
        }
      }

      for (const part of payload.parts) {
        if (part.mimeType?.startsWith('multipart/')) {
          const nestedContent = this.extractEmailBody(part);
          if (nestedContent) return nestedContent;
        }
      }
    }

    return '';
  }

  static async processAllUsersEmails(): Promise<{ totalProcessed: number; userCount: number }> {
    try {
      console.log('📧 [Per-User Gmail] Starting batch processing for all connected users...');

      const connectedUsers = await db.select({
        id: users.id,
        connectedGmailEmail: users.connectedGmailEmail,
      })
        .from(users)
        .where(isNotNull(users.gmailRefreshToken));

      console.log(`📧 [Per-User Gmail] Found ${connectedUsers.length} user(s) with Gmail connected`);

      let totalProcessed = 0;
      for (const user of connectedUsers) {
        try {
          const result = await this.processUserEmails(user.id);
          totalProcessed += result.processed;
        } catch (error) {
          console.error(`❌ [Per-User Gmail] Error processing user ${user.id}:`, error);
        }
      }

      console.log(`✅ [Per-User Gmail] Batch complete: ${totalProcessed} emails processed for ${connectedUsers.length} users`);
      return { totalProcessed, userCount: connectedUsers.length };
    } catch (error) {
      console.error('❌ [Per-User Gmail] Error in batch processing:', error);
      throw error;
    }
  }

  static async renewExpiringWatches(): Promise<{ renewed: number; failed: number }> {
    try {
      const expirationBuffer = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const expiringUsers = await db.select({
        id: users.id,
        connectedGmailEmail: users.connectedGmailEmail,
        gmailRefreshToken: users.gmailRefreshToken,
        gmailWatchExpiration: users.gmailWatchExpiration,
      })
        .from(users)
        .where(
          and(
            isNotNull(users.gmailRefreshToken),
            lt(users.gmailWatchExpiration, expirationBuffer)
          )
        );

      console.log(`📧 [Gmail Watch] Found ${expiringUsers.length} user(s) with expiring watches`);

      let renewed = 0;
      let failed = 0;

      for (const user of expiringUsers) {
        if (!user.gmailRefreshToken) continue;

        try {
          const watchResult = await googleCloudOAuth.setupUserGmailWatch(user.gmailRefreshToken);

          await db.update(users)
            .set({
              gmailWatchExpiration: watchResult.expiration,
              gmailWatchResourceId: watchResult.resourceId,
              gmailHistoryId: watchResult.historyId,
            })
            .where(eq(users.id, user.id));

          console.log(`✅ [Gmail Watch] Renewed watch for user ${user.id}, expires: ${watchResult.expiration.toISOString()}`);
          renewed++;
        } catch (error) {
          console.error(`❌ [Gmail Watch] Failed to renew watch for user ${user.id}:`, error);
          failed++;
        }
      }

      console.log(`📧 [Gmail Watch] Renewal complete: ${renewed} renewed, ${failed} failed`);
      return { renewed, failed };
    } catch (error) {
      console.error('❌ [Gmail Watch] Error renewing watches:', error);
      throw error;
    }
  }
}
