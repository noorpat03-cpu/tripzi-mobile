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
    title: 'Purvice - World\'s Most Advanced AI Travel Platform',
    description: 'Revolutionary AI travel platform that creates perfect itineraries, discovers hidden destinations, and personalizes every journey. Advanced travel planning reimagined with cutting-edge artificial intelligence.',
    keywords: 'AI travel planner, smart itinerary, travel companion, trip planning, destination discovery, travel booking, AI travel agent, personalized travel, travel recommendations',
    type: 'website'
  },
  '/ai-travel-agent': {
    title: 'AI Travel Expert & Companion - Purvice',
    description: 'Get instant travel advice from our advanced AI travel expert. Plan perfect trips, discover hidden gems, and receive real-time travel assistance powered by artificial intelligence.',
    keywords: 'AI travel expert, travel planning assistant, AI companion, travel advice, trip planning, AI chatbot, travel recommendations, intelligent travel guide',
    type: 'article'
  },
  '/explore': {
    title: 'Explore Destinations - Discover Cities Worldwide | Purvice',
    description: 'Explore thousands of destinations worldwide with AI-powered insights. Discover hidden gems, popular attractions, local experiences, and plan your perfect trip to any city.',
    keywords: 'explore destinations, city discovery, travel destinations, world cities, travel insights, destination guide, city explorer, travel planning',
    type: 'website'
  },
  '/pricing': {
    title: 'Pricing Plans - AI Travel Platform | Purvice',
    description: 'Choose the perfect plan for your travel needs. From free exploration to premium AI-powered trip planning with advanced features and personalized recommendations.',
    keywords: 'travel platform pricing, AI travel plans, premium travel features, travel subscription, trip planning costs',
    type: 'website'
  },
  '/profile': {
    title: 'User Profile - Manage Your Travel Preferences | Purvice',
    description: 'Manage your travel preferences, saved destinations, and personalized settings. Customize your AI travel experience for better recommendations.',
    keywords: 'user profile, travel preferences, account settings, travel dashboard, personalized travel',
    type: 'profile'
  },
  '/auth': {
    title: 'Sign In - Join the AI Travel Revolution | Purvice',
    description: 'Sign in to access personalized AI travel planning, save your favorite destinations, and get tailored travel recommendations based on your preferences.',
    keywords: 'sign in, travel account, user login, AI travel access, personalized travel',
    type: 'website'
  }
};

const defaultSEO: PageSEOConfig = {
  title: 'Purvice - AI Travel Platform',
  description: 'Advanced AI travel platform for intelligent trip planning and destination discovery worldwide.',
  keywords: 'AI travel, smart travel planning, trip planner, destination discovery',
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
    const finalImage = image || 'https://purvice.com/icons/icon-512x512.png';
    const finalUrl = url || `https://purvice.com${location}`;
    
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
    const finalImage = config.image || 'https://purvice.com/icons/icon-512x512.png';
    const finalUrl = config.url || `https://purvice.com${location}`;
    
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