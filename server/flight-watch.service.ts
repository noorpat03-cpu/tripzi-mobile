/**
 * FlightWatch Service - Real-time flight arrival detection
 * 
 * Monitors flights in real-time and triggers immediate notifications when aircraft land.
 * Uses OpenSky Network for primary tracking and AeroDataBox for fallback confirmation.
 * 
 * Key Features:
 * - Per-flight watchers that activate 60 minutes before scheduled arrival
 * - 15-20 second polling during final approach
 * - Immediate push + email notifications on landing detection
 * - Automatic watcher recovery after server restart
 */

import { db } from './db';
import { flightArrivalTracking, flightTracking, travelBookings, trips } from '../shared/schema';
import { eq, and, gte, lte, isNull, inArray, sql } from 'drizzle-orm';
import { OpenSkyService } from './opensky-service';
import { aerodataboxService } from './aerodatabox-service';
import { sendArrivalWelcome } from './resend-email-service';
import { pushNotificationService } from './push-notification-service';

interface FlightState {
  onGround: boolean;
  altitude: number;
  velocity: number;
  latitude: number;
  longitude: number;
  timestamp: number;
}

interface FlightWatcher {
  trackingId: number;
  bookingId: number;
  userId: string;
  tripId: number | null;
  flightNumber: string;
  icao24: string | null;
  scheduledArrivalUtc: Date;
  arrivalAirport: string;
  pollInterval: NodeJS.Timeout | null;
  lastState: FlightState | null;
  consecutiveGroundReadings: number;
}

class FlightWatchService {
  private activeWatchers: Map<number, FlightWatcher> = new Map();
  private openSkyService: OpenSkyService;
  private readonly POLL_INTERVAL_MS = 20000; // 20 seconds
  private readonly DEPARTURE_MONITORING_START_MINUTES = 90; // Start 90 mins before departure
  private readonly ARRIVAL_MONITORING_START_MINUTES = 60; // Start 60 mins before arrival
  private readonly MONITORING_END_MINUTES = 240; // End 240 mins (4 hours) after scheduled time
  private readonly LANDING_ALTITUDE_THRESHOLD = 100; // meters
  private readonly CONSECUTIVE_GROUND_READINGS_REQUIRED = 2; // Confirm landing with 2 consecutive readings
  
  // Track last known gate/time for change detection
  private lastKnownState: Map<number, {
    gate?: string;
    terminal?: string;
    departureTime?: string;
    arrivalTime?: string;
  }> = new Map();

  constructor() {
    this.openSkyService = new OpenSkyService();
  }

  /**
   * Initialize the service - recover active watchers from database
   */
  async initialize(): Promise<void> {
    console.log('🛬 [FlightWatch] Initializing service...');
    await this.recoverActiveWatchers();
    await this.scheduleUpcomingFlights();
    console.log('✅ [FlightWatch] Service initialized');
  }

  /**
   * Recover watchers that were monitoring before server restart
   */
  private async recoverActiveWatchers(): Promise<void> {
    try {
      const activeTracking = await db
        .select()
        .from(flightArrivalTracking)
        .where(
          and(
            eq(flightArrivalTracking.status, 'monitoring'),
            isNull(flightArrivalTracking.landedAt)
          )
        );

      console.log(`🔄 [FlightWatch] Recovering ${activeTracking.length} active watchers`);

      for (const tracker of activeTracking) {
        await this.startWatcher(tracker.flightTrackingId);
      }
    } catch (error) {
      console.error('❌ [FlightWatch] Error recovering watchers:', error);
    }
  }

