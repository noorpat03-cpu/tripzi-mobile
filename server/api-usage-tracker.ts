import { db } from './db';
import { apiUsageTracking } from '@shared/schema';
import { eq, and, sql, lt } from 'drizzle-orm';

interface ApiUsageLimits {
  [key: string]: number;
}

const API_LIMITS: ApiUsageLimits = {
  'amadeus': 2000,                    // 2,000 free searches/month
  'rapidapi_aerodatabox': 100000,     // RapidAPI Pro: 100k requests/month
  'kiwi': 50000,                      // Generous limit (no official limit)
  'expedia': 50000,                   // Generous limit (no official limit)
  'opensky': 120000,                  // 4,000 credits/day * 30 days
  'flightaware': 500,                 // 500 free/month
  'oxylabs': 5000,                    // Free trial: 5,000 results/week (update to 20000 for Micro plan)
};

const THRESHOLD_WARNINGS = {
  '80': 0.80,
  '90': 0.90,
  '95': 0.95,
  '98': 0.98,
};

export class ApiUsageTracker {
  private provider: string;
  private limit: number;

  constructor(provider: string) {
    this.provider = provider.toLowerCase();
    this.limit = API_LIMITS[this.provider] || 10000;
  }

  private getCurrentMonthYear(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  }

  async getCurrentUsage(): Promise<{ count: number; limit: number; percentage: number }> {
    const monthYear = this.getCurrentMonthYear();
    
    const existing = await db
      .select()
      .from(apiUsageTracking)
      .where(
        and(
          eq(apiUsageTracking.apiProvider, this.provider),
          eq(apiUsageTracking.monthYear, monthYear)
        )
      )
      .limit(1);

    const count = existing[0]?.callCount || 0;
    const percentage = (count / this.limit) * 100;

    return { count, limit: this.limit, percentage };
  }

  async incrementUsage(): Promise<{ allowed: boolean; usage: any; warning?: string }> {
    const monthYear = this.getCurrentMonthYear();
    
    // First, ensure a record exists for this month (idempotent upsert with count=0)
    await db
      .insert(apiUsageTracking)
      .values({
        apiProvider: this.provider,
        monthYear,
        callCount: 0,
        limit: this.limit,
        lastCallAt: new Date()
      })
      .onConflictDoNothing();

    // Atomic increment: only succeeds if call_count < limit
    // This prevents race conditions and ensures we never exceed the limit
    const updated = await db
      .update(apiUsageTracking)
      .set({
        callCount: sql`${apiUsageTracking.callCount} + 1`,
        lastCallAt: new Date(),
        updatedAt: new Date()
      })
      .where(
        and(
          eq(apiUsageTracking.apiProvider, this.provider),
          eq(apiUsageTracking.monthYear, monthYear),
          lt(apiUsageTracking.callCount, this.limit) // Only increment if below limit
        )
      )
      .returning();

    // If no rows were updated, we've hit the limit
    if (updated.length === 0) {
      const current = await this.getCurrentUsage();
      console.error(`[API Usage] ❌ ${this.provider.toUpperCase()} LIMIT EXCEEDED: ${current.count}/${this.limit}`);
      return {
        allowed: false,
        usage: { count: current.count, limit: this.limit, percentage: 100 },
        warning: `API limit exceeded for ${this.provider}: ${current.count}/${this.limit} calls this month`
      };
    }

    const currentCount = updated[0].callCount;
    const percentage = (currentCount / this.limit) * 100;
    const usage = { count: currentCount, limit: this.limit, percentage };

    // Check thresholds and log warnings
    let warning: string | undefined;
    
    if (percentage >= THRESHOLD_WARNINGS['98']) {
      warning = `⚠️ CRITICAL: ${this.provider.toUpperCase()} at ${percentage.toFixed(1)}% (${currentCount}/${this.limit})`;
      console.error(`[API Usage] ${warning}`);
    } else if (percentage >= THRESHOLD_WARNINGS['95']) {
      warning = `⚠️ WARNING: ${this.provider.toUpperCase()} at ${percentage.toFixed(1)}% (${currentCount}/${this.limit})`;
      console.warn(`[API Usage] ${warning}`);
    } else if (percentage >= THRESHOLD_WARNINGS['90']) {
      warning = `⚠️ High usage: ${this.provider.toUpperCase()} at ${percentage.toFixed(1)}% (${currentCount}/${this.limit})`;
      console.warn(`[API Usage] ${warning}`);
    } else if (percentage >= THRESHOLD_WARNINGS['80']) {
      warning = `ℹ️ Approaching limit: ${this.provider.toUpperCase()} at ${percentage.toFixed(1)}% (${currentCount}/${this.limit})`;
      console.log(`[API Usage] ${warning}`);
    } else {
      console.log(`[API Usage] ${this.provider.toUpperCase()}: ${currentCount}/${this.limit} (${percentage.toFixed(1)}%)`);
    }

    return { allowed: true, usage, warning };
  }

  async checkUsageBeforeCall(): Promise<{ allowed: boolean; message?: string }> {
    const { count, limit, percentage } = await this.getCurrentUsage();
    
    if (count >= limit) {
      return {
        allowed: false,
        message: `API limit reached for ${this.provider}: ${count}/${limit} calls this month. Limit resets next month.`
      };
    }

    if (percentage >= 95) {
      console.warn(`[API Usage] ⚠️ ${this.provider.toUpperCase()} nearly exhausted: ${count}/${limit} (${percentage.toFixed(1)}%)`);
    }

    return { allowed: true };
  }

  static async getAllUsageStats(): Promise<any[]> {
    const monthYear = new Date().toISOString().slice(0, 7);
    
    const stats = await db
      .select()
      .from(apiUsageTracking)
      .where(eq(apiUsageTracking.monthYear, monthYear));

    return stats.map(stat => ({
      provider: stat.apiProvider,
      count: stat.callCount,
      limit: stat.limit,
      percentage: ((stat.callCount / stat.limit) * 100).toFixed(1),
      lastCall: stat.lastCallAt,
      status: stat.callCount >= stat.limit ? '❌ EXHAUSTED' :
              stat.callCount >= stat.limit * 0.95 ? '⚠️ CRITICAL' :
              stat.callCount >= stat.limit * 0.80 ? '⚠️ HIGH' : '✅ OK'
    }));
  }
}
