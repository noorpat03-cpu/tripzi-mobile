import Anthropic from '@anthropic-ai/sdk';
import * as fs from 'fs';
import * as path from 'path';
import { registerScraper } from './scraper-registry';
import { BaseAirlineScraper } from './base-scraper';

interface GeneratedScraperInfo {
  airlineCode: string;
  airlineName: string;
  flightStatusUrl: string;
  generatedAt: Date;
  success: boolean;
  filePath?: string;
  error?: string;
}

export class JITScraperGenerator {
  private anthropic: Anthropic;
  private generationLog: GeneratedScraperInfo[] = [];

  constructor() {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      console.warn('⚠️ [JIT Generator] ANTHROPIC_API_KEY not set - JIT generation disabled');
    }
    this.anthropic = new Anthropic({ apiKey: apiKey || 'dummy' });
  }

  async findFlightStatusUrl(airlineName: string, airlineCode: string): Promise<string | null> {
    try {
      console.log(`🔍 [JIT Generator] Searching for ${airlineName} flight status page...`);

      const commonPatterns = [
        `https://www.${airlineName.toLowerCase().replace(/\s+/g, '')}.com/flight-status`,
        `https://www.${airlineName.toLowerCase().replace(/\s+/g, '')}.com/en/flight-status`,
        `https://www.${airlineName.toLowerCase().replace(/\s+/g, '')}.com/check-in/flight-status`,
      ];

      for (const url of commonPatterns) {
        console.log(`   Trying pattern: ${url}`);
        return url;
      }

      console.warn(`⚠️ [JIT Generator] Could not find flight status URL for ${airlineName}`);
      return null;
    } catch (error: any) {
      console.error(`❌ [JIT Generator] Error finding flight status URL:`, error.message);
      return null;
    }
  }

  async generateScraperCode(
    airlineCode: string,
    airlineName: string,
    flightStatusUrl: string
  ): Promise<string | null> {
    if (!process.env.ANTHROPIC_API_KEY) {
      console.warn('⚠️ [JIT Generator] Cannot generate scraper - ANTHROPIC_API_KEY not set');
      return null;
    }

    try {
      console.log(`🤖 [JIT Generator] Generating scraper for ${airlineName} using AI...`);

      const prompt = `You are an expert web scraper developer. Generate a TypeScript class that extends BaseAirlineScraper to scrape flight status from ${airlineName}.

**Airline Details:**
- Airline Code: ${airlineCode}
- Airline Name: ${airlineName}
- Flight Status URL: ${flightStatusUrl}

**Requirements:**
1. Extend BaseAirlineScraper class
2. Set protected properties: airlineCode, airlineName, flightStatusUrl
3. Implement async scrape(flightNumber: string, date: Date) method
4. Use Puppeteer to navigate to the flight status page
5. Fill in flight number and date fields (try common selectors)
6. Extract flight status, delay information, gate, and terminal
7. Return FlightScraperResult object with status, delayMinutes, gate, terminal, confidence
8. Handle errors gracefully and return null on failure
9. Use this.detectCaptcha() to check for CAPTCHAs
10. Use this.takeScreenshot() for debugging

**Output ONLY the TypeScript code, no explanations. Start with imports:**

\`\`\`typescript
import { BaseAirlineScraper, FlightScraperResult } from '../base-scraper';
import { Page } from 'puppeteer';

export class ${airlineName.replace(/\s+/g, '')}Scraper extends BaseAirlineScraper {
  // ... your implementation
}
\`\`\`

Generate robust scraper code that can handle variations in HTML structure.`;

      const response = await this.anthropic.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: 3000,
        temperature: 0.3,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      });

      const generatedCode = response.content[0].type === 'text' ? response.content[0].text : '';

      const codeMatch = generatedCode.match(/```typescript\n([\s\S]*?)\n```/);
      const cleanCode = codeMatch ? codeMatch[1] : generatedCode;

      console.log(`✅ [JIT Generator] Generated ${cleanCode.length} characters of scraper code`);

      return cleanCode;

    } catch (error: any) {
      console.error(`❌ [JIT Generator] AI generation failed:`, error.message);
      return null;
    }
  }

  async saveGeneratedScraper(
    airlineCode: string,
    airlineName: string,
    code: string
  ): Promise<string | null> {
    try {
      const fileName = `${airlineCode.toLowerCase()}-scraper.ts`;
      const filePath = path.join(__dirname, 'generated', fileName);

      fs.mkdirSync(path.dirname(filePath), { recursive: true });

      fs.writeFileSync(filePath, code, 'utf-8');

      console.log(`💾 [JIT Generator] Saved generated scraper: ${filePath}`);

      return filePath;
    } catch (error: any) {
      console.error(`❌ [JIT Generator] Failed to save scraper:`, error.message);
      return null;
    }
  }

  async dynamicImportScraper(filePath: string): Promise<typeof BaseAirlineScraper | null> {
    try {
      const module = await import(filePath);
      
      const ScraperClass = Object.values(module).find(
        (value) => typeof value === 'function' && value.prototype instanceof BaseAirlineScraper
      ) as typeof BaseAirlineScraper | undefined;

      if (!ScraperClass) {
        console.error(`❌ [JIT Generator] No BaseAirlineScraper subclass found in ${filePath}`);
        return null;
      }

      console.log(`✅ [JIT Generator] Dynamically loaded scraper from ${filePath}`);
      return ScraperClass;

    } catch (error: any) {
      console.error(`❌ [JIT Generator] Failed to import generated scraper:`, error.message);
      return null;
    }
  }

  async generateAndRegisterScraper(
    airlineCode: string,
    airlineName: string
  ): Promise<boolean> {
    console.log(`🚀 [JIT Generator] Starting JIT generation for ${airlineName} (${airlineCode})`);

    const info: GeneratedScraperInfo = {
      airlineCode,
      airlineName,
      flightStatusUrl: '',
      generatedAt: new Date(),
      success: false
    };

    try {
      const flightStatusUrl = await this.findFlightStatusUrl(airlineName, airlineCode);
      
      if (!flightStatusUrl) {
        info.error = 'Could not find flight status URL';
        this.generationLog.push(info);
        return false;
      }

      info.flightStatusUrl = flightStatusUrl;

      const code = await this.generateScraperCode(airlineCode, airlineName, flightStatusUrl);
      
      if (!code) {
        info.error = 'AI generation failed';
        this.generationLog.push(info);
        return false;
      }

      const filePath = await this.saveGeneratedScraper(airlineCode, airlineName, code);
      
      if (!filePath) {
        info.error = 'Failed to save scraper file';
        this.generationLog.push(info);
        return false;
      }

      info.filePath = filePath;

      const ScraperClass = await this.dynamicImportScraper(filePath);
      
      if (!ScraperClass) {
        info.error = 'Failed to load generated scraper';
        this.generationLog.push(info);
        return false;
      }

      registerScraper(airlineCode, ScraperClass);

      info.success = true;
      this.generationLog.push(info);

      console.log(`✅ [JIT Generator] Successfully generated and registered scraper for ${airlineName}`);
      console.log(`   Airline Code: ${airlineCode}`);
      console.log(`   Flight Status URL: ${flightStatusUrl}`);
      console.log(`   File: ${filePath}`);
      console.log(`   ⚠️  IMPORTANT: Review generated code before production use!`);

      return true;

    } catch (error: any) {
      console.error(`❌ [JIT Generator] Generation failed:`, error.message);
      info.error = error.message;
      this.generationLog.push(info);
      return false;
    }
  }

  getGenerationLog(): GeneratedScraperInfo[] {
    return this.generationLog;
  }

  getGenerationReport(): string {
    if (this.generationLog.length === 0) {
      return '📊 JIT Scraper Generation Report: No generations yet';
    }

    let report = '\n╔══════════════════════════════════════════════════════════════╗\n';
    report += '║         JIT SCRAPER GENERATION REPORT                       ║\n';
    report += '╠══════════════════════════════════════════════════════════════╣\n';

    for (const info of this.generationLog) {
      const status = info.success ? '✅' : '❌';
      report += `║ ${status} ${info.airlineCode.padEnd(4)} │ ${info.airlineName.padEnd(20)}\n`;
      
      if (info.success) {
        report += `║        │ URL: ${info.flightStatusUrl}\n`;
        report += `║        │ File: ${info.filePath}\n`;
        report += `║        │ Generated: ${info.generatedAt.toLocaleString()}\n`;
      } else {
        report += `║        │ ERROR: ${info.error}\n`;
      }
    }

    report += '╚══════════════════════════════════════════════════════════════╝\n';

    const successCount = this.generationLog.filter(i => i.success).length;
    const failCount = this.generationLog.filter(i => !i.success).length;

    report += `\n✅ Successful: ${successCount}\n`;
    report += `❌ Failed: ${failCount}\n`;
    report += `📊 Total Attempts: ${this.generationLog.length}\n`;

    return report;
  }
}

export const jitScraperGenerator = new JITScraperGenerator();
