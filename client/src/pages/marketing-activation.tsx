import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { ArrowLeft, Target, TrendingUp, Users, Search, Share2, BarChart3, CheckCircle, Clock, AlertCircle } from "lucide-react";

export default function MarketingActivation() {
  const { toast } = useToast();
  const [activationProgress, setActivationProgress] = useState(0);

  // Fetch current marketing status
  const { data: marketingStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery({
    queryKey: ["/api/marketing/status"],
    retry: false
  });

  const { data: seoStatus } = useQuery({
    queryKey: ["/api/marketing/seo/status"],
    retry: false
  });

  const { data: socialStatus } = useQuery({
    queryKey: ["/api/marketing/social/status"],
    retry: false
  });

  // Activation mutations
  const activateSEOMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/marketing/seo/activate", {});
    },
    onSuccess: () => {
      toast({
        title: "SEO Activated",
        description: "SEO automation and backlink strategy is now active"
      });
      refetchStatus();
      setActivationProgress(prev => Math.min(prev + 33, 100));
    }
  });

  const activateSocialMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/marketing/social/activate", {});
    },
    onSuccess: () => {
      toast({
        title: "Social Media Activated",
        description: "Social profiling and content strategy is now running"
      });
      refetchStatus();
      setActivationProgress(prev => Math.min(prev + 33, 100));
    }
  });

  const activateMasterStrategyMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/marketing/master-strategy", {
        targetSignups: 1000,
        maxBudget: 150
      });
    },
    onSuccess: () => {
      toast({
        title: "Master Strategy Activated",
        description: "All 7 AI agents are now coordinating for 1000 signups"
      });
      refetchStatus();
      setActivationProgress(prev => Math.min(prev + 34, 100));
    }
  });

  const activateAllSystems = async () => {
    setActivationProgress(10);
    try {
      await activateMasterStrategyMutation.mutateAsync();
      await activateSEOMutation.mutateAsync();
      await activateSocialMutation.mutateAsync();
      setActivationProgress(100);
      
      toast({
        title: "Full Marketing Activation Complete",
        description: "All systems are now actively marketing Purvice.com"
      });
    } catch (error) {
      toast({
        title: "Activation Error",
        description: "Some systems may not have activated properly",
        variant: "destructive"
      });
    }
  };

  if (statusLoading) {
    return (
      <div className="min-h-screen bg-netflix-black text-white p-6">
        <div className="max-w-6xl mx-auto">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-800 rounded w-1/3"></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-64 bg-gray-800 rounded"></div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-netflix-black text-white">
      {/* Header */}
      <div className="bg-gray-900 border-b border-gray-800">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Link href="/marketing">
                <Button variant="ghost" size="sm">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  Back to Dashboard
                </Button>
              </Link>
              <div>
                <h1 className="text-2xl font-bold text-red-600">Marketing Activation Center</h1>
                <p className="text-gray-400">Launch comprehensive marketing strategy for Purvice.com</p>
              </div>
            </div>
            <Badge variant={marketingStatus?.overallStatus?.includes("ACTIVE") ? "default" : "secondary"}>
              {marketingStatus?.overallStatus || "Initializing"}
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Activation Progress */}
        <Card className="mb-8 bg-gray-900 border-red-600">
          <CardHeader>
            <CardTitle className="flex items-center text-red-600">
              <Target className="w-5 h-5 mr-2" />
              Activation Progress
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <Progress value={activationProgress} className="h-3" />
              <div className="flex justify-between text-sm text-gray-400">
                <span>Systems Activated: {activationProgress}%</span>
                <span>Target: 1000 signups in 90 days</span>
              </div>
              <Button 
                onClick={activateAllSystems}
                className="w-full bg-red-600 hover:bg-red-700"
                disabled={activationProgress === 100}
              >
                {activationProgress === 100 ? "All Systems Active" : "Activate All Marketing Systems"}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* System Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* SEO Automation */}
          <Card className="bg-gray-900 border-gray-700">
            <CardHeader>
              <CardTitle className="flex items-center text-green-400">
                <Search className="w-5 h-5 mr-2" />
                SEO Automation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Status:</span>
                  <Badge variant={seoStatus?.seoActive ? "default" : "secondary"}>
                    {seoStatus?.seoActive ? "Active" : "Inactive"}
                  </Badge>
                </div>
                {seoStatus?.seoActive && (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Tasks in Progress:</span>
                      <span className="text-white">{seoStatus.tasksInProgress || 0}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Backlink Opportunities:</span>
                      <span className="text-white">{seoStatus.backlinkOpportunities || 0}</span>
                    </div>
                  </div>
                )}
                <Button 
                  onClick={() => activateSEOMutation.mutate()}
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={seoStatus?.seoActive}
                >
                  {seoStatus?.seoActive ? "SEO Active" : "Activate SEO"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Social Media */}
          <Card className="bg-gray-900 border-gray-700">
            <CardHeader>
              <CardTitle className="flex items-center text-blue-400">
                <Share2 className="w-5 h-5 mr-2" />
                Social Profiling
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Status:</span>
                  <Badge variant={socialStatus?.socialActive ? "default" : "secondary"}>
                    {socialStatus?.socialActive ? "Active" : "Setup Required"}
                  </Badge>
                </div>
                {socialStatus?.socialActive && (
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-gray-400">Profiles Setup:</span>
                      <span className="text-white">{socialStatus.profilesSetup || 0}/4</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-400">Content Scheduled:</span>
                      <span className="text-white">{socialStatus.contentScheduled || 0}</span>
                    </div>
                  </div>
                )}
                <Button 
                  onClick={() => activateSocialMutation.mutate()}
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={socialStatus?.socialActive}
                >
                  {socialStatus?.socialActive ? "Social Active" : "Activate Social"}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Master Strategy */}
          <Card className="bg-gray-900 border-gray-700">
            <CardHeader>
              <CardTitle className="flex items-center text-purple-400">
                <BarChart3 className="w-5 h-5 mr-2" />
                Master Strategy
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Status:</span>
                  <Badge variant={marketingStatus?.masterStrategy ? "default" : "secondary"}>
                    {marketingStatus?.masterStrategy ? "Coordinating" : "Inactive"}
                  </Badge>
                </div>
                {marketingStatus?.activeChannels && (
                  <div className="space-y-2 text-sm">
                    <span className="text-gray-400">Active Channels:</span>
                    <div className="flex flex-wrap gap-1">
                      {marketingStatus.activeChannels.map((channel: string) => (
                        <Badge key={channel} variant="outline" className="text-xs">
                          {channel}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                <Button 
                  onClick={() => activateMasterStrategyMutation.mutate()}
                  variant="outline"
                  size="sm"
                  className="w-full"
                  disabled={marketingStatus?.masterStrategy}
                >
                  {marketingStatus?.masterStrategy ? "Strategy Active" : "Activate Strategy"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Current Activities */}
        <Card className="mb-8 bg-gray-900 border-gray-700">
          <CardHeader>
            <CardTitle className="flex items-center">
              <TrendingUp className="w-5 h-5 mr-2" />
              Active Marketing Activities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* SEO Activities */}
              <div>
                <h4 className="font-semibold text-green-400 mb-3">SEO & Backlinks</h4>
                <div className="space-y-2">
                  {seoStatus?.nextActions?.map((action: string, index: number) => (
                    <div key={index} className="flex items-center text-sm">
                      <CheckCircle className="w-4 h-4 mr-2 text-green-500" />
                      <span>{action}</span>
                    </div>
                  )) || (
                    <div className="flex items-center text-sm text-gray-400">
                      <Clock className="w-4 h-4 mr-2" />
                      <span>Activate SEO to see tasks</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Social Activities */}
              <div>
                <h4 className="font-semibold text-blue-400 mb-3">Social Media</h4>
                <div className="space-y-2">
                  {socialStatus?.nextActions?.map((action: string, index: number) => (
                    <div key={index} className="flex items-center text-sm">
                      <CheckCircle className="w-4 h-4 mr-2 text-blue-500" />
                      <span>{action}</span>
                    </div>
                  )) || (
                    <div className="flex items-center text-sm text-gray-400">
                      <Clock className="w-4 h-4 mr-2" />
                      <span>Activate social to see tasks</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Performance Targets */}
        <Card className="bg-gray-900 border-gray-700">
          <CardHeader>
            <CardTitle className="flex items-center">
              <Users className="w-5 h-5 mr-2" />
              Performance Targets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">1000</div>
                <div className="text-sm text-gray-400">Target Signups</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">90</div>
                <div className="text-sm text-gray-400">Days Timeline</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">$150</div>
                <div className="text-sm text-gray-400">Monthly Budget</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {marketingStatus?.activeChannels?.length || 0}
                </div>
                <div className="text-sm text-gray-400">Active Channels</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}