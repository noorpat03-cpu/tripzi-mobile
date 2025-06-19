import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { 
  TrendingUp, 
  Users, 
  Target, 
  DollarSign, 
  BarChart3, 
  Megaphone,
  Rocket,
  Zap,
  Activity,
  Brain,
  Shield,
  Lock
} from "lucide-react";

interface MarketingCampaign {
  id: string;
  type: string;
  status: string;
  title: string;
  description: string;
  targetAudience: string[];
  platforms: string[];
  kpis: Array<{
    metric: string;
    target: number;
    current: number;
  }>;
  budget?: number;
  startDate: string;
  endDate?: string;
}

interface AgentStatus {
  name: string;
  status: string;
  lastActive: string;
  tasksCompleted: number;
  icon: any;
}

export default function MarketingDashboard() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAuthenticated, isLoading, user } = useAuth();

  // Admin email list - only these users can access marketing dashboard
  const adminEmails = [
    'purvicetravel@gmail.com', // Master admin account
    'noorpat01@gmail.com',
    'demo@purvice.travel',
    'admin@purvice.com'
  ];

  // Check if current user is admin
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
  
  const { data: campaigns = [], isLoading: campaignsLoading } = useQuery<MarketingCampaign[]>({
    queryKey: ["/api/marketing/campaigns"],
    refetchInterval: 5000 // Refresh every 5 seconds
  });

  const { data: agentTest } = useQuery<{
    status: string;
    agents: string[];
    endpoints: string[];
    configuration: {
      aiProvider: string;
      apiKeyConfigured: boolean;
      ready: boolean;
    };
  }>({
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
      queryClient.invalidateQueries({ queryKey: ["/api/marketing/campaigns"] });
    }
  });

  const generateContentMutation = useMutation({
    mutationFn: async (contentData: any) => {
      return await apiRequest("POST", `/api/marketing/content/${contentData.campaignId}`, contentData);
    },
    onSuccess: () => {
      toast({
        title: "Content Generated",
        description: "AI content creation in progress"
      });
    }
  });

  const agentStatuses: AgentStatus[] = [
    { name: "Campaign Strategy", status: "active", lastActive: "2 min ago", tasksCompleted: 3, icon: Target },
    { name: "Content Creator", status: "processing", lastActive: "1 min ago", tasksCompleted: 5, icon: Megaphone },
    { name: "SEO Optimizer", status: "active", lastActive: "30 sec ago", tasksCompleted: 2, icon: TrendingUp },
    { name: "Performance Analyzer", status: "standby", lastActive: "5 min ago", tasksCompleted: 1, icon: BarChart3 },
    { name: "Influencer Outreach", status: "processing", lastActive: "3 min ago", tasksCompleted: 4, icon: Users },
    { name: "Launch Planner", status: "active", lastActive: "1 min ago", tasksCompleted: 6, icon: Rocket },
    { name: "AdSense Optimizer", status: "processing", lastActive: "2 min ago", tasksCompleted: 3, icon: DollarSign }
  ];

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
          <p className="text-gray-300">Real-time monitoring and control of all 7 AI marketing agents</p>
        </div>

        {/* Agent Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {agentStatuses.map((agent, index) => {
            const IconComponent = agent.icon;
            return (
              <Card key={index} className="bg-gray-900 border-gray-800">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <IconComponent className="w-5 h-5 text-red-500" />
                    <Badge variant={agent.status === 'active' ? 'default' : 
                                  agent.status === 'processing' ? 'secondary' : 'outline'}>
                      {agent.status}
                    </Badge>
                  </div>
                  <CardTitle className="text-sm text-white">{agent.name}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>Tasks: {agent.tasksCompleted}</span>
                      <span>{agent.lastActive}</span>
                    </div>
                    <Progress value={agent.tasksCompleted * 15} className="h-1" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Tabs defaultValue="campaigns" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 bg-gray-900">
            <TabsTrigger value="campaigns">Active Campaigns</TabsTrigger>
            <TabsTrigger value="launch">Quick Launch</TabsTrigger>
            <TabsTrigger value="content">Content Pipeline</TabsTrigger>
            <TabsTrigger value="analytics">Performance</TabsTrigger>
          </TabsList>

          <TabsContent value="campaigns" className="space-y-6">
            <Card className="bg-gray-900 border-gray-800">
              <CardHeader>
                <CardTitle className="text-white">Running Campaigns</CardTitle>
                <CardDescription>AI-generated marketing campaigns in progress</CardDescription>
              </CardHeader>
              <CardContent>
                {campaignsLoading ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full" />
                    <span className="ml-3 text-gray-400">Loading campaigns...</span>
                  </div>
                ) : !campaigns || campaigns.length === 0 ? (
                  <div className="text-center py-8">
                    <Activity className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                    <p className="text-gray-400 mb-4">Campaigns are processing in the background</p>
                    <p className="text-sm text-gray-500">AI agents typically take 20-30 seconds to generate comprehensive strategies</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {campaigns.map((campaign: MarketingCampaign) => (
                      <div key={campaign.id} className="border border-gray-700 rounded-lg p-4">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <h3 className="font-semibold text-white">{campaign.title}</h3>
                            <p className="text-sm text-gray-400">{campaign.description}</p>
                          </div>
                          <Badge variant={campaign.status === 'active' ? 'default' : 'secondary'}>
                            {campaign.status}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                          <div>
                            <span className="text-gray-400">Type:</span>
                            <p className="text-white capitalize">{campaign.type}</p>
                          </div>
                          <div>
                            <span className="text-gray-400">Audience:</span>
                            <p className="text-white">{campaign.targetAudience.join(", ")}</p>
                          </div>
                          <div>
                            <span className="text-gray-400">Platforms:</span>
                            <p className="text-white">{campaign.platforms.join(", ")}</p>
                          </div>
                          <div>
                            <span className="text-gray-400">Budget:</span>
                            <p className="text-white">${campaign.budget || "TBD"}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="launch" className="space-y-6">
            <div className="grid gap-6">
              {quickLaunchCampaigns.map((campaign, index) => (
                <Card key={index} className="bg-gray-900 border-gray-800">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center gap-2">
                      <Zap className="w-5 h-5 text-red-500" />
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
          </TabsContent>

          <TabsContent value="content" className="space-y-6">
            <Card className="bg-gray-900 border-gray-800">
              <CardHeader>
                <CardTitle className="text-white">Content Generation Pipeline</CardTitle>
                <CardDescription>AI-powered content creation for all campaigns</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4">
                  <Button 
                    onClick={() => generateContentMutation.mutate({
                      campaignId: "global_launch",
                      contentType: "social_media",
                      destination: "travel_market"
                    })}
                    disabled={generateContentMutation.isPending}
                    className="bg-red-600 hover:bg-red-700"
                  >
                    Generate Social Media Content
                  </Button>
                  <Button 
                    onClick={() => generateContentMutation.mutate({
                      campaignId: "seo_push",
                      contentType: "blog_posts",
                      destination: "travel_keywords"
                    })}
                    disabled={generateContentMutation.isPending}
                    variant="outline"
                  >
                    Generate SEO Blog Posts
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="text-white">Campaign Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-500 mb-2">87%</div>
                  <p className="text-sm text-gray-400">AI optimization rate</p>
                </CardContent>
              </Card>
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="text-white">Content Generated</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-500 mb-2">24</div>
                  <p className="text-sm text-gray-400">Pieces this week</p>
                </CardContent>
              </Card>
              <Card className="bg-gray-900 border-gray-800">
                <CardHeader>
                  <CardTitle className="text-white">ROI Projection</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-red-500 mb-2">340%</div>
                  <p className="text-sm text-gray-400">Expected return</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        {agentTest && (
          <Card className="bg-gray-900 border-gray-800 mt-8">
            <CardHeader>
              <CardTitle className="text-white">System Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Status:</span>
                  <p className="text-green-400 font-semibold">{agentTest.status}</p>
                </div>
                <div>
                  <span className="text-gray-400">AI Provider:</span>
                  <p className="text-white">{agentTest.configuration.aiProvider}</p>
                </div>
                <div>
                  <span className="text-gray-400">API Configured:</span>
                  <p className={agentTest.configuration.apiKeyConfigured ? "text-green-400" : "text-red-400"}>
                    {agentTest.configuration.apiKeyConfigured ? "Yes" : "No"}
                  </p>
                </div>
                <div>
                  <span className="text-gray-400">Agents Ready:</span>
                  <p className="text-green-400">{agentTest.agents.length}/7</p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}