  /**
   * Schedule watchers for upcoming flights (both departure and arrival monitoring)
   */
  private async scheduleUpcomingFlights(): Promise<void> {
    try {
      const now = new Date();
      
      // Check for flights departing in the next 90 minutes (departure monitoring)
      const departureWindow = new Date(now.getTime() + this.DEPARTURE_MONITORING_START_MINUTES * 60000);
      
      // Check for flights arriving in the next 60 minutes (arrival monitoring)
      const arrivalWindow = new Date(now.getTime() + this.ARRIVAL_MONITORING_START_MINUTES * 60000);

      // Find flights that need monitoring based on status
      const upcomingFlights = await db
        .select({
          trackingId: flightTracking.id,
          scheduledDepartureUtc: flightTracking.scheduledDepartureUtc,
          scheduledArrivalUtc: flightTracking.scheduledArrivalUtc,
          flightStatus: flightTracking.flightStatus,
        })
        .from(flightTracking)
        .where(
          and(
            // Monitor flights that are scheduled, delayed, or in-air (not yet landed)
            sql`${flightTracking.flightStatus} IN ('scheduled', 'delayed', 'in_air', 'boarding')`
          )
        );

      let scheduled = 0;
      for (const flight of upcomingFlights) {
        const shouldMonitorDeparture = new Date(flight.scheduledDepartureUtc) <= departureWindow;
        const shouldMonitorArrival = new Date(flight.scheduledArrivalUtc) <= arrivalWindow;
        
        if (shouldMonitorDeparture || shouldMonitorArrival) {
          // Check if already being tracked
          const existing = await db
            .select()
            .from(flightArrivalTracking)
            .where(eq(flightArrivalTracking.flightTrackingId, flight.trackingId))
            .limit(1);

          if (existing.length === 0) {
            await this.createTracker(flight.trackingId);
            scheduled++;
          }
        }
      }

      console.log(`📅 [FlightWatch] Scheduled ${scheduled} upcoming flights for monitoring`);
    } catch (error) {
      console.error('❌ [FlightWatch] Error scheduling upcoming flights:', error);
    }
  }

  /**
   * Create a tracker record for a flight (monitors both departure and arrival)
   */
  async createTracker(flightTrackingId: number): Promise<void> {
    try {
      const flight = await db
        .select()
        .from(flightTracking)
        .where(eq(flightTracking.id, flightTrackingId))
        .limit(1);

      if (flight.length === 0) {
        console.error(`❌ [FlightWatch] Flight tracking record ${flightTrackingId} not found`);
        return;
      }

      const flightData = flight[0];
      const now = new Date();
      const scheduledDeparture = new Date(flightData.scheduledDepartureUtc);
      const scheduledArrival = new Date(flightData.scheduledArrivalUtc);
      
      // Determine monitoring window based on which comes first
      const departureMonitoringStart = new Date(scheduledDeparture.getTime() - this.DEPARTURE_MONITORING_START_MINUTES * 60000);
      const arrivalMonitoringStart = new Date(scheduledArrival.getTime() - this.ARRIVAL_MONITORING_START_MINUTES * 60000);
      
      // Start from whichever comes first
      const monitoringStart = departureMonitoringStart < arrivalMonitoringStart ? departureMonitoringStart : arrivalMonitoringStart;
      const monitoringEnd = new Date(scheduledArrival.getTime() + this.MONITORING_END_MINUTES * 60000);

      await db.insert(flightArrivalTracking).values({
        flightTrackingId,
        bookingId: flightData.bookingId,
        userId: flightData.userId,
        tripId: flightData.tripId,
        flightNumber: flightData.flightNumber,
        icao24: flightData.icao24,
        callsign: flightData.callsign,
        monitoringWindowStart: monitoringStart,
        monitoringWindowEnd: monitoringEnd,
        status: 'scheduled',
      });

      console.log(`✅ [FlightWatch] Created tracker for flight ${flightData.flightNumber} (monitors from 90min pre-departure to arrival)`);
      
      // If monitoring window has already started, start watching immediately
      if (now >= monitoringStart) {
        await this.startWatcher(flightTrackingId);
      }
    } catch (error) {
      console.error(`❌ [FlightWatch] Error creating tracker:`, error);
    }
  }

