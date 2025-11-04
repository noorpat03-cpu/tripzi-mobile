import { db } from './db';
import { journeyMembers, tripJourneys, trips } from '@shared/schema';
import { eq, or, and } from 'drizzle-orm';

export async function checkJourneyAccess(
  journeyId: string,
  userId: string
): Promise<boolean> {
  try {
    const journey = await db
      .select()
      .from(tripJourneys)
      .where(eq(tripJourneys.id, journeyId))
      .limit(1);

    if (journey.length === 0) {
      return false;
    }

    if (journey[0].userId === userId) {
      return true;
    }

    const membership = await db
      .select()
      .from(journeyMembers)
      .where(
        and(
          eq(journeyMembers.journeyId, journeyId),
          eq(journeyMembers.userId, userId)
        )
      )
      .limit(1);

    return membership.length > 0;
  } catch (error) {
    console.error('[LocationAuth] Error checking journey access:', error);
    return false;
  }
}

export async function checkTripAccess(
  tripId: string,
  userId: string
): Promise<boolean> {
  try {
    const trip = await db
      .select()
      .from(trips)
      .where(eq(trips.id, tripId))
      .limit(1);

    if (trip.length === 0) {
      return false;
    }

    if (trip[0].userId === userId) {
      return true;
    }

    if (!trip[0].journeyId) {
      return false;
    }

    return await checkJourneyAccess(trip[0].journeyId, userId);
  } catch (error) {
    console.error('[LocationAuth] Error checking trip access:', error);
    return false;
  }
}

export function validateCoordinates(latitude: any, longitude: any): boolean {
  const lat = parseFloat(latitude);
  const lon = parseFloat(longitude);

  if (isNaN(lat) || isNaN(lon)) {
    return false;
  }

  if (lat < -90 || lat > 90) {
    return false;
  }

  if (lon < -180 || lon > 180) {
    return false;
  }

  return true;
}
