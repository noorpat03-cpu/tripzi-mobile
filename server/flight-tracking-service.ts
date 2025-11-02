import { db } from './db';
import { flightTracking, flightAlerts, travelBookings } from '../shared/schema';
import { eq, and, lte, gte, isNull } from 'drizzle-orm';
import { openskyAPI, OpenSkyFlightPosition } from './opensky-api';
import { aviationstackAPI, FlightStatusSummary } from './aviationstack-api';
import { generateEmergencyAlertSummary, generateDelayAlertSummary } from './flight-alert-ai';

export class FlightTrackingService {
  private readonly CACHE_TTL = 30 * 60 * 1000; // 30 minutes
  private readonly MAX_API_CALLS_PER_DAY = 4000; // OpenSky free limit
  
  async shouldTrackFlight(scheduledDepartureUtc: Date): Promise<boolean> {
    const now = new Date();
    const hoursUntilDeparture = (scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    return hoursUntilDeparture <= 24 && hoursUntilDeparture >= -6;
  }

  calculateNextCheckTime(scheduledDepartureUtc: Date): Date {
    const now = new Date();
    const hoursUntilDeparture = (scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    let intervalMinutes = 30;
    
    if (hoursUntilDeparture < 0) {
      intervalMinutes = 60;
    } else if (hoursUntilDeparture < 24) {
      intervalMinutes = 30;
    } else {
      intervalMinutes = 1440;
    }
    
    return new Date(now.getTime() + intervalMinutes * 60 * 1000);
  }

  async initializeFlightTracking(bookingId: number, userId: string, tripId: number | null) {
    try {
      const booking = await db.query.travelBookings.findFirst({
        where: eq(travelBookings.id, bookingId)
      });

      if (!booking || booking.type !== 'flight') {
        console.error(`❌ Booking ${bookingId} is not a flight booking`);
        return null;
      }

      const details = booking.details as any;
      if (!details?.departure_time || !details?.arrival_time) {
        console.error(`❌ Flight booking ${bookingId} missing required times`);
        return null;
      }

      const scheduledDepartureUtc = new Date(details.departure_time);
      const scheduledArrivalUtc = new Date(details.arrival_time);

      const shouldTrack = await this.shouldTrackFlight(scheduledDepartureUtc);
      const nextCheckAt = this.calculateNextCheckTime(scheduledDepartureUtc);

      const [trackingRecord] = await db.insert(flightTracking).values({
        bookingId,
        userId,
        tripId,
        airline: details.airline || 'Unknown',
        flightNumber: details.flight_number || '',
        departureAirport: details.from || '',
        arrivalAirport: details.to || '',
        scheduledDepartureUtc,
        scheduledArrivalUtc,
        departureTimezone: details.departure_timezone || null,
        arrivalTimezone: details.arrival_timezone || null,
        flightStatus: 'scheduled',
        trackingEnabled: shouldTrack,
        nextCheckAt,
        checkCount: 0,
        dataSourceHistory: [],
        lastApiPayload: {}
      }).returning();

      console.log(`✅ Initialized flight tracking for booking ${bookingId} (next check: ${nextCheckAt})`);
      
      // Create FlightWatch tracker for real-time arrival detection
      try {
        const { flightWatchService } = await import('./flight-watch.service');
        await flightWatchService.createTracker(trackingRecord.id);
        console.log(`✅ Created FlightWatch tracker for real-time arrival notifications`);
      } catch (watchError) {
        console.error('⚠️ Failed to create FlightWatch tracker:', watchError);
        // Non-fatal - flight tracking will still work
      }
      
      return trackingRecord;
    } catch (error) {
      console.error('❌ Error initializing flight tracking:', error);
      return null;
    }
  }

  async updateFlightStatusFromAviationStack(trackingId: number): Promise<FlightStatusSummary | null> {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) {
        console.error(`❌ Flight tracking ${trackingId} not found`);
        return null;
      }

      const flightDate = tracking.scheduledDepartureUtc.toISOString().split('T')[0];

      const status = await aviationstackAPI.getFlightStatus(
        tracking.airline,
        tracking.flightNumber,
        flightDate
      );

      if (!status) {
        console.log(`⚠️ No status data from AviationStack for ${tracking.airline}${tracking.flightNumber}`);
        return null;
      }

      const now = new Date();
      const nextCheckAt = this.calculateNextCheckTime(tracking.scheduledDepartureUtc);

      const dataSourceHistory = [
        ...(tracking.dataSourceHistory || []),
        {
          source: 'aviationstack',
          timestamp: now.getTime(),
          status: status.status
        }
      ].slice(-10);

      await db.update(flightTracking)
        .set({
          flightStatus: status.status,
          estimatedDepartureUtc: status.departureTime.estimated,
          actualDepartureUtc: status.departureTime.actual,
          estimatedArrivalUtc: status.arrivalTime.estimated,
          actualArrivalUtc: status.arrivalTime.actual,
          delayMinutes: status.delayMinutes,
          gate: status.gate,
          terminal: status.terminal,
          departureTimezone: status.timezone.departure,
          arrivalTimezone: status.timezone.arrival,
          icao24: status.icao24 || tracking.icao24,
          lastDataSource: 'aviationstack',
          dataSourceHistory,
          lastCheckedAt: now,
          nextCheckAt,
          checkCount: tracking.checkCount + 1,
          updatedAt: now
        })
        .where(eq(flightTracking.id, trackingId));

      console.log(`✅ Updated flight ${tracking.airline}${tracking.flightNumber} status: ${status.status}`);
      
      return status;
    } catch (error) {
      console.error('❌ Error updating flight status from AviationStack:', error);
      return null;
    }
  }

