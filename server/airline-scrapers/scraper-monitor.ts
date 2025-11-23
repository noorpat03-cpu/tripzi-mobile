import { db } from '../db';
import { sql } from 'drizzle-orm';

interface ScraperStats {
  airlineCode: string;
  totalAttempts: number;
  successfulScrapes: number;
  failedScrapes: number;
  captchaBlocks: number;
  timeouts: number;
  consecutiveFailures: number;
  lastSuccess: Date | null;
  lastFailure: Date | null;
  successRate: number;
  isEnabled: boolean;
  disabledReason?: string;
}

interface ScraperEvent {
  airlineCode: string;
  timestamp: Date;
  success: boolean;
  reason?: string;
  delayDetected?: number;
  confidence?: string;
  screenshotPath?: string;
}

export class ScraperMonitorService {
  private stats: Map<string, ScraperStats> = new Map();
  private readonly MAX_CONSECUTIVE_FAILURES = 3;
  private readonly DISABLE_THRESHOLD = 3;
  private events: ScraperEvent[] = [];

  initializeAirline(airlineCode: string): void {
    if (!this.stats.has(airlineCode)) {
      this.stats.set(airlineCode, {
        airlineCode,
        totalAttempts: 0,
        successfulScrapes: 0,
        failedScrapes: 0,
        captchaBlocks: 0,
        timeouts: 0,
        consecutiveFailures: 0,
        lastSuccess: null,
        lastFailure: null,
        successRate: 0,
        isEnabled: true
      });
    }
  }

  recordSuccess(
    airlineCode: string, 
    delayDetected?: number, 
    confidence?: string,
    screenshotPath?: string
  ): void {
    this.initializeAirline(airlineCode);
    const stats = this.stats.get(airlineCode)!;

    stats.totalAttempts++;
    stats.successfulScrapes++;
    stats.consecutiveFailures = 0;
    stats.lastSuccess = new Date();
    stats.successRate = (stats.successfulScrapes / stats.totalAttempts) * 100;

    this.events.push({
      airlineCode,
      timestamp: new Date(),
      success: true,
      delayDetected,
      confidence,
      screenshotPath
    });

    console.log(`✅ [ScraperMonitor] ${airlineCode}: Success (${stats.successfulScrapes}/${stats.totalAttempts}, ${stats.successRate.toFixed(1)}% success rate)`);
  }

  recordFailure(
    airlineCode: string, 
    reason: 'captcha' | 'timeout' | 'error' | 'no_data',
    screenshotPath?: string
  ): void {
    this.initializeAirline(airlineCode);
    const stats = this.stats.get(airlineCode)!;

    stats.totalAttempts++;
    stats.failedScrapes++;
    stats.consecutiveFailures++;
    stats.lastFailure = new Date();
    stats.successRate = (stats.successfulScrapes / stats.totalAttempts) * 100;

    if (reason === 'captcha') stats.captchaBlocks++;
    if (reason === 'timeout') stats.timeouts++;

    this.events.push({
      airlineCode,
      timestamp: new Date(),
      success: false,
      reason,
      screenshotPath
    });

    console.warn(`⚠️ [ScraperMonitor] ${airlineCode}: Failure (${reason}) - ${stats.consecutiveFailures} consecutive failures`);

    if (stats.consecutiveFailures >= this.DISABLE_THRESHOLD) {
      this.disableScraper(airlineCode, `${stats.consecutiveFailures} consecutive failures (last: ${reason})`);
    }
  }

  disableScraper(airlineCode: string, reason: string): void {
    const stats = this.stats.get(airlineCode);
    if (stats && stats.isEnabled) {
      stats.isEnabled = false;
      stats.disabledReason = reason;
      console.error(`🚫 [ScraperMonitor] ${airlineCode} DISABLED: ${reason}`);
      console.log(`   Falling back to AeroDataBox for ${airlineCode} flights`);
    }
  }

  enableScraper(airlineCode: string): void {
    const stats = this.stats.get(airlineCode);
    if (stats) {
      stats.isEnabled = true;
      stats.consecutiveFailures = 0;
      stats.disabledReason = undefined;
      console.log(`✅ [ScraperMonitor] ${airlineCode} RE-ENABLED`);
    }
  }

  isScraperEnabled(airlineCode: string): boolean {
    const stats = this.stats.get(airlineCode);
    return stats ? stats.isEnabled : true;
  }

  getStats(airlineCode?: string): ScraperStats | ScraperStats[] {
    if (airlineCode) {
      this.initializeAirline(airlineCode);
      return this.stats.get(airlineCode)!;
    }
    return Array.from(this.stats.values());
  }

  getRecentEvents(airlineCode?: string, limit: number = 50): ScraperEvent[] {
    let events = this.events;
    
    if (airlineCode) {
      events = events.filter(e => e.airlineCode === airlineCode);
    }

    return events.slice(-limit).reverse();
  }

  generateHealthReport(): string {
    const allStats = Array.from(this.stats.values());
    
    if (allStats.length === 0) {
      return '📊 Scraper Health Report: No scraper activity yet';
    }

    let report = '\n╔══════════════════════════════════════════════════════════════╗\n';
    report += '║           AIRLINE SCRAPER HEALTH REPORT                     ║\n';
    report += '╠══════════════════════════════════════════════════════════════╣\n';

    allStats.sort((a, b) => b.successRate - a.successRate);

    for (const stats of allStats) {
      const status = stats.isEnabled ? '✅' : '🚫';
      const successBar = '█'.repeat(Math.floor(stats.successRate / 10));
      const failBar = '░'.repeat(10 - Math.floor(stats.successRate / 10));
      
      report += `║ ${status} ${stats.airlineCode.padEnd(4)} │ ${successBar}${failBar} ${stats.successRate.toFixed(1)}% `;
      report += `(${stats.successfulScrapes}/${stats.totalAttempts}) `;
      
      if (!stats.isEnabled) {
        report += `\n║        │ DISABLED: ${stats.disabledReason}`;
      }
      
      if (stats.consecutiveFailures > 0) {
        report += `\n║        │ ⚠️  ${stats.consecutiveFailures} consecutive failures`;
      }
      
      report += '\n';
    }

    report += '╚══════════════════════════════════════════════════════════════╝\n';

    const totalAttempts = allStats.reduce((sum, s) => sum + s.totalAttempts, 0);
    const totalSuccess = allStats.reduce((sum, s) => sum + s.successfulScrapes, 0);
    const overallRate = totalAttempts > 0 ? (totalSuccess / totalAttempts) * 100 : 0;

    report += `\n📈 Overall Success Rate: ${overallRate.toFixed(1)}% (${totalSuccess}/${totalAttempts} attempts)\n`;
    report += `🔴 CAPTCHA Blocks: ${allStats.reduce((sum, s) => sum + s.captchaBlocks, 0)}\n`;
    report += `⏱️  Timeouts: ${allStats.reduce((sum, s) => sum + s.timeouts, 0)}\n`;
    report += `🚫 Disabled Scrapers: ${allStats.filter(s => !s.isEnabled).length}\n`;

    return report;
  }

  reset(airlineCode?: string): void {
    if (airlineCode) {
      this.stats.delete(airlineCode);
      this.events = this.events.filter(e => e.airlineCode !== airlineCode);
      console.log(`🔄 [ScraperMonitor] Reset stats for ${airlineCode}`);
    } else {
      this.stats.clear();
      this.events = [];
      console.log(`🔄 [ScraperMonitor] Reset all stats`);
    }
  }
}

export const scraperMonitor = new ScraperMonitorService();
