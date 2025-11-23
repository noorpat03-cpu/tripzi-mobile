import { BaseAirlineScraper } from './base-scraper';
import { AlaskaAirlinesScraper } from './airlines/alaska-scraper';
import { UnitedAirlinesScraper } from './airlines/united-scraper';
import { SouthwestAirlinesScraper } from './airlines/southwest-scraper';
import { DeltaAirlinesScraper } from './airlines/delta-scraper';
import { AmericanAirlinesScraper } from './airlines/american-scraper';
import { JetBlueAirlinesScraper } from './airlines/jetblue-scraper';
import { TurkishAirlinesScraper } from './airlines/turkish-scraper';
import { EgyptAirScraper } from './airlines/egyptair-scraper';
import { RyanairScraper } from './airlines/ryanair-scraper';

export interface ScraperRegistry {
  [airlineCode: string]: new () => BaseAirlineScraper;
}

export const SCRAPER_REGISTRY: ScraperRegistry = {
  'AS': AlaskaAirlinesScraper,
  'UA': UnitedAirlinesScraper,
  'WN': SouthwestAirlinesScraper,
  'DL': DeltaAirlinesScraper,
  'AA': AmericanAirlinesScraper,
  'B6': JetBlueAirlinesScraper,
  'TK': TurkishAirlinesScraper,
  'MS': EgyptAirScraper,
  'FR': RyanairScraper
};

export function getScraperForAirline(airlineCode: string): BaseAirlineScraper | null {
  const ScraperClass = SCRAPER_REGISTRY[airlineCode];
  
  if (!ScraperClass) {
    console.log(`⚠️ [ScraperRegistry] No scraper found for airline: ${airlineCode}`);
    return null;
  }

  console.log(`✅ [ScraperRegistry] Found scraper for airline: ${airlineCode}`);
  return new ScraperClass();
}

export function registerScraper(airlineCode: string, scraperClass: new () => BaseAirlineScraper): void {
  SCRAPER_REGISTRY[airlineCode] = scraperClass;
  console.log(`✅ [ScraperRegistry] Registered scraper for airline: ${airlineCode}`);
}

export function getSupportedAirlines(): string[] {
  return Object.keys(SCRAPER_REGISTRY);
}

export function hasScraperForAirline(airlineCode: string): boolean {
  return airlineCode in SCRAPER_REGISTRY;
}

console.log(`📋 [ScraperRegistry] Loaded ${Object.keys(SCRAPER_REGISTRY).length} airline scrapers:`, Object.keys(SCRAPER_REGISTRY).join(', '));
