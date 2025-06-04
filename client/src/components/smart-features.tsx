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

  const handleCurrencyConvert = () => {
    if (!selectedCity || !amount) return;
    
    currencyMutation.mutate({
      from: "USD",
      to: selectedCity.currency,
      amount,
    });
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

          {/* Google Translate Widget */}
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <Mic className="text-yellow-500 mr-3 h-6 w-6" />
                Google Translate
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-sm text-text-secondary mb-2">
                1. Select languages using the dropdown below
              </div>
              <div 
                id="google_translate_element"
                className="min-h-[60px] bg-netflix-black rounded-lg p-3 border border-gray-600"
              ></div>
              <div className="text-sm text-text-secondary mb-2">
                2. Type or speak your text in the area below:
              </div>
              <Textarea
                id="translate_input"
                placeholder="Type your text here to translate... (The page will translate after you select a target language above)"
                className="netflix-input text-sm min-h-[100px]"
                rows={4}
              />
              <div className="flex items-center space-x-2">
                <Button 
                  variant="outline" 
                  className="bg-yellow-500 hover:bg-yellow-600 text-black border-yellow-500"
                  onClick={() => {
                    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
                      const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
                      const recognition = new SpeechRecognition();
                      recognition.continuous = false;
                      recognition.interimResults = false;
                      recognition.lang = 'en-US';
                      
                      recognition.onresult = (event: any) => {
                        const textarea = document.getElementById('translate_input') as HTMLTextAreaElement;
                        if (textarea) {
                          textarea.value = event.results[0][0].transcript;
                        }
                      };
                      
                      recognition.start();
                    } else {
                      alert('Speech recognition not supported in this browser');
                    }
                  }}
                >
                  <Mic className="h-4 w-4 mr-2" />
                  Voice Input
                </Button>
                <div className="text-xs text-text-secondary flex-1">
                  Use voice input or type text, then select target language above to translate the entire page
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
