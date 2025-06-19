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
    helpTopics: ['Getting started', 'How to plan trips', 'AI features'],
    quickHelp: 'Welcome to Purvice! Need help exploring destinations or planning your next adventure?'
  },
  '/destinations': {
    name: 'Destinations',
    helpTopics: ['Finding destinations', 'Viewing details', 'Weather info'],
    quickHelp: 'Browse amazing destinations! Click any city to see attractions, restaurants, and local insights.'
  },
  '/book': {
    name: 'Booking',
    helpTopics: ['How to book', 'Best deals', 'Affiliate partners'],
    quickHelp: 'Find the best travel deals! Compare prices across hotels, flights, cars, and activities.'
  },
  '/ai-travel-agent': {
    name: 'AI Assistant',
    helpTopics: ['Chat with AI', 'Voice features', 'PDF export'],
    quickHelp: 'Your AI travel expert is ready! Ask about destinations, get itineraries, or use voice features.'
  },
  '/itinerary': {
    name: 'Trips',
    helpTopics: ['Managing trips', 'Import bookings', 'Sharing itineraries'],
    quickHelp: 'Organize your travel plans! Import bookings from emails or create custom itineraries.'
  },
  '/pricing': {
    name: 'Pricing',
    helpTopics: ['Plan features', 'Subscription benefits', 'Upgrading'],
    quickHelp: 'Choose your perfect plan! Compare features and unlock advanced AI capabilities.'
  }
};

