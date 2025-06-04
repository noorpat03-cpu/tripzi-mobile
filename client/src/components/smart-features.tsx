import { useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDown, ArrowUp, RotateCcw, Mic, Zap, ArrowUpDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  const [fromCurrency, setFromCurrency] = useState("USD");
  const [toCurrency, setToCurrency] = useState("");
  const [conversionDirection, setConversionDirection] = useState<"down" | "up">("down");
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

  const currencyMutation = useMutation({
    mutationFn: async ({ from, to, amount }: { from: string; to: string; amount: string }) => {
      const response = await apiRequest(
        "GET",
        `/api/currency/convert?from=${from}&to=${to}&amount=${amount}`
      );
      return response.json();
    },
    onSuccess: (data) => {
      if (conversionDirection === "down") {
        setConvertedAmount(data.convertedAmount.toLocaleString());
      } else {
        setAmount(data.convertedAmount.toLocaleString());
      }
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

  // Auto-convert when city changes - reset to USD → City Currency
  useEffect(() => {
    if (selectedCity) {
      setFromCurrency("USD");
      setToCurrency(selectedCity.currency);
      setAmount("1");
      
      if (selectedCity.currency !== "USD") {
        currencyMutation.mutate({
          from: "USD",
          to: selectedCity.currency,
          amount: "1",
        });
      } else {
        setConvertedAmount("1");
        setExchangeRate("1 USD = 1 USD");
      }
    }
  }, [selectedCity]);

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

  const handleTopAmountChange = (value: string) => {
    setAmount(value);
    setConversionDirection("down");
    if (value && fromCurrency && toCurrency) {
      currencyMutation.mutate({
        from: fromCurrency,
        to: toCurrency,
        amount: value,
      });
    }
  };

  const handleBottomAmountChange = (value: string) => {
    setConvertedAmount(value);
    setConversionDirection("up");
    if (value && fromCurrency && toCurrency) {
      currencyMutation.mutate({
        from: toCurrency,
        to: fromCurrency,
        amount: value,
      });
    }
  };

  const handleDirectionToggle = () => {
    if (conversionDirection === "down") {
      // Convert bottom to top
      setConversionDirection("up");
      if (convertedAmount && toCurrency && fromCurrency) {
        currencyMutation.mutate({
          from: toCurrency,
          to: fromCurrency,
          amount: convertedAmount,
        });
      }
    } else {
      // Convert top to bottom
      setConversionDirection("down");
      if (amount && fromCurrency && toCurrency) {
        currencyMutation.mutate({
          from: fromCurrency,
          to: toCurrency,
          amount: amount,
        });
      }
    }
  };

  const handleSwapCurrencies = () => {
    const tempFrom = fromCurrency;
    const tempTo = toCurrency;
    setFromCurrency(tempTo);
    setToCurrency(tempFrom);
    
    // Also swap the amounts
    const tempAmount = amount;
    const tempConverted = convertedAmount;
    setAmount(tempConverted || "1");
    setConvertedAmount(tempAmount);
    
    // Maintain current direction but swap currencies
    const currentAmount = conversionDirection === "down" ? tempConverted : tempAmount;
    if (currentAmount && tempTo && tempFrom) {
      currencyMutation.mutate({
        from: conversionDirection === "down" ? tempTo : tempFrom,
        to: conversionDirection === "down" ? tempFrom : tempTo,
        amount: currentAmount || "1",
      });
    }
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
                  onChange={(e) => handleTopAmountChange(e.target.value)}
                  className={`netflix-input flex-1 text-sm ${conversionDirection === "down" ? "text-white" : "text-gray-400"}`}
                  placeholder="1"
                />
                <Select value={fromCurrency} onValueChange={setFromCurrency}>
                  <SelectTrigger className="w-20 netflix-input text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                    <SelectItem value="JPY">JPY</SelectItem>
                    <SelectItem value="PKR">PKR</SelectItem>
                    <SelectItem value="CAD">CAD</SelectItem>
                    <SelectItem value="AUD">AUD</SelectItem>
                    <SelectItem value="CHF">CHF</SelectItem>
                    <SelectItem value="CNY">CNY</SelectItem>
                    <SelectItem value="INR">INR</SelectItem>
                    <SelectItem value="AED">AED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="text-center flex justify-center space-x-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleDirectionToggle}
                  className="h-8 w-8 p-0 hover:bg-gray-700"
                  title="Toggle conversion direction"
                >
                  {conversionDirection === "down" ? (
                    <ArrowDown className="text-yellow-500 h-4 w-4" />
                  ) : (
                    <ArrowUp className="text-yellow-500 h-4 w-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleSwapCurrencies}
                  className="h-8 w-8 p-0 hover:bg-gray-700"
                  title="Swap currencies"
                >
                  <ArrowUpDown className="text-blue-400 h-4 w-4" />
                </Button>
              </div>
              
              <div className="flex items-center space-x-2">
                <Input
                  type="number"
                  value={convertedAmount}
                  onChange={(e) => handleBottomAmountChange(e.target.value)}
                  className={`netflix-input flex-1 text-sm ${conversionDirection === "up" ? "text-yellow-500" : "text-gray-400"}`}
                  placeholder="0"
                />
                <Select value={toCurrency} onValueChange={setToCurrency}>
                  <SelectTrigger className="w-20 netflix-input text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="EUR">EUR</SelectItem>
                    <SelectItem value="GBP">GBP</SelectItem>
                    <SelectItem value="JPY">JPY</SelectItem>
                    <SelectItem value="PKR">PKR</SelectItem>
                    <SelectItem value="CAD">CAD</SelectItem>
                    <SelectItem value="AUD">AUD</SelectItem>
                    <SelectItem value="CHF">CHF</SelectItem>
                    <SelectItem value="CNY">CNY</SelectItem>
                    <SelectItem value="INR">INR</SelectItem>
                    <SelectItem value="AED">AED</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {exchangeRate && (
                <p className="text-xs sm:text-sm text-text-secondary">{exchangeRate}</p>
              )}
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
                  Available phrases: hello • good morning • thank you • excuse me • where is the restaurant • how much does this cost • can you help me • check please • menu • bill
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
                    <Button
                      onClick={handleSpeakTranslation}
                      variant="outline"
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white border-green-600"
                    >
                      <span className="mr-1">🔊</span>
                      Speak {selectedCity?.language}
                    </Button>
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
              {selectedCity && (
                <>
                  <div className="bg-netflix-black p-3 rounded">
                    <p className="text-sm text-yellow-500 mb-1">Currency Info:</p>
                    <p className="text-sm">1 USD = {convertedAmount} {selectedCity.currencySymbol} | Use local currency for better rates</p>
                  </div>
                  
                  <div className="bg-netflix-black p-3 rounded">
                    <p className="text-sm text-yellow-500 mb-1">Language:</p>
                    <p className="text-sm">Primary language is {selectedCity.language} | Use translation feature below</p>
                  </div>
                  
                  <div className="bg-netflix-black p-3 rounded">
                    <p className="text-sm text-yellow-500 mb-1">Best time to visit:</p>
                    <p className="text-sm">Early morning (8-10am) for fewer crowds and better photos</p>
                  </div>
                </>
              )}
              
              <Button 
                className="w-full netflix-button"
                onClick={() => {
                  if (selectedCity) {
                    const suggestions = [
                      `Best time to visit ${selectedCity.name}: Early morning (8-10am) for fewer crowds`,
                      `Local currency tip: Use ${selectedCity.currency} for better prices at local markets`,
                      `Language help: Most locals appreciate simple greetings in ${selectedCity.language}`,
                      `Transport: Public transit usually 60% cheaper than taxis`,
                      `Food: Street food costs 70% less than tourist restaurants with authentic flavors`
                    ];
                    
                    const randomSuggestion = suggestions[Math.floor(Math.random() * suggestions.length)];
                    
                    toast({
                      title: "Smart Travel Tip",
                      description: randomSuggestion,
                      duration: 5000,
                    });
                  } else {
                    toast({
                      title: "Select a Destination",
                      description: "Choose a city to get personalized recommendations",
                      variant: "destructive",
                    });
                  }
                }}
              >
                Get Smart Tips
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}
