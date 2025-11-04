import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { TripziHeader } from "@/components/tripzi-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";
import { Loader2, MapPinned, MapPin, ArrowLeft, Globe, Info } from "lucide-react";
import type { TripJourney, Trip } from "@shared/schema";

type JourneyWithTrips = TripJourney & {
  trips: Trip[];
  isShared: boolean;
  shareAllTrips: boolean;
};

export default function LocationPermissionsPage() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const { data: journeys, isLoading: journeysLoading } = useQuery<JourneyWithTrips[]>({
    queryKey: ['/api/journeys'],
    enabled: isAuthenticated,
  });

  const enableJourneySharingMutation = useMutation({
    mutationFn: async ({ journeyId, shareAllTrips }: { journeyId: string; shareAllTrips: boolean }) => {
      return await apiRequest("POST", `/api/location/journey/${journeyId}/enable`, { shareAllTrips });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({
        title: "Location Sharing Enabled",
        description: "You're now sharing your location for this journey",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not enable location sharing. Please try again.",
        variant: "destructive",
      });
    },
  });

  const disableJourneySharingMutation = useMutation({
    mutationFn: async (journeyId: string) => {
      return await apiRequest("POST", `/api/location/journey/${journeyId}/disable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({
        title: "Location Sharing Disabled",
        description: "You've stopped sharing your location for this journey",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not disable location sharing. Please try again.",
        variant: "destructive",
      });
    },
  });

  const enableTripSharingMutation = useMutation({
    mutationFn: async (tripId: string) => {
      return await apiRequest("POST", `/api/location/trip/${tripId}/enable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({
        title: "City Location Sharing Enabled",
        description: "You're now sharing your location for this city",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not enable location sharing for this city. Please try again.",
        variant: "destructive",
      });
    },
  });

  const disableTripSharingMutation = useMutation({
    mutationFn: async (tripId: string) => {
      return await apiRequest("POST", `/api/location/trip/${tripId}/disable`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/journeys'] });
      toast({
        title: "City Location Sharing Disabled",
        description: "You've stopped sharing your location for this city",
      });
    },
    onError: () => {
      toast({
        title: "Update Failed",
        description: "Could not disable location sharing for this city. Please try again.",
        variant: "destructive",
      });
    },
  });

  if (authLoading || journeysLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
        <TripziHeader />
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50">
      <TripziHeader />
      
      <div className="container mx-auto px-6 py-12 max-w-5xl">
        <div className="mb-8">
          <Button
            variant="ghost"
            onClick={() => navigate("/profile")}
            className="mb-4 text-gray-600 hover:text-gray-900"
            data-testid="button-back-to-profile"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Profile
          </Button>
          
          <div className="flex items-center gap-3 mb-2">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center">
              <MapPinned className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Location Sharing Permissions</h1>
              <p className="text-gray-600">Control which journeys and cities share your real-time location</p>
            </div>
          </div>
        </div>

        <Card className="mb-6 border-blue-200 bg-blue-50/50">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div className="text-sm text-gray-700">
                <p className="font-medium mb-1">How Location Sharing Works</p>
                <p>Enable location sharing at the journey level to share with all participants. You can also enable/disable specific cities within a journey for granular control. Location data is encrypted and auto-deleted after 30 days.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {!journeys || journeys.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-center text-gray-500">No Journeys Found</CardTitle>
              <CardDescription className="text-center">
                Create a journey to start sharing your location with participants
              </CardDescription>
            </CardHeader>
            <CardContent className="text-center">
              <Button
                onClick={() => navigate("/")}
                className="bg-gradient-to-r from-sky-500 to-blue-600 hover:from-sky-600 hover:to-blue-700"
                data-testid="button-create-journey"
              >
                Go to Journeys
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-6">
            {journeys.map((journey) => (
              <Card key={journey.id} className="border-gray-200">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Globe className="w-5 h-5 text-gray-600" />
                        <CardTitle className="text-xl">{journey.name}</CardTitle>
                        {journey.isShared && (
                          <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                            Sharing Active
                          </Badge>
                        )}
                      </div>
                      <CardDescription>
                        {journey.startDate && journey.endDate
                          ? `${new Date(journey.startDate).toLocaleDateString()} - ${new Date(journey.endDate).toLocaleDateString()}`
                          : "No dates set"}
                      </CardDescription>
                    </div>
                    <Switch
                      checked={journey.isShared}
                      onCheckedChange={(checked) => {
                        if (checked) {
                          enableJourneySharingMutation.mutate({ journeyId: String(journey.id), shareAllTrips: true });
                        } else {
                          disableJourneySharingMutation.mutate(String(journey.id));
                        }
                      }}
                      data-testid={`switch-journey-sharing-${journey.id}`}
                    />
                  </div>
                </CardHeader>

                {journey.trips && journey.trips.length > 0 && (
                  <>
                    <Separator />
                    <CardContent className="pt-6">
                      <div className="space-y-3">
                        <div className="text-sm font-medium text-gray-700 mb-3">
                          City-Level Permissions
                        </div>
                        {journey.trips.map((trip) => (
                          <div
                            key={trip.id}
                            className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-gray-50"
                            data-testid={`trip-${trip.id}`}
                          >
                            <div className="flex items-center gap-3">
                              <MapPin className="w-4 h-4 text-gray-500" />
                              <div>
                                <div className="font-medium text-sm">{trip.cityName}</div>
                                <div className="text-xs text-gray-500">
                                  {trip.startDate && trip.endDate
                                    ? `${new Date(trip.startDate).toLocaleDateString()} - ${new Date(trip.endDate).toLocaleDateString()}`
                                    : "No dates"}
                                </div>
                              </div>
                            </div>
                            <Switch
                              checked={(trip as any).locationSharingEnabled || false}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  enableTripSharingMutation.mutate(String(trip.id));
                                } else {
                                  disableTripSharingMutation.mutate(String(trip.id));
                                }
                              }}
                              disabled={!journey.isShared}
                              data-testid={`switch-trip-sharing-${trip.id}`}
                            />
                          </div>
                        ))}
                      </div>
                      {!journey.isShared && (
                        <p className="text-xs text-gray-500 mt-3 text-center">
                          Enable journey-level sharing to control individual cities
                        </p>
                      )}
                    </CardContent>
                  </>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
