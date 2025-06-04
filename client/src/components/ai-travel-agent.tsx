import { useState, useRef, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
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
        
        recognitionRef.current.onstart = () => setIsListening(true);
        recognitionRef.current.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          setInput(transcript);
          setIsListening(false);
        };
        recognitionRef.current.onerror = () => setIsListening(false);
        recognitionRef.current.onend = () => setIsListening(false);
      }
    }
  }, []);

  const speakMessage = (text: string) => {
    if ('speechSynthesis' in window && !isSpeaking) {
      window.speechSynthesis.cancel();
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
    onError: () => {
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
    onError: () => {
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
    const lines = content.split('\n');
    return lines.map((line, index) => {
      if (line.startsWith('**') && line.endsWith('**')) {
        return <div key={index} className="font-semibold text-slate-800 dark:text-slate-100 mt-3 mb-2">{line.slice(2, -2)}</div>;
      }
      if (line.startsWith('- ') || line.startsWith('• ')) {
        return <div key={index} className="ml-4 text-slate-700 dark:text-slate-200">• {line.slice(2)}</div>;
      }
      if (line.match(/^\d+\./)) {
        return <div key={index} className="ml-4 text-slate-700 dark:text-slate-200 mt-1">{line}</div>;
      }
      if (line.trim() === '') {
        return <div key={index} className="h-2"></div>;
      }
      return <div key={index} className="text-slate-700 dark:text-slate-200">{line}</div>;
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 dark:from-slate-900 dark:to-slate-800">
      {/* Navigation Header */}
      <header className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-md shadow-sm border-b border-slate-200 dark:border-slate-700 sticky top-0 z-50">
        <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <Button variant="ghost" className="text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </Link>
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <Bot className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              </div>
              <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-100">AI Travel Expert</h1>
            </div>
          </div>
          <Link href="/">
            <Button variant="outline" className="border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
              <Home className="h-4 w-4 mr-2" />
              Home
            </Button>
          </Link>
        </nav>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          {/* Welcome Section */}
          <div className="text-center mb-8">
            <div className="flex items-center justify-center mb-4">
              <div className="p-4 bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl">
                <Sparkles className="h-12 w-12 text-white" />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-slate-800 dark:text-slate-100 mb-3">Your Personal Travel Expert</h1>
            <p className="text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto">
              Get personalized travel recommendations, detailed itineraries, and expert advice powered by advanced AI. 
              Plan your perfect trip with voice or text conversation.
            </p>
          </div>

          {/* Main Chat Interface */}
          <Card className="bg-white dark:bg-slate-900 shadow-xl border-0 rounded-2xl overflow-hidden">
            <CardHeader className="bg-gradient-to-r from-blue-500 to-purple-600 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <MessageSquare className="h-6 w-6" />
                  <CardTitle className="text-xl">Travel Planning Assistant</CardTitle>
                </div>
                <div className="flex items-center space-x-4">
                  <Badge variant="secondary" className="bg-white/20 text-white border-0">
                    AI-Powered
                  </Badge>
                  {isStarted && (
                    <Button 
                      onClick={handleReset}
                      variant="ghost"
                      size="sm"
                      className="text-white hover:bg-white/20"
                      disabled={resetMutation.isPending}
                    >
                      <RefreshCw className="h-4 w-4 mr-2" />
                      New Chat
                    </Button>
                  )}
                </div>
              </div>
              
              {/* Language Selector */}
              <div className="flex items-center space-x-3 mt-4">
                <Globe className="h-5 w-5" />
                <Select value={selectedLanguage} onValueChange={setSelectedLanguage} disabled={isStarted}>
                  <SelectTrigger className="w-48 bg-white/10 border-white/20 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {languages.map((lang) => (
                      <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            
            <CardContent className="p-0">
              {!isStarted ? (
                <div className="p-12 text-center">
                  <div className="mb-8">
                    <div className="p-6 bg-blue-50 dark:bg-blue-900/20 rounded-2xl inline-block mb-4">
                      <Plane className="h-16 w-16 text-blue-500 mx-auto" />
                    </div>
                    <h3 className="text-2xl font-semibold text-slate-800 dark:text-slate-100 mb-3">Start Your Journey</h3>
                    <p className="text-slate-600 dark:text-slate-300 mb-8 max-w-md mx-auto">
                      I'll help you create the perfect travel itinerary by understanding your preferences, 
                      budget, and interests through our conversation.
                    </p>
                    <Button 
                      onClick={handleStartConversation}
                      size="lg"
                      className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white px-8 py-3 rounded-xl"
                      disabled={startConversationMutation.isPending}
                    >
                      {startConversationMutation.isPending ? (
                        <RefreshCw className="h-5 w-5 mr-2 animate-spin" />
                      ) : (
                        <Bot className="h-5 w-5 mr-2" />
                      )}
                      Start Planning
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="h-96 flex flex-col">
                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-6 space-y-4">
                    {messages.map((message, index) => (
                      <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-3xl rounded-2xl p-4 ${
                          message.role === 'user' 
                            ? 'bg-blue-500 text-white' 
                            : 'bg-slate-100 dark:bg-slate-800'
                        }`}>
                          <div className="flex items-start space-x-3">
                            {message.role === 'assistant' ? (
                              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg flex-shrink-0">
                                <Bot className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                              </div>
                            ) : (
                              <div className="p-2 bg-white/20 rounded-lg flex-shrink-0">
                                <User className="h-5 w-5 text-white" />
                              </div>
                            )}
                            <div className="flex-1">
                              <div className="text-sm leading-relaxed">
                                {message.role === 'assistant' ? formatMessage(message.content) : (
                                  <div className="text-white">{message.content}</div>
                                )}
                              </div>
                              <div className={`text-xs mt-2 ${
                                message.role === 'user' ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'
                              }`}>
                                {message.timestamp.toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    {(startConversationMutation.isPending || chatMutation.isPending) && (
                      <div className="flex justify-start">
                        <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl p-4">
                          <div className="flex items-center space-x-3">
                            <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                              <Bot className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div className="flex space-x-1">
                              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-2 h-2 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Input Area */}
                  <div className="border-t border-slate-200 dark:border-slate-700 p-6">
                    <div className="flex space-x-3">
                      <Input
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder={isListening ? "Listening..." : "Type your message or use voice..."}
                        className="flex-1 bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-200"
                        disabled={chatMutation.isPending || isListening}
                      />
                      
                      {/* Voice Controls */}
                      {speechSupported && (
                        <>
                          <Button 
                            onClick={startListening}
                            disabled={isListening || chatMutation.isPending}
                            className="bg-blue-500 hover:bg-blue-600 rounded-xl"
                            title="Voice Input"
                          >
                            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                          </Button>
                          
                          <Button 
                            onClick={stopSpeaking}
                            disabled={!isSpeaking}
                            className="bg-orange-500 hover:bg-orange-600 rounded-xl"
                            title="Stop Speaking"
                          >
                            {isSpeaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                          </Button>
                        </>
                      )}
                      
                      <Button 
                        onClick={handleSendMessage}
                        disabled={!input.trim() || chatMutation.isPending}
                        className="bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 rounded-xl"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    {/* Voice Status */}
                    {speechSupported && (isListening || isSpeaking) && (
                      <div className="flex items-center justify-center mt-3">
                        <div className="flex items-center space-x-2 bg-slate-100 dark:bg-slate-800 px-4 py-2 rounded-full">
                          {isListening && (
                            <>
                              <Mic className="h-4 w-4 text-blue-500" />
                              <span className="text-sm text-blue-500">Listening...</span>
                            </>
                          )}
                          {isSpeaking && (
                            <>
                              <Volume2 className="h-4 w-4 text-orange-500" />
                              <span className="text-sm text-orange-500">Speaking...</span>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
            <Card className="bg-white dark:bg-slate-900 shadow-lg border-0 rounded-xl overflow-hidden">
              <CardContent className="p-6 text-center">
                <div className="p-3 bg-green-100 dark:bg-green-900/20 rounded-xl inline-block mb-4">
                  <Calendar className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Smart Itinerary</h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm">
                  Get detailed day-by-day plans tailored to your preferences and travel style
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-slate-900 shadow-lg border-0 rounded-xl overflow-hidden">
              <CardContent className="p-6 text-center">
                <div className="p-3 bg-purple-100 dark:bg-purple-900/20 rounded-xl inline-block mb-4">
                  <MapPin className="h-8 w-8 text-purple-600 dark:text-purple-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Local Insights</h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm">
                  Discover authentic local experiences, hidden gems, and cultural recommendations
                </p>
              </CardContent>
            </Card>

            <Card className="bg-white dark:bg-slate-900 shadow-lg border-0 rounded-xl overflow-hidden">
              <CardContent className="p-6 text-center">
                <div className="p-3 bg-blue-100 dark:bg-blue-900/20 rounded-xl inline-block mb-4">
                  <DollarSign className="h-8 w-8 text-blue-600 dark:text-blue-400" />
                </div>
                <h3 className="text-lg font-semibold text-slate-800 dark:text-slate-100 mb-2">Budget Planning</h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm">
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