import cron from 'node-cron';
import { healthCheckService } from './health-check';
import { productionAlertService } from './production-alert-service';
import { systemMonitor } from './system-monitor';

class ProductionMonitoringCron {
  private task: cron.ScheduledTask | null = null;
  private isRunning = false;

  start(): void {
    if (this.task) {
      console.log('[ProductionMonitoring] Cron already running');
      return;
    }

    // Run health checks every 5 minutes
    this.task = cron.schedule('*/5 * * * *', async () => {
      await this.runMonitoringCheck();
    });

    console.log('[ProductionMonitoring] ✅ Health monitoring cron started (every 5 minutes)');
    
    // Run initial check immediately
    setTimeout(() => this.runMonitoringCheck(), 10000); // Wait 10s for startup
  }

  private async runMonitoringCheck(): Promise<void> {
    if (this.isRunning) {
      console.log('[ProductionMonitoring] Previous check still running, skipping...');
      return;
    }

    this.isRunning = true;

    try {
      console.log('[ProductionMonitoring] 🔍 Starting health check...');

      // Get comprehensive health status
      const health = await healthCheckService.getFullHealthCheck();
      
      // Collect system metrics
      await systemMonitor.collectMetrics();
      const systemHealth = systemMonitor.getSystemHealth();

      // Log health status
      const downServices = health.services.filter(s => s.status === 'down');
      const degradedServices = health.services.filter(s => s.status === 'degraded');

      console.log(`[ProductionMonitoring] Overall: ${health.status} | Down: ${downServices.length} | Degraded: ${degradedServices.length}`);

      // Send alerts if there are issues
      if (downServices.length > 0 || degradedServices.length > 0 || systemHealth !== 'healthy') {
        console.log('[ProductionMonitoring] ⚠️ Issues detected, checking alert thresholds...');
        await productionAlertService.checkAndAlert(health.services);
      } else {
        console.log('[ProductionMonitoring] ✅ All systems healthy');
      }

      // Log critical issues immediately
      downServices.forEach(service => {
        console.error(`[ProductionMonitoring] 🚨 CRITICAL: ${service.name} is DOWN - ${service.details}`);
      });

    } catch (error: any) {
      console.error('[ProductionMonitoring] ❌ Error during monitoring check:', error.message);
      
      // Send critical alert about monitoring failure
      await productionAlertService.sendCriticalAlert(
        'Monitoring System Failure',
        'The production monitoring cron job encountered an error',
        {
          error: error.message,
          stack: error.stack
        }
      );
    } finally {
      this.isRunning = false;
    }
  }

  stop(): void {
    if (this.task) {
      this.task.stop();
      this.task = null;
      console.log('[ProductionMonitoring] Cron stopped');
    }
  }

  async runManualCheck(): Promise<void> {
    console.log('[ProductionMonitoring] Running manual health check...');
    await this.runMonitoringCheck();
  }

  getStatus(): { running: boolean; checkInProgress: boolean } {
    return {
      running: this.task !== null,
      checkInProgress: this.isRunning
    };
  }
}

export const productionMonitoringCron = new ProductionMonitoringCron();
