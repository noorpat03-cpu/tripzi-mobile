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
  locationAlerts
} from '@shared/schema';
import { eq, and, desc } from 'drizzle-orm';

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
  isAlive?: boolean;
}

class LocationWebSocketServer {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<WSClient>> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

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
    const { firebaseToken, sessionId, journeyId, tripId } = message;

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

    if (!this.clients.has(contextKey)) {
      this.clients.set(contextKey, new Set());
    }
    this.clients.get(contextKey)!.add(ws);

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
        await db.insert(activeSharingSessions).values({
          userId,
          journeyId: actualContextType === 'journey' ? journeyId : null,
          tripId: actualContextType === 'trip' ? numericTripId : null,
          contextType: actualContextType,
          isActive: true,
        });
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

    const { latitude, longitude, accuracy, batteryLevel, isCharging } = message;

    if (latitude === undefined || longitude === undefined) {
      this.safeSend(ws, { type: 'error', message: 'Missing location data' });
      return;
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
      timestamp: new Date()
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

    const broadcastMessage = {
      type: 'location_broadcast',
      data: {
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
      }
    };

    this.broadcastToContext(ws.contextKey, broadcastMessage);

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

  private async handleDisconnect(ws: WSClient) {
    if (ws.contextKey && ws.userId) {
      const contextClients = this.clients.get(ws.contextKey);
      if (contextClients) {
        contextClients.delete(ws);
        if (contextClients.size === 0) {
          this.clients.delete(ws.contextKey);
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