export function SupportAIAgent() {
  const [location] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [isVisible, setIsVisible] = useState(false);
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

  // Monitor user activity
  useEffect(() => {
    let activityTimer: NodeJS.Timeout;
    let promptTimer: NodeJS.Timeout;

    const updateActivity = () => {
      setUserActivity(prev => ({
        ...prev,
        lastActivity: Date.now(),
        clickCount: prev.clickCount + 1
      }));
    };

    const handleScroll = () => {
      const scrollPercent = (window.scrollY / (document.body.scrollHeight - window.innerHeight)) * 100;
      setUserActivity(prev => ({
        ...prev,
        scrollDepth: Math.max(prev.scrollDepth, scrollPercent)
      }));
    };

    // Time tracking
    const startTime = Date.now();
    activityTimer = setInterval(() => {
      setUserActivity(prev => ({
        ...prev,
        timeOnPage: Date.now() - startTime
      }));
    }, 1000);

    // Show help prompt after 15 seconds of inactivity
    promptTimer = setTimeout(() => {
      if (showInitialPrompt && !isVisible) {
        setIsVisible(true);
        addBotMessage(
          `Hi! I'm your Purvice assistant. ${currentContext.quickHelp}`,
          currentContext.helpTopics
        );
      }
    }, 15000);

    document.addEventListener('click', updateActivity);
    window.addEventListener('scroll', handleScroll);

    return () => {
      clearInterval(activityTimer);
      clearTimeout(promptTimer);
      document.removeEventListener('click', updateActivity);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [location, showInitialPrompt, isVisible]);

  const addBotMessage = (content: string, suggestions?: string[]) => {
    const message: SupportMessage = {
      id: Date.now().toString(),
      type: 'bot',
      content,
      timestamp: new Date(),
      suggestions
    };
    setMessages(prev => [...prev, message]);
  };

  const addUserMessage = (content: string) => {
    const message: SupportMessage = {
      id: Date.now().toString(),
      type: 'user',
      content,
      timestamp: new Date()
    };
    setMessages(prev => [...prev, message]);
    
    // Generate AI response based on user input
    setTimeout(() => {
      const response = generateAIResponse(content);
      addBotMessage(response.content, response.suggestions);
    }, 1000);
  };

  const generateAIResponse = (userInput: string): { content: string; suggestions?: string[] } => {
    const input = userInput.toLowerCase();
    
    // Navigation help
    if (input.includes('where') || input.includes('find') || input.includes('navigate')) {
      return {
        content: "I can help you navigate Purvice! Here's what you can do:",
        suggestions: [
          "Explore destinations",
          "Book travel deals", 
          "Chat with AI agent",
          "View your trips"
        ]
      };
    }
    
    // Booking help
    if (input.includes('book') || input.includes('hotel') || input.includes('flight')) {
      return {
        content: "For booking, visit our Book page! We partner with top travel sites to get you the best deals on hotels, flights, cars, and activities.",
        suggestions: [
          "View booking options",
          "Compare prices",
          "See affiliate partners"
        ]
      };
    }
    
    // AI features
    if (input.includes('ai') || input.includes('plan') || input.includes('itinerary')) {
      return {
        content: "Our AI Travel Agent can create personalized itineraries, answer travel questions, and even speak with you! Try the voice features too.",
        suggestions: [
          "Start AI chat",
          "Create travel plan",
          "Try voice features"
        ]
      };
    }
    
    // Account/pricing
    if (input.includes('account') || input.includes('pricing') || input.includes('upgrade')) {
      return {
        content: "We have three plans: Explorer (free), Traveler ($9.99), and Pro ($19.99). Each unlocks more AI features and capabilities.",
        suggestions: [
          "View pricing plans",
          "Sign up for account",
          "Upgrade subscription"
        ]
      };
    }
    
    // General help
    return {
      content: `I'm here to help with Purvice! Since you're on the ${currentContext.name} page, here are some relevant topics:`,
      suggestions: currentContext.helpTopics
    };
  };

  const handleSendMessage = () => {
    if (!currentMessage.trim()) return;
    
    addUserMessage(currentMessage);
    setCurrentMessage('');
    setShowInitialPrompt(false);
  };

  const handleSuggestionClick = (suggestion: string) => {
    addUserMessage(suggestion);
    setShowInitialPrompt(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {isMinimized ? (
        <Button
          onClick={() => setIsMinimized(false)}
          className="bg-blue-600 hover:bg-blue-700 text-white rounded-full p-3 shadow-lg"
        >
          <MessageCircle className="h-6 w-6" />
          <Badge className="absolute -top-2 -right-2 bg-red-500 text-white px-1 py-0 text-xs">
            AI
          </Badge>
        </Button>
      ) : (
        <Card className="w-80 max-h-96 bg-white/95 backdrop-blur-sm border shadow-xl">
          <div className="flex items-center justify-between p-3 border-b bg-blue-600 text-white rounded-t-lg">
            <div className="flex items-center space-x-2">
              <Bot className="h-5 w-5" />
              <span className="font-semibold">Purvice Assistant</span>
              <Badge variant="secondary" className="bg-green-100 text-green-800 text-xs">
                Online
              </Badge>
            </div>
            <div className="flex space-x-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsMinimized(true)}
                className="text-white hover:bg-blue-700 p-1"
              >
                <Minimize2 className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsVisible(false)}
                className="text-white hover:bg-blue-700 p-1"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>
          
          <CardContent className="p-0">
            <div className="h-64 overflow-y-auto p-3 space-y-3">
              {messages.length === 0 && (
                <div className="text-center py-4">
                  <HelpCircle className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                  <p className="text-sm text-gray-600">How can I help you today?</p>
                </div>
              )}
              
              {messages.map((message) => (
                <div key={message.id}>
                  <div className={`flex ${message.type === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`max-w-xs p-2 rounded-lg text-sm ${
                      message.type === 'user' 
                        ? 'bg-blue-600 text-white' 
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                      {message.content}
                    </div>
                  </div>
                  
                  {message.suggestions && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {message.suggestions.map((suggestion, idx) => (
                        <Button
                          key={idx}
                          variant="outline"
                          size="sm"
                          onClick={() => handleSuggestionClick(suggestion)}
                          className="text-xs px-2 py-1 h-auto"
                        >
                          {suggestion}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
            
            <div className="p-3 border-t">
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={currentMessage}
                  onChange={(e) => setCurrentMessage(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                  placeholder="Ask me anything..."
                  className="flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <Button
                  onClick={handleSendMessage}
                  size="sm"
                  className="bg-blue-600 hover:bg-blue-700 px-3"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}