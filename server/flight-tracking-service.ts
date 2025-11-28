import { db } from './db';
import { flightTracking, flightAlerts, travelBookings, flightApiComparisons } from '../shared/schema';
import { eq, and, lte, gte, isNull } from 'drizzle-orm';
import { openskyAPI, OpenSkyFlightPosition } from './opensky-api';
import { aviationstackAPI, FlightStatusSummary } from './aviationstack-api';
import { generateEmergencyAlertSummary, generateDelayAlertSummary } from './flight-alert-ai';

export class FlightTrackingService {
  private readonly CACHE_TTL = 30 * 60 * 1000; // 30 minutes
  private readonly MAX_API_CALLS_PER_DAY = 4000; // OpenSky free limit
  
  // SMART MONITORING WINDOWS: Start API polling late enough to avoid stale data
  // Flight APIs have no date scoping - they return data by flight number only
  // Starting too early means we might get yesterday's flight data
  private readonly DOMESTIC_MONITORING_HOURS = 8;    // Domestic: start 8 hours before departure
  private readonly INTERNATIONAL_MONITORING_HOURS = 12; // International: start 12 hours before departure
  
  /**
   * CRITICAL: Normalize flight status from various API providers to canonical states
   * APIs return different status strings that must map to our canonical set for notifications to work
   * 
   * Canonical states: 'scheduled', 'departed', 'in_air', 'landed', 'cancelled', 'diverted', 'delayed'
   */
  normalizeFlightStatus(rawStatus: string | null | undefined): string {
    if (!rawStatus) return 'scheduled';
    
    const status = rawStatus.toLowerCase().trim();
    
    // LANDED variants - CRITICAL for arrival notifications
    if (status === 'landed' || 
        status === 'arrived' || 
        status === 'on blocks' ||
        status === 'at gate' ||
        status === 'taxiing' ||
        status.includes('landed') ||
        status.includes('arrived')) {
      return 'landed';
    }
    
    // IN AIR variants
    if (status === 'in_air' || 
        status === 'in air' ||
        status === 'in-air' ||
        status === 'airborne' ||
        status === 'en route' ||
        status === 'enroute' ||
        status === 'active' ||
        status.includes('in flight') ||
        status.includes('in_flight')) {
      return 'in_air';
    }
    
    // DEPARTED variants
    if (status === 'departed' || 
        status === 'took off' ||
        status === 'takeoff' ||
        status === 'take off' ||
        status.includes('departed')) {
      return 'departed';
    }
    
    // CANCELLED variants
    if (status === 'cancelled' || 
        status === 'canceled' ||
        status.includes('cancel')) {
      return 'cancelled';
    }
    
    // DIVERTED variants
    if (status === 'diverted' || 
        status.includes('divert')) {
      return 'diverted';
    }
    
    // DELAYED variants
    if (status === 'delayed' || 
        status.includes('delay')) {
      return 'delayed';
    }
    
    // SCHEDULED / ON TIME variants
    if (status === 'scheduled' || 
        status === 'on time' ||
        status === 'on_time' ||
        status === 'confirmed' ||
        status === 'unknown') {
      return 'scheduled';
    }
    
    // Log unknown status for future mapping
    console.log(`⚠️ [StatusNormalize] Unknown status: "${rawStatus}" - defaulting to scheduled`);
    return 'scheduled';
  }
  
  // CRITICAL FIX #3: In-memory cache for AeroDataBox lookups (5-minute TTL)
  private readonly AERODATABOX_CACHE_TTL = 5 * 60 * 1000; // 5 minutes
  private aerodataboxCache: Map<string, { data: any, timestamp: number }> = new Map();
  
  // CRITICAL FIX #4: Track last logged interval to reduce verbosity
  private lastLoggedInterval: Map<string, number> = new Map();
  
  // Cache for airport country lookups (to avoid repeated DB calls)
  private airportCountryCache: Map<string, string> = new Map();
  
  /**
   * Determines if a flight is domestic (same country) or international (different countries)
   * Returns 'domestic', 'international', or 'unknown' if airports not found
   */
  async getFlightType(departureAirport: string, arrivalAirport: string): Promise<'domestic' | 'international' | 'unknown'> {
    try {
      const { airportDataService } = await import('./airport-data-service');
      
      // Check cache first
      let depCountry = this.airportCountryCache.get(departureAirport);
      let arrCountry = this.airportCountryCache.get(arrivalAirport);
      
      // Lookup if not cached
      if (!depCountry) {
        const depAirport = await airportDataService.getAirportByCode(departureAirport);
        if (depAirport?.country) {
          depCountry = depAirport.country;
          this.airportCountryCache.set(departureAirport, depCountry);
        }
      }
      
      if (!arrCountry) {
        const arrAirport = await airportDataService.getAirportByCode(arrivalAirport);
        if (arrAirport?.country) {
          arrCountry = arrAirport.country;
          this.airportCountryCache.set(arrivalAirport, arrCountry);
        }
      }
      
      if (!depCountry || !arrCountry) {
        console.log(`[FlightType] Unknown airports: ${departureAirport}→${arrivalAirport}, defaulting to international monitoring`);
        return 'unknown';
      }
      
      const isDomestic = depCountry === arrCountry;
      return isDomestic ? 'domestic' : 'international';
    } catch (error) {
      console.error(`[FlightType] Error determining flight type:`, error);
      return 'unknown';
    }
  }
  
  /**
   * Get the appropriate monitoring window based on flight type
   * Domestic: 8 hours, International/Unknown: 12 hours
   */
  async getMonitoringWindowHours(departureAirport: string, arrivalAirport: string): Promise<number> {
    const flightType = await this.getFlightType(departureAirport, arrivalAirport);
    
    if (flightType === 'domestic') {
      return this.DOMESTIC_MONITORING_HOURS;
    }
    // Default to international window for safety (prevents stale API data)
    return this.INTERNATIONAL_MONITORING_HOURS;
  }
  
