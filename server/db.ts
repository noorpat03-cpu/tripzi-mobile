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
// Use REPLIT_CONTEXT to detect production deployments (not NODE_ENV which isn't set by Replit)
// REPLIT_CONTEXT = 'prod' in production deployments, 'workspace' in development
const isProduction = process.env.REPLIT_CONTEXT === 'prod';

// Only configure WebSockets in development when explicitly enabled
// In production, don't override anything - let Neon use default HTTP fetch behavior
// This prevents frozen Error crashes in production deployments
if (!isProduction) {
  // Development: Use WebSockets for better performance
  neonConfig.webSocketConstructor = ws;
  neonConfig.useSecureWebSocket = true;
  neonConfig.pipelineConnect = false;
  console.log('[Database] Development mode: Using WebSocket connection');
} else {
  // Production: Don't override webSocketConstructor - let Neon use HTTP fetch by default
  // This avoids frozen Error object issues in production
  console.log('[Database] Production mode: Using default HTTP fetch connection (no WebSocket override)');
}

// Log environment detection for debugging
console.log(`[Database] Environment: REPLIT_CONTEXT=${process.env.REPLIT_CONTEXT || 'undefined'}, isProduction=${isProduction}`);

// Create connection pool with environment-appropriate configuration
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