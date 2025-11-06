import { db } from "./db";
import { 
  journeyShares, 
  journeyMembers, 
  journeyVersionRoots,
  userTripOverlays,
  userBookingOverlays,
  tripJourneys,
  trips,
  travelBookings
} from "@shared/schema";
import { eq, and } from "drizzle-orm";
import crypto from "crypto";

export class JourneySharingService {
  /**
   * Generate a unique share code for a journey
   */
  generateShareCode(): string {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Create a shareable link for a journey
   */
  async createShareLink(
    journeyId: number,
    ownerId: string,
    shareType: 'view_only' | 'fork_copy' | 'collaborative_edit' = 'collaborative_edit',
    expiresAt?: Date,
    maxUses?: number,
    selectedSegmentIds?: number[],
    selectedBookingIds?: number[]
  ) {
    const shareCode = this.generateShareCode();
    
    const [share] = await db.insert(journeyShares).values({
      journeyId,
      ownerId,
      shareCode,
      shareType,
      status: 'active',
      expiresAt: expiresAt || null,
      maxUses: maxUses || null,
      useCount: 0,
      selectedSegmentIds: selectedSegmentIds || null,
      selectedBookingIds: selectedBookingIds || null,
    }).returning();

    return share;
  }

  /**
   * Get share information by share code
   */
  async getShareByCode(shareCode: string) {
    const [share] = await db
      .select()
      .from(journeyShares)
      .where(eq(journeyShares.shareCode, shareCode))
      .limit(1);

    return share || null;
  }

  /**
   * Add a member to a shared journey
   */
  async addJourneyMember(
    journeyId: number,
    userId: string,
    role: 'owner' | 'editor' | 'viewer' = 'viewer',
    joinedVia: 'created' | 'invited' | 'link' = 'link',
    permissions?: { canInviteOthers?: boolean; canEditGlobal?: boolean }
  ) {
    const [member] = await db.insert(journeyMembers).values({
      journeyId,
      userId,
      role,
      joinedVia,
      canInviteOthers: permissions?.canInviteOthers || false,
      canEditGlobal: permissions?.canEditGlobal || (role === 'owner' || role === 'editor'),
      lastAccessedAt: new Date(),
    }).returning();

    return member;
  }

  /**
   * Fork (copy) a journey for a new user
   */
  async forkJourney(originJourneyId: number, newUserId: string) {
    // Get the original journey
    const [originJourney] = await db
      .select()
      .from(tripJourneys)
      .where(eq(tripJourneys.id, originJourneyId))
      .limit(1);

    if (!originJourney) {
      throw new Error('Journey not found');
    }

    // Create a copy of the journey
    const [newJourney] = await db.insert(tripJourneys).values({
      userId: newUserId,
      name: `${originJourney.name} (Copy)`,
      description: originJourney.description,
      startDate: originJourney.startDate,
      endDate: originJourney.endDate,
      heroImageUrl: originJourney.heroImageUrl,
      heroImageAuthor: originJourney.heroImageAuthor,
      isShared: false, // Default to not shared
    }).returning();

    // Create version root to track the fork
    await db.insert(journeyVersionRoots).values({
      journeyId: newJourney.id,
      originJourneyId,
      forkedBy: newUserId,
      divergenceCount: 0,
    });

    // Copy all trips (city segments)
    const originTrips = await db
      .select()
      .from(trips)
      .where(eq(trips.journeyId, originJourneyId));

    const tripIdMap = new Map<number, number>(); // old ID -> new ID

    for (const trip of originTrips) {
      const [newTrip] = await db.insert(trips).values({
        userId: newUserId,
        journeyId: newJourney.id,
        name: trip.name,
        description: trip.description,
        cityId: trip.cityId,
        cityName: trip.cityName,
        startDate: trip.startDate,
        endDate: trip.endDate,
        imageUrl: trip.imageUrl,
        imageAuthor: trip.imageAuthor,
        aiGenerated: trip.aiGenerated,
        destinations: trip.destinations,
        syncScope: 'local', // Always start as local copy
      }).returning();

      tripIdMap.set(trip.id, newTrip.id);
    }

    // Copy all bookings
    for (const [oldTripId, newTripId] of tripIdMap.entries()) {
      const originBookings = await db
        .select()
        .from(travelBookings)
        .where(eq(travelBookings.tripId, oldTripId));

      for (const booking of originBookings) {
        const [newBooking] = await db.insert(travelBookings).values({
          userId: newUserId,
          tripId: newTripId,
          type: booking.type,
          title: booking.title,
          confirmationNumber: booking.confirmationNumber,
          startDate: booking.startDate,
          endDate: booking.endDate,
          startTime: booking.startTime,
          endTime: booking.endTime,
          location: booking.location,
          notes: booking.notes,
          details: booking.details,
          status: booking.status,
          syncScope: 'local', // Always start as local copy
        }).returning();
        
        // Auto-initialize flight tracking for copied flight bookings
        if (newBooking.type === 'flight' && newBooking.id) {
          try {
            const { initializeFlightTrackingForBooking } = await import('./initialize-flight-tracking');
            await initializeFlightTrackingForBooking(newBooking.id);
            console.log(`✅ Auto-initialized flight tracking for copied booking ${newBooking.id}`);
          } catch (trackingError) {
            console.error(`⚠️ Failed to initialize tracking for copied flight ${newBooking.id}:`, trackingError);
          }
        }
      }
    }

    return newJourney;
  }

  /**
   * Toggle a trip to global editing mode
   */
  async setTripGlobalMode(tripId: number, userId: string, isGlobal: boolean) {
    await db
      .update(trips)
      .set({
        syncScope: isGlobal ? 'global' : 'local',
        globalOwnerId: isGlobal ? userId : null,
        lastGlobalEditAt: isGlobal ? new Date() : null,
        lastGlobalEditBy: isGlobal ? userId : null,
      })
      .where(eq(trips.id, tripId));
  }

  /**
   * Toggle a booking to global editing mode
   */
  async setBookingGlobalMode(bookingId: number, userId: string, isGlobal: boolean) {
    await db
      .update(travelBookings)
      .set({
        syncScope: isGlobal ? 'global' : 'local',
        globalOwnerId: isGlobal ? userId : null,
        lastGlobalEditAt: isGlobal ? new Date() : null,
        lastGlobalEditBy: isGlobal ? userId : null,
      })
      .where(eq(travelBookings.id, bookingId));
  }

  /**
   * Get a user's personalized view of a trip (base + overlay)
   */
  async getUserTripView(tripId: number, userId: string) {
    const [baseTrip] = await db
      .select()
      .from(trips)
      .where(eq(trips.id, tripId))
      .limit(1);

    if (!baseTrip) return null;

    // If it's a global trip, return base data
    if (baseTrip.syncScope === 'global') {
      return baseTrip;
    }

    // Check for user overlay
    const [overlay] = await db
      .select()
      .from(userTripOverlays)
      .where(and(
        eq(userTripOverlays.tripId, tripId),
        eq(userTripOverlays.userId, userId)
      ))
      .limit(1);

    if (!overlay) return baseTrip;

    // Merge base + overlay (overlay takes precedence)
    return {
      ...baseTrip,
      name: overlay.name ?? baseTrip.name,
      description: overlay.description ?? baseTrip.description,
      startDate: overlay.startDate ?? baseTrip.startDate,
      endDate: overlay.endDate ?? baseTrip.endDate,
      notes: overlay.notes ?? baseTrip.notes,
      imageUrl: overlay.imageUrl ?? baseTrip.imageUrl,
      destinations: overlay.destinations ?? baseTrip.destinations,
    };
  }

  /**
   * Get a user's personalized view of a booking (base + overlay)
   */
  async getUserBookingView(bookingId: number, userId: string) {
    const [baseBooking] = await db
      .select()
      .from(travelBookings)
      .where(eq(travelBookings.id, bookingId))
      .limit(1);

    if (!baseBooking) return null;

    // If it's a global booking, return base data
    if (baseBooking.syncScope === 'global') {
      return baseBooking;
    }

    // Check for user overlay
    const [overlay] = await db
      .select()
      .from(userBookingOverlays)
      .where(and(
        eq(userBookingOverlays.bookingId, bookingId),
        eq(userBookingOverlays.userId, userId)
      ))
      .limit(1);

    if (!overlay) return baseBooking;

    // Merge base + overlay (overlay takes precedence)
    return {
      ...baseBooking,
      title: overlay.title ?? baseBooking.title,
      location: overlay.location ?? baseBooking.location,
      startDate: overlay.startDate ?? baseBooking.startDate,
      endDate: overlay.endDate ?? baseBooking.endDate,
      startTime: overlay.startTime ?? baseBooking.startTime,
      endTime: overlay.endTime ?? baseBooking.endTime,
      notes: overlay.notes ?? baseBooking.notes,
      confirmationNumber: overlay.confirmationNumber ?? baseBooking.confirmationNumber,
      status: overlay.status ?? baseBooking.status,
    };
  }

  /**
   * Check if a user has permission to edit a journey
   */
  async canUserEditJourney(journeyId: number, userId: string): Promise<boolean> {
    const [member] = await db
      .select()
      .from(journeyMembers)
      .where(and(
        eq(journeyMembers.journeyId, journeyId),
        eq(journeyMembers.userId, userId)
      ))
      .limit(1);

    return member ? (member.role === 'owner' || member.role === 'editor') : false;
  }

  /**
   * Get all members of a journey
   */
  async getJourneyMembers(journeyId: number) {
    return await db
      .select()
      .from(journeyMembers)
      .where(eq(journeyMembers.journeyId, journeyId));
  }
}

export const journeySharingService = new JourneySharingService();
