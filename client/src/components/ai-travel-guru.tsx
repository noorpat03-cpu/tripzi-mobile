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

  // Initialize with AI greeting and show location prompt
  useEffect(() => {
    if (messages.length === 0) {
      initializeGuru();
      // Show location prompt after welcome message
      setTimeout(() => {
        setShowLocationPrompt(true);
      }, 3000);
    }
  }, []);

  // Speech recognition setup with multilingual support
  useEffect(() => {
    if (typeof window !== 'undefined' && 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US'; // Default, will be updated based on detected language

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

  const getUserLocation = () => {
    console.log("Getting user location...");
    
    if (!navigator.geolocation) {
      console.log("Geolocation not supported");
      setShowLocationPrompt(false);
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
          setShowLocationPrompt(false);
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

  const sendLocationUpdate = async (location: LocationData) => {
    try {
      await fetch("/api/travel-guru/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location })
      });
    } catch (error) {
      console.log("Failed to update location:", error);
    }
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
      const response = await fetch("/api/travel-guru/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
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
      
      if (!response.ok) {
        throw new Error(`${response.status}: ${response.statusText}`);
      }
      
      return response.json();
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
      setIsTyping(false);
      
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.message,
        timestamp: new Date(),
        location: userLocation || undefined
      };
      
      setMessages(prev => [...prev, assistantMessage]);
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

  // Enhanced multilingual speech synthesis
  const detectLanguage = (text: string): string => {
    // Simple language detection based on text patterns
    const arabicPattern = /[\u0600-\u06FF]/;
    const urduPattern = /[\u0600-\u06FF]/; // Overlaps with Arabic
    const hindiPattern = /[\u0900-\u097F]/;
    const chinesePattern = /[\u4e00-\u9fff]/;
    const japanesePattern = /[\u3040-\u309f\u30a0-\u30ff]/;
    const koreanPattern = /[\uac00-\ud7af]/;
    const spanishPattern = /[ñáéíóúü]/i;
    const frenchPattern = /[àâäçéèêëïîôùûüÿ]/i;
    const germanPattern = /[äöüß]/i;
    const italianPattern = /[àèéìíîòóù]/i;
    const portuguesePattern = /[ãâáàçéêíóôõú]/i;
    
    if (arabicPattern.test(text)) return 'ar';
    if (urduPattern.test(text)) return 'ur';
    if (hindiPattern.test(text)) return 'hi';
    if (chinesePattern.test(text)) return 'zh';
    if (japanesePattern.test(text)) return 'ja';
    if (koreanPattern.test(text)) return 'ko';
    if (spanishPattern.test(text)) return 'es';
    if (frenchPattern.test(text)) return 'fr';
    if (germanPattern.test(text)) return 'de';
    if (italianPattern.test(text)) return 'it';
    if (portuguesePattern.test(text)) return 'pt';
    
    return 'en'; // Default to English
  };

  const urduPhoneticMap: { [key: string]: string } = {
    'میں': 'mein',
    'آپ': 'aap',
    'کیا': 'kya',
    'ہے': 'hai',
    'ہیں': 'hain',
    'اچھے': 'achhay',
    'اچھا': 'achha',
    'اچھی': 'achhi',
    'نمسکار': 'namaskaar',
    'شکریہ': 'shukriya',
    'خوش آمدید': 'khush aamdeed',
    'الوداع': 'alvida'
  };

  const convertUrduToPhonetic = (text: string): string => {
    let phoneticText = text;
    Object.entries(urduPhoneticMap).forEach(([urdu, phonetic]) => {
      phoneticText = phoneticText.replace(new RegExp(urdu, 'g'), phonetic);
    });
    return phoneticText;
  };

  const speakText = (text: string) => {
    if (!speechEnabled || !text) return;

    setIsSpeaking(true);
    speechSynthesis.cancel();

    const userLanguage = detectLanguage(text);
    const utterance = new SpeechSynthesisUtterance(text);
    
    const voices = speechSynthesis.getVoices();
    let preferredVoice: SpeechSynthesisVoice | null = null;
    
    // Enhanced multilingual voice selection with female preference
    if (userLanguage === 'ur') {
      // For Urdu: try Urdu → Hindi → phonetic English fallback
      preferredVoice = 
        voices.find(voice => voice.lang.startsWith('ur') && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang.startsWith('ur')) ||
        voices.find(voice => voice.lang.startsWith('hi') && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang.startsWith('hi'));
      
      if (!preferredVoice) {
        // Use phonetic conversion for Urdu
        utterance.text = convertUrduToPhonetic(text);
        preferredVoice = voices.find(voice => voice.lang.startsWith('en') && voice.name.toLowerCase().includes('female')) ||
                         voices.find(voice => voice.lang.startsWith('en'));
      }
    } else if (userLanguage === 'ar') {
      // Arabic voice selection with female preference
      preferredVoice = 
        voices.find(voice => voice.lang.startsWith('ar') && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang.startsWith('ar'));
    } else if (userLanguage === 'hi') {
      // Hindi voice selection with female preference
      preferredVoice = 
        voices.find(voice => voice.lang.startsWith('hi') && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang.startsWith('hi'));
    } else if (userLanguage === 'zh') {
      // Chinese voice selection with female preference
      preferredVoice = 
        voices.find(voice => voice.lang.startsWith('zh') && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang.startsWith('zh'));
    } else if (userLanguage === 'es') {
      // Spanish voice selection with female preference
      preferredVoice = 
        voices.find(voice => voice.lang.startsWith('es') && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang.startsWith('es'));
    } else if (userLanguage === 'pt') {
      // Portuguese voice selection with female preference
      preferredVoice = 
        voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('pt')) ||
        voices.find(voice => voice.lang === userLanguage) ||
        voices.find(voice => voice.lang.startsWith('pt'));
    } else {
      // Generic language matching with female preference
      const langPrefix = userLanguage.split('-')[0];
      preferredVoice = 
        voices.find(voice => voice.lang === userLanguage && voice.name.toLowerCase().includes('female')) ||
        voices.find(voice => voice.lang === userLanguage) ||
        voices.find(voice => voice.lang.startsWith(langPrefix)) ||
        voices.find(voice => voice.lang.startsWith('en')) ||
        voices[0] || null;
    }
    
    if (preferredVoice) {
      utterance.voice = preferredVoice;
      console.log(`Using voice: ${preferredVoice.name} (${preferredVoice.lang}) for detected language: ${userLanguage}`);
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
    <Card className={`h-full flex flex-col relative ${inModal ? 'border-0 shadow-none' : ''}`}>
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
        {/* Location Permission Popup Overlay */}
        {showLocationPrompt && (
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-2xl">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                  <MapPin className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h3 className="font-semibold text-gray-900">Enable Location for Better Recommendations</h3>
                </div>
              </div>
              <p className="text-gray-600 text-sm mb-6 leading-relaxed">
                Allow location access to get personalized recommendations for restaurants, attractions, and local insights in your area.
              </p>
              <div className="flex gap-3">
                <Button 
                  onClick={handleLocationRequest} 
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <MapPin className="h-4 w-4 mr-2" />
                  Share Location
                </Button>
                <Button 
                  onClick={handleLocationSkip} 
                  variant="outline" 
                  className="flex-1 border-gray-300 text-gray-700 hover:bg-gray-50"
                >
                  Skip for Now
                </Button>
              </div>
            </div>
          </div>
        )}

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