import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDown, RotateCcw, Mic, Zap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { City } from "@shared/schema";

interface SmartFeaturesProps {
  selectedCity?: City;
}

export default function SmartFeatures({ selectedCity }: SmartFeaturesProps) {
  const [amount, setAmount] = useState("1");
  const [convertedAmount, setConvertedAmount] = useState("");
  const [exchangeRate, setExchangeRate] = useState("");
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

  const currencyMutation = useMutation({
    mutationFn: async ({ from, to, amount }: { from: string; to: string; amount: string }) => {
      const response = await apiRequest(
        "GET",
        `/api/currency/convert?from=${from}&to=${to}&amount=${amount}`
      );
      return response.json();
    },
    onSuccess: (data) => {
      setConvertedAmount(data.convertedAmount.toLocaleString());
      setExchangeRate(`1 ${data.from} = ${data.rate} ${data.to}`);
    },
    onError: () => {
      toast({
        title: "Conversion Failed",
        description: "Unable to convert currency. Please try again.",
        variant: "destructive",
      });
    },
  });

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

  const handleCurrencyConvert = () => {
    if (!selectedCity || !amount) return;
    
    currencyMutation.mutate({
      from: "USD",
      to: selectedCity.currency,
      amount,
    });
  };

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
    
    if ('speechSynthesis' in window) {
      // Stop any current speech
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(translatedText);
      
      // Set language based on selected city
      const languageMap: { [key: string]: string } = {
        'Japanese': 'ja-JP',
        'Spanish': 'es-ES',
        'French': 'fr-FR',
        'German': 'de-DE',
        'Arabic': 'ar-SA',
        'Chinese': 'zh-CN',
        'Korean': 'ko-KR',
        'Portuguese': 'pt-PT',
        'Russian': 'ru-RU',
        'Italian': 'it-IT',
        'Dutch': 'nl-NL',
        'Swedish': 'sv-SE',
        'Danish': 'da-DK',
        'Norwegian': 'nb-NO',
        'Finnish': 'fi-FI',
        'Hindi': 'hi-IN',
        'Thai': 'th-TH',
        'Vietnamese': 'vi-VN',
        'Turkish': 'tr-TR',
        'Polish': 'pl-PL',
        'Czech': 'cs-CZ',
        'Hungarian': 'hu-HU',
      };
      
      const targetLang = languageMap[selectedCity.language] || 'en-US';
      utterance.lang = targetLang;
      utterance.rate = 0.7; // Slower for clarity
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      
      // Try to find a voice for the target language
      const voices = window.speechSynthesis.getVoices();
      const targetVoice = voices.find(voice => voice.lang.startsWith(targetLang.split('-')[0]));
      if (targetVoice) {
        utterance.voice = targetVoice;
      }
      
      utterance.onstart = () => {
        toast({
          title: "Speaking",
          description: `Playing pronunciation in ${selectedCity.language}`,
        });
      };
      
      utterance.onerror = (event) => {
        console.error('Speech synthesis error:', event);
        // Try fallback with English if target language fails
        const fallbackUtterance = new SpeechSynthesisUtterance(translatedText);
        fallbackUtterance.lang = 'en-US';
        fallbackUtterance.volume = 1.0;
        window.speechSynthesis.speak(fallbackUtterance);
        
        toast({
          title: "Language Fallback",
          description: "Using English pronunciation for the translated text",
        });
      };
      
      utterance.onend = () => {
        console.log('Speech finished');
      };
      
      // Wait for voices to load if needed
      const speak = () => {
        const currentVoices = window.speechSynthesis.getVoices();
        if (currentVoices.length > 0) {
          const voice = currentVoices.find(v => v.lang.startsWith(targetLang.split('-')[0]));
          if (voice) {
            utterance.voice = voice;
          }
        }
        window.speechSynthesis.speak(utterance);
      };
      
      if (voices.length === 0) {
        window.speechSynthesis.addEventListener('voiceschanged', speak, { once: true });
      } else {
        speak();
      }
    } else {
      toast({
        title: "Speech Not Supported",
        description: "Your browser doesn't support text-to-speech.",
        variant: "destructive",
      });
    }
  };

  return (
    <section className="py-8 sm:py-12 lg:py-16 bg-netflix-gray" id="smart-features">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <h3 className="text-2xl sm:text-3xl lg:text-4xl font-bold mb-6 sm:mb-8 text-foreground">Smart Travel Tools</h3>
        
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Currency Converter */}
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <RotateCcw className="text-yellow-500 mr-3 h-6 w-6" />
                Currency Converter
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center space-x-2">
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="netflix-input flex-1 text-sm"
                  placeholder="1"
                />
                <span className="text-text-secondary text-sm">USD</span>
              </div>
              
              <div className="text-center">
                <ArrowDown className="text-yellow-500 mx-auto h-4 w-4" />
              </div>
              
              <div className="flex items-center space-x-2">
                <Input
                  value={convertedAmount}
                  readOnly
                  className="netflix-input flex-1 text-yellow-500 text-sm"
                  placeholder="0"
                />
                <span className="text-text-secondary text-sm">
                  {selectedCity?.currency || "JPY"}
                </span>
              </div>
              
              {exchangeRate && (
                <p className="text-xs sm:text-sm text-text-secondary">{exchangeRate}</p>
              )}
              
              <Button 
                onClick={handleCurrencyConvert}
                disabled={currencyMutation.isPending || !selectedCity}
                className="w-full netflix-button text-sm"
              >
                {currencyMutation.isPending ? "Converting..." : "Convert"}
              </Button>
            </CardContent>
          </Card>

          {/* Real-time Translation */}
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Mic className="text-yellow-500 mr-3 h-6 w-6" />
                Live Translation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-sm text-text-secondary mb-2">
                English → {selectedCity?.language || "Local Language"}
              </div>
              
              <div className="space-y-2">
                <label className="text-sm text-text-secondary">Type in English:</label>
                <Textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Try: hello, thank you, where is the restaurant, how much does this cost, excuse me, help, taxi, hotel, airport"
                  className="netflix-input text-sm min-h-[80px]"
                  rows={3}
                />
                <div className="text-xs text-text-secondary">
                  Common phrases: hello • thank you • excuse me • where is • how much • help • taxi • hotel • restaurant • airport
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Button 
                  onClick={handleVoiceInput}
                  disabled={isListening}
                  variant="outline" 
                  className="bg-yellow-500 hover:bg-yellow-600 text-black border-yellow-500"
                >
                  <Mic className="h-4 w-4 mr-2" />
                  {isListening ? "Listening..." : "Voice Input"}
                </Button>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-sm text-text-secondary">
                    Translation to {selectedCity?.language || "Local Language"}:
                  </label>
                  {translatedText && !translatedText.includes('[') && (
                    <div className="flex space-x-2">
                      <Button
                        onClick={() => {
                          // Show available voices for debugging
                          if ('speechSynthesis' in window) {
                            const voices = window.speechSynthesis.getVoices();
                            const japaneseVoices = voices.filter(v => v.lang.startsWith('ja'));
                            
                            toast({
                              title: "Voice Check",
                              description: `Found ${voices.length} total voices, ${japaneseVoices.length} Japanese voices. Languages: ${voices.map(v => v.lang).slice(0, 5).join(', ')}`,
                            });
                            
                            // Test with simple English
                            window.speechSynthesis.cancel();
                            const testUtterance = new SpeechSynthesisUtterance("Test audio working");
                            testUtterance.volume = 1.0;
                            testUtterance.rate = 1.0;
                            window.speechSynthesis.speak(testUtterance);
                          }
                        }}
                        variant="outline"
                        size="sm"
                        className="bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                      >
                        Test Audio
                      </Button>
                      <Button
                        onClick={handleSpeakTranslation}
                        variant="outline"
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                      >
                        <span className="mr-1">🔊</span>
                        Speak {selectedCity?.language}
                      </Button>
                    </div>
                  )}
                </div>
                <div className="bg-netflix-black p-3 rounded border border-gray-600 min-h-[80px] text-yellow-500">
                  {translationMutation.isPending ? (
                    <div className="flex items-center">
                      <RotateCcw className="h-4 w-4 mr-2 animate-spin" />
                      Translating...
                    </div>
                  ) : translatedText || "Translation will appear here as you type..."}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* AI Recommendations */}
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Zap className="text-yellow-500 mr-3 h-6 w-6" />
                AI Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="bg-netflix-black p-3 rounded">
                <p className="text-sm text-yellow-500 mb-1">Based on your interests:</p>
                <p className="text-sm">Visit teamLab Borderless for digital art experiences</p>
              </div>
              
              <div className="bg-netflix-black p-3 rounded">
                <p className="text-sm text-yellow-500 mb-1">Weather alert:</p>
                <p className="text-sm">Rain expected tomorrow - indoor activities recommended</p>
              </div>
              
              <Button className="w-full netflix-button">
                Get More Suggestions
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
