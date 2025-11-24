import { Pool, neonConfig, neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import { drizzle as drizzleHttp } from 'drizzle-orm/neon-http';
import { sql } from 'drizzle-orm';
import ws from "ws";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Production-safe Neon configuration
// Check both NODE_ENV and REPLIT_CONTEXT for production detection
// NODE_ENV=production in Replit deployments, REPLIT_CONTEXT=prod in some cases
const isProduction = process.env.NODE_ENV === 'production' || process.env.REPLIT_CONTEXT === 'prod';

// Log deployment identifiers for verification
const deploymentId = process.env.REPLIT_DEPLOYMENT_ID || 'local';
const buildTimestamp = new Date().toISOString();
console.log(`[Database] 🚀 DEPLOYMENT INFO: ID=${deploymentId}, Build=${buildTimestamp}, Production=${isProduction}`);

// Production: Polyfill fetch for Neon's HTTP mode (Replit prod doesn't have global fetch)
if (isProduction && typeof globalThis.fetch === 'undefined') {
  const { fetch, Headers, Request, Response } = require('undici');
  globalThis.fetch = fetch;
  globalThis.Headers = Headers;
  globalThis.Request = Request;
  globalThis.Response = Response;
  console.log('[Database] ✅ Added fetch polyfill for production');
}

if (!isProduction) {
  // Development: Use WebSockets for better performance
  neonConfig.webSocketConstructor = ws;
  neonConfig.useSecureWebSocket = true;
  neonConfig.pipelineConnect = false;
  console.log('[Database] 🔧 Development mode: Using WebSocket connection');
} else {
  // Production: FORCE HTTP mode - explicitly disable WebSockets
  neonConfig.webSocketConstructor = undefined;
  neonConfig.fetchConnectionCache = true;
  neonConfig.pipelineConnect = 'password';
  console.log('[Database] 🔒 Production mode: HTTP connection FORCED (WebSocket disabled)');
  
  // Runtime verification - ensure WebSocket is truly disabled
  if (neonConfig.webSocketConstructor !== undefined) {
    console.error('[Database] ⚠️ CRITICAL: WebSocket still enabled! Force disabling...');
    neonConfig.webSocketConstructor = undefined;
  }
  
  // Double-check after force-disable
  console.log(`[Database] ✅ VERIFIED: webSocketConstructor = ${neonConfig.webSocketConstructor === undefined ? 'undefined (HTTP)' : 'ENABLED (ERROR!)'}`);
}

console.log(`[Database] Environment: REPLIT_CONTEXT=${process.env.REPLIT_CONTEXT || 'undefined'}, NODE_ENV=${process.env.NODE_ENV || 'undefined'}`);

// Create database client based on environment
// Production uses HTTP-only neon() client (no WebSocket fallback)
// Development uses WebSocket-based Pool() for better performance
let pool: Pool | undefined;
export const db = isProduction 
  ? (() => {
      console.log('[Database] 🔒 Using HTTP-only client (neon-http) - no WebSocket dependencies');
      const sql = neon(process.env.DATABASE_URL!);
      return drizzleHttp(sql, { schema });
    })()
  : (() => {
      console.log('[Database] 🔧 Using WebSocket Pool client for development');
      pool = new Pool({ 
        connectionString: process.env.DATABASE_URL,
        max: 20,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 5000,
        allowExitOnIdle: false,
        keepAlive: true,
        keepAliveInitialDelayMillis: 10000,
      });

      // Production-safe error handler - log but don't crash the entire app
      pool.on('error', (err) => {
        console.error('[Database] Pool error:', String(err));
        console.error('[Database] Connection will be automatically recreated by the pool');
        // Do NOT exit - let the pool handle reconnection gracefully
      });

      // Monitor pool health
      pool.on('connect', () => {
        console.log('[Database] New connection established');
      });

      pool.on('remove', () => {
        console.log('[Database] Connection removed from pool');
      });

      return drizzle({ client: pool, schema });
    })();

export { pool };

// Automatic retry wrapper with exponential backoff for database queries
export async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  initialDelay: number = 1000
): Promise<T> {
  let lastError: Error | unknown;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      
      // Don't retry on certain errors
      const shouldNotRetry = 
        error.message?.includes('unique constraint') ||
        error.message?.includes('foreign key') ||
        error.message?.includes('not found');
        
      if (shouldNotRetry || attempt === maxRetries) {
        throw error;
      }
      
      // Exponential backoff: 1s, 2s, 4s, 8s...
      const delay = initialDelay * Math.pow(2, attempt);
      console.log(`[Database] Retry ${attempt + 1}/${maxRetries} after ${delay}ms due to: ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw lastError;
}

// Connection warming - keeps database active and prevents cold starts
let warmupInterval: NodeJS.Timeout | null = null;

async function performWarmupPing(): Promise<void> {
  const start = Date.now();
  try {
    await withRetry(async () => {
      if (isProduction) {
        // HTTP-only client: use Drizzle query
        await db.execute(sql`SELECT 1 as warmup_ping`);
      } else {
        // WebSocket Pool client: use pool.query
        await pool!.query('SELECT 1 as warmup_ping');
      }
    }, 2, 500); // Quick retry for warmup
    
    const elapsed = Date.now() - start;
    console.log(`[Database] Warmup ping successful (${elapsed}ms)`);
  } catch (error: any) {
    console.error('[Database] Warmup ping failed:', error.message);
  }
}

export function startDatabaseWarmup() {
  if (warmupInterval) return; // Already running
  
  // Run immediate warmup to ensure database is active on startup
  performWarmupPing();
  
  // Warm up connection every 3 minutes (Neon suspends after 5 min of inactivity)
  // Using 3 minutes gives us a safe 2-minute buffer
  warmupInterval = setInterval(performWarmupPing, 3 * 60 * 1000);
  
  console.log('[Database] ✅ Connection warmup enabled (3-minute interval, immediate first ping)');
}

export function stopDatabaseWarmup() {
  if (warmupInterval) {
    clearInterval(warmupInterval);
    warmupInterval = null;
    console.log('[Database] Connection warmup stopped');
  }
}

// Get pool statistics
export function getPoolStats() {
  if (isProduction) {
    return {
      totalCount: 0,
      idleCount: 0,
      waitingCount: 0,
      maxConnections: 0,
    };
  }
  
  return {
    totalCount: pool!.totalCount,
    idleCount: pool!.idleCount,
    waitingCount: pool!.waitingCount,
    maxConnections: pool!.options.max,
  };
}