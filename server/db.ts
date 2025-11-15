import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Production-safe Neon configuration
// Use REPLIT_CONTEXT to detect production deployments (NOT NODE_ENV which Replit doesn't set)
// REPLIT_CONTEXT = 'prod' in production deployments, undefined/not set in development
const isProduction = process.env.REPLIT_CONTEXT === 'prod';

if (!isProduction) {
  // Development: Use WebSockets for better performance
  neonConfig.webSocketConstructor = ws;
  neonConfig.useSecureWebSocket = true;
  neonConfig.pipelineConnect = false;
  console.log('[Database] Development mode: Using WebSocket connection');
} else {
  // Production: Use HTTP fetch instead of WebSockets to avoid frozen Error crashes
  neonConfig.fetchConnectionCache = true;
  neonConfig.pipelineConnect = 'password';
  console.log('[Database] Production mode: Using HTTP connection (frozen Error workaround)');
}

console.log(`[Database] Environment: REPLIT_CONTEXT=${process.env.REPLIT_CONTEXT || 'undefined'}, isProduction=${isProduction}`);

// Create connection pool with production-safe configuration
export const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  max: isProduction ? 10 : 20, // Lower max connections in production
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: isProduction ? 10000 : 5000, // Longer timeout in production
});

// Production-safe error handler - log but don't crash the entire app
pool.on('error', (err) => {
  console.error('[Database] Pool error:', String(err));
  // Don't exit in production - let individual queries fail gracefully
  if (!isProduction) {
    console.error('[Database] Exiting due to pool error in development');
    process.exit(-1);
  } else {
    console.error('[Database] Pool error in production - queries may fail temporarily');
  }
});

export const db = drizzle({ client: pool, schema });