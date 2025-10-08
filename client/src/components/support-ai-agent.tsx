import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  Bot, 
  MessageCircle, 
  X, 
  Send, 
  Minimize2, 
  Maximize2,
  HelpCircle,
  Navigation,
  BookOpen,
  CreditCard
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useLocation } from "wouter";

interface SupportMessage {
  id: string;
  type: 'bot' | 'user';
  content: string;
  timestamp: Date;
  suggestions?: string[];
}

const pageContexts = {
  '/': {
    name: 'Home',
    helpTopics: [
      'How do I discover new destinations?',
      'What can the AI travel assistant do?',
      'How do I start planning a trip?'
    ],
    quickHelp: 'Welcome to Tripzi! I can help you discover destinations, plan trips with AI, or navigate any features.',
    detailedResponses: {
      'How do I discover new destinations?': 'Click on any city card to explore attractions, restaurants, and local insights. Use the weather widget to check current conditions, or scroll down to see trending destinations.',
      'What can the AI travel assistant do?': 'Our AI can create detailed itineraries, provide voice assistance, export plans to PDF, send trips via email, and answer travel questions in real-time.',
      'How do I start planning a trip?': 'Visit the AI Assistant page to chat with our travel expert, or go to Destinations to browse cities first. You can also check the Book page for current travel deals.'
    }
  },
  '/destinations': {
    name: 'Destinations',
    helpTopics: [
      'How do I explore a city?',
      'What information is available?',
      'How do I plan activities?'
    ],
    quickHelp: 'Explore amazing destinations! I can help you understand city features, find attractions, or plan your visit.',
    detailedResponses: {
      'How do I explore a city?': 'Click any city card to see detailed information including top attractions, restaurants, weather, and local insights. Each destination shows real-time data from Google Places.',
      'What information is available?': 'For each city you can see: current weather conditions, top-rated attractions with photos and reviews, local restaurants with cuisine types, cultural highlights, and practical travel information.',
      'How do I plan activities?': 'Browse the attractions and restaurants for each city, then use our AI Assistant to create a detailed itinerary. You can also check the Book page for activity bookings.'
    }
  },
  '/book': {
    name: 'Booking',
    helpTopics: [
      'How do I find the best deals?',
      'Which travel partners do you work with?',
      'How do I book flights or hotels?'
    ],
    quickHelp: 'Find amazing travel deals! I can help you navigate booking options and understand our travel partners.',
    detailedResponses: {
      'How do I find the best deals?': 'Browse through the different tabs: Hotels, Flights, Cars, and Activities. Each section shows our trusted travel partners with direct booking links. Check the exclusive deals section at the bottom for limited-time offers.',
      'Which travel partners do you work with?': 'We partner with leading travel providers including Booking.com, Expedia, Skyscanner, Kayak, GetYourGuide, Viator, Klook, and TripAdvisor to ensure you get the best prices and service.',
      'How do I book flights or hotels?': 'Click on any booking option to visit our travel partner\'s site where you can complete your reservation. All our partners offer secure booking and customer support.'
    }
  },
  '/ai-travel-agent': {
    name: 'AI Assistant',
    helpTopics: [
      'How do I use the AI travel expert?',
      'What can the travel companion do?',
      'How do I use voice features?'
    ],
    quickHelp: 'Your AI travel experts are ready! I can help you understand the different AI features and how to use them.',
    detailedResponses: {
      'How do I use the AI travel expert?': 'The Travel Expert creates detailed trip plans. Just describe your destination, dates, and preferences. It can generate day-by-day itineraries, export to PDF, and email your plans.',
      'What can the travel companion do?': 'The Travel Companion provides real-time assistance while traveling. It offers restaurant recommendations, phrase translations, local insights, and answers travel questions on the go.',
      'How do I use voice features?': 'Click the "Start Voice" button to enable speech-to-text input. You can talk to the AI naturally, and it will respond with both text and voice output for hands-free interaction.'
    }
  },
  '/itinerary': {
    name: 'Trips',
    helpTopics: [
      'How do I manage my trips?',
      'How do I import bookings?',
      'How do I share itineraries?'
    ],
    quickHelp: 'Manage your travel bookings and trips! I can help you organize itineraries, import bookings, or share your plans.',
    detailedResponses: {
      'How do I manage my trips?': 'View all your trips in timeline or list format. Click any booking to see details, edit information, or change dates. Use the filter options to find specific trips.',
      'How do I import bookings?': 'Click the "Import Bookings" button to upload confirmation emails, PDFs, or TripIt files. Our system automatically extracts flight, hotel, car, and activity details.',
      'How do I share itineraries?': 'Click the Share button on any trip to copy a public link. Recipients can view your itinerary without needing an account, perfect for traveling with others.'
    }
  },
  '/pricing': {
    name: 'Pricing',
    helpTopics: [
      'What features are included?',
      'How do subscriptions work?',
      'Can I try before purchasing?'
    ],
    quickHelp: 'Explore our subscription plans! I can explain features, pricing, and help you choose the right plan.',
    detailedResponses: {
      'What features are included?': 'Explorer (Free) includes basic AI messages and features. Traveler ($9.99/month) adds voice AI, PDF export, and email delivery. Pro ($19.99/month) includes unlimited everything plus priority support.',
      'How do subscriptions work?': 'Choose monthly billing that starts immediately. You can upgrade, downgrade, or cancel anytime. All features are instantly activated upon subscription.',
      'Can I try before purchasing?': 'Yes! The Explorer plan is completely free and includes core travel planning features. You can upgrade anytime to unlock advanced features like voice AI and unlimited exports.'
    }
  }
};

