import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Languages, ArrowRight, Copy, Check } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const LANGUAGES = [
  { code: "auto", name: "Auto-detect" },
  { code: "en", name: "English" },
  { code: "es", name: "Spanish" },
  { code: "fr", name: "French" },
  { code: "de", name: "German" },
  { code: "it", name: "Italian" },
  { code: "pt", name: "Portuguese" },
  { code: "ru", name: "Russian" },
  { code: "ja", name: "Japanese" },
  { code: "ko", name: "Korean" },
  { code: "zh", name: "Chinese" },
  { code: "ar", name: "Arabic" },
  { code: "hi", name: "Hindi" },
  { code: "th", name: "Thai" },
  { code: "vi", name: "Vietnamese" },
];

export default function LiveTranslation() {
  const [sourceText, setSourceText] = useState("");
  const [sourceLang, setSourceLang] = useState("auto");
  const [targetLang, setTargetLang] = useState("en");
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const { data: translation, isLoading } = useQuery({
    queryKey: ["/api/translate", sourceText, sourceLang, targetLang],
    queryFn: async () => {
      const params = new URLSearchParams({
        text: sourceText,
        from: sourceLang,
        to: targetLang
      });
      const response = await fetch(`/api/translate?${params}`);
      if (!response.ok) {
        throw new Error('Translation failed');
      }
      return response.json();
    },
    enabled: sourceText.trim().length > 0 && sourceLang !== targetLang,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast({
        title: "Copied to clipboard",
        description: "Translation copied successfully",
      });
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Unable to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  const swapLanguages = () => {
    if (sourceLang !== "auto") {
      setSourceLang(targetLang);
      setTargetLang(sourceLang);
      setSourceText(translation?.translatedText || "");
    }
  };

  return (
    <section className="py-8 sm:py-12 bg-netflix-gray">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl font-bold mb-2 sm:mb-4">
            Live Translation
          </h2>
          <p className="text-text-secondary text-sm sm:text-base max-w-2xl mx-auto">
            Translate text instantly to communicate effectively during your travels
          </p>
        </div>

        <Card className="max-w-4xl mx-auto bg-gray-800 border-gray-700">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Languages className="h-5 w-5 text-blue-400" />
              Instant Translation
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Language Selection */}
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  From
                </label>
                <Select value={sourceLang} onValueChange={setSourceLang}>
                  <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-600">
                    {LANGUAGES.map((lang) => (
                      <SelectItem
                        key={lang.code}
                        value={lang.code}
                        className="text-white hover:bg-gray-700"
                      >
                        {lang.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button
                variant="ghost"
                size="sm"
                onClick={swapLanguages}
                disabled={sourceLang === "auto"}
                className="mt-6 text-gray-400 hover:text-white hover:bg-gray-700"
              >
                <ArrowRight className="h-4 w-4" />
              </Button>

              <div className="flex-1">
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  To
                </label>
                <Select value={targetLang} onValueChange={setTargetLang}>
                  <SelectTrigger className="bg-gray-700 border-gray-600 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-gray-800 border-gray-600">
                    {LANGUAGES.filter((lang) => lang.code !== "auto").map((lang) => (
                      <SelectItem
                        key={lang.code}
                        value={lang.code}
                        className="text-white hover:bg-gray-700"
                      >
                        {lang.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Text Input and Output */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Enter text to translate
                </label>
                <Textarea
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Type your text here..."
                  className="min-h-[120px] bg-gray-700 border-gray-600 text-white placeholder:text-gray-400 resize-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-sm font-medium text-gray-300">
                    Translation
                  </label>
                  {translation?.translatedText && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyToClipboard(translation.translatedText)}
                      className="text-gray-400 hover:text-white hover:bg-gray-700"
                    >
                      {copied ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  )}
                </div>
                <div className="min-h-[120px] bg-gray-700 border border-gray-600 rounded-md p-3 text-white">
                  {isLoading ? (
                    <div className="flex items-center space-x-2 text-gray-400">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-400"></div>
                      <span>Translating...</span>
                    </div>
                  ) : translation?.translatedText ? (
                    <p>{translation.translatedText}</p>
                  ) : sourceText.trim() ? (
                    <p className="text-gray-400">Enter text to see translation</p>
                  ) : (
                    <p className="text-gray-500">Translation will appear here</p>
                  )}
                </div>
              </div>
            </div>

            {translation?.detectedLanguage && sourceLang === "auto" && (
              <div className="text-sm text-gray-400">
                Detected language: {LANGUAGES.find(l => l.code === translation.detectedLanguage)?.name || translation.detectedLanguage}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}