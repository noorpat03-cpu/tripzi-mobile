import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { 
  Brain,
  Shield,
  Lock,
  Rocket,
  Target,
  Users
} from "lucide-react";

export default function MarketingDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading, user } = useAuth();

  // Admin email list
  const adminEmails = [
    'purvicetravel@gmail.com',
    'noorpat01@gmail.com',
    'demo@purvice.travel',
    'admin@purvice.com'
  ];

  const isAdmin = user?.email && adminEmails.includes(user.email);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Access Restricted",
        description: "Please sign in to access marketing dashboard",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/auth";
      }, 1500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  // Show access denied for non-admin users
  if (!isLoading && isAuthenticated && !isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white flex items-center justify-center">
        <Card className="bg-gray-900 border-gray-800 max-w-md mx-auto">
          <CardHeader className="text-center">
            <Lock className="w-16 h-16 text-red-500 mx-auto mb-4" />
            <CardTitle className="text-white">Access Restricted</CardTitle>
            <CardDescription>This marketing dashboard is only available to authorized administrators.</CardDescription>
          </CardHeader>
          <CardContent className="text-center">
            <Button onClick={() => window.location.href = "/"} className="bg-red-600 hover:bg-red-700">
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full" />
        <span className="ml-3 text-gray-400">Verifying access...</span>
      </div>
    );
  }

  const { data: agentTest } = useQuery({
    queryKey: ["/api/marketing/test"]
  });

  const launchCampaignMutation = useMutation({
    mutationFn: async (campaignData: any) => {
      return await apiRequest("POST", "/api/marketing/campaigns", campaignData);
    },
    onSuccess: () => {
      toast({
        title: "Campaign Launched",
        description: "AI marketing campaign is now processing"
      });
    },
    onError: (error: any) => {
      toast({
        title: "Campaign Failed",
        description: error.message || "Failed to launch campaign",
        variant: "destructive"
      });
    }
  });

  const quickLaunchCampaigns = [
    {
      title: "User Acquisition Blitz",
      objective: "Drive 1000 new signups in 30 days",
      audience: ["travelers", "tech-savvy users", "millennials"],
      budget: 2500
    },
    {
      title: "Social Media Launch",
      objective: "Build brand awareness across social platforms",
      audience: ["travel enthusiasts", "AI early adopters"],
      budget: 1500
    },
    {
      title: "SEO Content Push",
      objective: "Rank for top travel AI keywords",
      audience: ["organic search users", "travel planners"],
      budget: 1000
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Brain className="w-8 h-8 text-red-500" />
            <h1 className="text-3xl font-bold">AI Marketing Command Center</h1>
          </div>
          <p className="text-gray-300">Welcome {user?.displayName}! Control all 7 AI marketing agents from this dashboard.</p>
        </div>

        {/* System Status */}
        <Card className="bg-gray-900 border-gray-800 mb-8">
          <CardHeader>
            <CardTitle className="text-white flex items-center gap-2">
              <Shield className="w-5 h-5 text-green-500" />
              System Status
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Status:</span>
                <p className="text-green-400 font-semibold">All Systems Operational</p>
              </div>
              <div>
                <span className="text-gray-400">AI Provider:</span>
                <p className="text-white">DeepSeek via OpenRouter</p>
              </div>
              <div>
                <span className="text-gray-400">API Configured:</span>
                <p className="text-green-400">Yes</p>
              </div>
              <div>
                <span className="text-gray-400">Agents Ready:</span>
                <p className="text-green-400">7/7</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* AI Agents Status */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { name: "Campaign Strategy", status: "active", icon: Target },
            { name: "Content Creator", status: "active", icon: Brain },
            { name: "SEO Optimizer", status: "active", icon: Rocket },
            { name: "Performance Analyzer", status: "ready", icon: Users },
            { name: "Influencer Outreach", status: "active", icon: Users },
            { name: "Launch Planner", status: "active", icon: Rocket },
            { name: "AdSense Optimizer", status: "ready", icon: Target }
          ].map((agent, index) => {
            const IconComponent = agent.icon;
            return (
              <Card key={index} className="bg-gray-900 border-gray-800">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <IconComponent className="w-5 h-5 text-red-500" />
                    <Badge variant={agent.status === 'active' ? 'default' : 'secondary'}>
                      {agent.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-sm text-white">{agent.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-xs text-gray-400">Ready for deployment</div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Quick Launch Campaigns */}
        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-white">Quick Launch Campaigns</h2>
          
          <div className="grid gap-6">
            {quickLaunchCampaigns.map((campaign, index) => (
              <Card key={index} className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="text-white flex items-center gap-2">
                    <Rocket className="w-5 h-5 text-red-500" />
                    {campaign.title}
                  </CardTitle>
                  <CardDescription>{campaign.objective}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex justify-between items-center">
                    <div className="space-y-2">
                      <div className="text-sm">
                        <span className="text-gray-400">Target: </span>
                        <span className="text-white">{campaign.audience.join(", ")}</span>
                      </div>
                      <div className="text-sm">
                        <span className="text-gray-400">Budget: </span>
                        <span className="text-white">${campaign.budget}</span>
                      </div>
                    </div>
                    <Button 
                      onClick={() => launchCampaignMutation.mutate({
                        objective: campaign.objective,
                        targetAudience: campaign.audience,
                        budget: campaign.budget
                      })}
                      disabled={launchCampaignMutation.isPending}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      {launchCampaignMutation.isPending ? "Launching..." : "Launch Now"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Agent Test Info */}
        {agentTest && (
          <Card className="bg-gray-900 border-gray-800 mt-8">
            <CardHeader>
              <CardTitle className="text-white">Detailed System Information</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-sm text-gray-300 bg-gray-800 p-4 rounded overflow-auto">
                {JSON.stringify(agentTest, null, 2)}
              </pre>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}