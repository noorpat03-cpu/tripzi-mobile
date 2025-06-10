import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";

function SimpleHome() {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="bg-gray-800 p-4">
        <div className="container mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-400">Purvice Travel</h1>
          <nav className="space-x-4">
            <a href="/explore" className="hover:text-blue-400">Explore</a>
            <a href="/ai-travel-agent" className="hover:text-blue-400">AI Agent</a>
            <a href="/monetization" className="hover:text-blue-400">Revenue</a>
          </nav>
        </div>
      </header>
      
      <main className="container mx-auto p-8">
        <div className="text-center mb-12">
          <h2 className="text-4xl font-bold mb-4">AI-Powered Travel Companion</h2>
          <p className="text-xl text-gray-300 mb-8">
            Discover destinations, plan trips, and book travel with intelligent recommendations
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-semibold mb-3 text-blue-400">Explore Cities</h3>
            <p className="text-gray-300 mb-4">
              Discover 80+ global destinations with detailed insights and recommendations
            </p>
            <a href="/explore" className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded">
              Start Exploring
            </a>
          </div>

          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-semibold mb-3 text-green-400">AI Travel Agent</h3>
            <p className="text-gray-300 mb-4">
              Get personalized travel planning with AI-powered recommendations
            </p>
            <a href="/ai-travel-agent" className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded">
              Plan Trip
            </a>
          </div>

          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-semibold mb-3 text-purple-400">Revenue System</h3>
            <p className="text-gray-300 mb-4">
              View monetization strategies and affiliate program performance
            </p>
            <a href="/monetization" className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded">
              View Analytics
            </a>
          </div>
        </div>

        <div className="mt-12 bg-gray-800 p-6 rounded-lg">
          <h3 className="text-2xl font-bold mb-4 text-yellow-400">Monetization System Status</h3>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold mb-2">Active Affiliate Programs:</h4>
              <ul className="text-sm text-gray-300 space-y-1">
                <li>✓ Booking.com - Hotels & Accommodations</li>
                <li>✓ Expedia - Travel Packages</li>
                <li>✓ Skyscanner - Flight Search</li>
                <li>✓ RentalCars - Vehicle Rentals</li>
                <li>✓ World Nomads - Travel Insurance</li>
                <li>✓ Wise - Currency Exchange</li>
                <li>✓ Saily - International Data Plans</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Revenue Tracking:</h4>
              <ul className="text-sm text-gray-300 space-y-1">
                <li>• Total Tracked Revenue: $708</li>
                <li>• Active Conversions: 2</li>
                <li>• Average Commission: 3-8%</li>
                <li>• Projected Annual: $36K-300K</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function SimpleMonetization() {
  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="bg-gray-800 p-4">
        <div className="container mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold text-blue-400">Purvice Travel</h1>
          <a href="/" className="hover:text-blue-400">← Home</a>
        </div>
      </header>
      
      <main className="container mx-auto p-8">
        <h2 className="text-3xl font-bold mb-8">Comprehensive Monetization Strategy</h2>
        
        <div className="grid lg:grid-cols-2 gap-8">
          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-bold mb-4 text-green-400">Revenue Performance</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span>Booking.com</span>
                <span className="text-green-400">$600</span>
              </div>
              <div className="flex justify-between">
                <span>Expedia</span>
                <span className="text-green-400">$108</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="font-semibold">Total Revenue</span>
                <span className="text-green-400 font-bold">$708</span>
              </div>
            </div>
          </div>

          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-bold mb-4 text-blue-400">Growth Projections</h3>
            <div className="space-y-3">
              <div className="flex justify-between">
                <span>Conservative Annual</span>
                <span className="text-blue-400">$36K</span>
              </div>
              <div className="flex justify-between">
                <span>Optimistic Annual</span>
                <span className="text-blue-400">$300K</span>
              </div>
              <div className="flex justify-between">
                <span>Premium Monthly</span>
                <span className="text-blue-400">$150K-500K</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 bg-gray-800 p-6 rounded-lg">
          <h3 className="text-xl font-bold mb-4 text-purple-400">Premium Features</h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div>
              <h4 className="font-semibold mb-2">Plus Tier ($29/mo)</h4>
              <ul className="text-sm text-gray-300 space-y-1">
                <li>• Advanced AI recommendations</li>
                <li>• Premium destination insights</li>
                <li>• Priority customer support</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Business Tier ($99/mo)</h4>
              <ul className="text-sm text-gray-300 space-y-1">
                <li>• Corporate travel management</li>
                <li>• Team collaboration tools</li>
                <li>• Advanced analytics dashboard</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-2">Concierge Tier ($299/mo)</h4>
              <ul className="text-sm text-gray-300 space-y-1">
                <li>• Personal travel concierge</li>
                <li>• Custom itinerary creation</li>
                <li>• 24/7 travel support</li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={SimpleHome} />
      <Route path="/monetization" component={SimpleMonetization} />
      <Route component={SimpleHome} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router />
    </QueryClientProvider>
  );
}

export default App;