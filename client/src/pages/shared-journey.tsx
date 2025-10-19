import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute, Link } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Calendar, 
  MapPin, 
  Plane,
  Hotel,
  Car,
  TrainFront,
  Camera,
  Home,
  ExternalLink,
  Share2,
  Lock,
  Users,
  AlertCircle
} from "lucide-react";
import { format } from "date-fns";

export default function SharedJourneyPage() {
  const [, params] = useRoute("/share/journey/:shareCode");
  const shareCode = params?.shareCode;

  const { data: sharedJourney, isLoading, error } = useQuery<any>({
    queryKey: ["/api/journeys/share", shareCode],
    enabled: !!shareCode,
  });

  // Update SEO metadata
  useEffect(() => {
    if (sharedJourney?.journey) {
      const journey = sharedJourney.journey;
      document.title = `${journey.name} - Shared Journey | Tripzi`;
      
      // Update meta description
      let metaDescription = document.querySelector('meta[name="description"]');
      if (!metaDescription) {
        metaDescription = document.createElement('meta');
        metaDescription.setAttribute('name', 'description');
        document.head.appendChild(metaDescription);
      }
      metaDescription.setAttribute('content', 
        `Check out this journey: ${journey.name}! ${journey.description || 'An amazing travel experience.'}`
      );
    }
  }, [sharedJourney]);

  // Get booking icon
  const getBookingIcon = (type: string) => {
    switch (type) {
      case 'flight': return <Plane className="h-5 w-5" />;
      case 'hotel': return <Hotel className="h-5 w-5" />;
      case 'car': return <Car className="h-5 w-5" />;
      case 'train': return <TrainFront className="h-5 w-5" />;
      case 'activity': return <Camera className="h-5 w-5" />;
      default: return <Calendar className="h-5 w-5" />;
    }
  };

  // Get booking type color
  const getBookingTypeColor = (type: string) => {
    switch (type) {
      case 'flight': return 'bg-indigo-500/10 text-indigo-600 border-indigo-200';
      case 'hotel': return 'bg-emerald-500/10 text-emerald-600 border-emerald-200';
      case 'car': return 'bg-amber-500/10 text-amber-600 border-amber-200';
      case 'train': return 'bg-purple-500/10 text-purple-600 border-purple-200';
      case 'activity': return 'bg-pink-500/10 text-pink-600 border-pink-200';
      default: return 'bg-gray-500/10 text-gray-600 border-gray-200';
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading shared journey...</p>
        </div>
      </div>
    );
  }

  if (error || !sharedJourney) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center space-y-4">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
            <h1 className="text-2xl font-bold">Share Not Found</h1>
            <p className="text-muted-foreground">
              {(error as any)?.message || 'This share link is invalid or has expired.'}
            </p>
            <Button asChild>
              <Link href="/">
                <Home className="h-4 w-4 mr-2" />
                Go to Home
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { journey, segments, shareType } = sharedJourney;

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div 
        className="relative h-64 bg-gradient-to-r from-primary/20 to-primary/10 flex items-center justify-center"
        style={journey.heroImageUrl ? {
          backgroundImage: `linear-gradient(rgba(0,0,0,0.5), rgba(0,0,0,0.5)), url(${journey.heroImageUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center'
        } : {}}
      >
        <div className="text-center text-white space-y-2">
          <Badge variant="secondary" className="mb-2">
            {shareType === 'fork_copy' ? (
              <>
                <Share2 className="h-3 w-3 mr-1" />
                Copy to Your Account
              </>
            ) : shareType === 'collaborative_edit' ? (
              <>
                <Users className="h-3 w-3 mr-1" />
                Collaborative Journey
              </>
            ) : (
              <>
                <Lock className="h-3 w-3 mr-1" />
                View Only
              </>
            )}
          </Badge>
          <h1 className="text-4xl font-bold">{journey.name}</h1>
          {journey.description && (
            <p className="text-lg opacity-90">{journey.description}</p>
          )}
          <div className="flex items-center justify-center gap-4 text-sm">
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              {format(new Date(journey.startDate), 'MMM d, yyyy')}
            </div>
            {journey.endDate && (
              <>
                <span>→</span>
                <div className="flex items-center gap-1">
                  <Calendar className="h-4 w-4" />
                  {format(new Date(journey.endDate), 'MMM d, yyyy')}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Cities and Bookings */}
        {segments && segments.length > 0 ? (
          <div className="space-y-6">
            <h2 className="text-2xl font-bold">Itinerary</h2>
            {segments.map((segment: any) => (
              <Card key={segment.id} className="overflow-hidden">
                <div className="bg-muted p-4 border-b">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MapPin className="h-5 w-5 text-primary" />
                      <h3 className="text-xl font-semibold">{segment.cityName}</h3>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {format(new Date(segment.startDate), 'MMM d')} - {format(new Date(segment.endDate), 'MMM d, yyyy')}
                    </div>
                  </div>
                </div>
                <CardContent className="p-4 space-y-3">
                  {segment.bookings && segment.bookings.length > 0 ? (
                    segment.bookings.map((booking: any) => (
                      <div 
                        key={booking.id}
                        className="flex items-start gap-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                      >
                        <div className={`p-2 rounded-lg border ${getBookingTypeColor(booking.bookingType)}`}>
                          {getBookingIcon(booking.bookingType)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <h4 className="font-semibold truncate">{booking.title || booking.bookingType}</h4>
                              {booking.description && (
                                <p className="text-sm text-muted-foreground line-clamp-2">{booking.description}</p>
                              )}
                            </div>
                            <Badge variant="outline" className="shrink-0">
                              {booking.bookingType}
                            </Badge>
                          </div>
                          {booking.startDate && (
                            <div className="flex items-center gap-2 mt-2 text-sm text-muted-foreground">
                              <Calendar className="h-4 w-4" />
                              <span>
                                {format(new Date(booking.startDate), 'MMM d, yyyy h:mm a')}
                                {booking.endDate && ` - ${format(new Date(booking.endDate), 'MMM d, yyyy h:mm a')}`}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-muted-foreground py-8">No bookings in this city</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">No cities or bookings shared</p>
            </CardContent>
          </Card>
        )}

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center pb-8">
          {shareType === 'fork_copy' && (
            <Button size="lg" data-testid="button-fork-journey">
              <Share2 className="h-4 w-4 mr-2" />
              Copy to My Account
            </Button>
          )}
          {shareType === 'collaborative_edit' && (
            <Button size="lg" data-testid="button-join-journey">
              <Users className="h-4 w-4 mr-2" />
              Join as Collaborator
            </Button>
          )}
          <Button variant="outline" size="lg" asChild>
            <Link href="/">
              <Home className="h-4 w-4 mr-2" />
              Go to Tripzi
            </Link>
          </Button>
        </div>

        {/* Privacy Notice */}
        <Card className="border-muted-foreground/20">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Lock className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
              <div className="text-sm text-muted-foreground">
                <p className="font-semibold mb-1">Privacy Protected</p>
                <p>Sensitive information like confirmation numbers and personal details have been hidden for your privacy.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
