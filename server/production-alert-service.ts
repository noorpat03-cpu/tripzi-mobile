import { Resend } from 'resend';

interface AlertConfig {
  recipientEmail: string;
  alertThresholds: {
    databaseResponseTime: number; // ms
    apiResponseTime: number; // ms
    errorRate: number; // percentage
    consecutiveFailures: number; // number of failures before alerting
  };
}

interface ServiceStatus {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  responseTime?: number;
  details?: string;
}

class ProductionAlertService {
  private resend: Resend | null = null;
  private failureCount: Map<string, number> = new Map();
  private lastAlertTime: Map<string, number> = new Map();
  private alertCooldown = 15 * 60 * 1000; // 15 minutes between duplicate alerts

  private config: AlertConfig = {
    recipientEmail: process.env.ADMIN_EMAIL || 'admin@tripzi.app',
    alertThresholds: {
      databaseResponseTime: 2000, // Alert if DB queries take >2s
      apiResponseTime: 5000, // Alert if API calls take >5s
      errorRate: 10, // Alert if error rate >10%
      consecutiveFailures: 3 // Alert after 3 consecutive failures
    }
  };

  constructor() {
    if (process.env.RESEND_API_KEY) {
      this.resend = new Resend(process.env.RESEND_API_KEY);
    } else {
      console.warn('[ProductionAlerts] Resend API key not configured - alerts disabled');
    }
  }

  async checkAndAlert(services: ServiceStatus[]): Promise<void> {
    if (!this.resend) {
      console.log('[ProductionAlerts] Alert system disabled (no Resend key)');
      return;
    }

    const criticalIssues: string[] = [];
    const warnings: string[] = [];

    for (const service of services) {
      // Track failures
      const currentFailures = this.failureCount.get(service.name) || 0;

      if (service.status === 'down') {
        this.failureCount.set(service.name, currentFailures + 1);

        // Alert after consecutive failures threshold
        if (currentFailures + 1 >= this.config.alertThresholds.consecutiveFailures) {
          if (this.shouldSendAlert(service.name)) {
            criticalIssues.push(
              `🚨 ${service.name}: DOWN (${currentFailures + 1} consecutive failures)\n   Details: ${service.details || 'No details available'}`
            );
          }
        }
      } else if (service.status === 'degraded') {
        // Check response time thresholds
        if (service.responseTime) {
          const threshold = service.name === 'database' 
            ? this.config.alertThresholds.databaseResponseTime
            : this.config.alertThresholds.apiResponseTime;

          if (service.responseTime > threshold) {
            if (this.shouldSendAlert(`${service.name}-slow`)) {
              warnings.push(
                `⚠️ ${service.name}: SLOW (${service.responseTime}ms > ${threshold}ms threshold)\n   Details: ${service.details || 'No details'}`
              );
            }
          }
        }
        this.failureCount.set(service.name, 0); // Reset on degraded (not critical)
      } else {
        // Reset failure count on healthy
        this.failureCount.set(service.name, 0);
      }
    }

    // Send alerts if there are issues
    if (criticalIssues.length > 0 || warnings.length > 0) {
      await this.sendAlert(criticalIssues, warnings);
    }
  }

  private shouldSendAlert(serviceKey: string): boolean {
    const lastAlert = this.lastAlertTime.get(serviceKey) || 0;
    const now = Date.now();

    if (now - lastAlert < this.alertCooldown) {
      console.log(`[ProductionAlerts] Skipping ${serviceKey} alert (cooldown active)`);
      return false;
    }

    this.lastAlertTime.set(serviceKey, now);
    return true;
  }

