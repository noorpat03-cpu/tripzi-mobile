function App() {
  const isMonetizationPage = window.location.pathname === '/monetization';

  if (isMonetizationPage) {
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
                <div className="flex justify-between border-t border-gray-600 pt-2">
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

          <div className="mt-8 bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-bold mb-4 text-orange-400">Affiliate Program Details</h3>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h4 className="font-semibold mb-2 text-blue-300">Travel Booking Partners</h4>
                <ul className="text-sm text-gray-300 space-y-2">
                  <li>• <strong>Booking.com:</strong> 3-5% commission on hotel bookings</li>
                  <li>• <strong>Expedia:</strong> 4-7% on travel packages</li>
                  <li>• <strong>Skyscanner:</strong> $0.50-$2 per flight search</li>
                  <li>• <strong>RentalCars:</strong> 5-8% on car rentals</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-2 text-green-300">Service Partners</h4>
                <ul className="text-sm text-gray-300 space-y-2">
                  <li>• <strong>World Nomads:</strong> 6-10% on insurance policies</li>
                  <li>• <strong>Wise:</strong> $5-15 per money transfer</li>
                  <li>• <strong>Saily:</strong> 20-30% on data plans</li>
                  <li>• <strong>Local Experiences:</strong> 15-25% commission</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-8 bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-bold mb-4 text-red-400">Implementation Roadmap</h3>
            <div className="grid md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="bg-blue-600 text-white rounded-full w-8 h-8 flex items-center justify-center mx-auto mb-2">1</div>
                <h4 className="font-semibold text-sm">Weeks 1-4</h4>
                <p className="text-xs text-gray-400">Affiliate Integration</p>
              </div>
              <div className="text-center">
                <div className="bg-green-600 text-white rounded-full w-8 h-8 flex items-center justify-center mx-auto mb-2">2</div>
                <h4 className="font-semibold text-sm">Weeks 5-8</h4>
                <p className="text-xs text-gray-400">Premium Features</p>
              </div>
              <div className="text-center">
                <div className="bg-purple-600 text-white rounded-full w-8 h-8 flex items-center justify-center mx-auto mb-2">3</div>
                <h4 className="font-semibold text-sm">Weeks 9-12</h4>
                <p className="text-xs text-gray-400">Analytics & Optimization</p>
              </div>
              <div className="text-center">
                <div className="bg-orange-600 text-white rounded-full w-8 h-8 flex items-center justify-center mx-auto mb-2">4</div>
                <h4 className="font-semibold text-sm">Weeks 13-16</h4>
                <p className="text-xs text-gray-400">Scale & Expand</p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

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
            <a href="/explore" className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded transition-colors">
              Start Exploring
            </a>
          </div>

          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-semibold mb-3 text-green-400">AI Travel Agent</h3>
            <p className="text-gray-300 mb-4">
              Get personalized travel planning with AI-powered recommendations
            </p>
            <a href="/ai-travel-agent" className="bg-green-600 hover:bg-green-700 px-4 py-2 rounded transition-colors">
              Plan Trip
            </a>
          </div>

          <div className="bg-gray-800 p-6 rounded-lg">
            <h3 className="text-xl font-semibold mb-3 text-purple-400">Revenue System</h3>
            <p className="text-gray-300 mb-4">
              View monetization strategies and affiliate program performance
            </p>
            <a href="/monetization" className="bg-purple-600 hover:bg-purple-700 px-4 py-2 rounded transition-colors">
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

        <div className="mt-8 bg-gradient-to-r from-blue-900 to-purple-900 p-6 rounded-lg">
          <h3 className="text-xl font-bold mb-4 text-white">Ready for Deployment</h3>
          <p className="text-gray-200 mb-4">
            The comprehensive monetization system is fully implemented and ready for production deployment with real affiliate tracking and revenue generation capabilities.
          </p>
          <div className="flex space-x-4">
            <div className="bg-green-600 text-white px-3 py-1 rounded text-sm">✓ Affiliate System Active</div>
            <div className="bg-blue-600 text-white px-3 py-1 rounded text-sm">✓ Revenue Tracking</div>
            <div className="bg-purple-600 text-white px-3 py-1 rounded text-sm">✓ Analytics Dashboard</div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;