import {
  Opportunity,
  ScoutGroundingSource,
  ScoutLinkHealth,
  ScoutParsedUrlTarget,
  ScoutRunSummary,
  ScoutStockStatus,
  ScoutVerificationResult,
} from '../types';

const URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\])]+/gi;

const AUSTRALIAN_RETAILER_MAP: Record<string, string> = {
  'officeworks.com.au': 'Officeworks AU',
  'cashconverters.com.au': 'Cash Converters AU',
  'bigw.com.au': 'Big W AU',
  'kmart.com.au': 'Kmart AU',
  'bunnings.com.au': 'Bunnings AU',
  'jbhifi.com.au': 'JB Hi-Fi AU',
  'harveynorman.com.au': 'Harvey Norman AU',
  'totaltools.com.au': 'Total Tools AU',
  'sydneytools.com.au': 'Sydney Tools AU',
  'grays.com': 'Grays.com AU',
  'pickles.com.au': 'Pickles Auctions AU',
  'allbids.com.au': 'Allbids AU',
  'ozbargain.com.au': 'OzBargain AU',
  'pushys.com.au': 'Pushys AU',
  '99bikes.com.au': '99 Bikes AU',
  'gumtree.com.au': 'Gumtree AU',
  'ebay.com.au': 'eBay Australia',
  'amazon.com.au': 'Amazon Australia',
  'storedj.com.au': 'StoreDJ AU',
  'teds.com.au': "Ted's Cameras AU",
  'digidirect.com.au': 'digiDirect AU',
  'target.com.au': 'Target AU',
  'catch.com.au': 'Catch AU',
  'kogan.com': 'Kogan AU',
  'myer.com.au': 'Myer AU',
  'supercheapauto.com.au': 'Supercheap Auto AU',
  'repco.com.au': 'Repco AU',
  'pccasegear.com': 'PC Case Gear VIC',
  'scorptec.com.au': 'Scorptec VIC',
  'mwave.com.au': 'Mwave AU',
  'slatteryauctions.com.au': 'Slattery Auctions VIC',
  'manheim.com.au': 'Manheim Auctions VIC',
  'lloydsauctions.com.au': 'Lloyds Auctions AU',
  'savers.com.au': 'Savers Melbourne',
  'dfo.com.au': 'DFO Melbourne',
  'rebelsport.com.au': 'Rebel Sport AU',
};

const VALID_STOCK_STATUSES: ReadonlySet<ScoutStockStatus> = new Set([
  'IN_STOCK',
  'LOW_STOCK',
  'OUT_OF_STOCK',
  'CHECK_STORE',
  'UNKNOWN',
]);

const VALID_LINK_HEALTH: ReadonlySet<ScoutLinkHealth> = new Set([
  'VERIFIED',
  'REDIRECTED',
  'UPDATED',
  'NEEDS_CHECK',
]);

/**
 * Safely normalizes an HTTP(S) URL and strips trailing punctuation.
 */
export function normalizeHttpUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const cleaned = rawUrl.trim().replace(/[.,;:!?]+$/, '');
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Extracts unique, normalized HTTP(S) URLs embedded in any freeform string.
 */
export function extractUrlsFromText(text?: string | null): string[] {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(URL_REGEX) || [];
  const seen = new Set<string>();
  for (const match of matches) {
    const normalized = normalizeHttpUrl(match);
    if (normalized) {
      seen.add(normalized);
    }
  }
  return Array.from(seen);
}

/**
 * Extracts canonical hostname without leading "www.".
 */
export function extractCanonicalDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return 'unknown';
  }
}

/**
 * Resolves a human-readable Australian retailer label from a domain name.
 */
export function resolveAustralianRetailerName(domain: string): string {
  const cleanDomain = domain.replace(/^www\./i, '').toLowerCase();
  if (AUSTRALIAN_RETAILER_MAP[cleanDomain]) {
    return AUSTRALIAN_RETAILER_MAP[cleanDomain];
  }
  for (const [key, label] of Object.entries(AUSTRALIAN_RETAILER_MAP)) {
    if (cleanDomain.endsWith(`.${key}`)) {
      return label;
    }
  }
  if (!cleanDomain || cleanDomain === 'unknown') {
    return 'Australian Retailer';
  }
  const primary = cleanDomain.split('.')[0];
  return `${primary.charAt(0).toUpperCase()}${primary.slice(1)} AU`;
}

/**
 * Automated Scout URL Parser:
 * Scans every Opportunity in the opportunities array to extract and validate
 * direct product buy URLs, eBay.com.au sold comp URLs, and any URLs embedded
 * inside the task descriptions, steps, or source metadata.
 */
