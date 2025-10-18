import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Share2, Copy, Check, Users, UserPlus, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

interface JourneyShareDialogProps {
  journeyId: number;
  journeyName: string;
}

export function JourneyShareDialog({ journeyId, journeyName }: JourneyShareDialogProps) {
  const [open, setOpen] = useState(false);
  const [shareType, setShareType] = useState<'collaborative_edit' | 'fork_copy' | 'view_only'>('collaborative_edit');
  const [maxUses, setMaxUses] = useState<string>('');
  const [expiresInDays, setExpiresInDays] = useState<string>('');
  const [shareUrl, setShareUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const createShareMutation = useMutation({
    mutationFn: async () => {
      const payload: any = { shareType };
      
      if (maxUses && parseInt(maxUses) > 0) {
        payload.maxUses = parseInt(maxUses);
      }
      
      if (expiresInDays && parseInt(expiresInDays) > 0) {
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + parseInt(expiresInDays));
        payload.expiresAt = expiresAt.toISOString();
      }

      const response = await apiRequest(`/api/journeys/${journeyId}/share`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      return response;
    },
    onSuccess: (data) => {
      setShareUrl(data.shareUrl);
      toast({
        title: "Share link created!",
        description: "Your journey is ready to share",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create share link",
        description: error.message || "Please try again",
        variant: "destructive",
      });
    },
  });

  const copyShareLink = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Share this link with others",
      });
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleOpenChange = (newOpen: boolean) => {
    setOpen(newOpen);
    if (!newOpen) {
      // Reset state when closing
      setShareUrl('');
      setCopied(false);
      setMaxUses('');
      setExpiresInDays('');
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2" data-testid="button-share-journey">
          <Share2 className="h-4 w-4" />
          Share Journey
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Share "{journeyName}"</DialogTitle>
          <DialogDescription>
            Create a shareable link for your journey
          </DialogDescription>
        </DialogHeader>

        {!shareUrl ? (
          <div className="space-y-6">
            {/* Share Type */}
            <div className="space-y-3">
              <Label>Share Type</Label>
              <RadioGroup value={shareType} onValueChange={(v) => setShareType(v as typeof shareType)}>
                <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="collaborative_edit" id="collaborative" />
                  <Label htmlFor="collaborative" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <Users className="h-4 w-4" />
                      Collaborative Edit
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Others can join and edit this journey together
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="fork_copy" id="fork" />
                  <Label htmlFor="fork" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <UserPlus className="h-4 w-4" />
                      Fork Copy
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Others get their own copy to modify independently
                    </p>
                  </Label>
                </div>

                <div className="flex items-start space-x-2 p-3 border rounded-lg hover:bg-accent cursor-pointer">
                  <RadioGroupItem value="view_only" id="view" />
                  <Label htmlFor="view" className="flex-1 cursor-pointer">
                    <div className="flex items-center gap-2 font-medium">
                      <Eye className="h-4 w-4" />
                      View Only
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      Others can view but not edit the journey
                    </p>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {/* Optional Settings */}
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="maxUses">Max Uses (optional)</Label>
                <Input
                  id="maxUses"
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={maxUses}
                  onChange={(e) => setMaxUses(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Limit how many times this link can be used
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="expires">Expires in (days, optional)</Label>
                <Input
                  id="expires"
                  type="number"
                  min="1"
                  placeholder="Never expires"
                  value={expiresInDays}
                  onChange={(e) => setExpiresInDays(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Link will expire after this many days
                </p>
              </div>
            </div>

            <Button
              onClick={() => createShareMutation.mutate()}
              disabled={createShareMutation.isPending}
              className="w-full"
              data-testid="button-create-share-link"
            >
              {createShareMutation.isPending ? "Creating..." : "Create Share Link"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-lg">
              <Label className="text-xs text-muted-foreground">Share Link</Label>
              <div className="flex items-center gap-2 mt-2">
                <Input
                  value={shareUrl}
                  readOnly
                  className="font-mono text-sm"
                  data-testid="input-share-url"
                />
                <Button
                  variant="outline"
                  size="icon"
                  onClick={copyShareLink}
                  data-testid="button-copy-share-link"
                >
                  {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2 text-sm">
              <p className="font-medium">Share Type: {shareType === 'collaborative_edit' ? 'Collaborative Edit' : shareType === 'fork_copy' ? 'Fork Copy' : 'View Only'}</p>
              {maxUses && <p className="text-muted-foreground">Max uses: {maxUses}</p>}
              {expiresInDays && <p className="text-muted-foreground">Expires in: {expiresInDays} days</p>}
            </div>

            <Button
              variant="outline"
              className="w-full"
              onClick={() => handleOpenChange(false)}
            >
              Done
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
