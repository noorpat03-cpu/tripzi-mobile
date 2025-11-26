import { useState, useRef, useEffect, forwardRef, useImperativeHandle, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { auth } from "@/lib/firebase";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useToast } from "@/hooks/use-toast";
import { 
  MessageCircle, 
  MessageSquare,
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
  RotateCcw,
  Radio,
  Paperclip,
  FileText,
  Upload,
  Loader2,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { puterTTS } from "@/lib/puterTTS";
import { detectUserMessageLanguage, detectExplicitLanguageRequest } from "@/lib/languageDetection";
import { getVoiceForPersonality } from "@/lib/voiceMapping";
import { useVoicePreference } from "@/hooks/useVoicePreference";
import { classifyGPSAccuracy } from "@/contexts/LocationSharingContext";

// Helper function to parse markdown links and convert them to clickable links
function parseMarkdownLinks(text: string): (string | JSX.Element)[] {
  const parts: (string | JSX.Element)[] = [];
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIndex = 0;
  let match;
  let keyCounter = 0;

  while ((match = linkRegex.exec(text)) !== null) {
    // Add text before the link
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    
    // Add the clickable link
    const linkText = match[1];
    const linkUrl = match[2];
    parts.push(
      <a
        key={`link-${keyCounter++}`}
        href={linkUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-blue-300 hover:text-blue-200 underline font-medium transition-colors"
      >
        {linkText}
      </a>
    );
    
    lastIndex = match.index + match[0].length;
  }
  
  // Add remaining text after the last link
  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  
  return parts.length > 0 ? parts : [text];
}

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
  accuracy?: {
    meters: number;
    type: 'GPS' | 'WiFi' | 'Cellular' | 'IP' | 'Unknown';
    quality: 'excellent' | 'good' | 'fair' | 'poor';
  };
}

interface AITravelGuruRef {
  expandChat: () => void;
}

interface AITravelGuruProps {
  navigateOnClose?: boolean;
  forceOpen?: boolean;
  embedded?: boolean;
}

function AITravelGuruComponent(props: AITravelGuruProps, ref: any) {
  const { navigateOnClose = false, forceOpen = false, embedded = false } = props;
  const [location, navigate] = useLocation();
  const [isOpen, setIsOpen] = useState(forceOpen);

  // Debug logging to see what's happening
  useEffect(() => {
    console.log('AITravelGuru props:', { forceOpen, embedded, navigateOnClose });
    console.log('AITravelGuru state:', { isOpen });
  }, [forceOpen, embedded, navigateOnClose, isOpen]);

  // Handle forceOpen prop changes
  useEffect(() => {
    if (forceOpen && !isOpen) {
      console.log('Force opening AITravelGuru due to forceOpen prop');
      setIsOpen(true);
    }
  }, [forceOpen, isOpen]);
  const [isMinimized, setIsMinimized] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [userLocation, setUserLocation] = useState<LocationData | null>(null);
  
  // Subscribe to location sharing updates from sessionStorage
  useEffect(() => {
    const checkSharedLocation = () => {
      const sharedLocation = sessionStorage.getItem('active_location_sharing');
      if (sharedLocation) {
        try {
          const locationData = JSON.parse(sharedLocation);
          console.log('[AI Companion] Received shared location:', locationData);
          if (locationData.city && locationData.coordinates) {
            setUserLocation(locationData);
          }
        } catch (e) {
          console.error('[AI Companion] Failed to parse shared location:', e);
        }
      }
    };
    
    // Check immediately
    checkSharedLocation();
    
    // Check periodically for updates
    const interval = setInterval(checkSharedLocation, 2000);
    
    return () => clearInterval(interval);
  }, []);

  // Override setIsOpen when forceOpen is true (for embedded mode)
  const controlledSetIsOpen = (value: boolean) => {
    if (!forceOpen) {
      setIsOpen(value);
    }
  };
  const [isTyping, setIsTyping] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false); // Track if audio is actively playing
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
  
  // Active language for AI responses (can be different from UI language)
  // Defaults to en-US, changes when user writes in different language or explicitly requests it
  const [activeResponseLanguage, setActiveResponseLanguage] = useState<string>('en-US');
  
  // Voice preference: 'elevenlabs' for Numa (premium voice), 'puter' for Rachel (free), 'browser' for system voice
  const [voicePreference, setVoicePreference] = useState<'puter' | 'elevenlabs' | 'browser'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('aiCompanionVoicePreference');
      return (saved as 'puter' | 'elevenlabs' | 'browser') || 'elevenlabs';
    }
    return 'elevenlabs';
  });
  
  // Rachel personality/voice style for Google Cloud TTS
  const [rachelPersonality, setRachelPersonality] = useState<'calm' | 'enthusiastic' | 'professional' | 'warm'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('rachelPersonality');
      console.log('🎭 Initial rachelPersonality from localStorage:', saved);
      return (saved as 'calm' | 'enthusiastic' | 'professional' | 'warm') || 'calm';
    }
    return 'calm';
  });

  // Voice preference management using the new hook
  const { gender, personality, setSessionGender, hasSessionOverride } = useVoicePreference();

  // Sync database voice preferences with local state when they load
  useEffect(() => {
    // Only sync if we have a database preference AND no active session override from the UI
    if (personality && !hasSessionOverride) {
      console.log('🔄 Syncing voice preference from database:', { personality, gender });
      console.log('🔄 Setting rachelPersonality to:', personality);
      setRachelPersonality(personality as 'calm' | 'enthusiastic' | 'professional' | 'warm');
      // Also update localStorage to keep them in sync
      localStorage.setItem('rachelPersonality', personality);
      console.log('✅ rachelPersonality synced:', personality);
    }
  }, [personality, hasSessionOverride]);

  // Puter authentication status
  const [puterAuthenticated, setPuterAuthenticated] = useState<boolean>(false);
  const [checkingPuterAuth, setCheckingPuterAuth] = useState<boolean>(false);
  
  // Voice selection state and options
  // Default voice: Rachel (ElevenLabs) - calm, soothing female voice
  // Available ElevenLabs voices for future updates:
  // - 'pNInz6obpgDQGcFmaJgB' = Adam (Warm male)
  // - 'EXAVITQu4vr4xnSDxMaL' = Bella (Professional female)
  // - '21m00Tcm4TlvDq8ikWAM' = Rachel (Calm female) ← CURRENT DEFAULT
  // - 'TxGEqnHWrfWFTfGW9XjX' = Josh (Professional male)
  // - 'yoZ06aMxZJJ28mfd3POQ' = Sam (Energetic male)
  const DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM'; // Rachel



  // Track last spoken text for replay functionality
  const [lastSpokenText, setLastSpokenText] = useState<string>('');

  const [locationRetrying, setLocationRetrying] = useState(false);
  const [locationProgress, setLocationProgress] = useState(0);
  const [showLocationRetry, setShowLocationRetry] = useState(false);
  const [audioSupported, setAudioSupported] = useState(false);
  const [isPWA, setIsPWA] = useState(false);
  const [mobileRestrictions, setMobileRestrictions] = useState({
    speechRecognition: false,
    speechSynthesis: false,
    requiresInteraction: false
  });
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [showAudioUnlockButton, setShowAudioUnlockButton] = useState(false);
  // Feature 2: File upload state
  const [uploadedFile, setUploadedFile] = useState<{
    artifactId: string;
    fileName: string;
    summary: string;
    fileType: string;
  } | null>(null);
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const listeningTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastTranscriptRef = useRef<string>('');
  const wasInterruptedRef = useRef<boolean>(false); // Track if Rachel was interrupted mid-speech
  
  // CRITICAL FIX: Track ALL active audio instances to prevent overlap
  const activeAudioInstances = useRef<Set<HTMLAudioElement>>(new Set());
  const conversationContextRef = useRef<string>(''); // Track conversation flow for context
  
  // MUTEX: Prevent concurrent TTS requests that cause audio overlap
  const ttsInProgressRef = useRef<boolean>(false);
  const ttsAbortControllerRef = useRef<AbortController | null>(null);
  const ttsTokenRef = useRef<number>(0); // Unique token for each TTS request
  
  // iOS Speech Recognition Fix: Track user intent vs auto-end events
  const isMicHeldRef = useRef<boolean>(false); // True when user is actively holding mic button
  const manualStopRequestedRef = useRef<boolean>(false); // True when user releases button
  const transcriptBufferRef = useRef<string>(''); // Accumulate final transcripts across auto-restarts

  // Camera capture state and refs
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [suggestionPageIndex, setSuggestionPageIndex] = useState(0);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraFacingMode, setCameraFacingMode] = useState<'user' | 'environment'>('environment');
  const [capturedImagePreview, setCapturedImagePreview] = useState<string | null>(null);
  const [permissionGranted, setPermissionGranted] = useState(false);
  const [requestingPermission, setRequestingPermission] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Cleanup when modal closes
  useEffect(() => {
    if (!showCameraModal) {
      stopCamera();
      setCapturedImagePreview(null);
    }
  }, [showCameraModal]);

  // Expose expandChat method to parent component
  useImperativeHandle(ref, () => ({
    expandChat: () => {
      controlledSetIsOpen(true);
      setIsMinimized(false);
    }
  }));

  // Detect mobile and PWA environment
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // Check if running in PWA mode
    const isInPWA = window.matchMedia('(display-mode: standalone)').matches || 
                    (window.navigator as any).standalone === true ||
                    document.referrer.includes('android-app://');
    setIsPWA(isInPWA);

    // Detect mobile device
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    
    // ⚠️ iOS PWA: Camera not supported - warn user
    if (isIOS && isInPWA) {
      console.warn('⚠️ iOS PWA detected - Camera API not available in standalone mode. Use Safari browser instead.');
    }

    // Check speech recognition support with mobile restrictions
    const hasWebkit = 'webkitSpeechRecognition' in window;
    const hasStandard = 'SpeechRecognition' in window;
    const speechRecognitionSupported = hasWebkit || hasStandard;
    
    // iOS PWA restriction: Speech Recognition doesn't work in PWAs
    // But allow it to work in regular browsers (Chrome, Firefox, etc.)
    const speechRecognitionWorks = speechRecognitionSupported && !(isIOS && isInPWA);

    // Check speech synthesis support
    const speechSynthesisSupported = 'speechSynthesis' in window;

    setMobileRestrictions({
      speechRecognition: speechRecognitionWorks,
      speechSynthesis: speechSynthesisSupported,
      requiresInteraction: isMobile
    });

    setAudioSupported(speechRecognitionWorks || speechSynthesisSupported);
    
    // iOS Safari requires audio unlock - show modal on mobile/tablet only
    const isTablet = /iPad|Android.*tablet/i.test(navigator.userAgent);
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    
    if ((isMobile || isTablet) && speechSynthesisSupported) {
      // Check if already unlocked in this session
      const hasUnlocked = sessionStorage.getItem('audioUnlocked');
      console.log('🔊 Audio unlock check:', {
        isMobile,
        isTablet,
        isSafari,
        hasUnlocked,
        willShowUnlockButton: !hasUnlocked,
        userAgent: navigator.userAgent
      });
      
      // Safari needs audio unlock more aggressively
      if (!hasUnlocked || (isSafari && hasUnlocked === 'skipped')) {
        console.log('⚠️ SHOWING AUDIO UNLOCK MODAL (Safari detected or not unlocked)');
        setShowAudioUnlockButton(true);
        setAudioUnlocked(false);
      } else if (hasUnlocked === 'true') {
        console.log('✅ Audio already unlocked from sessionStorage');
        setAudioUnlocked(true);
      }
    } else {
      console.log('🖥️ Not mobile, audio unlock not needed');
    }

    // Check Puter authentication status
    if (puterTTS.isAvailable()) {
      const isSignedIn = puterTTS.isAuthenticated();
      setPuterAuthenticated(isSignedIn);
      console.log('🎙️ Puter authentication status:', isSignedIn);
    }

    console.log('🎤 Mobile Audio Detection:', {
      browser: navigator.userAgent,
      isMobile,
      isIOS,
      isInPWA,
      hasWebkit,
      hasStandard,
      speechRecognitionSupported,
      speechRecognitionWorks,
      speechSynthesisSupported,
      requiresInteraction: isMobile,
      finalMicStatus: speechRecognitionWorks ? '✅ ENABLED' : '❌ DISABLED'
    });
    
    // CRITICAL DEBUG: Alert user if mic disabled
    if (!speechRecognitionWorks && speechRecognitionSupported) {
      console.error('⚠️ SPEECH RECOGNITION DISABLED - PWA detected on iOS. This is a browser limitation.');
      console.error('   To use voice: Open in Safari browser (not as installed app)');
    } else if (!speechRecognitionSupported) {
      console.error('❌ SPEECH RECOGNITION NOT SUPPORTED in this browser');
      console.error('   Supported browsers: Chrome, Edge, Safari');
      console.error('   Current browser:', navigator.userAgent);
    }
    
    // Show iOS disclaimer once per session
    if (isIOS && !sessionStorage.getItem('iosDisclaimerShown')) {
      setTimeout(() => {
        toast({
          title: "iOS Voice Tips 💡",
          description: "Tap the mic button to unlock Rachel's voice. Voice input may capture individual words on iOS Safari.",
          duration: 8000
        });
        sessionStorage.setItem('iosDisclaimerShown', 'true');
      }, 1500); // Delay so it doesn't interfere with other toasts
    }
  }, []);

  // Initialize speech recognition and synthesis with mobile-aware logic
  useEffect(() => {
    // Only initialize if at least one audio feature is available
    if (!mobileRestrictions.speechRecognition && !mobileRestrictions.speechSynthesis) {
      return; // No audio features available
    }

    // Try to setup speech recognition - sometimes it works even if browser reports it doesn't
    if (typeof window !== 'undefined' && 
        ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
      
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      
      // ENABLE CONTINUOUS MODE FOR ALL DEVICES
      // Push-to-talk mode: Recognition runs continuously while user holds button
      // User controls start/stop by holding/releasing the mic button
      recognitionRef.current!.continuous = true;  // Keep listening while button is held
      recognitionRef.current!.interimResults = true;  // Show what's being captured in real-time
      recognitionRef.current!.maxAlternatives = 3;  // Get multiple alternatives for better accuracy
      
      console.log('🎤 Speech recognition mode: CONTINUOUS (push-to-talk)');
      
      // Use selected language for speech recognition
      // IMPORTANT: iOS Safari uses this to determine which language model to use
      const savedLanguage = localStorage.getItem('aiCompanionLanguage');
      const userLanguage = savedLanguage || navigator.language || 'en-US';
      
      // For better accuracy, try to use the most specific language code
      // e.g., 'en-US' for American English, 'en-GB' for British English
      console.log('🌐 Setting speech recognition language to:', userLanguage);
      console.log('   Device language:', navigator.language);
      console.log('   Saved preference:', savedLanguage);
      
      recognitionRef.current!.lang = userLanguage;

      recognitionRef.current!.onstart = () => {
        const savedLanguage = localStorage.getItem('aiCompanionLanguage');
        const currentLang = savedLanguage || navigator.language || 'en-US';
        console.log('🎤 Speech recognition STARTED');
        console.log('   Language:', currentLang);
        console.log('   Mode: Push-to-talk (no timeout)');
        console.log('   Continuous:', recognitionRef.current!.continuous);
        console.log('   Interim results:', recognitionRef.current!.interimResults);
        setIsListening(true);
        lastTranscriptRef.current = '';
        
        // NO AUTO-TIMEOUT for push-to-talk mode
        // User controls when to stop by releasing the button
      };

      recognitionRef.current!.onresult = (event: any) => {
        console.log('🎤 Speech recognition result:', event.results.length, 'results');
        
        // iOS FIX: Accumulate FINAL transcripts only into buffer (persists across auto-restarts)
        // Show ALL transcripts (interim + final) in UI for real-time feedback
        let displayTranscript = '';
        
        for (let i = 0; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript;
          const confidence = result[0].confidence;
          
          if (result.isFinal) {
            console.log('✅ FINAL:', transcript, '(confidence:', confidence, ')');
            // Accumulate final transcripts into buffer (survives iOS auto-restart)
            transcriptBufferRef.current += transcript + ' ';
            console.log('📦 Buffer updated:', transcriptBufferRef.current);
          } else {
            console.log('⏳ INTERIM:', transcript);
          }
          
          displayTranscript += transcript + ' ';
          
          // Log alternatives if available (for debugging misrecognition)
          if (result.length > 1) {
            console.log('   📋 Alternatives:');
            for (let j = 1; j < Math.min(result.length, 3); j++) {
              console.log('      ' + (j+1) + '.', result[j].transcript, '(confidence:', result[j].confidence, ')');
            }
          }
        }
        
        const cleanDisplayTranscript = displayTranscript.trim();
        console.log('📝 DISPLAY TRANSCRIPT:', cleanDisplayTranscript);
        console.log('📏 Length:', cleanDisplayTranscript.length, 'characters');
        
        // Update UI with complete transcript (buffer + current interim)
        const completeTranscript = (transcriptBufferRef.current + cleanDisplayTranscript).trim();
        if (completeTranscript) {
          setInput(completeTranscript);
          lastTranscriptRef.current = completeTranscript;
        }
      };

      recognitionRef.current!.onerror = (event: any) => {
        console.error('❌ Speech recognition error:', event.error);
        
        // iOS FIX: Don't setIsListening(false) if mic is still held - let onend handle restart
        // Fatal errors: permission denied, no audio capture, unsupported language
        if (event.error === 'not-allowed' || 
            event.error === 'service-not-allowed' || 
            event.error === 'audio-capture' ||
            event.error === 'language-not-supported') {
          console.error('Fatal speech recognition error - stopping');
          setIsListening(false);
          isMicHeldRef.current = false;
          
          if (event.error === 'audio-capture') {
            toast({
              title: "🎤 No microphone detected",
              description: "Please check your microphone connection and try again.",
              variant: "destructive"
            });
          }
        } else if (event.error === 'no-speech') {
          console.log('No speech detected - mic ready for next try');
          // Don't setIsListening(false) - let onend handle it
        } else {
          console.error('Non-fatal recognition error - will let onend handle restart');
          // Don't setIsListening(false) if mic held - onend will auto-restart
          if (!isMicHeldRef.current) {
            setIsListening(false);
          }
        }
      };

      recognitionRef.current!.onend = () => {
        console.log('🎤 Speech recognition ENDED');
        console.log('🎯 Manual stop requested:', manualStopRequestedRef.current);
        console.log('🎯 Mic still held:', isMicHeldRef.current);
        console.log('📦 Buffer content:', transcriptBufferRef.current);
        
        // iOS FIX: Distinguish between user release vs iOS auto-end
        if (manualStopRequestedRef.current) {
          // USER RELEASED BUTTON - Send the message
          console.log('✅ USER RELEASED BUTTON - Sending message');
          setIsListening(false);
          
          const transcript = transcriptBufferRef.current.trim();
          console.log('📤 Final transcript length:', transcript.length, 'chars');
          console.log('📤 Sending transcript:', transcript);
          
          if (transcript) {
            // User spoke - send their message
            setTimeout(() => {
              sendMessage(transcript);
              setInput("");
              lastTranscriptRef.current = '';
              transcriptBufferRef.current = '';
              wasInterruptedRef.current = false;
              manualStopRequestedRef.current = false;
            }, 300);
          } else {
            // User didn't speak - released without saying anything
            console.log('⚠️ No transcript to send (empty or no speech detected)');
            
            // If Rachel was interrupted, ask if they want her to continue
            if (wasInterruptedRef.current) {
              console.log('💬 Rachel was interrupted - asking if user wants to continue');
              
              const followUpMessage: Message = {
                role: 'assistant',
                content: "Did you want to ask me something? Or should I continue where I left off?",
                timestamp: new Date()
              };
              
              setMessages(prev => [...prev, followUpMessage]);
              
              if (speechEnabled) {
                setTimeout(() => {
                  speakMessageWithElevenLabs(followUpMessage.content, activeResponseLanguage);
                }, 300);
              }
            }
            
            wasInterruptedRef.current = false;
            manualStopRequestedRef.current = false;
          }
        } else if (isMicHeldRef.current) {
          // iOS AUTO-END while user still holding button - Restart recognition
          console.log('🔄 iOS AUTO-END detected - Restarting recognition (mic still held)');
          
          // Keep isListening true in UI
          // Auto-restart with retry logic (iOS can be finicky with immediate restarts)
          const attemptRestart = (attempt: number = 1) => {
            const delay = attempt === 1 ? 200 : 300; // Backoff: 200ms first try, 300ms second
            
            setTimeout(() => {
              if (!isMicHeldRef.current) {
                // CRITICAL: User released mic during backoff - send the transcript!
                console.log('🛑 Mic released during auto-restart backoff - sending transcript');
                setIsListening(false);
                manualStopRequestedRef.current = false;
                
                const transcript = transcriptBufferRef.current.trim();
                if (transcript) {
                  console.log('📤 Sending buffered transcript:', transcript);
                  setTimeout(() => {
                    sendMessage(transcript);
                    setInput("");
                    lastTranscriptRef.current = '';
                    transcriptBufferRef.current = '';
                    wasInterruptedRef.current = false;
                  }, 100);
                }
                return;
              }
              
              try {
                console.log(`🔄 Auto-restart attempt ${attempt}/2...`);
                recognitionRef.current!.start();
                console.log('✅ Recognition auto-restarted successfully');
              } catch (error) {
                console.error(`❌ Auto-restart attempt ${attempt} failed:`, error);
                
                if (attempt < 2) {
                  // Retry once more with longer backoff
                  console.log('🔄 Retrying with longer backoff...');
                  attemptRestart(2);
                } else {
                  // Both attempts failed - give up gracefully
                  console.error('❌ Auto-restart failed after 2 attempts - giving up');
                  setIsListening(false);
                  isMicHeldRef.current = false;
                  
                  toast({
                    title: "🎤 Microphone stopped",
                    description: "Speech recognition stopped unexpectedly. Please try again.",
                    variant: "destructive"
                  });
                }
              }
            }, delay);
          };
          
          attemptRestart(1);
        } else {
          // Should not happen, but handle gracefully
          console.log('⚠️ Unexpected onend state - cleaning up');
          setIsListening(false);
          manualStopRequestedRef.current = false;
        }
      };
    }

    // Initialize speech synthesis only if supported
    if (mobileRestrictions.speechSynthesis && 
        typeof window !== 'undefined' && 
        'speechSynthesis' in window) {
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
  }, [mobileRestrictions]);

  // Initialize with welcome message only - wait for auth to load
  useEffect(() => {
    if (isOpen && messages.length === 0) {
      initializeGuru();
    }
  }, [isOpen, isAuthenticated, user]);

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
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost') {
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
        console.log("📍 GPS accuracy:", position.coords.accuracy, "meters");
        setLocationProgress(80);
        
        const { latitude, longitude, accuracy } = position.coords;
        
        const locationData: LocationData = {
          city: "Current Location",
          country: "Unknown",
          coordinates: { lat: latitude, lng: longitude },
          accuracy: classifyAccuracy(accuracy, 'GPS')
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
        
        console.log("📍 Location accuracy classification:", locationData.accuracy);
        
        setLocationProgress(100);
        setUserLocation(locationData);
        clearProgress();
        
        // Build accuracy message for user
        let accuracyInfo = '';
        if (locationData.accuracy) {
          const qualityEmoji = {
            'excellent': '🎯',
            'good': '✅',
            'fair': '⚠️',
            'poor': '❌'
          }[locationData.accuracy.quality];
          
          accuracyInfo = `\n\n${qualityEmoji} Location accuracy: ${locationData.accuracy.type} (${Math.round(locationData.accuracy.meters)}m, ${locationData.accuracy.quality})`;
          
          if (locationData.accuracy.quality === 'fair' || locationData.accuracy.quality === 'poor') {
            accuracyInfo += `\n\n💡 Tip: For better accuracy, make sure you've granted precise location permissions in your browser settings. Ask me "What's my location accuracy?" and I can guide you!`;
          }
        }
        
        const locationMessage: Message = {
          role: 'assistant',
          content: `Perfect! I can see you're in ${locationData.city}, ${locationData.country}. I can now provide personalized recommendations for your area!${accuracyInfo}`,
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

  // Helper function to classify GPS accuracy
  const classifyAccuracy = (accuracyMeters: number | null | undefined, source: 'GPS' | 'IP'): LocationData['accuracy'] => {
    if (!accuracyMeters && source === 'IP') {
      return {
        meters: 50000, // IP-based is very inaccurate (city-level)
        type: 'IP',
        quality: 'poor'
      };
    }
    
    if (!accuracyMeters) {
      return {
        meters: 0,
        type: 'Unknown',
        quality: 'poor'
      };
    }
    
    // Classify based on accuracy in meters
    if (accuracyMeters < 10) {
      return {
        meters: accuracyMeters,
        type: 'GPS',
        quality: 'excellent'
      };
    } else if (accuracyMeters < 50) {
      return {
        meters: accuracyMeters,
        type: 'GPS',
        quality: 'good'
      };
    } else if (accuracyMeters < 200) {
      return {
        meters: accuracyMeters,
        type: 'WiFi',
        quality: 'fair'
      };
    } else {
      return {
        meters: accuracyMeters,
        type: 'Cellular',
        quality: 'poor'
      };
    }
  };

  const tryIPLocation = async () => {
    try {
      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();
      
      if (data.city && data.country_name) {
        const locationData: LocationData = {
          city: data.city,
          country: data.country_name,
          coordinates: { lat: data.latitude, lng: data.longitude },
          accuracy: classifyAccuracy(null, 'IP')
        };
        
        setUserLocation(locationData);
        
        const ipLocationMessage: Message = {
          role: 'assistant',
          content: `Based on your IP location, it looks like you're in ${locationData.city}, ${locationData.country}. I can provide recommendations for this area! Let me know if this is correct or tell me your actual location.\n\n⚠️ Note: IP-based location is less accurate (city-level only). For precise recommendations, enable GPS location sharing!`,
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
      return null;
    };

    // Check for guest name in localStorage
    const guestName = localStorage.getItem('aiCompanionGuestName');
    const firstName = getFirstName();

    let welcomeMessage: Message;

    if (isAuthenticated && user) {
      // Fetch user's trips for personalized greeting
      let tripContext = '';
      try {
        const response = await fetch('/api/itineraries');
        if (response.ok) {
          const trips = await response.json();
          if (trips && trips.length > 0) {
            const recentTrip = trips[0];
            tripContext = ` I see you have a trip to ${recentTrip.cityName} planned - exciting!`;
          }
        }
      } catch (error) {
        console.log('Could not fetch trips for greeting:', error);
      }

      // Authenticated user - personalized greeting with trip awareness
      welcomeMessage = {
        role: 'assistant',
        content: `Hey there, ${firstName}! I'm Rachel, your AI travel companion, and I'm excited to help you explore!${tripContext}

I'm here to chat about travel, share recommendations, and help you discover amazing places. Whether you're looking for restaurants, attractions, or just want to know what's happening around you - I've got you covered!

What's on your travel mind today?`,
        timestamp: new Date()
      };
    } else if (guestName) {
      // Guest with saved name - personalized greeting
      welcomeMessage = {
        role: 'assistant',
        content: `Welcome back, ${guestName}! I'm Rachel, your AI travel companion, and I'm here to help you explore!

Whether you're looking for restaurants, attractions, or travel tips - I've got you covered!

What would you like to discover today?`,
        timestamp: new Date()
      };
    } else {
      // New guest - simple welcome (AI will ask for name naturally in conversation)
      welcomeMessage = {
        role: 'assistant',
        content: `Hey there! I'm Rachel, your AI travel companion. I'm here to help you discover amazing destinations, find great restaurants, and make your travel planning easier!

What can I help you explore today?`,
        timestamp: new Date()
      };
    }
    
    setMessages([welcomeMessage]);
  };

  // Query for user's journeys (to enable "Email my plan" button)
  const { data: userJourneys } = useQuery<any[]>({
    queryKey: ['/api/journeys', user?.claims?.sub],
    enabled: !!user?.claims?.sub,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    staleTime: 5 * 60 * 1000 // 5 minutes
  });

  // Email itinerary mutation
  const emailItineraryMutation = useMutation({
    mutationFn: async (data: { journeyId?: number; tripId?: number }) => {
      return await apiRequest("POST", "/api/rachel/email-itinerary", data);
    },
    onSuccess: () => {
      toast({
        title: "✅ Email Sent!",
        description: "Your itinerary has been sent to your email with PDF and calendar attachments.",
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "❌ Failed to Send Email",
        description: error.message || "Could not send your itinerary. Please try again.",
      });
    }
  });

  const chatMutation = useMutation({
    mutationFn: async ({ message, context }: { message: string; context?: any }) => {
      return await apiRequest("POST", "/api/travel-guru/chat", { 
        message, 
        context: {
          ...context,
          location: userLocation,
          userProfile: isAuthenticated ? user : null,
          guestName: !isAuthenticated ? localStorage.getItem('aiCompanionGuestName') : null,
          currentPage: window.location.pathname,
          detectedLanguage: activeResponseLanguage // Pass the active language to backend
        }
      });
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
      
      // 🎙️ VOICE CHANGE REQUEST - Check if backend requested a voice gender change
      if (data.voiceChangeRequest && data.voiceChangeRequest.requestedGender) {
        const requestedGender = data.voiceChangeRequest.requestedGender;
        console.log(`🎙️ Backend requested voice change to: ${requestedGender}`);
        
        // Update session gender preference
        setSessionGender(requestedGender);
        
        // Show toast notification
        const voiceNames = {
          male: 'male voice',
          female: 'Rachel'
        };
        toast({
          title: `🎙️ Switched to ${voiceNames[requestedGender]}`,
          description: requestedGender === 'male' 
            ? 'Now using male voice as requested' 
            : 'Switched back to Rachel voice',
          duration: 3000
        });
      }
      
      // Update suggestions from AI response
      if (data.suggestions && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
      
      // Speak the AI response if speech is enabled
      console.log('Response received - Speech enabled:', speechEnabled, 'Message available:', !!data.message);
      if (speechEnabled && data.message) {
        console.log('Speaking AI response:', data.message.substring(0, 50) + '...');
        console.log('User agent:', navigator.userAgent);
        console.log('Is mobile:', /iPhone|iPad|iPod|Android/i.test(navigator.userAgent));
        
        // Use active response language for TTS
        console.log('🌍 Speaking in language:', activeResponseLanguage);
        // Use streaming TTS for ultra-low latency voice playback
        // Falls back to regular Google Cloud TTS if streaming fails
        speakMessageStreaming(data.message, activeResponseLanguage);
      } else {
        console.log('Speech disabled or no message to speak - speechEnabled:', speechEnabled, 'data.message:', !!data.message);
      }
      
      // CRITICAL: Reset conversation interruption flags after response completes
      // This prevents stale context from being sent with next message
      wasInterruptedRef.current = false;
      conversationContextRef.current = '';
      console.log('🔄 Reset conversation interruption flags');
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

  // Feature 2: File upload mutation
  const fileUploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      
      // Get auth token from Firebase user
      const headers: Record<string, string> = {};
      const authUser = auth.currentUser;
      if (authUser) {
        const token = await authUser.getIdToken();
        headers['Authorization'] = `Bearer ${token}`;
      }
      
      const response = await fetch('/api/travel-guru/chat/upload', {
        method: 'POST',
        body: formData,
        headers,
        credentials: 'include'
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to upload file');
      }
      
      return await response.json();
    },
    onMutate: () => {
      toast({
        title: '📎 Uploading file...',
        description: 'Processing your document',
        duration: 2000
      });
    },
    onSuccess: (data) => {
      console.log('📎 File uploaded successfully:', data);
      
      setUploadedFile({
        artifactId: data.artifactId,
        fileName: data.fileName,
        summary: data.summary,
        fileType: data.fileType
      });
      
      // Add system message showing the file was uploaded
      const systemMessage: Message = {
        role: 'assistant',
        content: `📎 I've read your file "${data.fileName}"! Here's a preview:\n\n"${data.summary}"\n\nFeel free to ask me questions about this document!`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, systemMessage]);
      
      toast({
        title: '✅ File uploaded successfully',
        description: `Processed: ${data.fileName}`,
        duration: 3000
      });
    },
    onError: (error: Error) => {
      console.error('📎 File upload error:', error);
      toast({
        title: '❌ Upload failed',
        description: error.message,
        variant: 'destructive',
        duration: 4000
      });
    }
  });

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      toast({
        title: '❌ File too large',
        description: 'Maximum file size is 10MB',
        variant: 'destructive',
        duration: 4000
      });
      return;
    }
    
    // Validate file type
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/heic', 'text/plain'];
    const allowedExtensions = /\.(pdf|png|jpg|jpeg|heic|txt)$/i;
    
    if (!allowedTypes.includes(file.type) && !allowedExtensions.test(file.name)) {
      toast({
        title: '❌ Invalid file type',
        description: 'Only PDF, images (PNG, JPG, HEIC), and text files are supported',
        variant: 'destructive',
        duration: 4000
      });
      return;
    }
    
    fileUploadMutation.mutate(file);
    
    // Reset input
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const startCamera = async (facingMode: 'user' | 'environment' = cameraFacingMode, retries = 0) => {
    try {
      console.log('📱 startCamera called with facingMode:', facingMode, 'retries:', retries);
      
      // CRITICAL: Ensure video element exists in DOM
      let videoElement = videoRef.current;
      if (!videoElement && retries < 10) {
        console.log('⏳ Video element not found in ref, retrying...');
        await new Promise(resolve => setTimeout(resolve, 100));
        return startCamera(facingMode, retries + 1);
      }
      
      if (!videoElement) {
        console.error('❌ videoRef.current is still null after 10 retries!');
        return;
      }
      
      // Stop existing stream if any
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const constraints = {
        video: { 
          facingMode: facingMode,
          width: { ideal: 1280 }, 
          height: { ideal: 720 }
        },
        audio: false
      };
      
      console.log('📱 Requesting getUserMedia with constraints:', constraints);
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('📱 Got stream successfully:', stream);
      
      streamRef.current = stream;
      
      if (videoRef.current) {
        console.log('📱 Attaching stream to video element...');
        videoRef.current.srcObject = stream;
        
        // CRITICAL for iOS Safari: must call play() explicitly
        console.log('📱 Calling play() on video element...');
        const playPromise = videoRef.current.play();
        
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              console.log('✅ Video playing successfully');
              setCameraActive(true);
              setCameraFacingMode(facingMode);
            })
            .catch((err) => {
              console.error('⚠️ Play error (expected on some browsers):', err);
              // Still mark as active - stream is ready even if autoplay failed
              setCameraActive(true);
              setCameraFacingMode(facingMode);
            });
        } else {
          console.log('📱 play() returned undefined, setting active directly');
          setCameraActive(true);
          setCameraFacingMode(facingMode);
        }
      } else {
        console.error('❌ videoRef.current is null after getting stream!');
      }
    } catch (error: any) {
      console.error('❌ Camera error:', error);
      toast({
        title: '❌ Camera access denied',
        description: 'Please enable camera permissions in your browser settings',
        variant: 'destructive',
        duration: 4000
      });
      setCameraActive(false);
    }
  };

  const switchCamera = async () => {
    const newFacingMode = cameraFacingMode === 'environment' ? 'user' : 'environment';
    await startCamera(newFacingMode);
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setCameraActive(false);
    }
  };

  const captureImage = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    const context = canvasRef.current.getContext('2d');
    if (!context) return;

    canvasRef.current.width = videoRef.current.videoWidth;
    canvasRef.current.height = videoRef.current.videoHeight;
    context.drawImage(videoRef.current, 0, 0);

    // Show preview of what was captured
    const preview = canvasRef.current.toDataURL('image/jpeg', 0.9);
    setCapturedImagePreview(preview);

    // Convert canvas to blob and upload
    canvasRef.current.toBlob((blob) => {
      if (!blob) return;

      const file = new File([blob], `capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
      
      // Small delay to show capture animation
      setTimeout(() => {
        stopCamera();
        setShowCameraModal(false);
        setCapturedImagePreview(null);
        fileUploadMutation.mutate(file);
        
        toast({
          title: '✅ Photo captured!',
          description: 'Rachel is analyzing your document...',
        });
      }, 500);
    }, 'image/jpeg', 0.9);
  };

  const sendMessage = (messageText: string) => {
    console.log('📨 sendMessage called:', { 
      messageText: messageText.substring(0, 50), 
      isPlayingAudio, 
      isSpeaking,
      isPending: chatMutation.isPending 
    });
    
    if (!messageText.trim()) return;
    
    // CRITICAL FIX: ALWAYS stop ALL audio before sending new message
    console.log('🛑 New message - aborting TTS and stopping all audio');
    // Abort any in-flight TTS request
    if (ttsAbortControllerRef.current) {
      ttsAbortControllerRef.current.abort();
    }
    // Stop all currently playing audio (idempotent)
    stopSpeaking();
    
    // Track conversation interruption for context
    if (isPlayingAudio || isSpeaking) {
      wasInterruptedRef.current = true;
      conversationContextRef.current = 'User interrupted Rachel to ask: ' + messageText;
      console.log('📝 Conversation context: User interrupted mid-response');
    } else {
      conversationContextRef.current = 'Continuing conversation naturally';
    }
    
    // Prevent duplicate sends - check if already pending
    if (chatMutation.isPending) {
      console.log('⏳ Message already being sent, ignoring duplicate');
      return;
    }

    // 🌍 LANGUAGE DETECTION - Check for explicit language change requests first
    const explicitLanguageRequest = detectExplicitLanguageRequest(messageText);
    if (explicitLanguageRequest) {
      console.log(`🌍 Explicit language change requested: ${explicitLanguageRequest}`);
      setActiveResponseLanguage(explicitLanguageRequest);
      
      const languageNames: Record<string, string> = {
        'en-US': 'English',
        'es-ES': 'Spanish',
        'fr-FR': 'French',
        'de-DE': 'German',
        'it-IT': 'Italian',
        'pt-PT': 'Portuguese',
        'ja-JP': 'Japanese',
        'ko-KR': 'Korean',
        'zh-CN': 'Chinese',
        'ar-SA': 'Arabic',
        'hi-IN': 'Hindi',
        'ur-PK': 'Urdu',
        'ru-RU': 'Russian'
      };
      
      const languageName = languageNames[explicitLanguageRequest] || explicitLanguageRequest;
      const confirmMessage: Message = {
        role: 'assistant',
        content: `✅ Switched to ${languageName}! I'll respond in ${languageName} from now on. Say "speak in English" to switch back.`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, { role: 'user', content: messageText, timestamp: new Date() }, confirmMessage]);
      
      if (speechEnabled) {
        setTimeout(() => {
          speakMessageWithElevenLabs(confirmMessage.content, explicitLanguageRequest);
        }, 300);
      }
      
      return;
    }

    // Detect voice switching commands
    // EXACT MATCH to prevent accidental triggering from partial speech
    const lowerMessage = messageText.toLowerCase().trim();
    const isSystemVoiceCommand = lowerMessage === 'go to system voice' || 
                                  lowerMessage === 'use system voice' || 
                                  lowerMessage === 'switch to system voice' ||
                                  lowerMessage === 'switch to system';
    
    if (isSystemVoiceCommand) {
      setVoicePreference('browser');
      localStorage.setItem('aiCompanionVoicePreference', 'browser');
      const confirmMessage: Message = {
        role: 'assistant',
        content: "✅ Switched to system voice! I'll now use your browser's built-in voice. Say 'go to Rachel' when you want to switch back.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, { role: 'user', content: messageText, timestamp: new Date() }, confirmMessage]);
      return;
    }
    
    // Numa (ElevenLabs Premium) voice commands
    const isPremiumVoiceCommand = lowerMessage === 'go to premium' || 
                                   lowerMessage === 'use premium' || 
                                   lowerMessage === 'switch to premium' ||
                                   lowerMessage === 'go to numa' ||
                                   lowerMessage === 'use numa' ||
                                   lowerMessage === 'switch to numa';
    
    if (isPremiumVoiceCommand) {
      console.log('🔄 SWITCHING TO NUMA VOICE (ElevenLabs Premium)');
      setVoicePreference('elevenlabs');
      localStorage.setItem('aiCompanionVoicePreference', 'elevenlabs');
      
      // CRITICAL: Unlock audio SYNCHRONOUSLY for mobile when switching to Numa
      if (mobileRestrictions.requiresInteraction && !audioUnlocked) {
        console.log('🔓 Unlocking audio for Numa voice on mobile...');
        const silentAudio = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPkAAAAAAD/+xDEAAP8ACIAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPk//sQxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==');
        silentAudio.play().then(() => {
          console.log('✅ Audio unlocked for Numa voice!');
          setAudioUnlocked(true);
          setShowAudioUnlockButton(false);
          sessionStorage.setItem('audioUnlocked', 'true');
        }).catch(err => {
          console.error('❌ Audio unlock failed:', err);
        });
        
        // IMPORTANT: Set as unlocked immediately so next speak works
        setAudioUnlocked(true);
        setShowAudioUnlockButton(false);
      } else {
        console.log('✅ Audio already unlocked or not on mobile:', { audioUnlocked, requiresInteraction: mobileRestrictions.requiresInteraction });
      }
      
      const confirmMessage: Message = {
        role: 'assistant',
        content: "✅ Switched to Numa! I'll now use ElevenLabs for the highest quality premium voice. Make sure voice is enabled (green speaker button) to hear me speak!",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, { role: 'user', content: messageText, timestamp: new Date() }, confirmMessage]);
      
      return;
    }
    
    // Rachel (Puter - default, free) voice commands
    const isRachelVoiceCommand = lowerMessage === 'go to rachel' || 
                                  lowerMessage === 'use rachel' || 
                                  lowerMessage === 'switch to rachel' ||
                                  lowerMessage === 'go to rachel voice' ||
                                  lowerMessage === 'use rachel voice';
    
    if (isRachelVoiceCommand) {
      console.log('🔄 SWITCHING TO RACHEL VOICE (Puter)');
      setVoicePreference('puter');
      localStorage.setItem('aiCompanionVoicePreference', 'puter');
      
      // CRITICAL: Unlock audio SYNCHRONOUSLY for mobile when switching to Rachel
      if (mobileRestrictions.requiresInteraction && !audioUnlocked) {
        console.log('🔓 Unlocking audio for Rachel voice on mobile...');
        const silentAudio = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPkAAAAAAD/+xDEAAP8ACIAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPk//sQxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==');
        silentAudio.play().then(() => {
          console.log('✅ Audio unlocked for Rachel!');
          setAudioUnlocked(true);
          setShowAudioUnlockButton(false);
          sessionStorage.setItem('audioUnlocked', 'true');
        }).catch(err => {
          console.error('❌ Audio unlock failed:', err);
        });
        
        // IMPORTANT: Set as unlocked immediately so next speak works
        setAudioUnlocked(true);
        setShowAudioUnlockButton(false);
      } else {
        console.log('✅ Audio already unlocked or not on mobile:', { audioUnlocked, requiresInteraction: mobileRestrictions.requiresInteraction });
      }
      
      const confirmMessage: Message = {
        role: 'assistant',
        content: "✅ Switched to Rachel! I'll use my high-quality AI voice powered by Google Cloud. Make sure voice is enabled (green speaker button) to hear me speak!",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, { role: 'user', content: messageText, timestamp: new Date() }, confirmMessage]);
      
      return;
    }

    // Detect and store guest name for non-authenticated users
    if (!isAuthenticated && !localStorage.getItem('aiCompanionGuestName')) {
      // Words to ignore (not valid names)
      const ignoredWords = ['not', 'no', 'nope', 'yes', 'yep', 'yeah', 'okay', 'ok', 'hi', 'hello', 'hey', 'thanks', 'thank', 'please'];
      
      const namePatterns = [
        /^(?:i'm|i am|my name is|call me|it's|this is)\s+([a-zA-Z]{2,20})$/i,
        /(?:i'm|i am|my name is|call me|it's|this is)\s+([a-zA-Z]{2,20})/i,
        /^([a-zA-Z]{2,20})$/ // Single word (lowest priority)
      ];
      
      for (const pattern of namePatterns) {
        const match = messageText.trim().match(pattern);
        if (match && match[1]) {
          const potentialName = match[1].toLowerCase();
          // Skip if it's an ignored word
          if (!ignoredWords.includes(potentialName)) {
            const detectedName = potentialName.charAt(0).toUpperCase() + potentialName.slice(1);
            console.log('🎯 Detected guest name:', detectedName);
            localStorage.setItem('aiCompanionGuestName', detectedName);
            break;
          }
        }
      }
    }

    const userMessage: Message = {
      role: 'user',
      content: messageText,
      timestamp: new Date(),
      location: userLocation || undefined
    };

    setMessages(prev => [...prev, userMessage]);
    setSuggestions([]); // Clear suggestions when user sends message
    
    // Get user's timezone and current local time
    const userTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const userLocalTime = new Date().toLocaleString('en-US', { 
      timeZone: userTimezone,
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      weekday: 'long'
    });
    
    chatMutation.mutate({ 
      message: messageText,
      context: {
        location: userLocation,
        userProfile: isAuthenticated ? user : null,
        guestName: !isAuthenticated ? localStorage.getItem('aiCompanionGuestName') : null,
        currentPage: window.location.pathname,
        conversationHistory: messages.slice(-8), // Send more context for better personalization
        detectedLanguage: activeResponseLanguage, // Pass active language to backend
        timezone: userTimezone,
        localTime: userLocalTime,
        // CRITICAL: Send conversation flow context for natural dialogue continuity
        conversationFlow: conversationContextRef.current || 'Continuing conversation naturally',
        wasInterrupted: wasInterruptedRef.current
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

  // Dynamic suggestions based on conversation context
  const getContextualSuggestions = () => {
    // Default actions for new conversations
    const defaultActions = [
      { icon: MapPin, label: "Share Location", action: "location" },
      { icon: Utensils, label: "Find Restaurants", query: "Find good restaurants near me" },
      { icon: Compass, label: "Explore Nearby", query: "What interesting places can I visit nearby?" },
      { icon: Globe, label: "Translate", query: "Help me translate common travel phrases" },
      { icon: Camera, label: "Photo Spots", query: "Where are the best photo spots around here?" },
      { icon: Clock, label: "Plan Itinerary", query: "Help me plan a day itinerary" }
    ];

    // If no conversation yet, show default actions
    if (messages.length === 0) {
      return defaultActions;
    }

    // Analyze recent conversation context
    const recentMessages = messages.slice(-3).map(m => m.content.toLowerCase()).join(' ');
    
    // Context-aware suggestions based on conversation
    const contextualActions = [];
    
    // Always include restaurant finder as a key action
    if (userLocation) {
      contextualActions.push({ icon: Utensils, label: "Find Restaurants", query: `Find popular restaurants in ${userLocation.city}` });
    } else {
      contextualActions.push({ icon: Utensils, label: "Find Restaurants", query: "Find good restaurants near me" });
    }
    
    if (recentMessages.includes('restaurant') || recentMessages.includes('food') || recentMessages.includes('eat')) {
      contextualActions.push({ icon: Camera, label: "Photo Spots", query: "Where can I take great food photos around here?" });
    }
    
    if (recentMessages.includes('hotel') || recentMessages.includes('stay') || recentMessages.includes('accommodation')) {
      contextualActions.push({ icon: Compass, label: "Nearby", query: "What's near my hotel? Walking attractions and amenities" });
      contextualActions.push({ icon: Utensils, label: "Hotel Area Food", query: "Best restaurants within walking distance of my hotel" });
    }
    
    if (recentMessages.includes('museum') || recentMessages.includes('historic') || recentMessages.includes('culture')) {
      contextualActions.push({ icon: Clock, label: "Plan Cultural Day", query: "Create a cultural itinerary with museums and historic sites" });
      contextualActions.push({ icon: Camera, label: "Photo Guide", query: "Photography tips for cultural sites and museums" });
    }
    
    if (recentMessages.includes('transport') || recentMessages.includes('travel') || recentMessages.includes('get to')) {
      contextualActions.push({ icon: MapPin, label: "Directions", query: "How do I get from my location to the places we discussed?" });
      contextualActions.push({ icon: Clock, label: "Travel Times", query: "How long does travel take between these places?" });
    }
    
    // Always include location sharing if not already shared
    if (!userLocation) {
      contextualActions.push({ icon: MapPin, label: "Share Location", action: "location" });
    }
    
    // Language help if discussing complex topics
    if (recentMessages.includes('help') || recentMessages.includes('translate') || contextualActions.length < 3) {
      contextualActions.push({ icon: Globe, label: "Translate", query: "Help me with local language phrases for what we're discussing" });
    }
    
    // Add Live Camera action (only for non-iOS PWA users)
    // iOS PWA mode doesn't support camera access
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isInPWA = window.matchMedia('(display-mode: standalone)').matches || 
                    (window.navigator as any).standalone === true;
    
    if (!isIOS || !isInPWA) {
      contextualActions.push({ icon: Camera, label: "Live Camera", action: "camera" });
    }
    
    // Fill remaining slots with general suggestions
    const generalSuggestions = [
      { icon: Compass, label: "More Ideas", query: "What else can I explore based on our conversation?" },
      { icon: Star, label: "Hidden Gems", query: "Show me hidden gems and local favorites" },
      { icon: Clock, label: "Optimize Time", query: "How can I optimize my time for the places we discussed?" }
    ];
    
    // Combine contextual + general (can have more than 6 now for carousel)
    const allSuggestions = [...contextualActions];
    for (const suggestion of generalSuggestions) {
      if (!allSuggestions.some(a => a.label === suggestion.label)) {
        allSuggestions.push(suggestion);
      }
    }
    
    return allSuggestions;
  };

  const quickActions = getContextualSuggestions();

  // Step 1: Open device camera for capture (using native file input)
  const requestCameraPermission = async () => {
    console.log('📱 Opening device camera...');
    cameraInputRef.current?.click();
  };

  // Handle camera capture from native file input
  const handleCameraCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    console.log('📱 Image captured:', file.name);
    
    // Upload the image
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const response = await fileUploadMutation.mutateAsync(formData);
      console.log('✅ Image uploaded successfully');
      
      // Clear the input for next use
      if (cameraInputRef.current) {
        cameraInputRef.current.value = '';
      }
    } catch (error) {
      console.error('❌ Upload failed:', error);
    }
  };

  // Step 2: Request permission when modal opens
  const requestPermissionInModal = async () => {
    console.log('📱 Requesting camera permission from modal...');
    setRequestingPermission(true);
    try {
      // Request camera permission - this shows the system permission prompt
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          facingMode: 'environment',
          width: { ideal: 1280 }, 
          height: { ideal: 720 }
        },
        audio: false
      });
      
      console.log('✅ Camera permission granted!');
      streamRef.current = stream;
      setPermissionGranted(true);
      
      // Keep trying to attach stream for up to 5 seconds
      let attempts = 0;
      const tryAttach = () => {
        const videoEl = videoRef.current || document.querySelector('video[data-camera-preview]') as HTMLVideoElement;
        if (videoEl && streamRef.current) {
          console.log('✅ Stream attached successfully');
          videoEl.srcObject = streamRef.current;
          videoEl.play().catch(err => console.warn('⚠️ Play error:', err));
          setCameraActive(true);
        } else if (attempts < 50) {
          attempts++;
          setTimeout(tryAttach, 100);
        } else {
          console.error('❌ Could not find video element');
        }
      };
      tryAttach();
      
    } catch (error: any) {
      console.error('❌ Camera error:', error);
      toast({
        title: '❌ Camera access denied',
        description: 'Please enable camera permissions in your browser settings.',
        variant: 'destructive',
        duration: 4000
      });
      setPermissionGranted(false);
    } finally {
      setRequestingPermission(false);
    }
  };

  // Request permission when modal first opens
  useEffect(() => {
    if (showCameraModal && !permissionGranted && !requestingPermission) {
      console.log('📱 Modal visible - requesting permission...');
      requestPermissionInModal();
    }
  }, [showCameraModal]);

  // Callback ref to attach stream if it's available when video element is created
  const videoCallbackRef = useCallback((videoEl: HTMLVideoElement | null) => {
    if (videoEl) {
      videoRef.current = videoEl;
      // If stream is already available, attach it
      if (streamRef.current) {
        console.log('✅ Video element mounted with stream available - attaching now');
        videoEl.srcObject = streamRef.current;
        videoEl.play().catch(err => console.warn('⚠️ Play error:', err));
        setCameraActive(true);
      }
    } else {
      videoRef.current = null;
    }
  }, []);

  const handleQuickAction = (action: any) => {
    if (action.action === "location") {
      getUserLocation();
    } else if (action.action === "camera") {
      requestCameraPermission();
    } else if (action.query) {
      sendMessage(action.query);
    }
  };

  const handleSuggestionClick = (suggestion: string) => {
    sendMessage(suggestion);
  };

  // Voice gender toggle handler
  const handleVoiceToggle = () => {
    const newGender = gender === 'female' ? 'male' : 'female';
    setSessionGender(newGender);
    
    toast({
      title: `🎙️ Voice changed to ${newGender}`,
      description: `Now using ${newGender === 'male' ? 'male' : 'female'} voice with ${personality} personality`,
      duration: 3000,
    });
  };

  // Voice conversation methods
  const startListening = () => {
    console.log('🎤 START LISTENING REQUEST');
    console.log('  - Recognition available:', !!recognitionRef.current);
    console.log('  - Already listening:', isListening);
    console.log('  - Audio playing:', isPlayingAudio);
    console.log('  - Browser speech speaking:', window.speechSynthesis?.speaking);
    
    if (!recognitionRef.current) {
      console.error('❌ Speech recognition not initialized');
      return;
    }
    
    if (isListening) {
      console.log('⚠️ Already listening - ignoring');
      return;
    }
    
    // Track if Rachel was interrupted mid-speech for natural conversation flow
    const wasRachelSpeaking = isPlayingAudio || isSpeaking || (window.speechSynthesis && window.speechSynthesis.speaking);
    wasInterruptedRef.current = wasRachelSpeaking;
    console.log('💬 Rachel was speaking:', wasRachelSpeaking);
    
    // iOS FIX: Set user intent flags
    isMicHeldRef.current = true;
    manualStopRequestedRef.current = false;
    transcriptBufferRef.current = '';
    console.log('🎯 User intent: MIC HELD, ready to capture speech');
    
    // CRITICAL: Stop ALL audio playback before starting mic
    console.log('🛑 Stopping all audio before listening...');
    
    // Stop ElevenLabs audio
    if (currentAudioRef.current) {
      console.log('  - Stopping ElevenLabs audio');
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      currentAudioRef.current = null;
      setIsPlayingAudio(false);
      setIsSpeaking(false);
    }
    
    // Stop browser speech synthesis
    if (window.speechSynthesis && window.speechSynthesis.speaking) {
      console.log('  - Stopping browser TTS');
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    
    // Small delay to ensure audio is fully stopped
    setTimeout(() => {
      try {
        console.log('🎤 Starting speech recognition now...');
        recognitionRef.current!.start();
        console.log('✅ Speech recognition started');
      } catch (error) {
        console.error('❌ Failed to start recognition:', error);
        setIsListening(false);
      }
    }, 100);
  };

  const stopListening = () => {
    console.log('🛑 Manual stop listening requested (user released button)');
    
    // iOS FIX: Signal manual stop to distinguish from iOS auto-end
    isMicHeldRef.current = false;
    manualStopRequestedRef.current = true;
    console.log('🎯 User intent: MANUAL STOP - will send message on onend');
    
    if (recognitionRef.current && isListening) {
      recognitionRef.current.stop();
      // Note: setIsListening and message send happens in onend handler
      console.log('🔇 Stopping recognition...');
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

  // Try multiple audio playback approaches for maximum compatibility
  // Returns true if audio played successfully, false if fallback needed
  const tryPlayAudioWithFallbacks = async (audioBlob: Blob, originalText: string, detectedLanguage?: string, abortSignal?: AbortSignal): Promise<boolean> => {
    console.log('🎯 Attempting audio playback with multiple fallback methods...');
    
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    console.log('📱 Browser detection:', {
      userAgent: navigator.userAgent,
      isSafari,
      audioUnlocked,
      hasAudioContext: !!audioContextRef.current,
      audioContextState: audioContextRef.current?.state,
      requiresInteraction: mobileRestrictions.requiresInteraction
    });
    
    // CRITICAL: Check if audio is unlocked on mobile before attempting playback
    if (mobileRestrictions.requiresInteraction && !audioUnlocked) {
      console.log('⚠️ Audio not unlocked on mobile! Showing unlock button');
      setShowAudioUnlockButton(true);
      toast({
        title: "Audio Not Enabled",
        description: "Tap 'Enable Audio' button to hear Rachel's voice"
      });
      // Return false so caller can try browser TTS fallback (doesn't need unlock)
      // CRITICAL: Don't call speakMessageFallback here - it would re-enter while lock is held!
      return false;
    }
    
    // Safari-specific: Use Web Audio API for reliable playback
    if (isSafari && audioContextRef.current) {
      console.log('🍎 Using Web Audio API for Safari playback');
      setIsSpeaking(true);
      
      try {
        // Convert blob to array buffer
        const arrayBuffer = await audioBlob.arrayBuffer();
        console.log('✅ Blob converted to ArrayBuffer:', arrayBuffer.byteLength, 'bytes');
        
        // Decode audio data
        const audioBuffer = await audioContextRef.current.decodeAudioData(arrayBuffer);
        console.log('✅ Audio decoded:', audioBuffer.duration, 'seconds');
        
        // Stop any existing playback
        if (audioSourceRef.current) {
          try {
            audioSourceRef.current.stop();
          } catch (e) {
            // Ignore if already stopped
          }
        }
        
        // Create and play audio source
        const source = audioContextRef.current.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContextRef.current.destination);
        
        audioSourceRef.current = source;
        setIsPlayingAudio(true);
        
        // Handle completion
        source.onended = () => {
          console.log('✅ Safari Web Audio playback ended');
          setIsSpeaking(false);
          setIsPlayingAudio(false);
          audioSourceRef.current = null;
        };
        
        // Start playback
        source.start(0);
        console.log('✅ Safari Web Audio playback started successfully');
        
        return true; // Success!
      } catch (error) {
        console.error('❌ Safari Web Audio API failed:', error);
        setIsSpeaking(false);
        setIsPlayingAudio(false);
        // Fall through to standard method
      }
    }
    
    setIsSpeaking(true);
    
    // Method 1: Standard Audio() element (most common)
    try {
      console.log('🔄 Method 1: Standard Audio() element');
      const audioUrl = URL.createObjectURL(audioBlob);
      const audio = new Audio(audioUrl);
      
      // CRITICAL: Stop any existing audio BEFORE creating new instance
      if (currentAudioRef.current) {
        console.log('🛑 Stopping previous audio before playing new one');
        activeAudioInstances.current.delete(currentAudioRef.current);
        currentAudioRef.current.pause();
        currentAudioRef.current.currentTime = 0;
      }
      
      // Store audio in ref so it can be stopped
      currentAudioRef.current = audio;
      
      // CRITICAL: Register this audio instance for tracking
      activeAudioInstances.current.add(audio);
      console.log(`📊 Active audio instances: ${activeAudioInstances.current.size}`);
      
      // Set additional properties for better compatibility
      audio.preload = 'auto';
      audio.crossOrigin = 'anonymous';
      
      let hasResolved = false;
      
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          if (!hasResolved) {
            hasResolved = true;
            setIsSpeaking(false);
            setIsPlayingAudio(false);
            // CRITICAL: Unregister audio instance
            activeAudioInstances.current.delete(audio);
            currentAudioRef.current = null;
            URL.revokeObjectURL(audioUrl);
            console.log(`📊 Cleaned up audio. Remaining instances: ${activeAudioInstances.current.size}`);
          }
        };
        
        // CRITICAL: Listen to abort signal to stop audio immediately
        const abortHandler = () => {
          console.log('⏹️ Audio playback aborted by signal');
          audio.pause();
          audio.currentTime = 0;
          cleanup();
          resolve(); // Resolve immediately to allow finally block to execute
        };
        
        if (abortSignal) {
          abortSignal.addEventListener('abort', abortHandler);
        }
        
        audio.onended = () => {
          console.log('✅ ElevenLabs speech ended (Method 1)');
          if (abortSignal) {
            abortSignal.removeEventListener('abort', abortHandler);
          }
          cleanup();
          resolve();
        };
        
        audio.onerror = (e) => {
          console.log('❌ Method 1 failed:', e, 'Error details:', audio.error);
          if (abortSignal) {
            abortSignal.removeEventListener('abort', abortHandler);
          }
          cleanup();
          reject(new Error('Audio element failed'));
        };
        
        audio.onloadeddata = () => {
          console.log('✅ Audio loaded, duration:', audio.duration, 'seconds');
        };
        
        // Set volume to maximum for mobile
        audio.volume = 1.0;
        
        // Log mobile-specific info
        const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        console.log('📱 Mobile device:', isMobileDevice);
        console.log('🔊 Audio properties before play:', {
          volume: audio.volume,
          muted: audio.muted,
          paused: audio.paused,
          readyState: audio.readyState,
          networkState: audio.networkState
        });
        
        // Attempt to play
        const playPromise = audio.play();
        console.log('🎬 Play promise created:', !!playPromise);
        
        playPromise.then(() => {
          console.log('✅ Method 1 audio.play() successful');
          setIsPlayingAudio(true); // Mark that ElevenLabs audio is playing
          console.log('🔊 Audio playing:', {
            volume: audio.volume,
            muted: audio.muted,
            paused: audio.paused,
            currentTime: audio.currentTime,
            duration: audio.duration
          });
        }).catch((playError) => {
          console.log('❌ Method 1 audio.play() failed:', playError);
          console.log('⚠️ Error name:', playError.name, 'Message:', playError.message);
          console.log('⚠️ This may be due to mobile autoplay restrictions. User interaction required.');
          setIsPlayingAudio(false); // Reset on play error
          cleanup();
          reject(playError);
        });
      });
      
      // Method 1 succeeded!
      console.log('✅ Method 1 audio playback completed successfully');
      return true;
      
    } catch (error) {
      console.log('❌ Method 1 failed, trying next method:', error);
      setIsSpeaking(false);
    }
    
    // Method 2: Web Audio API approach
    try {
      console.log('🔄 Method 2: Web Audio API');
      
      if ('AudioContext' in window || 'webkitAudioContext' in window) {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        const audioContext = new AudioContext();
        
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
        
        const source = audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(audioContext.destination);
        
        await new Promise<void>((resolve) => {
          source.onended = () => {
            console.log('✅ ElevenLabs speech ended (Method 2)');
            setIsSpeaking(false);
            audioContext.close();
            resolve();
          };
          
          source.start(0);
          console.log('✅ Method 2 Web Audio API successful');
        });
        
        // Method 2 succeeded!
        console.log('✅ Method 2 audio playback completed successfully');
        return true;
      }
    } catch (error) {
      console.log('❌ Method 2 failed, trying next method:', error);
      setIsSpeaking(false);
    }
    
    // Method 3: Alternative blob URL approach
    try {
      console.log('🔄 Method 3: Alternative blob URL');
      
      const audioUrl = window.URL.createObjectURL(new Blob([audioBlob], { type: 'audio/mpeg' }));
      const audio = document.createElement('audio');
      audio.src = audioUrl;
      audio.preload = 'auto';
      
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          setIsSpeaking(false);
          window.URL.revokeObjectURL(audioUrl);
          audio.remove();
        };
        
        audio.addEventListener('ended', () => {
          console.log('✅ ElevenLabs speech ended (Method 3)');
          cleanup();
          resolve();
        });
        
        audio.addEventListener('error', (e) => {
          console.log('❌ Method 3 failed:', e);
          cleanup();
          reject(new Error('Alternative audio element failed'));
        });
        
        audio.play().then(() => {
          console.log('✅ Method 3 alternative approach successful');
        }).catch((playError) => {
          console.log('❌ Method 3 play failed:', playError);
          cleanup();
          reject(playError);
        });
      });
      
      // Method 3 succeeded!
      console.log('✅ Method 3 audio playback completed successfully');
      return true;
      
    } catch (error) {
      console.log('❌ Method 3 failed:', error);
      setIsSpeaking(false);
    }
    
    // All methods failed - return false to trigger browser TTS fallback
    console.log('❌ All audio playback methods failed - returning false for browser TTS fallback');
    console.log('⚠️ This usually indicates browser audio restrictions or codec issues');
    setIsSpeaking(false);
    return false;
  };

  // Unlock audio for iOS Safari  
  const unlockAudio = () => {
    console.log('🔓 Unlocking audio for mobile devices...');
    
    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    console.log('📱 Safari detected:', isSafari);
    
    // Safari-specific: Initialize Web Audio API context
    if (isSafari) {
      try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!audioContextRef.current) {
          audioContextRef.current = new AudioContext();
          console.log('✅ AudioContext created for Safari:', audioContextRef.current.state);
        }
        
        // Resume the context if it's suspended
        if (audioContextRef.current.state === 'suspended') {
          audioContextRef.current.resume().then(() => {
            console.log('✅ AudioContext resumed:', audioContextRef.current!.state);
          });
        }
        
        // Play a short silent buffer to unlock audio
        const buffer = audioContextRef.current.createBuffer(1, 1, 22050);
        const source = audioContextRef.current.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContextRef.current.destination);
        source.start(0);
        
        console.log('✅ Safari audio unlocked with Web Audio API');
        setAudioUnlocked(true);
        setShowAudioUnlockButton(false);
        sessionStorage.setItem('audioUnlocked', 'true');
        
        toast({
          title: "Audio Enabled! 🔊",
          description: "Rachel can now speak to you"
        });
      } catch (error) {
        console.error('❌ Safari audio unlock failed:', error);
        toast({
          title: "Audio unlock failed",
          description: "Please try again"
        });
      }
    } else {
      // Standard unlock for other browsers
      const silentAudio = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPkAAAAAAD/+xDEAAP8ACIAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPk//sQxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==');
      
      silentAudio.play()
        .then(() => {
          console.log('✅ Audio unlocked successfully!');
          setAudioUnlocked(true);
          setShowAudioUnlockButton(false);
          sessionStorage.setItem('audioUnlocked', 'true');
          
          toast({
            title: "Audio Enabled! 🔊",
            description: "Rachel can now speak to you"
          });
        })
        .catch((error) => {
          console.error('❌ Audio unlock failed:', error);
          toast({
            title: "Audio unlock failed",
            description: "Please try again"
          });
        });
    }
  };

  // STREAMING TTS - Ultra-low latency progressive audio playback
  // Plays first sentence immediately while generating remaining audio in background
  const speakMessageStreaming = async (
    text: string,
    detectedLanguage?: string,
    options?: { reuseToken?: number; reuseAbort?: AbortController }
  ) => {
    console.log('🚀 [StreamingTTS] Starting ultra-low-latency playback:', text.substring(0, 50) + '...');

    // Store the text for potential voice switching
    setLastSpokenText(text);

    if (!speechEnabled) {
      console.log('❌ Speech is disabled');
      return;
    }

    let myToken: number;
    let abortSignal: AbortSignal;
    let isReusedToken = false;

    // MUTEX: Handle token reuse for fallbacks
    if (options?.reuseToken && options?.reuseAbort) {
      myToken = options.reuseToken;
      abortSignal = options.reuseAbort.signal;
      isReusedToken = true;
    } else {
      // Acquire mutex with timeout
      const MAX_WAIT_MS = 5000;
      const POLL_INTERVAL_MS = 50;
      let waitedMs = 0;
      
      while (ttsInProgressRef.current && waitedMs < MAX_WAIT_MS) {
        if (ttsAbortControllerRef.current) {
          ttsAbortControllerRef.current.abort();
        }
        stopSpeaking();
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
        waitedMs += POLL_INTERVAL_MS;
      }
      
      if (ttsInProgressRef.current) {
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
      }

      myToken = ++ttsTokenRef.current;
      ttsInProgressRef.current = true;
      ttsAbortControllerRef.current = new AbortController();
      abortSignal = ttsAbortControllerRef.current.signal;
    }

    try {
      // Clean text for speech
      const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u26FF]|[\u2700-\u27BF]|[\uFE00-\uFE0F]/g;
      const cleanedText = text
        .replace(emojiRegex, '')
        .replace(/#{1,6}\s*/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        .replace(/\+/g, ' ')
        .replace(/\.com|\.org|\.net|\.io/g, '')
        .replace(/https?:\/\/[^\s]+/g, '')
        .replace(/[•·]/g, '')
        .replace(/→/g, ' to ')
        .replace(/←/g, ' from ')
        .replace(/\s+/g, ' ')
        .trim();

      const finalText = cleanedText && cleanedText.length >= 5 ? cleanedText : "I'm here to help!";

      // Get voice configuration
      const userLanguage = detectedLanguage || localStorage.getItem('aiCompanionLanguage') || 'en-US';
      const languageCode = userLanguage.split('-').slice(0, 2).join('-');
      const personalityConfig = getVoiceForPersonality(languageCode, rachelPersonality, gender);
      const voiceName = personalityConfig.voice;
      const pitch = personalityConfig.pitch || 0;
      const speakingRate = personalityConfig.speakingRate || 1.0;

      console.log('🚀 [StreamingTTS] Using fast-path for instant audio start');

      // STEP 1: Get first chunk FAST for instant playback
      const startTime = performance.now();
      const fastResponse = await fetch('/api/google-cloud/tts/fast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: finalText,
          language_code: languageCode,
          voice_name: voiceName,
          voice_gender: gender === 'male' ? 'MALE' : 'FEMALE',
          pitch: pitch,
          speaking_rate: speakingRate
        }),
        signal: abortSignal,
      });

      if (!fastResponse.ok) {
        throw new Error('Fast-path TTS failed');
      }

      const fastResult = await fastResponse.json();
      const firstChunkLatency = performance.now() - startTime;
      console.log(`⚡ [StreamingTTS] First chunk ready in ${Math.round(firstChunkLatency)}ms`);

      // Convert base64 to audio blob
      const firstAudioBytes = Uint8Array.from(atob(fastResult.audio), c => c.charCodeAt(0));
      const firstAudioBlob = new Blob([firstAudioBytes], { type: 'audio/mpeg' });

      // STEP 2: Start playing IMMEDIATELY
      setIsSpeaking(true);
      setIsPlayingAudio(true);
      
      // Play first chunk while fetching rest
      const playPromise = tryPlayAudioWithFallbacks(firstAudioBlob, text, detectedLanguage, abortSignal);

      // STEP 3: If there's more text, fetch remaining audio in background
      if (fastResult.hasMore && fastResult.remainingText) {
        console.log(`📦 [StreamingTTS] Fetching remaining ${fastResult.remainingText.length} chars...`);
        
        // Queue the rest to play after first chunk
        fetch('/api/google-cloud/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: fastResult.remainingText,
            language_code: languageCode,
            voice_name: voiceName,
            voice_gender: gender === 'male' ? 'MALE' : 'FEMALE',
            pitch: pitch,
            speaking_rate: speakingRate
          }),
          signal: abortSignal,
        }).then(async (restResponse) => {
          if (restResponse.ok && !abortSignal.aborted) {
            const restBlob = await restResponse.blob();
            console.log('📦 [StreamingTTS] Remaining audio ready, queuing...');
            // Wait for first chunk to finish, then play rest
            await playPromise;
            if (!abortSignal.aborted) {
              await tryPlayAudioWithFallbacks(restBlob, '', detectedLanguage, abortSignal);
            }
          }
        }).catch(err => {
          if (!abortSignal.aborted) {
            console.warn('⚠️ [StreamingTTS] Failed to fetch remaining audio:', err);
          }
        });
      }

      await playPromise;
      console.log('✅ [StreamingTTS] Playback completed');

    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log('⏹️ [StreamingTTS] Aborted');
        return;
      }
      console.error('❌ [StreamingTTS] Error, falling back:', error);
      // Fallback to regular TTS
      return speakMessageWithGoogleCloud(text, detectedLanguage, { reuseToken: myToken, reuseAbort: ttsAbortControllerRef.current! });
    } finally {
      if (!isReusedToken && ttsTokenRef.current === myToken) {
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
      }
    }
  };

  // Speech with Google Cloud TTS (default, free 4M chars/month, high-quality WaveNet voices)
  const speakMessageWithGoogleCloud = async (
    text: string, 
    detectedLanguage?: string,
    options?: { reuseToken?: number; reuseAbort?: AbortController }
  ) => {
    console.log('🎤 Google Cloud TTS - Processing:', text.substring(0, 50) + '...');

    // Store the text for potential voice switching
    setLastSpokenText(text);

    // Early return checks BEFORE acquiring mutex
    if (!speechEnabled) {
      console.log('❌ Speech is disabled');
      return;
    }

    let myToken: number;
    let abortSignal: AbortSignal;
    let isReusedToken = false;

    // MUTEX: Reuse token if this is an internal fallback, otherwise acquire new mutex
    if (options?.reuseToken && options?.reuseAbort) {
      // Internal fallback - reuse existing token and abort controller
      myToken = options.reuseToken;
      abortSignal = options.reuseAbort.signal;
      isReusedToken = true;
      console.log(`🔄 Reusing mutex from fallback (token: ${myToken})`);
    } else {
      // Top-level request - acquire mutex
      // MUTEX: Wait for lock with bounded timeout to prevent deadlock
      const MAX_WAIT_MS = 5000; // Maximum 5 seconds wait
      const POLL_INTERVAL_MS = 50; // Check every 50ms
      let waitedMs = 0;
      
      while (ttsInProgressRef.current && waitedMs < MAX_WAIT_MS) {
        console.log(`🔒 TTS lock held - waiting for release (${waitedMs}ms/${MAX_WAIT_MS}ms)`);
        
        // Abort previous fetch request (triggers its finally block to release mutex)
        if (ttsAbortControllerRef.current) {
          ttsAbortControllerRef.current.abort();
        }
        
        // Stop all currently playing audio (idempotent - doesn't touch mutex)
        stopSpeaking();
        
        // Wait before rechecking
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
        waitedMs += POLL_INTERVAL_MS;
      }
      
      // If we hit timeout, force release mutex to prevent permanent deadlock
      if (ttsInProgressRef.current) {
        console.warn(`⚠️ TTS mutex timeout after ${MAX_WAIT_MS}ms - force releasing`);
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
      }

      // Acquire mutex with unique token (lock is now guaranteed free)
      myToken = ++ttsTokenRef.current;
      ttsInProgressRef.current = true;
      ttsAbortControllerRef.current = new AbortController();
      abortSignal = ttsAbortControllerRef.current.signal;
      console.log(`🔒 TTS mutex acquired (token: ${myToken})`);
    }

    try {
      // Clean text for better speech quality
      const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u26FF]|[\u2700-\u27BF]|[\uFE00-\uFE0F]/g;
      
      const cleanedText = text
        .replace(emojiRegex, '')
        .replace(/#{1,6}\s*/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        // CRITICAL: Remove markdown links - keep display text, remove URLs
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        // Remove URL-encoded characters and website names
        .replace(/\+/g, ' ')  // Replace + with space
        .replace(/\.com|\.org|\.net|\.io/g, '')  // Remove domain extensions
        .replace(/https?:\/\/[^\s]+/g, '')  // Remove any remaining URLs
        // Month abbreviations to full names for natural speech
        .replace(/\bJan\b/g, 'January')
        .replace(/\bFeb\b/g, 'February')
        .replace(/\bMar\b/g, 'March')
        .replace(/\bApr\b/g, 'April')
        .replace(/\bJun\b/g, 'June')
        .replace(/\bJul\b/g, 'July')
        .replace(/\bAug\b/g, 'August')
        .replace(/\bSep\b/g, 'September')
        .replace(/\bOct\b/g, 'October')
        .replace(/\bNov\b/g, 'November')
        .replace(/\bDec\b/g, 'December')
        .replace(/[•·]/g, '')
        .replace(/→/g, ' to ')
        .replace(/←/g, ' from ')
        .replace(/✓/g, 'yes')
        .replace(/✗/g, 'no')
        .replace(/\bAPI\b/g, 'A P I')
        .replace(/\bURL\b/g, 'U R L')
        .replace(/\s+/g, ' ')
        .trim();

      // Fallback if text becomes too short
      const finalText = cleanedText && cleanedText.length >= 5 ? cleanedText : "I'm here to help you with your travel plans!";

      console.log('📝 Cleaned text for Google Cloud:', finalText.substring(0, 100) + '...', 'Length:', finalText.length);

      // Get language code
      const userLanguage = detectedLanguage || localStorage.getItem('aiCompanionLanguage') || 'en-US';
      
      // Map language code to proper format (en-US-Wavenet-F for female voice)
      const languageCode = userLanguage.split('-').slice(0, 2).join('-'); // e.g., 'en-US'
      
      // Use voice preference system for flexible gender-based voice selection
      // Defaults to female/calm (Rachel) but can switch to male voice on request
      console.log('🎭 BEFORE getVoiceForPersonality - rachelPersonality state:', rachelPersonality);
      console.log('🎭 BEFORE getVoiceForPersonality - gender state:', gender);
      const personalityConfig = getVoiceForPersonality(languageCode, rachelPersonality, gender);
      const voiceName = personalityConfig.voice;
      const pitch = personalityConfig.pitch || 0;
      const speakingRate = personalityConfig.speakingRate || 1.0;
      
      console.log(`🎙️ Using ${gender} voice with "${rachelPersonality}" personality:`, {
        voice: voiceName,
        pitch,
        speakingRate,
        language: languageCode,
        gender,
        rachelPersonalityState: rachelPersonality,
        personalityFromHook: personality
      });
      
      // Call backend API with abort signal
      const response = await fetch('/api/google-cloud/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: finalText,
          language_code: languageCode,
          voice_name: voiceName,
          voice_gender: gender === 'male' ? 'MALE' : 'FEMALE',
          pitch: pitch,
          speaking_rate: speakingRate
        }),
        signal: abortSignal,
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Google Cloud TTS API error:', response.status, errorText);
        throw new Error(`Google Cloud TTS failed: ${response.status}`);
      }

      // Get audio blob
      const audioBlob = await response.blob();
      console.log('✅ Google Cloud TTS success! Audio blob size:', audioBlob.size, 'bytes');
      console.log('📱 Device info:', {
        userAgent: navigator.userAgent,
        isMobile: /iPhone|iPad|iPod|Android/i.test(navigator.userAgent),
        isSafari: /^((?!chrome|android).)*safari/i.test(navigator.userAgent)
      });

      // Use the Web Audio API fallback method for Safari compatibility
      try {
        await tryPlayAudioWithFallbacks(audioBlob, text, detectedLanguage, abortSignal);
        console.log('✅ Google Cloud audio playback completed');
      } catch (playError: any) {
        console.error('❌ Audio playback failed:', playError);
        console.log('📱 Play error details:', {
          name: playError.name,
          message: playError.message,
          audioUnlocked,
          hasSessionStorage: sessionStorage.getItem('audioUnlocked')
        });
        
        // Check if this is an autoplay restriction that can be solved
        if (playError.name === 'NotAllowedError' && !audioUnlocked) {
          console.log('⚠️ Autoplay blocked - showing unlock modal');
          setShowAudioUnlockButton(true);
          
          // Show toast to inform user
          toast({
            title: "Audio Blocked",
            description: "Tap 'Enable Audio' button to hear Rachel's voice"
          });
          
          // Store this message for replay after unlock
          setLastSpokenText(text);
          return;
        }
        
        // FALLBACK: Google Cloud audio playback failed - fallback to browser TTS
        console.log('⚠️ Google Cloud audio playback failed - falling back to browser TTS');
        
        // CRITICAL: Clean up audio state before fallback
        setIsSpeaking(false);
        setIsPlayingAudio(false);
        stopSpeaking(); // Stop any partial audio that might be playing
        
        // Fallback to browser TTS (reuse token to prevent competing with newer requests)
        return await speakMessageFallback(text, detectedLanguage, {
          reuseToken: myToken,
          reuseAbort: ttsAbortControllerRef.current!
        });
      }

    } catch (error: any) {
      // Check if this was an abort
      if (error.name === 'AbortError') {
        console.log('⏹️ TTS request aborted (new request started)');
        return;
      }
      
      console.log('❌ Google Cloud TTS error:', error);
      
      // FALLBACK: Google Cloud TTS request failed - fallback to browser TTS
      console.log('⚠️ Google Cloud TTS request failed - falling back to browser TTS');
      
      // CRITICAL: Clean up audio state before fallback
      setIsSpeaking(false);
      setIsPlayingAudio(false);
      stopSpeaking(); // Stop any partial audio that might be playing
      
      // Fallback to browser TTS (reuse token to prevent competing with newer requests)
      return await speakMessageFallback(text, detectedLanguage, {
        reuseToken: myToken,
        reuseAbort: ttsAbortControllerRef.current!
      });
    } finally {
      // CRITICAL: Only clear mutex and abort controller if NOT a reused token
      if (!isReusedToken && ttsTokenRef.current === myToken) {
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
        console.log(`🔓 TTS mutex unlocked (token: ${myToken})`);
      } else if (isReusedToken) {
        console.log(`♻️ Reused token fallback complete (token: ${myToken}) - NOT clearing mutex`);
      } else {
        console.log(`⚠️ Mutex owned by different request (current: ${ttsTokenRef.current}, mine: ${myToken})`);
      }
    }
  };

  // Enhanced speech with ElevenLabs AI voices
  const speakMessageWithElevenLabs = async (
    text: string, 
    detectedLanguage?: string,
    options?: { reuseToken?: number; reuseAbort?: AbortController }
  ) => {
    console.log('🎤 ElevenLabs TTS - Processing:', text.substring(0, 50) + '...');

    // Store the text for potential voice switching
    setLastSpokenText(text);

    // Early return checks BEFORE acquiring mutex
    if (!speechEnabled) {
      console.log('❌ Speech is disabled');
      return;
    }

    let myToken: number;
    let abortSignal: AbortSignal;
    let isReusedToken = false;

    // MUTEX: Reuse token if this is an internal fallback, otherwise acquire new mutex
    if (options?.reuseToken && options?.reuseAbort) {
      // Internal fallback - reuse existing token and abort controller
      myToken = options.reuseToken;
      abortSignal = options.reuseAbort.signal;
      isReusedToken = true;
      console.log(`🔄 Reusing mutex from fallback (token: ${myToken})`);
    } else {
      // Top-level request - acquire mutex
      // MUTEX: Wait for lock with bounded timeout to prevent deadlock
      const MAX_WAIT_MS = 5000; // Maximum 5 seconds wait
      const POLL_INTERVAL_MS = 50; // Check every 50ms
      let waitedMs = 0;
      
      while (ttsInProgressRef.current && waitedMs < MAX_WAIT_MS) {
        console.log(`🔒 TTS lock held - waiting for release (${waitedMs}ms/${MAX_WAIT_MS}ms)`);
        
        // Abort previous fetch request (triggers its finally block to release mutex)
        if (ttsAbortControllerRef.current) {
          ttsAbortControllerRef.current.abort();
        }
        
        // Stop all currently playing audio (idempotent - doesn't touch mutex)
        stopSpeaking();
        
        // Wait before rechecking
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
        waitedMs += POLL_INTERVAL_MS;
      }
      
      // If we hit timeout, force release mutex to prevent permanent deadlock
      if (ttsInProgressRef.current) {
        console.warn(`⚠️ TTS mutex timeout after ${MAX_WAIT_MS}ms - force releasing`);
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
      }

      // Acquire mutex with unique token (lock is now guaranteed free)
      myToken = ++ttsTokenRef.current;
      ttsInProgressRef.current = true;
      ttsAbortControllerRef.current = new AbortController();
      abortSignal = ttsAbortControllerRef.current.signal;
      console.log(`🔒 TTS mutex acquired (token: ${myToken})`);
    }

    // Check voice preference - delegate to other functions AFTER acquiring mutex
    if (voicePreference === 'browser') {
      console.log('💾 Using system voice per user preference');
      return await speakMessageFallback(text, detectedLanguage, {
        reuseToken: myToken,
        reuseAbort: ttsAbortControllerRef.current!
      });
    }

    if (voicePreference === 'puter') {
      console.log('🎙️ Using Google Cloud TTS per user preference');
      return await speakMessageWithGoogleCloud(text, detectedLanguage, {
        reuseToken: myToken,
        reuseAbort: ttsAbortControllerRef.current!
      });
    }

    try {
      // Clean text for better speech quality
      const emojiRegex = /[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u26FF]|[\u2700-\u27BF]|[\uFE00-\uFE0F]/g;
      
      let cleanedText = text
        .replace(emojiRegex, '')
        .replace(/#{1,6}\s*/g, '')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        // CRITICAL: Remove markdown links - keep display text, remove URLs
        .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
        // Remove URL-encoded characters and website names
        .replace(/\+/g, ' ')  // Replace + with space
        .replace(/\.com|\.org|\.net|\.io/g, '')  // Remove domain extensions
        .replace(/https?:\/\/[^\s]+/g, '')  // Remove any remaining URLs
        // Month abbreviations to full names for natural speech
        .replace(/\bJan\b/g, 'January')
        .replace(/\bFeb\b/g, 'February')
        .replace(/\bMar\b/g, 'March')
        .replace(/\bApr\b/g, 'April')
        .replace(/\bJun\b/g, 'June')
        .replace(/\bJul\b/g, 'July')
        .replace(/\bAug\b/g, 'August')
        .replace(/\bSep\b/g, 'September')
        .replace(/\bOct\b/g, 'October')
        .replace(/\bNov\b/g, 'November')
        .replace(/\bDec\b/g, 'December')
        .replace(/[•·]/g, '')
        .replace(/→/g, ' to ')
        .replace(/←/g, ' from ')
        .replace(/✓/g, 'yes')
        .replace(/✗/g, 'no')
        .replace(/\bAPI\b/g, 'A P I')
        .replace(/\bURL\b/g, 'U R L')
        .replace(/\s+/g, ' ')
        .trim();

      // Fallback if text becomes too short
      if (!cleanedText || cleanedText.length < 5) {
        cleanedText = "I'm here to help you with your travel plans!";
      }

      // Split long text to avoid ElevenLabs limits (max 2500 chars)
      if (cleanedText.length > 2000) {
        cleanedText = cleanedText.substring(0, 1800) + "...";
        console.log('📝 Text truncated to avoid ElevenLabs limits');
      }

      console.log('📝 Cleaned text for ElevenLabs:', cleanedText.substring(0, 100) + '...', 'Length:', cleanedText.length);

      // Use Numa voice (ElevenLabs) with browser fallback and abort signal
      const response = await fetch('/api/elevenlabs/tts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: cleanedText,
          voice_id: DEFAULT_VOICE_ID,
          model_id: 'eleven_turbo_v2'
        }),
        signal: abortSignal,
      });
      
      if (!response.ok) {
        console.log(`❌ ElevenLabs Premium failed (${response.status}), automatically switching to free Rachel voice`);
        
        // Show user-friendly notification about automatic fallback
        if (response.status === 500) {
          toast({
            title: "Switched to Rachel (Free)",
            description: "ElevenLabs quota exceeded. Now using free high-quality Google Cloud voice.",
          });
          
          // Automatically switch to Google Cloud Rachel permanently
          setVoicePreference('puter');
          localStorage.setItem('aiCompanionVoicePreference', 'puter');
        }
        
        // Fallback to free Google Cloud Rachel voice (reuse token to prevent competing with newer requests)
        return await speakMessageWithGoogleCloud(text, detectedLanguage, {
          reuseToken: myToken,
          reuseAbort: ttsAbortControllerRef.current!
        });
      }

      console.log(`✅ ElevenLabs Numa voice success!`);

      const audioBlob = await response.blob();
      
      // Check if we actually got audio data
      if (audioBlob.size === 0) {
        console.log('❌ ElevenLabs returned empty audio blob');
        // Fallback reuses token to prevent competing with newer requests
        return await speakMessageFallback(text, detectedLanguage, {
          reuseToken: myToken,
          reuseAbort: ttsAbortControllerRef.current!
        });
      }
      
      console.log('🎵 ElevenLabs audio blob size:', audioBlob.size, 'bytes, type:', audioBlob.type);
      
      // Validate audio format
      const validTypes = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg'];
      if (!validTypes.some(type => audioBlob.type.includes(type))) {
        console.log('⚠️ Unknown audio type:', audioBlob.type, 'trying anyway...');
      }
      
      // Try multiple playback approaches for better compatibility
      const playbackSuccess = await tryPlayAudioWithFallbacks(audioBlob, text, detectedLanguage, abortSignal);
      
      // CRITICAL: Only fallback to browser TTS if audio playback actually failed
      // This prevents overlapping voices (ElevenLabs + Browser TTS)
      if (!playbackSuccess) {
        console.log('❌ Audio playback failed - falling back to browser TTS');
        return await speakMessageFallback(text, detectedLanguage, {
          reuseToken: myToken,
          reuseAbort: ttsAbortControllerRef.current!
        });
      }
      
      console.log('✅ Audio playback completed successfully - no browser TTS fallback needed');

    } catch (error: any) {
      // Check if this was an abort
      if (error.name === 'AbortError') {
        console.log('⏹️ TTS request aborted (new request started)');
        return;
      }
      
      console.log('❌ ElevenLabs error:', error);
      
      // Show user-friendly notification about automatic fallback
      toast({
        title: "Switched to Rachel (Free)",
        description: "ElevenLabs unavailable. Using free high-quality Google Cloud voice.",
      });
      
      // Automatically switch to Google Cloud Rachel permanently
      setVoicePreference('puter');
      localStorage.setItem('aiCompanionVoicePreference', 'puter');
      
      // Fallback to free Google Cloud Rachel voice (reuse token to prevent competing with newer requests)
      return await speakMessageWithGoogleCloud(text, detectedLanguage, {
        reuseToken: myToken,
        reuseAbort: ttsAbortControllerRef.current!
      });
    } finally {
      // CRITICAL: Only clear mutex and abort controller if NOT a reused token
      if (!isReusedToken && ttsTokenRef.current === myToken) {
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
        console.log(`🔓 TTS mutex unlocked (token: ${myToken})`);
      } else if (isReusedToken) {
        console.log(`♻️ Reused token fallback complete (token: ${myToken}) - NOT clearing mutex`);
      } else {
        console.log(`⚠️ Mutex owned by different request (current: ${ttsTokenRef.current}, mine: ${myToken})`);
      }
    }
  };

  // Fallback to browser TTS if ElevenLabs fails
  const speakMessageFallback = async (
    text: string, 
    detectedLanguage?: string,
    options?: { reuseToken?: number; reuseAbort?: AbortController }
  ) => {
    console.log('=== FALLBACK SPEECH DEBUG ===');
    console.log('Window available:', typeof window !== 'undefined');
    console.log('SpeechSynthesis available:', typeof window !== 'undefined' && 'speechSynthesis' in window);
    console.log('Speech enabled:', speechEnabled);
    console.log('Is audio already playing:', isPlayingAudio);
    console.log('Reuse options:', options ? `token=${options.reuseToken}` : 'acquiring mutex');

    // CRITICAL: Don't play fallback if ElevenLabs audio is already playing
    if (isPlayingAudio) {
      console.log('⛔ ElevenLabs audio is playing - skipping browser TTS fallback');
      return;
    }

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.log('❌ Speech synthesis not supported');
      return;
    }

    if (!speechEnabled) {
      console.log('❌ Speech is disabled');
      return;
    }

    // Acquire mutex if this is a top-level call (no reuse options)
    let myToken: number;
    let myAbortController: AbortController | null = null;
    let isReusedToken = false;

    if (options?.reuseToken && options?.reuseAbort) {
      // Reusing token from parent (this is a fallback)
      myToken = options.reuseToken;
      isReusedToken = true;
      console.log(`🔄 Browser TTS: Reusing mutex (token: ${myToken})`);
    } else {
      // Top-level call - acquire mutex
      while (ttsInProgressRef.current) {
        console.log('🔒 Browser TTS: Lock held - aborting previous request');
        if (ttsAbortControllerRef.current) {
          ttsAbortControllerRef.current.abort();
        }
        stopSpeaking();
        await new Promise(resolve => setTimeout(resolve, 10));
      }

      myToken = ++ttsTokenRef.current;
      ttsInProgressRef.current = true;
      myAbortController = new AbortController();
      ttsAbortControllerRef.current = myAbortController;
      console.log(`🔒 Browser TTS: Mutex acquired (token: ${myToken})`);
    }

    const abortSignal = options?.reuseAbort || myAbortController;

    try {
      // Force reset speech synthesis
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        console.log('Canceling existing speech...');
        window.speechSynthesis.cancel();
      }

      // CRITICAL: Check if already aborted before scheduling playback
      if (abortSignal?.signal.aborted) {
        console.log(`⏹️ Browser TTS: Already aborted, skipping playback (token: ${myToken})`);
        return;
      }

      // Set up abort listener if we have an abort controller
      if (abortSignal) {
        console.log(`🔗 Browser TTS: Setting up abort listener (token: ${myToken})`);
        const abortHandler = () => {
          console.log(`⏹️ Browser TTS aborted by newer request (token: ${myToken})`);
          window.speechSynthesis.cancel();
          setIsSpeaking(false);
        };
        abortSignal.signal.addEventListener('abort', abortHandler, { once: true });
      }

      // Small delay to ensure clean state
      setTimeout(() => {
        // Double-check if aborted during the delay
        if (options?.reuseAbort?.signal.aborted) {
          console.log(`⏹️ Browser TTS: Aborted during delay (token: ${options.reuseToken})`);
          return;
        }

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
        
        // Clean text for intelligent, human-like speech (more conservative approach)
        let cleanedText = speechText
          // Remove common emojis but be less aggressive
          .replace(/[🌟🎉✨🚀🎯✅❌🔥💡🎵🎶🗺️🌍🌎🌏]/g, '') // Specific common emojis
          .replace(/[\u2600-\u26FF]/g, '') // Misc symbols (arrows, checkmarks)
          .replace(/[\uD83D][\uDE00-\uDE4F]/g, '') // Emoticons ES5-compatible
          // Clean markdown formatting but preserve content
          .replace(/#{1,6}\s*/g, '') // Headers
          .replace(/\*\*([^*]+)\*\*/g, '$1') // Bold **text** 
          .replace(/\*([^*]+)\*/g, '$1') // Italic *text*
          .replace(/`([^`]+)`/g, '$1') // Inline code
          // CRITICAL: Remove markdown links - keep display text, remove URLs
          .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
          // Remove URL-encoded characters and website names
          .replace(/\+/g, ' ')  // Replace + with space
          .replace(/\.com|\.org|\.net|\.io/g, '')  // Remove domain extensions
          .replace(/https?:\/\/[^\s]+/g, '')  // Remove any remaining URLs
          // Month abbreviations to full names for natural speech
          .replace(/\bJan\b/g, 'January')
          .replace(/\bFeb\b/g, 'February')
          .replace(/\bMar\b/g, 'March')
          .replace(/\bApr\b/g, 'April')
          .replace(/\bJun\b/g, 'June')
          .replace(/\bJul\b/g, 'July')
          .replace(/\bAug\b/g, 'August')
          .replace(/\bSep\b/g, 'September')
          .replace(/\bOct\b/g, 'October')
          .replace(/\bNov\b/g, 'November')
          .replace(/\bDec\b/g, 'December')
          // Clean up special characters
          .replace(/[•·]/g, '') // Bullet points
          .replace(/→/g, ' to ') // Arrow
          .replace(/←/g, ' from ') // Arrow  
          .replace(/✓/g, 'yes') // Checkmark
          .replace(/✗/g, 'no') // X mark
          // Make technical terms more natural
          .replace(/\bAPI\b/g, 'A P I')
          .replace(/\bURL\b/g, 'U R L')
          
        // Add natural pauses
        let conversationalText = cleanedText
          .replace(/\./g, '. ')
          .replace(/,/g, ', ')  
          .replace(/!/g, '! ')
          .replace(/\?/g, '? ')
          .replace(/:/g, ': ')
          .replace(/\s+/g, ' ')
          .trim();

        // Debug logging to see what's being processed
        console.log('📝 Original text:', speechText.substring(0, 100) + '...');
        console.log('🧹 Cleaned text:', conversationalText.substring(0, 100) + '...');
        console.log('📏 Text length - Original:', speechText.length, 'Cleaned:', conversationalText.length);
        
        // Fallback if text becomes too short or empty
        if (!conversationalText || conversationalText.trim().length < 5) {
          console.log('⚠️ Text too short after cleaning, using fallback');
          conversationalText = "I'm having trouble reading this message, but I'm here to help you with travel!";
        }

        const utterance = new SpeechSynthesisUtterance(conversationalText);
        
        // Set voice properties for natural, friendly conversation
        utterance.rate = 0.95; // Slightly faster, more conversational
        utterance.pitch = 1.1; // Slightly higher, more friendly and engaging  
        utterance.volume = 0.9; // Slightly softer, less robotic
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
          
          console.log('🌍 Language detected:', userLanguage, 'Language prefix:', langPrefix);
          console.log('📋 Total available voices:', voices.length);
          console.log('🔍 Urdu voices:', voices.filter(v => v.lang.startsWith('ur')).map(v => `${v.name} (${v.lang})`));
          console.log('🔍 Hindi voices:', voices.filter(v => v.lang.startsWith('hi')).map(v => `${v.name} (${v.lang})`));
          console.log('🔍 Arabic voices:', voices.filter(v => v.lang.startsWith('ar')).map(v => `${v.name} (${v.lang})`));
          console.log('✅ Selected voice:', preferredVoice?.name || 'Default', 'Language:', preferredVoice?.lang);
          
          // If no language-specific voice was found for non-English languages, warn the user
          if (langPrefix !== 'en' && (!preferredVoice || preferredVoice.lang.startsWith('en'))) {
            console.warn(`⚠️ No ${userLanguage} voice available in your browser. Using fallback voice. For better ${userLanguage} pronunciation, switch to Rachel voice by saying "go to Rachel".`);
          }
          
          utterance.voice = preferredVoice || null;
          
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
    } finally {
      // CRITICAL: Only clear mutex if NOT a reused token
      if (!isReusedToken && ttsTokenRef.current === myToken) {
        ttsInProgressRef.current = false;
        ttsAbortControllerRef.current = null;
        console.log(`🔓 Browser TTS: Mutex unlocked (token: ${myToken})`);
      } else if (isReusedToken) {
        console.log(`♻️ Browser TTS: Reused token complete (token: ${myToken}) - NOT clearing mutex`);
      } else {
        console.log(`⚠️ Browser TTS: Mutex owned by different request (current: ${ttsTokenRef.current}, mine: ${myToken})`);
      }
    }
  };

  const toggleSpeech = () => {
    const newState = !speechEnabled;
    
    // CRITICAL FOR iOS: Unlock audio IMMEDIATELY within user gesture (synchronous)
    if (newState && mobileRestrictions.requiresInteraction && !audioUnlocked) {
      console.log('🔓 Unlocking audio via voice toggle (iOS mobile)...');
      
      // Play silent audio IMMEDIATELY (must be synchronous within click handler)
      const silentAudio = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPkAAAAAAD/+xDEAAP8ACIAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPk//sQxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==');
      silentAudio.play().then(() => {
        console.log('✅ Audio unlocked via voice toggle!');
        setAudioUnlocked(true);
        setShowAudioUnlockButton(false);
        sessionStorage.setItem('audioUnlocked', 'true');
      }).catch(err => {
        console.error('❌ Audio unlock failed:', err);
      });
    }
    
    setSpeechEnabled(newState);
    
    // Save to localStorage
    if (typeof window !== 'undefined') {
      localStorage.setItem('aiCompanionVoiceEnabled', JSON.stringify(newState));
    }
    
    // ALWAYS set audioUnlocked when enabling voice (critical for mobile ElevenLabs)
    if (newState && mobileRestrictions.requiresInteraction) {
      setAudioUnlocked(true);
      setShowAudioUnlockButton(false);
      sessionStorage.setItem('audioUnlocked', 'true');
      console.log('✅ Audio FORCE unlocked for mobile Rachel voice');
    }
    
    // Stop any current speech when disabling
    if (!newState && isSpeaking && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
    
    // AUDIO CONFIRMATION: Speak the new state so user knows it worked
    if (typeof window !== 'undefined' && 'speechSynthesis' in window && mobileRestrictions.speechSynthesis) {
      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(newState ? 'Voice on' : 'Voice off');
        utterance.rate = 1.2;
        utterance.volume = 0.8;
        utterance.pitch = 1.0;
        
        // Use a clear English voice
        const voices = window.speechSynthesis.getVoices();
        const englishVoice = voices.find(v => v.lang.startsWith('en-')) || voices[0];
        if (englishVoice) {
          utterance.voice = englishVoice;
        }
        
        window.speechSynthesis.speak(utterance);
        console.log('🔊 Confirmation spoken:', newState ? 'Voice on' : 'Voice off');
      }, 100);
    }
    
    console.log('Voice toggle:', newState ? 'ENABLED' : 'DISABLED');
  };

  const stopSpeaking = () => {
    // Log who called this function for debugging
    console.log('🛑 Stopping all speech...');
    console.log('📍 stopSpeaking called from:', new Error().stack);
    
    // CRITICAL: Abort the AbortController to stop TTS functions immediately
    if (ttsAbortControllerRef.current) {
      console.log('⏹️ Aborting TTS AbortController');
      ttsAbortControllerRef.current.abort();
      ttsAbortControllerRef.current = null;
    }
    
    // CRITICAL FIX: Stop ALL active audio instances, not just current ref
    console.log(`🛑 Stopping ${activeAudioInstances.current.size} active audio instance(s)`);
    activeAudioInstances.current.forEach((audio) => {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.src = ''; // Force unload
        console.log('  ✅ Stopped audio instance');
      } catch (err) {
        console.warn('  ⚠️ Error stopping audio instance:', err);
      }
    });
    // CRITICAL: Clear the Set to prevent memory leaks
    activeAudioInstances.current.clear();
    console.log('🧹 Cleared active audio instances Set');
    
    // Stop audio (Google Cloud TTS, ElevenLabs, etc.) if playing
    if (currentAudioRef.current) {
      console.log('🛑 Stopping current audio reference');
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      
      // Clean up blob URL if it exists (Google Cloud TTS)
      const blobUrl = (currentAudioRef.current as any).blobUrl;
      if (blobUrl) {
        URL.revokeObjectURL(blobUrl);
        console.log('🧹 Cleaned up blob URL');
      }
      
      currentAudioRef.current = null;
    }
    
    // Stop browser speech synthesis if playing
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        console.log('🛑 Stopping browser speech synthesis');
        window.speechSynthesis.cancel();
      }
    }
    
    setIsSpeaking(false);
    setIsPlayingAudio(false);
    console.log('✅ All speech stopped (idempotent audio cleanup complete)');
  };

  // Mobile-optimized chat interface
  if (!isOpen) {
    return (
      <div className="fixed bottom-20 right-4 z-50">
        <Button
          onClick={() => controlledSetIsOpen(true)}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white rounded-full w-14 h-14 shadow-lg hover:shadow-xl transition-all duration-300 animate-pulse"
          data-testid="button-open-ai-chat"
        >
          <MessageCircle className="w-6 h-6" />
        </Button>
        <div className="absolute -top-12 right-0 bg-black/80 text-white text-xs px-3 py-1 rounded-lg opacity-0 hover:opacity-100 transition-opacity">
          AI Travel Companion
        </div>
      </div>
    );
  }

  // Handle embedded mode - render without modal/overlay
  if (embedded) {
    return (
      <div className="h-full bg-slate-700 flex flex-col overflow-hidden">
        {/* Header with refresh button for embedded mode */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-600 border-b border-slate-500">
          <div className="flex flex-col flex-1 min-w-0">
            <div className="flex items-center space-x-2">
              <h3 className="text-lg font-bold text-white">🌟 AI Travel Companion</h3>
              <span className="text-sm text-slate-300">✨</span>
            </div>
            {userLocation && (
              <div className="flex items-center space-x-1 text-xs text-slate-300 mt-0.5">
                <MapPin className="w-3 h-3 shrink-0" />
                <span className="truncate">{userLocation.city}</span>
                {(() => {
                  console.log('[GPS Badge Debug] userLocation:', userLocation);
                  console.log('[GPS Badge Debug] accuracy exists:', !!userLocation.accuracy);
                  if (userLocation.accuracy) {
                    console.log('[GPS Badge Debug] accuracy.meters:', userLocation.accuracy.meters);
                  }
                  return null;
                })()}
                {userLocation.accuracy && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Badge
                          variant="secondary"
                          className={`${classifyGPSAccuracy(userLocation.accuracy.meters).bgColor} ${classifyGPSAccuracy(userLocation.accuracy.meters).color} border-0 text-[10px] px-1 py-0 h-4 cursor-help ml-1`}
                          data-testid="badge-rachel-gps-page"
                        >
                          <Radio className="w-2.5 h-2.5" />
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="bg-slate-900 text-white border-slate-700 text-xs">
                        <div className="space-y-0.5">
                          <p className="font-semibold">
                            {classifyGPSAccuracy(userLocation.accuracy.meters).label} ({Math.round(userLocation.accuracy.meters)}m)
                          </p>
                          <p className="text-[10px] text-slate-300">
                            {classifyGPSAccuracy(userLocation.accuracy.meters).description}
                          </p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {/* Voice Gender Toggle Button */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`h-8 w-8 p-0 transition-colors ${
                      gender === 'male' 
                        ? 'text-blue-300 hover:bg-blue-500/20 hover:text-blue-200' 
                        : 'text-pink-300 hover:bg-pink-500/20 hover:text-pink-200'
                    }`}
                    onClick={handleVoiceToggle}
                    data-testid="button-voice-toggle-embedded"
                    title={`${gender === 'male' ? 'Male' : 'Female'} - ${personality.charAt(0).toUpperCase() + personality.slice(1)}`}
                  >
                    <Volume2 className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="bg-slate-900 text-white border-slate-700">
                  <p className="text-xs text-white">
                    {gender === 'male' ? 'Male' : 'Female'} - {personality.charAt(0).toUpperCase() + personality.slice(1)}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            
            {/* Refresh Chat Button */}
            <Button
              size="sm"
              variant="ghost"
              className="text-white hover:bg-slate-500 h-8 w-8 p-0"
              onClick={() => {
                // Clear messages for fresh start but maintain location context
                setMessages([]);
                setSuggestions([]);
                setInput('');
                // Location context is preserved via userLocation state
              }}
              data-testid="button-refresh-companion"
              title="Start fresh conversation (keeps location context)"
            >
              <RotateCcw className="w-4 h-4" />
            </Button>
          </div>
        </div>
        
        {/* Scrollable messages area - enlarged for better readability */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-3 min-h-0 bg-slate-700" style={{ touchAction: 'pan-y' }}>
          {messages.length === 0 && (
            <div className="text-center px-4 py-8">
              <div className="w-16 h-16 bg-slate-600 rounded-full flex items-center justify-center mb-4 mx-auto">
                <MessageCircle className="w-8 h-8 text-slate-300" />
              </div>
              <h3 className="text-lg font-bold text-white mb-3">AI Travel Companion</h3>
              <p className="text-sm text-slate-300 mb-4">
                Ask me anything about travel!
              </p>
            </div>
          )}
          
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] p-3 rounded-lg ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-white border border-slate-600'
                }`}
              >
                <div className="whitespace-pre-wrap text-base">{parseMarkdownLinks(message.content)}</div>
                <div className={`text-sm mt-1 opacity-70 ${
                  message.role === 'user' ? 'text-blue-100' : 'text-slate-400'
                }`}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}
          
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-slate-800 text-white p-3 rounded-lg border border-slate-600">
                <div className="flex space-x-1.5">
                  <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-2 h-2 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Quick Actions - Larger buttons for better visibility with carousel */}
        <div className="px-4 py-3 flex-shrink-0 border-t border-slate-600 bg-slate-700">
          <div className="flex items-center justify-between mb-2">
            <div className="text-sm text-slate-400">{messages.length === 0 ? 'Quick Actions:' : 'Suggestions:'}</div>
            {quickActions.length > 6 && (
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-5 w-5 p-0 text-slate-400 hover:text-slate-200"
                  onClick={() => setSuggestionPageIndex(Math.max(0, suggestionPageIndex - 1))}
                  disabled={suggestionPageIndex === 0}
                  title="Previous suggestions"
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="text-xs text-slate-500 px-1">
                  {suggestionPageIndex + 1} / {Math.ceil(quickActions.length / 6)}
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-5 w-5 p-0 text-slate-400 hover:text-slate-200"
                  onClick={() => setSuggestionPageIndex(Math.min(Math.ceil(quickActions.length / 6) - 1, suggestionPageIndex + 1))}
                  disabled={suggestionPageIndex >= Math.ceil(quickActions.length / 6) - 1}
                  title="More suggestions"
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {quickActions.slice(suggestionPageIndex * 6, (suggestionPageIndex + 1) * 6).map((action, index) => (
              <Button
                key={index}
                size="sm"
                variant="outline"
                className="text-sm p-2 h-auto flex flex-col items-center space-y-1 border border-slate-600 text-slate-300 hover:bg-blue-600 hover:text-white hover:border-blue-600 bg-slate-700/50 transition-colors"
                onClick={() => handleQuickAction(action)}
                data-testid={`button-quick-action-${suggestionPageIndex * 6 + index}`}
              >
                <action.icon className="w-5 h-5" />
                <span className="text-xs text-center leading-tight">{action.label}</span>
              </Button>
            ))}
          </div>
        </div>

        {/* Voice & Location Controls - Larger for better visibility */}
        <div className="px-2 py-1.5 bg-slate-700 border-t border-slate-600 flex-shrink-0">
          {/* Row 1: Critical controls - Mic, Voice Toggle, Stop */}
          <div className="flex items-center justify-center gap-2 mb-1.5">
            <Button
              size="lg"
              variant={isListening ? "default" : "outline"}
              onPointerDown={(e) => {
                e.preventDefault();
                // CRITICAL: Capture pointer on currentTarget (button) not target (could be child icon)
                e.currentTarget.setPointerCapture(e.pointerId);
                
                if (!chatMutation.isPending) {
                  if (!mobileRestrictions.speechRecognition) {
                    toast({
                      title: "🎤 Voice input not available",
                      description: "Voice input requires Chrome, Edge, or Safari browser. Firefox doesn't support speech recognition yet.",
                    });
                    return;
                  }
                  // Stop Rachel if she's speaking - user wants to interrupt!
                  if (isPlayingAudio || isSpeaking) {
                    stopSpeaking();
                  }
                  startListening();
                }
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                if (isListening && mobileRestrictions.speechRecognition) {
                  stopListening();
                }
              }}
              onPointerCancel={(e) => {
                e.preventDefault();
                // CRITICAL: System cancel ≠ user release! Don't send message on cancel.
                // Just stop recognition but keep isMicHeldRef true for auto-restart
                console.log('⚠️ Pointer cancelled (system event) - stopping without sending');
                if (recognitionRef.current && isListening) {
                  recognitionRef.current.stop();
                  // Don't call stopListening() - it would mark as manual stop and send message!
                  // Let onend handle this as an auto-end and restart if still needed
                }
              }}
              disabled={chatMutation.isPending}
              className={`h-10 px-4 select-none flex items-center gap-2 font-semibold ${
                isListening 
                  ? 'bg-red-500 hover:bg-red-600 text-white scale-95 animate-pulse' 
                  : chatMutation.isPending
                  ? 'border-gray-600 text-gray-500 opacity-50 cursor-not-allowed'
                  : mobileRestrictions.speechRecognition
                  ? 'border-red-500 text-red-400 hover:bg-red-500/20 hover:border-red-400'
                  : 'border-slate-500 text-slate-400 hover:bg-slate-600 hover:border-slate-400'
              }`}
              data-testid="button-voice-listen"
              title={
                !mobileRestrictions.speechRecognition
                  ? '🎤 Voice input blocked by iOS in PWA mode. Use Safari browser for voice features.'
                  : chatMutation.isPending 
                  ? 'Processing...' 
                  : (isPlayingAudio || isSpeaking)
                  ? 'HOLD to interrupt and speak'
                  : 'HOLD to speak, RELEASE to send'
              }
            >
              {isListening ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span className="text-sm">LISTENING...</span>
                </>
              ) : !mobileRestrictions.speechRecognition ? (
                <>
                  <MessageSquare className="w-4 h-4" />
                  <span className="text-xs">Voice unavailable on iOS PWA - Please type</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span className="text-sm">HOLD TO SPEAK</span>
                </>
              )}
            </Button>
            
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={speechEnabled ? "default" : "outline"}
                onClick={toggleSpeech}
                className={`h-7 px-2 ${
                  speechEnabled 
                    ? 'bg-green-500 hover:bg-green-600 text-white' 
                    : 'border-gray-600 text-gray-300 hover:border-green-500 hover:text-green-400'
                }`}
                data-testid="button-voice-toggle"
                title={speechEnabled ? 'Voice responses enabled' : 'Voice responses disabled'}
              >
                {speechEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              </Button>

              {isSpeaking && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={stopSpeaking}
                  className="border-red-600 bg-red-900/30 text-red-400 hover:bg-red-800/50 hover:border-red-500 h-7 px-2 animate-pulse"
                  data-testid="button-voice-stop"
                  title="Stop Rachel from speaking"
                >
                  <VolumeX className="w-3.5 h-3.5 mr-0.5" />
                  <span className="font-semibold text-xs">STOP</span>
                </Button>
              )}
            </div>
          </div>

          {/* Row 2: Optional controls - Voice selector, Personality, Audio ON, Language, Location, Replay */}
          <div className="flex items-center justify-start flex-wrap gap-1.5">
            {/* Voice Selector */}
            <Select
              value={voicePreference}
              onValueChange={(value: 'puter' | 'elevenlabs' | 'browser') => {
                console.log('🎙️ Voice selector changed to:', value);
                setVoicePreference(value);
                localStorage.setItem('aiCompanionVoicePreference', value);
                
                // Show confirmation toast
                const voiceName = value === 'puter' ? 'Rachel' : value === 'elevenlabs' ? 'Numa' : 'System Voice';
                toast({
                  title: "Voice Changed",
                  description: `Switched to ${voiceName}`,
                });
                
                // Unlock audio for mobile if switching to Rachel or Numa
                if ((value === 'puter' || value === 'elevenlabs') && mobileRestrictions.requiresInteraction && !audioUnlocked) {
                  const silentAudio = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPkAAAAAAD/+xDEAAP8ACIAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPk//sQxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==');
                  silentAudio.play().then(() => {
                    setAudioUnlocked(true);
                    setShowAudioUnlockButton(false);
                    sessionStorage.setItem('audioUnlocked', 'true');
                  }).catch(() => {});
                  setAudioUnlocked(true);
                }
              }}
            >
              <SelectTrigger className="h-7 w-[95px] sm:w-[140px] bg-slate-700 border-slate-600 text-white text-xs" data-testid="select-voice-preference">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="puter">🎙️ Rachel</SelectItem>
                <SelectItem value="elevenlabs">✨ Numa</SelectItem>
                <SelectItem value="browser">🔊 System Voice</SelectItem>
              </SelectContent>
            </Select>

            {/* Rachel Personality Selector - only show when using Google Cloud Rachel */}
            {voicePreference === 'puter' && (
              <Select
                value={rachelPersonality}
                onValueChange={(value: 'calm' | 'enthusiastic' | 'professional' | 'warm') => {
                  console.log('💫 Rachel personality changed to:', value);
                  setRachelPersonality(value);
                  localStorage.setItem('rachelPersonality', value);
                  
                  const personalityNames = {
                    calm: 'Calm & Soothing',
                    enthusiastic: 'Bright & Enthusiastic',
                    professional: 'Professional & Clear',
                    warm: 'Warm & Friendly'
                  };
                  
                  toast({
                    title: "Rachel's Style Changed",
                    description: `Now using: ${personalityNames[value]}`,
                  });
                }}
              >
                <SelectTrigger className="h-7 w-[95px] sm:w-[150px] bg-slate-700 border-slate-600 text-white text-xs" data-testid="select-rachel-personality">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="calm">😌 Calm</SelectItem>
                  <SelectItem value="enthusiastic">✨ Enthusiastic</SelectItem>
                  <SelectItem value="professional">💼 Professional</SelectItem>
                  <SelectItem value="warm">🤗 Warm</SelectItem>
                </SelectContent>
              </Select>
            )}

            {/* Enable Audio Button - ALWAYS visible on mobile, shows ON/OFF state */}
            {mobileRestrictions.requiresInteraction && 
             speechEnabled && 
             (voicePreference === 'puter' || voicePreference === 'elevenlabs') && (
              <Button
                size="sm"
                variant={audioUnlocked ? "default" : "default"}
                onClick={unlockAudio}
                className={`h-7 px-2 transition-all ${
                  audioUnlocked 
                    ? 'bg-green-600 hover:bg-green-700 text-white border-2 border-green-400' 
                    : 'bg-blue-500 hover:bg-blue-600 text-white animate-pulse'
                }`}
                data-testid="button-enable-audio"
                title={audioUnlocked ? "Audio is ON" : "Tap to enable Rachel's voice"}
              >
                <Volume2 className="w-3 h-3 mr-0.5" />
                <span className="text-xs font-semibold">
                  {audioUnlocked ? 'ON' : 'Audio'}
                </span>
              </Button>
            )}

            {activeResponseLanguage !== 'en-US' && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setActiveResponseLanguage('en-US');
                  localStorage.setItem('aiCompanionLanguage', 'en-US');
                  toast({
                    title: "Language reset",
                    description: "Rachel will now speak in English",
                  });
                }}
                className="h-7 px-2 border-amber-600 text-amber-300 hover:border-amber-500 hover:text-amber-400"
                data-testid="button-reset-language"
                title="Reset Rachel to speak English"
              >
                🌐 EN
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => getUserLocation(false)}
              className="h-7 px-2 border-blue-600 text-blue-300 hover:border-blue-500 hover:text-blue-400"
              data-testid="button-detect-location"
              title="Detect my location for personalized recommendations"
            >
              <MapPin className="w-3 h-3" />
            </Button>

            {/* Email my plan button - only show for authenticated users with journeys */}
            {isAuthenticated && userJourneys && userJourneys.length > 0 && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  // Send the most recent journey
                  const mostRecentJourney = userJourneys[0];
                  if (mostRecentJourney?.id) {
                    emailItineraryMutation.mutate({ journeyId: mostRecentJourney.id });
                  }
                }}
                disabled={emailItineraryMutation.isPending}
                className="h-7 px-2 border-purple-600 text-purple-300 hover:border-purple-500 hover:text-purple-400"
                data-testid="button-email-plan"
                title="Email your itinerary with PDF and calendar attachments"
              >
                {emailItineraryMutation.isPending ? (
                  <>
                    <span className="animate-spin mr-1">⏳</span>
                    <span className="hidden sm:inline">Sending...</span>
                  </>
                ) : (
                  <>
                    📧 <span className="hidden sm:inline ml-1">Email my plan</span>
                  </>
                )}
              </Button>
            )}

            {isSpeaking && lastSpokenText && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  stopSpeaking();
                  setTimeout(() => speakMessageWithElevenLabs(lastSpokenText), 200);
                }}
                className="h-7 px-2 border-blue-600 text-blue-300 hover:border-blue-500 hover:text-blue-400"
                data-testid="button-replay-voice"
                title="Replay with selected voice"
              >
                🔄
              </Button>
            )}
          </div>
        </div>

        {/* Embedded input area - simplified without redundant buttons */}
        <div className="bg-slate-700 border-t border-slate-600 p-3 flex-shrink-0">
          <div className="flex space-x-2 items-center">
            {/* Hidden file input */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileUpload}
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt"
              className="hidden"
              data-testid="input-file-upload"
            />
            
            {/* Native camera capture input */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleCameraCapture}
              className="hidden"
              aria-label="Capture photo with camera"
            />
            
            {/* File upload button */}
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={fileUploadMutation.isPending}
              className="bg-slate-600 hover:bg-slate-500 h-12 w-12 rounded-lg flex-shrink-0"
              data-testid="button-upload-file"
              title="Upload PDF, Word doc, image, or text file"
            >
              {fileUploadMutation.isPending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Paperclip className="w-5 h-5" />
              )}
            </Button>
            
            <div className="flex-1">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={isListening ? "🎤 Listening..." : "Ask me about travel plans, destinations, recommendations..."}
                className="bg-slate-700 border border-slate-600 text-white placeholder-slate-400 h-12 text-base rounded-lg focus:bg-slate-600 focus:border-blue-500 focus:text-white"
                disabled={chatMutation.isPending || isListening}
                data-testid="input-chat-message"
              />
            </div>
            <Button
              onClick={handleSendMessage}
              disabled={!input.trim() || chatMutation.isPending || isListening}
              className="bg-blue-600 hover:bg-blue-700 h-12 w-12 rounded-lg flex-shrink-0"
              data-testid="button-send-message"
            >
              <Send className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Mobile-first compact bottom sheet chat interface
  return (
    <>
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 z-40 bg-black/30 backdrop-blur-sm transition-opacity duration-300"
        onClick={() => {
          if (navigateOnClose) {
            navigate('/ai-travel-agent');
          } else {
            controlledSetIsOpen(false);
          }
        }}
        data-testid="ai-chat-backdrop"
      />
      
      {/* Compact bottom sheet container */}
      <div className="fixed inset-x-0 bottom-0 z-50 h-[60vh] max-h-[500px] bg-netflix-black rounded-t-2xl border-t border-gray-700 shadow-2xl transform transition-transform duration-300 ease-out flex flex-col">
        {/* Compact header with drag handle */}
        <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-4 py-2 rounded-t-2xl flex-shrink-0">
          {/* Drag handle */}
          <div className="w-12 h-1 bg-white/30 rounded-full mx-auto mb-2"></div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="text-xs opacity-50">v2.1</span>
              <div className="relative">
                <Avatar className="w-8 h-8 border-2 border-white">
                  <AvatarFallback className="bg-yellow-500 text-white text-xs">🧭</AvatarFallback>
                </Avatar>
                <div className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-green-500 rounded-full border border-white"></div>
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold truncate">AI Travel Companion</h3>
                {userLocation && (
                  <div className="flex items-center space-x-1 text-xs opacity-90">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{userLocation.city}</span>
                    {userLocation.accuracy && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Badge
                              variant="secondary"
                              className={`${classifyGPSAccuracy(userLocation.accuracy.meters).bgColor} ${classifyGPSAccuracy(userLocation.accuracy.meters).color} border-0 text-[10px] px-1 py-0 h-4 cursor-help ml-1`}
                              data-testid="badge-rachel-gps"
                            >
                              <Radio className="w-2 h-2" />
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent side="bottom" className="bg-slate-900 text-white border-slate-700 text-xs">
                            <div className="space-y-0.5">
                              <p className="font-semibold">
                                {classifyGPSAccuracy(userLocation.accuracy.meters).label} ({Math.round(userLocation.accuracy.meters)}m)
                              </p>
                              <p className="text-[10px] text-slate-300">
                                {classifyGPSAccuracy(userLocation.accuracy.meters).description}
                              </p>
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1">
              {/* Voice Toggle Button */}
              <TooltipProvider>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      size="sm"
                      variant="ghost"
                      className={`h-7 w-7 p-0 transition-colors ${
                        gender === 'male' 
                          ? 'text-blue-300 hover:bg-blue-500/20 hover:text-blue-200' 
                          : 'text-pink-300 hover:bg-pink-500/20 hover:text-pink-200'
                      }`}
                      onClick={handleVoiceToggle}
                      data-testid="button-voice-toggle"
                      title={`${gender === 'male' ? 'Male' : 'Female'} - ${personality.charAt(0).toUpperCase() + personality.slice(1)}`}
                    >
                      <Volume2 className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent className="bg-slate-900 text-white border-slate-700">
                    <p className="text-xs">
                      {gender === 'male' ? 'Male' : 'Female'} - {personality.charAt(0).toUpperCase() + personality.slice(1)}
                    </p>
                  </TooltipContent>
                </Tooltip>
              </TooltipProvider>
              
              {/* Close Button */}
              <Button
                size="sm"
                variant="ghost"
                className="text-white hover:bg-white/20 h-7 w-7 p-0"
                onClick={() => {
                  if (navigateOnClose) {
                    navigate('/ai-travel-agent');
                  } else {
                    controlledSetIsOpen(false);
                  }
                }}
                data-testid="button-close-ai-chat"
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Header with close button for embedded mode */}
        <div className="flex items-center justify-between px-3 py-2 bg-slate-600 border-b border-slate-500">
          <div className="flex items-center space-x-2">
            <h3 className="text-sm font-bold text-white">🌟 AI Travel Companion</h3>
            <span className="text-xs text-slate-300">✨</span>
          </div>
          <div className="flex items-center gap-1">
            {/* Voice Gender Toggle Button */}
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    size="sm"
                    variant="ghost"
                    className={`h-6 w-6 p-0 transition-colors ${
                      gender === 'male' 
                        ? 'text-blue-300 hover:bg-blue-500/20 hover:text-blue-200' 
                        : 'text-pink-300 hover:bg-pink-500/20 hover:text-pink-200'
                    }`}
                    onClick={handleVoiceToggle}
                    data-testid="button-voice-toggle-embedded"
                    title={`${gender === 'male' ? 'Male' : 'Female'} - ${personality.charAt(0).toUpperCase() + personality.slice(1)}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="bg-slate-900 text-white border-slate-700">
                  <p className="text-xs text-white">
                    {gender === 'male' ? 'Male' : 'Female'} - {personality.charAt(0).toUpperCase() + personality.slice(1)}
                  </p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
            
            {/* Clear Chat Button */}
            <Button
              size="sm"
              variant="ghost"
              className="text-white hover:bg-slate-500 h-6 w-6 p-0"
              onClick={() => {
                setMessages([]);
                setSuggestions([]);
                setInput('');
              }}
              data-testid="button-close-companion"
              title="Clear chat"
            >
              <RotateCcw className="w-3 h-3" />
            </Button>
          </div>
        </div>

        {/* Scrollable messages area - constrained height to ensure voice controls are visible */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-2 min-h-0 max-h-[220px] bg-slate-700" style={{ touchAction: 'pan-y' }}>
          {messages.length === 0 && (
            <div className="text-center px-3 py-4">
              <div className="w-10 h-10 bg-slate-600 rounded-full flex items-center justify-center mb-3 mx-auto">
                <MessageCircle className="w-5 h-5 text-slate-300" />
              </div>
              <h3 className="text-sm font-bold text-white mb-2">AI Travel Companion</h3>
              <p className="text-xs text-slate-300 mb-3">
                Ask me anything about travel!
              </p>
            </div>
          )}
          
          {messages.map((message, index) => (
            <div
              key={index}
              className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] p-2.5 rounded-lg ${
                  message.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800 text-white border border-slate-600'
                }`}
              >
                <div className="whitespace-pre-wrap text-sm">{parseMarkdownLinks(message.content)}</div>
                <div className={`text-xs mt-1 opacity-70 ${
                  message.role === 'user' ? 'text-blue-100' : 'text-slate-400'
                }`}>
                  {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            </div>
          ))}
          
          {isTyping && (
            <div className="flex justify-start">
              <div className="bg-slate-800 text-white p-2 rounded-lg border border-slate-600">
                <div className="flex space-x-1">
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce"></div>
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
                  <div className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Compact location progress indicator */}
        {locationRetrying && (
          <div className="px-3 py-2 flex-shrink-0">
            <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-2">
              <div className="flex items-center space-x-2">
                <div className="flex-shrink-0">
                  <MapPin className="w-4 h-4 text-blue-400 animate-pulse" />
                </div>
                <div className="flex-1">
                  <div className="text-xs font-medium text-blue-100 mb-1">
                    Detecting location...
                  </div>
                  <div className="w-full bg-blue-800 rounded-full h-1.5">
                    <div 
                      className="bg-blue-400 h-1.5 rounded-full transition-all duration-300"
                      style={{ width: `${locationProgress}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Compact location retry button */}
        {showLocationRetry && !locationRetrying && (
          <div className="px-3 py-2 flex-shrink-0">
            <Button
              size="sm"
              onClick={() => getUserLocation(true)}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white h-8 text-xs"
              data-testid="button-retry-location"
            >
              <Compass className="w-3 h-3 mr-1" />
              Retry Location
            </Button>
          </div>
        )}

        {/* Compact quick action chips */}
        {messages.length <= 1 && (
          <div className="px-3 py-2 flex-shrink-0 bg-slate-700">
            <div className="text-xs text-slate-400 font-medium mb-2">Suggestions:</div>
            <div className="grid grid-cols-3 gap-1.5">
              {quickActions.map((action, index) => (
                <Button
                  key={index}
                  size="sm"
                  variant="outline"
                  className="text-xs p-1.5 h-auto flex flex-col items-center space-y-1 border border-slate-600 text-slate-300 hover:border-blue-500 hover:bg-slate-800 hover:text-blue-400 bg-slate-700/50 font-medium transition-all"
                  onClick={() => handleQuickAction(action)}
                  data-testid={`button-quick-action-${index}`}
                >
                  <action.icon className="w-3 h-3" />
                  <span className="text-xs text-center leading-tight">{action.label}</span>
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Compact AI suggestion chips */}
        {suggestions.length > 0 && (
          <div className="px-3 py-2 border-t border-slate-600 flex-shrink-0 bg-slate-700">
            <div className="text-xs text-slate-400 font-medium mb-1.5">Suggestions:</div>
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((suggestion, index) => (
                <Button
                  key={index}
                  size="sm"
                  variant="outline"
                  className="text-xs h-6 px-2 bg-slate-800/50 border border-slate-600 text-slate-300 hover:bg-slate-800 hover:border-blue-500 hover:text-blue-400 rounded-full font-medium transition-all"
                  onClick={() => handleSuggestionClick(suggestion)}
                  data-testid={`button-suggestion-${index}`}
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>
        )}

        {/* Voice & Location Controls - Always visible in embedded mode */}
        <div className="px-2 py-1.5 bg-slate-700 border-t border-slate-600 flex-shrink-0">
          {/* Row 1: Critical controls - Mic, Voice Toggle, Stop */}
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <Button
              size="lg"
              variant={isListening ? "default" : "outline"}
              onMouseDown={(e) => {
                e.preventDefault();
                if (!chatMutation.isPending) {
                  if (!mobileRestrictions.speechRecognition) {
                    // Show toast notification instead of adding to chat (prevents screen jumping)
                    toast({
                      title: "🎤 Voice input not available",
                      description: "Voice input requires Chrome, Edge, or Safari browser. Firefox doesn't support speech recognition yet.",
                    });
                    return;
                  }
                  if (isPlayingAudio || isSpeaking) {
                    stopSpeaking();
                  }
                  startListening();
                }
              }}
              onMouseUp={(e) => {
                e.preventDefault();
                if (isListening && mobileRestrictions.speechRecognition) {
                  stopListening();
                }
              }}
              onMouseLeave={(e) => {
                if (isListening && mobileRestrictions.speechRecognition) {
                  stopListening();
                }
              }}
              onTouchStart={(e) => {
                e.preventDefault();
                if (!chatMutation.isPending) {
                  if (!mobileRestrictions.speechRecognition) {
                    // Show toast notification instead of adding to chat (prevents screen jumping)
                    toast({
                      title: "🎤 Voice input not available",
                      description: "Voice input requires Chrome, Edge, or Safari browser. Firefox doesn't support speech recognition yet.",
                    });
                    return;
                  }
                  if (isPlayingAudio || isSpeaking) {
                    stopSpeaking();
                  }
                  startListening();
                }
              }}
              onTouchEnd={(e) => {
                e.preventDefault();
                if (isListening && mobileRestrictions.speechRecognition) {
                  stopListening();
                }
              }}
              onTouchCancel={(e) => {
                if (isListening && mobileRestrictions.speechRecognition) {
                  stopListening();
                }
              }}
              disabled={chatMutation.isPending}
              className={`h-10 px-4 select-none flex items-center gap-2 font-semibold ${
                isListening 
                  ? 'bg-red-500 hover:bg-red-600 text-white scale-95 animate-pulse' 
                  : chatMutation.isPending
                  ? 'border-gray-600 text-gray-500 opacity-50 cursor-not-allowed'
                  : mobileRestrictions.speechRecognition
                  ? 'border-red-500 text-red-400 hover:bg-red-500/20 hover:border-red-400'
                  : 'border-slate-500 text-slate-400 hover:bg-slate-600 hover:border-slate-400'
              }`}
              data-testid="button-voice-listen"
              title={
                !mobileRestrictions.speechRecognition
                  ? '🎤 Voice input blocked by iOS in PWA mode. Use Safari browser for voice features.'
                  : chatMutation.isPending 
                  ? 'Processing...' 
                  : (isPlayingAudio || isSpeaking)
                  ? 'HOLD to interrupt and speak'
                  : 'HOLD to speak, RELEASE to send'
              }
            >
              {isListening ? (
                <>
                  <MicOff className="w-4 h-4" />
                  <span className="text-sm">LISTENING...</span>
                </>
              ) : !mobileRestrictions.speechRecognition ? (
                <>
                  <MessageSquare className="w-4 h-4" />
                  <span className="text-xs">Voice unavailable on iOS PWA - Please type</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span className="text-sm">HOLD TO SPEAK</span>
                </>
              )}
            </Button>
            
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant={speechEnabled ? "default" : "outline"}
                onClick={toggleSpeech}
                className={`h-7 px-2 ${
                  speechEnabled 
                    ? 'bg-green-500 hover:bg-green-600 text-white' 
                    : 'border-gray-600 text-gray-300 hover:border-green-500 hover:text-green-400'
                }`}
                data-testid="button-voice-toggle"
                title={speechEnabled ? 'Voice responses enabled' : 'Voice responses disabled'}
              >
                {speechEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              </Button>

              {isSpeaking && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={stopSpeaking}
                  className="border-red-600 bg-red-900/30 text-red-400 hover:bg-red-800/50 hover:border-red-500 h-7 px-2 animate-pulse"
                  data-testid="button-voice-stop"
                  title="Stop Rachel from speaking"
                >
                  <VolumeX className="w-3.5 h-3.5 mr-0.5" />
                  <span className="font-semibold text-xs">STOP</span>
                </Button>
              )}
            </div>
          </div>

          {/* Row 2: Optional controls - Voice selector, Personality, Audio ON, Language, Location, Replay */}
          <div className="flex items-center justify-start flex-wrap gap-1.5">
            {/* Voice Selector - Floating UI */}
            <Select
              value={voicePreference}
              onValueChange={(value: 'puter' | 'elevenlabs' | 'browser') => {
                console.log('🎙️ Voice selector changed to:', value);
                setVoicePreference(value);
                localStorage.setItem('aiCompanionVoicePreference', value);
                
                // Show confirmation toast
                const voiceName = value === 'puter' ? 'Rachel' : value === 'elevenlabs' ? 'Numa' : 'System Voice';
                toast({
                  title: "Voice Changed",
                  description: `Switched to ${voiceName}`,
                });
                
                // Unlock audio for mobile if switching to Rachel or Numa
                if ((value === 'puter' || value === 'elevenlabs') && mobileRestrictions.requiresInteraction && !audioUnlocked) {
                  const silentAudio = new Audio('data:audio/mp3;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPkAAAAAAD/+xDEAAP8ACIAAAAAAAAAAAAAAAAAAAAASW5mbwAAAA8AAAACAAADhAC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7v////////////////////////////////////////////////////////////////////////////////////////////////AAAAAExhdmM1OC4xMzQAAAAAAAAAAAAAAAAkAAAAAAAAA4RYqpPk//sQxAAAAANIAAAAAExBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVQ==');
                  silentAudio.play().then(() => {
                    setAudioUnlocked(true);
                    setShowAudioUnlockButton(false);
                    sessionStorage.setItem('audioUnlocked', 'true');
                  }).catch(() => {});
                  setAudioUnlocked(true);
                }
              }}
            >
              <SelectTrigger className="h-7 w-[95px] sm:w-[140px] bg-slate-700 border-slate-600 text-white text-xs" data-testid="select-voice-preference-floating">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="puter">🎙️ Rachel</SelectItem>
                <SelectItem value="elevenlabs">✨ Numa</SelectItem>
                <SelectItem value="browser">🔊 System Voice</SelectItem>
              </SelectContent>
            </Select>

            {/* Rachel Personality Selector - only show when using Google Cloud Rachel */}
            {voicePreference === 'puter' && (
              <Select
                value={rachelPersonality}
                onValueChange={(value: 'calm' | 'enthusiastic' | 'professional' | 'warm') => {
                  console.log('💫 Rachel personality changed to:', value);
                  setRachelPersonality(value);
                  localStorage.setItem('rachelPersonality', value);
                  
                  const personalityNames = {
                    calm: 'Calm & Soothing',
                    enthusiastic: 'Bright & Enthusiastic',
                    professional: 'Professional & Clear',
                    warm: 'Warm & Friendly'
                  };
                  
                  toast({
                    title: "Rachel's Style Changed",
                    description: `Now using: ${personalityNames[value]}`,
                  });
                }}
              >
                <SelectTrigger className="h-7 w-[95px] sm:w-[150px] bg-slate-700 border-slate-600 text-white text-xs" data-testid="select-rachel-personality">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="calm">😌 Calm</SelectItem>
                  <SelectItem value="enthusiastic">✨ Enthusiastic</SelectItem>
                  <SelectItem value="professional">💼 Professional</SelectItem>
                  <SelectItem value="warm">🤗 Warm</SelectItem>
                </SelectContent>
              </Select>
            )}

            {/* Enable Audio Button - ALWAYS visible on mobile, shows ON/OFF state */}
            {mobileRestrictions.requiresInteraction && 
             speechEnabled && 
             (voicePreference === 'puter' || voicePreference === 'elevenlabs') && (
              <Button
                size="sm"
                variant={audioUnlocked ? "default" : "default"}
                onClick={unlockAudio}
                className={`h-7 px-2 transition-all ${
                  audioUnlocked 
                    ? 'bg-green-600 hover:bg-green-700 text-white border-2 border-green-400' 
                    : 'bg-blue-500 hover:bg-blue-600 text-white animate-pulse'
                }`}
                data-testid="button-enable-audio"
                title={audioUnlocked ? "Audio is ON" : "Tap to enable Rachel's voice"}
              >
                <Volume2 className="w-3 h-3 mr-0.5" />
                <span className="text-xs font-semibold">
                  {audioUnlocked ? 'ON' : 'Audio'}
                </span>
              </Button>
            )}

            {activeResponseLanguage !== 'en-US' && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setActiveResponseLanguage('en-US');
                  localStorage.setItem('aiCompanionLanguage', 'en-US');
                  toast({
                    title: "Language reset",
                    description: "Rachel will now speak in English",
                  });
                }}
                className="h-7 px-2 border-amber-600 text-amber-300 hover:border-amber-500 hover:text-amber-400"
                data-testid="button-reset-language"
                title="Reset Rachel to speak English"
              >
                🌐 EN
              </Button>
            )}

            <Button
              size="sm"
              variant="outline"
              onClick={() => getUserLocation(false)}
              className="h-7 px-2 border-blue-600 text-blue-300 hover:border-blue-500 hover:text-blue-400"
              data-testid="button-detect-location"
              title="Detect my location for personalized recommendations"
            >
              <MapPin className="w-3 h-3" />
            </Button>

            {isSpeaking && lastSpokenText && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  stopSpeaking();
                  setTimeout(() => speakMessageWithElevenLabs(lastSpokenText), 200);
                }}
                className="h-7 px-2 border-blue-600 text-blue-300 hover:border-blue-500 hover:text-blue-400"
                data-testid="button-replay-voice"
                title="Replay with selected voice"
              >
                🔄
              </Button>
            )}
          </div>
        </div>

        {/* Compact sticky input composer */}
        <div className="bg-slate-800 border-t border-slate-600 p-2 flex-shrink-0 pb-safe mb-safe" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
          <div className="flex space-x-2 items-center">
            {/* File upload button */}
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={fileUploadMutation.isPending}
              className="bg-slate-600 hover:bg-slate-500 h-10 w-10 rounded-lg flex-shrink-0"
              data-testid="button-upload-file"
              title="Upload PDF, image, or document"
            >
              {fileUploadMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Paperclip className="w-4 h-4" />
              )}
            </Button>

            {/* Camera Scan button - right next to attachment for mobile */}
            <Button
              onClick={requestCameraPermission}
              disabled={fileUploadMutation.isPending || requestingPermission}
              className="bg-cyan-600 hover:bg-cyan-700 h-10 w-10 rounded-lg flex-shrink-0 flex items-center justify-center"
              data-testid="button-capture-camera"
              title="Scan travel documents with camera"
            >
              {requestingPermission ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Camera className="w-5 h-5" />
              )}
            </Button>
            
            <div className="flex-1">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={isListening ? "🎤 Listening..." : "Ask me about travel plans, destinations, recommendations..."}
                className="bg-slate-700 border border-slate-600 text-white placeholder-slate-400 h-10 text-sm rounded-lg focus:bg-slate-600 focus:border-blue-500 focus:text-white"
                disabled={chatMutation.isPending || isListening}
                data-testid="input-chat-message"
              />
            </div>
            <Button
              onClick={handleSendMessage}
              disabled={!input.trim() || chatMutation.isPending || isListening}
              className="bg-blue-600 hover:bg-blue-700 h-10 w-10 rounded-lg flex-shrink-0"
              data-testid="button-send-message"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Camera Capture Modal */}
      {showCameraModal && (
        <div 
          data-camera-modal="true"
          className="fixed inset-0 bg-black z-[9999] flex items-center justify-center p-2"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              stopCamera();
              setShowCameraModal(false);
              setCapturedImagePreview(null);
            }
          }}
        >
          <div className="bg-black rounded-2xl w-full max-w-2xl border-2 border-cyan-500 shadow-2xl transform transition-all animate-in fade-in-0 zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-700 p-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Camera className="w-5 h-5 text-cyan-400" />
                Live Camera
              </h3>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-300">
                  {cameraFacingMode === 'environment' ? '📷 Back Camera' : '🤳 Front Camera'}
                </span>
                {cameraActive && (
                  <div className="flex items-center gap-1.5 ml-2">
                    <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                    <span className="text-xs text-green-400 font-semibold">LIVE</span>
                  </div>
                )}
              </div>
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-auto p-4 flex flex-col gap-4">
              {/* Video Feed or Preview */}
              {!capturedImagePreview ? (
                <div className="relative w-full bg-black rounded-lg overflow-hidden border border-cyan-400/50 flex-1 flex items-center justify-center min-h-[300px]">
                  <video
                    ref={videoCallbackRef}
                    data-camera-preview="true"
                    autoPlay
                    playsInline
                    muted
                    controls={false}
                    className="w-full h-full object-cover bg-black"
                    style={{ 
                      transform: 'scaleX(' + (cameraFacingMode === 'user' ? '-1' : '1') + ')'
                    }}
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  
                  {/* Alignment Guide */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="border-4 border-cyan-300/30 rounded-2xl w-4/5 h-4/5 flex flex-col items-center justify-center">
                      <div className="text-center text-cyan-300/60 text-sm font-semibold">
                        📄 Position document here
                      </div>
                    </div>
                  </div>

                  {/* Loading State */}
                  {!cameraActive && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center">
                      <div className="text-center">
                        <Loader2 className="w-8 h-8 text-cyan-400 animate-spin mx-auto mb-2" />
                        <p className="text-cyan-300 text-sm">Starting camera...</p>
                        <p className="text-gray-500 text-xs mt-1">Allow camera access in your browser</p>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                /* Captured Image Preview */
                <div className="w-full rounded-lg overflow-hidden border border-green-400/50 flex-1 flex items-center justify-center min-h-[300px] bg-black">
                  <img 
                    src={capturedImagePreview} 
                    alt="Captured" 
                    className="w-full h-full object-contain"
                  />
                </div>
              )}

              {/* What Rachel Will See */}
              <div className="bg-slate-800/50 rounded-lg p-3 border border-slate-700">
                <p className="text-sm text-cyan-300 font-semibold mb-2">✨ What Rachel Will Analyze:</p>
                <ul className="text-xs text-gray-400 space-y-1 ml-2">
                  <li>✓ Flight confirmations & receipts</li>
                  <li>✓ eVisas & passport pages</li>
                  <li>✓ Hotel & booking confirmations</li>
                  <li>✓ Travel documents & tickets</li>
                </ul>
              </div>
            </div>

            {/* Controls Footer */}
            <div className="border-t border-slate-700 p-4 flex gap-2">
              {!capturedImagePreview && (
                <Button
                  onClick={switchCamera}
                  disabled={!cameraActive}
                  className="flex-shrink-0 bg-slate-600 hover:bg-slate-700 text-white px-3"
                  title="Switch between front and back camera"
                >
                  🔄 Switch
                </Button>
              )}
              
              <Button
                onClick={() => {
                  stopCamera();
                  setShowCameraModal(false);
                  setCapturedImagePreview(null);
                }}
                className="flex-1 bg-slate-700 hover:bg-slate-600 text-white"
                data-testid="button-camera-cancel"
              >
                {capturedImagePreview ? 'Retake' : 'Close'}
              </Button>

              {!capturedImagePreview && (
                <Button
                  onClick={captureImage}
                  disabled={!cameraActive || fileUploadMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-600 hover:to-blue-700 text-white font-semibold flex items-center justify-center gap-2"
                  data-testid="button-camera-capture"
                >
                  {fileUploadMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : !cameraActive ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Loading...</span>
                    </>
                  ) : (
                    <>
                      <Camera className="w-4 h-4" />
                      <span>📸 Capture</span>
                    </>
                  )}
                </Button>
              )}

              {capturedImagePreview && (
                <Button
                  onClick={captureImage}
                  disabled={fileUploadMutation.isPending}
                  className="flex-1 bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white font-semibold flex items-center justify-center gap-2"
                  data-testid="button-send-to-rachel"
                >
                  {fileUploadMutation.isPending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending to Rachel...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Send to Rachel</span>
                    </>
                  )}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Beautiful Audio Unlock Modal - Mobile/Tablet Only */}
      {showAudioUnlockButton && !audioUnlocked && (
        <div 
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              unlockAudio();
            }
          }}
        >
          <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-8 max-w-sm w-full border-2 border-blue-500/50 shadow-2xl transform transition-all animate-in fade-in-0 zoom-in-95 duration-300">
            <div className="flex flex-col items-center text-center space-y-6">
              {/* Icon */}
              <div className="bg-blue-500/20 rounded-full p-6 border-2 border-blue-500/50">
                <Volume2 className="w-12 h-12 text-blue-400" />
              </div>
              
              {/* Title */}
              <div className="space-y-2">
                <h3 className="text-2xl font-bold text-white">
                  Enable Voice Responses
                </h3>
                <p className="text-gray-300 text-sm leading-relaxed">
                  Tap the button below to activate Rachel's AI voice for a more immersive travel experience
                </p>
              </div>

              {/* Unlock Button */}
              <button
                onClick={unlockAudio}
                className="w-full bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 text-white font-semibold py-4 px-8 rounded-xl shadow-lg transform transition-all hover:scale-105 active:scale-95 flex items-center justify-center space-x-3"
                data-testid="button-unlock-audio-modal"
              >
                <Volume2 className="w-5 h-5" />
                <span>Activate Voice</span>
              </button>

              {/* Skip Option */}
              <button
                onClick={() => {
                  setShowAudioUnlockButton(false);
                  sessionStorage.setItem('audioUnlocked', 'skipped');
                }}
                className="text-gray-400 text-sm hover:text-gray-300 transition-colors underline"
              >
                Skip for now
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  // Add scroll lock effect
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.width = '100%';
    } else {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
    }
    
    return () => {
      document.body.style.overflow = '';
      document.body.style.position = '';
      document.body.style.width = '';
    };
  }, [isOpen]);
}

const AITravelGuru = forwardRef<AITravelGuruRef, AITravelGuruProps>(AITravelGuruComponent);
AITravelGuru.displayName = 'AITravelGuru';

export default AITravelGuru;