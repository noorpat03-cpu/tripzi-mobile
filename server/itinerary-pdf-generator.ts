import { jsPDF } from 'jspdf';
import { storage } from './storage';
import type { Trip, TravelBooking } from '@shared/schema';

interface GeneratePdfResult {
  success: boolean;
  pdfBuffer?: Buffer;
  error?: string;
}

interface CombinedPdfOptions {
  userId: string;
  title: string;
  tripIds: number[];
  subtitle?: string;
}

interface TripWithBookings {
  trip: Trip;
  bookings: TravelBooking[];
}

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

const typeLabels: Record<string, string> = {
  flight: '[FLIGHT]',
  hotel: '[HOTEL]',
  activity: '[ACTIVITY]',
  car: '[CAR]',
  train: '[TRAIN]',
  restaurant: '[DINING]',
};

const badgeColors: Record<string, [number, number, number]> = {
  flight: [59, 130, 246],    // Blue
  hotel: [34, 197, 94],      // Green
  activity: [249, 115, 22],  // Orange
  car: [168, 85, 247],       // Purple
  train: [236, 72, 153],     // Pink
  restaurant: [239, 68, 68], // Red
};

function renderBookingCard(doc: jsPDF, booking: TravelBooking, yPosition: number, pageWidth: number): number {
  doc.setFillColor(245, 247, 250);
  doc.rect(15, yPosition, pageWidth - 30, 32, 'F');

  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(2);
  doc.line(15, yPosition, 15, yPosition + 32);

  const typeLabel = typeLabels[booking.type || 'other'] || '[BOOKING]';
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
  
  const titleMaxWidth = pageWidth - 90;
  const title = booking.title.length > 40 ? booking.title.substring(0, 37) + '...' : booking.title;
  doc.text(title, 70, yPosition + 8);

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
  } else if (booking.type === 'hotel') {
    const details = booking.details as any;
    if (details?.address) {
      const addr = details.address.length > 50 ? details.address.substring(0, 47) + '...' : details.address;
      doc.text(addr, 20, yPosition + 28);
    }
  } else if (booking.type === 'train') {
    const details = booking.details as any;
    if (details?.departure?.station && details?.arrival?.station) {
      doc.text(
        `${details.departure.station} → ${details.arrival.station}`,
        20,
        yPosition + 28
      );
    }
  }

  return yPosition + 38;
}

