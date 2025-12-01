import { jsPDF } from 'jspdf';
import { storage } from './storage';

interface GeneratePdfResult {
  success: boolean;
  pdfBuffer?: Buffer;
  error?: string;
}

export async function generateItineraryPdf(
  userId: string,
  tripId: number
): Promise<GeneratePdfResult> {
  try {
    const trip = await storage.getTripById(tripId);
    if (!trip) {
      return { success: false, error: 'Trip not found' };
    }

    const user = await storage.getUser(userId);
    const bookings = await storage.getTravelBookingsByTrip(tripId);

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let yPosition = 20;

    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, pageWidth, 35, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(28);
    doc.setFont('helvetica', 'bold');
    doc.text('Tripzi', pageWidth / 2, 20, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Your AI Travel Companion', pageWidth / 2, 28, { align: 'center' });

    yPosition = 50;

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(20);
    doc.setFont('helvetica', 'bold');
    doc.text(trip.name, pageWidth / 2, yPosition, { align: 'center' });

    yPosition += 10;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    const userName = user?.firstName 
      ? `${user.firstName}${user.lastName ? ' ' + user.lastName : ''}`
      : 'Traveler';
    doc.text(`Prepared for: ${userName}`, pageWidth / 2, yPosition, { align: 'center' });

    yPosition += 15;

    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.5);
    doc.rect(15, yPosition, pageWidth - 30, 25);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.text('Trip Overview', 20, yPosition + 8);

    doc.setFont('helvetica', 'normal');
    
    const safeFormatDate = (dateStr: string | null | undefined): string => {
      if (!dateStr) return 'TBD';
      try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return 'TBD';
        return date.toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'short', 
          day: 'numeric' 
        });
      } catch {
        return 'TBD';
      }
    };
    
    const startDate = safeFormatDate(trip.startDate);
    const endDate = safeFormatDate(trip.endDate);
    doc.text(`Dates: ${startDate} - ${endDate}`, 20, yPosition + 15);
    doc.text(`Destination: ${trip.cityName || 'Various'}`, 20, yPosition + 21);

    yPosition += 35;

    if (bookings.length > 0) {
      doc.setFontSize(14);
      doc.setFont('helvetica', 'bold');
      doc.text('Your Bookings', 15, yPosition);
      yPosition += 10;

      const sortedBookings = [...bookings].sort((a, b) => {
        const dateA = new Date(a.startDate || '9999-12-31');
        const dateB = new Date(b.startDate || '9999-12-31');
        return dateA.getTime() - dateB.getTime();
      });

      for (const booking of sortedBookings) {
        if (yPosition > 250) {
          doc.addPage();
          yPosition = 20;
        }

        doc.setFillColor(245, 247, 250);
        doc.rect(15, yPosition, pageWidth - 30, 32, 'F');

        doc.setDrawColor(37, 99, 235);
        doc.setLineWidth(2);
        doc.line(15, yPosition, 15, yPosition + 32);

        // Use text labels instead of emojis (jsPDF standard fonts don't support Unicode emojis)
        const typeLabels: Record<string, string> = {
          flight: '[FLIGHT]',
          hotel: '[HOTEL]',
          activity: '[ACTIVITY]',
          car: '[CAR]',
          train: '[TRAIN]',
          restaurant: '[DINING]',
        };
        const typeLabel = typeLabels[booking.type || 'other'] || '[BOOKING]';

        // Draw colored type badge
        const badgeColors: Record<string, [number, number, number]> = {
          flight: [59, 130, 246],    // Blue
          hotel: [34, 197, 94],      // Green
          activity: [249, 115, 22],  // Orange
          car: [168, 85, 247],       // Purple
          train: [236, 72, 153],     // Pink
          restaurant: [239, 68, 68], // Red
        };
        const badgeColor = badgeColors[booking.type || 'other'] || [107, 114, 128];
        
        doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
        doc.roundedRect(20, yPosition + 3, 45, 7, 1, 1, 'F');
        
        doc.setFontSize(7);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(255, 255, 255);
        doc.text(typeLabel, 22, yPosition + 8);

        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(booking.title, 70, yPosition + 8);

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(60, 60, 60);

        const bookingDate = safeFormatDate(booking.startDate);
        doc.text(bookingDate, 20, yPosition + 16);

        if (booking.confirmationNumber) {
          doc.setFont('helvetica', 'bold');
          doc.text(`Confirmation: ${booking.confirmationNumber}`, 20, yPosition + 22);
          doc.setFont('helvetica', 'normal');
        }

        if (booking.type === 'flight') {
          const details = booking.details as any;
          if (details?.departure?.airport && details?.arrival?.airport) {
            doc.text(
              `${details.departure.airport} → ${details.arrival.airport}`,
              20,
              yPosition + 28
            );
          }
        }

        yPosition += 38;
      }
    } else {
      doc.setFontSize(12);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(128, 128, 128);
      doc.text('No bookings added yet', pageWidth / 2, yPosition, { align: 'center' });
    }

    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setTextColor(128, 128, 128);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `Generated by Rachel AI • ${new Date().toLocaleDateString()} • Page ${i} of ${totalPages}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 10,
        { align: 'center' }
      );
    }

    const pdfOutput = doc.output('arraybuffer');
    const pdfBuffer = Buffer.from(pdfOutput);

    return {
      success: true,
      pdfBuffer,
    };
  } catch (error: any) {
    console.error('[ItineraryPdfGenerator] Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to generate PDF',
    };
  }
}
