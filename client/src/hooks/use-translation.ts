import { useState, useEffect } from 'react';
import { getTranslation, type LanguageCode, translations } from '@/lib/translations';

export function useTranslation() {
  const [currentLanguage, setCurrentLanguage] = useState<LanguageCode>('en');

  useEffect(() => {
    // Load saved language from localStorage
    const savedLanguage = localStorage.getItem('purvice-language') as LanguageCode;
    if (savedLanguage && translations[savedLanguage]) {
      setCurrentLanguage(savedLanguage);
    }

    // Listen for language changes
    const handleLanguageChange = (event: CustomEvent) => {
      const { code } = event.detail;
      if (translations[code as LanguageCode]) {
        setCurrentLanguage(code as LanguageCode);
      }
    };

    window.addEventListener('languageChanged', handleLanguageChange as EventListener);
    
    return () => {
      window.removeEventListener('languageChanged', handleLanguageChange as EventListener);
    };
  }, []);

  const t = (key: keyof typeof translations.en) => {
    return getTranslation(key, currentLanguage);
  };

  return { t, currentLanguage };
}