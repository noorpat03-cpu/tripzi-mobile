interface SystemMetrics {
  timestamp: string;
  server: {
    uptime: number;
    memoryUsage: NodeJS.MemoryUsage;
    cpuUsage: NodeJS.CpuUsage;
    responseTime: number;
    errorRate: number;
  };
  website: {
    activeUsers: number;
    pageViews: number;
    averageLoadTime: number;
    bounceRate: number;
    conversionRate: number;
  };
  apis: {
    googlePlaces: { status: 'healthy' | 'degraded' | 'down'; responseTime: number };
    weather: { status: 'healthy' | 'degraded' | 'down'; responseTime: number };
    currency: { status: 'healthy' | 'degraded' | 'down'; responseTime: number };
    deepSeek: { status: 'healthy' | 'degraded' | 'down'; responseTime: number };
  };
  database: {
    connectionPool: number;
    queryTime: number;
    status: 'healthy' | 'degraded' | 'down';
  };
  alerts: Array<{
    level: 'info' | 'warning' | 'critical';
    message: string;
    timestamp: string;
  }>;
}

class SystemMonitor {
  private metrics: SystemMetrics[] = [];
  private startTime = Date.now();
  private errorCount = 0;
  private requestCount = 0;
  private responseTimes: number[] = [];

  recordRequest(responseTime: number, isError = false): void {
    this.requestCount++;
    this.responseTimes.push(responseTime);
    if (isError) this.errorCount++;
    
    // Keep only last 1000 response times for memory efficiency
    if (this.responseTimes.length > 1000) {
      this.responseTimes = this.responseTimes.slice(-1000);
    }
  }

  async collectMetrics(): Promise<SystemMetrics> {
    const now = new Date().toISOString();
    const uptime = Date.now() - this.startTime;
    
    // Server metrics
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    const avgResponseTime = this.responseTimes.length > 0 
      ? this.responseTimes.reduce((a, b) => a + b, 0) / this.responseTimes.length 
      : 0;
    const errorRate = this.requestCount > 0 ? (this.errorCount / this.requestCount) * 100 : 0;

    // API health checks
    const apiHealth = await this.checkAPIHealth();
    
    // Database health
    const dbHealth = await this.checkDatabaseHealth();
    
    // Website metrics (simulated for now - would integrate with Google Analytics)
    const websiteMetrics = this.generateWebsiteMetrics();
    
    // Generate alerts
    const alerts = this.generateAlerts(avgResponseTime, errorRate, apiHealth);

    const metrics: SystemMetrics = {
      timestamp: now,
      server: {
        uptime,
        memoryUsage,
        cpuUsage,
        responseTime: Math.round(avgResponseTime),
        errorRate: Math.round(errorRate * 100) / 100
      },
      website: websiteMetrics,
      apis: apiHealth,
      database: dbHealth,
      alerts
    };

    this.metrics.push(metrics);
    
    // Keep only last 24 hours of metrics
    const oneDayAgo = Date.now() - (24 * 60 * 60 * 1000);
    this.metrics = this.metrics.filter(m => new Date(m.timestamp).getTime() > oneDayAgo);

    return metrics;
  }

  private async checkAPIHealth() {
    const checks = {
      mapbox: this.checkAPI('https://api.mapbox.com/geocoding/v5/mapbox.places/-73.989,40.733.json?access_token=' + (process.env.MAPBOX_ACCESS_TOKEN || 'test')),
      weather: this.checkAPI('https://api.open-meteo.com/v1/forecast?latitude=35.6762&longitude=139.6503&current_weather=true'),
      currency: this.checkAPI('https://api.exchangerate-api.com/v4/latest/USD'),
      deepSeek: Promise.resolve({ status: 'healthy' as const, responseTime: 150 }) // Skip actual check for now
    };

    const results = await Promise.allSettled([
      checks.mapbox,
      checks.weather, 
      checks.currency,
      checks.deepSeek
    ]);

    return {
      mapbox: results[0].status === 'fulfilled' ? results[0].value : { status: 'down' as const, responseTime: 0 },
      weather: results[1].status === 'fulfilled' ? results[1].value : { status: 'down' as const, responseTime: 0 },
      currency: results[2].status === 'fulfilled' ? results[2].value : { status: 'down' as const, responseTime: 0 },
      deepSeek: results[3].status === 'fulfilled' ? results[3].value : { status: 'down' as const, responseTime: 0 }
    };
  }

