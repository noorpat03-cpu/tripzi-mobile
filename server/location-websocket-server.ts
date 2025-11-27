import { Server as HTTPServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { db } from './db';
import { 
  activeSharingSessions, 
  locationHistory, 
  journeyLocationSharing,
  tripLocationSharing,
  users,
  locationSessions,
  locationSessionMembers,
  locationFixes,
  locationAlerts,
  pushSubscriptions
} from '@shared/schema';
import { eq, and, desc, ne } from 'drizzle-orm';
import { pushNotificationService } from './push-notification-service';

interface LocationUpdate {
  userId: string;
  journeyId: string;
  tripId?: string;
  latitude: number;
  longitude: number;
  accuracy?: number;
  batteryLevel?: number;
  isCharging?: boolean;
  timestamp: Date;
}

interface WSClient extends WebSocket {
  userId?: string;
  journeyId?: string;
  tripId?: string;
  sessionId?: number;
  contextKey?: string;
  contextType?: 'journey' | 'trip' | 'session';
  deviceId?: string;
  isAlive?: boolean;
}

class LocationWebSocketServer {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<WSClient>> = new Map();
  private deviceRegistry: Map<string, Map<string, Set<WSClient>>> = new Map();
  private lastLocationTimestamp: Map<string, Date> = new Map();
  private locationSequence: Map<string, number> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;
  
  // Rate limiting for peer pings (prevent spam)
  private lastPeerPingTime: Map<string, number> = new Map(); // contextKey -> timestamp
  private static readonly PEER_PING_COOLDOWN_MS = 60000; // 1 minute cooldown between pings

  async initialize(httpServer: HTTPServer) {
    console.log('[LocationWS] Initializing location sharing WebSocket server...');

    try {
      this.wss = new WebSocketServer({ 
        server: httpServer,
        path: '/ws/location',
        // Production-safe configuration to prevent frozen Error issues
        perMessageDeflate: false,
        maxPayload: 100 * 1024,
        clientTracking: true,
        // Prevent automatic error event emission that causes frozen Error issues
        skipUTF8Validation: false
      });

      // Use arrow function to avoid this binding issues in production
      this.wss.on('connection', (ws, req) => {
        // Prevent any errors from bubbling to ws library internals
        setImmediate(() => {
          try {
            this.handleConnection(ws as WSClient, req);
          } catch (error) {
            console.error('[LocationWS] Connection handler error:', String(error));
            try {
              if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
                ws.close(1011, 'Internal error');
              }
            } catch {
              // Silently ignore cleanup errors
            }
          }
        });
      });

      // Handle server-level errors without letting ws library modify Error objects
      this.wss.on('error', (error) => {
        console.error('[LocationWS] Server error:', String(error));
      });

      this.startHeartbeat();

      console.log('[LocationWS] ✅ WebSocket server initialized on path /ws/location');
    } catch (error) {
      console.error('[LocationWS] Fatal initialization error:', String(error));
      throw new Error('WebSocket server initialization failed');
    }
  }

  private handleConnection(ws: WSClient, req: any) {
    console.log('[LocationWS] New WebSocket connection attempt');

    ws.isAlive = true;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', async (data: Buffer) => {
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'auth':
            await this.handleAuth(ws, message);
            break;
          case 'location_update':
            await this.handleLocationUpdate(ws, message);
            break;
          case 'request_participants':
            await this.sendParticipantLocations(ws);
            break;
          case 'ping_peers':
            await this.handlePingPeers(ws);
            break;
          case 'stop_sharing':
            await this.handleStopSharing(ws);
            break;
          default:
            this.safeSend(ws, { type: 'error', message: 'Unknown message type' });
        }
      } catch (error) {
        console.error('[LocationWS] Error processing message:', error);
        this.safeSend(ws, { type: 'error', message: 'Invalid message format' });
      }
    });

    ws.on('close', async () => {
      try {
        await this.handleDisconnect(ws);
      } catch (error) {
        console.error('[LocationWS] Error during disconnect cleanup:', error);
      }
    });

    ws.on('error', (error) => {
      // Production-safe error logging without modifying error objects
      console.error('[LocationWS] WebSocket error:', String(error));
    });
  }

  // Production-safe send method that won't crash on closed connections
  private safeSend(ws: WSClient, data: any) {
    try {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(data));
      }
    } catch (error) {
      console.error('[LocationWS] Error sending message:', String(error));
    }
  }

  private async handleAuth(ws: WSClient, message: any) {
    const { firebaseToken, sessionId, journeyId, tripId, deviceId } = message;

    if (!firebaseToken || (!sessionId && !journeyId && !tripId)) {
      this.safeSend(ws, { type: 'auth_error', message: 'Missing authentication token or context ID' });
      ws.close();
      return;
    }

    let userId: string;
    
    try {
      const { firebaseAdmin } = await import('./firebaseAuth');
      const decodedToken = await firebaseAdmin.auth().verifyIdToken(firebaseToken);
      userId = decodedToken.uid;
    } catch (error) {
      console.error('[LocationWS] Firebase token verification failed:', error);
      this.safeSend(ws, { type: 'auth_error', message: 'Invalid authentication token' });
      ws.close();
      return;
    }

    // Ensure tripId and sessionId are numbers for database comparison (URL params are strings)
    const numericTripId = tripId ? Number(tripId) : undefined;
    const numericSessionId = sessionId ? Number(sessionId) : undefined;

    // Determine context based on what's provided (prioritize session, then trip, then journey)
    let actualContextType: 'session' | 'trip' | 'journey';
    let contextKey: string;

    if (numericSessionId) {
      actualContextType = 'session';
      contextKey = `session:${numericSessionId}`;
    } else if (numericTripId) {
      actualContextType = 'trip';
      contextKey = `trip:${numericTripId}`;
    } else {
      actualContextType = 'journey';
      contextKey = `journey:${journeyId}`;
    }

    // Check permission based on actual context
    let hasPermission = false;

    if (actualContextType === 'session') {
      // Check session membership
      const members = await db
        .select()
        .from(locationSessionMembers)
        .where(
          and(
            eq(locationSessionMembers.sessionId, numericSessionId!),
            eq(locationSessionMembers.userId, userId),
            eq(locationSessionMembers.inviteStatus, 'accepted')
          )
        )
        .limit(1);

      if (members.length > 0) {
        hasPermission = true;
      }
    } else if (actualContextType === 'trip') {
      // Check trip location sharing permission
      const tripPermission = await db
        .select()
        .from(tripLocationSharing)
        .where(
          and(
            eq(tripLocationSharing.userId, userId),
            eq(tripLocationSharing.tripId, numericTripId!),
            eq(tripLocationSharing.isEnabled, true)
          )
        )
        .limit(1);

      hasPermission = tripPermission.length > 0;
    } else {
      // Check journey location sharing permission
      const journeyPermission = await db
        .select()
        .from(journeyLocationSharing)
        .where(
          and(
            eq(journeyLocationSharing.userId, userId),
            eq(journeyLocationSharing.journeyId, journeyId),
            eq(journeyLocationSharing.isEnabled, true)
          )
        )
        .limit(1);

      hasPermission = journeyPermission.length > 0;
    }

    if (!hasPermission) {
      this.safeSend(ws, { 
        type: 'auth_error', 
        message: `Not authorized for this ${actualContextType}` 
      });
      ws.close();
      return;
    }

    // Store using correct context
    ws.userId = userId;
    ws.contextKey = contextKey;
    ws.contextType = actualContextType;
    ws.journeyId = journeyId;
    ws.tripId = numericTripId;
    ws.sessionId = numericSessionId;
    ws.deviceId = deviceId;

    if (!this.clients.has(contextKey)) {
      this.clients.set(contextKey, new Set());
    }
    this.clients.get(contextKey)!.add(ws);

    // Add to device registry for multi-session tracking
    if (!this.deviceRegistry.has(contextKey)) {
      this.deviceRegistry.set(contextKey, new Map());
    }
    const userDevices = this.deviceRegistry.get(contextKey)!;
    if (!userDevices.has(userId)) {
      userDevices.set(userId, new Set());
    }
    userDevices.get(userId)!.add(ws);

    console.log(`[LocationWS] Added device ${deviceId || 'unknown'} for user ${userId} to registry. Total devices for user: ${userDevices.get(userId)!.size}`);

    // Create or update active sharing session (for journey/trip only, sessions use locationSessions table)
    if (actualContextType !== 'session') {
      const session = await db
        .select()
        .from(activeSharingSessions)
        .where(
          and(
            eq(activeSharingSessions.userId, userId),
            actualContextType === 'trip' 
              ? eq(activeSharingSessions.tripId, numericTripId!)
              : eq(activeSharingSessions.journeyId, journeyId),
            eq(activeSharingSessions.isActive, true)
          )
        )
        .limit(1);

      if (session.length === 0) {
        // Calculate expiresAt as 24 hours from now
        const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
        
        await db.insert(activeSharingSessions).values({
          userId,
          journeyId: actualContextType === 'journey' ? journeyId : null,
          tripId: actualContextType === 'trip' ? numericTripId : null,
          contextType: actualContextType,
          isActive: true,
          expiresAt,
        });
        
        console.log(`[LocationWS] Created new session with expiresAt: ${expiresAt.toISOString()}`);
      }
    }

    console.log(`[LocationWS] User ${userId} authenticated for ${actualContextType} ${numericSessionId || numericTripId || journeyId}`);
    this.safeSend(ws, { 
      type: 'auth_success', 
      message: 'Connected to location sharing',
      sessionId: numericSessionId,
      journeyId,
      tripId: numericTripId,
      contextType: actualContextType
    });

    await this.sendParticipantLocations(ws);
  }

  private async handleLocationUpdate(ws: WSClient, message: any) {
    if (!ws.userId || !ws.contextKey) {
      this.safeSend(ws, { type: 'error', message: 'Not authenticated' });
      return;
    }

    const { latitude, longitude, accuracy, batteryLevel, isCharging, timestamp: clientTimestamp } = message;

    if (latitude === undefined || longitude === undefined) {
      this.safeSend(ws, { type: 'error', message: 'Missing location data' });
      return;
    }

    const updateTimestamp = clientTimestamp ? new Date(clientTimestamp) : new Date();
    const timestampKey = `${ws.contextKey}:${ws.userId}`;

    // Timestamp validation to prevent stale updates
    const lastTimestamp = this.lastLocationTimestamp.get(timestampKey);
    if (lastTimestamp && updateTimestamp <= lastTimestamp) {
      console.log(`[LocationWS] Rejecting stale location update for ${ws.userId}. Last: ${lastTimestamp.toISOString()}, New: ${updateTimestamp.toISOString()}`);
      this.safeSend(ws, { 
        type: 'location_update_rejected', 
        reason: 'stale_timestamp',
        lastTimestamp: lastTimestamp.toISOString(),
        receivedTimestamp: updateTimestamp.toISOString()
      });
      return;
    }

    // Update last timestamp and increment sequence
    this.lastLocationTimestamp.set(timestampKey, updateTimestamp);
    const currentSequence = (this.locationSequence.get(timestampKey) || 0) + 1;
    this.locationSequence.set(timestampKey, currentSequence);

    // BUG FIX: Check if session/journey/trip is active before processing location updates
    if (ws.contextType !== 'session') {
      // For journey/trip, check if active sharing session is still active
      const activeSession = await db
        .select()
        .from(activeSharingSessions)
        .where(
          and(
            eq(activeSharingSessions.userId, ws.userId),
            ws.contextType === 'trip'
              ? eq(activeSharingSessions.tripId, ws.tripId!)
              : eq(activeSharingSessions.journeyId, ws.journeyId!),
            eq(activeSharingSessions.isActive, true)
          )
        )
        .limit(1);

      if (activeSession.length === 0) {
        console.log(`[LocationWS] Rejecting location update - session is inactive for user ${ws.userId}`);
        this.safeSend(ws, { 
          type: 'location_update_rejected', 
          reason: 'session_inactive',
          message: 'Location sharing session is no longer active'
        });
        return;
      }
    }

    const locationUpdate: LocationUpdate = {
      userId: ws.userId,
      journeyId: ws.journeyId || '',
      tripId: ws.tripId,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      accuracy: accuracy ? parseInt(accuracy) : undefined,
      batteryLevel: batteryLevel ? parseInt(batteryLevel) : undefined,
      isCharging: isCharging ?? undefined,
      timestamp: updateTimestamp
    };

    // Store location data based on context type
    if (ws.contextType === 'session') {
      // For sessions, store in locationFixes table
      await db.insert(locationFixes).values({
        sessionId: ws.sessionId!,
        userId: ws.userId,
        latitude: locationUpdate.latitude,
        longitude: locationUpdate.longitude,
        accuracy: locationUpdate.accuracy || 0,
        battery: locationUpdate.batteryLevel,
        timestamp: locationUpdate.timestamp,
      });

      // Battery alert system - check for low battery
      if (locationUpdate.batteryLevel && locationUpdate.batteryLevel < 20 && !locationUpdate.isCharging) {
        await this.checkAndSendBatteryAlert(ws.sessionId!, ws.userId, locationUpdate.batteryLevel, locationUpdate.latitude, locationUpdate.longitude);
      }
    } else {
      // For journey/trip, store in locationHistory table (backward compatibility)
      await db.insert(locationHistory).values({
        userId: locationUpdate.userId,
        journeyId: locationUpdate.journeyId,
        tripId: locationUpdate.tripId,
        latitude: locationUpdate.latitude.toString(),
        longitude: locationUpdate.longitude.toString(),
        accuracy: locationUpdate.accuracy,
        batteryLevel: locationUpdate.batteryLevel,
        isCharging: locationUpdate.isCharging,
      });

      // Update active sharing session
      await db
        .update(activeSharingSessions)
        .set({
          lastLocationUpdate: new Date(),
          lastLatitude: locationUpdate.latitude.toString(),
          lastLongitude: locationUpdate.longitude.toString(),
          lastAccuracy: locationUpdate.accuracy,
          lastBatteryLevel: locationUpdate.batteryLevel,
        })
        .where(
          and(
            eq(activeSharingSessions.userId, ws.userId),
            ws.contextType === 'trip'
              ? eq(activeSharingSessions.tripId, ws.tripId!)
              : eq(activeSharingSessions.journeyId, ws.journeyId!)
          )
        );
    }

    const user = await db
      .select({ 
        firstName: users.firstName, 
        lastName: users.lastName,
        profileImageUrl: users.profileImageUrl 
      })
      .from(users)
      .where(eq(users.id, ws.userId))
      .limit(1);

    const broadcastData = {
      userId: locationUpdate.userId,
      firstName: user[0]?.firstName || 'Unknown',
      lastName: user[0]?.lastName || '',
      profileImageUrl: user[0]?.profileImageUrl,
      latitude: locationUpdate.latitude,
      longitude: locationUpdate.longitude,
      accuracy: locationUpdate.accuracy,
      batteryLevel: locationUpdate.batteryLevel,
      isCharging: locationUpdate.isCharging,
      timestamp: locationUpdate.timestamp.toISOString(),
      sequence: currentSequence,
    };

    // First, broadcast to all same-user devices (multi-session sync)
    const userDevices = this.deviceRegistry.get(ws.contextKey)?.get(ws.userId);
    if (userDevices && userDevices.size > 1) {
      const userUpdateMessage = {
        type: 'location_update_user',
        data: broadcastData
      };
      
      let sameUserBroadcastCount = 0;
      userDevices.forEach(client => {
        if (client !== ws && client.readyState === WebSocket.OPEN) {
          this.safeSend(client, userUpdateMessage);
          sameUserBroadcastCount++;
        }
      });
      
      console.log(`[LocationWS] Sent location update to ${sameUserBroadcastCount} other devices for user ${ws.userId} (deviceId: ${ws.deviceId})`);
    }

    // Then, broadcast to all other participants in the session/trip/journey
    const participantBroadcastMessage = {
      type: 'location_broadcast',
      data: broadcastData
    };

    this.broadcastToContext(ws.contextKey, participantBroadcastMessage, ws.userId);

    console.log(`[LocationWS] Broadcasting location for user ${ws.userId} in ${ws.contextType} ${ws.sessionId || ws.tripId || ws.journeyId}`);
  }

  private async checkAndSendBatteryAlert(sessionId: number, userId: string, batteryLevel: number, latitude: number, longitude: number) {
    try {
      // Check if we've sent a battery alert recently for this user (within last 30 minutes)
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const recentAlerts = await db
        .select()
        .from(locationAlerts)
        .where(
          and(
            eq(locationAlerts.sessionId, sessionId),
            eq(locationAlerts.senderId, userId),
            eq(locationAlerts.alertType, 'battery_low')
          )
        )
        .orderBy(desc(locationAlerts.createdAt))
        .limit(1);

      // Don't send duplicate battery alerts within 30 minutes
      if (recentAlerts.length > 0 && new Date(recentAlerts[0].createdAt) > thirtyMinutesAgo) {
        return;
      }

      // Get user details
      const user = await db
        .select({ 
          firstName: users.firstName, 
          lastName: users.lastName 
        })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);

      const userName = user[0] ? `${user[0].firstName} ${user[0].lastName}` : 'Someone';

      // Create battery alert
      const alert = await db.insert(locationAlerts).values({
        sessionId,
        senderId: userId,
        alertType: 'battery_low',
        message: `🔋 ${userName}'s battery is at ${batteryLevel}%`,
        latitude,
        longitude,
        metadata: { batteryLevel }
      }).returning();

      // Broadcast battery alert to all session participants
      this.broadcastToContext(`session:${sessionId}`, {
        type: 'battery_alert',
        data: alert[0]
      });

      console.log(`[LocationWS] Battery alert sent for user ${userId} (${batteryLevel}%)`);
    } catch (error) {
      console.error('[LocationWS] Error sending battery alert:', error);
    }
  }

  private async sendParticipantLocations(ws: WSClient) {
    if (!ws.contextType) return;

    let participants: any[] = [];

    if (ws.contextType === 'session') {
      // For sessions, get latest location fix for each member
      const members = await db
        .select({
          userId: locationSessionMembers.userId,
          firstName: users.firstName,
          lastName: users.lastName,
          profileImageUrl: users.profileImageUrl,
        })
        .from(locationSessionMembers)
        .innerJoin(users, eq(locationSessionMembers.userId, users.id))
        .where(
          and(
            eq(locationSessionMembers.sessionId, ws.sessionId!),
            eq(locationSessionMembers.inviteStatus, 'accepted')
          )
        );

      // Get latest location for each member
      for (const member of members) {
        const [latestFix] = await db
          .select()
          .from(locationFixes)
          .where(
            and(
              eq(locationFixes.sessionId, ws.sessionId!),
              eq(locationFixes.userId, member.userId!)
            )
          )
          .orderBy(desc(locationFixes.timestamp))
          .limit(1);

        participants.push({
          userId: member.userId,
          firstName: member.firstName || 'Unknown',
          lastName: member.lastName || '',
          profileImageUrl: member.profileImageUrl,
          latitude: latestFix?.latitude || null,
          longitude: latestFix?.longitude || null,
          accuracy: latestFix?.accuracy || null,
          batteryLevel: latestFix?.battery || null,
          lastUpdate: latestFix?.timestamp?.toISOString() || null,
        });
      }
    } else {
      // For journey/trip, use activeSharingSessions (backward compatibility)
      const activeParticipants = await db
        .select({
          userId: activeSharingSessions.userId,
          firstName: users.firstName,
          lastName: users.lastName,
          profileImageUrl: users.profileImageUrl,
          latitude: activeSharingSessions.lastLatitude,
          longitude: activeSharingSessions.lastLongitude,
          accuracy: activeSharingSessions.lastAccuracy,
          batteryLevel: activeSharingSessions.lastBatteryLevel,
          lastUpdate: activeSharingSessions.lastLocationUpdate,
        })
        .from(activeSharingSessions)
        .innerJoin(users, eq(activeSharingSessions.userId, users.id))
        .where(
          and(
            ws.contextType === 'trip'
              ? eq(activeSharingSessions.tripId, ws.tripId!)
              : eq(activeSharingSessions.journeyId, ws.journeyId!),
            eq(activeSharingSessions.isActive, true)
          )
        );

      participants = activeParticipants.map(p => ({
        userId: p.userId,
        firstName: p.firstName || 'Unknown',
        lastName: p.lastName || '',
        profileImageUrl: p.profileImageUrl,
        latitude: p.latitude ? parseFloat(p.latitude) : null,
        longitude: p.longitude ? parseFloat(p.longitude) : null,
        accuracy: p.accuracy,
        batteryLevel: p.batteryLevel,
        lastUpdate: p.lastUpdate?.toISOString(),
      }));
    }

    this.safeSend(ws, {
      type: 'participants',
      data: participants
    });
  }

  private async handleStopSharing(ws: WSClient) {
    if (!ws.userId || !ws.contextKey) return;

    // Handle session-specific cleanup
    if (ws.contextType === 'session' && ws.sessionId) {
      // Mark session as paused in the locationSessions table
      await db
        .update(locationSessions)
        .set({ status: 'paused', updatedAt: new Date() })
        .where(eq(locationSessions.id, ws.sessionId));
      
      console.log(`[LocationWS] Session ${ws.sessionId} marked as paused`);
    } else if (ws.contextType !== 'session') {
      // Update activeSharingSessions for journey/trip contexts
      await db
        .update(activeSharingSessions)
        .set({ isActive: false })
        .where(
          and(
            eq(activeSharingSessions.userId, ws.userId),
            ws.contextType === 'trip'
              ? eq(activeSharingSessions.tripId, ws.tripId!)
              : eq(activeSharingSessions.journeyId, ws.journeyId!)
          )
        );
    }

    this.broadcastToContext(ws.contextKey, {
      type: 'participant_offline',
      data: { userId: ws.userId }
    }, undefined, ws); // Pass excludeWs as 4th parameter

    console.log(`[LocationWS] User ${ws.userId} stopped sharing location in ${ws.contextType} ${ws.sessionId || ws.tripId || ws.journeyId}`);
  }

  /**
   * Handle ping_peers request - wake up all offline participants to update their location
   * This enables the "Refresh Everyone" feature for PWA background updates
   */
  private async handlePingPeers(ws: WSClient) {
    if (!ws.userId || !ws.contextKey || !ws.contextType) {
      this.safeSend(ws, { type: 'error', message: 'Not authenticated' });
      return;
    }

    // Rate limit check - prevent spam
    const lastPing = this.lastPeerPingTime.get(ws.contextKey) || 0;
    const now = Date.now();
    if (now - lastPing < LocationWebSocketServer.PEER_PING_COOLDOWN_MS) {
      const remainingSecs = Math.ceil((LocationWebSocketServer.PEER_PING_COOLDOWN_MS - (now - lastPing)) / 1000);
      this.safeSend(ws, { 
        type: 'ping_peers_cooldown', 
        remainingSeconds: remainingSecs,
        message: `Please wait ${remainingSecs}s before pinging again`
      });
      return;
    }

    this.lastPeerPingTime.set(ws.contextKey, now);

    // Get triggering user's name
    const [triggerUser] = await db
      .select({ firstName: users.firstName, lastName: users.lastName })
      .from(users)
      .where(eq(users.id, ws.userId))
      .limit(1);

    const triggerUserName = triggerUser 
      ? `${triggerUser.firstName || ''} ${triggerUser.lastName || ''}`.trim() || 'Someone'
      : 'Someone';

    // Step 1: Broadcast to all connected WebSocket peers first
    const wsMessage = {
      type: 'location_ping',
      data: {
        triggerUserId: ws.userId,
        triggerUserName,
        timestamp: new Date().toISOString()
      }
    };
    
    const wsBroadcastCount = this.broadcastToContext(ws.contextKey, wsMessage, ws.userId);
    console.log(`[LocationWS] Sent location_ping to ${wsBroadcastCount} connected peers`);

    // Step 2: Find offline participants and send Web Push
    await this.pingOfflinePeers(ws, triggerUserName);

    this.safeSend(ws, { 
      type: 'ping_peers_success',
      message: 'Location update request sent to all participants'
    });
  }

  /**
   * Send Web Push notifications to participants who are not currently connected via WebSocket
   */
  private async pingOfflinePeers(ws: WSClient, triggerUserName: string) {
    try {
      // Get all participant user IDs for this context
      let allParticipantIds: string[] = [];

      if (ws.contextType === 'session' && ws.sessionId) {
        // For sessions, get members from locationSessionMembers
        const members = await db
          .select({ userId: locationSessionMembers.userId })
          .from(locationSessionMembers)
          .where(
            and(
              eq(locationSessionMembers.sessionId, ws.sessionId),
              eq(locationSessionMembers.inviteStatus, 'accepted')
            )
          );
        allParticipantIds = members.map(m => m.userId).filter(Boolean) as string[];
      } else if (ws.contextType === 'trip' && ws.tripId) {
        // For trips, get users from tripLocationSharing
        const participants = await db
          .select({ userId: tripLocationSharing.userId })
          .from(tripLocationSharing)
          .where(
            and(
              eq(tripLocationSharing.tripId, ws.tripId),
              eq(tripLocationSharing.isEnabled, true)
            )
          );
        allParticipantIds = participants.map(p => p.userId);
      } else if (ws.contextType === 'journey' && ws.journeyId) {
        // For journeys, get users from journeyLocationSharing
        const participants = await db
          .select({ userId: journeyLocationSharing.userId })
          .from(journeyLocationSharing)
          .where(
            and(
              eq(journeyLocationSharing.journeyId, ws.journeyId),
              eq(journeyLocationSharing.isEnabled, true)
            )
          );
        allParticipantIds = participants.map(p => p.userId);
      }

      // Find which users are currently connected via WebSocket
      const connectedUserIds = new Set<string>();
      const contextClients = this.clients.get(ws.contextKey!);
      if (contextClients) {
        contextClients.forEach(client => {
          if (client.userId) {
            connectedUserIds.add(client.userId);
          }
        });
      }

      // Filter to get only offline participants (not currently connected)
      const offlineParticipantIds = allParticipantIds.filter(
        userId => userId !== ws.userId && !connectedUserIds.has(userId)
      );

      if (offlineParticipantIds.length === 0) {
        console.log('[LocationWS] All participants are already connected - no push needed');
        return;
      }

      console.log(`[LocationWS] Sending LOCATION_PING push to ${offlineParticipantIds.length} offline participant(s)`);

      // Send Web Push to each offline participant
      const pushPayload = {
        type: 'LOCATION_PING',
        title: '📍 Location Update',
        body: `${triggerUserName} is checking everyone's location`,
        sessionId: ws.sessionId?.toString(),
        tripId: ws.tripId?.toString(),
        journeyId: ws.journeyId,
        contextType: ws.contextType,
        triggerUserId: ws.userId,
        triggerUserName,
        timestamp: new Date().toISOString()
      };

      let successCount = 0;
      for (const userId of offlineParticipantIds) {
        try {
          const sent = await pushNotificationService.sendToUser(userId, pushPayload);
          if (sent > 0) {
            successCount++;
          }
        } catch (error) {
          console.error(`[LocationWS] Failed to send push to user ${userId}:`, error);
        }
      }

      console.log(`[LocationWS] LOCATION_PING push sent to ${successCount}/${offlineParticipantIds.length} offline participants`);
    } catch (error) {
      console.error('[LocationWS] Error pinging offline peers:', error);
    }
  }

  private async handleDisconnect(ws: WSClient) {
    if (ws.contextKey && ws.userId) {
      const contextClients = this.clients.get(ws.contextKey);
      if (contextClients) {
        contextClients.delete(ws);
        if (contextClients.size === 0) {
          this.clients.delete(ws.contextKey);
        }
      }

      // Clean up device registry
      const userDevices = this.deviceRegistry.get(ws.contextKey)?.get(ws.userId);
      if (userDevices) {
        userDevices.delete(ws);
        console.log(`[LocationWS] Removed device ${ws.deviceId || 'unknown'} for user ${ws.userId}. Remaining devices: ${userDevices.size}`);
        
        // Clean up empty maps
        if (userDevices.size === 0) {
          this.deviceRegistry.get(ws.contextKey)?.delete(ws.userId);
        }
        if (this.deviceRegistry.get(ws.contextKey)?.size === 0) {
          this.deviceRegistry.delete(ws.contextKey);
        }
      }

      // Only update activeSharingSessions for journey/trip contexts
      if (ws.contextType !== 'session') {
        await db
          .update(activeSharingSessions)
          .set({ isActive: false })
          .where(
            and(
              eq(activeSharingSessions.userId, ws.userId),
              ws.contextType === 'trip'
                ? eq(activeSharingSessions.tripId, ws.tripId!)
                : eq(activeSharingSessions.journeyId, ws.journeyId!)
            )
          );
      }

      this.broadcastToContext(ws.contextKey, {
        type: 'participant_offline',
        data: { userId: ws.userId }
      });

      console.log(`[LocationWS] User ${ws.userId} disconnected from ${ws.contextType} ${ws.sessionId || ws.tripId || ws.journeyId}`);
    }
  }

  /**
   * Broadcast a message to all participants in a context (session, journey, or trip)
   * @param contextKey Context key to broadcast to (e.g., "session:123", "journey:456", or "trip:789")
   * @param message Message payload to send
   * @param excludeUserId Optional user ID to exclude from broadcast (for emergency alerts from external routes)
   * @param excludeWs Optional WebSocket client to exclude (for internal broadcasts)
   * @returns Number of clients that received the broadcast
   */
  broadcastToContext(contextKey: string, message: any, excludeUserId?: string, excludeWs?: WSClient): number {
    const contextClients = this.clients.get(contextKey);
    if (!contextClients) return 0;

    const messageStr = JSON.stringify(message);
    let broadcastCount = 0;
    
    contextClients.forEach(client => {
      const shouldExclude = 
        client === excludeWs || 
        (excludeUserId && client.userId === excludeUserId);
        
      if (!shouldExclude && client.readyState === WebSocket.OPEN) {
        client.send(messageStr);
        broadcastCount++;
      }
    });

    return broadcastCount;
  }

  /**
   * Legacy method for backward compatibility - broadcasts to journey context
   * @deprecated Use broadcastToContext instead
   */
  broadcastToJourney(journeyId: string, message: any, excludeUserId?: string, excludeWs?: WSClient): number {
    return this.broadcastToContext(`journey:${journeyId}`, message, excludeUserId, excludeWs);
  }

  /**
   * Ping all participants in a session to trigger automatic location updates
   * Used by the auto-ping cron job to ensure 24-hour sessions get background updates
   * @param sessionId Session ID to ping
   * @param memberUserIds List of user IDs to ping
   */
  async pingSessionParticipants(sessionId: number, memberUserIds: string[]): Promise<void> {
    try {
      const contextKey = `session:${sessionId}`;
      const wsMessage = {
        type: 'location_ping_request',
        reason: 'automatic_24hr_update',
        timestamp: new Date().toISOString()
      };

      // Broadcast to connected WebSocket clients
      const wsCount = this.broadcastToContext(contextKey, wsMessage);
      console.log(`[LocationWS] Broadcasted auto-ping to ${wsCount} connected client(s) in session ${sessionId}`);

      // Get offline participants
      const contextClients = this.clients.get(contextKey);
      const connectedUserIds = new Set<string>();
      if (contextClients) {
        contextClients.forEach(client => {
          if (client.userId) {
            connectedUserIds.add(client.userId);
          }
        });
      }

      const offlineUserIds = memberUserIds.filter(userId => !connectedUserIds.has(userId));

      if (offlineUserIds.length === 0) {
        console.log(`[LocationWS] All participants already connected - auto-ping complete`);
        return;
      }

      // Send SILENT Web Push to offline participants
      // Silent pushes wake the service worker but DON'T show visible notifications
      const pushPayload = {
        type: 'LOCATION_PING',
        silent: true, // Indicates this is a silent background update - no visible notification
        sessionId: sessionId.toString(),
        contextType: 'session',
        timestamp: new Date().toISOString(),
        reason: 'auto_ping_background' // Helps identify this is from the cron, not user action
      };

      console.log(`[LocationWS] Sending auto-ping Web Push to ${offlineUserIds.length} offline participant(s)`);
      for (const userId of offlineUserIds) {
        try {
          await pushNotificationService.sendToUser(userId, pushPayload);
        } catch (error) {
          console.error(`[LocationWS] Failed to send auto-ping to user ${userId}:`, error);
        }
      }
    } catch (error) {
      console.error('[LocationWS] Error pinging session participants:', error);
    }
  }

  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      try {
        if (!this.wss) return;

        this.wss.clients.forEach((ws: WebSocket) => {
          try {
            const client = ws as WSClient;
            
            if (client.isAlive === false) {
              // Use setImmediate to prevent errors from affecting timer
              setImmediate(() => {
                this.handleDisconnect(client).catch(err => {
                  console.error('[LocationWS] Disconnect error:', String(err));
                });
              });
              try {
                client.terminate();
              } catch (termErr) {
                console.error('[LocationWS] Terminate error:', String(termErr));
              }
              return;
            }

            client.isAlive = false;
            try {
              client.ping();
            } catch (pingErr) {
              console.error('[LocationWS] Ping error:', String(pingErr));
            }
          } catch (clientErr) {
            console.error('[LocationWS] Client heartbeat error:', String(clientErr));
          }
        });
      } catch (error) {
        console.error('[LocationWS] Heartbeat error:', String(error));
      }
    }, 30000);
  }

  async cleanup() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
    }

    if (this.wss) {
      this.wss.close();
    }

    this.clients.clear();
  }
}

export const locationWebSocketServer = new LocationWebSocketServer();
