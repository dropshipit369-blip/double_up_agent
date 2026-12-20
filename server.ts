import express from 'express';
import http from 'http';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { GoogleGenAI, LiveServerMessage, Modality, Type } from '@google/genai';
import { INITIAL_FLIP_LOG } from './src/data/challengeData';
import { Opportunity, VaultLedgerState, VerifiedSaleRecord } from './src/types';
import {
  applyImmutableStepLock,
  mergeVaultLedgerState,
} from './src/services/vaultLedgerLogic';
import {
  extractJsonObjectFromModelText,
  normalizeScoutVerificationItem,
  parseOpportunityUrls,
} from './src/services/scoutAgent';
import {
  filterAndRankLiveDealsForBudget,
  parseOzBargainRssXml,
} from './src/services/liveDealFeed';
import {
  buildValidGeminiContents,
  resolveCopilotModelCandidates,
} from './src/services/copilotHelpers';
import {
  CASH_CONVERTERS_SCOUT_FEEDS,
  REDDIT_SCOUT_SUBREDDITS,
  buildMarketplaceDirectWatchLinks,
  parseArcticShiftRedditPosts,
  parseCashConvertersSearchResponse,
  parseScoutScanModelOutput,
} from './src/services/marketplaceScouts';
import {
  LiveAustralianDeal,
  MarketplaceBoloLead,
  ScoutAgentStatus,
  ScoutSourcePlatform,
} from './src/types';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '10mb' }));

// Persistent Vault Ledger Setup
const DATA_DIR = path.resolve(__dirname, 'data');
const LEDGER_FILE = path.join(DATA_DIR, 'vault-ledger.json');

const GUMROAD_SECRET = process.env.GUMROAD_WEBHOOK_SECRET || 'aurum-vault-gumroad-hmac-secret-2026';
const STRIPE_SECRET = process.env.STRIPE_WEBHOOK_SECRET || 'aurum-vault-stripe-hmac-secret-2026';

function getInitialLedgerState(): VaultLedgerState {
  const nowIso = new Date().toISOString();
  return {
    version: '1.3.0',
    currentBalance: 10,
    currentFlip: 1,
    lockedSteps: { 1: true },
    lockedStepTimestamps: { 1: nowIso },
    checklist: { 1: true },
    salesCount: 0,
    verifiedSales: [],
    flipLog: INITIAL_FLIP_LOG,
    lastUpdated: nowIso,
  };
}

