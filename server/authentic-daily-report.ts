import { sendTravelPlanEmail } from './email-service';

interface AuthenticMarketingMetrics {
  date: string;
  websiteStats: {
    status: 'integration_needed';
    message: string;
  };
  marketingPerformance: {
    status: 'integration_needed';
    message: string;
  };
  affiliateRevenue: {
    status: 'integration_needed';
    message: string;
  };
  systemHealth: {
    uptime: string;
    status: 'operational' | 'degraded';
    message: string;
  };
  alerts: Array<{
    type: 'info' | 'warning';
    message: string;
  }>;
}

class AuthenticDailyMarketingReporter {
  private adminEmails = [
    'purvicetravel@gmail.com',
    'noorpat01@gmail.com'
  ];

  async generateDailyReport(): Promise<AuthenticMarketingMetrics> {
    const today = new Date().toISOString().split('T')[0];
    
    const report: AuthenticMarketingMetrics = {
      date: today,
      websiteStats: {
        status: 'integration_needed',
        message: 'Google Analytics API integration required for authentic visitor data'
      },
      marketingPerformance: {
        status: 'integration_needed', 
        message: 'Social media APIs and user database integration needed for real signup tracking'
      },
      affiliateRevenue: {
        status: 'integration_needed',
        message: 'Affiliate partner APIs or click tracking database required for revenue data'
      },
      systemHealth: {
        uptime: 'Operational',
        status: 'operational',
        message: 'Server running, monitoring systems active'
      },
      alerts: [
        {
          type: 'info',
          message: 'Daily reporting framework operational - awaiting data source integrations'
        },
        {
          type: 'warning',
          message: 'To show real metrics, integrate: Google Analytics, social media APIs, affiliate tracking'
        }
      ]
    };

    return report;
  }

  private generateEmailReport(metrics: AuthenticMarketingMetrics): string {
    const { date, websiteStats, marketingPerformance, affiliateRevenue, systemHealth, alerts } = metrics;
    
    return `
<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; color: #333; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px; text-align: center; }
    .metric-card { background: #f8f9fa; border-left: 4px solid #667eea; margin: 15px 0; padding: 15px; }
    .metric-title { font-weight: bold; color: #667eea; margin-bottom: 10px; }
    .warning { color: #ffc107; }
    .info { color: #17a2b8; }
  </style>
</head>
<body>
  <div class="header">
    <h1>📊 Purvice Daily Status Report</h1>
    <p>Date: ${date}</p>
  </div>

  <div class="metric-card">
    <div class="metric-title">📈 Website Analytics</div>
    <div class="warning">Status: ${websiteStats.status}</div>
    <div>${websiteStats.message}</div>
  </div>

  <div class="metric-card">
    <div class="metric-title">🎯 Marketing Performance</div>
    <div class="warning">Status: ${marketingPerformance.status}</div>
    <div>${marketingPerformance.message}</div>
  </div>

  <div class="metric-card">
    <div class="metric-title">💰 Affiliate Revenue</div>
    <div class="warning">Status: ${affiliateRevenue.status}</div>
    <div>${affiliateRevenue.message}</div>
  </div>

  <div class="metric-card">
    <div class="metric-title">⚡ System Health</div>
    <div>Status: ${systemHealth.uptime}</div>
    <div>${systemHealth.message}</div>
  </div>

  ${alerts.length > 0 ? `
  <div class="metric-card">
    <div class="metric-title">🔔 System Alerts</div>
    ${alerts.map(alert => `<div class="${alert.type}">${alert.message}</div>`).join('')}
  </div>
  ` : ''}

  <div style="text-align: center; margin: 30px 0; color: #666;">
    <p><strong>Next Steps:</strong> Integrate real data sources for authentic metrics</p>
    <p>Automated by Purvice Marketing Intelligence • purvice.com</p>
  </div>
</body>
</html>
    `;
  }

  async sendDailyReport(): Promise<void> {
    try {
      const metrics = await this.generateDailyReport();
      const emailContent = this.generateEmailReport(metrics);
      
      const subject = `Purvice Daily Status Report - ${metrics.date} (Integration Required)`;
      
      for (const email of this.adminEmails) {
        await sendTravelPlanEmail(email, emailContent, subject);
      }
      
      console.log(`Authentic daily status report sent to ${this.adminEmails.length} recipients`);
    } catch (error) {
      console.error('Failed to send authentic daily status report:', error);
    }
  }

  async sendReportNow(): Promise<void> {
    await this.sendDailyReport();
  }

  startDailyReporting(): void {
    // Schedule daily reports at 9:00 AM UTC
    const now = new Date();
    const scheduledTime = new Date();
    scheduledTime.setUTCHours(9, 0, 0, 0);
    
    if (scheduledTime <= now) {
      scheduledTime.setUTCDate(scheduledTime.getUTCDate() + 1);
    }
    
    const timeUntilScheduled = scheduledTime.getTime() - now.getTime();
    
    setTimeout(() => {
      this.sendDailyReport();
      // Then schedule daily
      setInterval(() => {
        this.sendDailyReport();
      }, 24 * 60 * 60 * 1000); // 24 hours
    }, timeUntilScheduled);
    
    console.log('✓ Authentic daily status reporting scheduled for 9:00 AM UTC');
  }
}

export const authenticDailyMarketingReporter = new AuthenticDailyMarketingReporter();