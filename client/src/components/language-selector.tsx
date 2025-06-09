import { useState } from "react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Globe } from "lucide-react";

interface Language {
  code: string;
  name: string;
  flag: string;
}

const languages: Language[] = [
  { code: "en", name: "English", flag: "🇺🇸" },
  { code: "es", name: "Español", flag: "🇪🇸" },
  { code: "fr", name: "Français", flag: "🇫🇷" },
  { code: "de", name: "Deutsch", flag: "🇩🇪" },
  { code: "it", name: "Italiano", flag: "🇮🇹" },
  { code: "pt", name: "Português", flag: "🇵🇹" },
  { code: "ja", name: "日本語", flag: "🇯🇵" },
  { code: "ko", name: "한국어", flag: "🇰🇷" },
  { code: "zh", name: "中文", flag: "🇨🇳" },
  { code: "ar", name: "العربية", flag: "🇸🇦" },
];

interface LanguageSelectorProps {
  className?: string;
}

export default function LanguageSelector({ className }: LanguageSelectorProps) {
  const [currentLanguage, setCurrentLanguage] = useState("en");

  const handleLanguageChange = (languageCode: string) => {
    setCurrentLanguage(languageCode);
    // Store in localStorage for persistence
    localStorage.setItem("purvice-language", languageCode);
    
    // Dispatch custom event to notify components of language change
    const customEvent = new CustomEvent('languageChanged', { 
      detail: { 
        code: languageCode, 
        name: languages.find(l => l.code === languageCode)?.name 
      } 
    });
    window.dispatchEvent(customEvent);
    
    // Force a small delay and re-dispatch to ensure all components receive the event
    setTimeout(() => {
      window.dispatchEvent(customEvent);
    }, 100);
    
    // Show immediate feedback
    const selectedLang = languages.find(l => l.code === languageCode);
    if (selectedLang) {
      console.log(`Language changed to: ${selectedLang.name} (${languageCode})`);
    }
  };

  const currentLang = languages.find(l => l.code === currentLanguage) || languages[0];

  return (
    <div className={className}>
      <Select value={currentLanguage} onValueChange={handleLanguageChange}>
        <SelectTrigger className="w-auto min-w-[120px] bg-transparent border-gray-600 text-white hover:bg-gray-800">
          <SelectValue>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4" />
              <span className="hidden sm:inline">{currentLang.flag} {currentLang.name}</span>
              <span className="sm:hidden">{currentLang.flag}</span>
            </div>
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="bg-netflix-black border-gray-600">
          {languages.map((language) => (
            <SelectItem 
              key={language.code} 
              value={language.code}
              className="text-white hover:bg-gray-800 focus:bg-gray-800"
            >
              <div className="flex items-center gap-2">
                <span>{language.flag}</span>
                <span>{language.name}</span>
              </div>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}