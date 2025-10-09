import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Share2, Download, Calendar, MapPin, Sparkles } from "lucide-react";
import html2canvas from "html2canvas";
import { useToast } from "@/hooks/use-toast";

interface ShareCardsProps {
  trip: {
    id: number;
    name: string;
    cityName?: string;
    startDate?: string;
    endDate?: string;
    imageUrl?: string;
    imageAuthor?: string;
  };
}

export default function ShareCards({ trip }: ShareCardsProps) {
  const [selectedStyle, setSelectedStyle] = useState<'cover' | 'magazine' | 'countdown'>('cover');
  const [isDownloading, setIsDownloading] = useState(false);
  const { toast } = useToast();

  const calculateDaysUntil = () => {
    if (!trip.startDate) return null;
    const today = new Date();
    const start = new Date(trip.startDate);
    const diff = Math.ceil((start.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : null;
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const downloadCard = async () => {
    setIsDownloading(true);
    try {
      const cardElement = document.getElementById(`share-card-${selectedStyle}`);
      if (!cardElement) return;

      const canvas = await html2canvas(cardElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: null,
      });

      const link = document.createElement('a');
      link.download = `${trip.name.replace(/\s+/g, '-')}-${selectedStyle}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      toast({
        title: "Card downloaded!",
        description: "Your share card is ready to post on social media.",
      });
    } catch (error) {
      toast({
        title: "Download failed",
        description: "Could not generate share card. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const daysUntil = calculateDaysUntil();

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="button-create-share-card">
          <Sparkles className="h-4 w-4" />
          Create Share Card
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create Social Share Card</DialogTitle>
        </DialogHeader>

        <Tabs value={selectedStyle} onValueChange={(v) => setSelectedStyle(v as typeof selectedStyle)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="cover" data-testid="tab-cover-style">Cover</TabsTrigger>
            <TabsTrigger value="magazine" data-testid="tab-magazine-style">Magazine</TabsTrigger>
            <TabsTrigger value="countdown" data-testid="tab-countdown-style">Countdown</TabsTrigger>
          </TabsList>

          {/* Cover Style */}
          <TabsContent value="cover" className="space-y-4">
            <div 
              id="share-card-cover" 
              className="relative w-full aspect-square overflow-hidden rounded-xl"
              data-testid="card-cover-preview"
            >
              {trip.imageUrl ? (
                <>
                  <img 
                    src={trip.imageUrl} 
                    alt={trip.name}
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent" />
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-sky-500 to-blue-600" />
              )}
              
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white p-8">
                <h2 className="text-4xl md:text-5xl font-bold mb-4">{trip.name}</h2>
                {trip.cityName && (
                  <div className="flex items-center gap-2 text-xl mb-6">
                    <MapPin className="h-6 w-6" />
                    <span>{trip.cityName}</span>
                  </div>
                )}
                {trip.startDate && (
                  <div className="flex items-center gap-2 text-lg opacity-90">
                    <Calendar className="h-5 w-5" />
                    <span>
                      {formatDate(trip.startDate)}
                      {trip.endDate && ` - ${formatDate(trip.endDate)}`}
                    </span>
                  </div>
                )}
              </div>

              <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center">
                {trip.imageAuthor && (
                  <span className="text-xs text-white/70">Photo: {trip.imageAuthor}</span>
                )}
                <Badge className="bg-white/20 backdrop-blur-sm text-white border-white/30 ml-auto">
                  Tripzi.app
                </Badge>
              </div>
            </div>
          </TabsContent>

          {/* Magazine Style */}
          <TabsContent value="magazine" className="space-y-4">
            <div 
              id="share-card-magazine" 
              className="relative w-full aspect-square bg-white overflow-hidden rounded-xl"
              data-testid="card-magazine-preview"
            >
              <div className="absolute top-0 left-0 right-0 h-1/2">
                {trip.imageUrl ? (
                  <img 
                    src={trip.imageUrl} 
                    alt={trip.name}
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-sky-400 to-blue-500" />
                )}
              </div>

              <div className="absolute bottom-0 left-0 right-0 h-1/2 bg-white p-8 flex flex-col justify-center">
                <div className="text-sm font-semibold text-sky-600 mb-2 uppercase tracking-wide">Travel</div>
                <h2 className="text-3xl font-bold text-gray-900 mb-3">{trip.name}</h2>
                {trip.cityName && (
                  <div className="flex items-center gap-2 text-gray-600 mb-4">
                    <MapPin className="h-5 w-5" />
                    <span className="text-lg">{trip.cityName}</span>
                  </div>
                )}
                {trip.startDate && (
                  <div className="flex items-center gap-2 text-gray-500">
                    <Calendar className="h-4 w-4" />
                    <span className="text-sm">
                      {formatDate(trip.startDate)}
                      {trip.endDate && ` - ${formatDate(trip.endDate)}`}
                    </span>
                  </div>
                )}
                
                <div className="mt-6 pt-4 border-t border-gray-200 flex justify-between items-center">
                  <span className="text-sm text-gray-400">tripzi.app</span>
                  {trip.imageAuthor && (
                    <span className="text-xs text-gray-400">Photo: {trip.imageAuthor}</span>
                  )}
                </div>
              </div>
            </div>
          </TabsContent>

          {/* Countdown Style */}
          <TabsContent value="countdown" className="space-y-4">
            <div 
              id="share-card-countdown" 
              className="relative w-full aspect-square overflow-hidden rounded-xl"
              data-testid="card-countdown-preview"
            >
              {trip.imageUrl ? (
                <>
                  <img 
                    src={trip.imageUrl} 
                    alt={trip.name}
                    className="w-full h-full object-cover"
                    crossOrigin="anonymous"
                  />
                  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/60 to-black" />
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-purple-500 to-pink-600" />
              )}
              
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white p-8">
                {daysUntil !== null && daysUntil > 0 ? (
                  <>
                    <div className="text-8xl font-bold mb-4">{daysUntil}</div>
                    <div className="text-2xl font-semibold mb-6 uppercase tracking-wide">
                      {daysUntil === 1 ? 'Day Until' : 'Days Until'}
                    </div>
                  </>
                ) : (
                  <div className="text-4xl font-bold mb-6">Trip Coming Soon</div>
                )}
                <h2 className="text-3xl md:text-4xl font-bold mb-3">{trip.name}</h2>
                {trip.cityName && (
                  <div className="flex items-center gap-2 text-xl opacity-90 mb-2">
                    <MapPin className="h-6 w-6" />
                    <span>{trip.cityName}</span>
                  </div>
                )}
                {trip.startDate && (
                  <div className="flex items-center gap-2 text-sm opacity-80">
                    <Calendar className="h-4 w-4" />
                    <span>
                      {formatDate(trip.startDate)}
                      {trip.endDate && ` - ${formatDate(trip.endDate)}`}
                    </span>
                  </div>
                )}
              </div>

              <div className="absolute bottom-4 left-4 right-4 flex justify-between items-center">
                {trip.imageAuthor && (
                  <span className="text-xs text-white/70">Photo: {trip.imageAuthor}</span>
                )}
                <Badge className="bg-white/20 backdrop-blur-sm text-white border-white/30 text-sm px-4 py-1 ml-auto">
                  Tripzi.app
                </Badge>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-3 mt-4">
          <Button 
            onClick={downloadCard}
            disabled={isDownloading}
            className="gap-2"
            data-testid="button-download-card"
          >
            <Download className="h-4 w-4" />
            {isDownloading ? 'Downloading...' : 'Download Card'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
