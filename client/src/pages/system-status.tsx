import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, AlertCircle, RefreshCw, Clock, Activity } from "lucide-react";

interface ServiceHealth {
  name: string;
  status: 'healthy' | 'degraded' | 'down';
  responseTime?: number;
  details?: string;
  lastChecked: string;
}

interface HealthResponse {
  status: 'healthy' | 'degraded' | 'down';
  timestamp: string;
  uptime: number;
  services: ServiceHealth[];
  version: string;
}

export default function SystemStatus() {
  const { data, isLoading, error, refetch } = useQuery<HealthResponse>({
    queryKey: ['/api/health'],
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h ${minutes}m`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'healthy':
        return <CheckCircle className="h-5 w-5 text-green-600" />;
      case 'degraded':
        return <AlertCircle className="h-5 w-5 text-yellow-600" />;
      case 'down':
        return <XCircle className="h-5 w-5 text-red-600" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-400" />;
    }
  };

  const getStatusBadge = (status: string) => {
    const variants: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
      healthy: "default",
      degraded: "secondary",
      down: "destructive",
    };
    
    const colors: Record<string, string> = {
      healthy: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
      degraded: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
      down: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    };

    return (
      <Badge variant={variants[status] || "outline"} className={colors[status]}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  const getServiceDisplayName = (name: string) => {
    const names: Record<string, string> = {
      database: "PostgreSQL Database",
      openrouter_ai: "Rachel AI (DeepSeek via OpenRouter)",
      amadeus_flights: "Amadeus Flight API",
      firebase_auth: "Firebase Authentication",
      google_tts: "Google Cloud Text-to-Speech",
      stripe_payments: "Stripe Payment Processing",
    };
    return names[name] || name;
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="flex items-center justify-center min-h-screen">
          <div className="text-center">
            <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-4" />
            <p className="text-muted-foreground">Loading system status...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto px-4 py-8">
        <Card className="border-red-200 dark:border-red-800">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <XCircle className="h-6 w-6 text-red-600" />
              Unable to Check System Status
            </CardTitle>
            <CardDescription>
              Failed to connect to health check endpoint
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              Error: {error instanceof Error ? error.message : 'Unknown error'}
            </p>
            <Button onClick={() => refetch()} variant="outline" data-testid="button-retry-health-check">
              <RefreshCw className="h-4 w-4 mr-2" />
              Retry
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Activity className="h-8 w-8" />
              System Status
            </h1>
            <p className="text-muted-foreground mt-2">
              Real-time health monitoring for all Tripzi services
            </p>
          </div>
          <Button onClick={() => refetch()} variant="outline" size="sm" data-testid="button-refresh-status">
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Overall Status */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2">
              {getStatusIcon(data?.status || 'unknown')}
              Overall System Status
            </span>
            {getStatusBadge(data?.status || 'unknown')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <div className="text-sm text-muted-foreground mb-1">System Uptime</div>
              <div className="text-2xl font-bold flex items-center gap-2">
                <Clock className="h-5 w-5 text-blue-600" />
                {formatUptime(data?.uptime || 0)}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Last Checked</div>
              <div className="text-lg font-medium">
                {data?.timestamp ? formatTimestamp(data.timestamp) : 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-sm text-muted-foreground mb-1">Version</div>
              <div className="text-lg font-medium">
                {data?.version || 'N/A'}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Service Status */}
      <div className="space-y-4">
        <h2 className="text-2xl font-bold">Service Health</h2>
        
        {data?.services.map((service) => (
          <Card key={service.name} data-testid={`service-${service.name}`}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg flex items-center gap-2">
                  {getStatusIcon(service.status)}
                  {getServiceDisplayName(service.name)}
                </CardTitle>
                {getStatusBadge(service.status)}
              </div>
              <CardDescription>
                {service.details || 'No details available'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                {service.responseTime !== undefined && (
                  <div>
                    <div className="text-muted-foreground">Response Time</div>
                    <div className="font-medium">
                      {service.responseTime}ms
                      {service.responseTime < 100 && (
                        <span className="text-green-600 ml-2">✓ Excellent</span>
                      )}
                      {service.responseTime >= 100 && service.responseTime < 500 && (
                        <span className="text-yellow-600 ml-2">⚠ Good</span>
                      )}
                      {service.responseTime >= 500 && (
                        <span className="text-red-600 ml-2">⚠ Slow</span>
                      )}
                    </div>
                  </div>
                )}
                <div>
                  <div className="text-muted-foreground">Last Checked</div>
                  <div className="font-medium">
                    {formatTimestamp(service.lastChecked)}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Footer */}
      <Card className="mt-8 bg-muted/50">
        <CardContent className="pt-6">
          <div className="text-sm text-muted-foreground text-center">
            <p className="mb-2">
              This page automatically refreshes every 30 seconds
            </p>
            <p>
              For external uptime monitoring, visit{" "}
              <a 
                href="https://stats.uptimerobot.com/" 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline"
              >
                UptimeRobot Status Page
              </a>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
