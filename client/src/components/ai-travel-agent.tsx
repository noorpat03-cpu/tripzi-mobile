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
        return <div key={index} className="font-semibold text-gray-800 dark:text-gray-100 mt-3 mb-2">{line.slice(2, -2)}</div>;
      }
      if (line.startsWith('- ') || line.startsWith('• ')) {
        return <div key={index} className="ml-4 text-gray-700 dark:text-gray-200">• {line.slice(2)}</div>;
      }
      if (line.match(/^\d+\./)) {
        return <div key={index} className="ml-4 text-gray-700 dark:text-gray-200 mt-1">{line}</div>;
      }
      if (line.trim() === '') {
        return <div key={index} className="h-2"></div>;
      }
      return <div key={index} className="text-gray-700 dark:text-gray-200">{line}</div>;
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Navigation Header */}
      <header className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <nav className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <Link href="/">
              <Button variant="ghost" className="text-gray-700 dark:text-gray-200 hover:text-blue-600 dark:hover:text-blue-400">
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Home
              </Button>
            </Link>
            <div className="flex items-center space-x-3">
              <MessageSquare className="h-6 w-6 text-blue-600 dark:text-blue-400" />
              <h1 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Travel Planning Consultant</h1>
            </div>
          </div>
          <Link href="/">
            <Button variant="outline" className="border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Home className="h-4 w-4 mr-2" />
              Home
            </Button>
          </Link>
        </nav>
      </header>

      <div className="container mx-auto px-4 py-6">
        <div className="max-w-5xl mx-auto">

          {/* Main Chat Interface */}
          <Card className="bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden h-[700px] flex flex-col">
            <CardHeader className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <CardTitle className="text-lg font-medium text-gray-800 dark:text-gray-100">Travel Planning Consultant</CardTitle>
                </div>
                <div className="flex items-center space-x-3">
                  <Select value={selectedLanguage} onValueChange={setSelectedLanguage} disabled={isStarted}>
                    <SelectTrigger className="w-32 h-8 text-sm border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {languages.map((lang) => (
                        <SelectItem key={lang} value={lang}>{lang}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isStarted && (
                    <Button 
                      onClick={handleReset}
                      variant="ghost"
                      size="sm"
                      className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 h-8"
                      disabled={resetMutation.isPending}
                    >
                      <RefreshCw className="h-4 w-4 mr-1" />
                      Reset
                    </Button>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-0 flex-1 flex flex-col">
              {!isStarted ? (
                <div className="flex-1 flex items-center justify-center p-8">
                  <div className="text-center max-w-md">
                    <h3 className="text-xl font-medium text-gray-800 dark:text-gray-100 mb-3">Travel Planning Consultation</h3>
                    <p className="text-gray-600 dark:text-gray-300 mb-6 text-sm leading-relaxed">
                      Start a conversation with our travel planning expert to create a personalized itinerary 
                      based on your preferences, budget, and travel goals.
                    </p>
                    <Button 
                      onClick={handleStartConversation}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-2"
                      disabled={startConversationMutation.isPending}
                    >
                      {startConversationMutation.isPending ? (
                        <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <MessageSquare className="h-4 w-4 mr-2" />
                      )}
                      Begin Consultation
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 flex flex-col">
                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-3">
                    {messages.map((message, index) => (
                      <div key={index} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[80%] rounded-lg px-4 py-3 ${
                          message.role === 'user' 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
                        }`}>
                          <div className="text-sm leading-relaxed">
                            {message.role === 'assistant' ? formatMessage(message.content) : message.content}
                          </div>
                          <div className={`text-xs mt-2 ${
                            message.role === 'user' ? 'text-blue-100' : 'text-gray-500 dark:text-gray-400'
                          }`}>
                            {message.timestamp.toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    ))}
                    
                    {(startConversationMutation.isPending || chatMutation.isPending) && (
                      <div className="flex justify-start">
                        <div className="bg-gray-100 dark:bg-gray-700 rounded-lg px-4 py-3">
                          <div className="flex items-center space-x-2">
                            <div className="flex space-x-1">
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"></div>
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                              <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                            </div>
                            <span className="text-xs text-gray-500 dark:text-gray-400">Consultant is typing...</span>
                          </div>
                        </div>
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Input Area */}
                  <div className="border-t border-gray-200 dark:border-gray-700 p-4">
                    <div className="flex space-x-2">
                      <Input
                        value={input}
                        onChange={(e) => {
                          setInput(e.target.value);
                          // Stop speaking when user starts typing
                          if (e.target.value && isSpeaking) {
                            stopSpeaking();
                          }
                        }}
                        onKeyPress={handleKeyPress}
                        placeholder="Type your message..."
                        className="flex-1 bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-800 dark:text-gray-200 focus:border-blue-500 focus:ring-blue-500"
                        disabled={false}
                      />
                      
                      <Button 
                        onClick={handleSendMessage}
                        disabled={!input.trim() || chatMutation.isPending}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-4"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}