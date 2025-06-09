import { useState, useEffect } from 'react';
import { getWidgetTranslation, type WidgetTranslationKey } from '@/lib/widget-translations';

export function useWidgetTranslation() {
  const [currentLanguage, setCurrentLanguage] = useState('en');

  useEffect(() => {
    // Load saved language from localStorage
    const savedLanguage = localStorage.getItem('purvice-language');
    if (savedLanguage) {
      setCurrentLanguage(savedLanguage);
    }

    // Listen for language changes
    const handleLanguageChange = (event: CustomEvent) => {
      const { code } = event.detail;
      setCurrentLanguage(code);
    };

    window.addEventListener('languageChanged', handleLanguageChange as EventListener);
    
    return () => {
      window.removeEventListener('languageChanged', handleLanguageChange as EventListener);
    };
  }, []);

  const tw = (key: WidgetTranslationKey) => {
    return getWidgetTranslation(key, currentLanguage);
  };

  return { tw, currentLanguage };
}