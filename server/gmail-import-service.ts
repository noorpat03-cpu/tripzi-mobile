// import { getUncachableGmailClient } from './gmail-connector'; // Replit connector - limited scopes
import { googleCloudOAuth } from './google-cloud-oauth'; // Custom OAuth - full gmail.readonly scope
import { handleEmailImport } from './email-import-handler';
import { db } from './db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';

interface ProcessedEmail {
  messageId: string;
  from: string;
  subject: string;
  attachments: Array<{
    filename: string;
    data: Buffer;
    mimeType: string;
  }>;
}

export class GmailImportService {
  private lastCheckTime: string | null = null;
  private processedMessageIds = new Set<string>();

  async checkForNewEmails(): Promise<void> {
    try {
      console.log('📧 [Gmail Import] Checking for new emails...');
      
      const gmail = await googleCloudOAuth.getGmailClient();
      
      // Build query to find unread messages
      let query = 'is:unread';
      if (this.lastCheckTime) {
        query += ` after:${this.lastCheckTime}`;
      }

      // List messages
      const listResponse = await gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: 50,
      });

      const messages = listResponse.data.messages || [];
      
      if (messages.length === 0) {
        console.log('📧 [Gmail Import] No new emails found');
        return;
      }

      console.log(`📧 [Gmail Import] Found ${messages.length} new email(s)`);

      // Process each message
      for (const message of messages) {
        if (!message.id || this.processedMessageIds.has(message.id)) {
          continue;
        }

        try {
          await this.processMessage(gmail, message.id);
          this.processedMessageIds.add(message.id);
        } catch (error) {
          console.error(`❌ [Gmail Import] Error processing message ${message.id}:`, error);
        }
      }

      // Update last check time
      this.lastCheckTime = Math.floor(Date.now() / 1000).toString();
      
    } catch (error) {
      console.error('❌ [Gmail Import] Error checking emails:', error);
      throw error;
    }
  }

  private async processMessage(gmail: any, messageId: string): Promise<void> {
    try {
      // Get full message with attachments
      const messageResponse = await gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full',
      });

      const message = messageResponse.data;
      
      // Extract email metadata
      const headers = message.payload?.headers || [];
      const fromHeader = headers.find((h: any) => h.name.toLowerCase() === 'from');
      const subjectHeader = headers.find((h: any) => h.name.toLowerCase() === 'subject');
      
      const fromEmail = this.extractEmail(fromHeader?.value || '');
      const subject = subjectHeader?.value || 'No Subject';

      console.log(`📧 [Gmail Import] Processing email from: ${fromEmail}, subject: ${subject}`);

      // Validate sender is a registered user
      const user = await db.select().from(users).where(eq(users.email, fromEmail)).limit(1);
      
      if (!user || user.length === 0) {
        console.log(`⚠️ [Gmail Import] Email from ${fromEmail} - sender not registered, skipping`);
        await this.markAsRead(gmail, messageId);
        return;
      }

      // Extract attachments
      const attachments = await this.extractAttachments(gmail, messageId, message.payload);

      if (attachments.length === 0) {
        console.log(`⚠️ [Gmail Import] No .ics/.txt attachments found in email from ${fromEmail}`);
        await this.markAsRead(gmail, messageId);
        return;
      }

      // Process each attachment through email import handler
      for (const attachment of attachments) {
        try {
          console.log(`📎 [Gmail Import] Processing attachment: ${attachment.filename}`);
          
          await handleEmailImport({
            from: fromEmail,
            subject: subject,
            attachments: [{
              filename: attachment.filename,
              content: attachment.data,
              contentType: attachment.mimeType,
            }],
          });
          
          console.log(`✅ [Gmail Import] Successfully processed ${attachment.filename}`);
        } catch (error) {
          console.error(`❌ [Gmail Import] Error processing attachment ${attachment.filename}:`, error);
        }
      }

      // Mark as read after processing
      await this.markAsRead(gmail, messageId);
      
    } catch (error) {
      console.error(`❌ [Gmail Import] Error processing message:`, error);
      throw error;
    }
  }

  private async extractAttachments(gmail: any, messageId: string, payload: any): Promise<Array<{
    filename: string;
    data: Buffer;
    mimeType: string;
  }>> {
    const attachments: Array<{ filename: string; data: Buffer; mimeType: string }> = [];

    const processPart = async (part: any) => {
      // Check if this part has an attachment
      if (part.filename && part.body?.attachmentId) {
        const filename = part.filename.toLowerCase();
        
        // Only process .ics and .txt files
        if (filename.endsWith('.ics') || filename.endsWith('.txt')) {
          try {
            const attachmentResponse = await gmail.users.messages.attachments.get({
              userId: 'me',
              messageId: messageId,
              id: part.body.attachmentId,
            });

            const data = Buffer.from(attachmentResponse.data.data || '', 'base64');
            
            attachments.push({
              filename: part.filename,
              data: data,
              mimeType: part.mimeType || 'text/calendar',
            });
          } catch (error) {
            console.error(`❌ Error downloading attachment ${part.filename}:`, error);
          }
        }
      }

      // Recursively process nested parts
      if (part.parts && Array.isArray(part.parts)) {
        for (const subPart of part.parts) {
          await processPart(subPart);
        }
      }
    };

    await processPart(payload);
    
    return attachments;
  }

  private extractEmail(fromString: string): string {
    // Extract email from "Name <email@example.com>" format
    const match = fromString.match(/<(.+?)>/);
    return match ? match[1].toLowerCase() : fromString.toLowerCase();
  }

  private async markAsRead(gmail: any, messageId: string): Promise<void> {
    try {
      await gmail.users.messages.modify({
        userId: 'me',
        id: messageId,
        requestBody: {
          removeLabelIds: ['UNREAD'],
        },
      });
    } catch (error) {
      console.error(`❌ Error marking message as read:`, error);
    }
  }
}

// Singleton instance
export const gmailImportService = new GmailImportService();
