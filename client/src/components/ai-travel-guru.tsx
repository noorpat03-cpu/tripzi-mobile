import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  MessageCircle, 
  Send, 
  X, 
  Minimize2, 
  Maximize2,
  MapPin,
  Globe,
  Camera,
  Utensils,
  Compass,
  Clock,
  Star,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  RotateCcw
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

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

interface AITravelGuruRef {
  expandChat: () => void;
}

const AITravelGuru = forwardRef<AITravelGuruRef>((props, ref) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [userLocation, setUserLocation] = useState<LocationData | null>(null);
  const [isTyping, setIsTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speechEnabled, setSpeechEnabled] = useState(() => {
    // Initialize from localStorage if available
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('aiCompanionVoiceEnabled');
      return saved !== null ? JSON.parse(saved) : true;
    }
    return true;
  });
  const [selectedLanguage, setSelectedLanguage] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('aiCompanionLanguage') || navigator.language || 'en-US';
    }
    return 'en-US';
  });
  const [locationRetrying, setLocationRetrying] = useState(false);
  const [locationProgress, setLocationProgress] = useState(0);
  const [showLocationRetry, setShowLocationRetry] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  // Expose expandChat method to parent component
  useImperativeHandle(ref, () => ({
    expandChat: () => {
      setIsOpen(true);
      setIsMinimized(false);
    }
  }));

  // Initialize speech recognition
  useEffect(() => {
    if (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current!.continuous = false;
      recognitionRef.current!.interimResults = false;
      // Use selected language for speech recognition
      const savedLanguage = localStorage.getItem('aiCompanionLanguage');
      const userLanguage = savedLanguage || navigator.language || 'en-US';
      recognitionRef.current!.lang = userLanguage;

      recognitionRef.current!.onstart = () => {
        setIsListening(true);
      };

      recognitionRef.current!.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(transcript);
        setIsListening(false);
        // Auto-send the voice message
        setTimeout(() => {
          sendMessage(transcript);
          setInput("");
        }, 100);
      };

      recognitionRef.current!.onerror = () => {
        setIsListening(false);
      };

      recognitionRef.current!.onend = () => {
        setIsListening(false);
      };
    }

    // Initialize speech synthesis
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synthRef.current = window.speechSynthesis;
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (synthRef.current) {
        synthRef.current.cancel();
      }
    };
  }, []);

  // Initialize with welcome message only
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      initializeGuru();
    }
  }, [isOpen]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const getUserLocation = async (isRetry = false) => {
    console.log("🗺️ Location detection started", isRetry ? "(retry)" : "");
    
    if (isRetry) {
      setLocationRetrying(true);
      setLocationProgress(0);
      setShowLocationRetry(false);
    }
    
    // Progress indicator simulation
    const progressInterval = setInterval(() => {
      setLocationProgress(prev => {
        if (prev >= 90) return prev;
        return prev + 10;
      });
    }, 200);
    
    const clearProgress = () => {
      clearInterval(progressInterval);
      setLocationRetrying(false);
      setLocationProgress(0);
    };
    
    // Check for HTTPS first (required for geolocation in production)
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') {
      clearProgress();
      const errorMessage: Message = {
        role: 'assistant',
        content: "Location services require a secure connection. Please make sure you're on the HTTPS version of the site, or just tell me what city you're exploring!",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      setShowLocationRetry(true);
      return;
    }

    if (!navigator.geolocation) {
      clearProgress();
      console.log("❌ Geolocation not supported");
      const errorMessage: Message = {
        role: 'assistant',
        content: "Location services aren't available in your browser. Just tell me what city you're exploring!",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
      setShowLocationRetry(true);
      return;
    }

    // Try IP-based location first as it's more reliable in production
    try {
      console.log("🌐 Trying IP location detection...");
      setLocationProgress(20);
      
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();
      setLocationProgress(60);
      
      if (data.city && data.country_name) {
        setLocationProgress(100);
        
        const locationData: LocationData = {
          city: data.city,
          country: data.country_name,
          coordinates: { lat: data.latitude, lng: data.longitude }
        };
        
        setUserLocation(locationData);
        clearProgress();
        
        const successMessage: Message = {
          role: 'assistant',
          content: `Great! I can see you're in ${locationData.city}, ${locationData.country}. I can now provide personalized recommendations for your area!`,
          timestamp: new Date(),
          location: locationData
        };
        setMessages(prev => [...prev, successMessage]);
        
        await sendLocationUpdate(locationData);
        return;
      }
    } catch (error) {
      console.log("IP location failed, trying GPS...");
      setLocationProgress(40);
    }

    console.log("✅ Requesting GPS permission...");
    setLocationProgress(50);
    
    // Show immediate feedback that request started
    const requestMessage: Message = {
      role: 'assistant',
      content: isRetry ? "Retrying location detection..." : "Requesting location permission...",
      timestamp: new Date()
    };
    setMessages(prev => [...prev, requestMessage]);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        console.log("✅ GPS location granted!", position);
        setLocationProgress(80);
        
        const { latitude, longitude } = position.coords;
        
        const locationData: LocationData = {
          city: "Current Location",
          country: "Unknown",
          coordinates: { lat: latitude, lng: longitude }
        };

        try {
          const response = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
          );
          const data = await response.json();
          console.log("📍 GPS location data:", data);
          
          locationData.city = data.city || data.locality || "Current Location";
          locationData.country = data.countryName || "Unknown Country";
        } catch (error) {
          console.log("Could not get city name from GPS coordinates");
        }
        
        setLocationProgress(100);
        setUserLocation(locationData);
        clearProgress();
        
        const locationMessage: Message = {
          role: 'assistant',
          content: `Perfect! I can see you're in ${locationData.city}, ${locationData.country}. I can now provide personalized recommendations for your area!`,
          timestamp: new Date(),
          location: locationData
        };
        setMessages(prev => [...prev, locationMessage]);
        
        await sendLocationUpdate(locationData);
      },
      (error) => {
        console.log("❌ GPS location error:", error.code, error.message);
        clearProgress();
        
        let errorMessage = "Location access was denied or failed.";
        if (error.code === 1) {
          errorMessage = "Location access was denied. You can enable it in your browser settings, or just tell me what city you're exploring!";
        } else if (error.code === 2) {
          errorMessage = "Location information is unavailable. Just tell me what city you're interested in exploring!";
        } else if (error.code === 3) {
          errorMessage = "Location request timed out. No worries - just tell me where you are or what destination you're exploring!";
        }
        
        const errorMsg: Message = {
          role: 'assistant',
          content: errorMessage,
          timestamp: new Date()
        };
        setMessages(prev => [...prev, errorMsg]);
        setShowLocationRetry(true);
      },
      {
        enableHighAccuracy: false,
        timeout: 5000,
        maximumAge: 300000
      }
    );
  };

  const tryIPLocation = async () => {
    try {
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();
      
      if (data.city && data.country_name) {
        const locationData: LocationData = {
          city: data.city,
          country: data.country_name,
          coordinates: { lat: data.latitude, lng: data.longitude }
        };
        
        setUserLocation(locationData);
        
        const ipLocationMessage: Message = {
          role: 'assistant',
          content: `Based on your IP location, it looks like you're in ${locationData.city}, ${locationData.country}. I can provide recommendations for this area! Let me know if this is correct or tell me your actual location.`,
          timestamp: new Date(),
          location: locationData
        };
        setMessages(prev => [...prev, ipLocationMessage]);
        
        sendLocationUpdate(locationData);
      }
    } catch (error) {
      console.log("IP location fallback failed");
    }
  };

  const sendLocationUpdate = async (location: LocationData) => {
    try {
      const response = await fetch("/api/travel-guru/location", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location })
      });
      if (!response.ok) {
        throw new Error('Failed to update location');
      }
    } catch (error) {
      console.log("Failed to update location");
    }
  };

  const initializeGuru = async () => {
    // Get user's first name for personalization
    const getFirstName = () => {
      if (user?.displayName) {
        return user.displayName.split(' ')[0];
      }
      if (user?.email) {
        return user.email.split('@')[0];
      }
      return 'friend';
    };

    const welcomeMessage: Message = {
      role: 'assistant',
      content: `Hey there! I'm your travel companion and I'm excited to help you explore! ${isAuthenticated && user ? `Great to see you again, ${getFirstName()}!` : ''}

I'm here to chat about travel, share recommendations, and help you discover amazing places. Whether you're looking for restaurants, attractions, or just want to know what's happening around you - I've got you covered!

What's on your travel mind today? Where are you headed or what would you like to explore?`,
      timestamp: new Date()
    };
    
    setMessages([welcomeMessage]);
  };

  const chatMutation = useMutation({
    mutationFn: async ({ message, context }: { message: string; context?: any }) => {
      const response = await fetch("/api/travel-guru/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          message, 
          context: {
            ...context,
            location: userLocation,
            userProfile: isAuthenticated ? user : null,
            currentPage: window.location.pathname
          }
        })
      });
      
      if (!response.ok) {
        throw new Error('Failed to get response from travel guru');
      }
      
      return response.json();
    },
    onMutate: () => {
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
      
      // Update suggestions from AI response
      if (data.suggestions && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
      
      // Speak the AI response if speech is enabled
      console.log('Response received - Speech enabled:', speechEnabled, 'Message available:', !!data.message);
      if (speechEnabled && data.message) {
        console.log('Speaking AI response:', data.message.substring(0, 50) + '...');
        // Small delay to ensure UI updates first
        setTimeout(() => {
          speakMessage(data.message, detectLanguageFromText(data.message));
        }, 500);
      } else {
        console.log('Speech disabled or no message to speak - speechEnabled:', speechEnabled, 'data.message:', !!data.message);
      }
    },
    onError: () => {
      setIsTyping(false);
      const errorMessage: Message = {
        role: 'assistant',
        content: "I'm having trouble connecting right now. Please try again in a moment!",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errorMessage]);
    }
  });

  const sendMessage = (messageText: string) => {
    if (!messageText.trim()) return;

    const userMessage: Message = {
      role: 'user',
      content: messageText,
      timestamp: new Date(),
      location: userLocation || undefined
    };

    setMessages(prev => [...prev, userMessage]);
    setSuggestions([]); // Clear suggestions when user sends message
    
    chatMutation.mutate({ 
      message: messageText,
      context: {
        location: userLocation,
        userProfile: isAuthenticated ? user : null,
        currentPage: window.location.pathname,
        conversationHistory: messages.slice(-8) // Send more context for better personalization
      }
    });
  };

  const handleSendMessage = () => {
    sendMessage(input);
    setInput("");
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const quickActions = [
    { icon: MapPin, label: "Share Location", action: "location" },
    { icon: Utensils, label: "Find Restaurants", query: "Find good restaurants near me" },
    { icon: Compass, label: "Explore Nearby", query: "What interesting places can I visit nearby?" },
    { icon: Globe, label: "Translate", query: "Help me translate common travel phrases" },
    { icon: Camera, label: "Photo Spots", query: "Where are the best photo spots around here?" },
    { icon: Clock, label: "Plan Itinerary", query: "Help me plan a day itinerary" }
  ];

  const handleQuickAction = (action: any) => {
    if (action.action === "location") {
      getUserLocation();
    } else if (action.query) {
      sendMessage(action.query);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    sendMessage(suggestion);
  };

  // Voice conversation methods
  const startListening = () => {
    if (recognitionRef.current && !isListening) {
      try {
        // Stop any ongoing speech before listening
        if (window.speechSynthesis && window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
          setIsSpeaking(false);
        }
        recognitionRef.current.start();
        console.log('🎤 Listening started');
      } catch (error) {
        console.error('Speech recognition error:', error);
        setIsListening(false);
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
      console.log('🔇 Listening stopped');
    }
  };

  // Language detection function
  const detectLanguageFromText = (text: string): string => {
    // Simple language detection based on character patterns
    if (/[\u0600-\u06FF]/.test(text)) return 'ur-PK'; // Urdu/Arabic script
    if (/[\u4e00-\u9fff]/.test(text)) return 'zh-CN'; // Chinese characters
    if (/[\u3040-\u309f\u30a0-\u30ff]/.test(text)) return 'ja-JP'; // Japanese hiragana/katakana
    if (/[\u0900-\u097F]/.test(text)) return 'hi-IN'; // Hindi/Devanagari
    if (/[¿¡ñáéíóúü]/.test(text)) return 'es-ES'; // Spanish indicators
    if (/[àâäéèêëîïôöùûüÿç]/.test(text)) return 'fr-FR'; // French indicators
    if (/[äöüß]/.test(text)) return 'de-DE'; // German indicators
    if (/[àèéìíîòóù]/.test(text)) return 'it-IT'; // Italian indicators
    if (/[ãáâàéêíóôõú]/.test(text)) return 'pt-BR'; // Portuguese indicators
    
    // Check for common Urdu words
    if (/\b(میں|آپ|ہے|کے|کو|سے|پر|اور|یہ|وہ|کہ|کیا|تھا|ہوں|ہیں|کرتے|کریں|بہت|اچھا|اچھے|ریستوران|کہاں|یہاں|وہاں)\b/.test(text)) {
      return 'ur-PK';
    }
    
    // Default fallback
    const savedLanguage = localStorage.getItem('aiCompanionLanguage');
    return savedLanguage || navigator.language || 'en-US';
  };

  // Urdu to phonetic English helper for better pronunciation
  const transliterateUrduToPhonetic = (text: string): string => {
    const urduToPhonetic: { [key: string]: string } = {
      'میں': 'mein',
      'آپ': 'aap',
      'ہے': 'hai',
      'کے': 'kay',
      'کو': 'ko',
      'سے': 'say',
      'پر': 'par',
      'اور': 'aur',
      'یہ': 'yeh',
      'وہ': 'woh',
      'کہ': 'keh',
      'کیا': 'kya',
      'تھا': 'tha',
      'ہوں': 'hun',
      'ہیں': 'hain',
      'کرتے': 'kartay',
      'کریں': 'karain',
      'بہت': 'bohot',
      'اچھا': 'achha',
      'اچھے': 'achhay',
      'ریستوران': 'restaurant',
      'کہاں': 'kahan',
      'یہاں': 'yahan',
      'وہاں': 'wahan',
      'کھانا': 'khana',
      'پانی': 'pani',
      'شکریہ': 'shukriya',
      'نمسکار': 'namaste',
      'سلام': 'salam'
    };

    let transliterated = text;
    Object.entries(urduToPhonetic).forEach(([urdu, phonetic]) => {
      transliterated = transliterated.replace(new RegExp(urdu, 'g'), phonetic);
    });
    
    return transliterated;
  };

  const speakMessage = (text: string, detectedLanguage?: string) => {
    console.log('=== SPEECH DEBUG ===');
    console.log('Window available:', typeof window !== 'undefined');
    console.log('SpeechSynthesis available:', typeof window !== 'undefined' && 'speechSynthesis' in window);
    console.log('Speech enabled:', speechEnabled);
    console.log('Text to speak:', text.substring(0, 50) + '...');

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.log('❌ Speech synthesis not supported');
      return;
    }

    if (!speechEnabled) {
      console.log('❌ Speech is disabled');
      return;
    }

    try {
      // Force reset speech synthesis
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        console.log('Canceling existing speech...');
        window.speechSynthesis.cancel();
      }

      // Small delay to ensure clean state
      setTimeout(() => {
        // Use detected language from text analysis or fallback to saved preference
        const userLanguage = detectedLanguage || localStorage.getItem('aiCompanionLanguage') || navigator.language || 'en-US';
        console.log('Using language for speech:', userLanguage, 'Detected from text:', detectedLanguage);
        
        // Use phonetic transliteration for Urdu if no proper Urdu voice is available
        let speechText = text;
        const isUrdu = detectedLanguage === 'ur-PK' || detectedLanguage === 'ur-IN';
        
        if (isUrdu) {
          const voices = window.speechSynthesis.getVoices();
          const hasUrduVoice = voices.some(v => v.lang.startsWith('ur'));
          const hasHindiVoice = voices.some(v => v.lang.startsWith('hi'));
          
          // If no Urdu or Hindi voices, use phonetic transliteration with English voice
          if (!hasUrduVoice && !hasHindiVoice) {
            speechText = transliterateUrduToPhonetic(text);
            console.log('Using phonetic transliteration:', speechText);
          }
        }
        
        const utterance = new SpeechSynthesisUtterance(speechText);
        
        // Set voice properties
        utterance.rate = 0.8;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        utterance.lang = userLanguage;
        
        // Load voices and set preferred voice based on user language
        const voices = window.speechSynthesis.getVoices();
        console.log('Available voices:', voices.length);
        console.log('All available voices:', voices.map(v => `${v.name} (${v.lang})`));
        
        if (voices.length > 0) {
          // Get language prefix (e.g., 'en' from 'en-US')
          const langPrefix = userLanguage.split('-')[0];
          
          // Multi-language voice selection with female preference
          let preferredVoice;
          
          if (langPrefix === 'en') {
            // English voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Samantha') && voice.lang.startsWith('en')) ||
              voices.find(voice => voice.name.includes('Karen') && voice.lang.startsWith('en')) ||
              voices.find(voice => voice.name.includes('Google US English Female')) ||
              voices.find(voice => voice.name.includes('Google UK English Female')) ||
              voices.find(voice => voice.name.includes('Zira') && voice.lang.startsWith('en')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('en'));
          } else if (langPrefix === 'es') {
            // Spanish voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Mónica') && voice.lang.startsWith('es')) ||
              voices.find(voice => voice.name.includes('Paulina') && voice.lang.startsWith('es')) ||
              voices.find(voice => voice.name.includes('Google español Female')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('es'));
          } else if (langPrefix === 'fr') {
            // French voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Amélie') && voice.lang.startsWith('fr')) ||
              voices.find(voice => voice.name.includes('Virginie') && voice.lang.startsWith('fr')) ||
              voices.find(voice => voice.name.includes('Google français Female')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('fr'));
          } else if (langPrefix === 'de') {
            // German voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Anna') && voice.lang.startsWith('de')) ||
              voices.find(voice => voice.name.includes('Petra') && voice.lang.startsWith('de')) ||
              voices.find(voice => voice.name.includes('Google Deutsch Female')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('de'));
          } else if (langPrefix === 'ja') {
            // Japanese voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Kyoko') && voice.lang.startsWith('ja')) ||
              voices.find(voice => voice.name.includes('Google 日本語 Female')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('ja'));
          } else if (langPrefix === 'zh') {
            // Chinese voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Ting-Ting') && voice.lang.startsWith('zh')) ||
              voices.find(voice => voice.name.includes('Google 普通话 Female')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('zh'));
          } else if (langPrefix === 'ur') {
            // Urdu voices with female preference - fallback to Hindi or Arabic if Urdu not available
            preferredVoice = 
              voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('ur')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('ur')) ||
              voices.find(voice => voice.lang === 'ur-PK') ||
              voices.find(voice => voice.lang === 'ur-IN') ||
              // Fallback to Hindi for better pronunciation of similar sounds
              voices.find(voice => voice.lang.startsWith('hi')) ||
              voices.find(voice => voice.lang === 'hi-IN') ||
              // Fallback to Arabic as another related script
              voices.find(voice => voice.lang.startsWith('ar'));
          } else if (langPrefix === 'ar') {
            // Arabic voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('ar')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('ar'));
          } else if (langPrefix === 'hi') {
            // Hindi voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('hi')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('hi'));
          } else if (langPrefix === 'it') {
            // Italian voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Alice') && voice.lang.startsWith('it')) ||
              voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('it')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('it'));
          } else if (langPrefix === 'pt') {
            // Portuguese voices with female preference
            preferredVoice = 
              voices.find(voice => voice.name.includes('Fernanda') && voice.lang.startsWith('pt')) ||
              voices.find(voice => voice.name.includes('Female') && voice.lang.startsWith('pt')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith('pt'));
          } else {
            // Generic language matching with female preference
            preferredVoice = 
              voices.find(voice => voice.lang === userLanguage && voice.name.toLowerCase().includes('female')) ||
              voices.find(voice => voice.lang === userLanguage) ||
              voices.find(voice => voice.lang.startsWith(langPrefix)) ||
              voices.find(voice => voice.lang.startsWith('en')) ||
              voices[0];
          }
          
          console.log('Language detected:', userLanguage, 'Language prefix:', langPrefix);
          console.log('Available Urdu voices:', voices.filter(v => v.lang.startsWith('ur')));
          console.log('Available Hindi voices:', voices.filter(v => v.lang.startsWith('hi')));
          console.log('Available Arabic voices:', voices.filter(v => v.lang.startsWith('ar')));
          console.log('Selected voice:', preferredVoice?.name || 'Default', 'Language:', preferredVoice?.lang);
          
          utterance.voice = preferredVoice;
          
          if (preferredVoice) {
            console.log('Voice set to:', preferredVoice.name, 'for language:', preferredVoice.lang);
          } else {
            console.log('No preferred voice found, using browser default');
          }
        }
        
        utterance.onstart = () => {
          console.log('✅ Speech started successfully');
          setIsSpeaking(true);
        };
        
        utterance.onend = () => {
          console.log('✅ Speech ended');
          setIsSpeaking(false);
        };
        
        utterance.onerror = (event) => {
          console.error('❌ Speech error:', event.error);
          setIsSpeaking(false);
        };

        // Force speak
        console.log('🔊 Starting speech synthesis...');
        window.speechSynthesis.speak(utterance);
        
        // Backup check
        setTimeout(() => {
          if (!window.speechSynthesis.speaking && !isSpeaking) {
            console.log('⚠️ Speech may have failed to start');
          }
        }, 1000);
      }, 100);

    } catch (error) {
      console.error('❌ Speech synthesis error:', error);
      setIsSpeaking(false);
    }
  };

  const toggleSpeech = () => {
    const newState = !speechEnabled;
    setSpeechEnabled(newState);
    
    // Save to localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('aiCompanionVoiceEnabled', JSON.stringify(newState));
    }
    
    // Stop any current speech
    if (isSpeaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    
    // Test speech when enabling voice
    if (newState) {
      console.log('Voice enabled - testing speech');
      setTimeout(() => {
        speakMessage("Voice enabled! I can now speak my responses to you.");
      }, 500);
    }
    
    console.log('Voice toggle:', newState ? 'ENABLED' : 'DISABLED');
  };

  const stopSpeaking = () => {
    if (isSpeaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <Button
          onClick={() => setIsOpen(true)}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-full w-14 h-14 shadow-lg hover:shadow-xl transition-all duration-300 animate-pulse"
        >
          <MessageCircle className="w-6 h-6" />
        </Button>
        <div className="absolute -top-12 right-0 bg-black/80 text-white text-xs px-3 py-1 rounded-lg opacity-0 hover:opacity-100 transition-opacity">
          AI Travel Companion
        </div>
      </div>
    );
  }

  return (
    <div className={`fixed bottom-6 right-6 z-50 ${isMinimized ? 'w-80' : 'w-96'} transition-all duration-300`}>
      <Card className="bg-white dark:bg-gray-900 shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white p-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="relative">
              <Avatar className="w-10 h-10 border-2 border-white">
                <AvatarFallback className="bg-yellow-500 text-white">🧭</AvatarFallback>
              </Avatar>
              <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></div>
            </div>
            <div>
              <h3 className="font-semibold text-lg">AI Travel Companion</h3>
              {userLocation && (
                <div className="flex items-center space-x-1 text-xs opacity-90">
                  <MapPin className="w-3 h-3" />
                  <span>{userLocation.city}, {userLocation.country}</span>
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              size="sm"
              variant="ghost"
              className="text-white hover:bg-white/20"
              onClick={() => setIsMinimized(!isMinimized)}
            >
              {isMinimized ? <Maximize2 className="w-4 h-4" /> : <Minimize2 className="w-4 h-4" />}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-white hover:bg-white/20"
              onClick={() => setIsOpen(false)}
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {!isMinimized && (
          <>
            {/* Messages */}
            <CardContent className="p-0">
              <div className="h-96 overflow-y-auto p-4 space-y-4">
                {messages.map((message, index) => (
                  <div
                    key={index}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[80%] p-3 rounded-lg ${
                        message.role === 'user'
                          ? 'bg-blue-600 text-white ml-4'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 mr-4'
                      }`}
                    >
                      <div className="whitespace-pre-wrap text-sm">{message.content}</div>
                      <div className={`text-xs mt-1 opacity-70 ${
                        message.role === 'user' ? 'text-blue-100' : 'text-gray-500'
                      }`}>
                        {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
                
                {isTyping && (
                  <div className="flex justify-start">
                    <div className="bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 p-3 rounded-lg mr-4">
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
            </CardContent>

            {/* Location Progress Indicator */}
            {locationRetrying && (
              <div className="px-4 pb-2">
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3">
                  <div className="flex items-center space-x-3">
                    <div className="flex-shrink-0">
                      <MapPin className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-pulse" />
                    </div>
                    <div className="flex-1">
                      <div className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                        Detecting your location...
                      </div>
                      <div className="w-full bg-blue-200 dark:bg-blue-800 rounded-full h-2">
                        <div 
                          className="bg-blue-600 dark:bg-blue-400 h-2 rounded-full transition-all duration-300"
                          style={{ width: `${locationProgress}%` }}
                        ></div>
                      </div>
                      <div className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                        {locationProgress}% complete
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Location Retry Button */}
            {showLocationRetry && !locationRetrying && (
              <div className="px-4 pb-2">
                <Button
                  size="sm"
                  onClick={() => getUserLocation(true)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Compass className="w-4 h-4 mr-2" />
                  Try Location Detection Again
                </Button>
              </div>
            )}

            {/* Quick Actions */}
            {messages.length <= 1 && (
              <div className="px-4 pb-2">
                <div className="text-xs text-gray-500 mb-2">Quick Actions:</div>
                <div className="grid grid-cols-3 gap-2">
                  {quickActions.map((action, index) => (
                    <Button
                      key={index}
                      size="sm"
                      variant="outline"
                      className="text-xs p-2 h-auto flex flex-col items-center space-y-1"
                      onClick={() => handleQuickAction(action)}
                    >
                      <action.icon className="w-4 h-4" />
                      <span className="text-[10px]">{action.label}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* AI Suggestions */}
            {suggestions.length > 0 && (
              <div className="px-4 pb-2 border-t border-gray-100 dark:border-gray-800">
                <div className="text-xs text-gray-500 mb-2">AI Suggestions:</div>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((suggestion, index) => (
                    <Button
                      key={index}
                      size="sm"
                      variant="outline"
                      className="text-xs h-7 px-2 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/40"
                      onClick={() => handleSuggestionClick(suggestion)}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Voice Controls */}
            <div className="p-3 bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
              {/* Voice Status Bar */}
              <div className="mb-2 p-2 bg-white dark:bg-gray-900 rounded border">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Voice Status:</span>
                  <div className="flex items-center space-x-2">
                    {isSpeaking && (
                      <span className="text-blue-600 flex items-center">
                        <div className="w-1 h-1 bg-blue-500 rounded-full mr-1 animate-pulse"></div>
                        Speaking
                      </span>
                    )}
                    {isListening && (
                      <span className="text-red-600 flex items-center">
                        <div className="w-1 h-1 bg-red-500 rounded-full mr-1 animate-pulse"></div>
                        Listening
                      </span>
                    )}
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      speechEnabled 
                        ? 'bg-green-100 text-green-700' 
                        : 'bg-gray-100 text-gray-500'
                    }`}>
                      {speechEnabled ? 'Voice ON' : 'Voice OFF'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-center space-x-2">
                <Button
                  size="sm"
                  variant={isListening ? "default" : "outline"}
                  onClick={isListening ? stopListening : startListening}
                  disabled={chatMutation.isPending}
                  className={`${isListening ? 'bg-red-500 hover:bg-red-600 text-white' : ''}`}
                >
                  {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  <span className="text-xs ml-1">{isListening ? 'Stop' : 'Talk'}</span>
                </Button>
                
                <Button
                  size="sm"
                  variant={speechEnabled ? "default" : "outline"}
                  onClick={toggleSpeech}
                  className={`transition-all duration-200 ${
                    speechEnabled 
                      ? 'bg-green-500 hover:bg-green-600 text-white border-green-500' 
                      : 'bg-gray-100 hover:bg-gray-200 text-gray-600'
                  }`}
                >
                  {speechEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                  <span className="text-xs ml-1">{speechEnabled ? 'ON' : 'OFF'}</span>
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    console.log('🎙️ Initiating voice conversation...');
                    speakMessage("Voice conversation ready! I'm here to help with all your travel questions. Go ahead and ask me anything!");
                  }}
                  className="bg-purple-50 border-purple-200 text-purple-700"
                >
                  <Volume2 className="w-4 h-4" />
                  <span className="text-xs ml-1">Start Voice</span>
                </Button>

                {isSpeaking && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={stopSpeaking}
                    className="bg-orange-50 border-orange-200"
                  >
                    <VolumeX className="w-4 h-4" />
                    <span className="text-xs ml-1">Stop</span>
                  </Button>
                )}
              </div>
            </div>

            {/* Input */}
            <div className="border-t border-gray-200 dark:border-gray-700 p-4">
              <div className="flex space-x-2">
                <Input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder={isListening ? "Listening..." : "Ask me anything about travel..."}
                  className="flex-1"
                  disabled={chatMutation.isPending || isListening}
                />
                <Button
                  onClick={handleSendMessage}
                  disabled={!input.trim() || chatMutation.isPending || isListening}
                  className="bg-blue-600 hover:bg-blue-700"
                >
                  <Send className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </>
        )}

        {isMinimized && (
          <div className="p-4 text-center">
            <div className="text-sm text-gray-600 dark:text-gray-400">
              AI Travel Companion is ready to help!
            </div>
            <Button
              size="sm"
              className="mt-2 bg-blue-600 hover:bg-blue-700"
              onClick={() => setIsMinimized(false)}
            >
              Start Chatting
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
});

AITravelGuru.displayName = 'AITravelGuru';

export default AITravelGuru;