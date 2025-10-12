import { useState } from "react";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Upload, FileText, Plane, Hotel, Utensils, MapPin, Calendar } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { TripziHeader } from "@/components/tripzi-header";

interface ImportPreview {
  success: boolean;
  tripsCreated: number;
  bookingsCreated: number;
  errors: string[];
  preview?: {
    destinations: Array<{
      city: string;
      country: string;
      bookings: Array<{
        type: string;
        data: any;
        startDate: string;
        endDate: string;
        location: string;
      }>;
    }>;
  };
}

export default function TripItImportPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [fileContent, setFileContent] = useState<string>("");
  const [fileName, setFileName] = useState<string>("");
  const [userEmail, setUserEmail] = useState<string>("");
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedExtensions = ['.ics', '.pdf', '.txt'];
    const hasValidExtension = allowedExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
    
    if (!hasValidExtension) {
      toast({
        title: "Invalid file",
        description: "Please upload a .ics, .pdf, or .txt file",
        variant: "destructive"
      });
      return;
    }

    setFileName(file.name);
    setIsLoading(true);
    
    try {
      let content: string;
      
      // For PDF files, use the text extraction endpoint
      if (file.name.toLowerCase().endsWith('.pdf')) {
        const formData = new FormData();
        formData.append('file', file);
        
        const extractResponse = await fetch('/api/bookings/extract-text', {
          method: 'POST',
          body: formData
        });
        
        if (!extractResponse.ok) {
          throw new Error('Failed to extract text from PDF');
        }
        
        const extractResult = await extractResponse.json();
        content = extractResult.text;
      } else {
        // For .ics and .txt files, read as text directly
        content = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (event) => resolve(event.target?.result as string);
          reader.onerror = () => reject(new Error('Failed to read file'));
          reader.readAsText(file);
        });
      }
      
      setFileContent(content);
      
      // Preview the import
      const response = await apiRequest("POST", "/api/tripit/import/preview", {
        fileContent: content
      });
      const result = await response.json() as ImportPreview;
      
      setPreview(result);
      
      if (result.errors && result.errors.length > 0) {
        toast({
          title: "Preview warning",
          description: `Some items couldn't be parsed: ${result.errors.length} errors`,
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Processing failed",
        description: error instanceof Error ? error.message : "Failed to process file",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleImport = async () => {
    if (!fileContent) return;

    setIsImporting(true);
    try {
      const response = await apiRequest("POST", "/api/tripit/import", {
        fileContent,
        userEmail: userEmail || undefined
      });
      const importResult = await response.json() as ImportPreview;
      
      if (importResult.success) {
        toast({
          title: "Import successful!",
          description: `Created ${importResult.tripsCreated} trips with ${importResult.bookingsCreated} bookings`
        });

        // Invalidate trips cache
        queryClient.invalidateQueries({ queryKey: ["/api/trips"] });

        // Navigate to trips page
        navigate("/trips");
      } else {
        toast({
          title: "Import completed with errors",
          description: `${importResult.errors.length} errors occurred`,
          variant: "destructive"
        });
      }
    } catch (error) {
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import",
        variant: "destructive"
      });
    } finally {
      setIsImporting(false);
    }
  };

  const getBookingIcon = (type: string) => {
    switch (type) {
      case 'flight': return <Plane className="h-4 w-4" />;
      case 'hotel': return <Hotel className="h-4 w-4" />;
      case 'restaurant': return <Utensils className="h-4 w-4" />;
      case 'activity': return <MapPin className="h-4 w-4" />;
      default: return <Calendar className="h-4 w-4" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100 dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <TripziHeader />
      
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-sky-500 to-emerald-500 bg-clip-text text-transparent">
            Import from TripIt
          </h1>
          <p className="text-muted-foreground">
            Upload your TripIt data (.ics, .pdf, or .txt) to import all your trips
          </p>
        </div>

        <Card className="p-8 mb-6">
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold mb-4">Step 1: Export from TripIt</h2>
              <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                <li>Go to TripIt.com and sign in</li>
                <li>Navigate to Settings → Publishing Options</li>
                <li>Enable "Calendar Feed" and copy the feed URL</li>
                <li>Replace "webcal://" with "https://" in the URL</li>
                <li>Open the URL in your browser to download the .ics file</li>
              </ol>
            </div>

            <div>
              <h2 className="text-xl font-semibold mb-4">Step 2: Upload Your Trip Data</h2>
              <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-8 text-center">
                <Upload className="h-12 w-12 mx-auto mb-4 text-gray-400" />
                <Input
                  type="file"
                  accept=".ics,.pdf,.txt"
                  onChange={handleFileChange}
                  className="max-w-md mx-auto"
                  data-testid="input-tripit-file"
                />
                {fileName && (
                  <div className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                    <FileText className="h-4 w-4" />
                    <span>{fileName}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>

        {isLoading && (
          <Card className="p-8 text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-sky-500 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Analyzing your trips...</p>
          </Card>
        )}

        {preview && !isLoading && (
          <>
            <Card className="p-6 mb-6">
              <h2 className="text-2xl font-semibold mb-4">Import Preview</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-sky-50 dark:bg-sky-950/30 p-4 rounded-lg">
                  <div className="text-3xl font-bold text-sky-600 dark:text-sky-400">
                    {preview.tripsCreated}
                  </div>
                  <div className="text-sm text-muted-foreground">Trips</div>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-950/30 p-4 rounded-lg">
                  <div className="text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                    {preview.bookingsCreated}
                  </div>
                  <div className="text-sm text-muted-foreground">Bookings</div>
                </div>
                {preview.errors.length > 0 && (
                  <div className="bg-orange-50 dark:bg-orange-950/30 p-4 rounded-lg">
                    <div className="text-3xl font-bold text-orange-600 dark:text-orange-400">
                      {preview.errors.length}
                    </div>
                    <div className="text-sm text-muted-foreground">Warnings</div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {preview.preview?.destinations.map((dest, idx) => (
                  <div key={idx} className="border rounded-lg p-4">
                    <h3 className="font-semibold text-lg mb-3">
                      {dest.city}, {dest.country}
                    </h3>
                    <div className="space-y-2">
                      {dest.bookings.map((booking, bidx) => (
                        <div
                          key={bidx}
                          className="flex items-center gap-3 p-2 bg-gray-50 dark:bg-gray-800/50 rounded"
                        >
                          <div className="text-muted-foreground">
                            {getBookingIcon(booking.type)}
                          </div>
                          <div className="flex-1">
                            <div className="font-medium capitalize">{booking.type}</div>
                            <div className="text-sm text-muted-foreground">
                              {booking.location}
                            </div>
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {new Date(booking.startDate).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 mb-6">
              <h3 className="text-lg font-semibold mb-3">Email Confirmation (Optional)</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Enter your email to receive a confirmation when the import is complete
              </p>
              <Input
                type="email"
                placeholder="your@email.com"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                className="max-w-md"
                data-testid="input-user-email"
              />
            </Card>

            <div className="flex gap-4 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setPreview(null);
                  setFileContent("");
                  setFileName("");
                  setUserEmail("");
                }}
                data-testid="button-cancel-import"
              >
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={isImporting}
                data-testid="button-confirm-import"
                className="bg-gradient-to-r from-sky-500 to-emerald-500 hover:from-sky-600 hover:to-emerald-600"
              >
                {isImporting ? "Importing..." : `Import ${preview.tripsCreated} Trips`}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
