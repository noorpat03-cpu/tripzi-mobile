import { useState, useRef, useEffect } from "react";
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
  VolumeX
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

export default function AITravelGuru() {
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
  const [showLocationPrompt, setShowLocationPrompt] = useState(false);
  const { user, isAuthenticated } = useAuth();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);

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

  // Initialize with welcome message and show location prompt
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      initializeGuru();
    }
  }, [isOpen]);

  // Show location prompt after welcome message is added
  useEffect(() => {
    console.log('Location prompt check:', { 
      isOpen, 
      messagesLength: messages.length, 
      userLocation, 
      showLocationPrompt 
    });
    if (isOpen && messages.length === 1 && !userLocation && !showLocationPrompt) {
      console.log('Setting location prompt to show in 2 seconds');
      setTimeout(() => {
        console.log('Showing location prompt now');
        setShowLocationPrompt(true);
      }, 2000);
    }
  }, [isOpen, messages.length, userLocation, showLocationPrompt]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  const getUserLocation = () => {
    console.log("🌍 Getting user location...");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          console.log("📍 Location coordinates:", { latitude, longitude });
          
          try {
            // Try multiple geocoding services for better reliability
            let locationData: LocationData | null = null;
            
            // First try BigDataCloud
            try {
              const response = await fetch(
                `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
              );
              const data = await response.json();
              console.log("🗺️ BigDataCloud response:", data);
              
              if (data.city || data.locality) {
                locationData = {
                  city: data.city || data.locality || "Unknown City",
                  country: data.countryName || "Unknown Country",
                  coordinates: { lat: latitude, lng: longitude }
                };
              }
            } catch (error) {
              console.log("BigDataCloud failed, trying alternative...");
            }
            
            // Fallback to OpenStreetMap Nominatim if BigDataCloud fails
            if (!locationData) {
              try {
                const response = await fetch(
                  `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=en`
                );
                const data = await response.json();
                console.log("🗺️ Nominatim response:", data);
                
                const city = data.address?.city || data.address?.town || data.address?.village || 
                           data.address?.municipality || data.display_name?.split(',')[0] || "Your Location";
                const country = data.address?.country || "Unknown Country";
                
                locationData = {
                  city,
                  country,
                  coordinates: { lat: latitude, lng: longitude }
                };
              } catch (error) {
                console.log("Nominatim also failed");
              }
            }
            
            // If we still don't have location data, use coordinates
            if (!locationData) {
              locationData = {
                city: `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`,
                country: "Unknown",
                coordinates: { lat: latitude, lng: longitude }
              };
            }
            
            console.log("✅ Final location data:", locationData);
            setUserLocation(locationData);
            setShowLocationPrompt(false);
            
            // Notify guru about location when detected
            sendLocationUpdate(locationData);
            
            // Add a location confirmation message
            const locationMessage: Message = {
              role: 'assistant',
              content: `Perfect! I can see you're in ${locationData.city}, ${locationData.country}. Now I can give you personalized recommendations for local restaurants, attractions, and travel tips specific to your area!`,
              timestamp: new Date(),
              location: locationData
            };
            setMessages(prev => [...prev, locationMessage]);
          } catch (error) {
            console.error("❌ Location detection failed:", error);
            setShowLocationPrompt(false);
            
            // Still provide a helpful message
            const locationMessage: Message = {
              role: 'assistant',
              content: "I couldn't automatically detect your exact location, but that's okay! Just tell me what city you're in or exploring, and I can give you great local recommendations.",
              timestamp: new Date()
            };
            setMessages(prev => [...prev, locationMessage]);
          }
        },
        (error) => {
          console.log("❌ Location access denied:", error);
          setShowLocationPrompt(false);
          // Show a friendly message about location access
          const locationMessage: Message = {
            role: 'assistant',
            content: "No worries! I'd love to give you location-specific recommendations. Feel free to tell me where you are or what city you're exploring, and I can help you find the best spots around there.",
            timestamp: new Date()
          };
          setMessages(prev => [...prev, locationMessage]);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000
        }
      );
    } else {
      console.log("❌ Geolocation not supported");
      setShowLocationPrompt(false);
      
      const locationMessage: Message = {
        role: 'assistant',
        content: "Your browser doesn't support location detection, but no problem! Just tell me what city you're in and I can help you explore it.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, locationMessage]);
    }
  };

  const handleLocationRequest = () => {
    console.log("🔘 Location request button clicked");
    getUserLocation();
  };

  const handleLocationSkip = () => {
    console.log("🔘 Location skip button clicked");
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
        throw new Error('Failed to get response from travel companion');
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
    onError: (error) => {
      console.error('AI Travel Companion error:', error);
      console.error('Error details:', error.message);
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
    { icon: Utensils, label: "Find Restaurants", query: "Find good restaurants near me" },
    { icon: Compass, label: "Explore Nearby", query: "What interesting places can I visit nearby?" },
    { icon: Globe, label: "Translate", query: "Help me translate common travel phrases" },
    { icon: Camera, label: "Photo Spots", query: "Where are the best photo spots around here?" },
    { icon: Clock, label: "Plan Itinerary", query: "Help me plan a day itinerary" },
    { icon: Star, label: "Local Tips", query: "Give me insider tips for this area" }
  ];

  const handleQuickAction = (query: string) => {
    sendMessage(query);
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
                      onClick={() => handleQuickAction(action.query)}
                    >
                      <action.icon className="w-4 h-4" />
                      <span className="text-[10px]">{action.label}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Location Permission Prompt */}
            {showLocationPrompt && (
              <div className="px-4 pb-2 border-t border-gray-100 dark:border-gray-800">
                {console.log("📍 Location prompt is rendering")}
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-3">
                  <div className="flex items-start space-x-2">
                    <MapPin className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-1">
                        Enable Location for Better Recommendations
                      </h4>
                      <p className="text-xs text-blue-700 dark:text-blue-200 mb-3">
                        I can provide personalized restaurant recommendations, local attractions, and travel tips specific to your current location.
                      </p>
                      <div className="flex space-x-2">
                        <Button
                          size="sm"
                          onClick={handleLocationRequest}
                          className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 h-auto"
                        >
                          <MapPin className="w-3 h-3 mr-1" />
                          Share Location
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleLocationSkip}
                          className="text-xs px-3 py-1 h-auto border-blue-300 text-blue-700 hover:bg-blue-50"
                        >
                          Not Now
                        </Button>
                      </div>
                    </div>
                  </div>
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
              AI Travel Guru is ready to help!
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
}