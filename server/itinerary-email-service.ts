import { db } from './db';
import { tripJourneys, trips, travelBookings, users } from '@shared/schema';
import { eq, inArray } from 'drizzle-orm';
import { emailTemplateService } from './email-template-service';
import { sendItineraryEmail } from './resend-email-service';
import { generateItineraryPDF } from './pdf-generator';
import { generateCombinedICS } from './ics-generator';
import { checkJourneyAccess, checkTripAccess } from './location-authorization';

interface SendItineraryOptions {
  userId: string;
  userEmail: string;
  journeyId?: number;
  tripId?: number;
}

interface SendItineraryResult {
  success: boolean;
  message?: string;
  error?: string;
}

/**
 * Reusable service function for sending itinerary emails
 * Can be called from HTTP endpoints or directly from chat route
 */
export async function sendItineraryEmailService(
  options: SendItineraryOptions
): Promise<SendItineraryResult> {
  const { userId, userEmail, journeyId, tripId } = options;
  
  try {
    if (!journeyId && !tripId) {
      return {
        success: false,
        error: "Either journeyId or tripId is required"
      };
    }

    // Variables to collect trip data
    let journeyName: string;
    let startDate: string;
    let endDate: string;
    let cities: string[] = [];
    let bookings: any[] = [];
    let recipientName: string = userEmail.split('@')[0]; // Default name from email

    if (journeyId) {
      // Check access using proper helper (handles null userId and journey_members)
      const hasAccess = await checkJourneyAccess(journeyId, userId);
      if (!hasAccess) {
        return {
          success: false,
          error: "Journey not found or access denied"
        };
      }

      // Fetch journey data
      const journey = await db.query.tripJourneys.findFirst({
        where: eq(tripJourneys.id, journeyId)
      });

      if (!journey) {
        return {
          success: false,
          error: "Journey not found"
        };
      }

      journeyName = journey.name;
      startDate = journey.startDate || new Date().toISOString().split('T')[0];
      endDate = journey.endDate || new Date().toISOString().split('T')[0];

      // Fetch all trips in the journey
      const journeyTrips = await db.query.trips.findMany({
        where: eq(trips.journeyId, journeyId)
      });

      cities = journeyTrips.map(t => t.cityName || 'Unknown').filter(Boolean);

      // Fetch all bookings for trips in the journey
      const tripIds = journeyTrips.map(t => t.id);
      if (tripIds.length > 0) {
        bookings = await db.query.travelBookings.findMany({
          where: inArray(travelBookings.tripId, tripIds),
          orderBy: (travelBookings, { asc }) => [asc(travelBookings.startDate)]
        });
      }
    } else if (tripId) {
      // Check access using proper helper (handles null userId and journey members)
      const hasAccess = await checkTripAccess(tripId, userId);
      if (!hasAccess) {
        return {
          success: false,
          error: "Trip not found or access denied"
        };
      }

      // Fetch single trip data
      const trip = await db.query.trips.findFirst({
        where: eq(trips.id, tripId)
      });

      if (!trip) {
        return {
          success: false,
          error: "Trip not found"
        };
      }

      journeyName = trip.name;
      startDate = trip.startDate || new Date().toISOString().split('T')[0];
      endDate = trip.endDate || new Date().toISOString().split('T')[0];
      cities = trip.cityName ? [trip.cityName] : [];

      // Fetch bookings for this trip
      bookings = await db.query.travelBookings.findMany({
        where: eq(travelBookings.tripId, tripId),
        orderBy: (travelBookings, { asc }) => [asc(travelBookings.startDate)]
      });
    }

    // Get user's name from database if available
    const userRecord = await db.query.users.findFirst({
      where: eq(users.id, userId)
    });

    if (userRecord?.firstName) {
      recipientName = userRecord.firstName;
    }

    // Guard: Check if there are any bookings to send
    if (bookings.length === 0) {
      return {
        success: false,
        error: "No bookings found. Add flights, hotels, or activities before emailing your itinerary."
      };
    }

    // Transform bookings to ItineraryBooking format with sanitization
    const itineraryBookings = bookings.map(booking => ({
      type: booking.type as 'flight' | 'hotel' | 'activity' | 'other',
      title: String(booking.title || '').replace(/[<>]/g, ''), // Sanitize markup
      date: booking.startDate,
      time: booking.startTime || undefined,
      location: booking.location ? String(booking.location).replace(/[<>]/g, '') : undefined,
      confirmationNumber: booking.confirmationNumber ? String(booking.confirmationNumber).replace(/[<>]/g, '') : undefined,
      details: booking.notes ? String(booking.notes).replace(/[<>]/g, '') : undefined
    }));

    // Calculate total days
    const start = new Date(startDate);
    const end = new Date(endDate);
    const totalDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1);

    // Generate email HTML using template service
    const { subject, html } = emailTemplateService.generateItineraryEmail({
      recipientEmail: userEmail,
      recipientName: recipientName,
      journeyName: String(journeyName).replace(/[<>]/g, ''), // Sanitize markup
      startDate: startDate,
      endDate: endDate,
      cities: cities.map(c => String(c).replace(/[<>]/g, '')), // Sanitize markup
      bookings: itineraryBookings,
      totalDays: totalDays,
      includeRachelTips: true
    });

    // Generate PDF attachment
    const pdfBase64 = generateItineraryPDF({
      journeyName: String(journeyName).replace(/[<>]/g, ''),
      recipientName: recipientName,
      startDate: startDate,
      endDate: endDate,
      cities: cities.map(c => String(c).replace(/[<>]/g, '')),
      bookings: itineraryBookings,
      totalDays: totalDays
    });

    // Generate combined ICS calendar file
    const icsContent = generateCombinedICS(
      itineraryBookings,
      String(journeyName).replace(/[<>]/g, '')
    );
    const icsBase64 = Buffer.from(icsContent).toString('base64');

    // Send email with attachments
    const result = await sendItineraryEmail(
      userEmail,
      subject,
      html,
      [
        {
          filename: `tripzi-${journeyName.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}.pdf`,
          content: pdfBase64,
          contentType: 'application/pdf'
        },
        {
          filename: `tripzi-${journeyName.replace(/[^a-zA-Z0-9]/g, '-').toLowerCase()}.ics`,
          content: icsBase64,
          contentType: 'text/calendar'
        }
      ]
    );

    if (result.success) {
      return {
        success: true,
        message: `Itinerary sent to ${userEmail}`
      };
    } else {
      return {
        success: false,
        error: result.error || "Failed to send email"
      };
    }
  } catch (error: any) {
    console.error("Error in sendItineraryEmailService:", error);
    return {
      success: false,
      error: error.message || "Failed to send itinerary email"
    };
  }
}