  async updateFlightPositionFromOpenSky(trackingId: number): Promise<OpenSkyFlightPosition | null> {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) {
        console.error(`❌ Flight tracking ${trackingId} not found`);
        return null;
      }

      let position: OpenSkyFlightPosition | null = null;

      if (tracking.icao24) {
        position = await openskyAPI.getFlightByIcao24(tracking.icao24);
      }

      if (!position && tracking.callsign) {
        position = await openskyAPI.getFlightByCallsign(tracking.callsign);
      }

      if (!position) {
        const positions = await openskyAPI.searchFlightsByAirlineAndNumber(
          tracking.airline,
          tracking.flightNumber
        );
        
        if (positions.length > 0) {
          position = positions[0];
        }
      }

      if (!position) {
        console.log(`⚠️ No position data from OpenSky for ${tracking.airline}${tracking.flightNumber}`);
        return null;
      }

      const now = new Date();
      const nextCheckAt = this.calculateNextCheckTime(tracking.scheduledDepartureUtc);

      const dataSourceHistory = [
        ...(tracking.dataSourceHistory || []),
        {
          source: 'opensky',
          timestamp: now.getTime(),
          status: position.onGround ? 'on_ground' : 'in_air'
        }
      ].slice(-10);

      await db.update(flightTracking)
        .set({
          icao24: position.icao24 || tracking.icao24,
          callsign: position.callsign || tracking.callsign,
          lastPosition: {
            latitude: position.latitude,
            longitude: position.longitude,
            altitude: position.altitude,
            velocity: position.velocity,
            heading: position.heading,
            timestamp: position.timestamp
          },
          lastDataSource: 'opensky',
          dataSourceHistory,
          lastCheckedAt: now,
          nextCheckAt,
          checkCount: tracking.checkCount + 1,
          updatedAt: now
        })
        .where(eq(flightTracking.id, trackingId));

      if (position.emergency) {
        await this.createEmergencyAlert(trackingId, position);
      }

      console.log(`✅ Updated flight ${tracking.airline}${tracking.flightNumber} position: (${position.latitude}, ${position.longitude})`);
      