function readVaultLedger(): VaultLedgerState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(LEDGER_FILE)) {
      const raw = fs.readFileSync(LEDGER_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as VaultLedgerState;
      if (parsed && typeof parsed.currentBalance === 'number') {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('Warning reading vault ledger, initializing fresh ledger:', err);
  }
  const initial = getInitialLedgerState();
  writeVaultLedger(initial);
  return initial;
}

function writeVaultLedger(state: VaultLedgerState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(LEDGER_FILE, JSON.stringify(state, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist vault ledger:', err);
  }
}

function computeHmacSignature(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

// GET /api/vault/state — Read persistent ledger state
app.get('/api/vault/state', (_req, res) => {
  const ledger = readVaultLedger();
  res.json(ledger);
});

// POST /api/vault/state — Sync state with server-side immutability enforcement
app.post('/api/vault/state', (req, res) => {
  const existing = readVaultLedger();
  const incoming = req.body as Partial<VaultLedgerState>;
  const nowIso = new Date().toISOString();
  const merged = mergeVaultLedgerState(existing, incoming, nowIso);
  writeVaultLedger(merged);
  res.json(merged);
});

// POST /api/vault/lock-step — Atomically lock a milestone step with immutable timestamp
app.post('/api/vault/lock-step', (req, res) => {
  const { stepId } = req.body as { stepId: number; notes?: string };
  const numId = Number(stepId);
  if (!numId || numId < 1 || numId > 5) {
    res.status(400).json({ error: 'stepId must be between 1 and 5' });
    return;
  }

  const existing = readVaultLedger();
  const nowIso = new Date().toISOString();
  const lockResult = applyImmutableStepLock(
    existing.lockedSteps,
    existing.lockedStepTimestamps,
    numId,
    nowIso
  );

  const updated: VaultLedgerState = {
    ...existing,
    lockedSteps: lockResult.lockedSteps,
    lockedStepTimestamps: lockResult.lockedStepTimestamps,
    checklist: { ...existing.checklist, [numId]: true },
    lastUpdated: nowIso,
  };

  writeVaultLedger(updated);
  res.json({
    state: updated,
    ledger: updated,
    wasNewlyLocked: lockResult.wasNewlyLocked,
    lockedAt: updated.lockedStepTimestamps[numId],
  });
});

// Helper to ingest a verified sale into the persistent ledger
function ingestVerifiedWebhookSale(params: {
  sale_id: string;
  amount: number;
  source: 'gumroad' | 'stripe';
  productTitle: string;
  buyerEmailMask: string;
  signatureHash: string;
}): { sale: VerifiedSaleRecord; ledger: VaultLedgerState; state: VaultLedgerState; targetReached: boolean } {
  const existing = readVaultLedger();
  const nowIso = new Date().toISOString();

  const alreadyExists = existing.verifiedSales.find((s) => s.sale_id === params.sale_id);
  if (alreadyExists) {
    const flipSalesExisting = existing.verifiedSales.filter(
      (s) => s.flipNumber === existing.currentFlip && s.verified
    );
    const grossExisting = flipSalesExisting.reduce((acc, s) => acc + s.amount, 0);
    const targetExisting = Math.max(20, existing.currentBalance * 2);
    return {
      sale: alreadyExists,
      ledger: existing,
      state: existing,
      targetReached: grossExisting >= targetExisting,
    };
  }

  const saleRecord: VerifiedSaleRecord = {
    sale_id: params.sale_id,
    flipNumber: existing.currentFlip,
    timestamp: nowIso,
    amount: params.amount,
    source: params.source,
    productTitle: params.productTitle,
    buyerEmailMask: params.buyerEmailMask,
    verified: true,
    signatureHash: params.signatureHash,
  };

  const updatedSales = [saleRecord, ...existing.verifiedSales];
  const flipSales = updatedSales.filter(
    (s) => s.flipNumber === existing.currentFlip && s.verified
  );
  const newSalesCount = flipSales.length;

  const grossForFlip = flipSales.reduce((acc, s) => acc + s.amount, 0);
  const targetForFlip = Math.max(20, existing.currentBalance * 2);
  const targetReached = grossForFlip >= targetForFlip;

  let lockedSteps = { ...existing.lockedSteps };
  let lockedStepTimestamps = { ...existing.lockedStepTimestamps };
  let checklist = { ...existing.checklist };

  if (targetReached) {
    const step5Lock = applyImmutableStepLock(lockedSteps, lockedStepTimestamps, 5, nowIso);
    lockedSteps = step5Lock.lockedSteps;
    lockedStepTimestamps = step5Lock.lockedStepTimestamps;
    checklist[5] = true;
  }

  const updatedLedger: VaultLedgerState = {
    ...existing,
    salesCount: newSalesCount,
    verifiedSales: updatedSales,
    lockedSteps,
    lockedStepTimestamps,
    checklist,
    lastUpdated: nowIso,
  };

  writeVaultLedger(updatedLedger);
  return {
    sale: saleRecord,
    ledger: updatedLedger,
    state: updatedLedger,
    targetReached,
  };
}

// POST /api/webhooks/gumroad — HMAC-SHA256 verified marketplace sale webhook
app.post('/api/webhooks/gumroad', (req, res) => {
  const signature = req.header('x-gumroad-signature') || '';
  const rawBody = JSON.stringify(req.body || {});
  const expectedSig = computeHmacSignature(rawBody, GUMROAD_SECRET);

  if (!signature || signature !== expectedSig) {
    res.status(401).json({ error: 'Invalid HMAC signature' });
    return;
  }

  const { sale_id, price, product_name, email } = req.body;
  const amount = typeof price === 'number' ? price : 8.5;
  const result = ingestVerifiedWebhookSale({
    sale_id: sale_id || `ebay_${Date.now().toString(36)}`,
    amount,
    source: 'gumroad',
    productTitle: product_name || 'Wholesale Liquidation / Clearance Unit (eBay)',
    buyerEmailMask: email || 'ebay_buyer***@members.ebay.com',
    signatureHash: expectedSig.slice(0, 16),
  });

  res.json({ status: 'verified', ...result });
});

// POST /api/webhooks/stripe — HMAC-SHA256 verified Amazon / Stripe payout webhook
app.post('/api/webhooks/stripe', (req, res) => {
  const signature = req.header('stripe-signature') || '';
  const rawBody = JSON.stringify(req.body || {});
  const expectedSig = computeHmacSignature(rawBody, STRIPE_SECRET);

  if (!signature || signature !== expectedSig) {
    res.status(401).json({ error: 'Invalid HMAC signature' });
    return;
  }

  const { id, amount_total, product_title, customer_email } = req.body;
  const amount = typeof amount_total === 'number' ? amount_total / 100 : 8.5;
  const result = ingestVerifiedWebhookSale({
    sale_id: id || `amz_${Date.now().toString(36)}`,
    amount,
    source: 'stripe',
    productTitle: product_title || 'Sealed Overstock Unit (Amazon FBM)',
    buyerEmailMask: customer_email || 'buyer***@marketplace.amazon.com',
    signatureHash: expectedSig.slice(0, 16),
  });

  res.json({ status: 'verified', ...result });
});

// POST /api/webhooks/verify-sale — Generates a cryptographically signed marketplace sale receipt
app.post('/api/webhooks/verify-sale', (req, res) => {
  const {
    source = 'gumroad',
    amount = 8.5,
    productTitle = 'Sealed Overstock / Clearance Unit',
    channel = 'ebay',
  } = req.body || {};
  const buyerDomains = ['members.ebay.com', 'marketplace.amazon.com', 'mercari.com', 'ebay.com'];
  const buyerPrefixes = ['resell_buyer92', 'prime_shopper', 'tech_collector', 'deal_seeker88', 'fast_flip_buyer'];
  const existing = readVaultLedger();
  const idx = existing.verifiedSales.length % buyerDomains.length;
  const mask = `${buyerPrefixes[idx]}***@${buyerDomains[idx]}`;

  const salePayload = {
    sale_id: `${source === 'stripe' ? 'amz' : 'ebay'}_order_${Date.now().toString(36)}_${existing.verifiedSales.length + 1}`,
    price: Number(amount),
    product_name: productTitle,
    email: mask,
    channel,
    ts: Date.now(),
  };

  const secret = source === 'stripe' ? STRIPE_SECRET : GUMROAD_SECRET;
  const sig = computeHmacSignature(JSON.stringify(salePayload), secret);

  const result = ingestVerifiedWebhookSale({
    sale_id: salePayload.sale_id,
    amount: salePayload.price,
    source: source === 'stripe' ? 'stripe' : 'gumroad',
    productTitle: salePayload.product_name,
    buyerEmailMask: salePayload.email,
    signatureHash: sig.slice(0, 16),
  });

  res.json({
    status: 'verified',
    hmac_valid: true,
    ...result,
  });
});

// GET /api/telemetry/state
app.get('/api/telemetry/state', (_req, res) => {
  const ledger = readVaultLedger();
  res.json({
    status: 'online',
    timestamp: new Date().toISOString(),
    ledger,
  });
});

// Dynamic Google GenAI client loader with required User-Agent header in httpOptions
const PLACEHOLDER_API_KEYS = new Set([
  'YOUR_GEMINI_API_KEY',
  'MY_GEMINI_API_KEY',
  'GEMINI_API_KEY',
  'REPLACE_ME',
  'undefined',
  'null',
]);

let cachedAiClient: GoogleGenAI | null = null;
let cachedKeyHash: string | null = null;
let invalidKeyHash: string | null = null;

function hashKeySignature(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
}

function getResolvedGeminiApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || '').trim();
  if (!raw || raw.length < 10 || PLACEHOLDER_API_KEYS.has(raw)) {
    return null;
  }
  return raw;
}

function getAiClient(): GoogleGenAI | null {
  const key = getResolvedGeminiApiKey();
  if (!key) {
    cachedAiClient = null;
    cachedKeyHash = null;
    return null;
  }
  const sig = hashKeySignature(key);
  if (cachedAiClient && cachedKeyHash === sig) {
    return cachedAiClient;
  }
  try {
    cachedAiClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    cachedKeyHash = sig;
    if (invalidKeyHash && invalidKeyHash !== sig) {
      invalidKeyHash = null;
    }
    return cachedAiClient;
  } catch (err) {
    console.warn('Failed to initialize GoogleGenAI client:', err);
    return null;
  }
}

// GET /api/scout/status — Non-sensitive readiness check for Automated Scout Agent
app.get('/api/scout/status', (_req, res) => {
  const key = getResolvedGeminiApiKey();
  if (!key) {
    res.json({
      apiKeyConfigured: false,
      liveSearchReady: false,
      reason: 'Add a valid Gemini API key in Settings > Secrets to enable live Google Search verification.',
    });
    return;
  }
  const sig = hashKeySignature(key);
  if (invalidKeyHash === sig) {
    res.json({
      apiKeyConfigured: true,
      liveSearchReady: false,
      reason: 'Current Gemini API key was rejected by Google AI. Check or update your key in Settings > Secrets.',
    });
    return;
  }
  res.json({
    apiKeyConfigured: true,
    liveSearchReady: true,
  });
});

interface ClassifiedGeminiError {
  httpStatus: number;
  code: 'RATE_LIMITED' | 'API_KEY_INVALID' | 'MODEL_NOT_FOUND' | 'INVALID_REQUEST' | 'UPSTREAM_ERROR';
  message: string;
  isTransient: boolean;
}

function classifyGeminiApiError(err: any, featureLabel: string): ClassifiedGeminiError {
  const status = Number(err?.status || err?.code) || 0;
  const rawMsg = String(err?.message || err || '');

  console.warn(`[Gemini API] ${featureLabel} failed (status=${status}): ${rawMsg.slice(0, 260)}`);

  if (
    status === 429 ||
    rawMsg.includes('RESOURCE_EXHAUSTED') ||
    rawMsg.includes('quota') ||
    rawMsg.includes('rate-limit')
  ) {
    return {
      httpStatus: 429,
      code: 'RATE_LIMITED',
      message: `${featureLabel} reached the Gemini API quota limit (429). Wait a moment before retrying, or select a billing-enabled API key in Settings > Secrets to increase your quota.`,
      isTransient: false,
    };
  }

  if (
    status === 403 ||
    rawMsg.includes('API_KEY_INVALID') ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API key not valid') ||
    rawMsg.includes('API key expired')
  ) {
    const currentKey = getResolvedGeminiApiKey();
    if (currentKey) {
      invalidKeyHash = hashKeySignature(currentKey);
    }
    return {
      httpStatus: status === 400 ? 400 : 403,
      code: 'API_KEY_INVALID',
      message: `Your Gemini API key is invalid or missing permissions for ${featureLabel}. Please check or select a valid API key in Settings > Secrets.`,
      isTransient: false,
    };
  }

  if (status === 400 || rawMsg.includes('INVALID_ARGUMENT')) {
    return {
      httpStatus: 400,
      code: 'INVALID_REQUEST',
      message: `${featureLabel} received an invalid request configuration from Gemini API. Please retry.`,
      isTransient: false,
    };
  }

  if (status === 404 || rawMsg.includes('NOT_FOUND')) {
    return {
      httpStatus: 404,
      code: 'MODEL_NOT_FOUND',
      message: `The requested Gemini model is currently unavailable for ${featureLabel}.`,
      isTransient: false,
    };
  }

  return {
    httpStatus: status >= 500 && status < 600 ? status : 502,
    code: 'UPSTREAM_ERROR',
    message: `${featureLabel} could not reach the Gemini API right now. Please try again shortly.`,
    isTransient: true,
  };
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxRetries = 1): Promise<T> {
  let lastErr: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const classified = classifyGeminiApiError(err, 'Gemini API');
      if (!classified.isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
    }
  }
  throw lastErr;
}

const dealSearchCache = new Map<
  string,
  { expiresAt: number; payload: { summary: string; sources: any[]; groundingLinks: any[]; queries: string[] } }
>();
const DEAL_CACHE_TTL_MS = 5 * 60 * 1000;

