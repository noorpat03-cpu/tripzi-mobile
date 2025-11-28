import { jsPDF } from 'jspdf';

interface ItineraryBooking {
  type: 'flight' | 'hotel' | 'activity' | 'other';
  title: string;
  date: string;
  time?: string;
  location?: string;
  confirmationNumber?: string;
  details?: string;
}

interface PDFItineraryParams {
  journeyName: string;
  recipientName: string;
  startDate: string;
  endDate: string;
  cities: string[];
  bookings: ItineraryBooking[];
  totalDays: number;
}

/**
 * Generate a PDF itinerary with Tripzi branding
 * Returns base64-encoded PDF content for email attachment
 */
export function generateItineraryPDF(params: PDFItineraryParams): string {
  const { journeyName, recipientName, startDate, endDate, cities, bookings, totalDays } = params;
  
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  let yPosition = 20;
  
  // Header with Tripzi branding
  doc.setFillColor(229, 9, 20); // Tripzi red
  doc.rect(0, 0, pageWidth, 35, 'F');
  
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(28);
  doc.setFont('helvetica', 'bold');
  doc.text('Tripzi', pageWidth / 2, 20, { align: 'center' });
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text('Your AI Travel Companion', pageWidth / 2, 28, { align: 'center' });
  
  yPosition = 50;
  
  // Journey title
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(20);
  doc.setFont('helvetica', 'bold');
  doc.text(journeyName, pageWidth / 2, yPosition, { align: 'center' });
  
  yPosition += 10;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'normal');
  doc.text(`Prepared for: ${recipientName}`, pageWidth / 2, yPosition, { align: 'center' });
  
  yPosition += 15;
  
  // Trip overview box
  doc.setDrawColor(37, 99, 235); // Blue border
  doc.setLineWidth(0.5);
  doc.rect(15, yPosition, pageWidth - 30, 35);
  
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('Trip Overview', 20, yPosition + 8);
  
  doc.setFont('helvetica', 'normal');
  const overviewY = yPosition + 15;
  doc.text(`Duration: ${totalDays} ${totalDays === 1 ? 'day' : 'days'}`, 20, overviewY);
  doc.text(`Dates: ${startDate} - ${endDate}`, 20, overviewY + 6);
  doc.text(`Cities: ${cities.join(', ')}`, 20, overviewY + 12);
  doc.text(`Bookings: ${bookings.length}`, 20, overviewY + 18);
  
  yPosition += 45;
  
  // Bookings section
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.text('Your Bookings', 15, yPosition);
  
  yPosition += 10;
  
  // Use text labels instead of emojis (jsPDF standard fonts don't support Unicode emojis)
  const bookingTypeLabels: Record<string, string> = {
    flight: '[FLIGHT]',
    hotel: '[HOTEL]',
    activity: '[ACTIVITY]',
    other: '[BOOKING]'
  };
  
  // Color-coded badges for booking types
  const badgeColors: Record<string, [number, number, number]> = {
    flight: [59, 130, 246],    // Blue
    hotel: [34, 197, 94],      // Green
    activity: [249, 115, 22],  // Orange
    other: [107, 114, 128]     // Gray
  };
  
  bookings.forEach((booking, index) => {
    // Check if we need a new page
    if (yPosition > 250) {
      doc.addPage();
      yPosition = 20;
    }
    
    // Booking card
    doc.setFillColor(245, 247, 250); // Light gray background
    doc.rect(15, yPosition, pageWidth - 30, 35, 'F');
    
    doc.setDrawColor(37, 99, 235);
    doc.setLineWidth(2);
    doc.line(15, yPosition, 15, yPosition + 35);
    
    // Draw colored type badge
    const typeLabel = bookingTypeLabels[booking.type] || '[BOOKING]';
    const badgeColor = badgeColors[booking.type] || badgeColors.other;
    
    doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
    doc.roundedRect(20, yPosition + 3, 45, 7, 1, 1, 'F');
    
    doc.setFontSize(7);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(255, 255, 255);
    doc.text(typeLabel, 22, yPosition + 8);
    
    // Booking title
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(0, 0, 0);
    doc.text(booking.title, 70, yPosition + 8);
    
    // Booking details
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(60, 60, 60);
    
    let detailY = yPosition + 15;
    doc.text(`${booking.date}${booking.time ? ` - ${booking.time}` : ''}`, 20, detailY);
    
    if (booking.location) {
      detailY += 5;
      doc.text(booking.location, 20, detailY);
    }
    
    if (booking.confirmationNumber) {
      detailY += 5;
      doc.setFont('helvetica', 'bold');
      doc.text(`Confirmation: ${booking.confirmationNumber}`, 20, detailY);
      doc.setFont('helvetica', 'normal');
    }
    
    if (booking.details) {
      detailY += 5;
      const detailsText = booking.details.substring(0, 100) + (booking.details.length > 100 ? '...' : '');
      doc.text(detailsText, 20, detailY, { maxWidth: pageWidth - 40 });
    }
    
    yPosition += 40;
  });
  
  // Footer on last page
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
  
  // Return as base64 string
  return doc.output('dataurlstring').split(',')[1];
}
