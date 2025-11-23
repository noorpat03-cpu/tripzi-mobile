# Airline Web Scraper System

Comprehensive airline web scraper system with Just-In-Time (JIT) scraper generation for flight delay detection.

## Overview

This system provides direct airline website scraping for the most accurate flight delay detection, replacing unreliable API data. It includes:

- **Base scraper framework** with Puppeteer stealth mode
- **9 pre-built airline scrapers** (AS, UA, WN, DL, AA, B6, TK, MS, FR)
- **JIT scraper generator** for unknown airlines using AI
- **Scraper monitoring** with automatic fallback
- **Integrated with flight tracking service** as primary data source

## Architecture

### 1. Base Scraper Framework (`base-scraper.ts`)

Abstract base class providing:
- Puppeteer initialization with stealth plugins
- User agent rotation and viewport randomization
- CAPTCHA detection
- 15-second timeout protection
- Standardized output format
- Screenshot capture for debugging

### 2. Airline-Specific Scrapers (`airlines/`)

Pre-built scrapers for major airlines:

| Airline | Code | URL |
|---------|------|-----|
| Alaska Airlines | AS | https://www.alaskaair.com/flight-status |
| United Airlines | UA | https://www.united.com/en/us/flightstatus |
| Southwest Airlines | WN | https://www.southwest.com/flight-status/ |
| Delta Airlines | DL | https://www.delta.com/flight-status/ |
| American Airlines | AA | https://www.aa.com/flight-status/ |
| JetBlue Airways | B6 | https://www.jetblue.com/flight-status/ |
| Turkish Airlines | TK | https://www.turkishairlines.com/en-us/flight-status/ |
| Egypt Air | MS | https://www.egyptair.com/en/fly/flight-status/ |
| Ryanair | FR | https://www.ryanair.com/ie/en/check-in/flight-tracker |

### 3. Scraper Registry (`scraper-registry.ts`)

Central registry mapping airline codes to scraper classes. Supports:
- Dynamic scraper lookup
- Runtime registration of generated scrapers
- List of supported airlines

### 4. JIT Scraper Generator (`jit-scraper-generator.ts`)

Automatically generates scrapers for unknown airlines:
- Searches for airline flight status page
- Uses Claude AI to generate scraper code
- Saves generated code to `generated/` directory
- Auto-registers in registry
- Logs generation events for review

**Note:** Generated scrapers should be reviewed before production use.

### 5. Scraper Monitor (`scraper-monitor.ts`)

Tracks scraper health and performance:
- Success/failure rates per airline
- CAPTCHA blocks and timeouts
- Consecutive failure tracking
- Auto-disable after 3 consecutive failures
- Health reports and statistics

## Integration

The scraper system is integrated into `flight-tracking-service.ts` as the **primary data source** for flights within 24h of departure:

```
Flight Status Update Flow:
1. Check if scraper exists for airline
2. If no scraper exists, try JIT generation
3. Attempt to scrape airline website (15s timeout)
4. If successful with high/medium confidence → use scraped data
5. If failed or low confidence → fallback to AeroDataBox
6. If AeroDataBox fails → fallback to Aviationstack
7. If all fail → use OpenSky for position tracking only
```

## Usage

### Checking Scraper Status

```typescript
import { scraperMonitor } from './airline-scrapers/scraper-monitor';

// Get stats for specific airline
const stats = scraperMonitor.getStats('AS');
console.log(`Success rate: ${stats.successRate}%`);

// Get all airline stats
const allStats = scraperMonitor.getStats();

// Generate health report
console.log(scraperMonitor.generateHealthReport());
```

### Viewing JIT Generation Log

```typescript
import { jitScraperGenerator } from './airline-scrapers/jit-scraper-generator';

// Get generation history
const log = jitScraperGenerator.getGenerationLog();

// Generate report
console.log(jitScraperGenerator.getGenerationReport());
```

### Manually Testing a Scraper

```typescript
import { AlaskaAirlinesScraper } from './airline-scrapers/airlines/alaska-scraper';

const scraper = new AlaskaAirlinesScraper();
const result = await scraper.scrapeWithTimeout('362', new Date('2025-11-24'));

console.log(result);
// {
//   flightNumber: 'AS362',
//   status: 'delayed',
//   delayMinutes: 23,
//   gate: 'B12',
//   terminal: 'B',
//   confidence: 'high',
//   source: 'alaska_airlines_scraper',
//   timestamp: 1732397234567
// }

await scraper.closeBrowser();
```

## Output Format

All scrapers return `FlightScraperResult`:

```typescript
interface FlightScraperResult {
  flightNumber: string;               // e.g., "AS362"
  status: 'on_time' | 'delayed' | 'cancelled' | 'departed' | 'arrived' | 'unknown';
  delayMinutes: number;              // Delay in minutes
  gate?: string | null;              // Gate number
  terminal?: string | null;          // Terminal
  departureTime?: {
    scheduled: Date;
    estimated?: Date;
    actual?: Date;
  };
  arrivalTime?: {
    scheduled: Date;
    estimated?: Date;
    actual?: Date;
  };
  confidence: 'high' | 'medium' | 'low';  // Data reliability
  source: string;                    // e.g., "alaska_airlines_scraper"
  timestamp: number;                 // Unix timestamp
  rawData?: any;                     // Raw scraped data for debugging
}
```

## Confidence Levels

- **High:** Scraped delay data with clear status indicators
- **Medium:** Partial data or indirect delay indicators
- **Low:** Missing or unclear delay information

Only high/medium confidence results are used; low confidence triggers AeroDataBox fallback.

## Monitoring & Maintenance

### Auto-Disable Protection

