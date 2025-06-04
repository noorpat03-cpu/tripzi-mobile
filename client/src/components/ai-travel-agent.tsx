import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  Bot, 
  User, 
  Send, 
  Sparkles, 
  Globe, 
  MessageSquare, 
  RefreshCw,
  Plane,
  Calendar,
  MapPin,
  DollarSign,
  ArrowLeft,
  Home,
  Mic,
  MicOff,
  Volume2,
  VolumeX
} from "lucide-react";
import { Link } from "wouter";
import { apiRequest } from "@/lib/queryClient";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface TravelPlan {
  overview: string;
  itinerary: Array<{
    day: number;
    title: string;
    activities: Array<{
      time: string;
      activity: string;
      location: string;
      cost: string;
      description: string;
    }>;
  }>;
  recommendations: {
    restaurants: string[];
    accommodations: string[];
    transportation: string[];
    budgetBreakdown: string;
  };
  localTips: string[];
}

export default function AITravelAgent() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [selectedLanguage, setSelectedLanguage] = useState("English");
  const [isStarted, setIsStarted] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<TravelPlan | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const languages = [
    "English", "Spanish", "French", "German", "Italian", 
    "Portuguese", "Japanese", "Chinese", "Korean", "Arabic", "Hindi", "Russian"
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        setSpeechSupported(true);
        recognitionRef.current = new SpeechRecognition();
        recognitionRef.current.continuous = false;
        recognitionRef.current.interimResults = false;
        
        recognitionRef.current.onstart = () => {
          setIsListening(true);
        };
        
        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInput(transcript);
          setIsListening(false);
        };
        
        recognitionRef.current.onerror = () => {
          setIsListening(false);
        };
        
        recognitionRef.current.onend = () => {
          setIsListening(false);
        };
      }
    }
  }, []);

  const speakMessage = (text: string) => {
    if ('speechSynthesis' in window && !isSpeaking) {
      // Cancel any ongoing speech
      window.speechSynthesis.cancel();
      
      // Clean text for better speech
      const cleanText = text.replace(/\*\*/g, '').replace(/[•\-]/g, '');
      
      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 0.8;
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      
      window.speechSynthesis.speak(utterance);
    }
  };

  const startListening = () => {
    if (recognitionRef.current && speechSupported) {
      recognitionRef.current.start();
    }
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const startConversationMutation = useMutation({
    mutationFn: async (language: string) => {
      const response = await apiRequest("POST", "/api/travel-agent/start", { language });
      return response.json();
    },
    onSuccess: (data: any) => {
      const message = data.message || 'Hello! I\'m ready to help you plan your trip.';
      setMessages([{
        role: 'assistant',
        content: message,
        timestamp: new Date()
      }]);
      setIsStarted(true);
      speakMessage(message);
    },
    onError: (error: any) => {
      console.error('Failed to start conversation:', error);
      setMessages([{
        role: 'assistant',
        content: 'I apologize, but I need an Anthropic API key to assist with travel planning. Please configure the API key to enable AI-powered travel assistance.',
        timestamp: new Date()
      }]);
    }
  });

  const chatMutation = useMutation({
    mutationFn: async ({ message, language }: { message: string; language: string }) => {
      const response = await apiRequest("POST", "/api/travel-agent/chat", { message, language });
      return response.json();
    },
    onSuccess: (data: any) => {
      const message = data.message || 'I received your message and am processing it.';
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: message,
        timestamp: new Date()
      }]);
      speakMessage(message);
    },
    onError: (error: any) => {
      console.error('Failed to send message:', error);
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: 'I apologize, but I encountered an error. Please try again or check if the API key is properly configured.',
        timestamp: new Date()
      }]);
    }
  });

  const resetMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/travel-agent/reset"),
    onSuccess: () => {
      setMessages([]);
      setIsStarted(false);
      setGeneratedPlan(null);
    }
  });

  const handleStartConversation = () => {
    startConversationMutation.mutate(selectedLanguage);
  };

  const handleSendMessage = () => {
    if (!input.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content: input,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    chatMutation.mutate({ message: input, language: selectedLanguage });
    setInput("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleReset = () => {
    resetMutation.mutate();
  };

  const formatMessage = (content: string) => {
    // Simple formatting for better readability
    const lines = content.split('\n');
    return lines.map((line, index) => {
      if (line.startsWith('**') && line.endsWith('**')) {
        return <div key={index} className="font-bold text-white mt-2 mb-1">{line.slice(2, -2)}</div>;
      }
      if (line.startsWith('- ') || line.startsWith('• ')) {
        return <div key={index} className="ml-4 text-gray-200">• {line.slice(2)}</div>;
      }
      if (line.match(/^\d+\./)) {
        return <div key={index} className="ml-4 text-gray-200 mt-1">{line}</div>;
      }
      if (line.trim() === '') {
        return <div key={index} className="h-2"></div>;
      }
      return <div key={index} className="text-gray-200">{line}</div>;
    });
  };

  return (
    <div className="min-h-screen bg-netflix-black">
      {/* Navigation Header */}
      <header className="bg-netflix-gray/95 backdrop-blur-sm shadow-lg sticky top-0 z-50 border-b border-gray-800">
        <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <Button variant="ghost" className="text-white hover:text-yellow-400">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </Link>
            <div className="flex items-center space-x-2">
              <Bot className="h-8 w-8 text-yellow-400" />
              <h1 className="text-xl font-bold text-white">AI Travel Expert</h1>
            </div>
          </div>
          <Link href="/">
            <Button variant="outline" className="border-gray-600 text-white hover:bg-gray-800">
              <Home className="h-4 w-4 mr-2" />
              Home
            </Button>
          </Link>
        </nav>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-4">
              <Bot className="h-12 w-12 text-yellow-400 mr-3" />
              <h1 className="text-4xl font-bold text-white">AI Travel Expert</h1>
              <Sparkles className="h-8 w-8 text-yellow-400 ml-3" />
            </div>
            <p className="text-gray-400 text-lg">
              Get personalized travel recommendations and detailed itineraries powered by advanced AI
            </p>
          </div>

          {/* Language Selection and Controls */}
          <div className="flex flex-wrap items-center justify-between mb-6 gap-4">
            <div className="flex items-center gap-4">
              <Globe className="h-5 w-5 text-yellow-400" />
              <Select value={selectedLanguage} onValueChange={setSelectedLanguage} disabled={isStarted}>
                <SelectTrigger className="w-48 bg-card border-gray-600">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  {languages.map((lang) => (
                    <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="flex gap-2">
              {isStarted && (
                <Button 
                  onClick={handleReset}
                  variant="outline"
                  className="border-gray-600 text-white hover:bg-gray-800"
                  disabled={resetMutation.isPending}
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  New Conversation
                </Button>
              )}
            </div>
          </div>

          {/* Chat Interface */}
          <Card className="bg-card border-gray-600 mb-6">
            <CardHeader>
              <CardTitle className="text-white flex items-center">
                <MessageSquare className="h-5 w-5 mr-2 text-yellow-400" />
                Travel Planning Assistant
                <Badge variant="outline" className="ml-auto border-yellow-400 text-yellow-400">
                  AI-Powered
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {!isStarted ? (
                <div className="text-center py-12">
                  <Plane className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-white mb-2">Start Your Travel Planning Journey</h3>
                  <p className="text-gray-400 mb-6">
                    I'll help you create the perfect travel itinerary by asking about your preferences, 
                    budget, interests, and travel style.
                  </p>
                  <Button 
                    onClick={handleStartConversation}
                    className="bg-red-600 hover:bg-red-700 text-white"
                    disabled={startConversationMutation.isPending}
                  >
                    {startConversationMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Bot className="h-4 w-4 mr-2" />
                    )}
                    Start Planning
                  </Button>
                </div>
              ) : (
                <>
                  {/* Messages */}
                  <div className="h-96 overflow-y-auto mb-4 space-y-4 pr-2">
                    {messages.map((message, index) => (
                      <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-3xl ${message.role === 'user' ? 'bg-red-600' : 'bg-gray-700'} rounded-lg p-4`}>
                          <div className="flex items-start space-x-3">
                            {message.role === 'assistant' ? (
                              <Bot className="h-6 w-6 text-yellow-400 flex-shrink-0 mt-1" />
                            ) : (
                              <User className="h-6 w-6 text-white flex-shrink-0 mt-1" />
                            )}
                            <div className="flex-1">
                              <div className="text-white text-sm leading-relaxed">
                                {message.role === 'assistant' ? formatMessage(message.content) : message.content}
                              </div>
                              <div className="text-xs text-gray-400 mt-2">
                                {message.timestamp.toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    {(startConversationMutation.isPending || chatMutation.isPending) && (
                      <div className="flex justify-start">
                        <div className="bg-gray-700 rounded-lg p-4">
                          <div className="flex items-center space-x-3">
                            <Bot className="h-6 w-6 text-yellow-400" />
                            <div className="flex space-x-1">
                              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-2 h-2 bg-yellow-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Input */}
                  <div className="flex space-x-2">
                    <Input
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyPress={handleKeyPress}
                      placeholder={isListening ? "Listening..." : "Type your message or use voice..."}
                      className="flex-1 bg-netflix-gray border-gray-600 text-white"
                      disabled={chatMutation.isPending || isListening}
                    />
                    
                    {/* Voice Controls */}
                    {speechSupported && (
                      <>
                        <Button 
                          onClick={startListening}
                          disabled={isListening || chatMutation.isPending}
                          className="bg-blue-600 hover:bg-blue-700"
                          title="Voice Input"
                        >
                          {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                        </Button>
                        
                        <Button 
                          onClick={stopSpeaking}
                          disabled={!isSpeaking}
                          className="bg-orange-600 hover:bg-orange-700"
                          title="Stop Speaking"
                        >
                          {isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                        </Button>
                      </>
                    )}
                    
                    <Button 
                      onClick={handleSendMessage}
                      disabled={!input.trim() || chatMutation.isPending}
                      className="bg-red-600 hover:bg-red-700"
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                  
                  {/* Voice Status */}
                  {speechSupported && (isListening || isSpeaking) && (
                    <div className="flex items-center justify-center mt-2">
                      <div className="flex items-center space-x-2 bg-gray-700 px-3 py-1 rounded-full">
                        {isListening && (
                          <>
                            <Mic className="h-4 w-4 text-blue-400" />
                            <span className="text-sm text-blue-400">Listening...</span>
                          </>
                        )}
                        {isSpeaking && (
                          <>
                            <Volume2 className="h-4 w-4 text-orange-400" />
                            <span className="text-sm text-orange-400">Speaking...</span>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Features */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-card border-gray-600">
              <CardContent className="p-6 text-center">
                <Calendar className="h-12 w-12 text-yellow-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-white mb-2">Smart Itinerary Planning</h3>
                <p className="text-gray-400 text-sm">
                  Get detailed day-by-day itineraries tailored to your preferences and travel style
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card border-gray-600">
              <CardContent className="p-6 text-center">
                <MapPin className="h-12 w-12 text-yellow-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-white mb-2">Local Insights</h3>
                <p className="text-gray-400 text-sm">
                  Discover authentic local experiences, hidden gems, and cultural recommendations
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card border-gray-600">
              <CardContent className="p-6 text-center">
                <DollarSign className="h-12 w-12 text-yellow-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-white mb-2">Budget Optimization</h3>
                <p className="text-gray-400 text-sm">
                  Get cost-effective recommendations that maximize value within your budget
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}