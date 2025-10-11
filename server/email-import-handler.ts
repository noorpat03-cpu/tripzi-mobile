import { Request, Response } from 'express';
import { tripItImportService } from './tripit-import-service';
import { IncomingForm } from 'formidable';

interface SendGridInboundEmail {
  to: string;
  from: string;
  subject: string;
  text: string;
  html: string;
  attachments?: string; // Number of attachments
  attachment1?: string; // Attachment filename
  attachment1_content_type?: string;
  attachment1_content?: string; // Base64 encoded
}

export async function handleEmailImport(req: Request, res: Response) {
  try {
    // Parse multipart form data from SendGrid
    const form = new IncomingForm({ multiples: true });
    
    form.parse(req, async (err, fields, files) => {
      if (err) {
        console.error('Error parsing email:', err);
        return res.status(400).json({ error: 'Failed to parse email' });
      }

      console.log('📧 Received email import request');
      console.log('From:', fields.from);
      console.log('Subject:', fields.subject);

      // Extract user ID from 'to' email (e.g., user123@trips.tripzi.com)
      const toEmail = Array.isArray(fields.to) ? fields.to[0] : fields.to || '';
      const userId = extractUserIdFromEmail(toEmail) || 'anonymous';

      // Look for .ics attachments
      let icsContent: string | null = null;
      const attachmentCount = parseInt(Array.isArray(fields.attachments) ? fields.attachments[0] : fields.attachments || '0');

      for (let i = 1; i <= attachmentCount; i++) {
        const filenameKey = `attachment${i}` as keyof typeof fields;
        const contentKey = `attachment${i}_content` as keyof typeof fields;
        
        const filename = Array.isArray(fields[filenameKey]) ? fields[filenameKey][0] : fields[filenameKey];
        
        if (filename && filename.toString().endsWith('.ics')) {
          // Get attachment content (base64 encoded)
          const content = Array.isArray(fields[contentKey]) ? fields[contentKey][0] : fields[contentKey];
          if (content) {
            icsContent = Buffer.from(content.toString(), 'base64').toString('utf-8');
            console.log(`✅ Found .ics attachment: ${filename}`);
            break;
          }
        }
      }

      if (!icsContent) {
        console.log('⚠️ No .ics attachment found');
        return res.status(200).json({ 
          message: 'No iCalendar attachment found. Please attach a .ics file.' 
        });
      }

      // Parse and import
      const bookings = await tripItImportService.parseICalFile(icsContent);
      
      if (bookings.length === 0) {
        console.log('⚠️ No bookings found in .ics file');
        return res.status(200).json({ 
          message: 'No bookings found in the attached file' 
        });
      }

      const result = await tripItImportService.importToDatabase(userId, bookings);

      console.log(`✅ Email import complete: ${result.tripsCreated} trips, ${result.bookingsCreated} bookings`);

      // Send confirmation email (optional)
      // TODO: Send confirmation email to user

      res.status(200).json({
        success: true,
        message: `Successfully imported ${result.tripsCreated} trips with ${result.bookingsCreated} bookings`,
        result
      });
    });
  } catch (error) {
    console.error('Error handling email import:', error);
    res.status(500).json({ error: 'Failed to import from email' });
  }
}

function extractUserIdFromEmail(email: string): string | null {
  // Extract user ID from email like: user123@trips.tripzi.com
  // For now, just use the part before @
  const match = email.match(/^([^@]+)@/);
  return match ? match[1] : null;
}
