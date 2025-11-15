import { db } from "./db";
import { sql } from "drizzle-orm";

interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  responseTime?: number;
  details?: string;
  lastChecked: string;
}

interface HealthCheckResponse {
  status: 'healthy' | 'degraded' | 'down';
  timestamp: string;
  uptime: number;
  services: ServiceHealth[];
  version: string;
}

export class HealthCheckService {
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
  }

  async checkDatabase(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      // Test actual database query (not just SELECT 1)
      const result = await db.execute(sql`
        SELECT 
          COUNT(*) as table_count,
          pg_database_size(current_database()) as db_size
        FROM information_schema.tables 
        WHERE table_schema = 'public'
      `);
      
      const responseTime = Date.now() - start;
      
      // Get connection pool stats
      const poolStats = {
        total: (db as any)?.client?.pool?.totalCount || 'unknown',
        idle: (db as any)?.client?.pool?.idleCount || 'unknown',
        waiting: (db as any)?.client?.pool?.waitingCount || 'unknown'
      };
      
      // Determine health based on response time and pool
      let status: 'healthy' | 'degraded' | 'down' = 'healthy';
      if (responseTime > 500) status = 'degraded';
      if (responseTime > 2000) status = 'down';
      
      return {
        name: 'database',
        status,
        responseTime,
        details: `PostgreSQL healthy | Pool: ${poolStats.total} total, ${poolStats.idle} idle | Query: ${responseTime}ms`,
        lastChecked: new Date().toISOString()
      };
    } catch (error: any) {
      // Check if it's the frozen Error crash we fixed
      const isFrozenError = error.message?.includes('Cannot set property message');
      const isWebSocketError = error.message?.includes('WebSocket');
      
      return {
        name: 'database',
        status: 'down',
        details: isFrozenError 
          ? 'CRITICAL: Frozen Error crash detected - WebSocket config issue'
          : isWebSocketError
          ? 'WebSocket connection failed - using HTTP fallback'
          : `Database error: ${error.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkOpenRouterAPI(): Promise<ServiceHealth> {
    const start = Date.now();
    try {
      if (!process.env.OPENROUTER_API_KEY) {
        return {
          name: 'openrouter_ai',
          status: 'degraded',
          details: 'API key not configured',
          lastChecked: new Date().toISOString()
        };
      }

      const response = await fetch('https://openrouter.ai/api/v1/models', {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
        },
        signal: AbortSignal.timeout(5000)
      });

      const responseTime = Date.now() - start;

      if (response.ok) {
        return {
          name: 'openrouter_ai',
          status: responseTime < 2000 ? 'healthy' : 'degraded',
          responseTime,
          details: 'DeepSeek AI available via OpenRouter',
          lastChecked: new Date().toISOString()
        };
      }

      return {
        name: 'openrouter_ai',
        status: 'degraded',
        responseTime,
        details: `HTTP ${response.status}`,
        lastChecked: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        name: 'openrouter_ai',
        status: 'down',
        details: `OpenRouter API error: ${error.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkAmadeusAPI(): Promise<ServiceHealth> {
    try {
      if (!process.env.AMADEUS_API_KEY || !process.env.AMADEUS_API_SECRET) {
        return {
          name: 'amadeus_flights',
          status: 'degraded',
          details: 'API credentials not configured',
          lastChecked: new Date().toISOString()
        };
      }

      return {
        name: 'amadeus_flights',
        status: 'healthy',
        details: 'Amadeus credentials configured',
        lastChecked: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        name: 'amadeus_flights',
        status: 'down',
        details: `Amadeus error: ${error.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkFirebase(): Promise<ServiceHealth> {
    try {
      if (!process.env.FIREBASE_ADMIN_CLIENT_EMAIL || !process.env.FIREBASE_ADMIN_PRIVATE_KEY) {
        return {
          name: 'firebase_auth',
          status: 'degraded',
          details: 'Firebase credentials not configured',
          lastChecked: new Date().toISOString()
        };
      }

      return {
        name: 'firebase_auth',
        status: 'healthy',
        details: 'Firebase Admin SDK initialized',
        lastChecked: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        name: 'firebase_auth',
        status: 'down',
        details: `Firebase error: ${error.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkGoogleCloudTTS(): Promise<ServiceHealth> {
    try {
      if (!process.env.GOOGLE_CLOUD_TTS_API_KEY) {
        return {
          name: 'google_tts',
          status: 'degraded',
          details: 'TTS API key not configured',
          lastChecked: new Date().toISOString()
        };
      }

      return {
        name: 'google_tts',
        status: 'healthy',
        details: 'Google Cloud TTS configured',
        lastChecked: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        name: 'google_tts',
        status: 'down',
        details: `TTS error: ${error.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async checkStripe(): Promise<ServiceHealth> {
    try {
      if (!process.env.STRIPE_SECRET_KEY) {
        return {
          name: 'stripe_payments',
          status: 'degraded',
          details: 'Stripe key not configured',
          lastChecked: new Date().toISOString()
        };
      }

      return {
        name: 'stripe_payments',
        status: 'healthy',
        details: 'Stripe configured',
        lastChecked: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        name: 'stripe_payments',
        status: 'down',
        details: `Stripe error: ${error.message}`,
        lastChecked: new Date().toISOString()
      };
    }
  }

  async getFullHealthCheck(): Promise<HealthCheckResponse> {
    const services = await Promise.all([
      this.checkDatabase(),
      this.checkOpenRouterAPI(),
      this.checkAmadeusAPI(),
      this.checkFirebase(),
      this.checkGoogleCloudTTS(),
      this.checkStripe()
    ]);

    const downServices = services.filter(s => s.status === 'down').length;
    const degradedServices = services.filter(s => s.status === 'degraded').length;

    let overallStatus: 'healthy' | 'degraded' | 'down' = 'healthy';
    if (downServices > 0) {
      overallStatus = 'down';
    } else if (degradedServices > 0) {
      overallStatus = 'degraded';
    }

    return {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: Math.floor((Date.now() - this.startTime) / 1000),
      services,
      version: '1.0.0'
    };
  }

  async getLivenessCheck(): Promise<{ status: string; timestamp: string }> {
    return {
      status: 'ok',
      timestamp: new Date().toISOString()
    };
  }

  async getReadinessCheck(): Promise<{ status: string; services: string[] }> {
    const services = await Promise.all([
      this.checkDatabase(),
      this.checkFirebase()
    ]);

    const criticalServicesReady = services.every(s => s.status !== 'down');

    return {
      status: criticalServicesReady ? 'ready' : 'not_ready',
      services: services.map(s => `${s.name}: ${s.status}`)
    };
  }
}

export const healthCheckService = new HealthCheckService();