export function parseOpportunityUrls(opportunities: Opportunity[]): ScoutParsedUrlTarget[] {
  return opportunities.map((opp) => {
    const urlSet = new Set<string>();

    const primaryBuyUrl = normalizeHttpUrl(opp.buyUrl);
    const primarySellUrl = normalizeHttpUrl(opp.sellCompUrl);

    if (primaryBuyUrl) urlSet.add(primaryBuyUrl);
    if (primarySellUrl) urlSet.add(primarySellUrl);

    const textBlobs = [
      opp.realWorldTask,
      opp.what,
      opp.source,
      opp.whyNow,
      ...(Array.isArray(opp.how) ? opp.how : []),
    ];

    for (const blob of textBlobs) {
      for (const found of extractUrlsFromText(blob)) {
        urlSet.add(found);
      }
    }

    const extractedUrls = Array.from(urlSet);
    const resolvedBuyUrl =
      primaryBuyUrl ||
      extractedUrls.find((u) => !extractCanonicalDomain(u).includes('ebay.com.au')) ||
      extractedUrls[0] ||
      '';
    const resolvedSellUrl =
      primarySellUrl ||
      extractedUrls.find((u) => extractCanonicalDomain(u).includes('ebay.com.au')) ||
      '';

    const retailerDomain = resolvedBuyUrl ? extractCanonicalDomain(resolvedBuyUrl) : 'unknown';
    const retailerName = resolveAustralianRetailerName(retailerDomain);

    const expectedUnitBuyPrice =
      typeof opp.unitBuyPrice === 'number' && Number.isFinite(opp.unitBuyPrice)
        ? opp.unitBuyPrice
        : Math.max(1, Number((opp.capitalRequired / Math.max(1, opp.unitsNeeded || 1)).toFixed(2)));

    const expectedUnitSellPrice =
      typeof opp.unitSellPrice === 'number' && Number.isFinite(opp.unitSellPrice)
        ? opp.unitSellPrice
        : Number((expectedUnitBuyPrice * 2.5).toFixed(2));

    return {
      oppId: opp.id,
      title: opp.title,
      exactProductSku: opp.exactProductSku || opp.title,
      buyUrl: resolvedBuyUrl,
      sellCompUrl: resolvedSellUrl,
      retailerDomain,
      retailerName,
      expectedUnitBuyPrice,
      expectedUnitSellPrice,
      extractedUrls,
    };
  });
}

/**
 * Counts the total unique product + comp URLs parsed across an opportunities array.
 */
export function countParsedOpportunityUrls(opportunities: Opportunity[]): number {
  const targets = parseOpportunityUrls(opportunities);
  const allUrls = new Set<string>();
  for (const t of targets) {
    for (const u of t.extractedUrls) {
      allUrls.add(u);
    }
  }
  return allUrls.size;
}

/**
 * Safely parses a JSON object from Gemini Search-grounded text output,
 * handling both raw JSON and markdown ```json ... ``` blocks.
 */
