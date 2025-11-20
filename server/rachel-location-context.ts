import { storage } from './storage';
import { db } from './db';
import { locationFixes, locationSessionMembers, users } from '@shared/schema';
import { eq, and, desc } from 'drizzle-orm';

export interface LocationContext {
  hasActiveSessions: boolean;
  sessions: Array<{
    sessionId: number;
    contextType: 'session' | 'journey' | 'trip';
    contextId: number;
    participants: Array<{
      userId: string;
      displayName: string;
      latitude: number;
      longitude: number;
      accuracy: number;
      timestamp: string;
      freshness: 'live' | 'active' | 'recently' | 'idle';
      travelMode: 'stationary' | 'walking' | 'driving';
      battery: number | null;
      distanceFromUser: number;
    }>;
  }>;
  nearbyParticipants: Array<{
    userId: string;
    displayName: string;
    distance: number;
    bearing: string;
    eta: number | null;
  }>;
  currentUserLocation: {
    latitude: number;
    longitude: number;
    timestamp: string;
  } | null;
}

function calculateDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c;
}

function calculateBearing(lat1: number, lon1: number, lat2: number, lon2: number): string {
  const Δλ = (lon2 - lon1) * Math.PI / 180;
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;

  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) -
            Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  const θ = Math.atan2(y, x);
  const bearing = (θ * 180 / Math.PI + 360) % 360;

  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const index = Math.round(bearing / 45) % 8;
  return directions[index];
}

function calculateETA(distance: number, travelMode: string): number | null {
  const speedKmh = travelMode === 'driving' ? 40 : travelMode === 'walking' ? 5 : null;
  if (!speedKmh) return null;
  
  return Math.round((distance / 1000) / speedKmh * 60);
}

function calculateFreshness(timestamp: Date): 'live' | 'active' | 'recently' | 'idle' {
  const ageInSeconds = (Date.now() - timestamp.getTime()) / 1000;
  
  if (ageInSeconds < 10) return 'live';
  if (ageInSeconds < 60) return 'active';
  if (ageInSeconds < 300) return 'recently';
  return 'idle';
}

function determineTravelMode(speed: number | null): 'stationary' | 'walking' | 'driving' {
  if (speed === null || speed < 1) return 'stationary';
  if (speed < 8) return 'walking';
  return 'driving';
}

export async function getRachelLocationContext(userId: string): Promise<LocationContext> {
  const locationContext: LocationContext = {
    hasActiveSessions: false,
    sessions: [],
    nearbyParticipants: [],
    currentUserLocation: null,
  };

  try {
    const activeSessions = await storage.getLocationSessionsByUser(userId);
    
    if (activeSessions.length === 0) {
      return locationContext;
    }

    locationContext.hasActiveSessions = true;

    const currentUserFix = await storage.getLatestLocationForUser(userId);
    
    if (currentUserFix) {
      locationContext.currentUserLocation = {
        latitude: currentUserFix.latitude,
        longitude: currentUserFix.longitude,
        timestamp: currentUserFix.timestamp.toISOString(),
      };
    }

    for (const session of activeSessions) {
      const members = await db
        .select({
          userId: locationSessionMembers.userId,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(locationSessionMembers)
        .innerJoin(users, eq(locationSessionMembers.userId, users.id))
        .where(
          and(
            eq(locationSessionMembers.sessionId, session.id),
            eq(locationSessionMembers.inviteStatus, 'accepted')
          )
        );

      const participants = [];

      for (const member of members) {
        if (!member.userId) continue;

        const [latestFix] = await db
          .select()
          .from(locationFixes)
          .where(
            and(
              eq(locationFixes.sessionId, session.id),
              eq(locationFixes.userId, member.userId)
            )
          )
          .orderBy(desc(locationFixes.timestamp))
          .limit(1);

        if (!latestFix) continue;

        const displayName = `${member.firstName || 'Unknown'} ${member.lastName || ''}`.trim();
        const travelMode = determineTravelMode(latestFix.speed);
        const freshness = calculateFreshness(latestFix.timestamp);

        let distanceFromUser = 0;
        if (currentUserFix && member.userId !== userId) {
          distanceFromUser = calculateDistance(
            currentUserFix.latitude,
            currentUserFix.longitude,
            latestFix.latitude,
            latestFix.longitude
          );

          if (distanceFromUser <= 1000) {
            const bearing = calculateBearing(
              currentUserFix.latitude,
              currentUserFix.longitude,
              latestFix.latitude,
              latestFix.longitude
            );
            const eta = calculateETA(distanceFromUser, travelMode);

            locationContext.nearbyParticipants.push({
              userId: member.userId,
              displayName,
              distance: distanceFromUser,
              bearing,
              eta,
            });
          }
        }

        participants.push({
          userId: member.userId,
          displayName,
          latitude: latestFix.latitude,
          longitude: latestFix.longitude,
          accuracy: latestFix.accuracy,
          timestamp: latestFix.timestamp.toISOString(),
          freshness,
          travelMode,
          battery: latestFix.battery,
          distanceFromUser,
        });
      }

      participants.sort((a, b) => a.distanceFromUser - b.distanceFromUser);

      locationContext.sessions.push({
        sessionId: session.id,
        contextType: 'session',
        contextId: session.id,
        participants,
      });
    }

    locationContext.nearbyParticipants.sort((a, b) => a.distance - b.distance);

  } catch (error) {
    console.error('[RachelLocationContext] Error getting location context:', error);
  }

  return locationContext;
}
