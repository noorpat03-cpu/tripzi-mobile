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
  UtensilsCrossed,
  Palmtree,
  Car,
  Home,
  ExternalLink,
  Copy,
  Check
} from "lucide-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import type { Trip, TravelBooking } from "@shared/schema";

// Activity type icons
const getActivityIcon = (type: string) => {
  switch (type) {
    case 'flight': return <Plane className="h-5 w-5" />;
    case 'hotel': return <Hotel className="h-5 w-5" />;
    case 'restaurant': return <UtensilsCrossed className="h-5 w-5" />;
    case 'activity': return <Palmtree className="h-5 w-5" />;
    case 'transport': return <Car className="h-5 w-5" />;
    default: return <Calendar className="h-5 w-5" />;
  }
};

// Activity type colors
const getActivityColor = (type: string) => {
  switch (type) {
    case 'flight': return 'bg-blue-500/10 text-blue-600 border-blue-200';
    case 'hotel': return 'bg-green-500/10 text-green-600 border-green-200';
    case 'restaurant': return 'bg-orange-500/10 text-orange-600 border-orange-200';
    case 'activity': return 'bg-purple-500/10 text-purple-600 border-purple-200';
    case 'transport': return 'bg-gray-500/10 text-gray-600 border-gray-200';
    default: return 'bg-sky-500/10 text-sky-600 border-sky-200';
  }
};

