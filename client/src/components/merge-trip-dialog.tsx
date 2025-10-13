import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { GitMerge, Plus } from "lucide-react";

interface MergeTripDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tripId: number;
  tripName: string;
  existingJourneys: Array<{ id: number; name: string; startDate: string; endDate: string }>;
  onMergeIntoExisting: (journeyId: number) => void;
  onMergeIntoNew: (journeyData: { name: string; description: string; imageUrl?: string }) => void;
  isLoading?: boolean;
}

export function MergeTripDialog({
  open,
  onOpenChange,
  tripId,
  tripName,
  existingJourneys,
  onMergeIntoExisting,
  onMergeIntoNew,
  isLoading = false
}: MergeTripDialogProps) {
  const [selectedJourneyId, setSelectedJourneyId] = useState<string>("");
  const [newJourneyData, setNewJourneyData] = useState({
    name: "",
    description: "",
    imageUrl: ""
  });

  const handleMergeExisting = () => {
    if (selectedJourneyId) {
      onMergeIntoExisting(parseInt(selectedJourneyId));
    }
  };

  const handleMergeNew = () => {
    if (newJourneyData.name) {
      onMergeIntoNew(newJourneyData);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Merge Trip into Journey</DialogTitle>
          <DialogDescription>
            Combine "{tripName}" with other trips by adding it to a journey
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="existing" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="existing" data-testid="tab-merge-existing">
              <GitMerge className="h-4 w-4 mr-2" />
              Existing Journey
            </TabsTrigger>
            <TabsTrigger value="new" data-testid="tab-merge-new">
              <Plus className="h-4 w-4 mr-2" />
              New Journey
            </TabsTrigger>
          </TabsList>

          <TabsContent value="existing" className="mt-4 space-y-4">
            <div>
              <Label htmlFor="journey-select">Select Journey</Label>
              {existingJourneys.length > 0 ? (
                <Select 
                  value={selectedJourneyId} 
                  onValueChange={setSelectedJourneyId}
                >
                  <SelectTrigger data-testid="select-journey">
                    <SelectValue placeholder="Choose a journey..." />
                  </SelectTrigger>
                  <SelectContent>
                    {existingJourneys.map((journey) => (
                      <SelectItem 
                        key={journey.id} 
                        value={journey.id.toString()}
                        data-testid={`journey-option-${journey.id}`}
                      >
                        {journey.name} ({new Date(journey.startDate).toLocaleDateString()} - {new Date(journey.endDate).toLocaleDateString()})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-sm text-muted-foreground py-4">
                  No existing journeys found. Create a new journey instead.
                </p>
              )}
            </div>

            <Button
              onClick={handleMergeExisting}
              disabled={!selectedJourneyId || isLoading}
              className="w-full"
              data-testid="button-merge-existing"
            >
              {isLoading ? "Merging..." : "Merge into Journey"}
            </Button>
          </TabsContent>

          <TabsContent value="new" className="mt-4 space-y-4">
            <div>
              <Label htmlFor="journey-name">Journey Name</Label>
              <Input
                id="journey-name"
                placeholder="e.g., Mediterranean Grand Tour"
                value={newJourneyData.name}
                onChange={(e) => setNewJourneyData({ ...newJourneyData, name: e.target.value })}
                data-testid="input-journey-name"
              />
            </div>

            <div>
              <Label htmlFor="journey-description">Description</Label>
              <Textarea
                id="journey-description"
                placeholder="Describe your journey..."
                value={newJourneyData.description}
                onChange={(e) => setNewJourneyData({ ...newJourneyData, description: e.target.value })}
                data-testid="input-journey-description"
              />
            </div>

            <div>
              <Label htmlFor="journey-image">Image URL (Optional)</Label>
              <Input
                id="journey-image"
                placeholder="https://..."
                value={newJourneyData.imageUrl}
                onChange={(e) => setNewJourneyData({ ...newJourneyData, imageUrl: e.target.value })}
                data-testid="input-journey-image"
              />
            </div>

            <Button
              onClick={handleMergeNew}
              disabled={!newJourneyData.name || isLoading}
              className="w-full"
              data-testid="button-create-and-merge"
            >
              {isLoading ? "Creating..." : "Create Journey & Merge"}
            </Button>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
