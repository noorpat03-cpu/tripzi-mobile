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
      minutesSinceUpdate: number;
      freshness: 'live' | 'active' | 'recently' | 'idle' | 'stale' | 'critical';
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
    minutesSinceUpdate: number;
  } | null;
  stalenessWarnings: Array<{
    userId: string;
    displayName: string;
    minutesSinceUpdate: number;
    severity: 'stale' | 'critical';
    warning: string;
  }>;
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

function calculateFreshness(timestamp: Date): 'live' | 'active' | 'recently' | 'idle' | 'stale' | 'critical' {
  const ageInSeconds = (Date.now() - timestamp.getTime()) / 1000;
  const ageInMinutes = ageInSeconds / 60;
  const ageInHours = ageInMinutes / 60;
  
  if (ageInSeconds < 30) return 'live';           // < 30 seconds - extremely fresh
  if (ageInMinutes < 5) return 'active';          // < 5 minutes - fresh, safe for all decisions
  if (ageInMinutes < 15) return 'recently';       // < 15 minutes - slightly aged but usable
  if (ageInMinutes < 60) return 'idle';           // < 1 hour - moderately old, use with caution
  if (ageInHours < 2) return 'stale';             // < 2 hours - old data, warn Rachel
  return 'critical';                               // ≥ 2 hours - very old data, Rachel should refuse decisions
}

function determineTravelMode(speed: number | null): 'stationary' | 'walking' | 'driving' {
  if (speed === null || speed < 1) return 'stationary';
  if (speed < 8) return 'walking';
  return 'driving';
}

export async function getRachelLocationContext(userId: string): Promise<LocationContext> {
  console.log(`[RachelLocation] Getting location context for user ${userId}`);
  
  const locationContext: LocationContext = {
    hasActiveSessions: false,
    sessions: [],
    nearbyParticipants: [],
    currentUserLocation: null,
    stalenessWarnings: [],
  };

  try {
    const activeSessions = await storage.getLocationSessionsByUser(userId);
    console.log(`[RachelLocation] Found ${activeSessions.length} active sessions for user ${userId}`);
    
    if (activeSessions.length === 0) {
      return locationContext;
    }

    locationContext.hasActiveSessions = true;

    const currentUserFix = await storage.getLatestLocationForUser(userId);
    console.log(`[RachelLocation] Current user fix:`, currentUserFix ? {
      lat: currentUserFix.latitude.toFixed(6),
      lng: currentUserFix.longitude.toFixed(6),
      timestamp: currentUserFix.timestamp
    } : 'none');
    
    if (currentUserFix) {
      const minutesSinceUpdate = (Date.now() - currentUserFix.timestamp.getTime()) / 1000 / 60;
      locationContext.currentUserLocation = {
        latitude: currentUserFix.latitude,
        longitude: currentUserFix.longitude,
        timestamp: currentUserFix.timestamp.toISOString(),
        minutesSinceUpdate: Math.round(minutesSinceUpdate),
      };
    }

    for (const session of activeSessions) {
      console.log(`[RachelLocation] Processing session ${session.id}: ${session.name}`);
      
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

      console.log(`[RachelLocation] Session ${session.id} has ${members.length} accepted members`);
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

        const displayName = `${member.firstName || 'Unknown'} ${member.lastName || ''}`.trim();
        console.log(`[RachelLocation] Member ${displayName} (${member.userId}): ${latestFix ? 
          `lat=${latestFix.latitude.toFixed(6)}, lng=${latestFix.longitude.toFixed(6)}, timestamp=${latestFix.timestamp}` : 
          'no location fix found'}`);

        if (!latestFix) continue;

        const travelMode = determineTravelMode(latestFix.speed);
        const freshness = calculateFreshness(latestFix.timestamp);
        const minutesSinceUpdate = Math.round((Date.now() - latestFix.timestamp.getTime()) / 1000 / 60);

        // Add staleness warning if data is too old for safe decision-making
        if (freshness === 'stale' || freshness === 'critical') {
          const severity = freshness === 'critical' ? 'critical' : 'stale';
          const warning = freshness === 'critical'
            ? `Location is over 2 hours old (${minutesSinceUpdate} min). DO NOT make important decisions based on this data - it is too unreliable.`
            : `Location is ${minutesSinceUpdate} minutes old (1-2 hours). Use extreme caution when making time-sensitive decisions based on this data.`;
          
          locationContext.stalenessWarnings.push({
            userId: member.userId,
            displayName,
            minutesSinceUpdate,
            severity,
            warning,
          });
        }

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
          minutesSinceUpdate,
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
