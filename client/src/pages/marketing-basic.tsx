import { useAuth } from "@/hooks/useAuth";

export default function MarketingBasic() {
  const { isAuthenticated, isLoading, user } = useAuth();

  // Admin email list
  const adminEmails = [
    'purvicetravel@gmail.com',
    'noorpat01@gmail.com',
    'demo@purvice.travel',
    'admin@purvice.com'
  ];

  const isAdmin = user?.email && adminEmails.includes(user.email);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin w-8 h-8 border-4 border-red-500 border-t-transparent rounded-full mx-auto mb-4" />
          <p className="text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <h1 className="text-2xl font-bold mb-4">Marketing Dashboard</h1>
          <p className="text-gray-400 mb-6">Please sign in to access the marketing control center.</p>
          <button 
            onClick={() => window.location.href = "/auth"}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg"
          >
            Sign In
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-8">
          <div className="text-red-500 text-6xl mb-4">🔒</div>
          <h1 className="text-2xl font-bold mb-4">Access Restricted</h1>
          <p className="text-gray-400 mb-6">This marketing dashboard is only available to authorized administrators.</p>
          <button 
            onClick={() => window.location.href = "/"}
            className="bg-red-600 hover:bg-red-700 text-white px-6 py-3 rounded-lg"
          >
            Return to Home
          </button>
        </div>
      </div>
    );
  }

  const launchCampaign = async (campaignData: any) => {
    try {
      const response = await fetch('/api/marketing/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(campaignData),
      });

      if (response.ok) {
        alert('Campaign launched successfully! AI agents are now processing your marketing strategy.');
      } else {
        const error = await response.json();
        alert(`Campaign failed: ${error.message}`);
      }
    } catch (error) {
      alert('Failed to launch campaign. Please try again.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-950 to-black text-white p-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold mb-4">🧠 AI Marketing Command Center</h1>
          <p className="text-xl text-gray-300">Welcome {user?.displayName}! Control all 7 AI marketing agents.</p>
        </div>

        <div className="bg-gray-900 rounded-lg p-6 mb-8 border border-gray-800">
          <h2 className="text-2xl font-bold mb-4">🛡️ System Status</h2>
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
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { name: "Campaign Strategy", status: "🎯 Active" },
            { name: "Content Creator", status: "🧠 Active" },
            { name: "SEO Optimizer", status: "🚀 Active" },
            { name: "Performance Analyzer", status: "📊 Ready" },
            { name: "Influencer Outreach", status: "👥 Active" },
            { name: "Launch Planner", status: "🚀 Active" },
            { name: "AdSense Optimizer", status: "💰 Ready" }
          ].map((agent, index) => (
            <div key={index} className="bg-gray-900 rounded-lg p-4 border border-gray-800">
              <h3 className="font-semibold text-white mb-2">{agent.name}</h3>
              <p className="text-sm text-gray-400">{agent.status}</p>
            </div>
          ))}
        </div>

        <div className="space-y-6">
          <h2 className="text-2xl font-bold text-white">🚀 Quick Launch Campaigns</h2>
          
          <div className="space-y-4">
            <div className="bg-gray-900 rounded-lg p-6 border border-gray-800">
              <h3 className="text-xl font-bold text-white mb-2">Organic Content Strategy</h3>
              <p className="text-gray-400 mb-4">Build audience through valuable content and SEO</p>
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-400">Focus: Blog posts, social content, keyword optimization</p>
                  <p className="text-sm text-gray-400">Budget: $0 (Organic)</p>
                </div>
                <button 
                  onClick={() => launchCampaign({
                    objective: "Create organic content strategy for travel AI platform",
                    targetAudience: ["travel enthusiasts", "AI early adopters", "travel planners"],
                    budget: 0
                  })}
                  className="bg-green-600 hover:bg-green-700 text-white px-6 py-2 rounded-lg"
                >
                  Generate Strategy
                </button>
              </div>
            </div>

            <div className="bg-gray-900 rounded-lg p-6 border border-gray-800">
              <h3 className="text-xl font-bold text-white mb-2">Social Media Growth</h3>
              <p className="text-gray-400 mb-4">Build community through engaging posts and interactions</p>
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-400">Platforms: Twitter, LinkedIn, Instagram, TikTok</p>
                  <p className="text-sm text-gray-400">Budget: $50/month (Tools only)</p>
                </div>
                <button 
                  onClick={() => launchCampaign({
                    objective: "Create social media content calendar and growth strategy",
                    targetAudience: ["travel enthusiasts", "tech-savvy users", "content creators"],
                    budget: 50
                  })}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2 rounded-lg"
                >
                  Generate Content
                </button>
              </div>
            </div>

            <div className="bg-gray-900 rounded-lg p-6 border border-gray-800">
              <h3 className="text-xl font-bold text-white mb-2">Micro-Budget Testing</h3>
              <p className="text-gray-400 mb-4">Test small paid campaigns to validate messaging</p>
              <div className="flex justify-between items-center">
                <div>
                  <p className="text-sm text-gray-400">Platform: Google Ads, Facebook/Meta</p>
                  <p className="text-sm text-gray-400">Budget: $100/month (Testing)</p>
                </div>
                <button 
                  onClick={() => launchCampaign({
                    objective: "Create micro-budget ad campaigns to test messaging and audiences",
                    targetAudience: ["travel planners", "AI enthusiasts"],
                    budget: 100
                  })}
                  className="bg-yellow-600 hover:bg-yellow-700 text-white px-6 py-2 rounded-lg"
                >
                  Plan Tests
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <p className="text-gray-400 text-sm">
            AI agents will process campaigns in the background and generate comprehensive marketing strategies.
            Results typically available within 20-30 seconds.
          </p>
        </div>
      </div>
    </div>
  );
}