  /**
   * Start monitoring a specific flight
   */
  async startWatcher(flightTrackingId: number): Promise<void> {
    if (this.activeWatchers.has(flightTrackingId)) {
      console.log(`⚠️ [FlightWatch] Watcher already active for flight tracking ${flightTrackingId}`);
      return;
    }

    try {
      const flight = await db
        .select()
        .from(flightTracking)
        .where(eq(flightTracking.id, flightTrackingId))
        .limit(1);

      if (flight.length === 0) {
        console.error(`❌ [FlightWatch] Flight tracking ${flightTrackingId} not found`);
        return;
      }

      const flightData = flight[0];

      const watcher: FlightWatcher = {
        trackingId: flightTrackingId,
        bookingId: flightData.bookingId,
        userId: flightData.userId,
        tripId: flightData.tripId,
        flightNumber: flightData.flightNumber,
        icao24: flightData.icao24,
        scheduledArrivalUtc: new Date(flightData.scheduledArrivalUtc),
        arrivalAirport: flightData.arrivalAirport,
        pollInterval: null,
        lastState: null,
        consecutiveGroundReadings: 0,
      };

      // Update tracker status to monitoring
      await db
        .update(flightArrivalTracking)
        .set({ 
          status: 'monitoring',
          updatedAt: new Date(),
        })
        .where(eq(flightArrivalTracking.flightTrackingId, flightTrackingId));

      // Start polling
      watcher.pollInterval = setInterval(
        () => this.pollFlight(watcher),
        this.POLL_INTERVAL_MS
      );

      this.activeWatchers.set(flightTrackingId, watcher);

      console.log(`🛫 [FlightWatch] Started monitoring ${flightData.flightNumber} (${flightData.departureAirport} → ${flightData.arrivalAirport})`);

      // Do initial poll immediately
      await this.pollFlight(watcher);
    } catch (error) {
      console.error(`❌ [FlightWatch] Error starting watcher:`, error);
    }
  }

  /**
   * Poll flight status from OpenSky Network
   */
  private async pollFlight(watcher: FlightWatcher): Promise<void> {
    try {
      // Update poll count
      await db
        .update(flightArrivalTracking)
        .set({ 
          pollCount: sql`${flightArrivalTracking.pollCount} + 1`,
          lastPolledAt: new Date(),
        })
        .where(eq(flightArrivalTracking.flightTrackingId, watcher.trackingId));

      let currentState: FlightState | null = null;

      // Try OpenSky Network first (if we have ICAO24)
      if (watcher.icao24) {
        const stateVector = await this.openSkyService.getAircraftState(watcher.icao24);
        
        if (stateVector) {
          currentState = {
            onGround: stateVector.on_ground,
            altitude: stateVector.geo_altitude || stateVector.baro_altitude || 0,
            velocity: stateVector.velocity || 0,
            latitude: stateVector.latitude || 0,
            longitude: stateVector.longitude || 0,
            timestamp: stateVector.time_position || Date.now() / 1000,
          };
        }
      }

      // Fallback to AeroDataBox if OpenSky doesn't have data
      if (!currentState) {
        const aeroData = await this.checkAeroDataBoxStatus(watcher);
        if (aeroData) {
          currentState = aeroData;
        }
      }

      if (!currentState) {
        console.log(`⚠️ [FlightWatch] No data for ${watcher.flightNumber}`);
        
        // CRITICAL FALLBACK: If no real-time data and arrival time has passed,
        // assume the flight has landed (prevents missing arrival notifications)
        const now = new Date();
        const scheduledArrival = new Date(watcher.scheduledArrivalUtc);
        const minutesSinceArrival = (now.getTime() - scheduledArrival.getTime()) / (1000 * 60);
        
        if (minutesSinceArrival > 30) {
          console.log(`🛬 [FlightWatch] ${watcher.flightNumber} - No tracking data but ${Math.floor(minutesSinceArrival)} minutes past scheduled arrival. Assuming landed.`);
          
          // Create synthetic landed state
          const syntheticState: FlightState = {
            onGround: true,
            altitude: 0,
            velocity: 0,
            latitude: 0,
            longitude: 0,
            timestamp: now.getTime() / 1000,
          };
          
          await this.handleLanding(watcher, syntheticState, 'scheduled_timeout');
        }
        
        return;
      }

      // Save state
      await db
        .update(flightArrivalTracking)
        .set({ 
          lastState: currentState,
          updatedAt: new Date(),
        })
        .where(eq(flightArrivalTracking.flightTrackingId, watcher.trackingId));

      // Check for gate changes, delays, and boarding alerts (from AeroDataBox)
      await this.checkForFlightChanges(watcher);
      
      // Check for landing
      await this.checkForLanding(watcher, currentState);

    } catch (error) {
      console.error(`❌ [FlightWatch] Error polling ${watcher.flightNumber}:`, error);
      
      // Update error count
      await db
        .update(flightArrivalTracking)
        .set({ 
          errorCount: sql`${flightArrivalTracking.errorCount} + 1`,
          lastError: error instanceof Error ? error.message : String(error),
          updatedAt: new Date(),
        })
        .where(eq(flightArrivalTracking.flightTrackingId, watcher.trackingId));
    }
  }
  