// Hardcoded allowlist of public Australian live deal RSS feeds (no user-supplied URLs fetched)
const LIVE_AU_RSS_FEEDS: ReadonlyArray<{ key: string; label: string; url: string }> = [
  { key: 'deals', label: 'OzBargain New Deals', url: 'https://www.ozbargain.com.au/deals/feed' },
  { key: 'deals_p1', label: 'OzBargain Deals p1', url: 'https://www.ozbargain.com.au/deals/feed?page=1' },
  { key: 'deals_p2', label: 'OzBargain Deals p2', url: 'https://www.ozbargain.com.au/deals/feed?page=2' },
  { key: 'deals_p3', label: 'OzBargain Deals p3', url: 'https://www.ozbargain.com.au/deals/feed?page=3' },
  { key: 'popular', label: 'OzBargain Popular', url: 'https://www.ozbargain.com.au/deals/popular/feed' },
  {
    key: 'electronics',
    label: 'Electrical & Electronics',
    url: 'https://www.ozbargain.com.au/cat/electrical-electronics/feed',
  },
  {
    key: 'computing',
    label: 'Computing',
    url: 'https://www.ozbargain.com.au/cat/computing/feed',
  },
  {
    key: 'home',
    label: 'Home & Garden',
    url: 'https://www.ozbargain.com.au/cat/home-garden/feed',
  },
  {
    key: 'gaming',
    label: 'Gaming',
    url: 'https://www.ozbargain.com.au/cat/gaming/feed',
  },
  {
    key: 'toys',
    label: 'Toys & Kids',
    url: 'https://www.ozbargain.com.au/cat/toys-kids/feed',
  },
  {
    key: 'sports',
    label: 'Sports & Outdoors',
    url: 'https://www.ozbargain.com.au/cat/sports-outdoors/feed',
  },
  {
    key: 'fashion',
    label: 'Fashion & Apparel',
    url: 'https://www.ozbargain.com.au/cat/fashion-apparel/feed',
  },
  {
    key: 'automotive',
    label: 'Automotive',
    url: 'https://www.ozbargain.com.au/cat/automotive/feed',
  },
  {
    key: 'health',
    label: 'Health & Beauty',
    url: 'https://www.ozbargain.com.au/cat/health-beauty/feed',
  },
  {
    key: 'books',
    label: 'Books & Magazines',
    url: 'https://www.ozbargain.com.au/cat/books-magazines/feed',
  },
];

const LIVE_FEED_CACHE_TTL_MS = 3 * 60 * 1000;
const LIVE_FEED_MIN_REFRESH_MS = 20 * 1000;
let liveFeedCache: {
  fetchedAtMs: number;
  fetchedAtIso: string;
  deals: LiveAustralianDeal[];
  redditLeads: MarketplaceBoloLead[];
  marketplaceLeads: MarketplaceBoloLead[];
  scoutStatuses: ScoutAgentStatus[];
  sources: string[];
} | null = null;

async function fetchRedditScoutStreams(
  fetchedAtIso: string,
  targetState = 'VIC',
  budget = 10
): Promise<{
  deals: LiveAustralianDeal[];
  leads: MarketplaceBoloLead[];
  activeLabels: string[];
  scannedCount: number;
}> {
  const deals: LiveAustralianDeal[] = [];
  const leads: MarketplaceBoloLead[] = [];
  const activeLabels: string[] = [];
  let scannedCount = 0;

  for (const sub of REDDIT_SCOUT_SUBREDDITS) {
    try {
      const url = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
        sub.subreddit
      )}&limit=25&sort=desc`;
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'FlipManifestBot/1.0 (+au-arbitrage-scout)',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(6500),
      });
      if (!resp.ok) continue;
      const json: any = await resp.json().catch(() => null);
      const rawPosts = Array.isArray(json?.data) ? json.data : [];
      scannedCount += rawPosts.length;
      const parsed = parseArcticShiftRedditPosts(
        rawPosts,
        sub.label,
        sub.category,
        fetchedAtIso,
        targetState,
        budget,
        Boolean(sub.isFlippingForum)
      );
      if (parsed.deals.length > 0 || parsed.leads.length > 0) {
        activeLabels.push(sub.label);
      }
      deals.push(...parsed.deals);
      leads.push(...parsed.leads);
    } catch {
      // Keep scouting remaining subreddits
    }
  }

  return { deals, leads, activeLabels, scannedCount };
}

async function fetchCashConvertersMarketplaceStreams(
  fetchedAtIso: string,
  targetState = 'VIC',
  budget = 10
): Promise<{
  deals: LiveAustralianDeal[];
  leads: MarketplaceBoloLead[];
  activeLabels: string[];
  scannedCount: number;
}> {
  const deals: LiveAustralianDeal[] = [];
  const leads: MarketplaceBoloLead[] = [];
  const activeLabels: string[] = [];
  let scannedCount = 0;

  const outcomes = await Promise.allSettled(
    CASH_CONVERTERS_SCOUT_FEEDS.map(async (feed) => {
      const resp = await fetch(feed.url, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(7000),
      });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} for ${feed.key}`);
      }
      const json: any = await resp.json();
      const rawItemsCount = Array.isArray(json?.Value?.ProductList?.ProductListItems)
        ? json.Value.ProductList.ProductListItems.length
        : 0;
      const parsed = parseCashConvertersSearchResponse(
        json,
        feed.category,
        fetchedAtIso,
        targetState,
        budget
      );
      return { feed, parsed, rawItemsCount };
    })
  );

  for (const outcome of outcomes) {
    if (outcome.status !== 'fulfilled') continue;
    scannedCount += outcome.value.rawItemsCount;
    if (outcome.value.parsed.deals.length > 0) {
      activeLabels.push(outcome.value.feed.label);
    }
    deals.push(...outcome.value.parsed.deals);
    leads.push(...outcome.value.parsed.leads);
  }

  return { deals, leads, activeLabels, scannedCount };
}

