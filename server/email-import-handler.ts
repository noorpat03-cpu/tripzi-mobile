import { Request, Response } from 'express';
import { tripItImportService } from './tripit-import-service';
import { IncomingForm } from 'formidable';
import { db } from './db';
import { users, travelBookings, trips } from '../shared/schema';
import { eq, and } from 'drizzle-orm';
import { sendImportConfirmation, BookingDetail } from './resend-email-service';
import { AIEmailParser } from './ai-email-parser';
import { autoAssignBookingToTrip } from './auto-assignment';
import { storage } from './storage';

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
      const fromEmail = Array.isArray(fields.from) ? fields.from[0] : fields.from || '';
      console.log('From:', fromEmail);
      console.log('Subject:', fields.subject);

      // Extract sender email and authenticate
      const senderEmail = extractEmailAddress(fromEmail.toString());
      console.log('Sender email:', senderEmail);

      // Check if sender is registered in Tripzi
      const user = await db.select()
        .from(users)
        .where(eq(users.email, senderEmail))
        .limit(1);

      if (!user || user.length === 0) {
        console.log(`⚠️ Unauthorized: ${senderEmail} is not registered with Tripzi`);
        return res.status(200).json({ 
          message: `Email ${senderEmail} is not registered with Tripzi. Please sign up first at tripzi.app` 
        });
      }

      const userId = user[0].id;
      console.log(`✅ Authenticated user: ${userId}`);

      // Look for .ics or .txt attachments (TripIt exports can be .txt)
      let icsContent: string | null = null;
      const attachmentCount = parseInt(Array.isArray(fields.attachments) ? fields.attachments[0] : fields.attachments || '0');

      for (let i = 1; i <= attachmentCount; i++) {
        const filenameKey = `attachment${i}` as keyof typeof fields;
        const contentKey = `attachment${i}_content` as keyof typeof fields;
        
        const filename = Array.isArray(fields[filenameKey]) ? fields[filenameKey][0] : fields[filenameKey];
        
        // Accept both .ics and .txt files
        if (filename && (filename.toString().endsWith('.ics') || filename.toString().endsWith('.txt'))) {
          // Get attachment content (base64 encoded)
          const content = Array.isArray(fields[contentKey]) ? fields[contentKey][0] : fields[contentKey];
          if (content) {
            icsContent = Buffer.from(content.toString(), 'base64').toString('utf-8');
            console.log(`✅ Found attachment: ${filename}`);
            break;
          }
        }
      }

      if (!icsContent) {
        console.log('⚠️ No .ics or .txt attachment found');
        return res.status(200).json({ 
          message: 'No iCalendar attachment found. Please attach a .ics or .txt file with your TripIt data.' 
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

      // Send confirmation email
      if (result.success) {
        const duplicatesSkipped = result.errors.find(e => e.includes('Skipped'))
          ? parseInt(result.errors.find(e => e.includes('Skipped'))?.match(/\d+/)?.[0] || '0')
          : 0;
        
        await sendImportConfirmation(
          senderEmail,
          result.tripsCreated,
          result.bookingsCreated,
          duplicatesSkipped
        ).catch(err => console.error('Failed to send confirmation email:', err));
      }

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

function extractEmailAddress(fromField: string): string {
  // Extract email from formats like:
  // "Noor Patel <noorpat01@gmail.com>" or "noorpat01@gmail.com"
  const emailMatch = fromField.match(/<(.+?)>/) || fromField.match(/([^\s<>]+@[^\s<>]+)/);
  return emailMatch ? emailMatch[1] : fromField.trim();
}

/**
 * Handle email import from Gmail API message format
 * @param connectedGmailEmail - The authenticated Gmail email (from users.getProfile)
 * @returns Number of bookings created (used to determine if email should be marked as read)
 */
export async function handleEmailImportFromGmail(
  message: any,
  fromEmail: string,
  subject: string,
  emailBody: string | null = null,
  connectedGmailEmail?: string
): Promise<{ bookingsCreated: number }> {
  try {
    console.log('📧 Processing Gmail API message');
    console.log('From:', fromEmail);
    console.log('Subject:', subject);

    // Check if this is an UptimeRobot alert email
    const { uptimeRobotHandler } = await import('./uptime-robot-handler');
    const uptimeAlert = uptimeRobotHandler.parseAlert(subject, fromEmail);
    
    if (uptimeAlert) {
      console.log('🔔 [UptimeRobot] Detected monitoring alert, routing to self-healing system');
      // Pass Gmail message ID to prevent duplicate processing
      const gmailMessageId = message?.id || undefined;
      await uptimeRobotHandler.handleAlert(uptimeAlert, gmailMessageId);
      return { bookingsCreated: 0 }; // Don't process as travel booking
    }

    // Find the user who connected their Gmail account
    let user = null;
    
    if (connectedGmailEmail) {
      // Look up user by their connected Gmail email
      const userResult = await db.select()
        .from(users)
        .where(eq(users.connectedGmailEmail, connectedGmailEmail))
        .limit(1);
      
      if (userResult.length > 0) {
        user = userResult[0];
        console.log(`✅ Found user by connected Gmail: ${user.id} (${user.email})`);
      }
    }
    
    if (!user) {
      console.log(`⚠️ No user found with connected Gmail: ${connectedGmailEmail}`);
      return { bookingsCreated: 0 };
    }

    const userId = user.id;
    const userEmail = user.email;
    console.log(`✅ Processing email for user: ${userId} (${userEmail})`);

    // Extract attachments from Gmail message
    const attachments = await extractGmailAttachments(message);

    // Try processing attachments first
    if (attachments.length > 0) {
      console.log(`📎 Found ${attachments.length} attachment(s)`);
      
      for (const attachment of attachments) {
        console.log(`📎 Processing attachment: ${attachment.filename}`);

        const bookings = await tripItImportService.parseICalFile(attachment.content);

        if (bookings.length === 0) {
          console.log('⚠️ No bookings found in attachment');
          continue;
        }

        const result = await tripItImportService.importToDatabase(userId, bookings);

        console.log(`✅ Import complete: ${result.tripsCreated} trips, ${result.bookingsCreated} bookings`);

        // Send confirmation email to USER (not booking sender)
        if (result.success && userEmail) {
          const duplicatesSkipped = result.errors.find(e => e.includes('Skipped'))
            ? parseInt(result.errors.find(e => e.includes('Skipped'))?.match(/\d+/)?.[0] || '0')
            : 0;

          await sendImportConfirmation(
            userEmail, // FIX: Send to user's email, not booking sender's email
            result.tripsCreated,
            result.bookingsCreated,
            duplicatesSkipped
          ).catch(err => console.error('Failed to send confirmation email:', err));
        }
      }
    } else if (emailBody) {
      // No attachments - use AI to parse email body for booking confirmations
      console.log(`📧 No attachments found, using AI to parse email body`);
      
      try {
        // Use Claude AI to intelligently extract booking details
        const aiBookings = await AIEmailParser.parseBookingEmail(emailBody, subject);
        
        if (aiBookings.length === 0) {
          console.log('⚠️ AI could not extract any bookings from email');
          return { bookingsCreated: 0 };
        }
        
        console.log(`✅ AI extracted ${aiBookings.length} booking(s)`);
        
        // Convert AI-parsed bookings to database format and insert
        let totalInserted = 0;
        let assignedTripId: number | null = null;
        let assignedTripName: string | null = null;
        const insertedBookingDetails: BookingDetail[] = [];
        
        // Track which confirmation numbers have had expenses created (avoid double-counting multi-leg flights)
        const expenseCreatedForConfirmation = new Set<string>();
        
        // Track which confirmation numbers have been assigned to which trip (multi-leg flights stay together)
        const tripIdForConfirmation = new Map<string, number>();
        
        for (const aiBooking of aiBookings) {
          const dbBookings = AIEmailParser.convertToDBFormat(aiBooking, userId);
          
          // Log multi-leg flight detection
          if (aiBooking.type === 'flight' && aiBooking.flights) {
            console.log(`✈️ [Multi-leg] AI extracted ${aiBooking.flights.length} flight segment(s) for confirmation ${aiBooking.confirmationNumber}:`);
            aiBooking.flights.forEach((f, i) => {
              console.log(`   Leg ${i + 1}: ${f.departureAirport} → ${f.arrivalAirport} (${f.flightNumber}) on ${f.departureDate}`);
            });
          }
          console.log(`📋 [DB Format] Converting to ${dbBookings.length} database booking(s)`);
          
          // Check if any existing booking with this confirmation already has a trip assignment
          const confirmationNumber = aiBooking.confirmationNumber;
          if (confirmationNumber && !tripIdForConfirmation.has(confirmationNumber)) {
            const existingWithTrip = await db.select({ tripId: travelBookings.tripId })
              .from(travelBookings)
              .where(
                and(
                  eq(travelBookings.confirmationNumber, confirmationNumber),
                  eq(travelBookings.userId, userId)
                )
              )
              .limit(1);
            
            if (existingWithTrip.length > 0 && existingWithTrip[0].tripId) {
              tripIdForConfirmation.set(confirmationNumber, existingWithTrip[0].tripId);
              console.log(`🔗 [Multi-leg] Found existing trip ${existingWithTrip[0].tripId} for confirmation ${confirmationNumber}`);
            }
          }
          
          for (const dbBooking of dbBookings) {
            console.log(`🔍 [Processing] ${dbBooking.type}: "${dbBooking.title}" (${dbBooking.confirmationNumber}) on ${dbBooking.startDate}`);
            
            try {
              // ROBUST DUPLICATE DETECTION
              // For flights: Check by confirmation, date, and flight number (to distinguish multi-leg flights)
              // For other booking types: Check by confirmation and date
              const existingBookings = await db.select()
                .from(travelBookings)
                .where(
                  and(
                    eq(travelBookings.confirmationNumber, dbBooking.confirmationNumber),
                    eq(travelBookings.startDate, dbBooking.startDate),
                    eq(travelBookings.userId, userId)
                  )
                );
              
              // For flights, check if any existing booking has the same flight number
              // This handles slight title variations like "MS81" vs "MS 81"
              let isDuplicate = false;
              if (dbBooking.type === 'flight') {
                const newFlightNumber = (dbBooking.details as any)?.flightNumber || 
                  dbBooking.title?.match(/\b([A-Z]{2}\s?\d+)\b/)?.[1]?.replace(/\s/g, '') || '';
                
                for (const existing of existingBookings) {
                  const existingFlightNumber = (existing.details as any)?.flightNumber || 
                    existing.title?.match(/\b([A-Z]{2}\s?\d+)\b/)?.[1]?.replace(/\s/g, '') || '';
                  
                  if (newFlightNumber && existingFlightNumber && 
                      newFlightNumber.replace(/\s/g, '') === existingFlightNumber.replace(/\s/g, '')) {
                    isDuplicate = true;
                    console.log(`⚠️ Duplicate flight skipped: ${dbBooking.confirmationNumber} - ${newFlightNumber} on ${dbBooking.startDate} (existing: ${existing.id})`);
                    break;
                  }
                }
              } else {
                // For non-flights, any match on confirmation + date is a duplicate
                if (existingBookings.length > 0) {
                  isDuplicate = true;
                  console.log(`⚠️ Duplicate booking skipped: ${dbBooking.confirmationNumber} - ${dbBooking.title} on ${dbBooking.startDate}`);
                }
              }
              
              if (isDuplicate) {
                continue;
              }
              console.log(`✅ [New Booking] Will insert: ${dbBooking.title}`);
              
              // MULTI-LEG FLIGHT HANDLING: Force all legs to the same trip
              const bookingConfirmation = dbBooking.confirmationNumber || '';
              const forcedTripId = tripIdForConfirmation.get(bookingConfirmation);
              
              if (forcedTripId) {
                // Force this leg to the same trip as previous legs
                dbBooking.tripId = forcedTripId;
                console.log(`🔗 [Multi-leg] Forcing ${dbBooking.title} to trip ${forcedTripId} (same confirmation)`);
              } else {
                // First leg - use auto-assignment
                await autoAssignBookingToTrip(userId, dbBooking, storage);
                
                // Track this trip for subsequent legs with the same confirmation
                if (dbBooking.tripId && bookingConfirmation) {
                  tripIdForConfirmation.set(bookingConfirmation, dbBooking.tripId);
                  console.log(`🔗 [Multi-leg] First leg assigned to trip ${dbBooking.tripId}, tracking for confirmation ${bookingConfirmation}`);
                }
              }
              
              // Track the assigned trip for the confirmation email
              if (dbBooking.tripId && !assignedTripId) {
                assignedTripId = dbBooking.tripId;
                // Fetch trip name
                const tripResult = await db.select({ name: trips.name })
                  .from(trips)
                  .where(eq(trips.id, dbBooking.tripId))
                  .limit(1);
                if (tripResult.length > 0) {
                  assignedTripName = tripResult[0].name;
                }
              }
              
              // Insert the booking (with tripId if auto-assigned)
              const [insertedBooking] = await db.insert(travelBookings).values(dbBooking).returning();
              totalInserted++;
              
              // Build booking detail for confirmation email
              const details = insertedBooking.details as any;
              insertedBookingDetails.push({
                type: insertedBooking.type as BookingDetail['type'],
                title: insertedBooking.title,
                confirmationNumber: insertedBooking.confirmationNumber || 'N/A',
                startDate: insertedBooking.startDate || '',
                endDate: insertedBooking.endDate || undefined,
                location: insertedBooking.location || undefined,
                travelers: details?.travelers?.length || undefined,
                totalCost: aiBooking.totalCost || details?.totalCost || undefined,
                currency: aiBooking.currency || details?.currency || undefined,
              });
              
              console.log(`✅ Inserted ${dbBooking.type} booking: ${dbBooking.confirmationNumber}`);
              
              // Auto-initialize flight tracking for flight bookings
              if (insertedBooking.type === 'flight' && insertedBooking.id) {
                try {
                  const { initializeFlightTrackingForBooking } = await import('./initialize-flight-tracking');
                  await initializeFlightTrackingForBooking(insertedBooking.id);
                  console.log(`✅ Auto-initialized flight tracking for booking ${insertedBooking.id}`);
                } catch (trackingError) {
                  console.error(`⚠️ Failed to initialize tracking for flight ${insertedBooking.id}:`, trackingError);
                }
              }
              
              // Auto-create expense if booking has cost data
              // Only create ONE expense per confirmation number (avoid double-counting multi-leg flights)
              const confirmationKey = insertedBooking.confirmationNumber || String(insertedBooking.id);
              if (!expenseCreatedForConfirmation.has(confirmationKey)) {
                try {
                  const { createExpenseFromBooking } = await import('./ai-email-parser');
                  await createExpenseFromBooking(insertedBooking, userId, storage);
                  expenseCreatedForConfirmation.add(confirmationKey);
                } catch (expenseError) {
                  console.error(`⚠️ Failed to create expense for booking ${insertedBooking.id}:`, expenseError);
                }
              } else {
                console.log(`📋 [Expense] Skipping expense for ${insertedBooking.title} - already created for confirmation ${confirmationKey}`);
              }
            } catch (insertError) {
              console.error(`❌ Failed to insert booking ${dbBooking.confirmationNumber}:`, insertError);
            }
          }
        }
        
        console.log(`✅ Successfully imported ${totalInserted} bookings from AI-parsed email`);
        
        // Send confirmation email to USER with trip and booking details
        if (totalInserted > 0 && userEmail) {
          await sendImportConfirmation(
            userEmail,
            aiBookings.length, // trips created
            totalInserted, // bookings created
            0, // duplicates skipped
            assignedTripName || undefined, // trip name if assigned
            insertedBookingDetails // booking details
          ).catch(err => console.error('Failed to send confirmation email:', err));
          console.log(`📧 Confirmation email sent to ${userEmail}`);
        }
        
        return { bookingsCreated: totalInserted };
        
      } catch (aiError) {
        console.error('❌ AI parsing failed:', aiError);
        console.log('⚠️ Could not parse email - please attach .ics or .txt file');
        return { bookingsCreated: 0 };
      }
      
    } else {
      console.log('⚠️ No .ics/.txt attachments or parseable email body found');
    }
    
    return { bookingsCreated: 0 };
  } catch (error) {
    console.error('Error handling Gmail import:', error);
    throw error;
  }
}

/**
 * Extract .ics and .txt attachments from Gmail message
 */
async function extractGmailAttachments(message: any): Promise<Array<{ filename: string; content: string }>> {
  const attachments: Array<{ filename: string; content: string }> = [];

  async function processPart(part: any) {
    if (part.filename && part.body) {
      const filename = part.filename.toLowerCase();

      // Only process .ics and .txt files
      if (filename.endsWith('.ics') || filename.endsWith('.txt')) {
        let content = '';

        if (part.body.data) {
          // Inline attachment
          content = Buffer.from(part.body.data, 'base64').toString('utf-8');
        } else if (part.body.attachmentId) {
          // Need to fetch attachment separately
          const { googleCloudOAuth } = await import('./google-cloud-oauth');
          const gmail = await googleCloudOAuth.getGmailClient();
          
          const attachmentResponse = await gmail.users.messages.attachments.get({
            userId: 'me',
            messageId: message.id,
            id: part.body.attachmentId,
          });

          content = Buffer.from(attachmentResponse.data.data || '', 'base64').toString('utf-8');
        }

        if (content) {
          attachments.push({
            filename: part.filename,
            content: content,
          });
        }
      }
    }

    // Recursively process nested parts
    if (part.parts && Array.isArray(part.parts)) {
      for (const subPart of part.parts) {
        await processPart(subPart);
      }
    }
  }

  if (message.payload) {
    await processPart(message.payload);
  }

  return attachments;
}
