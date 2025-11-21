import { sendEmail } from './resend-email-service';
import { healthCheckService } from './health-check';
import { db } from './db';
import { sql } from 'drizzle-orm';

interface UptimeRobotAlert {
  status: 'up' | 'down';
  monitorUrl: string;
  monitorName: string;
  timestamp: Date;
}

interface RecoveryAction {
  action: string;
  success: boolean;
  details: string;
  timestamp: Date;
}

class UptimeRobotHandler {
  private recentAlerts = new Map<string, UptimeRobotAlert>();
  private recoveryAttempts = new Map<string, number>();
  private processedEmailIds = new Set<string>(); // Track processed Gmail message IDs
  private lastNotifiedState = new Map<string, 'up' | 'down'>(); // Track last notification sent per service
  private escalatedServices = new Set<string>(); // Track services that have sent escalation notification
  private readonly MAX_RECOVERY_ATTEMPTS = 3;
  
  /**
   * Parse UptimeRobot alert from email subject line
   * Format: "TEST: Monitor is DOWN: tripzi.app/api/rachel/health"
   * or: "Monitor is UP: tripzi.app/api/health (status code: 200)"
   */
  parseAlert(subject: string, fromEmail: string): UptimeRobotAlert | null {
    // Verify it's from UptimeRobot
    if (!fromEmail.includes('uptimerobot.com')) {
      return null;
    }

    // Extract status (UP or DOWN)
    const statusMatch = subject.match(/Monitor is (UP|DOWN)/i);
    if (!statusMatch) {
      return null;
    }

    const status = statusMatch[1].toLowerCase() as 'up' | 'down';

    // Extract monitor URL
    // Pattern matches: "Monitor is DOWN: tripzi.app/api/health" or "DOWN: tripzi.app/api/health"
    const urlMatch = subject.match(/(?:DOWN|UP):\s*([^\s()]+)/i);
    if (!urlMatch) {
      return null;
    }

    const monitorUrl = urlMatch[1];
    const monitorName = this.extractServiceName(monitorUrl);

    return {
      status,
      monitorUrl,
      monitorName,
      timestamp: new Date(),
    };
  }

  /**
   * Extract friendly service name from monitor URL
   */
  private extractServiceName(url: string): string {
    // tripzi.app/api/rachel/health → Rachel API Health
    // tripzi.app/api/health → Main API Health
    // tripzi.app/api/cities → Cities API
    
    if (url.includes('/health/ready')) return 'Database Health';
    if (url.includes('/rachel/health')) return 'Rachel AI Service';
    if (url.includes('/api/health')) return 'Main API Health';
    if (url.includes('/api/cities')) return 'Cities API';
    if (url.includes('/api/')) {
      const apiPath = url.split('/api/')[1];
      return `${apiPath.charAt(0).toUpperCase()}${apiPath.slice(1)} API`;
    }
    
    return url;
  }

  /**
   * Check if this Gmail message has already been processed
   */
  isEmailProcessed(gmailMessageId: string): boolean {
    return this.processedEmailIds.has(gmailMessageId);
  }

  /**
   * Mark a Gmail message as processed
   */
  markEmailProcessed(gmailMessageId: string): void {
    this.processedEmailIds.add(gmailMessageId);
  }