export async function generateCombinedItineraryPdf(options: CombinedPdfOptions): Promise<GeneratePdfResult> {
  const { userId, title, tripIds, subtitle } = options;

  try {
    console.log(`[CombinedPdf] Generating combined PDF for ${tripIds.length} trips: ${tripIds.join(', ')}`);
    
    const user = await storage.getUser(userId);
    const userName = user?.firstName 
      ? `${user.firstName}${user.lastName ? ' ' + user.lastName : ''}`
      : 'Traveler';

    const tripsWithBookings: TripWithBookings[] = [];
    let allDates: Date[] = [];
    const destinations: string[] = [];
    let totalBookings = 0;

    for (const tripId of tripIds) {
      const trip = await storage.getTripById(tripId);
      if (!trip) {
        console.log(`[CombinedPdf] Trip ${tripId} not found, skipping`);
        continue;
      }
      
      const bookings = await storage.getTravelBookingsByTrip(tripId);
      console.log(`[CombinedPdf] Trip ${trip.name} has ${bookings.length} bookings`);
      
      tripsWithBookings.push({ trip, bookings });
      totalBookings += bookings.length;
      
      if (trip.cityName && !destinations.includes(trip.cityName)) {
        destinations.push(trip.cityName);
      }
      
      if (trip.startDate) {
        const startDate = new Date(trip.startDate);
        if (!isNaN(startDate.getTime())) allDates.push(startDate);
      }
      if (trip.endDate) {
        const endDate = new Date(trip.endDate);
        if (!isNaN(endDate.getTime())) allDates.push(endDate);
      }
    }

    if (tripsWithBookings.length === 0) {
      return { success: false, error: 'No valid trips found' };
    }

    allDates.sort((a, b) => a.getTime() - b.getTime());
    const overallStartDate = allDates.length > 0 ? safeFormatDate(allDates[0].toISOString()) : 'TBD';
    const overallEndDate = allDates.length > 1 ? safeFormatDate(allDates[allDates.length - 1].toISOString()) : overallStartDate;

    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let yPosition = 20;

    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, pageWidth, 40, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(28);
    doc.setFont('helvetica', 'bold');
    doc.text('Tripzi', pageWidth / 2, 18, { align: 'center' });

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('Your AI Travel Companion', pageWidth / 2, 26, { align: 'center' });

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    const displayTitle = title.length > 45 ? title.substring(0, 42) + '...' : title;
    doc.text(displayTitle, pageWidth / 2, 36, { align: 'center' });

    yPosition = 55;

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.text(`Prepared for: ${userName}`, pageWidth / 2, yPosition, { align: 'center' });

    if (subtitle) {
      yPosition += 8;
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text(subtitle, pageWidth / 2, yPosition, { align: 'center' });
    }

    yPosition += 15;

    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(0.5);
    doc.rect(15, yPosition, pageWidth - 30, 30);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text('Journey Overview', 20, yPosition + 8);

    doc.setFont('helvetica', 'normal');
    doc.text(`Dates: ${overallStartDate} - ${overallEndDate}`, 20, yPosition + 16);
    doc.text(`Destinations: ${destinations.join(' > ')}`, 20, yPosition + 23);

    yPosition += 38;

    doc.setFillColor(240, 240, 240);
    doc.rect(15, yPosition, pageWidth - 30, 18);
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    doc.text(`${tripsWithBookings.length} trips | ${destinations.length} destinations | ${totalBookings} bookings`, pageWidth / 2, yPosition + 11, { align: 'center' });

    yPosition += 25;

    for (let tripIndex = 0; tripIndex < tripsWithBookings.length; tripIndex++) {
      const { trip, bookings } = tripsWithBookings[tripIndex];

      if (yPosition > 240) {
        doc.addPage();
        yPosition = 20;
      }

      doc.setFillColor(37, 99, 235);
      doc.rect(15, yPosition, pageWidth - 30, 12, 'F');
      
      doc.setFontSize(12);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(255, 255, 255);
      doc.text(`${tripIndex + 1}. ${trip.name}`, 20, yPosition + 8);
      
      yPosition += 15;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 100, 100);
      const tripDateRange = `${safeFormatDate(trip.startDate)} - ${safeFormatDate(trip.endDate)}`;
      doc.text(tripDateRange, 20, yPosition + 5);
      
      yPosition += 12;

      if (bookings.length > 0) {
        const sortedBookings = [...bookings].sort((a, b) => {
          const dateA = new Date(a.startDate || '9999-12-31');
          const dateB = new Date(b.startDate || '9999-12-31');
          return dateA.getTime() - dateB.getTime();
        });

        for (const booking of sortedBookings) {
          if (yPosition > 245) {
            doc.addPage();
            yPosition = 20;
          }
          yPosition = renderBookingCard(doc, booking, yPosition, pageWidth);
        }
      } else {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'italic');
        doc.setTextColor(150, 150, 150);
        doc.text('No bookings for this leg yet', 20, yPosition + 5);
        yPosition += 15;
      }

      yPosition += 8;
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

    console.log(`[CombinedPdf] Successfully generated ${totalPages}-page PDF with ${totalBookings} bookings`);

    return {
      success: true,
      pdfBuffer,
    };
  } catch (error: any) {
    console.error('[CombinedPdf] Error:', error);
    return {
      success: false,
      error: error.message || 'Failed to generate combined PDF',
    };
  }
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
