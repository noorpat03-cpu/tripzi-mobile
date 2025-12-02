// import { getUncachableGmailClient } from './gmail-connector'; // Replit connector - limited scopes
import { googleCloudOAuth } from './google-cloud-oauth'; // Custom OAuth - full gmail.readonly scope
import { handleEmailImportFromGmail } from './email-import-handler';
import { db } from './db';
import { users } from '@shared/schema';
import { eq } from 'drizzle-orm';
import Tesseract from 'tesseract.js';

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
      
      // Get the authenticated Gmail user's email address
      const profile = await gmail.users.getProfile({ userId: 'me' });
      const connectedGmailEmail = profile.data.emailAddress;
      console.log(`📧 [Gmail Import] Connected Gmail account: ${connectedGmailEmail}`);
      
      // Query ALL unread messages (removed after:lastCheckTime filter)
      // This ensures we catch older unread booking emails that might have been missed
      // Deduplication is handled by processedMessageIds set
      const query = 'is:unread';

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

      console.log(`📧 [Gmail Import] Found ${messages.length} unread email(s)`);

      // Process each message (skip already-processed ones via in-memory set)
      let processed = 0;
      let skipped = 0;
      for (const message of messages) {
        if (!message.id) continue;
        
        if (this.processedMessageIds.has(message.id)) {
          skipped++;
          continue;
        }

        try {
          await this.processMessage(gmail, message.id, connectedGmailEmail);
          this.processedMessageIds.add(message.id);
          processed++;
        } catch (error) {
          console.error(`❌ [Gmail Import] Error processing message ${message.id}:`, error);
        }
      }
      
      console.log(`📧 [Gmail Import] Processed ${processed}, skipped ${skipped} already-seen emails`);
      
    } catch (error) {
      console.error('❌ [Gmail Import] Error checking emails:', error);
      throw error;
    }
  }

  private async processMessage(gmail: any, messageId: string, connectedGmailEmail?: string): Promise<void> {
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

      // Extract attachments
      const attachments = await this.extractAttachments(gmail, messageId, message.payload);

      // Extract email body for parsing (in case there are no attachments)
      let emailBody = this.extractEmailBody(message.payload);
      
      // Extract text from image attachments using OCR
      const imageAttachments = await this.extractImageAttachments(gmail, messageId, message.payload);
      if (imageAttachments.length > 0) {
        console.log(`📷 [Gmail Import] Found ${imageAttachments.length} image attachment(s), running OCR...`);
        const ocrTexts = await this.extractTextFromImages(imageAttachments);
        
        if (ocrTexts.length > 0) {
          // Append OCR text to email body
          const combinedOcrText = ocrTexts.join('\n\n---\n\n');
          emailBody = emailBody ? `${emailBody}\n\n=== TEXT FROM IMAGES ===\n${combinedOcrText}` : combinedOcrText;
          console.log(`✅ [Gmail Import] Successfully extracted text from ${ocrTexts.length} image(s)`);
        }
      }
      
      // Call the Gmail-specific import handler with the connected Gmail email
      // This ensures bookings are assigned to the correct user (who connected their Gmail)
      await handleEmailImportFromGmail(
        message,
        fromEmail,
        subject,
        emailBody,
        connectedGmailEmail
      );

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

  private async extractImageAttachments(gmail: any, messageId: string, payload: any): Promise<Array<{
    filename: string;
    data: Buffer;
    mimeType: string;
  }>> {
    const imageAttachments: Array<{ filename: string; data: Buffer; mimeType: string }> = [];

    const processPart = async (part: any) => {
      // Check if this part has an attachment
      if (part.filename && part.body?.attachmentId) {
        const filename = part.filename.toLowerCase();
        
        // Process image files (PNG, JPG, JPEG, GIF, BMP, TIFF)
        if (filename.match(/\.(png|jpg|jpeg|gif|bmp|tiff?)$/i)) {
          try {
            const attachmentResponse = await gmail.users.messages.attachments.get({
              userId: 'me',
              messageId: messageId,
              id: part.body.attachmentId,
            });

            const data = Buffer.from(attachmentResponse.data.data || '', 'base64');
            
            imageAttachments.push({
              filename: part.filename,
              data: data,
              mimeType: part.mimeType || 'image/png',
            });
          } catch (error) {
            console.error(`❌ Error downloading image attachment ${part.filename}:`, error);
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
    
    return imageAttachments;
  }

  private async extractTextFromImages(imageAttachments: Array<{ filename: string; data: Buffer; mimeType: string }>): Promise<string[]> {
    const ocrTexts: string[] = [];

    for (const image of imageAttachments) {
      try {
        console.log(`🔍 [OCR] Processing image: ${image.filename}`);
        
        // Run Tesseract OCR on the image
        const result = await Tesseract.recognize(image.data, 'eng', {
          logger: () => {}, // Suppress verbose logging
        });

        const extractedText = result.data.text.trim();
        
        if (extractedText) {
          console.log(`✅ [OCR] Extracted ${extractedText.length} characters from ${image.filename}`);
          ocrTexts.push(`IMAGE: ${image.filename}\n${extractedText}`);
        } else {
          console.log(`⚠️ [OCR] No text found in ${image.filename}`);
        }
      } catch (error) {
        console.error(`❌ [OCR] Error processing ${image.filename}:`, error);
      }
    }

    return ocrTexts;
  }

  private extractEmail(fromString: string): string {
    // Extract email from "Name <email@example.com>" format
    const match = fromString.match(/<(.+?)>/);
    return match ? match[1].toLowerCase() : fromString.toLowerCase();
  }

  private extractEmailBody(payload: any): string | null {
    let body = '';

    const getBody = (part: any): void => {
      if (part.body?.data) {
        // Decode base64 body
        const decodedBody = Buffer.from(part.body.data, 'base64').toString('utf-8');
        
        // Prefer HTML content for better parsing, but accept plain text too
        if (part.mimeType === 'text/html' || part.mimeType === 'text/plain') {
          body = decodedBody;
        }
      }

      // Recursively process multipart messages
      if (part.parts && Array.isArray(part.parts)) {
        for (const subPart of part.parts) {
          getBody(subPart);
          if (body) break; // Stop after finding first valid body
        }
      }
    };

    getBody(payload);
    return body || null;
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