  /**
   * Check for gate changes, delays, and boarding alerts
   */
  private async checkForFlightChanges(watcher: FlightWatcher): Promise<void> {
    try {
      const departureDate = watcher.scheduledArrivalUtc.toISOString().split('T')[0];
      const flightData = await aerodataboxService.lookupFlight(watcher.flightNumber, departureDate);

      if (!flightData) {
        return;
      }

      const lastKnown = this.lastKnownState.get(watcher.trackingId) || {};
      const changes: string[] = [];

      // Check for gate changes
      if (flightData.departure?.gate && flightData.departure.gate !== lastKnown.gate) {
        if (lastKnown.gate) {
          changes.push(`gate_change:${lastKnown.gate}→${flightData.departure.gate}`);
          await this.sendGateChangeNotification(watcher, lastKnown.gate, flightData.departure.gate);
        }
        lastKnown.gate = flightData.departure.gate;
      }

      // Check for terminal changes
      if (flightData.departure?.terminal && flightData.departure.terminal !== lastKnown.terminal) {
        if (lastKnown.terminal) {
          changes.push(`terminal_change:${lastKnown.terminal}→${flightData.departure.terminal}`);
        }
        lastKnown.terminal = flightData.departure.terminal;
      }

      // Check for departure time changes/delays
      const scheduledDepartureTime = flightData.departure?.scheduledTime;
      const actualDepartureTime = flightData.departure?.actualTime || flightData.departure?.estimatedTime;
      
      if (scheduledDepartureTime && actualDepartureTime) {
        const scheduled = new Date(scheduledDepartureTime);
        const actual = new Date(actualDepartureTime);
        const delayMinutes = Math.floor((actual.getTime() - scheduled.getTime()) / (1000 * 60));
        
        if (delayMinutes > 15) { // Alert for delays >15 mins
          if (actualDepartureTime !== lastKnown.departureTime) {
            changes.push(`delay:${delayMinutes}mins`);
            await this.sendDelayNotification(watcher, delayMinutes, actual);
            lastKnown.departureTime = actualDepartureTime;
          }
        }
      }

      // Check for boarding alerts (30 mins before departure)
      if (flightData.departure?.scheduledTime) {
        const now = new Date();
        const departureTime = new Date(flightData.departure.scheduledTime);
        const minutesUntilDeparture = Math.floor((departureTime.getTime() - now.getTime()) / (1000 * 60));
        
        if (minutesUntilDeparture === 30 && !lastKnown.departureTime?.includes('boarding_alert')) {
          await this.sendBoardingAlertNotification(watcher, departureTime, flightData.departure.gate);
          lastKnown.departureTime = actualDepartureTime + ':boarding_alert';
        }
      }

      // Update last known state
      if (changes.length > 0) {
        this.lastKnownState.set(watcher.trackingId, lastKnown);
        console.log(`📢 [FlightWatch] ${watcher.flightNumber} changes: ${changes.join(', ')}`);
      }
    } catch (error) {
      console.error(`❌ [FlightWatch] Error checking flight changes:`, error);
    }
  }
  
  /**
   * Send gate change notification
   */
  private async sendGateChangeNotification(watcher: FlightWatcher, oldGate: string, newGate: string): Promise<void> {
    console.log(`🚪 [FlightWatch] Gate change: ${watcher.flightNumber} - ${oldGate} → ${newGate}`);
    
    try {
      // Send push notification
      await pushNotificationService.sendToUser(watcher.userId, {
        title: `Gate Change - ${watcher.flightNumber}`,
        body: `Your gate has changed from ${oldGate} to ${newGate}. Check airport monitors for updates.`,
        data: {
          type: 'gate_change',
          flightNumber: watcher.flightNumber,
          oldGate,
          newGate,
          tripId: watcher.tripId?.toString(),
        },
      });
      
      console.log(`✅ [FlightWatch] Gate change notification sent`);
    } catch (error) {
      console.error(`❌ [FlightWatch] Failed to send gate change notification:`, error);
    }
  }
  
