import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Mail, Send, CheckCircle, XCircle } from "lucide-react";
import { TripziHeader } from "@/components/tripzi-header";

export default function TestEmail() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);
  const { toast } = useToast();

  const handleSendTest = async () => {
    if (!email) {
      toast({
        title: "Email required",
        description: "Please enter an email address",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await apiRequest("POST", "/api/test-email", { email });
      const data = await response.json();
      
      setResult({ success: true, message: data.message });
      toast({
        title: "✅ Success!",
        description: data.message,
      });
    } catch (error: any) {
      const errorMsg = error.message || "Failed to send test email";
      setResult({ success: false, message: errorMsg });
      toast({
        title: "❌ Error",
        description: errorMsg,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-slate-900">
      <TripziHeader />
      <div className="max-w-2xl mx-auto p-8">
        <div className="text-center mb-8">
          <Mail className="h-16 w-16 text-sky-400 mx-auto mb-4" />
          <h1 className="text-4xl font-bold text-white mb-2">Test Email Service</h1>
          <p className="text-gray-300">Verify Resend integration is working correctly</p>
        </div>

        <Card className="p-8 bg-white/10 backdrop-blur border-white/20">
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-white mb-2">
                Email Address
              </label>
              <Input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="bg-white/20 border-white/30 text-white placeholder:text-gray-400"
                data-testid="input-test-email"
              />
            </div>

            <Button
              onClick={handleSendTest}
              disabled={loading}
              className="w-full bg-sky-500 hover:bg-sky-600 text-white"
              data-testid="button-send-test"
            >
              {loading ? (
                <>Sending...</>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Send Test Email
                </>
              )}
            </Button>

            {result && (
              <div className={`p-4 rounded-lg flex items-start gap-3 ${
                result.success 
                  ? 'bg-green-500/20 border border-green-500/30' 
                  : 'bg-red-500/20 border border-red-500/30'
              }`}>
                {result.success ? (
                  <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                )}
                <div>
                  <p className={`font-medium ${result.success ? 'text-green-300' : 'text-red-300'}`}>
                    {result.success ? 'Email Sent!' : 'Send Failed'}
                  </p>
                  <p className="text-sm text-gray-300 mt-1">{result.message}</p>
                </div>
              </div>
            )}
          </div>
        </Card>

        <div className="mt-8 p-6 bg-white/5 backdrop-blur rounded-lg border border-white/10">
          <h2 className="text-lg font-semibold text-white mb-3">What this test does:</h2>
          <ul className="space-y-2 text-gray-300 text-sm">
            <li className="flex items-start gap-2">
              <span className="text-sky-400">•</span>
              <span>Connects to Resend API via secure Replit connector</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-sky-400">•</span>
              <span>Sends a branded Tripzi welcome email</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-sky-400">•</span>
              <span>Verifies email delivery and error handling</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