  /**
   * Handle UptimeRobot alert and attempt recovery if needed
   */
  async handleAlert(alert: UptimeRobotAlert, gmailMessageId?: string): Promise<void> {
    // Check if we've already processed this Gmail message
    if (gmailMessageId && this.isEmailProcessed(gmailMessageId)) {
      console.log(`🔔 [UptimeRobot] Skipping duplicate alert (already processed message ${gmailMessageId})`);
      return;
    }
    
    // Mark as processed
    if (gmailMessageId) {
      this.markEmailProcessed(gmailMessageId);
    }

    const key = alert.monitorUrl;
    
    console.log(`🔔 [UptimeRobot] Alert received: ${alert.monitorName} is ${alert.status.toUpperCase()}`);
    
    // Store alert
    this.recentAlerts.set(key, alert);

    if (alert.status === 'up') {
      // Service recovered
      console.log(`✅ [UptimeRobot] ${alert.monitorName} is back online`);
      this.recoveryAttempts.delete(key);
      this.escalatedServices.delete(key); // Clear escalation flag
      
      // Only send notification on state transition (DOWN→UP)
      const lastState = this.lastNotifiedState.get(key);
      if (lastState === 'down' || this.recentAlerts.has(key + '_down')) {
        await this.sendRecoveryNotification(alert, true, []);
        this.recentAlerts.delete(key + '_down');
        this.lastNotifiedState.set(key, 'up');
      }
      return;
    }

    // Service is DOWN - State Machine Implementation
    this.recentAlerts.set(key + '_down', alert);
    const attempts = (this.recoveryAttempts.get(key) || 0) + 1;
    this.recoveryAttempts.set(key, attempts);

    console.log(`🚨 [UptimeRobot] ${alert.monitorName} is DOWN (attempt ${attempts}/${this.MAX_RECOVERY_ATTEMPTS})`);

    // Set state to DOWN on first detection
    const lastState = this.lastNotifiedState.get(key);
    const isFirstDown = lastState !== 'down';
    if (isFirstDown) {
      this.lastNotifiedState.set(key, 'down');
    }

    // STATE MACHINE: Ordered guards for notification control
    
    // Guard 1: First DOWN detection → Send initial notification
    if (attempts === 1) {
      const actions = await this.attemptRecovery(alert);
      const serviceActuallyRecovered = await this.verifyServiceRecovery(alert);
      await this.sendRecoveryNotification(alert, serviceActuallyRecovered, actions);
      
      if (serviceActuallyRecovered) {
        // Service recovered on first attempt
        this.lastNotifiedState.set(key, 'up');
        this.recoveryAttempts.delete(key);
      }
      return;
    }
    
    // Guard 2: Attempts 2-MAX → Silent recovery, only notify on success
    if (attempts <= this.MAX_RECOVERY_ATTEMPTS) {
      const actions = await this.attemptRecovery(alert);
      const serviceActuallyRecovered = await this.verifyServiceRecovery(alert);
      
      if (serviceActuallyRecovered) {
        // Service recovered during silent attempts
        await this.sendRecoveryNotification(alert, true, actions);
        this.lastNotifiedState.set(key, 'up');
        this.recoveryAttempts.delete(key);
      } else {
        console.log(`📝 [UptimeRobot] Silent recovery attempt ${attempts}/${this.MAX_RECOVERY_ATTEMPTS}, service still down`);
      }
      return;
    }
    
    // Guard 3: Attempt MAX+1 → Send escalation ONCE, cap attempts
    if (attempts === this.MAX_RECOVERY_ATTEMPTS + 1) {
      if (!this.escalatedServices.has(key)) {
        await this.sendRecoveryNotification(alert, false, [
          {
            action: 'Manual intervention required',
            success: false,
            details: `Exceeded ${this.MAX_RECOVERY_ATTEMPTS} automatic recovery attempts`,
            timestamp: new Date()
          }
        ]);
        this.escalatedServices.add(key);
      }
      // Cap attempts to prevent unbounded growth
      this.recoveryAttempts.set(key, this.MAX_RECOVERY_ATTEMPTS + 1);
      return;
    }
    
    // Guard 4: Attempts > MAX+1 → Already escalated, log only
    console.log(`📝 [UptimeRobot] Service still down post-escalation (attempt ${attempts}), no notification`);
    // Keep attempts capped
    this.recoveryAttempts.set(key, this.MAX_RECOVERY_ATTEMPTS + 1);
  }

  /**
   * Attempt automated recovery actions based on service type
   */
  private async attemptRecovery(alert: UptimeRobotAlert): Promise<RecoveryAction[]> {
    const actions: RecoveryAction[] = [];

    console.log(`🔧 [UptimeRobot] Attempting automated recovery for ${alert.monitorName}...`);

    try {
      // Action 1: Database connection check and warmup
      if (alert.monitorUrl.includes('/health') || alert.monitorUrl.includes('/cities')) {
        const dbAction = await this.checkAndWarmDatabase();
        actions.push(dbAction);
      }

      // Action 2: Health check verification
      const healthAction = await this.verifyHealthStatus();
      actions.push(healthAction);

      // Action 3: Service-specific recovery
      if (alert.monitorUrl.includes('/rachel/health')) {
        // Rachel AI service check
        const rachelAction = await this.checkRachelService();
        actions.push(rachelAction);
      }

      // Action 4: Memory and resource cleanup
      const cleanupAction = await this.performCleanup();
      actions.push(cleanupAction);

      console.log(`✅ [UptimeRobot] Recovery actions completed: ${actions.filter(a => a.success).length}/${actions.length} successful`);

    } catch (error: any) {
      console.error(`❌ [UptimeRobot] Recovery attempt failed:`, error.message);
      actions.push({
        action: 'Recovery process',
        success: false,
        details: error.message,
        timestamp: new Date()
      });
    }

    return actions;
  }

  /**
   * Check database connection and perform warmup
   */
  private async checkAndWarmDatabase(): Promise<RecoveryAction> {
    try {
      const start = Date.now();
      await db.execute(sql`SELECT 1 as warmup_check`);
      const elapsed = Date.now() - start;
      
      return {
        action: 'Database Connection Check',
        success: true,
        details: `Database responsive (${elapsed}ms)`,
        timestamp: new Date()
      };
    } catch (error: any) {
      return {
        action: 'Database Connection Check',
        success: false,
        details: `Database connection failed: ${error.message}`,
        timestamp: new Date()
      };
    }
  }

  /**
   * Verify overall health status
   */
  private async verifyHealthStatus(): Promise<RecoveryAction> {
    try {
      const health = await healthCheckService.getFullHealthCheck();
      const downServices = health.services.filter(s => s.status === 'down');
      
      if (downServices.length === 0) {
        return {
          action: 'Health Check Verification',
          success: true,
          details: `All ${health.services.length} services healthy`,
          timestamp: new Date()
        };
      }
      
      return {
        action: 'Health Check Verification',
        success: false,
        details: `${downServices.length} service(s) down: ${downServices.map(s => s.name).join(', ')}`,
        timestamp: new Date()
      };
    } catch (error: any) {
      return {
        action: 'Health Check Verification',
        success: false,
        details: error.message,
        timestamp: new Date()
      };
    }
  }

