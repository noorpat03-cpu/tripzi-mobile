import { Server as HTTPServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { db } from './db';
import { 
  activeSharingSessions, 
  locationHistory, 
  journeyLocationSharing,
  tripLocationSharing,
  users 
} from '@shared/schema';
import { eq, and } from 'drizzle-orm';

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
  isAlive?: boolean;
}

class LocationWebSocketServer {
  private wss: WebSocketServer | null = null;
  private clients: Map<string, Set<WSClient>> = new Map();
  private heartbeatInterval: NodeJS.Timeout | null = null;

  async initialize(httpServer: HTTPServer) {
    console.log('[LocationWS] Initializing location sharing WebSocket server...');

    this.wss = new WebSocketServer({ 
      server: httpServer,
      path: '/ws/location'
    });

    this.wss.on('connection', this.handleConnection.bind(this));

    this.startHeartbeat();

    console.log('[LocationWS] ✅ WebSocket server initialized on path /ws/location');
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
            ws.send(JSON.stringify({ type: 'error', message: 'Unknown message type' }));
        }
      } catch (error) {
        console.error('[LocationWS] Error processing message:', error);
        ws.send(JSON.stringify({ type: 'error', message: 'Invalid message format' }));
      }
    });

    ws.on('close', () => {
      this.handleDisconnect(ws);
    });

    ws.on('error', (error) => {
      console.error('[LocationWS] WebSocket error:', error);
    });
  }

  private async handleAuth(ws: WSClient, message: any) {
    const { firebaseToken, journeyId } = message;

    if (!firebaseToken || !journeyId) {
      ws.send(JSON.stringify({ type: 'auth_error', message: 'Missing authentication token or journeyId' }));
      ws.close();
      return;
    }

    let userId: string;
    
    try {
      const { firebaseAdmin } = await import('./firebase-admin');
      const decodedToken = await firebaseAdmin.auth().verifyIdToken(firebaseToken);
      userId = decodedToken.uid;
    } catch (error) {
      console.error('[LocationWS] Firebase token verification failed:', error);
      ws.send(JSON.stringify({ type: 'auth_error', message: 'Invalid authentication token' }));
      ws.close();
      return;
    }

    // Check if user has Pro subscription
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user || user.subscriptionPlan !== 'pro' || user.subscriptionStatus !== 'active') {
      console.log(`[LocationWS] User ${userId} doesn't have Pro subscription (plan: ${user?.subscriptionPlan})`);
      ws.send(JSON.stringify({ 
        type: 'auth_error', 
        message: 'Location sharing requires an Explorer Pro subscription',
        requiresUpgrade: true,
        currentPlan: user?.subscriptionPlan || 'explorer',
        requiredPlan: 'pro'
      }));
      ws.close();
      return;
    }

    const hasPermission = await db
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

    if (hasPermission.length === 0) {
      ws.send(JSON.stringify({ 
        type: 'auth_error', 
        message: 'Location sharing not enabled for this journey' 
      }));
      ws.close();
      return;
    }

    ws.userId = userId;
    ws.journeyId = journeyId;

    if (!this.clients.has(journeyId)) {
      this.clients.set(journeyId, new Set());
    }
    this.clients.get(journeyId)!.add(ws);

    const session = await db
      .select()
      .from(activeSharingSessions)
      .where(
        and(
          eq(activeSharingSessions.userId, userId),
          eq(activeSharingSessions.journeyId, journeyId),
          eq(activeSharingSessions.isActive, true)
        )
      )
      .limit(1);

    if (session.length === 0) {
      await db.insert(activeSharingSessions).values({
        userId,
        journeyId,
        isActive: true,
      });
    }

    console.log(`[LocationWS] User ${userId} authenticated for journey ${journeyId}`);
    ws.send(JSON.stringify({ 
      type: 'auth_success', 
      message: 'Connected to location sharing',
      journeyId 
    }));

    await this.sendParticipantLocations(ws);
  }

  private async handleLocationUpdate(ws: WSClient, message: any) {
    if (!ws.userId || !ws.journeyId) {
      ws.send(JSON.stringify({ type: 'error', message: 'Not authenticated' }));
      return;
    }

    const { latitude, longitude, accuracy, batteryLevel, isCharging, tripId } = message;

    if (latitude === undefined || longitude === undefined) {
      ws.send(JSON.stringify({ type: 'error', message: 'Missing location data' }));
      return;
    }

    const locationUpdate: LocationUpdate = {
      userId: ws.userId,
      journeyId: ws.journeyId,
      tripId,
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      accuracy: accuracy ? parseInt(accuracy) : undefined,
      batteryLevel: batteryLevel ? parseInt(batteryLevel) : undefined,
      isCharging: isCharging ?? undefined,
      timestamp: new Date()
    };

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
          eq(activeSharingSessions.journeyId, ws.journeyId)
        )
      );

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

    this.broadcastToJourney(ws.journeyId, broadcastMessage);

    console.log(`[LocationWS] Broadcasting location for user ${ws.userId} in journey ${ws.journeyId}`);
  }

  private async sendParticipantLocations(ws: WSClient) {
    if (!ws.journeyId) return;

    const participants = await db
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
          eq(activeSharingSessions.journeyId, ws.journeyId),
          eq(activeSharingSessions.isActive, true)
        )
      );

    ws.send(JSON.stringify({
      type: 'participants',
      data: participants.map(p => ({
        userId: p.userId,
        firstName: p.firstName || 'Unknown',
        lastName: p.lastName || '',
        profileImageUrl: p.profileImageUrl,
        latitude: p.latitude ? parseFloat(p.latitude) : null,
        longitude: p.longitude ? parseFloat(p.longitude) : null,
        accuracy: p.accuracy,
        batteryLevel: p.batteryLevel,
        lastUpdate: p.lastUpdate?.toISOString(),
      }))
    }));
  }

  private async handleStopSharing(ws: WSClient) {
    if (!ws.userId || !ws.journeyId) return;

    await db
      .update(activeSharingSessions)
      .set({ isActive: false })
      .where(
        and(
          eq(activeSharingSessions.userId, ws.userId),
          eq(activeSharingSessions.journeyId, ws.journeyId)
        )
      );

    this.broadcastToJourney(ws.journeyId, {
      type: 'participant_offline',
      data: { userId: ws.userId }
    }, undefined, ws); // Pass excludeWs as 4th parameter

    console.log(`[LocationWS] User ${ws.userId} stopped sharing location`);
  }

  private handleDisconnect(ws: WSClient) {
    if (ws.journeyId && ws.userId) {
      const journeyClients = this.clients.get(ws.journeyId);
      if (journeyClients) {
        journeyClients.delete(ws);
        if (journeyClients.size === 0) {
          this.clients.delete(ws.journeyId);
        }
      }

      console.log(`[LocationWS] User ${ws.userId} disconnected from journey ${ws.journeyId}`);
    }
  }

  /**
   * Broadcast a message to all participants in a journey
   * @param journeyId Journey ID to broadcast to
   * @param message Message payload to send
   * @param excludeUserId Optional user ID to exclude from broadcast (for emergency alerts from external routes)
   * @param excludeWs Optional WebSocket client to exclude (for internal broadcasts)
   * @returns Number of clients that received the broadcast
   */
  broadcastToJourney(journeyId: string, message: any, excludeUserId?: string, excludeWs?: WSClient): number {
    const journeyClients = this.clients.get(journeyId);
    if (!journeyClients) return 0;

    const messageStr = JSON.stringify(message);
    let broadcastCount = 0;
    
    journeyClients.forEach(client => {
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

  private startHeartbeat() {
    this.heartbeatInterval = setInterval(() => {
      if (!this.wss) return;

      this.wss.clients.forEach((ws: WebSocket) => {
        const client = ws as WSClient;
        
        if (client.isAlive === false) {
          this.handleDisconnect(client);
          return client.terminate();
        }

        client.isAlive = false;
        client.ping();
      });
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
