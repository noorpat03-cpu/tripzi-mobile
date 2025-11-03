import { useEffect } from 'react';
import { useLocation } from 'wouter';

interface SEOHeadProps {
  title?: string;
  description?: string;
  keywords?: string;
  image?: string;
  url?: string;
  type?: string;
}

interface PageSEOConfig {
  title: string;
  description: string;
  keywords: string;
  image?: string;
  type?: string;
}

const pageSEOConfig: Record<string, PageSEOConfig> = {
  '/': {
    title: 'Tripzi - AI Travel Platform with Real-Time Flight Monitoring',
    description: 'Revolutionary AI travel platform with 15-second flight monitoring, gate change alerts, and email-to-itinerary magic. Never miss a boarding call again. Available on web, iOS, and Android.',
    keywords: 'AI travel planner, flight monitoring, real-time alerts, smart itinerary, travel companion, trip planning, destination discovery, travel booking, AI travel agent, personalized travel',
    type: 'website'
  },
  '/ai-travel-agent': {
    title: 'AI Travel Expert & Trip Planner - Tripzi',
    description: 'Get instant travel advice from Rachel, your advanced AI travel companion. Plan perfect trips, discover hidden gems, and receive real-time travel assistance with journey context.',
    keywords: 'AI travel expert, travel planning assistant, Rachel AI, AI companion, travel advice, trip planning, AI chatbot, travel recommendations, intelligent travel guide',
    type: 'article'
  },
  '/explore': {
    title: 'Explore Destinations - Discover Cities Worldwide | Tripzi',
    description: 'Explore thousands of destinations worldwide with AI-powered insights. Discover hidden gems, popular attractions, local experiences, and plan your perfect trip to any city.',
    keywords: 'explore destinations, city discovery, travel destinations, world cities, travel insights, destination guide, city explorer, travel planning',
    type: 'website'
  },
  '/pricing': {
    title: 'Pricing Plans - AI Travel Platform | Tripzi',
    description: 'Choose the perfect plan for your travel needs. From free flight monitoring to premium AI-powered trip planning with advanced features and real-time alerts.',
    keywords: 'travel platform pricing, AI travel plans, flight monitoring, premium travel features, travel subscription, trip planning costs',
    type: 'website'
  },
  '/profile': {
    title: 'User Profile - Manage Your Travel Preferences | Tripzi',
    description: 'Manage your travel preferences, saved destinations, and personalized settings. Customize your AI travel experience for better recommendations.',
    keywords: 'user profile, travel preferences, account settings, travel dashboard, personalized travel',
    type: 'profile'
  },
  '/auth': {
    title: 'Sign In - Join the AI Travel Revolution | Tripzi',
    description: 'Sign in to access personalized AI travel planning, real-time flight monitoring, and get tailored travel recommendations based on your preferences.',
    keywords: 'sign in, travel account, user login, AI travel access, personalized travel, flight tracking',
    type: 'website'
  }
};

const defaultSEO: PageSEOConfig = {
  title: 'Tripzi - AI Travel Platform',
  description: 'AI travel platform with real-time flight monitoring, intelligent trip planning, and instant booking. Never miss a gate change again.',
  keywords: 'AI travel, flight monitoring, smart travel planning, trip planner, destination discovery, real-time alerts',
  type: 'website'
};

export default function SEOHead({ title, description, keywords, image, url, type }: SEOHeadProps) {
  const [location] = useLocation();
  
  useEffect(() => {
    const pageConfig = pageSEOConfig[location] || defaultSEO;
    
    // Use provided props or fall back to page config
    const finalTitle = title || pageConfig.title;
    const finalDescription = description || pageConfig.description;
    const finalKeywords = keywords || pageConfig.keywords;
    const finalType = type || pageConfig.type || 'website';
    const finalImage = image || 'https://tripzi.app/icons/icon-512x512.png';
    const finalUrl = url || `https://tripzi.app${location}`;
    
    // Update document title
    document.title = finalTitle;
    
    // Update meta description
    updateMetaTag('name', 'description', finalDescription);
    
    // Update meta keywords
    updateMetaTag('name', 'keywords', finalKeywords);
    
    // Update Open Graph tags
    updateMetaTag('property', 'og:title', finalTitle);
    updateMetaTag('property', 'og:description', finalDescription);
    updateMetaTag('property', 'og:type', finalType);
    updateMetaTag('property', 'og:image', finalImage);
    updateMetaTag('property', 'og:url', finalUrl);
    
    // Update Twitter Card tags
    updateMetaTag('name', 'twitter:title', finalTitle);
    updateMetaTag('name', 'twitter:description', finalDescription);
    updateMetaTag('name', 'twitter:image', finalImage);
    
    // Update canonical URL
    updateLinkTag('canonical', finalUrl);
    
  }, [location, title, description, keywords, image, url, type]);
  
  return null; // This component doesn't render anything visible
}

function updateMetaTag(attribute: string, value: string, content: string) {
  let meta = document.querySelector(`meta[${attribute}="${value}"]`) as HTMLMetaElement;
  
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attribute, value);
    document.head.appendChild(meta);
  }
  
  meta.content = content;
}

function updateLinkTag(rel: string, href: string) {
  let link = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement;
  
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  
  link.href = href;
}

// Hook for easy SEO management
export function useSEO(config: SEOHeadProps) {
  const [location] = useLocation();
  
  useEffect(() => {
    const pageConfig = pageSEOConfig[location] || defaultSEO;
    
    const finalTitle = config.title || pageConfig.title;
    const finalDescription = config.description || pageConfig.description;
    const finalKeywords = config.keywords || pageConfig.keywords;
    const finalType = config.type || pageConfig.type || 'website';
    const finalImage = config.image || 'https://tripzi.app/icons/icon-512x512.png';
    const finalUrl = config.url || `https://tripzi.app${location}`;
    
    // Update document title
    document.title = finalTitle;
    
    // Update meta tags
    updateMetaTag('name', 'description', finalDescription);
    updateMetaTag('name', 'keywords', finalKeywords);
    updateMetaTag('property', 'og:title', finalTitle);
    updateMetaTag('property', 'og:description', finalDescription);
    updateMetaTag('property', 'og:type', finalType);
    updateMetaTag('property', 'og:image', finalImage);
    updateMetaTag('property', 'og:url', finalUrl);
    updateMetaTag('name', 'twitter:title', finalTitle);
    updateMetaTag('name', 'twitter:description', finalDescription);
    updateMetaTag('name', 'twitter:image', finalImage);
    updateLinkTag('canonical', finalUrl);
    
  }, [location, config]);
}