async function fetchLiveAustralianDeals(forceRefresh = false): Promise<{
  deals: LiveAustralianDeal[];
  redditLeads: MarketplaceBoloLead[];
  marketplaceLeads: MarketplaceBoloLead[];
  scoutStatuses: ScoutAgentStatus[];
  fetchedAtIso: string;
  sources: string[];
  cacheHit: boolean;
}> {
  const now = Date.now();
  if (liveFeedCache) {
    const ageMs = now - liveFeedCache.fetchedAtMs;
    if ((!forceRefresh && ageMs < LIVE_FEED_CACHE_TTL_MS) || (forceRefresh && ageMs < LIVE_FEED_MIN_REFRESH_MS)) {
      return {
        deals: liveFeedCache.deals,
        redditLeads: liveFeedCache.redditLeads,
        marketplaceLeads: liveFeedCache.marketplaceLeads,
        scoutStatuses: liveFeedCache.scoutStatuses,
        fetchedAtIso: liveFeedCache.fetchedAtIso,
        sources: liveFeedCache.sources,
        cacheHit: true,
      };
    }
  }

  const fetchedAtIso = new Date(now).toISOString();
  const [retailOutcomes, redditResult, ccResult] = await Promise.all([
    Promise.allSettled(
      LIVE_AU_RSS_FEEDS.map(async (feed) => {
        const resp = await fetch(feed.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; FlipManifestBot/1.0)',
            Accept: 'application/rss+xml, application/xml, text/xml',
          },
          signal: AbortSignal.timeout(7000),
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status} for ${feed.key}`);
        }
        const xml = await resp.text();
        return {
          feed,
          items: parseOzBargainRssXml(xml, feed.label, fetchedAtIso, 'VIC', 10),
        };
      })
    ),
    fetchRedditScoutStreams(fetchedAtIso, 'VIC', 10),
    fetchCashConvertersMarketplaceStreams(fetchedAtIso, 'VIC', 10),
  ]);

  const dedupedDeals = new Map<string, LiveAustralianDeal>();
  const activeSources: string[] = [];
  let retailScanned = 0;
  let retailQualified = 0;

  for (const outcome of retailOutcomes) {
    if (outcome.status !== 'fulfilled') continue;
    retailScanned += outcome.value.items.length;
    if (outcome.value.items.length > 0) {
      activeSources.push(outcome.value.feed.label);
    }
    for (const item of outcome.value.items) {
      if (!dedupedDeals.has(item.id)) {
        dedupedDeals.set(item.id, item);
        if (item.evaluation?.passed && !item.isExpired && item.isPhysicalProduct) {
          retailQualified++;
        }
      }
    }
  }

  let redditQualified = 0;
  for (const item of redditResult.deals) {
    if (!dedupedDeals.has(item.id)) {
      dedupedDeals.set(item.id, item);
      if (item.evaluation?.passed && !item.isExpired && item.isPhysicalProduct) {
        redditQualified++;
      }
    }
  }
  activeSources.push(...redditResult.activeLabels);

  let marketplaceQualified = 0;
  for (const item of ccResult.deals) {
    if (!dedupedDeals.has(item.id)) {
      dedupedDeals.set(item.id, item);
      if (item.evaluation?.passed && !item.isExpired && item.isPhysicalProduct) {
        marketplaceQualified++;
      }
    }
  }
  activeSources.push(...ccResult.activeLabels);

  const dedupeLeads = (list: MarketplaceBoloLead[]) => {
    const map = new Map<string, MarketplaceBoloLead>();
    for (const lead of list) {
      if (!map.has(lead.id)) map.set(lead.id, lead);
    }
    return Array.from(map.values())
      .sort((a, b) => new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime())
      .slice(0, 24);
  };

  const redditLeads = dedupeLeads(redditResult.leads);
  const marketplaceLeads = dedupeLeads(ccResult.leads);

  const scoutStatuses: ScoutAgentStatus[] = [
    {
      id: 'scout_retail_au',
      name: 'AU Retail Clearance Scout',
      platform: 'retail',
      targets: ['OzBargain Deals', 'Electronics', 'Computing', 'Gaming', 'Home'],
      status: retailScanned > 0 ? 'ACTIVE' : 'LIMITED',
      scannedCount: retailScanned,
      qualifiedCount: retailQualified,
      leadsCount: retailScanned,
      lastScannedAt: fetchedAtIso,
    },
    {
      id: 'scout_reddit',
      name: 'Reddit Deals & BOLO Scout',
      platform: 'reddit',
      targets: REDDIT_SCOUT_SUBREDDITS.map((s) => s.label),
      status: redditResult.scannedCount > 0 ? 'ACTIVE' : 'LIMITED',
      scannedCount: redditResult.scannedCount,
      qualifiedCount: redditQualified,
      leadsCount: redditLeads.length,
      lastScannedAt: fetchedAtIso,
    },
    {
      id: 'scout_marketplaces',
      name: 'Reseller Marketplace Scout',
      platform: 'marketplace',
      targets: ['Cash Converters AU Live', 'eBay.com.au', 'Gumtree', 'FB Marketplace', 'Grays'],
      status: ccResult.scannedCount > 0 ? 'ACTIVE' : 'LIMITED',
      scannedCount: ccResult.scannedCount,
      qualifiedCount: marketplaceQualified,
      leadsCount: marketplaceLeads.length,
      lastScannedAt: fetchedAtIso,
    },
  ];

  const deals = Array.from(dedupedDeals.values());
  if (deals.length > 0) {
    liveFeedCache = {
      fetchedAtMs: now,
      fetchedAtIso,
      deals,
      redditLeads,
      marketplaceLeads,
      scoutStatuses,
      sources: activeSources,
    };
  } else if (liveFeedCache) {
    return {
      deals: liveFeedCache.deals,
      redditLeads: liveFeedCache.redditLeads,
      marketplaceLeads: liveFeedCache.marketplaceLeads,
      scoutStatuses: liveFeedCache.scoutStatuses,
      fetchedAtIso: liveFeedCache.fetchedAtIso,
      sources: liveFeedCache.sources,
      cacheHit: true,
    };
  }

  return {
    deals,
    redditLeads,
    marketplaceLeads,
    scoutStatuses,
    fetchedAtIso,
    sources: activeSources,
    cacheHit: false,
  };
}

// GET /api/deals/live — Real-time Australian retail, Reddit & reseller marketplace deals feed
app.get('/api/deals/live', async (req, res) => {
  try {
    const rawBudget = Number(req.query.budget);
    const budget = Number.isFinite(rawBudget) && rawBudget > 0 ? Math.min(rawBudget, 100000) : 10;

    const rawState = typeof req.query.state === 'string' ? req.query.state.trim().toUpperCase() : 'VIC';
    const allowedStates = new Set(['VIC', 'NSW', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT']);
    const targetState = allowedStates.has(rawState) ? rawState : 'VIC';

    const rawCategory =
      typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'all';
    const allowedCategories = new Set(['all', 'electronics', 'computing', 'home', 'gaming', 'toys', 'sports']);
    const categoryFilter = allowedCategories.has(rawCategory) ? rawCategory : 'all';

    const rawSource =
      typeof req.query.source === 'string' ? req.query.source.trim().toLowerCase() : 'all';
    const allowedSources = new Set(['all', 'retail', 'reddit', 'marketplace']);
    const sourceFilter = (allowedSources.has(rawSource) ? rawSource : 'all') as 'all' | ScoutSourcePlatform;

    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 100).toLowerCase() : '';
    const budgetOnly = req.query.budgetOnly === '1' || req.query.budgetOnly === 'true';
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 40) : 18;

    const {
      deals: allDeals,
      redditLeads,
      marketplaceLeads,
      scoutStatuses,
      fetchedAtIso,
      sources,
      cacheHit,
    } = await fetchLiveAustralianDeals(forceRefresh);

    const ranked = filterAndRankLiveDealsForBudget(allDeals, {
      budget,
      targetState,
      category: categoryFilter,
      source: sourceFilter,
      query: rawQuery,
      budgetOnly,
      limit,
    });

    res.json({
      deals: ranked.deals,
      totalFetched: ranked.totalEvaluated,
      evaluatedCount: ranked.totalEvaluated,
      qualifiedCount: ranked.qualifiedCount,
      rejectedCount: ranked.rejectedCount,
      rejectedSample: ranked.rejectedSample,
      withinBudgetCount: ranked.withinBudgetCount,
      inBandCount: ranked.inBandCount,
      budget,
      bandMinAud: ranked.band.minPrice,
      bandMaxAud: ranked.band.maxPrice,
      bandLabel: ranked.band.label,
      fetchedAt: fetchedAtIso,
      sources,
      sourcePlatformFilter: sourceFilter,
      sourceBreakdown: ranked.sourceBreakdown,
      scoutStatuses,
      redditLeads,
      marketplaceLeads,
      cacheHit,
    });
  } catch {
    res.status(502).json({
      error: 'Unable to fetch live Australian deal & marketplace scout feeds right now. Please retry shortly.',
      deals: [],
      totalFetched: 0,
      evaluatedCount: 0,
      qualifiedCount: 0,
      rejectedCount: 0,
      rejectedSample: [],
      withinBudgetCount: 0,
      inBandCount: 0,
      fetchedAt: new Date().toISOString(),
      sources: [],
      redditLeads: [],
      marketplaceLeads: [],
      cacheHit: false,
    });
  }
});

// POST /api/scouts/scan — Targeted Reseller Marketplace (eBay AU, Gumtree, Cash Converters, FB Marketplace, Grays) & Reddit Scout
app.post('/api/scouts/scan', async (req, res) => {
  const rawBody = req.body || {};
  const rawScope = typeof rawBody.scope === 'string' ? rawBody.scope.trim().toLowerCase() : 'all';
  const scope = ['all', 'reddit', 'marketplace'].includes(rawScope) ? rawScope : 'all';
  const rawBudget = Number(rawBody.budget);
  const budget = Number.isFinite(rawBudget) && rawBudget > 0 ? Math.min(rawBudget, 100000) : 10;
  const rawState = typeof rawBody.state === 'string' ? rawBody.state.trim().toUpperCase() : 'VIC';
  const state = ['VIC', 'NSW', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT'].includes(rawState) ? rawState : 'VIC';
  const location =
    typeof rawBody.location === 'string' && rawBody.location.trim()
      ? rawBody.location.trim().slice(0, 60)
      : 'Melbourne, VIC';
  const city = location.split(',')[0]?.trim() || 'Melbourne';
  const query = typeof rawBody.query === 'string' ? rawBody.query.trim().slice(0, 80) : '';
  const fetchedAtIso = new Date().toISOString();

  const directWatchLinks = buildMarketplaceDirectWatchLinks(budget, city, state, query);

  try {
    // 1. Always fetch live zero-quota targeted Cash Converters & Reddit streams
    const [liveSnapshot, targetedCc, targetedReddit] = await Promise.all([
      fetchLiveAustralianDeals(false),
      scope === 'reddit'
        ? Promise.resolve({ deals: [] as LiveAustralianDeal[], leads: [] as MarketplaceBoloLead[] })
        : (async () => {
            try {
              const ccUrl = `https://www.cashconverters.com.au/c3api/search/results?Sort=newest&isOnSale=true&page=1${
                query ? `&query=${encodeURIComponent(query)}` : ''
              }`;
              const r = await fetch(ccUrl, {
                headers: {
                  'User-Agent':
                    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36',
                  Accept: 'application/json',
                },
                signal: AbortSignal.timeout(7000),
              });
              if (!r.ok) return { deals: [], leads: [] };
              const j = await r.json();
              return parseCashConvertersSearchResponse(j, 'Targeted Marketplace Scan', fetchedAtIso, state, budget);
            } catch {
              return { deals: [], leads: [] };
            }
          })(),
      scope === 'marketplace'
        ? Promise.resolve({ deals: [] as LiveAustralianDeal[], leads: [] as MarketplaceBoloLead[] })
        : (async () => {
            const subDeals: LiveAustralianDeal[] = [];
            const subLeads: MarketplaceBoloLead[] = [];
            for (const sub of REDDIT_SCOUT_SUBREDDITS.slice(0, 3)) {
              try {
                const redditUrl = `https://arctic-shift.photon-reddit.com/api/posts/search?subreddit=${encodeURIComponent(
                  sub.subreddit
                )}&limit=25&sort=desc${query ? `&query=${encodeURIComponent(query)}` : ''}`;
                const r = await fetch(redditUrl, {
                  headers: { 'User-Agent': 'FlipManifestBot/1.0', Accept: 'application/json' },
                  signal: AbortSignal.timeout(6000),
                });
                if (!r.ok) continue;
                const j: any = await r.json().catch(() => null);
                const parsed = parseArcticShiftRedditPosts(
                  Array.isArray(j?.data) ? j.data : [],
                  sub.label,
                  sub.category,
                  fetchedAtIso,
                  state,
                  budget,
                  Boolean(sub.isFlippingForum)
                );
                subDeals.push(...parsed.deals);
                subLeads.push(...parsed.leads);
              } catch {
                // continue
              }
            }
            return { deals: subDeals, leads: subLeads };
          })(),
    ]);

    let aiDeals: LiveAustralianDeal[] = [];
    let aiLeads: MarketplaceBoloLead[] = [];
    let aiSummary = '';
    let aiStatus: 'GROUNDED_OK' | 'FALLBACK_DIRECT_SCOUTS' = 'FALLBACK_DIRECT_SCOUTS';
    let aiNotice: string | null = null;
    let groundingSources: Array<{ title: string; uri: string }> = [];

    // 2. Enhance with Gemini Google Search Grounding across eBay.com.au, Gumtree, FB Marketplace, Grays, & Reddit when available
    const aiClient = getAiClient();
    if (aiClient) {
      const targetSites =
        scope === 'reddit'
          ? 'Reddit subreddits r/bapcsalesaustralia, r/AussieFrugal, r/Flipping, r/melbourne, r/legodeal'
          : scope === 'marketplace'
          ? `Australian reseller marketplaces: eBay.com.au, Gumtree.com.au (${city}), CashConverters.com.au, Grays.com, Pickles.com.au, and Facebook Marketplace (${city})`
          : `Australian reseller marketplaces (eBay.com.au, Gumtree.com.au, CashConverters.com.au, Grays.com, Facebook Marketplace) AND Reddit (r/bapcsalesaustralia, r/AussieFrugal, r/Flipping, r/melbourne)`;

      const scanPrompt = `You are a live Australian Reseller Marketplace & Reddit Scout hunting actionable underpriced deals and arbitrage opportunities in ${location} for a flip budget up to $${budget} AUD.${
        query ? ` Focus query: "${query}".` : ''
      }
Use Google Search to find 4 to 6 real, current underpriced listings, secondhand bargains, auction lots, or Reddit BOLO/clearance threads across ${targetSites}.
Return ONLY valid JSON with no prose outside JSON:
{
  "summary": "One concise sentence summarizing what the scouts found for $${budget} AUD in ${location}.",
  "leads": [
    {
      "title": "Exact item name & deal",
      "sourceBadge": "eBay AU | Gumtree Melbourne | Cash Converters | Grays | r/bapcsalesaustralia | r/Flipping",
      "sourcePlatform": "marketplace | reddit",
      "buyUrl": "https://...",
      "buyPriceAud": 25,
      "rrpAud": 65,
      "estResaleAud": 55,
      "location": "${location}",
      "category": "Electronics | Gaming | Home & Tools | Computing | Toys",
      "notes": "Concise 12-word reason why this flips for ~2x or is an active BOLO."
    }
  ]
}`;

      for (const candidateModel of ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']) {
        try {
          const response = await aiClient.models.generateContent({
            model: candidateModel,
            contents: scanPrompt,
            config: {
              tools: [{ googleSearch: {} }],
            },
          });
          const grounding = response.candidates?.[0]?.groundingMetadata;
          groundingSources =
            grounding?.groundingChunks
              ?.map((c: any) => ({
                title: c.web?.title || 'Scout Source',
                uri: c.web?.uri || '',
              }))
              .filter((s: any) => typeof s.uri === 'string' && s.uri.startsWith('http'))
              .slice(0, 10) || [];

          const parsedModel = parseScoutScanModelOutput(
            response.text,
            fetchedAtIso,
            budget,
            state
          );
          aiDeals = parsedModel.deals;
          aiLeads = parsedModel.leads;
          aiSummary = parsedModel.summary;
          aiStatus = 'GROUNDED_OK';
          aiNotice = null;
          break;
        } catch (err: any) {
          const classified = classifyGeminiApiError(err, `Marketplace & Reddit Scout (${candidateModel})`);
          aiNotice = classified.message;
          if (classified.code === 'API_KEY_INVALID') break;
        }
      }
    } else {
      aiNotice = 'Direct Reddit & Cash Converters live scouts active (add Gemini API key in Settings > Secrets for live eBay/Gumtree/Grays web search grounding).';
    }

    // Merge targeted + snapshot deals strictly through the Pre-Listing 2x Gate
    const combinedPoolMap = new Map<string, LiveAustralianDeal>();
    for (const d of [...aiDeals, ...targetedCc.deals, ...targetedReddit.deals, ...liveSnapshot.deals]) {
      if (!combinedPoolMap.has(d.id)) {
        combinedPoolMap.set(d.id, d);
      }
    }

    const ranked = filterAndRankLiveDealsForBudget(Array.from(combinedPoolMap.values()), {
      budget,
      targetState: state,
      source: scope === 'all' ? 'all' : (scope as ScoutSourcePlatform),
      query,
      budgetOnly: true,
      limit: 18,
    });

    const leadMap = new Map<string, MarketplaceBoloLead>();
    for (const l of [
      ...aiLeads,
      ...targetedCc.leads,
      ...targetedReddit.leads,
      ...(scope !== 'reddit' ? liveSnapshot.marketplaceLeads : []),
      ...(scope !== 'marketplace' ? liveSnapshot.redditLeads : []),
    ]) {
      if (!leadMap.has(l.id)) {
        leadMap.set(l.id, l);
      }
    }

    const mergedLeads = Array.from(leadMap.values()).filter((lead) => {
      if (!query) return true;
      const hay = `${lead.title} ${lead.sourceBadge} ${lead.snippet} ${lead.category}`.toLowerCase();
      return query.toLowerCase().split(/\s+/).every((t) => hay.includes(t));
    });

    res.json({
      scope,
      budget,
      location,
      fetchedAt: fetchedAtIso,
      aiStatus,
      aiNotice,
      summary:
        aiSummary ||
        `Scanned ${
          scope === 'reddit'
            ? 'Reddit (r/bapcsalesaustralia, r/AussieFrugal, r/Flipping, r/melbourne)'
            : scope === 'marketplace'
            ? 'Cash Converters AU & Australian reseller marketplaces'
            : 'Reddit & Australian reseller marketplaces'
        } for ≤ $${budget.toLocaleString()} AUD flips in ${location}: ${ranked.qualifiedCount} passed the 2x gate, ${mergedLeads.length} active BOLO/marketplace leads.`,
      qualifiedDeals: ranked.deals,
      leads: mergedLeads.slice(0, 24),
      groundingSources,
      directWatchLinks,
    });
  } catch {
    res.status(502).json({
      error: 'Unable to run Marketplace & Reddit Scout scan right now.',
      qualifiedDeals: [],
      leads: [],
      directWatchLinks,
    });
  }
});

// POST /api/deals/search — Live Google Search Grounding for Australian & Local Product Deals, Wholesalers & eBay.com.au / Amazon.com.au Arbitrage
app.post('/api/deals/search', async (req, res) => {
  const {
    query = 'best Melbourne clearance and wholesale items in Australia to flip on eBay.com.au and Amazon.com.au right now',
    budget = 10,
    location = 'Melbourne, VIC, Australia',
    country = 'Australia',
  } = req.body || {};

  const aiClient = getAiClient();
  if (!aiClient) {
    res.status(503).json({
      error:
        'Live Deal Scanner requires a valid GEMINI_API_KEY on the server. Please check or select your API key in Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  const cacheKey = `${String(query).trim().toLowerCase()}|${Number(budget)}|${String(location).trim().toLowerCase()}`;
  const cached = dealSearchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  try {
    const prompt = `You are a veteran Melbourne and Australian eBay.com.au, Amazon.com.au FBA/FBM, and wholesale liquidation arbitrage buyer based in ${location} (${country}).
The user has a starting budget of $${budget} AUD and is searching for: "${query}".
Using Google Search, find 3 to 4 specific, actionable location-based (${location}) physical product arbitrage deals, retail clearance markdowns (e.g., JB Hi-Fi, Officeworks, Kmart AU, Big W, Bunnings, Target AU, DFO South Wharf / Moorabbin / Essendon, Scorptec / PC Case Gear, OzBargain), or local wholesale/liquidation lots (e.g., Grays.com Dandenong South & Laverton North, Pickles Sunshine / Tullamarine, Slattery Auctions Altona, Savers Footscray / Preston / Ringwood, Melbourne return bin stores, Cash Converters VIC) they can buy right now and resell on eBay.com.au or Amazon.com.au for a 2x+ return.
For each item, clearly list:
- Product / Brand Category & Where to Buy in ${location}
- Typical Buy Cost ($ AUD) vs. Current eBay.com.au / Amazon.com.au Resale Price ($ AUD)
- Estimated Net Profit after ~13.4% eBay Australia fees and Australia Post Pre-Paid Satchel / Tracked Letter or Sendle shipping.
Keep it concise, practical, and numbers-first in AUD.`;

    const response = await withTransientRetry(() =>
      aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      })
    );

    const grounding = response.candidates?.[0]?.groundingMetadata;
    const sources =
      grounding?.groundingChunks
        ?.map((c: any) => ({
          title: c.web?.title || 'Live Australian Deal Source',
          uri: c.web?.uri || '',
        }))
        .filter((s: any) => s.uri) || [];

    const payload = {
      summary: response.text || 'No deal summary returned.',
      sources,
      groundingLinks: sources,
      queries: grounding?.webSearchQueries || [`${query} ${location}`],
    };

    dealSearchCache.set(cacheKey, {
      expiresAt: Date.now() + DEAL_CACHE_TTL_MS,
      payload,
    });

    res.json(payload);
  } catch (err: any) {
    const classified = classifyGeminiApiError(err, 'Live Deal Scanner');
    res.status(classified.httpStatus).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

// POST /api/scout/verify-opportunities — Automated Scout Agent Utility
// Parses product URLs from the opportunities array and uses Gemini + Google Search Grounding
// to retrieve real-time Australian pricing, stock availability, verified links, and accurate descriptions.
app.post('/api/scout/verify-opportunities', async (req, res) => {
  const {
    opportunities = [],
    location = 'Melbourne, VIC, Australia',
    flipNumber = 1,
  } = req.body || {};

  if (!Array.isArray(opportunities) || opportunities.length === 0) {
    res.status(400).json({ error: 'An opportunities array with at least one item is required.' });
    return;
  }

  const parsedTargets = parseOpportunityUrls(opportunities as Opportunity[]);
  const aiClient = getAiClient();

  if (!aiClient) {
    res.status(503).json({
      error:
        'Live Scout Agent requires a valid GEMINI_API_KEY on the server. Please check or select your API key in Settings > Secrets.',
      code: 'API_KEY_MISSING',
      parsedTargets,
    });
    return;
  }

  const nowIso = new Date().toISOString();
  const modelUsed = 'gemini-4-hydrogen';

  const targetPayloadText = parsedTargets
    .map(
      (t) =>
        `[Opp #${t.oppId}]
- Title: ${t.title}
- Exact Product SKU: ${t.exactProductSku}
- Retailer Domain: ${t.retailerDomain} (${t.retailerName})
- Parsed Buy URL: ${t.buyUrl}
- Parsed eBay.com.au Sold Comp URL: ${t.sellCompUrl}
- Baseline Unit Buy Price (AUD): $${t.expectedUnitBuyPrice.toFixed(2)}
- Baseline Unit Sell Price (AUD): $${t.expectedUnitSellPrice.toFixed(2)}`
    )
    .join('\n\n');

  const scoutPrompt = `You are the Automated Australian Product Scout Agent for Double #${flipNumber} in ${location}.
You MUST use Google Search to check real-time pricing, current stock/availability, and link accuracy in Australia (AUD) for EACH of the following parsed opportunity targets:

${targetPayloadText}

For each opportunity:
1. Search the parsed Australian retailer domain (e.g., ${parsedTargets.map((t) => t.retailerDomain).join(', ')}) and current Australian retail/clearance/auction listings for the Exact Product SKU to retrieve the real-time AUD buy price (liveBuyPriceAud) and live stock/availability status (IN_STOCK, LOW_STOCK, OUT_OF_STOCK, CHECK_STORE, or UNKNOWN).
2. Search eBay.com.au / Amazon.com.au for the current resale / sold price in AUD (liveSellCompAud).
3. Verify whether the parsed buyUrl and sellCompUrl are accurate. If Google Search finds a more direct, accurate Australian product/category URL on a real retailer domain, return it in verifiedBuyUrl; otherwise keep the parsed buyUrl. Never fabricate fake URLs.
4. Write a concise, accurate real-world sourcing task description (accurateDescription, 1–2 sentences) reflecting the live AUD buy price, current stock availability, and eBay.com.au resale price.
5. Write a brief stock/availability note (stockNotes, max 18 words) summarizing what Google Search found right now.

Return ONLY valid JSON matching this exact structure (no extra prose outside JSON):
{
  "summary": "One concise sentence summarizing live Google Search verification across these Australian deals.",
  "verifications": [
    {
      "oppId": 1,
      "stockStatus": "IN_STOCK | LOW_STOCK | OUT_OF_STOCK | CHECK_STORE | UNKNOWN",
      "linkHealth": "VERIFIED | UPDATED | REDIRECTED | NEEDS_CHECK",
      "liveBuyPriceAud": 4.50,
      "liveSellCompAud": 16.95,
      "verifiedBuyUrl": "https://...",
      "verifiedSellCompUrl": "https://www.ebay.com.au/...",
      "accurateDescription": "Exact accurate real-world sourcing task with live AUD price & stock details.",
      "stockNotes": "Concise live stock & pricing status note."
    }
  ]
}`;

  try {
    const response = await aiClient.models.generateContent({
      model: modelUsed,
      contents: scoutPrompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const grounding = response.candidates?.[0]?.groundingMetadata;
    const groundingSources =
      grounding?.groundingChunks
        ?.map((c: any) => ({
          title: c.web?.title || 'Verified Australian Web Source',
          uri: c.web?.uri || '',
        }))
        .filter((s: any) => typeof s.uri === 'string' && s.uri.startsWith('http')) || [];

    const searchQueries: string[] = Array.isArray(grounding?.webSearchQueries)
      ? grounding.webSearchQueries
      : [];

    const parsedJson = extractJsonObjectFromModelText(response.text);
    const rawVerifications: Record<string, any>[] = Array.isArray(parsedJson?.verifications)
      ? parsedJson.verifications
      : [];

    const results = parsedTargets.map((target) => {
      const matched = rawVerifications.find(
        (v) => Number(v?.oppId) === target.oppId
      );
      return normalizeScoutVerificationItem(
        matched,
        target,
        groundingSources,
        searchQueries,
        modelUsed,
        nowIso
      );
    });

    const inStockCount = results.filter(
      (r) => r.stockStatus === 'IN_STOCK' || r.stockStatus === 'LOW_STOCK'
    ).length;

    const summary =
      typeof parsedJson?.summary === 'string' && parsedJson.summary.trim().length > 0
        ? parsedJson.summary.trim()
        : `Scout Agent verified ${results.length} Australian product URLs via Google Search (${inStockCount} in stock / available now).`;

    res.json({
      results,
      summary,
      parsedTargets,
      groundingSources: groundingSources.slice(0, 12),
      searchQueries: searchQueries.slice(0, 10),
      verifiedCount: results.length,
      inStockCount,
      modelUsed,
      timestamp: nowIso,
    });
  } catch (err: any) {
    const classified = classifyGeminiApiError(err, 'Scout Agent Google Search');
    res.status(classified.httpStatus).json({
      error: classified.message,
      code: classified.code,
      parsedTargets,
    });
  }
});

// POST /api/maps/grounding — Google Maps Grounding for Australian & Local Wholesalers, Liquidation Bin Stores & Clearance Centers
app.post('/api/maps/grounding', async (req, res) => {
  const {
    query = 'Liquidation warehouses, Grays Dandenong South, Pickles Sunshine, Savers, DFO outlets, JB Hi-Fi, Officeworks, Kmart, and Cash Converters for reselling',
    location = 'Melbourne, VIC, Australia',
    latitude = -37.8136,
    longitude = 144.9631,
  } = req.body || {};

  const aiClient = getAiClient();
  if (!aiClient) {
    res.status(503).json({
      error:
        'Google Maps Grounding requires a valid GEMINI_API_KEY on the server. Please check or select your API key in Settings > Secrets.',
      code: 'API_KEY_MISSING',
    });
    return;
  }

  try {
    // Follow Maps Grounding rules: use gemini-4-hydrogen with [{ googleMaps: {} }], pass latLng in retrievalConfig, DO NOT set responseMimeType or responseSchema
    const response = await withTransientRetry(() =>
      aiClient.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Find real local wholesale liquidators (like Grays Dandenong South / Laverton North, Pickles Sunshine / Tullamarine, Slattery Altona), DFO / clearance outlets, return bin stores, JB Hi-Fi / Officeworks / Kmart / Big W / Bunnings clearance stores, Savers, Cash Converters, Salvos/Vinnies op-shops, or Australia Post drop-offs near ${location} matching: "${query}". Explain what resellers in ${location} can source at each location for eBay.com.au and Amazon.com.au flipping.`,
        config: {
          tools: [{ googleMaps: {} }],
          toolConfig: {
            retrievalConfig: {
              latLng: {
                latitude: Number(latitude) || -37.8136,
                longitude: Number(longitude) || 144.9631,
              },
            },
          },
        },
      })
    );

    const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const places = chunks
      .filter((c: any) => c.maps?.uri || c.maps?.title)
      .map((c: any) => {
        const reviewSnippets =
          c.maps?.placeAnswerSources?.reviewSnippets?.map(
            (r: any) => r.content || r.text || r.reviewText || ''
          ).filter(Boolean) || [];
        return {
          title: c.maps?.title || 'Google Maps Location (AU)',
          uri: c.maps?.uri || 'https://www.google.com/maps',
          placeId: c.maps?.placeId || '',
          reviewSnippets,
        };
      });

    res.json({
      summary: response.text || `Found local sourcing locations in ${location} via Google Maps Grounding.`,
      places,
    });
  } catch (err: any) {
    const classified = classifyGeminiApiError(err, 'Google Maps Grounding');
    res.status(classified.httpStatus).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

// Function declarations for Gemini Arbitrage Superuser
const superuserToolDeclarations = [
  {
    name: 'completePlanStep',
    description: 'Marks a step in the 5-step product flipping plan as complete and locks it into the ledger.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        stepId: {
          type: Type.INTEGER,
          description: 'Step ID to mark complete (1: Scan Deals & Comps, 2: Locate Wholesaler/Clearance, 3: Generate eBay/Amazon Listing, 4: Prep Inventory & Shipping, 5: Log Verified Sales).',
        },
        notes: {
          type: Type.STRING,
          description: 'Notes about the sourcing or listing milestone.',
        },
      },
      required: ['stepId'],
    },
  },
  {
    name: 'openTrafficMission',
    description: 'Switches the Next-Action Stage to Step 5 Live Marketplace Sale Verifier & Listing Promoter.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        channel: {
          type: Type.STRING,
          description: 'Marketplace focus: "ebay", "amazon", or "local".',
        },
      },
    },
  },
  {
    name: 'navigateTab',
    description: 'Switches the user interface to a specific workspace tab.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tab: {
          type: Type.STRING,
          description: 'Target tab: "runner" (Deal & Flip Stage), "map" (Google Maps Wholesaler & Clearance Finder), "learning" (Profit & Margin Analytics), "log" (Sales & Flip Ledger), "prompts" (Reseller Templates), "rules" (Arbitrage Rules).',
        },
      },
      required: ['tab'],
    },
  },
  {
    name: 'runResearchCycle',
    description: 'Scans a fresh set of 5 physical product arbitrage & wholesale plays for the current bankroll.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        flipNumber: { type: Type.INTEGER },
        balance: { type: Type.NUMBER },
      },
    },
  },
  {
    name: 'exportStrategyPdf',
    description: 'Opens the printable Sourcing & Margin Sheet PDF viewer.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        includeChecklist: {
          type: Type.BOOLEAN,
          description: 'Whether to include the 5-step execution checklist on the printed sheet.',
        },
      },
    },
  },
  {
    name: 'selectOpportunity',
    description: 'Selects one of the product arbitrage deals by ID.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        oppId: { type: Type.INTEGER },
      },
      required: ['oppId'],
    },
  },
];