      return position;
    } catch (error) {
      console.error('❌ Error updating flight position from OpenSky:', error);
      return null;
    }
  }

  async getFlightsNeedingCheck(): Promise<any[]> {
    const now = new Date();
    const cacheExpiry = new Date(now.getTime() - this.CACHE_TTL);
    
    const allFlights = await db.query.flightTracking.findMany();
    
    const eligibleFlights = [];
    
    for (const flight of allFlights) {
      const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
      const inTrackingWindow = hoursUntilDeparture <= 24 && hoursUntilDeparture >= -6;
      
      if (!inTrackingWindow) {
        continue;
      }
      
      if (!flight.trackingEnabled) {
        await db.update(flightTracking)
          .set({ trackingEnabled: true, updatedAt: now })
          .where(eq(flightTracking.id, flight.id));
        
        console.log(`✅ Enabled tracking for flight ${flight.airline}${flight.flightNumber} (entered 24h window)`);
      }
      
      const needsCheck = 
        flight.lastCheckedAt === null ||
        flight.nextCheckAt === null ||
        flight.nextCheckAt <= now ||
        (flight.lastCheckedAt && flight.lastCheckedAt <= cacheExpiry);
      
      if (needsCheck) {
        eligibleFlights.push(flight);
      }
    }

    console.log(`📋 Found ${eligibleFlights.length} flights needing status check`);
    
    return eligibleFlights;
  }

  async createEmergencyAlert(trackingId: number, position: OpenSkyFlightPosition) {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) return;

      const emergencyType = openskyAPI.getEmergencyType(position.squawk);
      if (!emergencyType) return;

      const existingAlert = (tracking.alertsSent || []).includes(`emergency_${emergencyType}`);
      if (existingAlert) {
        console.log(`⚠️ Emergency alert already sent for ${emergencyType}`);
        return;
      }

      const aiSummary = await generateEmergencyAlertSummary(
        tracking.airline,
        tracking.flightNumber,
        position.squawk || '',
        emergencyType,
        {
          latitude: position.latitude,
          longitude: position.longitude,
          altitude: position.altitude
        }
      );

      await db.insert(flightAlerts).values({
        flightTrackingId: trackingId,
        userId: tracking.userId,
        alertType: 'emergency',
        severity: 'critical',
        title: `Flight ${tracking.airline}${tracking.flightNumber} Emergency`,
        message: `EMERGENCY: Flight ${tracking.airline}${tracking.flightNumber} squawking ${position.squawk} (${emergencyType})`,
        aiSummary: aiSummary || undefined,
        alertData: {
          squawk: position.squawk,
          emergencyType,
          position: {
            latitude: position.latitude,
            longitude: position.longitude,
            altitude: position.altitude
          }
        },
        notificationSent: false
      });

      await db.update(flightTracking)
        .set({
          alertsSent: [...(tracking.alertsSent || []), `emergency_${emergencyType}`],
          lastAlertSentAt: new Date()
        })
        .where(eq(flightTracking.id, trackingId));

      console.log(`🚨 Created emergency alert for ${tracking.airline}${tracking.flightNumber}: ${emergencyType}`);
    } catch (error) {
      console.error('❌ Error creating emergency alert:', error);
    }
  }

  async createDelayAlert(trackingId: number, delayMinutes: number) {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) return;

      const delayThreshold = 30;
      if (delayMinutes < delayThreshold) return;

      const alertKey = `delay_${Math.floor(delayMinutes / 30) * 30}`;
      const existingAlert = (tracking.alertsSent || []).includes(alertKey);
      if (existingAlert) {
        console.log(`⚠️ Delay alert already sent for ${delayMinutes} minutes`);
        return;
      }

      const severity = delayMinutes >= 120 ? 'critical' : delayMinutes >= 60 ? 'warning' : 'info';

      const aiSummary = await generateDelayAlertSummary(
        tracking.airline,
        tracking.flightNumber,
        delayMinutes,
        tracking.scheduledDepartureUtc,
        tracking.estimatedDepartureUtc
      );

      await db.insert(flightAlerts).values({
        flightTrackingId: trackingId,
        userId: tracking.userId,
        alertType: 'delay',
        severity,
        title: `Flight ${tracking.airline}${tracking.flightNumber} Delayed`,
        message: `Flight ${tracking.airline}${tracking.flightNumber} delayed by ${delayMinutes} minutes`,
        aiSummary: aiSummary || undefined,
        alertData: {
          delayMinutes,
          originalDeparture: tracking.scheduledDepartureUtc,
          estimatedDeparture: tracking.estimatedDepartureUtc
        },
        notificationSent: false
      });

      await db.update(flightTracking)
        .set({
          alertsSent: [...(tracking.alertsSent || []), alertKey],
          lastAlertSentAt: new Date()
        })
        .where(eq(flightTracking.id, trackingId));

      console.log(`⏱️ Created delay alert for ${tracking.airline}${tracking.flightNumber}: ${delayMinutes} minutes`);
    } catch (error) {
      console.error('❌ Error creating delay alert:', error);
    }
  }

  async createCheckInReminder(trackingId: number): Promise<void> {
    try {
      const [tracking] = await db.select()
        .from(flightTracking)
        .where(eq(flightTracking.id, trackingId))
        .limit(1);

      if (!tracking) {
        console.error(`❌ Flight tracking not found for ID: ${trackingId}`);
        return;
      }

      // Check if reminder already sent
      const alertKey = 'check_in_reminder';
      if (tracking.alertsSent?.includes(alertKey)) {
        console.log(`⚠️ Check-in reminder already sent`);
        return;
      }

      const departureTime = tracking.scheduledDepartureUtc.toLocaleString('en-US', {
        timeZone: tracking.departureTimezone || 'UTC',
        dateStyle: 'full',
        timeStyle: 'short'
      });

      await db.insert(flightAlerts).values({
        flightTrackingId: trackingId,
        userId: tracking.userId,
        alertType: 'check_in_reminder',
        severity: 'info',
        title: `Check-in Reminder: ${tracking.airline}${tracking.flightNumber}`,
        message: `Your flight ${tracking.airline}${tracking.flightNumber} departs in 24 hours. Check-in now to secure your seat!`,
        aiSummary: `Time to check in! Your flight ${tracking.airline}${tracking.flightNumber} departs tomorrow at ${departureTime}. Most airlines allow online check-in 24 hours before departure.`,
        alertData: {
          departureTime: tracking.scheduledDepartureUtc,
          gate: tracking.gate,
          terminal: tracking.terminal
        },
        notificationSent: false
      });

      await db.update(flightTracking)
        .set({
          alertsSent: [...(tracking.alertsSent || []), alertKey],
          lastAlertSentAt: new Date()
        })
        .where(eq(flightTracking.id, trackingId));

      console.log(`✈️ Check-in reminder created for ${tracking.airline}${tracking.flightNumber}`);
    } catch (error) {
      console.error('❌ Error creating check-in reminder:', error);
    }
  }
}

export const flightTrackingService = new FlightTrackingService();