  /**
   * Send departure delay notification
   */
  private async sendDelayNotification(watcher: FlightWatcher, delayMinutes: number, newDepartureTime: Date): Promise<void> {
    console.log(`⏰ [FlightWatch] Delay detected: ${watcher.flightNumber} - ${delayMinutes} minutes`);
    
    try {
      const newTimeStr = newDepartureTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      
      // Send push notification
      await pushNotificationService.sendToUser(watcher.userId, {
        title: `Flight Delayed - ${watcher.flightNumber}`,
        body: `Your flight is delayed by ${delayMinutes} minutes. New departure time: ${newTimeStr}`,
        data: {
          type: 'delay',
          flightNumber: watcher.flightNumber,
          delayMinutes: delayMinutes.toString(),
          newDepartureTime: newDepartureTime.toISOString(),
          tripId: watcher.tripId?.toString(),
        },
      });
      
      console.log(`✅ [FlightWatch] Delay notification sent`);
    } catch (error) {
      console.error(`❌ [FlightWatch] Failed to send delay notification:`, error);
    }
  }
  
  /**
   * Send boarding alert notification (30 mins before departure)
   */
  private async sendBoardingAlertNotification(watcher: FlightWatcher, departureTime: Date, gate?: string): Promise<void> {
    console.log(`🎫 [FlightWatch] Boarding alert: ${watcher.flightNumber}`);
    
    try {
      const departureStr = departureTime.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
      
      const gateInfo = gate ? ` at gate ${gate}` : '';
      
      // Send push notification
      await pushNotificationService.sendToUser(watcher.userId, {
        title: `Boarding Soon - ${watcher.flightNumber}`,
        body: `Your flight departs in 30 minutes${gateInfo}. Boarding typically begins now. Head to your gate!`,
        data: {
          type: 'boarding_alert',
          flightNumber: watcher.flightNumber,
          gate: gate || '',
          departureTime: departureTime.toISOString(),
          tripId: watcher.tripId?.toString(),
        },
      });
      
      console.log(`✅ [FlightWatch] Boarding alert sent`);
    } catch (error) {
      console.error(`❌ [FlightWatch] Failed to send boarding alert:`, error);
    }
  }

  /**
   * Check AeroDataBox for flight status
   */
  private async checkAeroDataBoxStatus(watcher: FlightWatcher): Promise<FlightState | null> {
    try {
      const departureDate = watcher.scheduledArrivalUtc.toISOString().split('T')[0];
      const flightData = await aerodataboxService.lookupFlight(watcher.flightNumber, departureDate);

      if (!flightData || !flightData.arrival) {
        return null;
      }

      // Check if flight has landed
      const hasLanded = flightData.status === 'Landed' || 
                       flightData.arrival.runwayTime || 
                       flightData.arrival.actualTime;

      return {
        onGround: hasLanded,
        altitude: hasLanded ? 0 : 10000, // Assume cruising altitude if not landed
        velocity: hasLanded ? 0 : 450, // Typical cruise speed
        latitude: 0,
        longitude: 0,
        timestamp: Date.now() / 1000,
      };
    } catch (error) {
      console.error(`❌ [FlightWatch] AeroDataBox error for ${watcher.flightNumber}:`, error);
      return null;
    }
  }

  /**
   * Check if aircraft has landed based on state
   */
  private async checkForLanding(watcher: FlightWatcher, currentState: FlightState): Promise<void> {
    const isOnGround = currentState.onGround && currentState.altitude < this.LANDING_ALTITUDE_THRESHOLD;

    if (isOnGround) {
      watcher.consecutiveGroundReadings++;
      
      if (watcher.consecutiveGroundReadings >= this.CONSECUTIVE_GROUND_READINGS_REQUIRED) {
        await this.handleLanding(watcher, currentState, 'opensky');
      } else {
        console.log(`🛬 [FlightWatch] ${watcher.flightNumber} on ground (${watcher.consecutiveGroundReadings}/${this.CONSECUTIVE_GROUND_READINGS_REQUIRED})`);
      }
    } else {
      watcher.consecutiveGroundReadings = 0;
    }

    watcher.lastState = currentState;
  }

