# Oxylabs Google Flights Integration

## Overview
Oxylabs Web Scraper API successfully integrated as fallback for Amadeus flight search. The system scrapes Google Flights HTML and extracts structured flight data from aria-label attributes.

## API Details
- **Endpoint**: `https://realtime.oxylabs.io/v1/queries`
- **Source**: `google` (supports google.com domains)
- **Authentication**: Basic Auth (username + password)
- **Free Trial**: 5,000 results
- **Paid Tier**: $49/month for 20K results, then $0.50 per 1K additional

## Implementation

### Request Format
```typescript
{
  source: 'google',
  url: 'https://www.google.com/travel/flights?hl=en&curr=USD&q=Flights+from+JFK+to+LAX+on+2025-11-15+1+passenger',
  render: 'html',
  parse: false
}
```

### Response Structure
```typescript
{
  job: { status: 'done' },
  results: [{
    content: '<html>...3.1MB of rendered HTML...',
    status_code: 200,
    url: 'https://www.google.com/travel/flights...'
  }]
}
```

## Data Extraction Method

### Aria-Label Parsing
Google Flights embeds complete flight data in aria-label attributes for accessibility. This provides a reliable, structured data source without complex DOM parsing.

**Example aria-label:**
```
"From 133 US dollars round trip total. Nonstop flight with Frontier. 
Leaves John F. Kennedy International Airport at 11:29 AM on Saturday, November 15 
and arrives at Los Angeles International Airport at 2:32 PM on Saturday, November 15. 
Total duration 6 hr 3 min. 0 carry-on bags included. 0 checked bags included."
```

**Extracted Data:**
- Price: $133
- Airline: Frontier
- Flight type: Nonstop (0 stops)
- Departure: JFK at 11:29 AM on Nov 15, 2025
- Arrival: LAX at 2:32 PM on Nov 15, 2025
- Duration: 6 hr 3 min

### Regex Pattern
```regex
/aria-label="From (\d+) US dollars[^"]*?(Nonstop|1 stop|2 stops|[\d]+ stops)[^"]*?with ([^.]+)\. Leaves ([^"]+) at ([^"]+) on ([^"]+) and arrives at ([^"]+) at ([^"]+) on ([^"]+)\. Total duration ([^.]+)\./gi
```

## Test Results

### JFK → LAX (Nov 15, 2025)
- **Flights Found**: 52
- **HTML Size**: 3.1MB
- **Parse Time**: ~2 seconds
- **Success Rate**: 100%
- **Quota Used**: 1/5000 (0.02%)

### Sample Flights
1. **Frontier F9** - $133 | Nonstop | 6h 3m | JFK 11:29 AM → LAX 2:32 PM
2. **American AA** - $227 | Nonstop | 6h 28m | JFK 7:30 AM → LAX 10:58 AM  
3. **JetBlue B6** - $227 | Nonstop | 6h 24m | JFK 8:25 AM → LAX 11:49 AM

## Output Format (Amadeus-Compatible)

```json
{
  "id": "oxylabs-1760552079131-0",
  "price": {
    "total": "133",
    "currency": "USD"
  },
  "itineraries": [{
    "duration": "PT6H3M",
    "segments": [{
      "departure": {
        "iataCode": "JFK",
        "at": "2025-11-15T11:29:00.000Z"
      },
      "arrival": {
        "iataCode": "LAX",
        "at": "2025-11-15T14:32:00.000Z"
      },
      "carrierCode": "F9",
      "number": "0000",
      "aircraft": { "code": "320" },
      "duration": "PT6H3M",
      "numberOfStops": 0
    }]
  }],
  "validatingAirlineCodes": ["F9"],
  "numberOfBookableSeats": 9,
  "source": "oxylabs"
}
```

## Limitations

1. **Flight Numbers**: Not available in aria-labels (using placeholder "0000")
2. **Aircraft Type**: Not available (using default "320")
3. **Layover Details**: Multi-stop flights need enhanced parsing
4. **Airport Codes**: Need comprehensive airport name → IATA code mapping
5. **Airline Codes**: Need comprehensive airline name → IATA code mapping

## Quota Management

### Smart Usage Tracking
- ✅ Only increments after successful data extraction
- ✅ Failures (auth, timeout, parse errors) don't consume quota
- ✅ Returns 0 flights if parsing fails (no quota wasted)
- ✅ Logs raw HTML for debugging when extraction fails

### Current Status
- Free trial: 5,000 searches
- Used: 1 search (0.02%)
- Remaining: 4,999 searches

## Fallback Strategy

### Unified Flight Search Hierarchy
1. **Primary**: Amadeus API (2,000 free/month, then $0.05/search)
2. **Fallback**: Oxylabs (5,000 free trial, then $49/mo for 20K)
3. **Cache**: 30-minute intelligent caching
4. **Future**: Custom Puppeteer scraper (zero cost)

### Error Handling
- **Amadeus errors**: Differentiates quota vs transient failures
- **Oxylabs errors**: Categorizes quota, auth, parse, search failures
- **Status reporting**: Returns detailed error states to caller

## Cost Analysis

### Oxylabs Pricing
- **Free Trial**: 5,000 results (testing phase)
- **Starter**: $49/month for 20,000 results ($0.00245/search)
- **Overage**: $0.50 per 1,000 additional ($0.0005/search)

### Amadeus Pricing (for comparison)
- **Free**: 2,000 searches/month
- **Paid**: $0.05/search after quota

### Breakeven Analysis
At 10K searches/month:
- Amadeus: (10,000 - 2,000) × $0.05 = **$400/month**
- Oxylabs: $49/month (within 20K limit) = **$49/month**
- **Savings**: $351/month (88% cheaper)

## Next Steps

1. ✅ **Complete** - Basic integration and parser
2. ✅ **Complete** - Quota management and error handling
3. **Pending** - Comprehensive airport/airline code mappings
4. **Pending** - Enhanced multi-stop flight parsing
5. **Pending** - Build custom Puppeteer scraper for zero-cost alternative
6. **Pending** - DeepSeek AI monitoring for scraper health

## Files Modified
- `server/oxylabs-service.ts` - Main Oxylabs service
- `server/unified-flight-search.ts` - Fallback orchestration
- `server/api-usage-tracker.ts` - Quota tracking
- `server/routes.ts` - Flight search endpoint
- `replit.md` - Documentation update

## Testing
- Test script: `test-oxylabs-parser.ts`
- Raw HTML sample: `oxylabs-raw-response.html`
- Connection test endpoint: `/api/flights/test-services`
