export interface AgentDef {
  id: 'strategist' | 'scout' | 'analyst' | 'chronicle';
  name: string;
  role: string;
  model: string;
  badge: string;
  color: string;
  summary: string;
  soulExcerpt: string;
  allowedTools: string[];
  deniedTools: string[];
  hermesModel?: string;
  hermesLoop?: string;
}

export interface HermesExecutionTrace {
  id: string;
  agentId: 'strategist' | 'scout' | 'analyst' | 'chronicle';
  step: number;
  thought: string;
  action: string;
  observation: string;
  timestamp: string;
}

export interface HermesStateCheckpoint {
  flipNumber: number;
  balanceBefore: number;
  balanceAfter: number | null;
  playTitle: string;
  result: 'SUCCESS' | 'FAIL' | 'PENDING';
  checkpointHash: string;
  syncedToDb: boolean;
  dbPath: string; // e.g. ~/.hermes/state.db
}

export type ScoutStockStatus =
  | 'IN_STOCK'
  | 'LOW_STOCK'
  | 'OUT_OF_STOCK'
  | 'CHECK_STORE'
  | 'UNKNOWN';

export type ScoutLinkHealth = 'VERIFIED' | 'REDIRECTED' | 'UPDATED' | 'NEEDS_CHECK';

export interface ScoutGroundingSource {
  title: string;
  uri: string;
}

export interface ScoutParsedUrlTarget {
  oppId: number;
  title: string;
  exactProductSku: string;
  buyUrl: string;
  sellCompUrl: string;
  retailerDomain: string;
  retailerName: string;
  expectedUnitBuyPrice: number;
  expectedUnitSellPrice: number;
  extractedUrls: string[];
}

export interface ScoutVerificationResult {
  oppId: number;
  verifiedAt: string;
  retailerDomain: string;
  retailerName: string;
  stockStatus: ScoutStockStatus;
  linkHealth: ScoutLinkHealth;
  liveBuyPriceAud: number | null;
  liveSellCompAud: number | null;
  priceDeltaPct: number | null;
  verifiedBuyUrl: string;
  verifiedSellCompUrl: string;
  accurateDescription: string;
  stockNotes: string;
  groundingSources: ScoutGroundingSource[];
  searchQueries: string[];
  modelUsed: string;
}

export interface ScoutRunSummary {
  flipNumber: number;
  location: string;
  parsedUrlCount: number;
  verifiedCount: number;
  inStockCount: number;
  summary: string;
  modelUsed: string;
  timestamp: string;
  groundingSources: ScoutGroundingSource[];
  searchQueries: string[];
}

export type ListingOrigin = 'LIVE_FEED' | 'PLAYBOOK_IDEA';

export type ScoutSourcePlatform = 'retail' | 'reddit' | 'marketplace' | 'ai_scout';

export type ScoutLeadKind = 'DEAL_2X' | 'OPPORTUNITY_LEAD';

export interface ScoutAgentStatus {
  id: string;
  name: string;
  platform: ScoutSourcePlatform;
  targets: string[];
  status: 'ACTIVE' | 'LIMITED' | 'READY';
  scannedCount: number;
  qualifiedCount: number;
  leadsCount: number;
  lastScannedAt: string;
}

export interface MarketplaceBoloLead {
  id: string;
  title: string;
  sourceBadge: string;
  sourcePlatform: ScoutSourcePlatform;
  buyUrl: string;
  discussionUrl: string;
  sellCompUrl: string;
  priceAud: number | null;
  rrpAud: number | null;
  score: number;
  commentCount: number;
  postedAt: string;
  snippet: string;
  signalReason: string;
  category: string;
  locationTag?: string;
}

export type DoublingVerdict =
  | 'QUALIFIED_2X'
  | 'NEAR_2X'
  | 'REJECTED_SMALL_DISCOUNT'
  | 'REJECTED_NO_PROOF'
  | 'REJECTED_UNFLIPPABLE';

export interface DealDoublingEvaluation {
  verdict: DoublingVerdict;
  passed: boolean;
  buyPriceAud: number | null;
  referenceRetailAud: number | null;
  discountPct: number | null;
  estimatedResaleAud: number | null;
  ebayNetPayoutAud: number | null;
  ebayNetMultiple: number | null;
  localNetPayoutAud: number | null;
  localNetMultiple: number | null;
  bestNetMultiple: number | null;
  bestChannel: string;
  reason: string;
}

export interface RejectedDealSummary {
  id: string;
  title: string;
  merchantName: string;
  priceAud: number | null;
  rrpAud: number | null;
  discountPct: number | null;
  verdict: DoublingVerdict;
  reason: string;
}

export interface LiveDealFeedMeta {
  dealId: string;
  merchantName: string;
  merchantDomain: string;
  sourceName: string;
  sourcePlatform?: ScoutSourcePlatform;
  sourceBadge?: string;
  sourceDealUrl: string;
  postedAt: string;
  fetchedAt: string;
  votesPos: number;
  votesNeg: number;
  commentCount: number;
  deliveryInfo: string;
  rrpAud: number | null;
  priceAud: number | null;
  stateTags: string[];
  vicEligible: boolean;
  fitsBudget: boolean;
  matchesBudgetBand: boolean;
  isUpcoming: boolean;
  evaluation?: DealDoublingEvaluation;
}