interface SupportAIAgentProps {
  forceOpen?: boolean;
}

export function SupportAIAgent({ forceOpen = false }: SupportAIAgentProps = {}) {
  const [location] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [isVisible, setIsVisible] = useState(forceOpen);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [currentMessage, setCurrentMessage] = useState('');
  const [showInitialPrompt, setShowInitialPrompt] = useState(true);
  const [userActivity, setUserActivity] = useState({
    timeOnPage: 0,
    scrollDepth: 0,
    clickCount: 0,
    lastActivity: Date.now()
  });

  const currentContext = pageContexts[location as keyof typeof pageContexts] || pageContexts['/'];

  // Track user activity
  useEffect(() => {
    const timer = setInterval(() => {
      setUserActivity(prev => ({
        ...prev,
        timeOnPage: prev.timeOnPage + 1
      }));
    }, 1000);

    const handleScroll = () => {
      const scrollPercent = (window.scrollY / (document.documentElement.scrollHeight - window.innerHeight)) * 100;
      setUserActivity(prev => ({
        ...prev,
        scrollDepth: Math.max(prev.scrollDepth, scrollPercent),
        lastActivity: Date.now()
      }));
    };

    const handleClick = () => {
      setUserActivity(prev => ({
        ...prev,
        clickCount: prev.clickCount + 1,
        lastActivity: Date.now()
      }));
    };

    window.addEventListener('scroll', handleScroll);
    window.addEventListener('click', handleClick);

    return () => {
      clearInterval(timer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('click', handleClick);
    };
  }, []);

  // Auto-suggest help after user activity
  useEffect(() => {
    if (!isVisible && userActivity.timeOnPage > 30 && userActivity.scrollDepth > 50) {
      setShowInitialPrompt(true);
    }
  }, [userActivity, isVisible]);

  const handleQuestionClick = (question: string) => {
    const responses = currentContext.detailedResponses;
    const detailedResponse = responses && question in responses ? responses[question as keyof typeof responses] : null;
    if (detailedResponse) {
      const newMessage: SupportMessage = {
        id: Date.now().toString(),
        type: 'bot',
        content: detailedResponse,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, newMessage]);
    }
  };

  const handleSendMessage = () => {
    if (!currentMessage.trim()) return;

    const userMsg: SupportMessage = {
      id: Date.now().toString(),
      type: 'user',
      content: currentMessage,
      timestamp: new Date()
    };

    // Generate contextual AI response
    const botResponse = generateAIResponse(currentMessage, location);
    const botMsg: SupportMessage = {
      id: (Date.now() + 1).toString(),
      type: 'bot',
      content: botResponse,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg, botMsg]);
    setCurrentMessage('');
  };

  const generateAIResponse = (message: string, currentPage: string): string => {
    const pageName = currentContext.name;
    const msg = message.toLowerCase();
    
    // Page-specific intelligent responses
    if (msg.includes('help') || msg.includes('how')) {
      return `I'm your Tripzi assistant! On the ${pageName} page, ${currentContext.quickHelp.toLowerCase()} What specific feature would you like help with?`;
    }
    
    if (msg.includes('book') || msg.includes('reservation')) {
      return `For booking travel, visit our Book page where we partner with trusted providers like Booking.com, Expedia, and Skyscanner. You can compare prices across hotels, flights, cars, and activities. Need help finding specific deals?`;
    }
    
    if (msg.includes('ai') || msg.includes('plan')) {
      return `Our AI Assistant can create detailed travel itineraries! Visit the AI Assistant page and describe your destination and preferences. The AI can generate day-by-day plans, export to PDF, and even email your itinerary. Want me to guide you there?`;
    }
    
    if (msg.includes('price') || msg.includes('cost') || msg.includes('subscription')) {
      return `We offer 3 plans: Explorer (Free), Traveler ($9.99/month), and Pro ($19.99/month). Each adds more AI features, voice capabilities, and export options. The free plan includes core travel planning features. Want details about upgrading?`;
    }
    
    if (msg.includes('travel partner') || msg.includes('affiliate')) {
      return `We work with top travel partners including Booking.com, Expedia, Skyscanner, Kayak, GetYourGuide, Viator, Klook, and TripAdvisor. These partnerships let us offer you the best prices and secure booking experiences.`;
    }
    
    // Default contextual response
    return `I'm here to help with Tripzi! Currently on the ${pageName} page, ${currentContext.quickHelp.toLowerCase()} Feel free to ask about any features or let me know what you're trying to accomplish.`;
  };

  // Minimized floating button
  if (!isVisible) {
    return (
      <div className={`fixed bottom-96 right-6 z-50 transition-all duration-300 ${showInitialPrompt ? 'animate-pulse' : ''}`}>
        <Button
          onClick={() => setIsVisible(true)}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-full p-4 shadow-lg hover:shadow-xl transition-all duration-300 hover:scale-110"
          size="lg"
        >
          <MessageCircle className="h-6 w-6" />
          {showInitialPrompt && (
            <Badge className="absolute -top-2 -right-2 bg-red-500 text-white text-xs px-2 py-1 rounded-full animate-bounce">
              Help?
            </Badge>
          )}
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-40 right-4 z-50 w-80 sm:w-96 max-w-[calc(100vw-2rem)] transition-all duration-300">
      <Card className="bg-gradient-to-br from-slate-900/95 to-blue-900/95 backdrop-blur-lg border border-blue-500/30 shadow-2xl">
        <div className="flex items-center justify-between p-4 border-b border-blue-500/20">
          <div className="flex items-center space-x-2">
            <div className="p-2 bg-gradient-to-r from-blue-500 to-purple-600 rounded-full">
              <Bot className="h-5 w-5 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-white">Tripzi Assistant</h3>
              <p className="text-xs text-blue-200">Your AI Travel Assistant</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsMinimized(!isMinimized)}
              className="text-gray-400 hover:text-white"
            >
              {isMinimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setIsVisible(false)}
              className="text-gray-400 hover:text-white"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {!isMinimized && (
          <CardContent className="p-4 space-y-4">
            {/* Current Page Context */}
            <div className="bg-blue-900/30 rounded-lg p-3 border border-blue-500/20">
              <div className="flex items-center space-x-2 mb-2">
                <Navigation className="h-4 w-4 text-blue-400" />
                <span className="text-sm font-semibold text-white">{currentContext.name} Page</span>
              </div>
              <p className="text-xs text-blue-200">{currentContext.quickHelp}</p>
            </div>

            {/* Quick Help Topics */}
            <div className="space-y-2">
              <p className="text-sm font-semibold text-white flex items-center">
                <HelpCircle className="h-4 w-4 mr-2 text-purple-400" />
                Quick Help
              </p>
              <div className="grid gap-2">
                {currentContext.helpTopics.map((topic, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    onClick={() => handleQuestionClick(topic)}
                    className="text-left justify-start text-xs bg-slate-800/50 border-slate-600 text-white hover:bg-slate-700/50 hover:border-blue-400 transition-colors"
                  >
                    {topic}
                  </Button>
                ))}
              </div>
            </div>

            {/* Messages */}
            {messages.length > 0 && (
              <div className="max-h-48 overflow-y-auto space-y-2 bg-slate-900/30 rounded-lg p-3">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-2 rounded-lg text-sm ${
                      msg.type === 'user'
                        ? 'bg-blue-600 text-white ml-4'
                        : 'bg-slate-700 text-gray-200 mr-4'
                    }`}
                  >
                    {msg.content}
                  </div>
                ))}
              </div>
            )}

            {/* Message Input */}
            <div className="flex space-x-2">
              <input
                type="text"
                value={currentMessage}
                onChange={(e) => setCurrentMessage(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Ask me anything about Tripzi..."
                className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-400 focus:outline-none focus:border-blue-400"
              />
              <Button
                onClick={handleSendMessage}
                size="sm"
                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>

            {/* User Activity Insights */}
            {userActivity.timeOnPage > 60 && (
              <div className="text-xs text-gray-400 flex items-center justify-between bg-slate-900/30 rounded p-2">
                <span>Time on page: {Math.floor(userActivity.timeOnPage / 60)}m</span>
                <span>Need help finding something?</span>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}