export default function SharedTripPage() {
  const [, params] = useRoute("/share/:id");
  const tripId = params?.id;
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const { data: trip, isLoading: tripLoading } = useQuery<Trip>({
    queryKey: ["/api/trips", tripId],
    enabled: !!tripId,
  });

  const { data: activities = [] } = useQuery<TravelBooking[]>({
    queryKey: ["/api/trips", tripId, "bookings"],
    enabled: !!tripId,
  });

  // Update SEO metadata
  useEffect(() => {
    if (trip) {
      document.title = `${trip.name} - Shared Trip | Tripzi`;
      
      // Update meta description
      let metaDescription = document.querySelector('meta[name="description"]');
      if (!metaDescription) {
        metaDescription = document.createElement('meta');
        metaDescription.setAttribute('name', 'description');
        document.head.appendChild(metaDescription);
      }
      metaDescription.setAttribute('content', 
        `Check out this trip to ${trip.cityName || 'an amazing destination'}! ${trip.startDate} to ${trip.endDate}. View the full itinerary and activities.`
      );

      // Open Graph tags for social sharing
      const updateMetaTag = (property: string, content: string) => {
        let tag = document.querySelector(`meta[property="${property}"]`);
        if (!tag) {
          tag = document.createElement('meta');
          tag.setAttribute('property', property);
          document.head.appendChild(tag);
        }
        tag.setAttribute('content', content);
      };

      updateMetaTag('og:title', `${trip.name} - Shared Trip`);
      updateMetaTag('og:description', `Join me on this trip to ${trip.cityName}!`);
      updateMetaTag('og:type', 'website');
      updateMetaTag('og:url', window.location.href);
      if (trip.imageUrl) {
        updateMetaTag('og:image', trip.imageUrl);
      }

      // Add JSON-LD structured data for SEO
      const structuredData = {
        "@context": "https://schema.org",
        "@type": "TouristTrip",
        "name": trip.name,
        "description": `Trip to ${trip.cityName}`,
        "itinerary": {
          "@type": "TouristDestination",
          "name": trip.cityName
        },
        "startDate": trip.startDate,
        "endDate": trip.endDate || trip.startDate,
        "touristType": "leisure",
        ...(trip.imageUrl && {
          "image": {
            "@type": "ImageObject",
            "url": trip.imageUrl,
            ...(trip.imageAuthor && { "creditText": trip.imageAuthor })
          }
        })
      };

      let structuredDataScript = document.querySelector('script[type="application/ld+json"]') as HTMLScriptElement;
      if (!structuredDataScript) {
        structuredDataScript = document.createElement('script');
        structuredDataScript.type = 'application/ld+json';
        document.head.appendChild(structuredDataScript);
      }
      structuredDataScript.textContent = JSON.stringify(structuredData);
    }

    // Cleanup function to remove structured data when component unmounts
    return () => {
      const structuredDataScript = document.querySelector('script[type="application/ld+json"]');
      if (structuredDataScript) {
        structuredDataScript.remove();
      }
    };
  }, [trip]);

  const copyShareLink = () => {
    navigator.clipboard.writeText(window.location.href).then(() => {
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Share this link with anyone to show them your trip.",
      });
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (tripLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white dark:from-gray-900 dark:to-gray-950">
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-64 bg-gray-200 dark:bg-gray-800 rounded-xl" />
            <div className="h-32 bg-gray-200 dark:bg-gray-800 rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white dark:from-gray-900 dark:to-gray-950 flex items-center justify-center">
        <Card className="max-w-md mx-4 p-8 text-center">
          <h2 className="text-2xl font-bold mb-2" data-testid="text-trip-not-found-title">Trip Not Found</h2>
          <p className="text-muted-foreground mb-4" data-testid="text-trip-not-found-message">
            This trip doesn't exist or has been removed.
          </p>
          <Link href="/">
            <Button data-testid="button-go-home">
              <Home className="h-4 w-4 mr-2" />
              Go Home
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  const tripStart = new Date(trip.startDate || '');
  const tripEnd = new Date(trip.endDate || trip.startDate || '');
  const today = new Date();
  const daysUntil = Math.ceil((tripStart.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  
  let statusBadge = '';
  let badgeColor = '';
  if (tripStart > today) {
    statusBadge = daysUntil === 1 ? 'Starts Tomorrow' : daysUntil === 0 ? 'Starts Today' : `Starts in ${daysUntil} days`;
    badgeColor = 'bg-blue-500';
  } else if (tripEnd < today) {
    statusBadge = 'Completed';
    badgeColor = 'bg-gray-500';
  } else {
    statusBadge = 'Ongoing';
    badgeColor = 'bg-green-500';
  }

  const sortedActivities = activities.sort((a, b) => {
    const dateA = new Date(`${a.startDate} ${a.startTime || '00:00'}`);
    const dateB = new Date(`${b.startDate} ${b.startTime || '00:00'}`);
    return dateA.getTime() - dateB.getTime();
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-50 to-white dark:from-gray-900 dark:to-gray-950">
      {/* Hero Section with Background Image */}
      <div className="relative h-96 overflow-hidden">
        {trip.imageUrl ? (
          <>
            <img 
              src={trip.imageUrl} 
              alt={trip.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-black/80" />
          </>
        ) : (
          <>
            <div className="w-full h-full bg-gradient-to-br from-sky-400 to-blue-600" />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 to-black/60" />
          </>
        )}

        <div className="absolute inset-0 flex items-center justify-center">
          <div className="container mx-auto px-4 text-center text-white">
            <Badge className={`${badgeColor} text-white mb-4`} data-testid="badge-trip-status">
              {statusBadge}
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold mb-3" data-testid="text-trip-name">
              {trip.name}
            </h1>
            {trip.cityName && (
              <div className="flex items-center justify-center gap-2 text-xl mb-4 opacity-90">
                <MapPin className="h-5 w-5" />
                <span data-testid="text-trip-city">{trip.cityName}</span>
              </div>
            )}
            <div className="flex items-center justify-center gap-2 text-lg opacity-80">
              <Calendar className="h-5 w-5" />
              <span data-testid="text-trip-dates">
                {tripStart.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} - 
                {' '}{tripEnd.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </span>
            </div>
          </div>
        </div>

        {trip.imageAuthor && (
          <div className="absolute bottom-4 right-4 text-xs text-white/70">
            Photo by {trip.imageAuthor}
          </div>
        )}
      </div>

      {/* Content Section */}
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        {/* Share Button */}
        <div className="flex justify-end mb-6">
          <Button 
            variant="outline" 
            onClick={copyShareLink}
            className="gap-2"
            data-testid="button-copy-share-link"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied!' : 'Copy Share Link'}
          </Button>
        </div>

        {/* Itinerary Section */}
        <Card className="mb-6">
          <CardContent className="p-6">
            <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
              <Calendar className="h-6 w-6 text-blue-600" />
              Itinerary
            </h2>
            
            {sortedActivities.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                No activities added yet.
              </p>
            ) : (
              <div className="space-y-4">
                {sortedActivities.map((activity) => (
                  <div 
                    key={activity.id} 
                    className={`border rounded-lg p-4 ${getActivityColor(activity.type)}`}
                    data-testid={`activity-${activity.id}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="mt-1">
                        {getActivityIcon(activity.type)}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg" data-testid={`text-activity-title-${activity.id}`}>
                          {activity.title}
                        </h3>
                        
                        <div className="flex flex-wrap gap-4 mt-2 text-sm opacity-80">
                          <div className="flex items-center gap-1">
                            <Calendar className="h-4 w-4" />
                            <span>{new Date(activity.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                          </div>
                          {activity.startTime && (
                            <div className="flex items-center gap-1">
                              <span>{activity.startTime}</span>
                            </div>
                          )}
                          {activity.location && (
                            <div className="flex items-center gap-1">
                              <MapPin className="h-4 w-4" />
                              <span>{activity.location}</span>
                            </div>
                          )}
                        </div>

                        {activity.notes && (
                          <p className="mt-2 text-sm opacity-70" data-testid={`text-activity-notes-${activity.id}`}>
                            {activity.notes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Call to Action */}
        <Card className="bg-gradient-to-r from-blue-500 to-cyan-500 text-white border-0">
          <CardContent className="p-6 text-center">
            <h3 className="text-2xl font-bold mb-2">Plan Your Own Trip with Tripzi</h3>
            <p className="mb-4 opacity-90">
              Create beautiful trip itineraries with AI-powered planning
            </p>
            <Link href="/">
              <Button variant="secondary" size="lg" className="gap-2" data-testid="button-create-trip-cta">
                <ExternalLink className="h-4 w-4" />
                Get Started Free
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