  /**
   * Handle confirmed landing - send notifications immediately
   */
  private async handleLanding(
    watcher: FlightWatcher, 
    landingState: FlightState,
    method: 'opensky' | 'aerodatabox' | 'scheduled_timeout'
  ): Promise<void> {
    console.log(`🎉 [FlightWatch] LANDING DETECTED: ${watcher.flightNumber} - Method: ${method}`);

    const landedAt = new Date(landingState.timestamp * 1000);

    // Update tracker
    await db
      .update(flightArrivalTracking)
      .set({
        status: 'landed',
        landingDetectedAt: new Date(),
        landedAt,
        landingMethod: method,
        updatedAt: new Date(),
      })
      .where(eq(flightArrivalTracking.flightTrackingId, watcher.trackingId));

    // Send notifications immediately
    await this.sendLandingNotifications(watcher, landedAt);

    // Stop watcher
    this.stopWatcher(watcher.trackingId);
  }

  /**
   * Send push notification and email immediately on landing
   */
  private async sendLandingNotifications(watcher: FlightWatcher, landedAt: Date): Promise<void> {
    try {
      console.log(`📧 [FlightWatch] Sending landing notifications for ${watcher.flightNumber}`);

      let pushSent = false;
      let emailSent = false;

      // Get trip details for context
      let tripName = 'Your trip';
      let cityName = watcher.arrivalAirport;
      
      if (watcher.tripId) {
        const trip = await db
          .select()
          .from(trips)
          .where(eq(trips.id, watcher.tripId))
          .limit(1);
        
        if (trip.length > 0) {
          tripName = trip[0].name || tripName;
          cityName = trip[0].city || cityName;
        }
      }

      // Fetch fresh AeroDataBox data for gate/terminal/actual arrival time
      let gate: string | undefined;
      let terminal: string | undefined;
      let actualArrivalTime: string | undefined;
      let flightStatus = 'Landed';
      
      try {
        const departureDate = watcher.scheduledArrivalUtc.toISOString().split('T')[0];
        const flightData = await aerodataboxService.lookupFlight(watcher.flightNumber, departureDate);
        
        if (flightData?.arrival) {
          gate = flightData.arrival.gate || undefined;
          terminal = flightData.arrival.terminal || undefined;
          actualArrivalTime = flightData.arrival.actualTime || flightData.arrival.scheduledTime;
          flightStatus = flightData.status || 'Landed';
          console.log(`📊 [FlightWatch] AeroDataBox data: Gate ${gate || 'TBA'}, Terminal ${terminal || 'TBA'}`);
        }
      } catch (aeroError) {
        console.warn(`⚠️ [FlightWatch] Could not fetch AeroDataBox data for ${watcher.flightNumber}:`, aeroError);
      }
      
      // Get timezone context
      const { AirportTimezoneService } = await import('./airport-timezone-service');
      const { EffectiveTimezoneService } = await import('./effective-timezone-service');
      
      const userEffectiveTimezone = await EffectiveTimezoneService.getUserEffectiveTimezone(
        watcher.userId,
        new Date()
      );
      
      // Get arrival airport timezone with fallback to user effective timezone
      let arrivalTimezone = await AirportTimezoneService.getAirportTimezone(watcher.arrivalAirport);
      if (!arrivalTimezone) {
        console.warn(`⚠️ [FlightWatch] No timezone found for ${watcher.arrivalAirport}, using user effective timezone`);
        arrivalTimezone = userEffectiveTimezone;
      }
      
      // Format arrival time with timezone awareness
      const arrivalTimeFormatted = actualArrivalTime
        ? new Date(actualArrivalTime).toLocaleString('en-US', {
            timeZone: arrivalTimezone,
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short'
          })
        : landedAt.toLocaleString('en-US', {
            timeZone: arrivalTimezone,
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short'
          });

      // Send push notification
      try {
        const gateInfo = gate ? ` Gate ${gate}` : '';
        await pushNotificationService.sendToUser(watcher.userId, {
          title: `Welcome to ${cityName}! ✈️`,
          body: `Your flight ${watcher.flightNumber} has landed${gateInfo}. Rachel has transportation suggestions ready for you!`,
          data: {
            type: 'flight_arrival',
            flightNumber: watcher.flightNumber,
            tripId: watcher.tripId?.toString(),
            bookingId: watcher.bookingId.toString(),
            gate: gate,
            terminal: terminal,
          },
        });
        pushSent = true;
        console.log(`✅ [FlightWatch] Push notification sent to user ${watcher.userId}`);
      } catch (pushError) {
        console.error(`❌ [FlightWatch] Push notification failed:`, pushError);
      }

      // Send arrival welcome email with rich context
      try {
        const booking = await db
          .select()
          .from(travelBookings)
          .where(eq(travelBookings.id, watcher.bookingId))
          .limit(1);

        if (booking.length > 0) {
          await sendArrivalWelcome({
            userId: watcher.userId,
            cityName,
            airportCode: watcher.arrivalAirport,
            tripName,
            flightNumber: watcher.flightNumber,
            landedAt,
            arrivalTimeFormatted,
            gate,
            terminal,
            arrivalTimezone,
            userEffectiveTimezone,
            flightStatus,
          });
          emailSent = true;
          console.log(`✅ [FlightWatch] Welcome email sent to user ${watcher.userId}`);
        }
      } catch (emailError) {
        console.error(`❌ [FlightWatch] Email failed:`, emailError);
      }

      // Update notification status
      await db
        .update(flightArrivalTracking)
        .set({
          notificationsSent: pushSent || emailSent,
          pushNotificationSent: pushSent,
          emailSent: emailSent,
          notificationsSentAt: new Date(),
          status: 'completed',
          updatedAt: new Date(),
        })
        .where(eq(flightArrivalTracking.flightTrackingId, watcher.trackingId));

    } catch (error) {
      console.error(`❌ [FlightWatch] Error sending notifications:`, error);
    }
  }

