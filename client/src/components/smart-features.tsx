import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDown, RotateCcw, Mic, Zap } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Country } from "@shared/schema";

interface SmartFeaturesProps {
  selectedCountry?: Country;
}

export default function SmartFeatures({ selectedCountry }: SmartFeaturesProps) {
  const [amount, setAmount] = useState("100");
  const [convertedAmount, setConvertedAmount] = useState("");
  const [exchangeRate, setExchangeRate] = useState("");
  const [sourceText, setSourceText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const { toast } = useToast();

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

  const handleCurrencyConvert = () => {
    if (!selectedCountry || !amount) return;
    
    currencyMutation.mutate({
      from: "USD",
      to: selectedCountry.currency,
      amount,
    });
  };

  const handleTranslate = () => {
    if (!sourceText.trim() || !selectedCountry) return;
    
    translationMutation.mutate({
      text: sourceText,
      sourceLang: "en",
      targetLang: selectedCountry.language.toLowerCase(),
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
                  placeholder="100"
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
                  {selectedCountry?.currency || "JPY"}
                </span>
              </div>
              
              {exchangeRate && (
                <p className="text-xs sm:text-sm text-text-secondary">{exchangeRate}</p>
              )}
              
              <Button 
                onClick={handleCurrencyConvert}
                disabled={currencyMutation.isPending || !selectedCountry}
                className="w-full netflix-button text-sm"
              >
                {currencyMutation.isPending ? "Converting..." : "Convert"}
              </Button>
            </CardContent>
          </Card>

          {/* Language Translation */}
          <Card className="netflix-card bg-card border-gray-600">
            <CardHeader>
              <CardTitle className="flex items-center">
                <span className="text-yellow-500 mr-3 text-2xl">🌐</span>
                Instant Translation
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                placeholder="Where is the nearest station?"
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                className="netflix-input h-20 resize-none"
              />
              
              <div className="flex justify-center space-x-4">
                <Button 
                  onClick={handleTranslate}
                  disabled={translationMutation.isPending || !sourceText.trim()}
                  className="netflix-button"
                >
                  <RotateCcw className="h-4 w-4" />
                  {translationMutation.isPending ? "Translating..." : "Translate"}
                </Button>
                <Button 
                  variant="outline" 
                  className="bg-yellow-500 hover:bg-yellow-600 text-black border-yellow-500"
                >
                  <Mic className="h-4 w-4" />
                  Voice
                </Button>
              </div>
              
              <div className="bg-netflix-black p-3 rounded text-yellow-500 min-h-[3rem] flex items-center">
                {translatedText || "Translation will appear here..."}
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
