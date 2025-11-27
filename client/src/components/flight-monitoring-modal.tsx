import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { Bell, AlertTriangle, Plane, Clock, CheckCircle2, Circle, Loader2, Calendar } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { format, parseISO, differenceInSeconds } from "date-fns";

interface FlightMonitoringModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trackingId: number | null;
  flightInfo: {
    airline: string;
    flightNumber: string;
    route: string;
  };
}

export function FlightMonitoringModal({ open, onOpenChange, trackingId, flightInfo }: FlightMonitoringModalProps) {
  const [activeTab, setActiveTab] = useState("timeline");
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second for live countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch timeline data with 60-second polling when modal is open
  const { data: timeline, isLoading: timelineLoading } = useQuery<any>({
    queryKey: [`/api/flights/${trackingId}/timeline`],
    enabled: open && trackingId !== null,
    refetchInterval: open ? 60000 : false, // Poll every 60s when open
  });

  // Fetch alerts data with 60-second polling when modal is open
  const { data: alerts = [], isLoading: alertsLoading } = useQuery<any[]>({
    queryKey: [`/api/flights/${trackingId}/alerts`],
    enabled: open && trackingId !== null,
    refetchInterval: open ? 60000 : false, // Poll every 60s when open
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plane className="h-5 w-5 text-blue-600" />
            Flight Monitoring Dashboard
          </DialogTitle>
          <DialogDescription>
            {flightInfo.airline} {flightInfo.flightNumber} • {flightInfo.route}
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="timeline" className="gap-2">
              <Clock className="h-4 w-4" />
              Notification Timeline
            </TabsTrigger>
            <TabsTrigger value="alerts" className="gap-2">
              <AlertTriangle className="h-4 w-4" />
              Alert Feed
              {alerts.length > 0 && (
                <Badge variant="secondary" className="ml-1">{alerts.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="timeline" className="flex-1 overflow-y-auto mt-4 px-1">
            {timelineLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                <span className="ml-2 text-gray-500">Loading timeline...</span>
              </div>
            ) : timeline ? (
              <NotificationTimeline timeline={timeline} currentTime={currentTime} />
            ) : (
              <div className="text-center py-12 text-gray-500">
                No timeline data available
              </div>
            )}
          </TabsContent>

          <TabsContent value="alerts" className="flex-1 overflow-y-auto mt-4 px-1">
            {alertsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-gray-400" />
                <span className="ml-2 text-gray-500">Loading alerts...</span>
              </div>
            ) : (
              <AlertFeed alerts={alerts} />
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

interface NotificationTimelineProps {
  timeline: any;
  currentTime: Date;
}

function NotificationTimeline({ timeline, currentTime }: NotificationTimelineProps) {
  const milestones = [
    timeline.executiveSummary,
    timeline.checkInReminder,
    timeline.liveMonitoring,
    timeline.departureReminder,
    timeline.inFlight,
    timeline.landing,
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      {/* Overall Status Card */}
      <Card className="bg-gradient-to-r from-blue-50 to-cyan-50 dark:from-blue-950/20 dark:to-cyan-950/20 border-blue-200 dark:border-blue-800">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400">Time Until Departure</p>
              <p className="text-2xl font-bold text-blue-900 dark:text-blue-100">
                {timeline.metadata.hoursUntilDeparture > 0 
                  ? `${Math.floor(timeline.metadata.hoursUntilDeparture)}h ${Math.floor((timeline.metadata.hoursUntilDeparture % 1) * 60)}m`
                  : "Departed"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-sm text-gray-600 dark:text-gray-400">Tracking Status</p>
              <Badge variant={timeline.metadata.trackingEnabled ? "default" : "secondary"} className="mt-1">
                {timeline.metadata.trackingEnabled ? "Active" : "Disabled"}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Timeline */}
      <div className="relative pl-8 space-y-6">
        {/* Vertical line */}
        <div className="absolute left-[15px] top-0 bottom-0 w-0.5 bg-gradient-to-b from-gray-300 via-blue-300 to-gray-300 dark:from-gray-700 dark:via-blue-700 dark:to-gray-700" />

        {milestones.map((milestone, index) => (
          <TimelineMilestone 
            key={milestone.type} 
            milestone={milestone} 
            currentTime={currentTime}
            isLast={index === milestones.length - 1}
          />
        ))}
      </div>

      {/* Metadata */}
      <div className="text-xs text-gray-500 dark:text-gray-400 p-4 bg-gray-50 dark:bg-gray-900 rounded-lg">
        <p className="font-medium mb-2">System Information:</p>
        <ul className="space-y-1">
          <li>• Monitoring checks run every 5 minutes for 24hr/90min notifications</li>
          <li>• Live tracking activates 8 hours before departure (domestic) or 12 hours (international)</li>
          <li>• Real-time status updates with automatic anomaly detection</li>
          <li>• All notifications sent to trip owner + accepted guests</li>
        </ul>
      </div>
    </div>
  );
}

interface TimelineMilestoneProps {
  milestone: any;
  currentTime: Date;
  isLast: boolean;
}

function TimelineMilestone({ milestone, currentTime, isLast }: TimelineMilestoneProps) {
  const { status, label, description, scheduledTime, completedAt, isActive, activeFor } = milestone;
  
  // Calculate time until/since scheduled time
  const scheduledDate = scheduledTime ? parseISO(scheduledTime) : null;
  const secondsUntil = scheduledDate ? differenceInSeconds(scheduledDate, currentTime) : 0;
  
  // Icon based on status
  const StatusIcon = status === 'completed' ? CheckCircle2 :
                     status === 'active' || status === 'activating' ? Bell :
                     Circle;
  
  // Color based on status
  const statusColor = status === 'completed' ? 'text-green-600' :
                      status === 'active' || status === 'activating' ? 'text-blue-600' :
                      'text-gray-400';
  
  const bgColor = status === 'completed' ? 'bg-green-100 dark:bg-green-900/30' :
                  status === 'active' || status === 'activating' ? 'bg-blue-100 dark:bg-blue-900/30' :
                  'bg-gray-100 dark:bg-gray-800';
  
  return (
    <div className="relative">
      {/* Dot */}
      <div className={`absolute -left-8 top-1 ${bgColor} rounded-full p-1.5 border-2 border-white dark:border-gray-900 shadow-sm ${status === 'active' ? 'animate-pulse' : ''}`}>
        <StatusIcon className={`h-4 w-4 ${statusColor}`} />
      </div>

      {/* Content */}
      <div className={`p-4 rounded-lg ${bgColor} border ${status === 'completed' ? 'border-green-200 dark:border-green-800' : status === 'active' ? 'border-blue-200 dark:border-blue-800' : 'border-gray-200 dark:border-gray-700'}`}>
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1">
            <h4 className="font-semibold text-gray-900 dark:text-white">{label}</h4>
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">{description}</p>
          </div>
          <Badge 
            variant={status === 'completed' ? 'default' : status === 'active' ? 'default' : 'secondary'}
            className={status === 'completed' ? 'bg-green-600' : status === 'active' ? 'bg-blue-600' : ''}
          >
            {status === 'completed' ? 'Completed' : 
             status === 'active' ? 'Active' : 
             status === 'activating' ? 'Starting' : 'Pending'}
          </Badge>
        </div>

        {/* Scheduled/Completed Time */}
        <div className="text-sm space-y-1">
          {scheduledTime && (
            <p className="text-gray-600 dark:text-gray-400">
              <span className="font-medium">Scheduled:</span> {format(parseISO(scheduledTime), 'MMM d, yyyy • h:mm a')}
            </p>
          )}
          
          {completedAt && (
            <p className="text-green-700 dark:text-green-400">
              <span className="font-medium">Completed:</span> {format(parseISO(completedAt), 'MMM d, yyyy • h:mm a')}
            </p>
          )}

          {/* Live countdown for active milestones */}
          {status === 'active' && isActive && activeFor !== undefined && (
            <div className="mt-2 p-2 bg-blue-50 dark:bg-blue-950/50 rounded border border-blue-200 dark:border-blue-800">
              <p className="text-blue-900 dark:text-blue-100 font-medium">
                ⏱️ Active for {Math.floor(activeFor / 60)}h {activeFor % 60}m
              </p>
            </div>
          )}

          {/* Time until for pending milestones */}
          {status === 'pending' && secondsUntil > 0 && (
            <p className="text-gray-500 dark:text-gray-400">
              Starts in {Math.floor(secondsUntil / 3600)}h {Math.floor((secondsUntil % 3600) / 60)}m
            </p>
          )}
        </div>

        {/* In-flight specific data */}
        {milestone.type === 'in_flight' && milestone.estimatedArrival && (
          <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-950/30 rounded border border-amber-200 dark:border-amber-800">
            <p className="text-amber-900 dark:text-amber-100 text-sm">
              ✈️ In-Flight • Est. Arrival: {format(parseISO(milestone.estimatedArrival), 'h:mm a')}
            </p>
          </div>
        )}

        {/* Landing specific data */}
        {milestone.type === 'landed' && (
          <div className="mt-2 space-y-1 text-sm">
            {milestone.arrivalGate && (
              <p className="text-gray-700 dark:text-gray-300">
                🚪 Gate: <span className="font-medium">{milestone.arrivalGate}</span>
              </p>
            )}
            {milestone.arrivalTerminal && (
              <p className="text-gray-700 dark:text-gray-300">
                🏢 Terminal: <span className="font-medium">{milestone.arrivalTerminal}</span>
              </p>
            )}
            {milestone.baggageClaim && (
              <p className="text-gray-700 dark:text-gray-300">
                🧳 Baggage Claim: <span className="font-medium">{milestone.baggageClaim}</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface AlertFeedProps {
  alerts: any[];
}

function AlertFeed({ alerts }: AlertFeedProps) {
  if (alerts.length === 0) {
    return (
      <div className="text-center py-12">
        <Bell className="h-12 w-12 text-gray-300 dark:text-gray-700 mx-auto mb-4" />
        <p className="text-gray-500 dark:text-gray-400">No alerts yet</p>
        <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
          You'll see flight delays, gate changes, and other updates here
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {alerts.map((alert, index) => (
        <AlertCard key={alert.id || `alert-${index}`} alert={alert} />
      ))}
    </div>
  );
}

interface AlertCardProps {
  alert: any;
}

function AlertCard({ alert }: AlertCardProps) {
  const severityConfig = {
    critical: {
      bg: 'bg-red-50 dark:bg-red-950/30',
      border: 'border-red-200 dark:border-red-800',
      icon: 'text-red-600 dark:text-red-400',
      badge: 'bg-red-600',
    },
    warning: {
      bg: 'bg-amber-50 dark:bg-amber-950/30',
      border: 'border-amber-200 dark:border-amber-800',
      icon: 'text-amber-600 dark:text-amber-400',
      badge: 'bg-amber-600',
    },
    info: {
      bg: 'bg-blue-50 dark:bg-blue-950/30',
      border: 'border-blue-200 dark:border-blue-800',
      icon: 'text-blue-600 dark:text-blue-400',
      badge: 'bg-blue-600',
    },
  };

  const isUpcoming = alert.type === 'upcoming';
  
  // SOLUTION A: Make upcoming alerts VERY distinct
  // - Dashed border + gray/muted colors + Calendar icon + "SCHEDULED" label
  const upcomingConfig = {
    bg: 'bg-gray-50 dark:bg-gray-900/50',
    border: 'border-gray-300 dark:border-gray-700 border-dashed', // Dashed border!
    icon: 'text-gray-500 dark:text-gray-400', // Muted gray
    badge: 'bg-gray-500', // Gray badge
  };
  
  const config = isUpcoming ? upcomingConfig : (severityConfig[alert.severity as keyof typeof severityConfig] || severityConfig.info);

  // Icon: Calendar for upcoming, alert-specific for delivered
  const AlertIcon = isUpcoming ? Calendar :
                    alert.alertType === 'delay' ? Clock :
                    alert.alertType === 'gate_change' ? Bell :
                    alert.alertType === 'landed' ? CheckCircle2 :
                    AlertTriangle;

  return (
    <Card className={`${config.bg} border ${config.border}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-lg ${isUpcoming ? 'bg-gray-200 dark:bg-gray-800' : ''}`}>
            <AlertIcon className={`h-5 w-5 ${config.icon}`} />
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <h4 className={`font-semibold ${isUpcoming ? 'text-gray-700 dark:text-gray-300' : 'text-gray-900 dark:text-white'}`}>
                  {alert.title}
                </h4>
                {isUpcoming && (
                  <Badge variant="outline" className="border-gray-400 dark:border-gray-600 text-gray-600 dark:text-gray-400 text-xs">
                    SCHEDULED
                  </Badge>
                )}
              </div>
              <Badge 
                variant="default" 
                className={`${config.badge} shrink-0`}
              >
                {isUpcoming ? 'Pending' : alert.severity}
              </Badge>
            </div>
            
            <p className={`text-sm mb-2 ${isUpcoming ? 'text-gray-600 dark:text-gray-400' : 'text-gray-700 dark:text-gray-300'}`}>
              {alert.message}
            </p>

            {/* Enrichment data (gate, terminal, baggage) */}
            {alert.enrichment && (
              <div className="text-xs space-y-0.5 text-gray-600 dark:text-gray-400">
                {alert.enrichment.currentGate && (
                  <p>Gate: <span className="font-medium">{alert.enrichment.currentGate}</span></p>
                )}
                {alert.enrichment.arrivalGate && (
                  <p>Arrival Gate: <span className="font-medium">{alert.enrichment.arrivalGate}</span></p>
                )}
                {alert.enrichment.baggageClaim && (
                  <p>Baggage Claim: <span className="font-medium">{alert.enrichment.baggageClaim}</span></p>
                )}
              </div>
            )}

            {/* Timestamp */}
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">
              {isUpcoming ? (
                <>Scheduled for {format(parseISO(alert.scheduledFor), 'MMM d, h:mm a')}</>
              ) : (
                <>{format(parseISO(alert.createdAt), 'MMM d, h:mm a')}</>
              )}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