export interface LiveAustralianDeal {
  id: string;
  title: string;
  merchantName: string;
  merchantDomain: string;
  sourcePlatform?: ScoutSourcePlatform;
  sourceBadge?: string;
  leadKind?: ScoutLeadKind;
  buyUrl: string;
  sourceDealUrl: string;
  sellCompUrl: string;
  priceAud: number | null;
  rrpAud: number | null;
  deliveryInfo: string;
  stateTags: string[];
  category: string;
  snippet: string;
  postedAt: string;
  fetchedAt: string;
  votesPos: number;
  votesNeg: number;
  commentCount: number;
  isExpired: boolean;
  isUpcoming: boolean;
  isPhysicalProduct: boolean;
  vicEligible: boolean;
  fitsBudget: boolean;
  matchesBudgetBand?: boolean;
  evaluation?: DealDoublingEvaluation;
}

export interface LiveDealFeedResponse {
  deals: LiveAustralianDeal[];
  totalFetched: number;
  evaluatedCount?: number;
  qualifiedCount?: number;
  rejectedCount?: number;
  rejectedSample?: RejectedDealSummary[];
  withinBudgetCount: number;
  inBandCount?: number;
  budget?: number;
  bandMinAud?: number;
  bandMaxAud?: number;
  bandLabel?: string;
  fetchedAt: string;
  sources: string[];
  sourcePlatformFilter?: string;
  sourceBreakdown?: {
    retail: number;
    reddit: number;
    marketplace: number;
    ai_scout: number;
  };
  scoutStatuses?: ScoutAgentStatus[];
  redditLeads?: MarketplaceBoloLead[];
  marketplaceLeads?: MarketplaceBoloLead[];
  cacheHit: boolean;
}

export interface Opportunity {
  id: number;
  title: string;
  category: string;
  what: string;
  how: string[];
  expectedReturn: string;
  timeline: string;
  source: string;
  whyNow: string;
  risk: string;
  capitalRequired: number;
  exactProductSku?: string;
  realWorldTask?: string;
  buyUrl?: string;
  buyLinkLabel?: string;
  sellCompUrl?: string;
  sellCompLabel?: string;
  unitBuyPrice?: number;
  unitSellPrice?: number;
  unitsNeeded?: number;
  listingOrigin?: ListingOrigin;
  liveFeedMeta?: LiveDealFeedMeta;
  scoutVerification?: ScoutVerificationResult;
  learningFeedback?: {
    multiplier: number;
    ruleTag: string;
    rationale: string;
  };
}

export interface RiskScore {
  oppId: number;
  doublePct: number; // 0-100
  speed: number;     // 0-100
  lossRisk: number;  // 0-100 (lower is better)
  effort: 'L' | 'M' | 'H';
  ethics: 'OK' | 'FLAG';
  verdict: 'GO' | 'CAUTION' | 'NO';
  rationale?: string;
  learnedAdjustment?: string;
}

export interface LearnedRule {
  id: string;
  category: string;
  rule: string;
  sourceFlip: number;
  outcome: 'SUCCESS' | 'FAIL' | 'HEURISTIC';
  impact: 'BOOST' | 'PENALIZE' | 'STRICT_EXIT' | 'SPEED_FILTER';
  weightAdjustment: number;
  timestamp: string;
}

export interface CategoryPerformance {
  category: string;
  attempts: number;
  successes: number;
  fails: number;
  winRate: number;
  avgHours: number;
  weight: number; // baseline 1.0
  status: 'PREFERRED' | 'NEUTRAL' | 'CAUTION' | 'RESTRICTED';
  keyTakeaway: string;
}

export interface LearningLoopState {
  totalFlips: number;
  successCount: number;
  failCount: number;
  overallWinRate: number;
  learnedRules: LearnedRule[];
  categoryPerformance: Record<string, CategoryPerformance>;
  accumulatedAlpha: number;
  policyRecommendations: string[];
  avoidPatterns: string[];
  recommendedArchetype: string;
  lastRetrained: string;
}

export interface ExecutionPlan {
  selectedOppId: number;
  rationale: string;
  steps: { id: number; title: string; time: string; details: string; done?: boolean }[];
  exitCriteria: string;
  fallbackPlay: string;
  contentHook: string;
}

export interface ChronicleContent {
  tiktok: {
    hook: string;
    setup: string;
    reveal: string;
    result: string;
    cta: string;
    onScreenText: string;
  };
  xStandalone: string;
  xThreadReply: string;
  scoreboard: string;
  hashtags: string[];
}

export interface FlipLogEntry {
  flipNumber: number;
  day: number;
  balanceBefore: number;
  balanceAfter: number | null;
  targetBalance: number;
  playTitle: string;
  playCategory: string;
  result: 'SUCCESS' | 'FAIL' | 'PENDING';
  timeTakenHours?: number;
  contentPosted: boolean;
  notes: string;
  fullPlan?: string;
  hermesStateHash?: string;
}

export interface PromptItem {
  id: string;
  number: string;
  category: 'Business Strategy' | 'Marketing Copy' | 'Content Creation' | 'Product Development' | 'Operations';
  title: string;
  prompt: string;
}

export interface ChallengeLadderStep {
  flip: number;
  day: number;
  startBalance: number;
  targetBalance: number;
  zone: string;
  description: string;
}

export interface VerifiedSaleRecord {
  sale_id: string;
  flipNumber: number;
  timestamp: string;
  amount: number;
  source: 'gumroad' | 'stripe';
  productTitle: string;
  buyerEmailMask: string;
  verified: boolean;
  signatureHash: string;
}

export interface VaultLedgerState {
  version: string;
  currentBalance: number;
  currentFlip: number;
  lockedSteps: Record<number, boolean>;
  lockedStepTimestamps: Record<number, string>;
  checklist: Record<number, boolean>;
  salesCount: number;
  verifiedSales: VerifiedSaleRecord[];
  flipLog: FlipLogEntry[];
  lastUpdated: string;
}