Scrapers automatically disable after 3 consecutive failures to prevent:
- Wasting resources on broken scrapers
- Rate limiting / IP blocking
- Excessive API costs

Disabled scrapers automatically fallback to AeroDataBox.

### Screenshots

All scraper errors and key events are captured as screenshots in:
```
server/airline-scrapers/screenshots/
```

Format: `{airlineCode}_{event}_{timestamp}.png`

Examples:
- `AS_captcha_detected_1732397234567.png`
- `UA_no_results_1732397234567.png`
- `DL_success_1732397234567.png`

### Health Reports

Generate comprehensive health reports:

```typescript
import { scraperMonitor } from './airline-scrapers/scraper-monitor';

console.log(scraperMonitor.generateHealthReport());
```

Output example:
```
╔══════════════════════════════════════════════════════════════╗
║           AIRLINE SCRAPER HEALTH REPORT                     ║
╠══════════════════════════════════════════════════════════════╣
║ ✅ AS   │ ██████████ 98.5% (67/68)
║ ✅ UA   │ █████████░ 95.2% (40/42)
║ ✅ DL   │ ████████░░ 87.5% (28/32)
║ ❌ WN   │ ████░░░░░░ 45.0% (9/20)
║        │ DISABLED: 3 consecutive failures (last: captcha)
╚══════════════════════════════════════════════════════════════╝

📈 Overall Success Rate: 89.5% (144/161 attempts)
🔴 CAPTCHA Blocks: 5
⏱️  Timeouts: 3
🚫 Disabled Scrapers: 1
```

## Configuration

### Timeout Settings

Scrapers have a 15-second timeout (configured in `base-scraper.ts`):
```typescript
protected readonly timeout = 15000; // 15 seconds
```

### Activation Window

Scrapers only activate within 24h of departure (configured in `flight-tracking-service.ts`):
```typescript
if (hoursUntilDeparture >= 0 && hoursUntilDeparture < 24) {
  // Try scraper first
}
```

### Browser Settings

Puppeteer runs in headless mode with stealth plugins:
```typescript
{
  headless: true,
  args: [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-gpu'
  ]
}
```

## Adding New Airlines

### Option 1: Manual Creation

1. Create new scraper file in `airlines/`:
```typescript
// airlines/newairline-scraper.ts
import { BaseAirlineScraper, FlightScraperResult } from '../base-scraper';

export class NewAirlineScraper extends BaseAirlineScraper {
  protected airlineCode = 'XX';
  protected airlineName = 'New Airline';
  protected flightStatusUrl = 'https://www.newairline.com/flight-status';

  async scrape(flightNumber: string, date: Date): Promise<FlightScraperResult | null> {
    // Implementation
  }
}
```

2. Register in `scraper-registry.ts`:
```typescript
import { NewAirlineScraper } from './airlines/newairline-scraper';

export const SCRAPER_REGISTRY: ScraperRegistry = {
  // ...
  'XX': NewAirlineScraper
};
```

### Option 2: JIT Generation

The system automatically generates scrapers for unknown airlines:

```typescript
// Triggered automatically when unknown airline is detected
const generated = await jitScraperGenerator.generateAndRegisterScraper('XX', 'New Airline');

if (generated) {
  // Scraper generated and registered
  // Review generated code in: server/airline-scrapers/generated/xx-scraper.ts
}
```

## Troubleshooting

### CAPTCHA Blocking

If scrapers are frequently blocked by CAPTCHAs:
1. Review screenshots in `screenshots/` directory
2. Check if airline changed their website
3. Increase user agent rotation
4. Add delays between actions
5. Consider using residential proxies

### Low Success Rate

If scraper success rate drops below 80%:
1. Check health report for patterns
2. Review recent error screenshots
3. Verify airline website hasn't changed
4. Check if IP is rate limited
5. Update scraper selectors if needed

### Scraper Disabled

If a scraper is auto-disabled:
1. Check the disable reason in health report
2. Fix the underlying issue
3. Re-enable manually:
```typescript
import { scraperMonitor } from './airline-scrapers/scraper-monitor';
scraperMonitor.enableScraper('AS');
```

## Testing

Test Alaska Airlines scraper with AS362:

```bash
# The scraper will automatically activate within 24h of departure
# Check logs for:
# "🔍 [Scraper] Checking for scraper: Alaska Airlines → AS"
# "✅ [Scraper] Found existing scraper for AS"
# "✅ [Scraper] Successfully scraped AS362"
```

Expected database updates:
- `delay_minutes`: detected delay (e.g., 23)
- `flight_status`: 'delayed' or 'on_time'
- `last_data_source`: 'alaska_airlines_scraper'

## Performance

- **Scraper execution**: ~2-5 seconds per flight
- **Timeout protection**: 15 seconds max
- **Browser overhead**: ~500MB RAM per scraper
- **Concurrent scrapers**: Limited by system resources

Scrapers run sequentially to avoid overwhelming airline websites and getting blocked.

## Security & Ethics

- Uses stealth mode to avoid detection
- Respects website rate limits
- Does not bypass CAPTCHAs (returns null on detection)
- Falls back to official APIs when scraping fails
- Screenshots stored locally (not shared publicly)
- No personal data collected from websites

## Future Enhancements

1. **Proxy rotation** for better success rates
2. **Headless browser pooling** for performance
3. **Machine learning** for CAPTCHA bypass
4. **Real-time scraper health dashboard**
5. **Automatic scraper selector updates** when websites change
6. **Distributed scraping** across multiple IP addresses
7. **Browser fingerprinting** for better stealth

## Credits

Built with:
- **Puppeteer** - Headless Chrome automation
- **puppeteer-extra-stealth** - Anti-detection
- **Claude AI** - JIT scraper generation

## License

Internal use only - Not for redistribution
