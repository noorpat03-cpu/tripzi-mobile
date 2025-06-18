import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Mic, Volume2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { City } from "@shared/schema";

interface SmartFeaturesProps {
  selectedCity?: City;
}

export default function SmartFeatures({ selectedCity }: SmartFeaturesProps) {
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [isListening, setIsListening] = useState(false);
  const { toast } = useToast();

  // Get target language code for the selected city
  const getTargetLanguageCode = (language: string) => {
    const languageMap: { [key: string]: string } = {
      'Japanese': 'ja',
      'Spanish': 'es',
      'French': 'fr',
      'German': 'de',
      'Arabic': 'ar',
      'Chinese': 'zh',
      'Korean': 'ko',
      'Portuguese': 'pt',
      'Russian': 'ru',
      'Italian': 'it',
      'Dutch': 'nl',
      'Swedish': 'sv',
      'Danish': 'da',
      'Norwegian': 'no',
      'Finnish': 'fi',
      'Hindi': 'hi',
      'Thai': 'th',
      'Vietnamese': 'vi',
      'Turkish': 'tr',
      'Polish': 'pl',
      'Czech': 'cs',
      'Hungarian': 'hu',
      'Romanian': 'ro',
      'Urdu': 'ur',
      'Bulgarian': 'bg',
      'Croatian': 'hr',
      'Slovak': 'sk',
      'Slovenian': 'sl',
      'Estonian': 'et',
      'Latvian': 'lv',
      'Lithuanian': 'lt',
      'Maltese': 'mt',
    };
    return languageMap[language] || 'en';
  };

  const translationMutation = useMutation({
    mutationFn: async ({ text, sourceLang, targetLang }: { text: string; sourceLang: string; targetLang: string }) => {
      const response = await apiRequest("POST", "/api/translate", {
        text,
        sourceLang,
        targetLang,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setTranslatedText(data.translatedText);
    },
    onError: () => {
      toast({
        title: "Translation Failed",
        description: "Unable to translate text. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Auto-translate when text changes
  useEffect(() => {
    if (sourceText.trim() && selectedCity) {
      const timeoutId = setTimeout(() => {
        const targetLang = getTargetLanguageCode(selectedCity.language);
        if (targetLang !== 'en') {
          translationMutation.mutate({
            text: sourceText,
            sourceLang: 'en',
            targetLang,
          });
        }
      }, 500); // Debounce for 500ms

      return () => clearTimeout(timeoutId);
    }
  }, [sourceText, selectedCity]);

  const handleVoiceInput = () => {
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-US';
      
      setIsListening(true);
      
      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setSourceText(transcript);
        setIsListening(false);
      };
      
      recognition.onerror = () => {
        setIsListening(false);
        toast({
          title: "Voice Recognition Failed",
          description: "Unable to capture voice input. Please try again.",
          variant: "destructive",
        });
      };
      
      recognition.onend = () => {
        setIsListening(false);
      };
      
      recognition.start();
    } else {
      toast({
        title: "Voice Recognition Not Supported",
        description: "Your browser doesn't support voice recognition.",
        variant: "destructive",
      });
    }
  };

  const handleSpeakTranslation = () => {
    if (!translatedText || translatedText.includes('[') || !selectedCity) return;
    
    // Extract just the translated text without phonetics
    const cleanText = translatedText.split(' (')[0].trim();
    
    if ('speechSynthesis' in window) {
      // Force stop any current speech
      window.speechSynthesis.cancel();
      
      // Wait a moment for cancellation to complete
      setTimeout(() => {
        const utterance = new SpeechSynthesisUtterance(cleanText);
        
        // Language mapping with fallbacks
        const languageMap: { [key: string]: string[] } = {
          'Japanese': ['ja-JP', 'ja'],
          'Spanish': ['es-ES', 'es-MX', 'es'],
          'French': ['fr-FR', 'fr-CA', 'fr'],
          'German': ['de-DE', 'de'],
          'Arabic': ['ar-SA', 'ar-EG', 'ar'],
          'Chinese': ['zh-CN', 'zh-TW', 'zh'],
          'Korean': ['ko-KR', 'ko'],
          'Portuguese': ['pt-PT', 'pt-BR', 'pt'],
          'Russian': ['ru-RU', 'ru'],
          'Italian': ['it-IT', 'it'],
        };
        
        const targetLangs = languageMap[selectedCity.language] || ['en-US'];
        
        // Get all available voices
        const voices = window.speechSynthesis.getVoices();
        
        // Find the best voice for the target language
        let selectedVoice = null;
        for (const lang of targetLangs) {
          selectedVoice = voices.find(voice => voice.lang === lang);
          if (selectedVoice) break;
          
          // Try partial match
          selectedVoice = voices.find(voice => voice.lang.startsWith(lang.split('-')[0]));
          if (selectedVoice) break;
        }
        
        if (selectedVoice) {
          utterance.voice = selectedVoice;
          utterance.lang = selectedVoice.lang;
        } else {
          utterance.lang = targetLangs[0];
        }
        
        utterance.rate = 0.8;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;
        
        let hasSpoken = false;
        
        utterance.onstart = () => {
          hasSpoken = true;
          toast({
            title: "Speaking",
            description: `Pronouncing in ${selectedCity.language}${selectedVoice ? ` (${selectedVoice.name})` : ''}`,
          });
        };
        
        utterance.onerror = (event) => {
          console.error('Speech error:', event);
          if (!hasSpoken) {
            toast({
              title: "Audio Issue",
              description: "Speech synthesis not working. Check device volume and audio output.",
              variant: "destructive",
            });
          }
        };
        
        utterance.onend = () => {
          console.log('Speech completed successfully');
        };
        
        // Attempt to speak
        try {
          window.speechSynthesis.speak(utterance);
          
          // Timeout check - if no speech starts within 2 seconds, show error
          setTimeout(() => {
            if (!hasSpoken) {
              window.speechSynthesis.cancel();
              toast({
                title: "Audio Not Available",
                description: `No ${selectedCity.language} voice found. Use phonetic guide: ${translatedText}`,
                variant: "destructive",
              });
            }
          }, 2000);
          
        } catch (error) {
          console.error('Speech synthesis failed:', error);
          toast({
            title: "Speech Failed",
            description: "Browser speech synthesis not available",
            variant: "destructive",
          });
        }
      }, 100);
    } else {
      toast({
        title: "Speech Not Supported",
        description: "Your browser doesn't support text-to-speech",
        variant: "destructive",
      });
    }
  };

  return (
    <section className="py-8 sm:py-12 lg:py-16 bg-netflix-gray" id="smart-features">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8 sm:mb-12">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-4 text-foreground">AI-Powered Smart Travel Tools</h3>
          <p className="text-lg text-gray-300 max-w-3xl mx-auto">
            Experience next-generation travel technology with real-time AI translation, intelligent voice recognition, and instant local communication.
          </p>
        </div>
        
        <div className="grid grid-cols-1 lg:grid-cols-1 gap-4 sm:gap-6">
          {/* Real-time Translation */}
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Mic className="text-yellow-500 mr-3 h-6 w-6" />
                Live Translation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2">
                <Textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Type or speak text to translate..."
                  className="netflix-input flex-1 min-h-[60px] text-sm"
                />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleVoiceInput}
                  disabled={isListening}
                  className={`h-8 w-8 p-0 hover:bg-gray-700 ${isListening ? "text-red-400" : "text-yellow-500"}`}
                  title="Voice input"
                >
                  <Mic className="h-4 w-4" />
                </Button>
              </div>

              {translationMutation.isPending && (
                <div className="text-center text-yellow-500 text-sm">
                  Translating...
                </div>
              )}

              {translatedText && (
                <div className="bg-gray-700 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-white flex-1 text-sm">{translatedText}</p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleSpeakTranslation}
                      className="h-8 w-8 p-0 hover:bg-gray-600 text-yellow-500 ml-2"
                      title="Listen to pronunciation"
                    >
                      <Volume2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {selectedCity && (
                    <p className="text-xs text-gray-400 mt-1">
                      Translated to {selectedCity.language}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}