  /**
   * Stop monitoring a flight
   */
  private stopWatcher(flightTrackingId: number): void {
    const watcher = this.activeWatchers.get(flightTrackingId);
    
    if (watcher?.pollInterval) {
      clearInterval(watcher.pollInterval);
      console.log(`🛑 [FlightWatch] Stopped monitoring ${watcher.flightNumber}`);
    }

    this.activeWatchers.delete(flightTrackingId);
  }

  /**
   * Periodic check for new flights to monitor
   */
  async checkForNewFlights(): Promise<void> {
    await this.scheduleUpcomingFlights();
    
    // Start any watchers that have entered their monitoring window
    const now = new Date();
    
    const readyToMonitor = await db
      .select()
      .from(flightArrivalTracking)
      .where(
        and(
          eq(flightArrivalTracking.status, 'scheduled'),
          lte(flightArrivalTracking.monitoringWindowStart, now)
        )
      );

    for (const tracker of readyToMonitor) {
      await this.startWatcher(tracker.flightTrackingId);
    }
  }

  /**
   * Cleanup completed and expired trackers
   */
  async cleanup(): Promise<void> {
    const now = new Date();
    
    // Find trackers that have exceeded their monitoring window without landing
    const expiredTrackers = await db
      .select()
      .from(flightArrivalTracking)
      .where(
        and(
          inArray(flightArrivalTracking.status, ['scheduled', 'monitoring']),
          lte(flightArrivalTracking.monitoringWindowEnd, now)
        )
      );

    for (const tracker of expiredTrackers) {
      // Mark as timeout and stop monitoring
      await db
        .update(flightArrivalTracking)
        .set({
          status: 'timeout',
          landingMethod: 'scheduled_timeout',
          landedAt: new Date(tracker.monitoringWindowEnd!),
          updatedAt: new Date(),
        })
        .where(eq(flightArrivalTracking.id, tracker.id));

      this.stopWatcher(tracker.flightTrackingId);
      
      console.log(`⏰ [FlightWatch] Timeout for flight tracking ${tracker.flightTrackingId}`);
    }
  }

  /**
   * Get service statistics
   */
  getStats() {
    return {
      activeWatchers: this.activeWatchers.size,
      watchers: Array.from(this.activeWatchers.values()).map(w => ({
        flightNumber: w.flightNumber,
        scheduledArrival: w.scheduledArrivalUtc,
        onGround: w.lastState?.onGround,
        altitude: w.lastState?.altitude,
      })),
    };
  }
}

// Export singleton instance
export const flightWatchService = new FlightWatchService();
