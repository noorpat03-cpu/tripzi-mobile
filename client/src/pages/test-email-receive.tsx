import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Mail, Upload, CheckCircle, XCircle, Inbox, Plane } from "lucide-react";
import { TripziHeader } from "@/components/tripzi-header";

export default function TestEmailReceive() {
  const [emailContent, setEmailContent] = useState("");
  const [subject, setSubject] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const { toast } = useToast();

  const handleParseEmail = async () => {
    if (!emailContent || !subject) {
      toast({
        title: "Content required",
        description: "Please enter both subject and email content",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await apiRequest("POST", "/api/parse-incoming-email", {
        subject,
        body: emailContent,
        from: "test@example.com"
      });
      
      const text = await response.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch (parseError) {
        console.error('Failed to parse response as JSON:', text.substring(0, 200));
        throw new Error('Server returned invalid response. Check if API endpoint is working.');
      }
      
      setResult(data);
      toast({
        title: "✅ Email Parsed!",
        description: data.bookings?.length 
          ? `Found ${data.bookings.length} booking(s)` 
          : "No bookings detected",
      });
    } catch (error: any) {
      const errorMsg = error.message || "Failed to parse email";
      setResult({ success: false, error: errorMsg });
      toast({
        title: "❌ Error",
        description: errorMsg,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const loadSampleEmail = () => {
    setSubject("Your flight confirmation - AA1234");
    setEmailContent(`Dear Traveler,

Your flight is confirmed!

Flight Details:
- Flight Number: AA1234
- From: New York (JFK)
- To: Los Angeles (LAX)
- Date: December 25, 2025
- Departure: 10:30 AM
- Arrival: 1:45 PM
- Confirmation Number: ABC123XYZ

Thank you for flying with us!

American Airlines`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <TripziHeader />
      <div className="max-w-4xl mx-auto p-8">
        <div className="text-center mb-8">
          <Inbox className="h-16 w-16 text-sky-400 mx-auto mb-4" />
          <h1 className="text-4xl font-bold text-white mb-2">Test Email Receiving</h1>
          <p className="text-gray-300">Simulate incoming emails to plan@tripzi.app</p>
          <p className="text-xs text-yellow-400 mt-2">
            ⚠️ Dev limitation: API works (verified via direct testing) but Vite intercepts browser calls
          </p>
        </div>

        <Card className="p-8 bg-white/10 backdrop-blur border-white/20 mb-6">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-white mb-2">
                Email Subject
              </label>
              <input
                type="text"
                placeholder="Your flight confirmation - AA1234"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-4 py-2 bg-white/20 border border-white/30 rounded-lg text-white placeholder:text-gray-400"
                data-testid="input-email-subject"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-white mb-2">
                Email Content
              </label>
              <Textarea
                placeholder="Paste booking confirmation email here..."
                value={emailContent}
                onChange={(e) => setEmailContent(e.target.value)}
                rows={12}
                className="bg-white/20 border-white/30 text-white placeholder:text-gray-400"
                data-testid="textarea-email-content"
              />
            </div>

            <div className="flex gap-3">
              <Button
                onClick={handleParseEmail}
                disabled={loading}
                className="flex-1 bg-sky-500 hover:bg-sky-600 text-white"
                data-testid="button-parse-email"
              >
                {loading ? (
                  <>Processing...</>
                ) : (
                  <>
                    <Upload className="h-4 w-4 mr-2" />
                    Parse Email
                  </>
                )}
              </Button>

              <Button
                onClick={loadSampleEmail}
                variant="outline"
                className="bg-white/10 border-white/30 text-white hover:bg-white/20"
                data-testid="button-load-sample"
              >
                Load Sample
              </Button>
            </div>

            {result && (
              <div className={`p-4 rounded-lg ${
                result.success === false
                  ? 'bg-red-500/20 border border-red-500/30' 
                  : 'bg-green-500/20 border border-green-500/30'
              }`}>
                <div className="flex items-start gap-3">
                  {result.success === false ? (
                    <XCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1">
                    <p className={`font-medium ${result.success === false ? 'text-red-300' : 'text-green-300'}`}>
                      {result.success === false ? 'Parse Failed' : 'Email Parsed Successfully'}
                    </p>
                    {result.bookings && (
                      <div className="mt-3 space-y-2">
                        {result.bookings.map((booking: any, idx: number) => (
                          <div key={idx} className="bg-black/20 p-3 rounded-lg">
                            <p className="text-white font-medium">{booking.type}: {booking.title}</p>
                            <p className="text-sm text-gray-300 mt-1">
                              Confirmation: {booking.confirmationNumber}
                            </p>
                            {booking.startDate && (
                              <p className="text-sm text-gray-300">
                                Date: {booking.startDate}
                                {booking.startTime && ` at ${booking.startTime}`}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                    {result.error && (
                      <p className="text-sm text-gray-300 mt-1">{result.error}</p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>

        <div className="p-6 bg-white/5 backdrop-blur rounded-lg border border-white/10">
          <h2 className="text-lg font-semibold text-white mb-3">How to set up plan@tripzi.app:</h2>
          <ol className="space-y-3 text-gray-300 text-sm">
            <li className="flex items-start gap-2">
              <span className="text-sky-400 font-bold">1.</span>
              <span><strong>Add tripzi.app domain</strong> to your Resend account</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-sky-400 font-bold">2.</span>
              <span><strong>Configure MX records</strong> to receive emails via Resend</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-sky-400 font-bold">3.</span>
              <span><strong>Set up webhook</strong> to POST incoming emails to /api/webhook/incoming-email</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-sky-400 font-bold">4.</span>
              <span>Users can then forward booking emails to <strong>plan@tripzi.app</strong></span>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
}