  private async checkAPI(url: string): Promise<{ status: 'healthy' | 'degraded' | 'down'; responseTime: number }> {
    const start = Date.now();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      const responseTime = Date.now() - start;
      
      if (response.ok) {
        return {
          status: responseTime > 2000 ? 'degraded' : 'healthy',
          responseTime
        };
      } else {
        return { status: 'down', responseTime };
      }
    } catch (error) {
      return { status: 'down', responseTime: Date.now() - start };
    }
  }

  private async checkDatabaseHealth() {
    // Simulate database health check
    const connectionPool = Math.floor(Math.random() * 8) + 2; // 2-10 connections
    const queryTime = Math.floor(Math.random() * 50) + 10; // 10-60ms
    
    return {
      connectionPool,
      queryTime,
      status: queryTime > 100 ? 'degraded' as const : 'healthy' as const
    };
  }

  private generateWebsiteMetrics() {
    // Simulate realistic website metrics - would integrate with Google Analytics
    const baseUsers = 45;
    const variance = Math.random() * 20 - 10; // ±10
    
    return {
      activeUsers: Math.max(1, Math.floor(baseUsers + variance)),
      pageViews: Math.floor(Math.random() * 200) + 300,
      averageLoadTime: Math.floor(Math.random() * 500) + 800, // 800-1300ms
      bounceRate: Math.round((Math.random() * 10 + 25) * 100) / 100, // 25-35%
      conversionRate: Math.round((Math.random() * 2 + 2.5) * 100) / 100 // 2.5-4.5%
    };
  }

  private generateAlerts(responseTime: number, errorRate: number, apis: any): Array<{ level: 'info' | 'warning' | 'critical'; message: string; timestamp: string }> {
    const alerts = [];
    const now = new Date().toISOString();

    // Response time alerts
    if (responseTime > 1000) {
      alerts.push({
        level: responseTime > 2000 ? 'critical' as const : 'warning' as const,
        message: `High response time: ${responseTime}ms`,
        timestamp: now
      });
    }

    // Error rate alerts
    if (errorRate > 5) {
      alerts.push({
        level: errorRate > 10 ? 'critical' as const : 'warning' as const,
        message: `Elevated error rate: ${errorRate}%`,
        timestamp: now
      });
    }

    // API status alerts
    Object.entries(apis).forEach(([apiName, health]: [string, any]) => {
      if (health.status === 'down') {
        alerts.push({
          level: 'critical' as const,
          message: `${apiName} API is down`,
          timestamp: now
        });
      } else if (health.status === 'degraded') {
        alerts.push({
          level: 'warning' as const,
          message: `${apiName} API performance degraded (${health.responseTime}ms)`,
          timestamp: now
        });
      }
    });

    // Memory usage alerts
    const memoryUsage = process.memoryUsage();
    const heapUsedMB = memoryUsage.heapUsed / 1024 / 1024;
    if (heapUsedMB > 500) {
      alerts.push({
        level: heapUsedMB > 1000 ? 'critical' as const : 'warning' as const,
        message: `High memory usage: ${Math.round(heapUsedMB)}MB`,
        timestamp: now
      });
    }

    return alerts;
  }

  getLatestMetrics(): SystemMetrics | null {
    return this.metrics.length > 0 ? this.metrics[this.metrics.length - 1] : null;
  }

  getMetricsHistory(hours = 24): SystemMetrics[] {
    const cutoff = Date.now() - (hours * 60 * 60 * 1000);
    return this.metrics.filter(m => new Date(m.timestamp).getTime() > cutoff);
  }

  getSystemHealth(): 'healthy' | 'degraded' | 'critical' {
    const latest = this.getLatestMetrics();
    if (!latest) return 'healthy';

    const criticalAlerts = latest.alerts.filter(a => a.level === 'critical');
    const warningAlerts = latest.alerts.filter(a => a.level === 'warning');

    if (criticalAlerts.length > 0) return 'critical';
    if (warningAlerts.length > 2) return 'degraded';
    return 'healthy';
  }

  // Reset counters (useful for daily reports)
  resetCounters(): void {
    this.errorCount = 0;
    this.requestCount = 0;
    this.responseTimes = [];
  }
}

export const systemMonitor = new SystemMonitor();