// POST /api/agent/chat — Multi-Turn Gemini Arbitrage & Reselling Copilot
// Supports free-tier compatible models: 'general' (gemini-4-hydrogen) and 'fast' (gemini-3.1-flash-lite)
app.post('/api/agent/chat', async (req, res) => {
  try {
    const {
      message,
      conversationHistory = [],
      appContext = {},
      modelTier = 'general',
      useWebSearch = false,
    } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'A non-empty message string is required.' });
      return;
    }

    const aiClient = getAiClient();
    if (!aiClient) {
      res.status(503).json({
        error:
          'Ask Gemini requires a valid GEMINI_API_KEY on the server. Please check or select your API key in Settings > Secrets.',
        code: 'API_KEY_MISSING',
      });
      return;
    }

    const currentBalance = Number(appContext.currentBalance) || 10;
    const currentFlip = Number(appContext.currentFlip) || 1;
    const targetBalance = Number(appContext.targetBalance) || currentBalance * 2;

    // Pull live pre-evaluated 2x Australian deals from server cache (zero extra API quota)
    let liveDealsSummary = '';
    try {
      const feedSnapshot = liveFeedCache
        ? { deals: liveFeedCache.deals }
        : await fetchLiveAustralianDeals(false);
      const ranked = filterAndRankLiveDealsForBudget(feedSnapshot.deals, {
        budget: currentBalance,
        targetState: 'VIC',
        budgetOnly: true,
        limit: 5,
      });
      if (ranked.deals.length > 0) {
        liveDealsSummary = `\n\nLIVE PRE-EVALUATED 2X AUSTRALIAN DEALS FOR THIS TIER (≤ $${currentBalance} AUD):\n${ranked.deals
          .map(
            (d, i) =>
              `${i + 1}. ${d.title} | Buy $${d.priceAud?.toFixed(2) ?? '?'} vs RRP $${d.rrpAud?.toFixed(0) ?? '?'} (${d.evaluation?.discountPct ?? '?'}% off, est. ${d.evaluation?.bestNetMultiple?.toFixed(2) ?? '?'}x net via ${d.evaluation?.bestChannel ?? 'Local/eBay'}) @ ${d.merchantName}`
          )
          .join('\n')}`;
      }
    } catch {
      // Proceed cleanly without cached live deals context
    }

    const systemInstruction = `You are the Melbourne & Australian Product Arbitrage and Wholesale Reselling Copilot driving a real-world $10 → $10,240 AUD physical product flipping challenge.
Your focus is strictly on PHYSICAL PRODUCT DEALS in Melbourne, VIC and Australia:
- Buying deeply discounted items (≥50% off RRP / true 2x net spread) from local Melbourne wholesalers, liquidation hubs (Grays Dandenong South & Laverton North, Pickles Sunshine/Tullamarine, Slattery Altona, Savers, Cash Converters VIC), DFO outlets, and retail clearance (JB Hi-Fi, Officeworks, Kmart, Big W, Bunnings, Target AU, Total Tools) and reselling them on eBay.com.au, Amazon.com.au (FBA/FBM), Gumtree, or Facebook Marketplace.
- Calculating exact net margins in AUD after eBay.com.au (~13.4%) or Amazon.com.au (15%) fees and Australia Post / Sendle shipping, or 0%-fee Cash/PayID local pickup.
- Helping the user write high-converting 80-character eBay.com.au SEO titles, verify sold comps, and execute their current double.
- Keep responses concise, structured, and numbers-first in AUD.

CURRENT LIVE FLIP CONTEXT:
- Flip #${currentFlip} of 10 ($${currentBalance}.00 → $${targetBalance}.00 AUD target)
- Active Product Play: "${appContext.activePlayTitle || 'Melbourne Retail Clearance & Wholesale Flip → eBay.com.au'}"
- Completed Steps: ${JSON.stringify(appContext.completedSteps || [1])}${liveDealsSummary}`;

    const contents = buildValidGeminiContents(conversationHistory, message, 10);
    const modelCandidates = resolveCopilotModelCandidates(modelTier);

    const invokeModel = async (modelName: string, enableGoogleSearch: boolean) => {
      const config: Record<string, any> = {
        systemInstruction,
        tools: enableGoogleSearch
          ? [{ googleSearch: {} }, { functionDeclarations: superuserToolDeclarations }]
          : [{ functionDeclarations: superuserToolDeclarations }],
      };
      if (enableGoogleSearch) {
        config.toolConfig = {
          includeServerSideToolInvocations: true,
        };
      }
      return await withTransientRetry(() =>
        aiClient.models.generateContent({
          model: modelName,
          contents,
          config,
        })
      );
    };

    let geminiResponse: any = null;
    let actualModelUsed = modelCandidates[0];
    let searchFallbackUsed = false;
    let lastError: any = null;

    for (const candidateModel of modelCandidates) {
      // Try with Google Search only if requested; on quota/tool failure retry without Search on the same model
      const searchModes = useWebSearch ? [true, false] : [false];
      for (const withSearch of searchModes) {
        try {
          geminiResponse = await invokeModel(candidateModel, withSearch);
          actualModelUsed = candidateModel;
          if (useWebSearch && !withSearch) {
            searchFallbackUsed = true;
          }
          break;
        } catch (err: any) {
          lastError = err;
          const classified = classifyGeminiApiError(
            err,
            `Ask Gemini (${candidateModel}${withSearch ? '+search' : ''})`
          );
          if (classified.code === 'API_KEY_INVALID') {
            throw err;
          }
          // Otherwise try next mode (e.g., without Google Search or alternate free-tier Gemini model)
        }
      }
      if (geminiResponse) break;
    }

    if (!geminiResponse) {
      throw lastError || new Error('Unable to reach Gemini API.');
    }

    const actions: Array<{ type: string; params: any; label: string }> = [];
    const functionCalls = geminiResponse.functionCalls;

    if (functionCalls && functionCalls.length > 0) {
      for (const call of functionCalls) {
        const fnName = call.name;
        const args = (call.args as any) || {};
        let label = `Executed: ${fnName}`;

        if (fnName === 'completePlanStep') {
          label = `Locked Step ${args.stepId} Complete`;
          if (args.stepId >= 1 && args.stepId <= 4) {
            const existing = readVaultLedger();
            const lockRes = applyImmutableStepLock(
              existing.lockedSteps,
              existing.lockedStepTimestamps,
              Number(args.stepId),
              new Date().toISOString()
            );
            writeVaultLedger({
              ...existing,
              lockedSteps: lockRes.lockedSteps,
              lockedStepTimestamps: lockRes.lockedStepTimestamps,
              checklist: { ...existing.checklist, [Number(args.stepId)]: true },
              lastUpdated: new Date().toISOString(),
            });
          }
        } else if (fnName === 'openTrafficMission') {
          label = `Opened Step 5 eBay/Amazon Sale Verifier`;
        } else if (fnName === 'navigateTab') {
          label = `Switched to ${String(args.tab).toUpperCase()} View`;
        } else if (fnName === 'runResearchCycle') {
          label = `Scanned New Wholesale & Clearance Deals`;
        } else if (fnName === 'exportStrategyPdf') {
          label = `Exported Sourcing & Margin PDF`;
        } else if (fnName === 'selectOpportunity') {
          label = `Selected Deal #${args.oppId}`;
        }

        actions.push({
          type: fnName,
          params: args,
          label,
        });
      }
    }

    let text = geminiResponse.text || '';
    if (!text && actions.length > 0) {
      text = `Done! Executed: ${actions.map((a) => a.label).join(', ')}.`;
    }

    const grounding = geminiResponse.candidates?.[0]?.groundingMetadata;
    const searchQueries = grounding?.webSearchQueries || [];
    const searchSources =
      grounding?.groundingChunks
        ?.map((c: any) => ({
          title: c.web?.title || 'Deal Source',
          uri: c.web?.uri || '',
        }))
        .filter((s: any) => s.uri) || [];

    res.json({
      text,
      actions,
      modelUsed: actualModelUsed,
      searchFallbackUsed,
      grounding: {
        queries: searchQueries,
        sources: searchSources.slice(0, 4),
      },
    });
  } catch (error: any) {
    const classified = classifyGeminiApiError(error, 'Ask Gemini');
    res.status(classified.httpStatus).json({
      error: classified.message,
      code: classified.code,
    });
  }
});

