// Creating a clean working version of AI Travel Companion
import { useState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useMutation } from "@tanstack/react-query";
import { Mic, MicOff, Volume2, VolumeX, MapPin, Send, MessageCircle } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  location?: {
    city: string;
    country: string;
    coordinates?: { lat: number; lng: number };
  };
}

interface LocationData {
  city: string;
  country: string;
  coordinates?: { lat: number; lng: number };
  timezone?: string;
  weather?: string;
}

export default function AITravelGuru({ inModal = false }: { inModal?: boolean }) {
  const { user, isAuthenticated } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [userLocation, setUserLocation] = useState<LocationData | null>(null);
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Initialize with AI greeting and attempt location detection
  useEffect(() => {
    if (messages.length === 0) {
      // Clear any cached data first
      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('ai-travel-guru-messages');
        localStorage.removeItem('ai-travel-guru-cache');
      }
      
      initializeGuru();
      // Show location prompt after welcome message
      setTimeout(() => {
        setShowLocationPrompt(true);
      }, 3000);
    }
  }, []);

  const getUserLocation = () => {
    console.log("Getting user location...");
    
    if (!navigator.geolocation) {
      console.log("Geolocation not supported");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        console.log("Location coordinates:", { latitude, longitude });
        
        try {
          // Use BigDataCloud for reverse geocoding
          const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          const data = await response.json();
          console.log("Geocoding response:", data);
          
          if (data.city || data.locality) {
            const locationData = {
              city: data.city || data.locality || "Unknown City",
              country: data.countryName || "Unknown Country",
              coordinates: { lat: latitude, lng: longitude }
            };
            
            console.log("Location detected:", locationData);
            setUserLocation(locationData);
            setShowLocationPrompt(false);
            
            // Add a location confirmation message
            const locationMessage: Message = {
              role: 'assistant',
              content: `Perfect! I can see you're in ${locationData.city}, ${locationData.country}. Now I can give you personalized recommendations for local restaurants, attractions, and travel tips specific to your area!`,
              timestamp: new Date(),
              location: locationData
            };
            setMessages(prev => [...prev, locationMessage]);
          }
        } catch (error) {
          console.log("Geocoding failed:", error);
        }
      },
      (error) => {
        console.log("Location access failed:", error.message);
        setShowLocationPrompt(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  };

  const handleLocationRequest = () => {
    getUserLocation();
  };

  const handleLocationSkip = () => {
    setShowLocationPrompt(false);
    const skipMessage: Message = {
      role: 'assistant',
      content: "That's fine! You can always tell me your location later, or I can help with general travel advice. Just let me know what you'd like to explore!",
      timestamp: new Date()
    };
    setMessages(prev => [...prev, skipMessage]);
  };

  const initializeGuru = () => {
    // Get initial AI greeting
    chatMutation.mutate({
      message: "Hello! I'm ready to help with travel assistance.",
      context: {
        isInitialGreeting: true
      }
    });
  };

  const chatMutation = useMutation({
    mutationFn: async ({ message, context }: { message: string; context?: any }) => {
      console.log("Making AI request:", { message, context });
      
      const response = await fetch("/api/travel-guru/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache",
          "Pragma": "no-cache"
        },
        body: JSON.stringify({
          message,
          context: {
            ...context,
            location: userLocation,
            userProfile: isAuthenticated ? {
              name: user?.displayName,
              email: user?.email
            } : null,
            conversationHistory: messages.slice(-6)
          }
        })
      });
      
      console.log("AI response status:", response.status);
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log("AI response data:", data);
      return data;
    },
    onMutate: ({ message, context }) => {
      if (!context?.isInitialGreeting) {
        const userMessage: Message = {
          role: 'user',
          content: message,
          timestamp: new Date(),
          location: userLocation || undefined
        };
        setMessages(prev => [...prev, userMessage]);
        setInput("");
      }
      setIsTyping(true);
    },
    onSuccess: (data) => {
      console.log("AI response received:", data);
      setIsTyping(false);
      
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.message,
        timestamp: new Date(),
        location: userLocation || undefined
      };
      
      setMessages(prev => {
        console.log("Adding message to state:", assistantMessage);
        return [...prev, assistantMessage];
      });
      setSuggestions(data.suggestions || []);
      
      if (speechEnabled) {
        speakText(data.message);
      }
    },
    onError: (error) => {
      setIsTyping(false);
      
      const errorMessage: Message = {
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment.",
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, errorMessage]);
    }
  });

  const sendMessage = (message?: string) => {
    const messageToSend = message || input.trim();
    if (!messageToSend) return;
    
    chatMutation.mutate({
      message: messageToSend,
      context: {
        location: userLocation,
        userProfile: isAuthenticated ? {
          name: user?.displayName,
          email: user?.email
        } : null,
        conversationHistory: messages.slice(-6)
      }
    });
  };

  // Speech recognition setup
  useEffect(() => {
    if (typeof window !== 'undefined' && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      setIsSpeaking(false);
      speechSynthesis.cancel();
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const speakText = (text: string) => {
    if (!speechEnabled || !text) return;

    setIsSpeaking(true);
    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    
    const voices = speechSynthesis.getVoices();
    const femaleVoice = voices.find(voice => 
      voice.name.includes('Female') || 
      voice.name.includes('Samantha') ||
      voice.name.includes('Zira')
    ) || voices[0];
    
    if (femaleVoice) {
      utterance.voice = femaleVoice;
    }
    
    utterance.rate = 0.9;
    utterance.pitch = 1.1;
    
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    
    speechSynthesis.speak(utterance);
  };

  const toggleSpeech = () => {
    setSpeechEnabled(!speechEnabled);
    if (isSpeaking) {
      speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  const stopSpeaking = () => {
    if (isSpeaking) {
      speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  return (
    <Card className={`h-full flex flex-col ${inModal ? 'border-0 shadow-none' : ''}`}>
      <CardHeader className="flex-shrink-0 pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageCircle className="h-5 w-5 text-blue-500" />
          AI Travel Companion
          {userLocation && (
            <span className="text-sm text-muted-foreground ml-2 flex items-center gap-1">
              <MapPin className="h-3 w-3" />
              {userLocation.city}, {userLocation.country}
            </span>
          )}
        </CardTitle>
        
        <div className="flex gap-2">
          <Button
            onClick={toggleSpeech}
            variant="outline"
            size="sm"
            className={speechEnabled ? "bg-green-100 border-green-300" : ""}
          >
            {speechEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            Voice {speechEnabled ? 'ON' : 'OFF'}
          </Button>
          
          {recognitionRef.current && (
            <Button
              onClick={toggleListening}
              variant="outline"
              size="sm"
              disabled={!speechEnabled}
              className={isListening ? "bg-red-100 border-red-300" : ""}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isListening ? 'Stop' : 'Talk'}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col gap-4 p-4 overflow-hidden">
        <div className="flex-1 overflow-y-auto space-y-4 pr-2">
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {message.role === 'assistant' && (
                <Avatar className="h-8 w-8 flex-shrink-0">
                  <AvatarFallback className="bg-blue-500 text-white text-xs">AI</AvatarFallback>
                </Avatar>
              )}
              
              <div
                className={`max-w-[85%] p-3 rounded-lg text-sm ${
                  message.role === 'user'
                    ? 'bg-blue-500 text-white rounded-br-sm'
                    : 'bg-muted rounded-bl-sm'
                }`}
              >
                <div className="whitespace-pre-wrap">{message.content}</div>
                <div className={`text-xs mt-1 opacity-70 ${
                  message.role === 'user' ? 'text-blue-100' : 'text-muted-foreground'
                }`}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
              
              {message.role === 'user' && (
                <Avatar className="h-8 w-8 flex-shrink-0">
                  <AvatarFallback className="bg-gray-500 text-white text-xs">U</AvatarFallback>
                </Avatar>
              )}
            </div>
          ))}
          
          {isTyping && (
            <div className="flex gap-3 justify-start">
              <Avatar className="h-8 w-8 flex-shrink-0">
                <AvatarFallback className="bg-blue-500 text-white text-xs">AI</AvatarFallback>
              </Avatar>
              <div className="bg-muted p-3 rounded-lg rounded-bl-sm max-w-[85%]">
                <div className="flex space-x-1">
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* Location Permission Prompt */}
        {showLocationPrompt && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="h-4 w-4 text-blue-500" />
              <h4 className="font-medium text-blue-900">Enable Location for Better Recommendations</h4>
            </div>
            <p className="text-sm text-blue-700 mb-3">
              Allow location access to get personalized recommendations for restaurants, attractions, and local insights in your area.
            </p>
            <div className="flex gap-2">
              <Button onClick={handleLocationRequest} size="sm" className="bg-blue-500 hover:bg-blue-600">
                <MapPin className="h-3 w-3 mr-1" />
                Share Location
              </Button>
              <Button onClick={handleLocationSkip} variant="outline" size="sm">
                Skip for Now
              </Button>
            </div>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion, index) => (
              <Button
                key={index}
                variant="outline"
                size="sm"
                onClick={() => sendMessage(suggestion)}
                className="text-xs"
              >
                {suggestion}
              </Button>
            ))}
          </div>
        )}

        <div className="flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isListening ? "Listening..." : "Ask me anything about travel..."}
            onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
            disabled={isListening || chatMutation.isPending}
            className="flex-1"
          />
          <Button
            onClick={() => sendMessage()}
            disabled={!input.trim() || chatMutation.isPending}
            size="sm"
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}