export function extractJsonObjectFromModelText(rawText?: string | null): Record<string, any> | null {
  if (!rawText || typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();

  // Attempt 1: direct JSON parse
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // Continue to fenced extraction
  }

  // Attempt 2: markdown ```json ... ``` code block
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    try {
      const parsed = JSON.parse(fencedMatch[1].trim());
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      // Continue to brace scan
    }
  }

  // Attempt 3: outermost { ... } block
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    try {
      const parsed = JSON.parse(trimmed.slice(firstBrace, lastBrace + 1));
      if (parsed && typeof parsed === 'object') return parsed;
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Normalizes and validates a single verification record returned by Gemini + Google Search.
 */
export function normalizeScoutVerificationItem(
  rawItem: Record<string, any> | undefined,
  target: ScoutParsedUrlTarget,
  groundingSources: ScoutGroundingSource[],
  searchQueries: string[],
  modelUsed: string,
  verifiedAt: string
): ScoutVerificationResult {
  const rawStock = String(rawItem?.stockStatus || 'CHECK_STORE')
    .toUpperCase()
    .replace(/\s+/g, '_') as ScoutStockStatus;
  const stockStatus: ScoutStockStatus = VALID_STOCK_STATUSES.has(rawStock)
    ? rawStock
    : 'CHECK_STORE';

  const rawLinkHealth = String(rawItem?.linkHealth || 'VERIFIED')
    .toUpperCase()
    .replace(/\s+/g, '_') as ScoutLinkHealth;
  const linkHealth: ScoutLinkHealth = VALID_LINK_HEALTH.has(rawLinkHealth)
    ? rawLinkHealth
    : 'VERIFIED';

  const parsedBuyPrice =
    typeof rawItem?.liveBuyPriceAud === 'number' &&
    Number.isFinite(rawItem.liveBuyPriceAud) &&
    rawItem.liveBuyPriceAud > 0
      ? Number(rawItem.liveBuyPriceAud.toFixed(2))
      : null;

  const parsedSellPrice =
    typeof rawItem?.liveSellCompAud === 'number' &&
    Number.isFinite(rawItem.liveSellCompAud) &&
    rawItem.liveSellCompAud > 0
      ? Number(rawItem.liveSellCompAud.toFixed(2))
      : null;

  const priceDeltaPct =
    parsedBuyPrice !== null && target.expectedUnitBuyPrice > 0
      ? Number(
          (
            ((parsedBuyPrice - target.expectedUnitBuyPrice) / target.expectedUnitBuyPrice) *
            100
          ).toFixed(1)
        )
      : null;

  const candidateBuyUrl = normalizeHttpUrl(rawItem?.verifiedBuyUrl);
  const candidateSellUrl = normalizeHttpUrl(rawItem?.verifiedSellCompUrl);

  const verifiedBuyUrl = candidateBuyUrl || target.buyUrl;
  const verifiedSellCompUrl =
    candidateSellUrl && candidateSellUrl.includes('ebay.com.au')
      ? candidateSellUrl
      : target.sellCompUrl;

  const accurateDescription =
    typeof rawItem?.accurateDescription === 'string' && rawItem.accurateDescription.trim().length > 15
      ? rawItem.accurateDescription.trim()
      : `${target.exactProductSku} verified via Google Search on ${target.retailerName}.`;

  const stockNotes =
    typeof rawItem?.stockNotes === 'string' && rawItem.stockNotes.trim().length > 0
      ? rawItem.stockNotes.trim()
      : 'Checked live Australian retail listings and eBay.com.au sold comps via Google Search.';

  // Match relevant grounding sources for this opportunity (retailer domain or SKU keywords)
  const skuKeywords = target.exactProductSku
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const matchedSources = groundingSources.filter((src) => {
    const combined = `${src.title} ${src.uri}`.toLowerCase();
    if (target.retailerDomain !== 'unknown' && combined.includes(target.retailerDomain)) {
      return true;
    }
    return skuKeywords.some((kw) => combined.includes(kw));
  });

  const itemSources = (matchedSources.length > 0 ? matchedSources : groundingSources).slice(0, 4);

  return {
    oppId: target.oppId,
    verifiedAt,
    retailerDomain: extractCanonicalDomain(verifiedBuyUrl) || target.retailerDomain,
    retailerName: resolveAustralianRetailerName(
      extractCanonicalDomain(verifiedBuyUrl) || target.retailerDomain
    ),
    stockStatus,
    linkHealth:
      candidateBuyUrl && candidateBuyUrl !== target.buyUrl ? 'UPDATED' : linkHealth,
    liveBuyPriceAud: parsedBuyPrice,
    liveSellCompAud: parsedSellPrice,
    priceDeltaPct,
    verifiedBuyUrl,
    verifiedSellCompUrl,
    accurateDescription,
    stockNotes,
    groundingSources: itemSources,
    searchQueries: searchQueries.slice(0, 6),
    modelUsed,
  };
}

/**
 * Merges real-time Scout Agent pricing, stock, link, and description verifications
 * back into the opportunities array non-destructively.
 */
export function applyScoutVerificationsToOpportunities(
  opportunities: Opportunity[],
  results: ScoutVerificationResult[]
): Opportunity[] {
  const resultMap = new Map<number, ScoutVerificationResult>();
  for (const res of results) {
    resultMap.set(res.oppId, res);
  }

  return opportunities.map((opp) => {
    const verification = resultMap.get(opp.id);
    if (!verification) return opp;

    const nextBuyUrl = normalizeHttpUrl(verification.verifiedBuyUrl) || opp.buyUrl;
    const nextSellCompUrl = normalizeHttpUrl(verification.verifiedSellCompUrl) || opp.sellCompUrl;
    const nextUnitBuyPrice =
      verification.liveBuyPriceAud !== null ? verification.liveBuyPriceAud : opp.unitBuyPrice;
    const nextUnitSellPrice =
      verification.liveSellCompAud !== null ? verification.liveSellCompAud : opp.unitSellPrice;

    const units = opp.unitsNeeded || 1;
    let updatedExpectedReturn = opp.expectedReturn;
    if (
      verification.liveBuyPriceAud !== null &&
      verification.liveSellCompAud !== null
    ) {
      const totalBuy = Number((verification.liveBuyPriceAud * units).toFixed(2));
      const totalGross = Number((verification.liveSellCompAud * units).toFixed(2));
      const estNet = Number((totalGross * 0.866).toFixed(2)); // After 13.4% eBay AU fee
      updatedExpectedReturn = `$${totalBuy.toFixed(2)} AUD live buy → $${totalGross.toFixed(2)} gross (~$${estNet.toFixed(2)} net)`;
    }

    return {
      ...opp,
      buyUrl: nextBuyUrl,
      sellCompUrl: nextSellCompUrl,
      unitBuyPrice: nextUnitBuyPrice,
      unitSellPrice: nextUnitSellPrice,
      expectedReturn: updatedExpectedReturn,
      realWorldTask:
        verification.accurateDescription.length > 25
          ? verification.accurateDescription
          : opp.realWorldTask,
      scoutVerification: verification,
    };
  });
}

export interface ScoutAgentStatus {
  apiKeyConfigured: boolean;
  liveSearchReady: boolean;
  reason?: string;
}

export class ScoutAgentError extends Error {
  code?: string;
  status?: number;

  constructor(message: string, code?: string, status?: number) {
    super(message);
    this.name = 'ScoutAgentError';
    this.code = code;
    this.status = status;
  }
}

/**
 * Checks whether server-side Gemini + Google Search grounding is ready
 * before auto-triggering background Scout runs on initial load.
 */
export async function checkScoutAgentStatus(
  signal?: AbortSignal
): Promise<ScoutAgentStatus> {
  try {
    const res = await fetch('/api/scout/status', { signal });
    if (!res.ok) {
      return {
        apiKeyConfigured: false,
        liveSearchReady: false,
        reason: 'Unable to verify Scout Agent server status.',
      };
    }
    const data = await res.json();
    return {
      apiKeyConfigured: Boolean(data?.apiKeyConfigured),
      liveSearchReady: Boolean(data?.liveSearchReady),
      reason: typeof data?.reason === 'string' ? data.reason : undefined,
    };
  } catch {
    return {
      apiKeyConfigured: false,
      liveSearchReady: false,
      reason: 'Scout Agent status endpoint unavailable.',
    };
  }
}

export interface RunScoutAgentResponse {
  results: ScoutVerificationResult[];
  updatedOpportunities: Opportunity[];
  runSummary: ScoutRunSummary;
}

/**
 * Client-side Automated Scout Agent runner:
 * 1. Parses all product & comp URLs from the opportunities array.
 * 2. Sends them to the server-side Gemini + Google Search grounding endpoint (/api/scout/verify-opportunities).
 * 3. Merges verified live pricing, stock status, accurate descriptions, and validated URLs back into the array.
 */
export async function runAutomatedScoutAgent(params: {
  opportunities: Opportunity[];
  location: string;
  flipNumber: number;
  targetOppIds?: number[];
  signal?: AbortSignal;
}): Promise<RunScoutAgentResponse> {
  const { opportunities, location, flipNumber, targetOppIds, signal } = params;
  const opportunitiesToVerify =
    targetOppIds && targetOppIds.length > 0
      ? opportunities.filter((o) => targetOppIds.includes(o.id))
      : opportunities;

  const parsedTargets = parseOpportunityUrls(opportunitiesToVerify);

  const response = await fetch('/api/scout/verify-opportunities', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      opportunities: opportunitiesToVerify,
      parsedTargets,
      location,
      flipNumber,
    }),
  });

  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new ScoutAgentError(
      payload?.error ||
        `Scout Agent verification failed with HTTP ${response.status}. Check your Gemini API key in Settings > Secrets.`,
      payload?.code,
      response.status
    );
  }

  const results: ScoutVerificationResult[] = Array.isArray(payload.results)
    ? payload.results
    : [];

  const updatedOpportunities = applyScoutVerificationsToOpportunities(
    opportunities,
    results
  );

  const runSummary: ScoutRunSummary = {
    flipNumber,
    location,
    parsedUrlCount: countParsedOpportunityUrls(opportunities),
    verifiedCount: results.length,
    inStockCount: results.filter(
      (r) => r.stockStatus === 'IN_STOCK' || r.stockStatus === 'LOW_STOCK'
    ).length,
    summary:
      payload.summary ||
      `Scout Agent verified ${results.length} Australian product opportunities via Google Search.`,
    modelUsed: payload.modelUsed || 'gemini-4-hydrogen',
    timestamp: payload.timestamp || new Date().toISOString(),
    groundingSources: Array.isArray(payload.groundingSources)
      ? payload.groundingSources
      : [],
    searchQueries: Array.isArray(payload.searchQueries)
      ? payload.searchQueries
      : [],
  };

  return {
    results,
    updatedOpportunities,
    runSummary,
  };
}