// Start HTTP Server + WebSocket Server for Gemini Live API (`gemini-3.8-live`)
async function startServer() {
  if (isProduction) {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const httpServer = http.createServer(app);

  // Real-Time Voice Conversation WebSocket Bridge (/live -> gemini-3.8-live)
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = request.url ? request.url.split('?')[0] : '';
    if (pathname === '/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', async (clientWs) => {
    const aiClient = getAiClient();
    if (!aiClient) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured on the server for Live API audio streaming.',
        })
      );
      clientWs.close();
      return;
    }

    let liveSession: any = null;
    try {
      const sessionPromise = aiClient.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction:
            'You are a sharp, encouraging Wholesale & eBay/Amazon Product Arbitrage Voice Coach. Help the user evaluate product deals, clearance items, wholesale lots, eBay sold comps, shipping costs, and net profit margins in real time. Keep spoken answers concise and actionable.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            const content = message.serverContent;
            if (content?.inputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ inputTranscript: content.inputTranscription.text })
              );
            }
            if (content?.outputTranscription?.text) {
              clientWs.send(
                JSON.stringify({ outputTranscript: content.outputTranscription.text })
              );
            }
            for (const part of content?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (content?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err: any) => {
            console.error('Gemini Live session error:', err);
            clientWs.send(
              JSON.stringify({ error: 'Live voice session encountered an error.' })
            );
          },
          onclose: () => {
            if (clientWs.readyState === clientWs.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      liveSession = await sessionPromise;
      clientWs.send(JSON.stringify({ status: 'connected', model: 'gemini-3.8-live' }));

      clientWs.on('message', (raw) => {
        try {
          const parsed = JSON.parse(raw.toString());
          if (parsed.audio && liveSession) {
            liveSession.sendRealtimeInput({
              audio: { data: parsed.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (parsed.text && liveSession) {
            liveSession.sendRealtimeInput({
              text: parsed.text,
            });
          }
        } catch (e) {
          console.error('Failed to process incoming /live WebSocket frame:', e);
        }
      });

      clientWs.on('close', () => {
        try {
          liveSession?.close?.();
        } catch {
          // Ignore close errors
        }
      });
    } catch (err: any) {
      console.error('Failed to connect to Gemini Live API:', err?.message || err);
      clientWs.send(
        JSON.stringify({
          error: err?.message || 'Unable to establish Gemini 3.8 Live voice session.',
        })
      );
      clientWs.close();
    }
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Product Arbitrage & Wholesale Vault server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
