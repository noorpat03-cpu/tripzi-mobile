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

// Helper to wrap text properly without truncation
function wrapText(doc: jsPDF, text: string, maxWidth: number): string[] {
  return doc.splitTextToSize(text, maxWidth);
}

// Helper to add a clickable link
function addLink(doc: jsPDF, text: string, url: string, x: number, y: number): void {
  doc.setTextColor(37, 99, 235);
  doc.textWithLink(text, x, y, { url });
  doc.setTextColor(60, 60, 60);
}

// Airport information links
function getAirportLink(iataCode: string): string {
  return `https://www.google.com/search?q=${iataCode}+airport+information`;
}

// Measure card height before rendering (for accurate page break detection)
function measureBookingCardHeight(doc: jsPDF, booking: TravelBooking, pageWidth: number): number {
  const details = booking.details as any;
  const contentWidth = pageWidth - 45;
  
  // Track total pixel height needed
  let totalHeight = 18; // Base: title bar + padding
  
  // Date line (6px)
  totalHeight += 6;
  
  // Confirmation line (6px)
  if (booking.confirmationNumber) totalHeight += 6;
  
  if (booking.type === 'flight') {
    if (details?.departure?.airport && details?.arrival?.airport) totalHeight += 6; // Route
    if (details?.departure?.time || details?.arrival?.time) totalHeight += 6; // Times
    if (details?.airline || details?.flightNumber) totalHeight += 6; // Airline
    // Airport links: label (4px) + URL (6px) per airport = 10px each
    if (details?.departure?.airport) totalHeight += 10;
    if (details?.arrival?.airport) totalHeight += 10;
  } else if (booking.type === 'hotel') {
    if (details?.checkIn || details?.checkOut || details?.checkInTime || details?.checkOutTime) totalHeight += 6;
    // Address with wrapping (5px per line)
    const hotelAddress = details?.address || details?.hotelAddress;
    if (hotelAddress) {
      const addressLines = wrapText(doc, `Address: ${hotelAddress}`, contentWidth);
      totalHeight += addressLines.length * 5;
    }
    if (details?.roomType) totalHeight += 6;
    if (details?.phone) totalHeight += 6;
    // Hotel link: label (4px) + 2 URL lines (4px each) = 12px
    totalHeight += 12;
  } else if (booking.type === 'activity') {
    if (details?.location) totalHeight += 6;
    if (details?.time || booking.startTime) totalHeight += 6;
    // Description (5px per line, max 4 lines)
    const description = details?.description || details?.notes || booking.notes;
    if (description) {
      const descLines = wrapText(doc, `Details: ${description}`, contentWidth);
      totalHeight += Math.min(descLines.length, 4) * 5;
    }
    // Highlights (5px per line, max 2 lines)
    if (details?.highlights && Array.isArray(details.highlights)) {
      const highlightsText = `Highlights: ${details.highlights.join(', ')}`;
      const highlightLines = wrapText(doc, highlightsText, contentWidth);
      totalHeight += Math.min(highlightLines.length, 2) * 5;
    }
    if (details?.bookingUrl || details?.websiteUrl) totalHeight += 6;
  } else if (booking.type === 'train') {
    if (details?.departure?.station && details?.arrival?.station) totalHeight += 6;
    if (details?.departure?.time || details?.arrival?.time) totalHeight += 6;
    if (details?.trainNumber || details?.operator) totalHeight += 6;
  } else if (booking.type === 'car') {
    if (details?.pickupLocation) totalHeight += 6;
    if (details?.dropoffLocation && details.dropoffLocation !== details?.pickupLocation) totalHeight += 6;
    if (details?.carType || details?.company) totalHeight += 6;
  } else if (booking.type === 'restaurant') {
    if (details?.address || details?.location) totalHeight += 6;
    if (details?.time || booking.startTime) totalHeight += 6;
    if (details?.cuisine) totalHeight += 6;
  }
  
  return Math.max(35, totalHeight + 8); // Add bottom padding
}