  private async sendAlert(criticalIssues: string[], warnings: string[]): Promise<void> {
    const isProduction = process.env.REPLIT_CONTEXT === 'prod';
    const environment = isProduction ? '🔴 PRODUCTION' : '🟡 DEVELOPMENT';

    const subject = criticalIssues.length > 0
      ? `🚨 CRITICAL: Tripzi Service Failure (${environment})`
      : `⚠️ WARNING: Tripzi Performance Issue (${environment})`;

    const body = `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .critical { background: #fee; border-left: 4px solid #e53e3e; padding: 12px; margin: 8px 0; }
    .warning { background: #fef3cd; border-left: 4px solid #f59e0b; padding: 12px; margin: 8px 0; }
    .header { background: #1a202c; color: white; padding: 20px; }
    .timestamp { color: #666; font-size: 12px; }
    pre { background: #f7fafc; padding: 12px; border-radius: 4px; overflow-x: auto; }
  </style>
</head>
<body>
  <div class="header">
    <h1>Tripzi Production Alert</h1>
    <p class="timestamp">Detected at: ${new Date().toISOString()}</p>
    <p>Environment: ${environment}</p>
  </div>

  ${criticalIssues.length > 0 ? `
    <h2>🚨 Critical Issues</h2>
    ${criticalIssues.map(issue => `<div class="critical"><pre>${issue}</pre></div>`).join('')}
  ` : ''}

  ${warnings.length > 0 ? `
    <h2>⚠️ Warnings</h2>
    ${warnings.map(warning => `<div class="warning"><pre>${warning}</pre></div>`).join('')}
  ` : ''}

  <hr>
  <p><strong>Action Required:</strong></p>
  <ul>
    <li>Check health dashboard: <a href="https://tripzi.app/api/health">https://tripzi.app/api/health</a></li>
    <li>View system metrics: <a href="https://tripzi.app/api/system/health">System Health</a></li>
    <li>Check database status: <a href="https://tripzi.app/api/health/ready">Database Ready</a></li>
  </ul>

  <p style="color: #666; font-size: 12px;">
    This is an automated alert from Tripzi's production monitoring system.
    Alerts are rate-limited to once every 15 minutes per service.
  </p>
</body>
</html>
    `.trim();

    try {
      await this.resend!.emails.send({
        from: 'Tripzi Alerts <alerts@tripzi.app>',
        to: this.config.recipientEmail,
        subject,
        html: body
      });

      console.log(`[ProductionAlerts] ✅ Alert email sent to ${this.config.recipientEmail}`);
      console.log(`[ProductionAlerts] Critical: ${criticalIssues.length}, Warnings: ${warnings.length}`);
    } catch (error: any) {
      console.error('[ProductionAlerts] ❌ Failed to send alert email:', error.message);
    }
  }

  // Manual alert for critical system events
  async sendCriticalAlert(
    title: string, 
    message: string, 
    details?: Record<string, any>
  ): Promise<void> {
    if (!this.resend) return;

    const isProduction = process.env.REPLIT_CONTEXT === 'prod';
    const environment = isProduction ? '🔴 PRODUCTION' : '🟡 DEVELOPMENT';

    try {
      await this.resend.emails.send({
        from: 'Tripzi Alerts <alerts@tripzi.app>',
        to: this.config.recipientEmail,
        subject: `🚨 CRITICAL: ${title} (${environment})`,
        html: `
<!DOCTYPE html>
<html>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;">
  <div style="background: #1a202c; color: white; padding: 20px;">
    <h1>🚨 Critical System Alert</h1>
    <p>${new Date().toISOString()}</p>
    <p>Environment: ${environment}</p>
  </div>

  <div style="padding: 20px;">
    <h2>${title}</h2>
    <p>${message}</p>

    ${details ? `
      <h3>Details:</h3>
      <pre style="background: #f7fafc; padding: 12px; border-radius: 4px;">${JSON.stringify(details, null, 2)}</pre>
    ` : ''}
  </div>
</body>
</html>
        `
      });

      console.log(`[ProductionAlerts] ✅ Critical alert sent: ${title}`);
    } catch (error: any) {
      console.error('[ProductionAlerts] ❌ Failed to send critical alert:', error.message);
    }
  }

  getFailureCounts(): Map<string, number> {
    return new Map(this.failureCount);
  }

  resetFailureCount(serviceName: string): void {
    this.failureCount.delete(serviceName);
    this.lastAlertTime.delete(serviceName);
  }

  resetAllCounts(): void {
    this.failureCount.clear();
    this.lastAlertTime.clear();
  }
}

export const productionAlertService = new ProductionAlertService();
