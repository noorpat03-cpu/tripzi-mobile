import { db } from './db';
import { knowledgeFacts, factSources, factFeedback, type KnowledgeFact, type InsertKnowledgeFact, type InsertFactSource } from '@shared/schema';
import { eq, and, or, desc, isNull, sql, gte } from 'drizzle-orm';

interface FactParams {
  passportCountry?: string;
  destinationCountry?: string;
  durationDays?: number;
  purpose?: string;
  [key: string]: any;
}

interface SourceDetail {
  type: string;
  url?: string | null;
  title?: string | null;
}

interface VerifiedFact {
  id: number;
  category: string;
  factValue: string;
  confidence: number;
  status: string;
  sources: string[];
  sourceDetails?: SourceDetail[];
  lastVerified?: Date;
}

class LRUCache<K, V> {
  private cache = new Map<K, { value: V; timestamp: number }>();
  private maxSize: number;
  private ttlMs: number;

  constructor(maxSize: number = 500, ttlMs: number = 24 * 60 * 60 * 1000) {
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }

  get(key: K): V | undefined {
    const entry = this.cache.get(key);
    if (!entry) return undefined;
    
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      return undefined;
    }
    
    this.cache.delete(key);
    this.cache.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(key, { value, timestamp: Date.now() });
  }

  invalidate(key: K): void {
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

class KnowledgeStore {
  private factCache = new LRUCache<string, VerifiedFact[]>(500, 24 * 60 * 60 * 1000);
  
  private static TRUST_SCORES: Record<string, number> = {
    'curated_ruleset': 0.95,
    'gov_website': 0.90,
    'official_api': 0.85,
    'agent_research': 0.70,
    'user_document': 0.60,
  };

  private static CONFIDENCE_THRESHOLDS = {
    verified: 0.80,
    weakly_verified: 0.50,
  };

  private generateCacheKey(category: string, params: FactParams): string {
    const sortedParams = Object.keys(params)
      .sort()
      .filter(k => params[k] !== undefined)
      .map(k => `${k}:${params[k]}`)
      .join('|');
    return `${category}:${sortedParams}`;
  }

  async storeFact(
    fact: Omit<InsertKnowledgeFact, 'confidence' | 'status'>,
    source: Omit<InsertFactSource, 'factId'>
  ): Promise<KnowledgeFact> {
    const trustScore = KnowledgeStore.TRUST_SCORES[source.sourceType] || 0.5;
    
    const existingFact = await this.findMatchingFact(fact.category, fact.params as FactParams);
    
    if (existingFact) {
      const existingSources = await db.select().from(factSources).where(eq(factSources.factId, existingFact.id));
      const distinctSourceTypes = new Set([...existingSources.map(s => s.sourceType), source.sourceType]);
      const corroborationBonus = (distinctSourceTypes.size - 1) * 0.1;
      const maxTrust = Math.max(trustScore, ...existingSources.map(s => s.trustScore));
      const newConfidence = Math.min(1, maxTrust + corroborationBonus);
      
      let newStatus: 'verified' | 'weakly_verified' | 'unverified' = 'unverified';
      if (newConfidence >= KnowledgeStore.CONFIDENCE_THRESHOLDS.verified && distinctSourceTypes.size >= 2) {
        newStatus = 'verified';
      } else if (newConfidence >= KnowledgeStore.CONFIDENCE_THRESHOLDS.weakly_verified) {
        newStatus = 'weakly_verified';
      }
      
      const [updatedFact] = await db.update(knowledgeFacts)
        .set({
          confidence: newConfidence,
          status: newStatus,
          updatedAt: new Date(),
        })
        .where(eq(knowledgeFacts.id, existingFact.id))
        .returning();
      
      await db.insert(factSources).values({
        ...source,
        factId: existingFact.id,
        trustScore,
      });
      
      this.invalidateCacheForFact(fact.category, fact.params as FactParams);
      console.log(`📚 [KnowledgeStore] Updated fact #${existingFact.id}: confidence ${existingFact.confidence} → ${newConfidence}, status: ${newStatus}`);
      
      return updatedFact;
    }
    
    let initialStatus: 'verified' | 'weakly_verified' | 'unverified' = 'unverified';
    if (trustScore >= 0.9) {
      initialStatus = 'verified';
    } else if (trustScore >= KnowledgeStore.CONFIDENCE_THRESHOLDS.weakly_verified) {
      initialStatus = 'weakly_verified';
    }
    
    const [newFact] = await db.insert(knowledgeFacts).values({
      ...fact,
      confidence: trustScore,
      status: initialStatus,
    }).returning();
    
    await db.insert(factSources).values({
      ...source,
      factId: newFact.id,
      trustScore,
    });
    
    this.invalidateCacheForFact(fact.category, fact.params as FactParams);
    console.log(`📚 [KnowledgeStore] Stored new fact #${newFact.id}: "${fact.factValue.substring(0, 50)}..." (confidence: ${trustScore}, status: ${initialStatus})`);
    
    return newFact;
  }

  async findMatchingFact(category: string, params: FactParams): Promise<KnowledgeFact | null> {
    const conditions = [
      eq(knowledgeFacts.category, category),
      isNull(knowledgeFacts.validTo),
    ];
    
    if (params.passportCountry) {
      conditions.push(sql`${knowledgeFacts.params}->>'passportCountry' = ${params.passportCountry}`);
    }
    if (params.destinationCountry) {
      conditions.push(sql`${knowledgeFacts.params}->>'destinationCountry' = ${params.destinationCountry}`);
    }
    
    const facts = await db.select()
      .from(knowledgeFacts)
      .where(and(...conditions))
      .orderBy(desc(knowledgeFacts.confidence))
      .limit(1);
    
    return facts[0] || null;
  }

  async getVerifiedFacts(
    category: string,
    params: FactParams,
    options: { includeWeaklyVerified?: boolean; userId?: string } = {}
  ): Promise<VerifiedFact[]> {
    const cacheKey = this.generateCacheKey(category, params);
    const cached = this.factCache.get(cacheKey);
    if (cached) {
      console.log(`📚 [KnowledgeStore] Cache hit for ${cacheKey}`);
      return cached;
    }
    
    const statusConditions = options.includeWeaklyVerified
      ? or(eq(knowledgeFacts.status, 'verified'), eq(knowledgeFacts.status, 'weakly_verified'))
      : eq(knowledgeFacts.status, 'verified');
    
    const scopeConditions = options.userId
      ? or(
          eq(knowledgeFacts.scope, 'global'),
          eq(knowledgeFacts.scope, 'cohort'),
          and(eq(knowledgeFacts.scope, 'user'), eq(knowledgeFacts.createdByUserId, options.userId))
        )
      : or(eq(knowledgeFacts.scope, 'global'), eq(knowledgeFacts.scope, 'cohort'));
    
    const conditions = [
      eq(knowledgeFacts.category, category),
      isNull(knowledgeFacts.validTo),
      statusConditions,
      scopeConditions,
    ];
    
    if (params.passportCountry) {
      conditions.push(sql`${knowledgeFacts.params}->>'passportCountry' = ${params.passportCountry}`);
    }
    if (params.destinationCountry) {
      conditions.push(sql`${knowledgeFacts.params}->>'destinationCountry' = ${params.destinationCountry}`);
    }
    
    const facts = await db.select()
      .from(knowledgeFacts)
      .where(and(...conditions))
      .orderBy(desc(knowledgeFacts.confidence));
    
    const verifiedFacts: VerifiedFact[] = [];
    
    for (const fact of facts) {
      const sources = await db.select()
        .from(factSources)
        .where(eq(factSources.factId, fact.id));
      
      // Get max lastVerifiedAt across all sources
      const lastVerifiedDates = sources
        .map(s => s.lastVerifiedAt)
        .filter((d): d is Date => d !== null);
      const lastVerified = lastVerifiedDates.length > 0
        ? new Date(Math.max(...lastVerifiedDates.map(d => d.getTime())))
        : undefined;
      
      // Build detailed source info with type and URL
      const sourceDetails = sources.map(s => ({
        type: s.sourceType,
        url: s.sourceUrl,
        title: s.sourceTitle,
      }));
      
      verifiedFacts.push({
        id: fact.id,
        category: fact.category,
        factValue: fact.factValue,
        confidence: fact.confidence,
        status: fact.status,
        sources: sources.map(s => s.sourceType),
        sourceDetails,
        lastVerified,
      });
    }
    
    this.factCache.set(cacheKey, verifiedFacts);
    console.log(`📚 [KnowledgeStore] Found ${verifiedFacts.length} verified facts for ${cacheKey}`);
    
    return verifiedFacts;
  }

  async getVisaPolicy(passportCountry: string, destinationCountry: string): Promise<VerifiedFact | null> {
    const facts = await this.getVerifiedFacts('visa', {
      passportCountry,
      destinationCountry,
    }, { includeWeaklyVerified: true });
    
    return facts[0] || null;
  }

  async getRelevantFactsForTrip(
    passportCountry: string,
    destinations: string[],
    userId?: string
  ): Promise<VerifiedFact[]> {
    const allFacts: VerifiedFact[] = [];
    
    for (const destination of destinations) {
      const visaFacts = await this.getVerifiedFacts('visa', {
        passportCountry,
        destinationCountry: destination,
      }, { includeWeaklyVerified: true, userId });
      
      const entryFacts = await this.getVerifiedFacts('entry_requirements', {
        passportCountry,
        destinationCountry: destination,
      }, { includeWeaklyVerified: true, userId });
      
      allFacts.push(...visaFacts, ...entryFacts);
    }
    
    // Deduplicate facts by ID to prevent repeats
    const uniqueFacts = Array.from(
      new Map(allFacts.map(fact => [fact.id, fact])).values()
    );
    
    return uniqueFacts.sort((a, b) => b.confidence - a.confidence);
  }

  async promoteToGlobal(factId: number): Promise<boolean> {
    const [fact] = await db.select().from(knowledgeFacts).where(eq(knowledgeFacts.id, factId));
    
    if (!fact) {
      console.log(`📚 [KnowledgeStore] Cannot promote: fact #${factId} not found`);
      return false;
    }
    
    if (fact.confidence < KnowledgeStore.CONFIDENCE_THRESHOLDS.verified) {
      console.log(`📚 [KnowledgeStore] Cannot promote: fact #${factId} confidence too low (${fact.confidence})`);
      return false;
    }
    
    const sources = await db.select().from(factSources).where(eq(factSources.factId, factId));
    if (sources.length < 2) {
      console.log(`📚 [KnowledgeStore] Cannot promote: fact #${factId} needs at least 2 sources (has ${sources.length})`);
      return false;
    }
    
    await db.update(knowledgeFacts)
      .set({ scope: 'global', updatedAt: new Date() })
      .where(eq(knowledgeFacts.id, factId));
    
    console.log(`📚 [KnowledgeStore] Promoted fact #${factId} to global scope`);
    return true;
  }

  async recordFeedback(factId: number, userId: string, vote: 'accurate' | 'inaccurate' | 'outdated', reason?: string): Promise<void> {
    await db.insert(factFeedback)
      .values({ factId, userId, vote, reason })
      .onConflictDoUpdate({
        target: [factFeedback.factId, factFeedback.userId],
        set: { vote, reason, createdAt: new Date() },
      });
    
    const feedback = await db.select()
      .from(factFeedback)
      .where(eq(factFeedback.factId, factId));
    
    const accurate = feedback.filter(f => f.vote === 'accurate').length;
    const inaccurate = feedback.filter(f => f.vote === 'inaccurate' || f.vote === 'outdated').length;
    
    if (inaccurate > accurate && feedback.length >= 3) {
      await db.update(knowledgeFacts)
        .set({
          confidence: sql`GREATEST(0, ${knowledgeFacts.confidence} - 0.2)`,
          status: 'unverified',
          updatedAt: new Date(),
        })
        .where(eq(knowledgeFacts.id, factId));
      
      console.log(`📚 [KnowledgeStore] Downgraded fact #${factId} due to negative feedback`);
    }
  }

  async seedCuratedVisaRules(): Promise<void> {
    const curatedRules = [
      {
        passportCountry: 'United States',
        destinationCountry: 'Turkey',
        factValue: 'US passport holders can enter Turkey visa-free for stays up to 90 days within a 180-day period. E-Visa is available for longer stays.',
        category: 'visa' as const,
      },
      {
        passportCountry: 'United States',
        destinationCountry: 'Egypt',
        factValue: 'US passport holders require a visa for Egypt. E-Visa available online (~$25 single entry, ~$60 multiple entry) or visa on arrival at airports.',
        category: 'visa' as const,
      },
      {
        passportCountry: 'United States',
        destinationCountry: 'Morocco',
        factValue: 'US passport holders can enter Morocco visa-free for stays up to 90 days. No visa required for tourism.',
        category: 'visa' as const,
      },
      {
        passportCountry: 'United States',
        destinationCountry: 'Spain',
        factValue: 'US passport holders can enter Spain (Schengen Zone) visa-free for stays up to 90 days within a 180-day period.',
        category: 'visa' as const,
      },
      {
        passportCountry: 'United Kingdom',
        destinationCountry: 'Turkey',
        factValue: 'UK passport holders can enter Turkey visa-free for stays up to 90 days within a 180-day period.',
        category: 'visa' as const,
      },
      {
        passportCountry: 'United Kingdom',
        destinationCountry: 'United States',
        factValue: 'UK passport holders can travel to the US under the Visa Waiver Program (ESTA required, valid for 2 years or until passport expiry).',
        category: 'visa' as const,
      },
    ];

    for (const rule of curatedRules) {
      const existing = await this.findMatchingFact(rule.category, {
        passportCountry: rule.passportCountry,
        destinationCountry: rule.destinationCountry,
      });
      
      if (!existing) {
        await this.storeFact(
          {
            category: rule.category,
            subject: 'visa_policy',
            scope: 'global',
            params: {
              passportCountry: rule.passportCountry,
              destinationCountry: rule.destinationCountry,
            },
            factValue: rule.factValue,
          },
          {
            sourceType: 'curated_ruleset',
            sourceDomain: 'tripzi.app',
            extractedText: rule.factValue,
          }
        );
      }
    }
    
    console.log(`📚 [KnowledgeStore] Seeded ${curatedRules.length} curated visa rules`);
  }

  private invalidateCacheForFact(category: string, params: FactParams): void {
    const cacheKey = this.generateCacheKey(category, params);
    this.factCache.invalidate(cacheKey);
  }

  formatFactsForPrompt(facts: VerifiedFact[]): string {
    if (facts.length === 0) return '';
    
    let prompt = '\n\n📚 VERIFIED TRAVEL KNOWLEDGE (TRUST THIS INFORMATION!):';
    prompt += '\n⚠️ These facts have been verified from official government sources. Use them when relevant.';
    
    facts.forEach((fact, index) => {
      const confidence = fact.status === 'verified' ? '✅ VERIFIED' : '⚡ LIKELY';
      const verifiedDate = fact.lastVerified
        ? `, last verified ${new Date(fact.lastVerified).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`
        : '';
      
      // Build source citation with URLs when available
      let sourceInfo = '';
      if (fact.sourceDetails && fact.sourceDetails.length > 0) {
        const sourceStrings = fact.sourceDetails.map(s => {
          if (s.url) {
            return `${s.title || s.type} (${s.url})`;
          }
          return s.type;
        });
        sourceInfo = ` | Sources: ${sourceStrings.join(', ')}`;
      } else if (fact.sources.length > 0) {
        sourceInfo = ` | Sources: ${fact.sources.join(', ')}`;
      }
      
      prompt += `\n\n${index + 1}. [${confidence}] ${fact.factValue}`;
      prompt += `\n   (${fact.category.replace('_', ' ')} • ${(fact.confidence * 100).toFixed(0)}% confidence${verifiedDate}${sourceInfo})`;
    });
    
    prompt += '\n\n⚠️ When answering visa/entry questions, reference these verified facts with confidence!';
    
    return prompt;
  }
}

export const knowledgeStore = new KnowledgeStore();