function renderBookingCard(doc: jsPDF, booking: TravelBooking, yPosition: number, pageWidth: number): number {
  const details = booking.details as any;
  const contentWidth = pageWidth - 45; // Width for text content
  
  // Pre-calculate wrapped text for rendering
  let extraContent: { type: string; lines: string[]; url?: string }[] = [];
  
  // Pre-calculate hotel address if exists
  if (booking.type === 'hotel') {
    const hotelAddress = details?.address || details?.hotelAddress;
    if (hotelAddress) {
      const addressLines = wrapText(doc, `Address: ${hotelAddress}`, contentWidth);
      extraContent.push({ type: 'address', lines: addressLines });
    }
    // Hotel URL
    const hotelSearchQuery = encodeURIComponent(`${booking.title} hotel`);
    const hotelUrl = details?.websiteUrl || details?.website || `https://www.google.com/search?q=${hotelSearchQuery}`;
    extraContent.push({ type: 'website', lines: [hotelUrl], url: hotelUrl });
  } else if (booking.type === 'activity') {
    const description = details?.description || details?.notes || booking.notes;
    if (description) {
      const descLines = wrapText(doc, `Details: ${description}`, contentWidth);
      extraContent.push({ type: 'description', lines: descLines });
    }
    if (details?.highlights && Array.isArray(details.highlights)) {
      const highlightsText = `Highlights: ${details.highlights.join(', ')}`;
      const highlightLines = wrapText(doc, highlightsText, contentWidth);
      extraContent.push({ type: 'highlights', lines: highlightLines });
    }
    if (details?.bookingUrl || details?.websiteUrl) {
      extraContent.push({ type: 'activityLink', lines: ['View Activity Details'], url: details.bookingUrl || details.websiteUrl });
    }
  }
  
  // Use measured height for accurate card sizing
  const cardHeight = measureBookingCardHeight(doc, booking, pageWidth);
  
  // Draw card background
  doc.setFillColor(250, 251, 252);
  doc.rect(15, yPosition, pageWidth - 30, cardHeight, 'F');

  // Left accent bar
  doc.setDrawColor(37, 99, 235);
  doc.setLineWidth(2);
  doc.line(15, yPosition, 15, yPosition + cardHeight);

  // Type badge
  const typeLabel = typeLabels[booking.type || 'other'] || '[BOOKING]';
  const badgeColor = badgeColors[booking.type || 'other'] || [107, 114, 128];
  
  doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
  doc.roundedRect(20, yPosition + 3, 50, 7, 1, 1, 'F');
  
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(255, 255, 255);
  doc.text(typeLabel, 22, yPosition + 8);

  // Title
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(0, 0, 0);
  
  const title = booking.title.length > 45 ? booking.title.substring(0, 42) + '...' : booking.title;
  doc.text(title, 75, yPosition + 8);

  // Content
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(60, 60, 60);

  const bookingDate = safeFormatDate(booking.startDate);
  let yOffset = yPosition + 16;
  
  // Date
  doc.text(`Date: ${bookingDate}`, 20, yOffset);
  yOffset += 6;

  // Confirmation
  if (booking.confirmationNumber) {
    doc.setFont('helvetica', 'bold');
    doc.text(`Confirmation: ${booking.confirmationNumber}`, 20, yOffset);
    doc.setFont('helvetica', 'normal');
    yOffset += 6;
  }

  if (booking.type === 'flight') {
    // Route
    if (details?.departure?.airport && details?.arrival?.airport) {
      doc.text(`Route: ${details.departure.airport} -> ${details.arrival.airport}`, 20, yOffset);
      yOffset += 6;
    }
    // Times
    if (details?.departure?.time || details?.arrival?.time) {
      const depTime = details?.departure?.time || 'TBD';
      const arrTime = details?.arrival?.time || 'TBD';
      doc.text(`Departs: ${depTime} | Arrives: ${arrTime}`, 20, yOffset);
      yOffset += 6;
    }
    // Airline
    if (details?.airline || details?.flightNumber) {
      const flightInfo = [details?.airline, details?.flightNumber].filter(Boolean).join(' ');
      if (flightInfo) {
        doc.text(`Airline: ${flightInfo}`, 20, yOffset);
        yOffset += 6;
      }
    }
    // Airport info with Google Maps links
    if (details?.departure?.airport || details?.arrival?.airport) {
      doc.setFontSize(8);
      const depAirport = details?.departure?.airport;
      const arrAirport = details?.arrival?.airport;
      
      if (depAirport) {
        doc.setTextColor(60, 60, 60);
        doc.text(`Departure (${depAirport}): `, 20, yOffset);
        doc.setTextColor(37, 99, 235);
        const depUrl = `https://google.com/maps/search/${depAirport}+airport`;
        doc.textWithLink(depUrl, 20, yOffset + 4, { url: depUrl });
        yOffset += 10;
      }
      if (arrAirport) {
        doc.setTextColor(60, 60, 60);
        doc.text(`Arrival (${arrAirport}): `, 20, yOffset);
        doc.setTextColor(37, 99, 235);
        const arrUrl = `https://google.com/maps/search/${arrAirport}+airport`;
        doc.textWithLink(arrUrl, 20, yOffset + 4, { url: arrUrl });
        yOffset += 10;
      }
      doc.setTextColor(60, 60, 60);
      doc.setFontSize(9);
    }
  } else if (booking.type === 'hotel') {
    // Check-in/out times - check multiple field variations
    const checkInTime = details?.checkIn || details?.checkInTime || 'TBD';
    const checkOutTime = details?.checkOut || details?.checkOutTime || 'TBD';
    if (checkInTime !== 'TBD' || checkOutTime !== 'TBD') {
      doc.text(`Check-in: ${checkInTime} | Check-out: ${checkOutTime}`, 20, yOffset);
      yOffset += 6;
    }
    // Full address (wrapped, not truncated) - check both address and hotelAddress
    const hotelAddress = details?.address || details?.hotelAddress;
    if (hotelAddress) {
      doc.setFontSize(8);
      const addressLines = wrapText(doc, `Address: ${hotelAddress}`, contentWidth);
      for (const line of addressLines) {
        doc.text(line, 20, yOffset);
        yOffset += 5;
      }
      doc.setFontSize(9);
    }
    // Room type
    if (details?.roomType) {
      doc.text(`Room: ${details.roomType}`, 20, yOffset);
      yOffset += 6;
    }
    // Phone
    if (details?.phone) {
      doc.text(`Phone: ${details.phone}`, 20, yOffset);
      yOffset += 6;
    }
    // Website/Search link with visible URL
    const websiteContent = extraContent.find(c => c.type === 'website');
    if (websiteContent && websiteContent.url) {
      doc.setFontSize(7);
      doc.setTextColor(37, 99, 235);
      doc.text('Book/View:', 20, yOffset);
      yOffset += 4;
      // Wrap the URL if needed
      const urlLines = wrapText(doc, websiteContent.url, contentWidth);
      for (let i = 0; i < Math.min(urlLines.length, 2); i++) {
        doc.textWithLink(urlLines[i], 20, yOffset, { url: websiteContent.url });
        yOffset += 4;
      }
      doc.setTextColor(60, 60, 60);
      doc.setFontSize(9);
    }
  } else if (booking.type === 'activity') {
    // Location
    if (details?.location) {
      doc.text(`Location: ${details.location}`, 20, yOffset);
      yOffset += 6;
    }
    // Time
    if (details?.time || booking.startTime) {
      doc.text(`Time: ${details?.time || booking.startTime}`, 20, yOffset);
      yOffset += 6;
    }
    // Full description (wrapped, not truncated)
    const descContent = extraContent.find(c => c.type === 'description');
    if (descContent) {
      doc.setFontSize(8);
      doc.setTextColor(80, 80, 80);
      const linesToShow = descContent.lines.slice(0, 4);
      for (const line of linesToShow) {
        doc.text(line, 20, yOffset);
        yOffset += 5;
      }
      doc.setFontSize(9);
      doc.setTextColor(60, 60, 60);
    }
    // Highlights
    const highlightsContent = extraContent.find(c => c.type === 'highlights');
    if (highlightsContent) {
      doc.setFontSize(8);
      const linesToShow = highlightsContent.lines.slice(0, 2);
      for (const line of linesToShow) {
        doc.text(line, 20, yOffset);
        yOffset += 5;
      }
      doc.setFontSize(9);
    }
    // Activity link
    const activityLinkContent = extraContent.find(c => c.type === 'activityLink');
    if (activityLinkContent && activityLinkContent.url) {
      doc.setFontSize(8);
      addLink(doc, 'View Activity Details', activityLinkContent.url, 20, yOffset);
      doc.setFontSize(9);
      yOffset += 6;
    }
  } else if (booking.type === 'train') {
    // Route
    if (details?.departure?.station && details?.arrival?.station) {
      doc.text(`Route: ${details.departure.station} -> ${details.arrival.station}`, 20, yOffset);
      yOffset += 6;
    }
    // Times
    if (details?.departure?.time || details?.arrival?.time) {
      const depTime = details?.departure?.time || 'TBD';
      const arrTime = details?.arrival?.time || 'TBD';
      doc.text(`Departs: ${depTime} | Arrives: ${arrTime}`, 20, yOffset);
      yOffset += 6;
    }
    // Train info
    if (details?.trainNumber || details?.operator) {
      const trainInfo = [details?.operator, details?.trainNumber].filter(Boolean).join(' ');
      if (trainInfo) {
        doc.text(`Train: ${trainInfo}`, 20, yOffset);
        yOffset += 6;
      }
    }
  } else if (booking.type === 'car') {
    // Pickup
    if (details?.pickupLocation) {
      doc.text(`Pickup: ${details.pickupLocation}`, 20, yOffset);
      yOffset += 6;
    }
    // Dropoff
    if (details?.dropoffLocation && details.dropoffLocation !== details?.pickupLocation) {
      doc.text(`Dropoff: ${details.dropoffLocation}`, 20, yOffset);
      yOffset += 6;
    }
    // Car details
    if (details?.carType || details?.company) {
      const carInfo = [details?.company, details?.carType].filter(Boolean).join(' - ');
      if (carInfo) {
        doc.text(`Vehicle: ${carInfo}`, 20, yOffset);
        yOffset += 6;
      }
    }
  } else if (booking.type === 'restaurant') {
    // Location
    if (details?.address || details?.location) {
      doc.text(`Location: ${details?.address || details?.location}`, 20, yOffset);
      yOffset += 6;
    }
    // Reservation time
    if (details?.time || booking.startTime) {
      doc.text(`Reservation: ${details?.time || booking.startTime}`, 20, yOffset);
      yOffset += 6;
    }
    // Cuisine
    if (details?.cuisine) {
      doc.text(`Cuisine: ${details.cuisine}`, 20, yOffset);
      yOffset += 6;
    }
  }

  return yPosition + cardHeight + 5;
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

      // Check if trip header and first booking would fit on current page
      const tripHeaderHeight = 30; // Trip header + date line
      const pageHeight = doc.internal.pageSize.getHeight();
      const bottomMargin = 25;
      
      if (yPosition + tripHeaderHeight > pageHeight - bottomMargin) {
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
          // Measure card height BEFORE rendering for accurate page break detection
          const cardHeight = measureBookingCardHeight(doc, booking, pageWidth);
          const pageHeight = doc.internal.pageSize.getHeight();
          const bottomMargin = 25; // Space for footer
          
          // Check if card would overflow page
          if (yPosition + cardHeight > pageHeight - bottomMargin) {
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