  /**
   * Check Rachel AI service specifically
   */
  private async checkRachelService(): Promise<RecoveryAction> {
    try {
      // Test if Rachel service endpoints are accessible
      const response = await fetch('http://localhost:5000/api/rachel/health', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.ok) {
        return {
          action: 'Rachel AI Service Check',
          success: true,
          details: `Rachel service responding (HTTP ${response.status})`,
          timestamp: new Date()
        };
      }

      return {
        action: 'Rachel AI Service Check',
        success: false,
        details: `Rachel service returned HTTP ${response.status}`,
        timestamp: new Date()
      };
    } catch (error: any) {
      return {
        action: 'Rachel AI Service Check',
        success: false,
        details: error.message,
        timestamp: new Date()
      };
    }
  }

  /**
   * Verify if the service actually recovered by probing it
   */
  private async verifyServiceRecovery(alert: UptimeRobotAlert): Promise<boolean> {
    try {
      // For health endpoints, check if they're responding
      if (alert.monitorUrl.includes('/health')) {
        const url = `http://localhost:5000${alert.monitorUrl.replace(/^[^/]*/, '')}`;
        const response = await fetch(url, {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        });
        return response.ok;
      }
      
      // For other APIs, run a health check
      const health = await healthCheckService.getFullHealthCheck();
      const downServices = health.services.filter(s => s.status === 'down');
      return downServices.length === 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Perform memory and resource cleanup
   */
  private async performCleanup(): Promise<RecoveryAction> {
    try {
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const memUsage = process.memoryUsage();
      const heapUsedMB = Math.round(memUsage.heapUsed / 1024 / 1024);
      const heapTotalMB = Math.round(memUsage.heapTotal / 1024 / 1024);

      return {
        action: 'Memory Cleanup',
        success: true,
        details: `Heap: ${heapUsedMB}MB / ${heapTotalMB}MB`,
        timestamp: new Date()
      };
    } catch (error: any) {
      return {
        action: 'Memory Cleanup',
        success: false,
        details: error.message,
        timestamp: new Date()
      };
    }
  }

  /**
   * Send email notification about recovery attempt
   */
  private async sendRecoveryNotification(
    alert: UptimeRobotAlert,
    recovered: boolean,
    actions: RecoveryAction[]
  ): Promise<void> {
    try {
      const subject = recovered
        ? `✅ Auto-Fixed: ${alert.monitorName} Restored`
        : `⚠️ Issue Detected: ${alert.monitorName} Down`;

      const actionsHtml = actions.length > 0
        ? `
          <h3>Recovery Actions Taken:</h3>
          <ul>
            ${actions.map(a => `
              <li>
                ${a.success ? '✅' : '❌'} <strong>${a.action}</strong>: ${a.details}
                <br><small>${a.timestamp.toISOString()}</small>
              </li>
            `).join('')}
          </ul>
        `
        : '';

      const statusHtml = recovered
        ? `<p style="color: #10b981; font-size: 18px; font-weight: bold;">✅ Service Recovered</p>`
        : `<p style="color: #ef4444; font-size: 18px; font-weight: bold;">⚠️ Service Still Down</p>`;

      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #1e40af;">Tripzi Self-Healing System Report</h2>
          
          ${statusHtml}
          
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p><strong>Service:</strong> ${alert.monitorName}</p>
            <p><strong>Monitor:</strong> ${alert.monitorUrl}</p>
            <p><strong>Status:</strong> ${alert.status.toUpperCase()}</p>
            <p><strong>Detected:</strong> ${alert.timestamp.toISOString()}</p>
          </div>
          
          ${actionsHtml}
          
          <hr style="margin: 24px 0; border: none; border-top: 1px solid #e5e7eb;">
          
          <p style="color: #6b7280; font-size: 12px;">
            This is an automated message from Tripzi's self-healing monitoring system.
            ${recovered ? 'The issue was automatically resolved.' : 'Manual intervention may be required.'}
          </p>
        </div>
      `;

      await sendEmail(
        'noorpat01@gmail.com',
        subject,
        html
      );

      console.log(`📧 [UptimeRobot] Notification sent to noorpat01@gmail.com`);

    } catch (error: any) {
      console.error(`❌ [UptimeRobot] Failed to send notification:`, error.message);
    }
  }

  /**
   * Get recent alerts for monitoring
   */
  getRecentAlerts(): UptimeRobotAlert[] {
    return Array.from(this.recentAlerts.values());
  }

  /**
   * Clear old alerts (call periodically)
   */
  clearOldAlerts(olderThanHours: number = 24): void {
    const cutoff = Date.now() - (olderThanHours * 60 * 60 * 1000);
    
    for (const [key, alert] of this.recentAlerts.entries()) {
      if (alert.timestamp.getTime() < cutoff) {
        this.recentAlerts.delete(key);
      }
    }
  }
}

export const uptimeRobotHandler = new UptimeRobotHandler();