  /**
   * Determines if we should actively poll APIs for flight status
   * CRITICAL: This is different from notification timing!
   * - API polling: Starts 8-12 hours before departure (to avoid stale data)
   * - 24h check-in notifications: Use scheduled times only, no API data needed
   */
  async shouldTrackFlight(scheduledDepartureUtc: Date, departureAirport?: string, arrivalAirport?: string): Promise<boolean> {
    const now = new Date();
    const hoursUntilDeparture = (scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    // Get the appropriate monitoring window for this flight
    let monitoringWindow = this.INTERNATIONAL_MONITORING_HOURS; // Default to safer international window
    if (departureAirport && arrivalAirport) {
      monitoringWindow = await this.getMonitoringWindowHours(departureAirport, arrivalAirport);
    }
    
    // Only start API polling within the smart monitoring window
    // After departure, track for up to 6 hours (to capture landing data)
    const shouldTrack = hoursUntilDeparture <= monitoringWindow && hoursUntilDeparture >= -6;
    
    if (!shouldTrack && hoursUntilDeparture > monitoringWindow) {
      // Flight is too far out - don't poll APIs yet to avoid stale data
      return false;
    }
    
    return shouldTrack;
  }

  calculateNextCheckTime(scheduledDepartureUtc: Date, flightKey?: string, monitoringWindowHours?: number): Date {
    const now = new Date();
    const hoursUntilDeparture = (scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
    
    // Use provided monitoring window or default to international (12h) for safety
    const monitoringWindow = monitoringWindowHours || this.INTERNATIONAL_MONITORING_HOURS;
    
    let intervalMinutes = 30;
    
    // If flight is outside the smart monitoring window, don't schedule API checks
    // Instead, schedule the next check for when the flight enters the monitoring window
    if (hoursUntilDeparture > monitoringWindow) {
      // Calculate when the flight enters the monitoring window
      const enterWindowMs = (hoursUntilDeparture - monitoringWindow) * 60 * 60 * 1000;
      return new Date(now.getTime() + enterWindowMs + 60000); // +1 min buffer
    }
    
    if (hoursUntilDeparture < 0 && hoursUntilDeparture > -8) {
      // In-flight or recently landed: AGGRESSIVE 5-min intervals for real-time arrival/gate updates
      // NOTE: FlightWatch handles landing detection with 20-second polling
      // This 5-min interval is for Aviationstack status/gate/baggage updates
      intervalMinutes = 5;
    } else if (hoursUntilDeparture < 1.5) {
      // CRITICAL 90-MINUTE WINDOW: 5 min intervals for near-real-time updates
      intervalMinutes = 5;
    } else if (hoursUntilDeparture < 3) {
      // CRITICAL FIX: 1.5-3h before departure - 5 min intervals (tighter monitoring)
      intervalMinutes = 5;
    } else if (hoursUntilDeparture < 6) {
      // CRITICAL FIX: 3-6h before departure - 10 min intervals (catch delays early)
      intervalMinutes = 10;
    } else if (hoursUntilDeparture < monitoringWindow) {
      // Within monitoring window but > 6h: 15 min intervals
      intervalMinutes = 15;
    } else {
      // Should not reach here due to window check above, but fallback
      intervalMinutes = 30;
    }
    
    // CRITICAL FIX #4: Only log interval changes, not every calculation
    if (flightKey) {
      const lastInterval = this.lastLoggedInterval.get(flightKey);
      if (lastInterval !== intervalMinutes) {
        this.lastLoggedInterval.set(flightKey, intervalMinutes);
        
        // Log interval tier changes
        if (intervalMinutes === 5 && hoursUntilDeparture < 1.5) {
          console.log(`⚡ ${flightKey}: Entering 90-min critical window - 5-min polling`);
        } else if (intervalMinutes === 5 && hoursUntilDeparture < 3) {
          console.log(`⚡ ${flightKey}: 1.5-3h before departure - 5-min polling`);
        } else if (intervalMinutes === 10) {
          console.log(`⏰ ${flightKey}: 3-6h before departure - 10-min polling`);
        } else if (intervalMinutes === 15) {
          console.log(`⏰ ${flightKey}: 6-${monitoringWindow}h before departure - 15-min polling`);
        }
      }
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
      
      const departureAirport = details.from || '';
      const arrivalAirport = details.to || '';

      // Use smart monitoring windows based on domestic/international
      const monitoringWindow = await this.getMonitoringWindowHours(departureAirport, arrivalAirport);
      const shouldTrack = await this.shouldTrackFlight(scheduledDepartureUtc, departureAirport, arrivalAirport);
      const nextCheckAt = this.calculateNextCheckTime(scheduledDepartureUtc, `${details.airline}${details.flight_number}`, monitoringWindow);

      const [trackingRecord] = await db.insert(flightTracking).values({
        bookingId,
        userId,
        tripId,
        airline: details.airline || 'Unknown',
        flightNumber: details.flight_number || '',
        departureAirport,
        arrivalAirport,
        scheduledDepartureUtc,
        scheduledArrivalUtc,
        departureTimezone: details.departure_timezone || null,
        arrivalTimezone: details.arrival_timezone || null,
        flightStatus: 'scheduled',
        // ALWAYS enable tracking - cron will determine if within smart monitoring window for API polling
        trackingEnabled: true,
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

  /**
   * CRITICAL FIX: Use AeroDataBox for accurate delay detection with Aviationstack cross-verification
   * AeroDataBox provides `revisedTime` field which is most reliable, but may be missing
   * CRITICAL FIX #3: Added in-memory caching with 5-minute TTL to avoid rate limits
   * MULTI-SOURCE FIX: Always verify with Aviationstack if no revisedTime within 6h of departure
   * SCRAPER INTEGRATION: Try airline-specific web scraper first (most accurate), fallback to AeroDataBox
   */
  async updateFlightStatusFromAeroDataBox(trackingId: number): Promise<any> {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) {
        console.error(`❌ Flight tracking ${trackingId} not found`);
        return null;
      }

      // ============================================================
      // SCRAPER INTEGRATION: Try airline-specific scraper first
      // ============================================================
      const now = new Date();
      const hoursUntilDeparture = (tracking.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
      
      // Only use scrapers within 24h of departure (most critical period)
      if (hoursUntilDeparture >= 0 && hoursUntilDeparture < 24) {
        try {
          const { AirlineDataService } = await import('./shared-data-utils');
          const { getScraperForAirline, hasScraperForAirline } = await import('./airline-scrapers/scraper-registry');
          const { scraperMonitor } = await import('./airline-scrapers/scraper-monitor');
          const { jitScraperGenerator } = await import('./airline-scrapers/jit-scraper-generator');
          
          const airlineCode = AirlineDataService.getAirlineCode(tracking.airline);
          
          console.log(`🔍 [Scraper] Checking for scraper: ${tracking.airline} → ${airlineCode}`);
          
          // Check if scraper is enabled
          if (!scraperMonitor.isScraperEnabled(airlineCode)) {
            console.warn(`🚫 [Scraper] ${airlineCode} scraper is disabled - falling back to AeroDataBox`);
          } else {
            let scraper = null;
            
            // Check if scraper exists in registry
            if (hasScraperForAirline(airlineCode)) {
              scraper = getScraperForAirline(airlineCode);
              console.log(`✅ [Scraper] Found existing scraper for ${airlineCode}`);
            } else {
              // Try JIT generation for unknown airlines
              console.log(`⚡ [JIT] No scraper found for ${airlineCode}, attempting JIT generation...`);
              const generated = await jitScraperGenerator.generateAndRegisterScraper(airlineCode, tracking.airline);
              
              if (generated) {
                scraper = getScraperForAirline(airlineCode);
                console.log(`✅ [JIT] Successfully generated and registered scraper for ${airlineCode}`);
              } else {
                console.warn(`⚠️ [JIT] Failed to generate scraper for ${airlineCode} - falling back to AeroDataBox`);
              }
            }
            
            // If we have a scraper, try to use it
            if (scraper) {
              console.log(`🌐 [Scraper] Attempting to scrape ${airlineCode}${tracking.flightNumber}...`);
              
              try {
                const scrapedData = await scraper.scrapeWithTimeout(
                  tracking.flightNumber,
                  tracking.scheduledDepartureUtc
                );
                
                if (scrapedData) {
                  console.log(`✅ [Scraper] Successfully scraped ${airlineCode}${tracking.flightNumber}:`, {
                    status: scrapedData.status,
                    delayMinutes: scrapedData.delayMinutes,
                    confidence: scrapedData.confidence
                  });
                  
                  // Use scraped data if confidence is high or medium
                  if (scrapedData.confidence === 'high' || scrapedData.confidence === 'medium') {
                    scraperMonitor.recordSuccess(
                      airlineCode,
                      scrapedData.delayMinutes,
                      scrapedData.confidence
                    );
                    
                    // Update flight tracking with scraped data
                    const flightKey = `${tracking.airline}${tracking.flightNumber}`;
                    const nextCheckAt = this.calculateNextCheckTime(tracking.scheduledDepartureUtc, flightKey);
                    
                    await db.update(flightTracking)
                      .set({
                        flightStatus: scrapedData.status,
                        delayMinutes: scrapedData.delayMinutes,
                        gate: scrapedData.gate || tracking.gate,
                        terminal: scrapedData.terminal || tracking.terminal,
                        lastDataSource: scrapedData.source,
                        dataSourceHistory: [
                          ...(tracking.dataSourceHistory || []),
                          {
                            source: scrapedData.source,
                            timestamp: scrapedData.timestamp,
                            status: scrapedData.status,
                            delayMinutes: scrapedData.delayMinutes,
                            confidence: scrapedData.confidence
                          }
                        ].slice(-10),
                        lastCheckedAt: now,
                        nextCheckAt,
                        checkCount: tracking.checkCount + 1,
                        updatedAt: now
                      })
                      .where(eq(flightTracking.id, trackingId));
                    
                    console.log(`✅ [Scraper] Updated flight tracking with scraped data (${scrapedData.confidence} confidence)`);
                    
                    await scraper.closeBrowser();
                    
                    return {
                      success: true,
                      delayMinutes: scrapedData.delayMinutes,
                      dataSource: scrapedData.source,
                      confidence: scrapedData.confidence
                    };
                  } else {
                    console.warn(`⚠️ [Scraper] Low confidence (${scrapedData.confidence}) - falling back to AeroDataBox`);
                    scraperMonitor.recordFailure(airlineCode, 'no_data');
                  }
                  
                  await scraper.closeBrowser();
                } else {
                  console.warn(`⚠️ [Scraper] No data returned from ${airlineCode} scraper`);
                  scraperMonitor.recordFailure(airlineCode, 'no_data');
                }
              } catch (scraperError: any) {
                console.error(`❌ [Scraper] Error scraping ${airlineCode}:`, scraperError.message);
                
                // Determine failure reason
                const errorMsg = scraperError.message.toLowerCase();
                let failureReason: 'captcha' | 'timeout' | 'error' | 'no_data' = 'error';
                
                if (errorMsg.includes('captcha')) {
                  failureReason = 'captcha';
                } else if (errorMsg.includes('timeout')) {
                  failureReason = 'timeout';
                }
                
                scraperMonitor.recordFailure(airlineCode, failureReason);
                
                if (scraper) {
                  await scraper.closeBrowser();
                }
              }
            }
          }
        } catch (importError) {
          console.error(`❌ [Scraper] Failed to import scraper modules:`, importError);
        }
      }
      
      // ============================================================
      // FALLBACK: AeroDataBox (original implementation)
      // ============================================================
      console.log(`📡 [AeroDataBox] Falling back to AeroDataBox for ${tracking.airline}${tracking.flightNumber}`);


      const flightDate = tracking.scheduledDepartureUtc.toISOString().split('T')[0];
      const cacheKey = `${tracking.airline}${tracking.flightNumber}_${flightDate}`;
      
      // CRITICAL FIX #3: Check cache first (5-minute TTL)
      const cached = this.aerodataboxCache.get(cacheKey);
      
      let flights: any;
      
      if (cached && (now.getTime() - cached.timestamp) < this.AERODATABOX_CACHE_TTL) {
        // Use cached data
        flights = cached.data;
        console.log(`✅ [CACHE HIT] Using cached AeroDataBox data for ${tracking.airline}${tracking.flightNumber} (age: ${Math.round((now.getTime() - cached.timestamp) / 1000)}s)`);
      } else {
        // Cache miss or stale - make API call
        console.log(`📡 [API CALL] Fetching fresh AeroDataBox data for ${tracking.airline}${tracking.flightNumber}`);
        
        const { AerodataboxService } = await import('./aerodatabox-service');
        const aerodatabox = new AerodataboxService();
        
        flights = await aerodatabox.lookupFlight(
          tracking.airline,
          tracking.flightNumber,
          flightDate
        );
        
        // Update cache
        if (flights && flights.length > 0) {
          this.aerodataboxCache.set(cacheKey, {
            data: flights,
            timestamp: now.getTime()
          });
        }
      }

      if (!flights || flights.length === 0) {
        console.log(`⚠️ No flight data from AeroDataBox for ${tracking.airline}${tracking.flightNumber}`);
        return null;
      }

      const flight = flights[0];

      // CRITICAL: Calculate delay using revisedTime (estimated departure)
      let delayMinutes = 0;
      let estimatedDepartureUtc: Date | null = null;
      let dataSource = 'aerodatabox';
      let confidence: 'high' | 'medium' | 'low' = flight.delayDetection?.confidence || 'low';
      
      if (flight.departure.estimatedTime) {
        // Parse both times to calculate delay
        const scheduled = new Date(flight.departure.scheduledTime);
        const estimated = new Date(flight.departure.estimatedTime);
        delayMinutes = Math.round((estimated.getTime() - scheduled.getTime()) / (1000 * 60));
        estimatedDepartureUtc = estimated;
        
        console.log(`🕒 [AeroDataBox] Delay calculation: ${flight.departure.scheduledTime} → ${flight.departure.estimatedTime} = ${delayMinutes} minutes (confidence: ${confidence})`);
      }

      // MULTI-SOURCE CRITICAL FIX: Check if we need cross-verification with Aviationstack (reuse hoursUntilDeparture from line 167)
      const isWithinCriticalWindow = hoursUntilDeparture >= 0 && hoursUntilDeparture < 6;
      const needsVerification = flight.delayDetection?.needsVerification || false;
      
      if (isWithinCriticalWindow && needsVerification) {
        console.warn(`⚠️ [Multi-Source] ${tracking.airline}${tracking.flightNumber} within 6h critical window with unreliable delay data - verifying with Aviationstack...`);
        
        try {
          // Call Aviationstack for verification
          const aviationstackStatus = await aviationstackAPI.getFlightStatus(
            tracking.airline,
            tracking.flightNumber,
            flightDate
          );
          
          if (aviationstackStatus) {
            const aviationstackDelay = aviationstackStatus.delayMinutes || 0;
            
            console.log(`📊 [Cross-Verification] AeroDataBox: ${delayMinutes}min delay | Aviationstack: ${aviationstackDelay}min delay`);
            
            // CRITICAL: If Aviationstack shows significant delay (>=15min) but AeroDataBox doesn't, trust Aviationstack
            if (aviationstackDelay >= 15 && delayMinutes < 15) {
              console.warn(`🚨 [DISCREPANCY DETECTED] Aviationstack shows ${aviationstackDelay}min delay but AeroDataBox shows ${delayMinutes}min - trusting Aviationstack`);
              
              delayMinutes = aviationstackDelay;
              estimatedDepartureUtc = aviationstackStatus.departureTime.estimated;
              dataSource = 'aviationstack_verification';
              confidence = 'medium';
              
              console.log(`✅ [Aviationstack] Delay detected: ${delayMinutes} minutes (fallback source)`);
            } else if (Math.abs(aviationstackDelay - delayMinutes) > 10) {
              // Log discrepancies for debugging
              console.warn(`⚠️ [Data Quality Warning] Delay mismatch: AeroDataBox ${delayMinutes}min vs Aviationstack ${aviationstackDelay}min`);
            } else {
              console.log(`✅ [Cross-Verification] Delay data consistent between sources (${delayMinutes}min)`);
            }
          } else {
            console.warn(`⚠️ [Aviationstack] No verification data available for ${tracking.airline}${tracking.flightNumber}`);
          }
        } catch (verifyError) {
          console.error(`❌ [Aviationstack] Verification failed:`, verifyError);
          // Continue with AeroDataBox data
        }
      }

      const flightKey = `${tracking.airline}${tracking.flightNumber}`;
      const nextCheckAt = this.calculateNextCheckTime(tracking.scheduledDepartureUtc, flightKey);

      const dataSourceHistory = [
        ...(tracking.dataSourceHistory || []),
        {
          source: dataSource,
          timestamp: now.getTime(),
          status: flight.status,
          delayMinutes,
          confidence
        }
      ].slice(-10);

      await db.update(flightTracking)
        .set({
          flightStatus: flight.status,
          estimatedDepartureUtc,
          actualDepartureUtc: flight.departure.actualTime ? new Date(flight.departure.actualTime) : null,
          estimatedArrivalUtc: flight.arrival.estimatedTime ? new Date(flight.arrival.estimatedTime) : null,
          actualArrivalUtc: flight.arrival.actualTime ? new Date(flight.arrival.actualTime) : null,
          delayMinutes,
          gate: flight.departure.gate || tracking.gate,
          terminal: flight.departure.terminal || tracking.terminal,
          arrivalGate: flight.arrival.gate || tracking.arrivalGate,
          arrivalTerminal: flight.arrival.terminal || tracking.arrivalTerminal,
          lastDataSource: dataSource,
          dataSourceHistory,
          lastCheckedAt: now,
          nextCheckAt,
          checkCount: tracking.checkCount + 1,
          updatedAt: now
        })
        .where(eq(flightTracking.id, trackingId));

      const sourceLabel = dataSource === 'aviationstack_verification' 
        ? 'Aviationstack (verified)' 
        : `AeroDataBox (${confidence} confidence)`;
      
      console.log(`✅ [${sourceLabel}] Updated ${tracking.airline}${tracking.flightNumber}: ${flight.status} (${delayMinutes > 0 ? `+${delayMinutes}min delay` : 'on time'})`);
      
      return {
        status: flight.status,
        delayMinutes,
        gate: flight.departure.gate,
        terminal: flight.departure.terminal,
        dataSource,
        confidence,
        needsVerification
      };
    } catch (error) {
      console.error('❌ Error updating flight status from AeroDataBox:', error);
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

      // Extract airline IATA code from flight number (e.g., "AS362" → "AS")
      // flight_number is stored as "AS362" (includes airline code)
      const airlineIataMatch = tracking.flightNumber.match(/^([A-Z]{2})/);
      const airlineIata = airlineIataMatch ? airlineIataMatch[1] : tracking.flightNumber.substring(0, 2);
      const numericFlightNumber = tracking.flightNumber.replace(/^[A-Z]+/, '');

      // Don't pass date parameter - Aviationstack returns most recent flight data
      // This handles timezone complexities better (e.g., flight scheduled for 00:33 UTC tomorrow
      // but departing "today" in local time)
      const status = await aviationstackAPI.getFlightStatus(
        airlineIata,
        numericFlightNumber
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
          arrivalGate: status.arrivalGate,
          arrivalTerminal: status.arrivalTerminal,
          baggageClaim: status.baggageClaim,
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

  /**
   * Check inbound aircraft status - critical for connecting flights and same-aircraft routing
   * If the plane from the previous leg is delayed, this flight will also be delayed
   */
  async checkInboundAircraftStatus(trackingId: number): Promise<{
    inboundFlightNumber: string | null;
    inboundStatus: string | null;
    inboundDelay: number | null;
    willAffectDeparture: boolean;
  } | null> {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) {
        // Can't track inbound without tracking record
        return null;
      }

      const flightDate = tracking.scheduledDepartureUtc.toISOString().split('T')[0];
      
      // Extract airline IATA code from flight number (e.g., "AS362" → "AS", "B6123" → "B6", "9W123" → "9W")
      // Supports alphanumeric codes: letters (AA, DL) and mixed (B6, 9W)
      let airlineIataCode = tracking.flightNumber.match(/^([A-Z0-9]{2})/i)?.[1]?.toUpperCase();
      
      // Fallback 1: Check booking details for airline code
      if (!airlineIataCode && tracking.bookingId) {
        try {
          const booking = await db.query.travelBookings.findFirst({
            where: eq(require('../shared/schema').travelBookings.id, tracking.bookingId)
          });
          
          if (booking?.details && typeof booking.details === 'object') {
            const details = booking.details as any;
            airlineIataCode = details.airlineCode || details.airline_code || details.carrierCode;
          }
        } catch (err) {
          console.warn('⚠️ Could not fetch booking details for airline code');
        }
      }
      
      // Fallback 2: Map airline name to IATA code
      if (!airlineIataCode) {
        const airlineCodeMap: Record<string, string> = {
          'Alaska Airlines': 'AS',
          'American Airlines': 'AA',
          'United Airlines': 'UA',
          'Delta': 'DL',
          'Delta Airlines': 'DL',
          'Southwest': 'WN',
          'Southwest Airlines': 'WN',
          'JetBlue': 'B6',
          'JetBlue Airways': 'B6',
          'Spirit Airlines': 'NK',
          'Frontier Airlines': 'F9',
          'Hawaiian Airlines': 'HA',
          'Turkish Airlines': 'TK',
          'EgyptAir': 'MS',
          'Lufthansa': 'LH',
          'British Airways': 'BA',
          'Air France': 'AF',
          'KLM': 'KL',
          'Emirates': 'EK',
          'Qatar Airways': 'QR',
          'Singapore Airlines': 'SQ',
          'Cathay Pacific': 'CX',
          'Ryanair': 'FR',
          'easyJet': 'U2',
          'Wizz Air': 'W6',
          'Vueling': 'VY',
          'Iberia': 'IB',
          'Alitalia': 'AZ',
          'TAP Air Portugal': 'TP',
          'Swiss': 'LX',
          'Austrian Airlines': 'OS',
          'Scandinavian Airlines': 'SK',
          'Finnair': 'AY',
          'LOT Polish Airlines': 'LO',
          'Air Canada': 'AC',
          'WestJet': 'WS',
          'ANA': 'NH',
          'Japan Airlines': 'JL',
          'Korean Air': 'KE',
          'Asiana Airlines': 'OZ',
          'Qantas': 'QF',
          'Virgin Australia': 'VA',
          'Air New Zealand': 'NZ',
          'LATAM': 'LA',
          'Avianca': 'AV',
          'Copa Airlines': 'CM'
        };
        
        airlineIataCode = airlineCodeMap[tracking.airline];
      }
      
      if (!airlineIataCode) {
        console.warn(`⚠️ Could not extract airline IATA code from flight "${tracking.flightNumber}" or airline name "${tracking.airline}"`);
        return null;
      }
      
      console.log(`[Inbound Check] Looking for inbound aircraft for ${airlineIataCode}${tracking.flightNumber.substring(2)} arriving at ${tracking.departureAirport}`);
      
      // Use AviationStack to get aircraft routing for the day
      const inboundData = await aviationstackAPI.getInboundAircraftStatus(
        airlineIataCode,
        tracking.flightNumber,
        flightDate,
        tracking.departureAirport
      );

      if (!inboundData) {
        console.log(`ℹ️  No inbound aircraft data for ${tracking.airline}${tracking.flightNumber}`);
        return null;
      }

      const willAffectDeparture = inboundData.delayMinutes ? inboundData.delayMinutes > 15 : false;
      
      if (willAffectDeparture) {
        console.warn(`⚠️ Inbound aircraft ${inboundData.flightNumber} delayed ${inboundData.delayMinutes}min - may affect ${tracking.flightNumber} departure`);
        
        // Create proactive alert
        await this.createInboundDelayAlert(
          trackingId, 
          inboundData.flightNumber, 
          inboundData.delayMinutes
        );
      }

      return {
        inboundFlightNumber: inboundData.flightNumber,
        inboundStatus: inboundData.status,
        inboundDelay: inboundData.delayMinutes,
        willAffectDeparture
      };
    } catch (error) {
      console.error('❌ Error checking inbound aircraft:', error);
      return null;
    }
  }

  async createInboundDelayAlert(trackingId: number, inboundFlightNumber: string, delayMinutes: number): Promise<void> {
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) return;

      // Check if alert already exists
      const existingAlert = await db.query.flightAlerts.findFirst({
        where: and(
          eq(flightAlerts.flightTrackingId, trackingId),
          eq(flightAlerts.alertType, 'inbound_delay')
        )
      });

      if (existingAlert) {
        console.log(`ℹ️  Inbound delay alert already exists for flight ${tracking.flightNumber}`);
        return;
      }

      const title = `⚠️ Possible Delay: ${tracking.airline} ${tracking.flightNumber}`;
      const message = `The inbound aircraft (${inboundFlightNumber}) arriving at ${tracking.departureAirport} is delayed by ${delayMinutes} minutes. Your flight ${tracking.flightNumber} may be affected.`;
      
      const aiSummary = await generateDelayAlertSummary(
        tracking.airline,
        tracking.flightNumber,
        delayMinutes,
        tracking.scheduledDepartureUtc,
        tracking.estimatedDepartureUtc || tracking.scheduledDepartureUtc
      );

      await db.insert(flightAlerts).values({
        flightTrackingId: trackingId,
        bookingId: tracking.bookingId,
        userId: tracking.userId,
        tripId: tracking.tripId,
        alertType: 'inbound_delay',
        severity: delayMinutes >= 60 ? 'critical' : 'warning',
        title,
        message,
        aiSummary: aiSummary || undefined,
        alertData: {
          inboundFlightNumber,
          delayMinutes,
          timestamp: new Date().toISOString()
        },
        notificationSent: false
      });

      console.log(`✅ Created inbound delay alert for ${tracking.airline}${tracking.flightNumber}`);
    } catch (error) {
      console.error('❌ Error creating inbound delay alert:', error);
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

  /**
   * DUAL-SOURCE VALIDATION SYSTEM
   * Queries both AeroDataBox and Aviationstack in parallel, compares results,
   * applies intelligent decision logic, and logs for future API consolidation analysis
   */
  async updateFlightStatusDualSource(trackingId: number): Promise<any> {
    const startTime = Date.now();
    
    try {
      const tracking = await db.query.flightTracking.findFirst({
        where: eq(flightTracking.id, trackingId)
      });

      if (!tracking) {
        console.error(`❌ Flight tracking ${trackingId} not found`);
        return null;
      }

      const flightDate = tracking.scheduledDepartureUtc.toISOString().split('T')[0];
      
      console.log(`🔄 [Dual-Source] Querying both APIs for ${tracking.airline}${tracking.flightNumber}`);
      
      // ============================================================
      // STEP 1: Query both APIs in parallel for speed
      // ============================================================
      const [aeroResult, avioResult] = await Promise.allSettled([
        // AeroDataBox query
        (async () => {
          const aeroStart = Date.now();
          try {
            const { AerodataboxService } = await import('./aerodatabox-service');
            const aerodatabox = new AerodataboxService();
            const flights = await aerodatabox.lookupFlight(
              tracking.airline,
              tracking.flightNumber,
              flightDate
            );
            return {
              data: flights?.[0] || null,
              responseTime: Date.now() - aeroStart,
              error: null
            };
          } catch (error: any) {
            return {
              data: null,
              responseTime: Date.now() - aeroStart,
              error: error.message
            };
          }
        })(),
        
        // Aviationstack query - CRITICAL: Pass flightDate to prevent stale data from wrong day
        (async () => {
          const avioStart = Date.now();
          try {
            const airlineIataMatch = tracking.flightNumber.match(/^([A-Z]{2})/);
            const airlineIata = airlineIataMatch ? airlineIataMatch[1] : tracking.flightNumber.substring(0, 2);
            const numericFlightNumber = tracking.flightNumber.replace(/^[A-Z]+/, '');
            
            // CRITICAL FIX: Pass the scheduled flight date to prevent API from returning
            // data from a different day's flight with the same flight number
            const status = await aviationstackAPI.getFlightStatus(
              airlineIata,
              numericFlightNumber,
              flightDate // Pass the scheduled date to filter for correct flight segment
            );
            
            return {
              data: status,
              responseTime: Date.now() - avioStart,
              error: null
            };
          } catch (error: any) {
            return {
              data: null,
              responseTime: Date.now() - avioStart,
              error: error.message
            };
          }
        })()
      ]);

      const aeroData = aeroResult.status === 'fulfilled' ? aeroResult.value : null;
      const avioData = avioResult.status === 'fulfilled' ? avioResult.value : null;
      
      // ============================================================
      // STEP 2: Extract structured data from both sources
      // ============================================================
      const aero = aeroData?.data ? {
        scheduledDeparture: aeroData.data.departure?.scheduledTime ? new Date(aeroData.data.departure.scheduledTime) : null,
        estimatedDeparture: aeroData.data.departure?.estimatedTime ? new Date(aeroData.data.departure.estimatedTime) : null,
        actualDeparture: aeroData.data.departure?.actualTime ? new Date(aeroData.data.departure.actualTime) : null,
        scheduledArrival: aeroData.data.arrival?.scheduledTime ? new Date(aeroData.data.arrival.scheduledTime) : null,
        estimatedArrival: aeroData.data.arrival?.estimatedTime ? new Date(aeroData.data.arrival.estimatedTime) : null,
        actualArrival: aeroData.data.arrival?.actualTime ? new Date(aeroData.data.arrival.actualTime) : null,
        departureGate: aeroData.data.departure?.gate || null,
        arrivalGate: aeroData.data.arrival?.gate || null,
        departureTerminal: aeroData.data.departure?.terminal || null,
        arrivalTerminal: aeroData.data.arrival?.terminal || null,
        status: aeroData.data.status || null,
        confidence: aeroData.data.delayDetection?.confidence || 'low',
        responseTime: aeroData.responseTime,
        error: aeroData.error
      } : null;

      const avio = avioData?.data ? {
        scheduledDeparture: avioData.data.departureTime?.scheduled || null,
        estimatedDeparture: avioData.data.departureTime?.estimated || null,
        actualDeparture: avioData.data.departureTime?.actual || null,
        scheduledArrival: avioData.data.arrivalTime?.scheduled || null,
        estimatedArrival: avioData.data.arrivalTime?.estimated || null,
        actualArrival: avioData.data.arrivalTime?.actual || null,
        departureGate: avioData.data.departureGate || null,
        arrivalGate: avioData.data.gate || null,
        departureTerminal: avioData.data.departureTerminal || null,
        arrivalTerminal: avioData.data.terminal || null,
        status: avioData.data.status || null,
        delayMinutes: avioData.data.delayMinutes || 0,
        responseTime: avioData.responseTime,
        error: avioData.error
      } : null;

      // ============================================================
      // STEP 3: Compare and calculate discrepancies
      // ============================================================
      let arrivalTimeDiffMinutes: number | null = null;
      let departureTimeDiffMinutes: number | null = null;
      let gateMatch: boolean | null = null;
      let terminalMatch: boolean | null = null;
      let statusMatch: boolean | null = null;
      
      if (aero && avio) {
        // Compare arrival times (prefer estimated over scheduled)
        const aeroArrival = aero.estimatedArrival || aero.scheduledArrival;
        const avioArrival = avio.estimatedArrival || avio.scheduledArrival;
        
        if (aeroArrival && avioArrival) {
          arrivalTimeDiffMinutes = Math.round(
            (aeroArrival.getTime() - avioArrival.getTime()) / (1000 * 60)
          );
        }
        
        // Compare departure times
        const aeroDeparture = aero.estimatedDeparture || aero.scheduledDeparture;
        const avioDeparture = avio.estimatedDeparture || avio.scheduledDeparture;
        
        if (aeroDeparture && avioDeparture) {
          departureTimeDiffMinutes = Math.round(
            (aeroDeparture.getTime() - avioDeparture.getTime()) / (1000 * 60)
          );
        }
        
        // Compare gates (arrival gate is most critical)
        if (aero.arrivalGate && avio.arrivalGate) {
          gateMatch = aero.arrivalGate === avio.arrivalGate;
        }
        
        // Compare terminals
        if (aero.arrivalTerminal && avio.arrivalTerminal) {
          terminalMatch = aero.arrivalTerminal === avio.arrivalTerminal;
        }
        
        // Compare statuses
        if (aero.status && avio.status) {
          statusMatch = aero.status.toLowerCase() === avio.status.toLowerCase();
        }
        
        console.log(`📊 [Comparison] Arrival time difference: ${arrivalTimeDiffMinutes || 'N/A'} minutes`);
        console.log(`📊 [Comparison] Gate match: ${gateMatch !== null ? (gateMatch ? '✅' : '❌') : 'N/A'}`);
        console.log(`📊 [Comparison] AeroDataBox arrival gate: ${aero.arrivalGate || 'N/A'}`);
        console.log(`📊 [Comparison] Aviationstack arrival gate: ${avio.arrivalGate || 'N/A'}`);
      }
      
      // Determine if there's a significant discrepancy
      const hasSignificantDiscrepancy = 
        (arrivalTimeDiffMinutes !== null && Math.abs(arrivalTimeDiffMinutes) > 10) ||
        (gateMatch === false);

      // ============================================================
      // STEP 4: Apply intelligent decision logic
      // ============================================================
      let chosenSource: 'aerodatabox' | 'aviationstack' | 'both_agree' = 'both_agree';
      let chosenReason = '';
      let finalData: any = {};

      if (!aero && !avio) {
        console.error(`❌ [Dual-Source] Both APIs failed for ${tracking.airline}${tracking.flightNumber}`);
        return null;
      } else if (!aero && avio) {
        // Only Aviationstack available
        chosenSource = 'aviationstack';
        chosenReason = 'AeroDataBox failed, using Aviationstack as fallback';
        finalData = avio;
      } else if (aero && !avio) {
        // Only AeroDataBox available
        chosenSource = 'aerodatabox';
        chosenReason = 'Aviationstack failed, using AeroDataBox';
        finalData = aero;
      } else if (aero && avio) {
        // Both available - INTELLIGENT MERGE
        // AeroDataBox: Better for gates/terminals, status
        // Aviationstack: Better for actual times (AeroDataBox doesn't provide them for in-flight)
        
        // Check if they agree (±5 minutes)
        const timesAgree = arrivalTimeDiffMinutes !== null && Math.abs(arrivalTimeDiffMinutes) <= 5;
        const gatesAgree = gateMatch === true || gateMatch === null;
        
        if (timesAgree && gatesAgree) {
          chosenSource = 'both_agree';
          chosenReason = 'Both APIs agree (±5min), merging best of both';
        } else {
          chosenSource = 'aerodatabox';
          const reasons = [];
          if (arrivalTimeDiffMinutes !== null && Math.abs(arrivalTimeDiffMinutes) > 5) {
            reasons.push(`${Math.abs(arrivalTimeDiffMinutes)}min time discrepancy`);
          }
          if (gateMatch === false) {
            reasons.push(`gate mismatch (Aero: ${aero.arrivalGate}, Avio: ${avio.arrivalGate})`);
          }
          chosenReason = `Discrepancy detected (${reasons.join(', ')}), merging with AeroDataBox preference for gates`;
        }
        
        // CRITICAL: Merge data from both sources intelligently
        // AeroDataBox doesn't provide actualTime for in-flight aircraft - use Aviationstack
        // AeroDataBox is better for gates/terminals
        finalData = {
          // Base from AeroDataBox
          scheduledDeparture: aero.scheduledDeparture,
          scheduledArrival: aero.scheduledArrival,
          estimatedDeparture: aero.estimatedDeparture,
          status: aero.status,
          confidence: aero.confidence,
          
          // Gates/terminals from AeroDataBox (more accurate)
          departureGate: aero.departureGate || avio.departureGate,
          arrivalGate: aero.arrivalGate || avio.arrivalGate,
          departureTerminal: aero.departureTerminal || avio.departureTerminal,
          arrivalTerminal: aero.arrivalTerminal || avio.arrivalTerminal,
          
          // CRITICAL: Actual times from Aviationstack (AeroDataBox doesn't provide these for in-flight)
          actualDeparture: avio.actualDeparture || aero.actualDeparture,
          actualArrival: avio.actualArrival || aero.actualArrival,
          
          // Estimated arrival: prefer Aviationstack as it calculates from actual departure
          estimatedArrival: avio.estimatedArrival || aero.estimatedArrival,
          
          // Delay from Aviationstack (includes early departures as negative)
          delayMinutes: avio.delayMinutes
        };
        
        console.log(`🔀 [Merge] ActualDep: ${finalData.actualDeparture ? finalData.actualDeparture.toISOString() : 'null'} (from ${avio.actualDeparture ? 'Aviationstack' : 'AeroDataBox'})`);
        console.log(`🔀 [Merge] EstArr: ${finalData.estimatedArrival ? finalData.estimatedArrival.toISOString() : 'null'} (from ${avio.estimatedArrival ? 'Aviationstack' : 'AeroDataBox'})`);
        console.log(`🔀 [Merge] ArrGate: ${finalData.arrivalGate || 'null'} (from ${aero.arrivalGate ? 'AeroDataBox' : 'Aviationstack'})`);
      }

      console.log(`✅ [Decision] Chose ${chosenSource}: ${chosenReason}`);

      // ============================================================
      // STEP 5: Log comparison sample for future analysis
      // ============================================================
      await db.insert(flightApiComparisons).values({
        flightTrackingId: trackingId,
        airline: tracking.airline,
        flightNumber: tracking.flightNumber,
        departureAirport: tracking.departureAirport,
        arrivalAirport: tracking.arrivalAirport,
        flightDate,
        
        // AeroDataBox data
        aeroScheduledDeparture: aero?.scheduledDeparture || null,
        aeroEstimatedDeparture: aero?.estimatedDeparture || null,
        aeroActualDeparture: aero?.actualDeparture || null,
        aeroScheduledArrival: aero?.scheduledArrival || null,
        aeroEstimatedArrival: aero?.estimatedArrival || null,
        aeroActualArrival: aero?.actualArrival || null,
        aeroDepartureGate: aero?.departureGate || null,
        aeroArrivalGate: aero?.arrivalGate || null,
        aeroDepartureTerminal: aero?.departureTerminal || null,
        aeroArrivalTerminal: aero?.arrivalTerminal || null,
        aeroStatus: aero?.status || null,
        aeroConfidence: aero?.confidence || null,
        aeroResponseTime: aero?.responseTime || null,
        aeroError: aero?.error || null,
        
        // Aviationstack data
        avioScheduledDeparture: avio?.scheduledDeparture || null,
        avioEstimatedDeparture: avio?.estimatedDeparture || null,
        avioActualDeparture: avio?.actualDeparture || null,
        avioScheduledArrival: avio?.scheduledArrival || null,
        avioEstimatedArrival: avio?.estimatedArrival || null,
        avioActualArrival: avio?.actualArrival || null,
        avioDepartureGate: avio?.departureGate || null,
        avioArrivalGate: avio?.arrivalGate || null,
        avioDepartureTerminal: avio?.departureTerminal || null,
        avioArrivalTerminal: avio?.arrivalTerminal || null,
        avioStatus: avio?.status || null,
        avioDelayMinutes: avio?.delayMinutes || null,
        avioResponseTime: avio?.responseTime || null,
        avioError: avio?.error || null,
        
        // Decision tracking
        chosenSource,
        chosenReason,
        
        // Discrepancy metrics
        arrivalTimeDiffMinutes,
        departureTimeDiffMinutes,
        gateMatch,
        terminalMatch,
        statusMatch,
        hasSignificantDiscrepancy
      });

      console.log(`📝 [Sampling] Logged API comparison for future analysis`);

      // ============================================================
      // STEP 6: Update flight tracking with chosen data
      // ============================================================
      const now = new Date();
      const flightKey = `${tracking.airline}${tracking.flightNumber}`;
      const nextCheckAt = this.calculateNextCheckTime(tracking.scheduledDepartureUtc, flightKey);
      
      // Calculate delay from chosen source
      // CRITICAL: Use merged delayMinutes if available (from Aviationstack), otherwise calculate
      let delayMinutes = 0;
      if (finalData.delayMinutes !== undefined && finalData.delayMinutes !== null) {
        // Use the merged delay (typically from Aviationstack which handles early departures as negative)
        delayMinutes = finalData.delayMinutes;
      } else if (chosenSource === 'aviationstack') {
        delayMinutes = avio?.delayMinutes || 0;
      } else if (finalData.estimatedDeparture && finalData.scheduledDeparture) {
        delayMinutes = Math.round(
          (finalData.estimatedDeparture.getTime() - finalData.scheduledDeparture.getTime()) / (1000 * 60)
        );
      }
      
      console.log(`📊 [Delay] Calculated delay: ${delayMinutes} minutes (source: ${finalData.delayMinutes !== undefined ? 'merged' : chosenSource})`)

      // ============================================================
      // CRITICAL VALIDATION: Prevent data corruption from wrong flight dates
      // APIs sometimes return data from a different day's flight with same flight number
      // 
      // VALIDATION RULES:
      // - Actual/Estimated times must be within [-3h, +12h] of scheduled departure
      // - This allows for early departures (up to 3h) but rejects previous day data
      // - Times from 12+ hours ago are definitely from a different flight
      // ============================================================
      const scheduledDepTime = tracking.scheduledDepartureUtc.getTime();
      const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
      const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
      
      // Validate actual departure - must be within [-3h, +12h] of scheduled departure
      // Negative diff = earlier than scheduled, positive diff = later than scheduled
      let validatedActualDeparture = finalData.actualDeparture;
      if (validatedActualDeparture) {
        const depDiff = validatedActualDeparture.getTime() - scheduledDepTime;
        // Reject if more than 3h BEFORE scheduled (likely previous day's flight)
        // Reject if more than 12h AFTER scheduled (too late to be valid)
        if (depDiff < -THREE_HOURS_MS || depDiff > TWELVE_HOURS_MS) {
          console.warn(`⚠️ [VALIDATION] Rejecting actualDeparture (${validatedActualDeparture.toISOString()}) - outside valid window [-3h, +12h] from scheduled (${tracking.scheduledDepartureUtc.toISOString()}). Diff: ${(depDiff / (60 * 60 * 1000)).toFixed(1)}h`);
          validatedActualDeparture = null;
        }
      }
      
      // Validate actual arrival - must be after scheduled departure and within reasonable window
      let validatedActualArrival = finalData.actualArrival;
      if (validatedActualArrival) {
        const arrivalTime = validatedActualArrival.getTime();
        // Arrival must be AFTER departure
        if (arrivalTime < scheduledDepTime) {
          console.warn(`⚠️ [VALIDATION] Rejecting actualArrival (${validatedActualArrival.toISOString()}) - before scheduled departure (${tracking.scheduledDepartureUtc.toISOString()})`);
          validatedActualArrival = null;
        }
        // Arrival shouldn't be more than 24h after scheduled departure (abnormal)
        else if (arrivalTime > scheduledDepTime + (24 * 60 * 60 * 1000)) {
          console.warn(`⚠️ [VALIDATION] Rejecting actualArrival (${validatedActualArrival.toISOString()}) - more than 24h after scheduled departure`);
          validatedActualArrival = null;
        }
      }
      
      // Validate estimated departure - must be within [-3h, +12h] of scheduled departure
      let validatedEstimatedDeparture = finalData.estimatedDeparture;
      if (validatedEstimatedDeparture) {
        const estDepDiff = validatedEstimatedDeparture.getTime() - scheduledDepTime;
        // Same rules as actual departure: reject if before -3h or after +12h
        if (estDepDiff < -THREE_HOURS_MS || estDepDiff > TWELVE_HOURS_MS) {
          console.warn(`⚠️ [VALIDATION] Rejecting estimatedDeparture (${validatedEstimatedDeparture.toISOString()}) - outside valid window [-3h, +12h] from scheduled. Diff: ${(estDepDiff / (60 * 60 * 1000)).toFixed(1)}h`);
          validatedEstimatedDeparture = null;
        }
      }
      
      // Validate estimated arrival - same checks
      let validatedEstimatedArrival = finalData.estimatedArrival;
      if (validatedEstimatedArrival) {
        const estArrTime = validatedEstimatedArrival.getTime();
        if (estArrTime < scheduledDepTime) {
          console.warn(`⚠️ [VALIDATION] Rejecting estimatedArrival - before scheduled departure`);
          validatedEstimatedArrival = null;
        }
      }
      
      // If estimated departure is rejected, also zero out delay minutes
      const validatedDelayMinutes = validatedEstimatedDeparture ? delayMinutes : 0;
      
      // ============================================================
      // CRITICAL FIX: LANDING TIME STABILITY
      // During landing/landed phase, preserve existing actual times to prevent
      // API fluctuations from causing arrival time to jump around (e.g., 3:48→4:00→3:51)
      // ============================================================
      const normalizedApiStatus = this.normalizeFlightStatus(finalData.status);
      const isLandingPhase = tracking.flightStatus === 'landed' || 
                             tracking.flightStatus === 'in_air' ||
                             normalizedApiStatus === 'landed' || 
                             normalizedApiStatus === 'in_air';
      
      // RULE 1: Never let null overwrite an existing actual time
      if (!validatedActualArrival && tracking.actualArrivalUtc) {
        console.log(`🔒 [STABILITY] Preserving existing actualArrival (${tracking.actualArrivalUtc.toISOString()}) - new data has no actual time`);
        validatedActualArrival = tracking.actualArrivalUtc;
      }
      
      // RULE 2: During landing phase, if arrival time changes by >5 min, only accept if it's a confirmed actual time
      if (isLandingPhase && tracking.actualArrivalUtc && validatedActualArrival) {
        const timeDiff = Math.abs(validatedActualArrival.getTime() - tracking.actualArrivalUtc.getTime()) / (1000 * 60);
        
        if (timeDiff > 5) {
          // Check if this is a real actual time (status is landed and we have actualArrival from the API)
          const isConfirmedActual = normalizedApiStatus === 'landed' && finalData.actualArrival;
          
          if (!isConfirmedActual) {
            console.log(`🔒 [STABILITY] Rejecting ${timeDiff.toFixed(0)}min change during landing phase - keeping existing ${tracking.actualArrivalUtc.toISOString()}`);
            validatedActualArrival = tracking.actualArrivalUtc;
          } else {
            console.log(`✅ [STABILITY] Accepting ${timeDiff.toFixed(0)}min change - confirmed actual arrival from landed flight`);
          }
        }
      }
      
      // RULE 3: Don't let estimated arrival overwrite actual arrival
      if (tracking.actualArrivalUtc && !finalData.actualArrival && finalData.estimatedArrival) {
        console.log(`🔒 [STABILITY] Preserving existing actualArrival - new data only has estimated time`);
        validatedActualArrival = tracking.actualArrivalUtc;
      }
      
      // ============================================================
      // CRITICAL: Normalize and validate flight status
      // APIs return various status strings - normalize to canonical set for notifications
      // ============================================================
      const rawStatus = finalData.status;
      let validatedStatus = this.normalizeFlightStatus(rawStatus);
      const hoursUntilDeparture = (scheduledDepTime - now.getTime()) / (1000 * 60 * 60);
      
      // Log status normalization if it changed
      if (rawStatus && rawStatus.toLowerCase() !== validatedStatus) {
        console.log(`🔄 [StatusNormalize] "${rawStatus}" → "${validatedStatus}"`);
      }
      
      // Track if any timestamps were rejected (indicates stale/wrong-day data)
      const anyTimestampRejected = (
        (finalData.actualDeparture && !validatedActualDeparture) ||
        (finalData.actualArrival && !validatedActualArrival) ||
        (finalData.estimatedDeparture && !validatedEstimatedDeparture) ||
        (finalData.estimatedArrival && !validatedEstimatedArrival)
      );
      
      if (validatedStatus && (validatedStatus === 'landed' || validatedStatus === 'in_air' || validatedStatus === 'departed')) {
        // SAFEGUARD 1: If scheduled departure is more than 6 hours in the future
        if (hoursUntilDeparture > 6) {
          console.warn(`⚠️ [VALIDATION] Rejecting status '${validatedStatus}' - flight not scheduled to depart for ${hoursUntilDeparture.toFixed(1)}h`);
          validatedStatus = tracking.flightStatus; // Keep existing status
        }
        // SAFEGUARD 2: If we're claiming "landed" but actual times were rejected, data is from wrong flight
        else if (validatedStatus === 'landed' && !validatedActualArrival) {
          console.warn(`⚠️ [VALIDATION] Rejecting status 'landed' - actualArrival was rejected as stale data`);
          validatedStatus = tracking.flightStatus; // Keep existing status
        }
        // SAFEGUARD 3: If we're claiming "departed" but actualDeparture was rejected
        else if (validatedStatus === 'departed' && !validatedActualDeparture) {
          console.warn(`⚠️ [VALIDATION] Rejecting status 'departed' - actualDeparture was rejected as stale data`);
          validatedStatus = tracking.flightStatus; // Keep existing status
        }
        // SAFEGUARD 4: If ANY timestamps were rejected, don't trust the status either
        else if (anyTimestampRejected && hoursUntilDeparture > 1) {
          console.warn(`⚠️ [VALIDATION] Rejecting status '${validatedStatus}' - some timestamps were rejected as stale, status likely from wrong flight`);
          validatedStatus = tracking.flightStatus; // Keep existing status
        }
      }

      await db.update(flightTracking)
        .set({
          flightStatus: validatedStatus || tracking.flightStatus,
          estimatedDepartureUtc: validatedEstimatedDeparture,
          actualDepartureUtc: validatedActualDeparture,
          estimatedArrivalUtc: validatedEstimatedArrival,
          actualArrivalUtc: validatedActualArrival,
          delayMinutes: validatedDelayMinutes,
          gate: finalData.departureGate || tracking.gate,
          terminal: finalData.departureTerminal || tracking.terminal,
          arrivalGate: finalData.arrivalGate || tracking.arrivalGate,
          arrivalTerminal: finalData.arrivalTerminal || tracking.arrivalTerminal,
          lastDataSource: chosenSource,
          dataSourceHistory: [
            ...(tracking.dataSourceHistory || []),
            {
              source: chosenSource,
              timestamp: now.getTime(),
              status: finalData.status,
              delayMinutes,
              confidence: chosenSource === 'aerodatabox' ? (aero?.confidence || 'low') : 'medium',
              reason: chosenReason
            }
          ].slice(-10),
          lastCheckedAt: now,
          nextCheckAt,
          checkCount: tracking.checkCount + 1,
          updatedAt: now
        })
        .where(eq(flightTracking.id, trackingId));

      const totalTime = Date.now() - startTime;
      console.log(`✅ [Dual-Source] Updated ${tracking.airline}${tracking.flightNumber} in ${totalTime}ms (${chosenSource})`);

      return {
        success: true,
        chosenSource,
        chosenReason,
        delayMinutes,
        hasDiscrepancy: hasSignificantDiscrepancy,
        totalTime
      };

    } catch (error) {
      console.error('❌ [Dual-Source] Error:', error);
      return null;
    }
  }

  async getFlightsNeedingCheck(): Promise<any[]> {
    const now = new Date();
    const nowWithGracePeriod = new Date(now.getTime() + 5000); // Add 5-second grace period for timing variations
    const cacheExpiry = new Date(now.getTime() - this.CACHE_TTL);
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD format
    
    // CRITICAL FIX: Only query flights from ACTIVE trips (endDate not yet passed)
    // This prevents monitoring flights from completed/past trips
    const { trips: tripsTable } = await import('../shared/schema');
    
    // Get all active trips (endDate >= today)
    const activeTrips = await db.query.trips.findMany();
    const activeTripIds = new Set(
      activeTrips
        .filter(trip => {
          if (!trip.endDate) return true; // No end date = assume active
          return trip.endDate >= today;
        })
        .map(trip => trip.id)
    );
    
    // Load all flights
    const allFlights = await db.query.flightTracking.findMany();
    
    // Filter: Only include flights from active trips or orphaned flights (tripId is null)
    const activeFlights = allFlights.filter(flight => {
      if (!flight.tripId) return true; // Orphaned flight - allow if in tracking window
      return activeTripIds.has(flight.tripId); // Only include if trip is active
    });
    
    console.log(`🔍 [DEBUG] getFlightsNeedingCheck: Found ${allFlights.length} total flights, ${activeFlights.length} from active trips`);
    console.log(`🔍 [DEBUG] Current time: ${now.toISOString()}`);
    console.log(`🔍 [DEBUG] Cache expiry: ${cacheExpiry.toISOString()}`);
    
    const eligibleFlights = [];
    
    for (const flight of activeFlights) {
      const hoursUntilDeparture = (flight.scheduledDepartureUtc.getTime() - now.getTime()) / (1000 * 60 * 60);
      
      // CRITICAL FIX: Stop monitoring 60 minutes after actual landing
      // This prevents ongoing monitoring of completed flights
      if (flight.flightStatus === 'landed' && flight.actualArrivalUtc) {
        const minutesSinceLanding = (now.getTime() - flight.actualArrivalUtc.getTime()) / (1000 * 60);
        if (minutesSinceLanding > 60) {
          console.log(`🛬 [StopMonitor] ${flight.airline}${flight.flightNumber}: SKIPPED - landed ${Math.round(minutesSinceLanding)}min ago (>60min post-arrival)`);
          continue;
        }
      }
      
      // SMART MONITORING: Use appropriate window based on domestic/international
      // This prevents API false positives from yesterday's flight data
      const monitoringWindow = await this.getMonitoringWindowHours(flight.departureAirport, flight.arrivalAirport);
      const flightType = await this.getFlightType(flight.departureAirport, flight.arrivalAirport);
      
      // Post-departure window: domestic flights max 8h, international max 20h
      // This accounts for actual flight duration plus 1h buffer after landing
      const maxFlightDuration = flightType === 'domestic' ? 8 : 20;
      const inTrackingWindow = hoursUntilDeparture <= monitoringWindow && hoursUntilDeparture >= -maxFlightDuration;
      
      console.log(`🔍 [SmartMonitor] Flight ${flight.airline}${flight.flightNumber} (${flight.departureAirport}→${flight.arrivalAirport}): ${flightType}, preWindow=${monitoringWindow}h, postWindow=-${maxFlightDuration}h, hours=${hoursUntilDeparture.toFixed(2)}h, inWindow=${inTrackingWindow}`);
      
      if (!inTrackingWindow) {
        if (hoursUntilDeparture > monitoringWindow) {
          console.log(`  ↳ SKIPPED: Too early for API polling (${hoursUntilDeparture.toFixed(2)}h > ${monitoringWindow}h window)`);
        } else {
          console.log(`  ↳ SKIPPED: Flight already completed (${hoursUntilDeparture.toFixed(2)}h < -${maxFlightDuration}h)`);
        }
        continue;
      }
      
      if (!flight.trackingEnabled) {
        await db.update(flightTracking)
          .set({ trackingEnabled: true, updatedAt: now })
          .where(eq(flightTracking.id, flight.id));
        
        console.log(`✅ Enabled tracking for flight ${flight.airline}${flight.flightNumber} (entered ${monitoringWindow}h ${flightType} window)`);
      }
      
      const needsCheck = 
        flight.lastCheckedAt === null ||
        flight.nextCheckAt === null ||
        flight.nextCheckAt <= nowWithGracePeriod ||
        (flight.lastCheckedAt && flight.lastCheckedAt <= cacheExpiry);
      
      console.log(`  ↳ lastCheckedAt=${flight.lastCheckedAt?.toISOString() || 'null'}, nextCheckAt=${flight.nextCheckAt?.toISOString() || 'null'}`);
      console.log(`  ↳ nextCheckAt <= nowWithGracePeriod? ${flight.nextCheckAt ? (flight.nextCheckAt <= nowWithGracePeriod) : 'N/A'}`);
      console.log(`  ↳ needsCheck=${needsCheck}`);
      
      if (needsCheck) {
        console.log(`  ↳ ✅ ADDED to eligible flights`);
        eligibleFlights.push(flight);
      } else {
        console.log(`  ↳ ⏭️  SKIPPED: Does not need check`);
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

      // CRITICAL FIX: Lower threshold from 30min to 15min to match TripIt Pro standards
      // Passengers need earlier warnings for delays to adjust plans
      const delayThreshold = 15;
      if (delayMinutes < delayThreshold) return;

      // Alert buckets: 15min, 30min, 60min, 90min, 120min (prevents spam from minor fluctuations)
      const alertKey = `delay_${Math.floor(delayMinutes / 15) * 15}`;
      // Handle both array and non-array values from JSONB column
      const alertsSent = Array.isArray(tracking.alertsSent) ? tracking.alertsSent : [];
      const existingAlert = alertsSent.includes(alertKey);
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

  async createDepartureReminder(trackingId: number): Promise<void> {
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
      const alertKey = 'departure_reminder';
      if (tracking.alertsSent?.includes(alertKey)) {
        console.log(`⚠️ Departure reminder already sent`);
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
        alertType: 'boarding',
        severity: 'critical',
        title: `Departure Reminder: ${tracking.airline}${tracking.flightNumber}`,
        message: `Your flight ${tracking.airline}${tracking.flightNumber} departs in 90 minutes from ${tracking.departureAirport}. Time to head to the airport!`,
        aiSummary: `Final reminder! Your flight ${tracking.airline}${tracking.flightNumber} departs in 90 minutes at ${departureTime}. Make sure you're heading to the airport now.`,
        alertData: {
          departureTime: tracking.scheduledDepartureUtc,
          departureAirport: tracking.departureAirport,
          gate: tracking.gate,
          terminal: tracking.terminal
        },
        notificationSent: false
      });

      console.log(`✈️ Departure reminder alert created for ${tracking.airline}${tracking.flightNumber}`);
    } catch (error) {
      console.error('❌ Error creating departure reminder:', error);
    }
  }
}

export const flightTrackingService = new FlightTrackingService();
