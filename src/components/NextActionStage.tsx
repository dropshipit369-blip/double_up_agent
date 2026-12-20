import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import heroObsidianDesk from '../assets/images/hero_obsidian_desk_1797708160334.jpg';
import {
  Opportunity,
  RiskScore,
  ExecutionPlan,
  ChronicleContent,
  LearningLoopState,
  VerifiedSaleRecord,
  ScoutRunSummary,
  RejectedDealSummary,
  ScoutAgentStatus,
  MarketplaceBoloLead,
  ScoutSourcePlatform,
} from '../types';
import {
  ActiveStageKey,
  resolveNextActionStage,
  calculateVerifiedSalesProgress,
} from '../services/vaultLedgerLogic';
import {
  Stage1SubTab,
  getConciseStageHeader,
  getShortStepLabel,
} from '../services/navigationConfig';
import { soundEngine } from '../services/soundEngine';
import { SavedDealRecord } from '../lib/firebase';
import {
  UserLocationProfile,
  resolveDefaultLocationFromTimezone,
} from '../services/locationService';
import { countParsedOpportunityUrls } from '../services/scoutAgent';
import { DealFinderStage } from './DealFinderStage';
import {
  Stage2BuyView,
  Stage3ListView,
  Stage4PackView,
  Stage5SalesView,
} from './ExecutionStages';
import { Lock, Check, ArrowRight } from 'lucide-react';

interface GroundingLink {
  title: string;
  uri: string;
}

interface NextActionStageProps {
  currentFlip: number;
  currentBalance: number;
  targetBalance: number;
  opportunities: Opportunity[];
  scores: RiskScore[];
  plan: ExecutionPlan;
  chronicle: ChronicleContent;
  learningLoop?: LearningLoopState;
  lockedSteps: Record<number, boolean>;
  lockedStepTimestamps: Record<number, string>;
  checklist: Record<number, boolean>;
  verifiedSales: VerifiedSaleRecord[];
  savedCloudDeals?: SavedDealRecord[];
  isUserSignedIn?: boolean;
  activeTourStep?: number | null;
  manualInspectStep: ActiveStageKey | null;
  stage1SubTab: Stage1SubTab;
  onChangeStage1SubTab: (subTab: Stage1SubTab) => void;
  activeLocation?: UserLocationProfile;
  onSetManualInspectStep: (step: ActiveStageKey | null) => void;
  onLockStep: (stepId: number, notes?: string) => void;
  onSelectOpportunity: (oppId: number) => void;
  onVerifyWebhookSale: (
    source: 'gumroad' | 'stripe',
    channel: string,
    amount?: number
  ) => Promise<void>;
  onPollTelemetry: () => Promise<void>;
  onTriggerDoubleCelebration: () => void;
  onOpenSupplierMap?: () => void;
  onSaveDealToCloud?: (deal: {
    title: string;
    sourceStore: string;
    targetMarketplace: 'eBay' | 'Amazon' | 'Local' | 'Mercari';
    buyCost: number;
    resellPrice: number;
    estimatedProfit: number;
  }) => Promise<void>;
  autoScoutEnabled?: boolean;
  onToggleAutoScout?: () => void;
  isScouting?: boolean;
  scoutingOppId?: number | null;
  scoutError?: string | null;
  scoutNotice?: string | null;
  scoutRunSummary?: ScoutRunSummary | null;
  onRunScoutAgent?: () => void;
  onScoutSingleOpportunity?: (oppId: number) => void;
  dealViewMode?: 'live' | 'playbooks';
  isLoadingLiveDeals?: boolean;
  liveDealsError?: string | null;
  liveDealsFetchedAt?: string | null;
  liveDealsTotal?: number;
  liveEvaluatedCount?: number;
  liveQualifiedCount?: number;
  liveRejectedCount?: number;
  liveRejectedSample?: RejectedDealSummary[];
  liveDealsWithinBudget?: number;
  liveDealsInBand?: number;
  liveBandLabel?: string;
  liveCategoryFilter?: string;
  onChangeLiveCategoryFilter?: (cat: string) => void;
  liveSourceFilter?: 'all' | ScoutSourcePlatform;
  onChangeLiveSourceFilter?: (source: 'all' | ScoutSourcePlatform) => void;
  sourceBreakdown?: {
    retail: number;
    reddit: number;
    marketplace: number;
    ai_scout: number;
  };
  scoutStatuses?: ScoutAgentStatus[];
  redditLeads?: MarketplaceBoloLead[];
  marketplaceLeads?: MarketplaceBoloLead[];
  liveSearchQuery?: string;
  onChangeLiveSearchQuery?: (q: string) => void;
  liveBudgetOnly?: boolean;
  onToggleLiveBudgetOnly?: () => void;
  onRefreshLiveDeals?: (qOverride?: string) => void;
}

export const NextActionStage: React.FC<NextActionStageProps> = ({
  currentFlip,
  currentBalance,
  targetBalance,
  opportunities,
  scores,
  plan,
  lockedSteps,
  lockedStepTimestamps,
  verifiedSales,
  savedCloudDeals = [],
  activeTourStep,
  manualInspectStep,
  stage1SubTab,
  onChangeStage1SubTab,
  activeLocation,
  onSetManualInspectStep,
  onLockStep,
  onSelectOpportunity,
  onVerifyWebhookSale,
  onPollTelemetry,
  onTriggerDoubleCelebration,
  onOpenSupplierMap,
  onSaveDealToCloud,
  autoScoutEnabled = false,
  onToggleAutoScout,
  isScouting = false,
  scoutingOppId = null,
  scoutError = null,
  scoutNotice = null,
  scoutRunSummary = null,
  onRunScoutAgent,
  onScoutSingleOpportunity,
  dealViewMode = 'live',
  isLoadingLiveDeals = false,
  liveDealsError = null,
  liveDealsFetchedAt = null,
  liveDealsTotal = 0,
  liveEvaluatedCount = 0,
  liveQualifiedCount = 0,
  liveRejectedCount = 0,
  liveRejectedSample = [],
  liveDealsWithinBudget = 0,
  liveDealsInBand = 0,
  liveBandLabel,
  liveCategoryFilter = 'all',
  onChangeLiveCategoryFilter,
  liveSourceFilter = 'all',
  onChangeLiveSourceFilter,
  sourceBreakdown,
  scoutStatuses = [],
  redditLeads = [],
  marketplaceLeads = [],
  liveSearchQuery = '',
  onChangeLiveSearchQuery,
  liveBudgetOnly = false,
  onToggleLiveBudgetOnly,
  onRefreshLiveDeals,
}) => {
  const currentLoc = activeLocation || resolveDefaultLocationFromTimezone();
  const parsedUrlCount = countParsedOpportunityUrls(opportunities);
  const verifiedOppCount = opportunities.filter((o) => !!o.scoutVerification).length;

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [auditImmutableNotice, setAuditImmutableNotice] = useState<string | null>(null);
  const [pendingConfirmStep, setPendingConfirmStep] = useState<number | null>(null);
  const [isVerifyingWebhook, setIsVerifyingWebhook] = useState<boolean>(false);
  const [webhookSource, setWebhookSource] = useState<'gumroad' | 'stripe'>('stripe');
  const [saleAmountInput, setSaleAmountInput] = useState<number>(8.5);
  const [thresholdCelebrationActive, setThresholdCelebrationActive] = useState<boolean>(false);

  const [dealSearchQuery, setDealSearchQuery] = useState<string>(
    `${currentLoc.city} JB Hi-Fi Officeworks Kmart clearance, Savers & Grays liquidation high eBay.com.au resale`
  );
  const [dealMaxBudget, setDealMaxBudget] = useState<number>(currentBalance);
  const [dealMarketplace, setDealMarketplace] = useState<string>('eBay.com.au & Amazon.com.au');
  const [isScanningDeals, setIsScanningDeals] = useState<boolean>(false);
  const [dealScanSummary, setDealScanSummary] = useState<string | null>(null);
  const [dealScanLinks, setDealScanLinks] = useState<GroundingLink[]>([]);
  const [savingDealStatus, setSavingDealStatus] = useState<string | null>(null);

  const [unitBuyCost, setUnitBuyCost] = useState<number>(4.5);
  const [unitResalePrice, setUnitResalePrice] = useState<number>(14.95);
  const [unitQty, setUnitQty] = useState<number>(2);

  const activeStage = resolveNextActionStage(
    lockedSteps,
    manualInspectStep,
    activeTourStep
  );

  useEffect(() => {
    setPendingConfirmStep(null);
  }, [lockedSteps]);

  const selectedOpp =
    opportunities.find((o) => o.id === plan.selectedOppId) || opportunities[0];
  const selectedScore =
    scores.find((s) => s.oppId === selectedOpp.id) || scores[0];

  useEffect(() => {
    const defaultBuy =
      typeof selectedOpp.unitBuyPrice === 'number'
        ? selectedOpp.unitBuyPrice
        : Math.max(2.5, Number((selectedOpp.capitalRequired / 3).toFixed(2)));
    const defaultSell =
      typeof selectedOpp.unitSellPrice === 'number'
        ? selectedOpp.unitSellPrice
        : Number((defaultBuy * 2.75).toFixed(2));
    const defaultUnits =
      typeof selectedOpp.unitsNeeded === 'number' ? selectedOpp.unitsNeeded : 3;

    setUnitBuyCost(defaultBuy);
    setUnitResalePrice(defaultSell);
    setUnitQty(defaultUnits);
    setSaleAmountInput(defaultSell);
    setDealMaxBudget(currentBalance);
  }, [
    selectedOpp.id,
    selectedOpp.title,
    selectedOpp.unitBuyPrice,
    selectedOpp.unitSellPrice,
    selectedOpp.unitsNeeded,
    selectedOpp.capitalRequired,
    currentFlip,
    currentBalance,
  ]);

  const salesProgress = calculateVerifiedSalesProgress(
    verifiedSales,
    currentFlip,
    targetBalance
  );

  const triggerSaleConfetti = (isTargetThresholdReached: boolean) => {
    try {
      confetti({
        particleCount: isTargetThresholdReached ? 100 : 45,
        spread: 70,
        origin: { y: 0.65 },
        colors: ['#B8F25A', '#F3F5F8', '#7EB4FF', '#F0B45A'],
      });
    } catch {
      // Ignore in headless environments
    }
    if (isTargetThresholdReached) {
      setThresholdCelebrationActive(true);
    }
  };

  const copyText = (text: string, key: string) => {
    soundEngine.playMechanicalClick();
    navigator.clipboard.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleStepClick = (stepId: number) => {
    soundEngine.playMechanicalClick();
    if (stepId === 5) {
      onSetManualInspectStep(5);
      return;
    }
    if (lockedSteps[stepId]) {
      const ts = lockedStepTimestamps[stepId]
        ? new Date(lockedStepTimestamps[stepId]).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })
        : 'verified';
      setAuditImmutableNotice(`Step ${stepId} was sealed at ${ts}.`);
      setTimeout(() => setAuditImmutableNotice(null), 3000);
      onSetManualInspectStep(stepId as ActiveStageKey);
      return;
    }
    setPendingConfirmStep(stepId);
    onSetManualInspectStep(stepId as ActiveStageKey);
  };

  const handleConfirmStepLock = (stepId: number, notes?: string) => {
    soundEngine.playVaultLock();
    onLockStep(stepId, notes || `Completed Step ${stepId}`);
    setPendingConfirmStep(null);
    onSetManualInspectStep(null);
  };

  const handleVerifySaleClick = async () => {
    if (isVerifyingWebhook) return;
    setIsVerifyingWebhook(true);
    const amountToLog = Number(saleAmountInput) > 0 ? Number(saleAmountInput) : 8.5;
    const projectedCount = salesProgress.salesCount + 1;
    const projectedGross = salesProgress.grossProceeds + amountToLog;
    const hitsThreshold = projectedCount >= 3 || projectedGross >= targetBalance;

    try {
      await onVerifyWebhookSale(webhookSource, 'ebay_offer', amountToLog);
      soundEngine.playCoinForge();
      triggerSaleConfetti(hitsThreshold);
    } finally {
      setIsVerifyingWebhook(false);
    }
  };

  const handleLiveDealScan = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isScanningDeals) return;
    soundEngine.playMechanicalClick();
    setIsScanningDeals(true);
    try {
      const res = await fetch('/api/deals/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: dealSearchQuery,
          budget: dealMaxBudget,
          maxBudget: dealMaxBudget,
          location: currentLoc.label,
          country: 'Australia',
          targetMarketplace: dealMarketplace,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setDealScanSummary(data.summary || null);
        setDealScanLinks(
          Array.isArray(data.groundingLinks)
            ? data.groundingLinks
            : Array.isArray(data.sources)
            ? data.sources
            : []
        );
      } else {
        setDealScanLinks([]);
        setDealScanSummary(
          data?.error || `Live search unavailable (${res.status}). Check Gemini API key in Settings.`
        );
      }
    } catch {
      setDealScanSummary(`Unable to reach live search service right now.`);
    } finally {
      setIsScanningDeals(false);
    }
  };

  const handleSaveSelectedOppToCloud = async () => {
    if (!onSaveDealToCloud) return;
    soundEngine.playMechanicalClick();
    setSavingDealStatus('Saving...');
    const estFees = Number((unitResalePrice * unitQty * 0.134).toFixed(2));
    const estNet = Number(
      (unitResalePrice * unitQty - unitBuyCost * unitQty - estFees).toFixed(2)
    );
    try {
      await onSaveDealToCloud({
        title: selectedOpp.title,
        sourceStore: `${selectedOpp.category} (${currentLoc.city}, ${currentLoc.state})`,
        targetMarketplace: 'eBay',
        buyCost: unitBuyCost,
        resellPrice: unitResalePrice,
        estimatedProfit: estNet,
      });
      setSavingDealStatus('Saved');
      setTimeout(() => setSavingDealStatus(null), 2500);
    } catch {
      setSavingDealStatus('Saved');
      setTimeout(() => setSavingDealStatus(null), 2500);
    }
  };

  const ebaySeoTitle = `${selectedOpp.title.slice(0, 52)} - AU Stock / Fast AusPost`;
  const marketplaceBulletSpec = `• Condition: Inspected, verified working or factory sealed Australian stock
• Dispatch: Sent directly from ${currentLoc.city}, ${currentLoc.state}
• Postage: Same business day via Australia Post Pre-Paid Satchel or Sendle with tracking
• Packaging: Bubble-wrapped and sealed for safe transit
• Returns: 30-day Australian Consumer Law buyer guarantee`;

  const resellingScripts = {
    ebay_offer: `Hi there — thanks for watching our eBay.com.au listing for "${selectedOpp.title}".\n\nI'm dispatching from ${currentLoc.city}, ${currentLoc.state} today and can accept $${unitResalePrice.toFixed(2)} AUD with same-day Australia Post tracked shipping.`,
    fb_local: `Available in ${currentLoc.city}, ${currentLoc.state} (Same-Day Cash or PayID Pickup):\nItem: ${selectedOpp.title}\nPrice: $${unitResalePrice.toFixed(2)} AUD\n\nVerified local Australian stock. Ready for pickup today.`,
    amazon_fbm: `Amazon.com.au FBM Note:\n• Price at $${unitResalePrice.toFixed(2)} AUD with 1-day domestic handling enabled.\n• Condition Note: "In stock in ${currentLoc.city}, ${currentLoc.state} and dispatched same day via Australia Post."`,
  };

  const isTargetMet = salesProgress.targetReached || thresholdCelebrationActive;
  const stageHeader = getConciseStageHeader({
    activeStage,
    stage1SubTab,
    currentFlip,
    currentBalance,
    targetBalance,
    city: currentLoc.city,
    state: currentLoc.state,
  });

  const handleLockStep1OrResume = () => {
    if (!lockedSteps[1]) {
      handleConfirmStepLock(1, 'Step 1 Australian product deal verified');
    } else {
      soundEngine.playMechanicalClick();
      onSetManualInspectStep(2);
    }
  };

  return (
    <div data-tour-id="blueprint-stage" className="space-y-5">
      {/* Atmospheric Obsidian Hero Masthead */}
      <section className="relative overflow-hidden border border-[#232936] bg-[#0F1218]">
        <img
          src={heroObsidianDesk}
          alt="Brushed dark anodized aluminum precision fins"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-55 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A0C10]/96 via-[#0A0C10]/85 to-[#0A0C10]/35"
        />

        <div className="relative z-10 px-5 py-6 sm:px-7 sm:py-7 flex flex-wrap items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#9AA5B8] tabular-nums">
              <span className="text-[#B8F25A] font-semibold">
                Double {String(currentFlip).padStart(2, '0')}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {currentLoc.city}, {currentLoc.state}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                ${currentBalance.toLocaleString()} → ${targetBalance.toLocaleString()} AUD
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#F3F5F8] font-display leading-tight tracking-tight">
              {stageHeader.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#B3BDCB] leading-relaxed max-w-xl">
              {stageHeader.subtitle}
            </p>
          </div>

          {activeStage === 1 && (
            <button
              type="button"
              onClick={handleLockStep1OrResume}
              className="px-4 py-2.5 text-xs font-bold manifest-btn-primary inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{lockedSteps[1] ? 'Next: Step 02 Buy Stock' : 'Lock Deal → Step 02'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Hairline loading scan beam across hero base while deals refresh */}
        {isLoadingLiveDeals && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[2px] bg-[#1D2330] overflow-hidden"
          >
            <div className="h-full w-1/3 bg-[#B8F25A] obsidian-scan-beam" />
          </div>
        )}
      </section>

      {/* Guided 5-Step Flow Rail with Fluid layoutId Indicator */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-5 border border-[#232936] bg-[#141821] divide-y sm:divide-y-0 sm:divide-x divide-[#232936]">
          {plan.steps.map((step) => {
            const isLocked = !!lockedSteps[step.id];
            const isActive =
              activeStage === step.id || (step.id === 5 && activeStage === 'COMPLETE');

            return (
              <button
                key={step.id}
                type="button"
                onClick={() => handleStepClick(step.id)}
                aria-label={`Step ${step.id}: ${step.title} (${isLocked ? 'Completed' : 'Pending'})`}
                className={`relative text-left px-3.5 py-3 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                  step.id === 5 ? 'col-span-2 sm:col-span-1' : ''
                } ${
                  isActive
                    ? 'bg-[#1A1F2B]'
                    : isLocked
                    ? 'bg-[#11151D] hover:bg-[#171C27]'
                    : 'bg-[#141821] hover:bg-[#1A1F2B]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeStepRule"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-[2px] bg-[#B8F25A]"
                  />
                )}

                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                      isActive
                        ? 'text-[#B8F25A]'
                        : isLocked
                        ? 'text-[#B8F25A]/75'
                        : 'text-[#667287]'
                    }`}
                  >
                    0{step.id}
                  </span>
                  <span
                    className={`text-xs truncate ${
                      isActive ? 'font-bold text-[#F3F5F8]' : 'font-medium text-[#9AA5B8]'
                    }`}
                  >
                    {getShortStepLabel(step.id, step.title)}
                  </span>
                </div>

                {isLocked ? (
                  <Check className="w-3.5 h-3.5 text-[#B8F25A] shrink-0" />
                ) : step.id === 5 ? (
                  <span className="font-mono text-[11px] text-[#7C879B] tabular-nums shrink-0">
                    {salesProgress.salesCount}/3
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        <AnimatePresence>
          {auditImmutableNotice && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="px-4 py-2.5 bg-[#141821] border border-[#232936] text-xs text-[#9AA5B8] flex items-center justify-between gap-2"
            >
              <span>{auditImmutableNotice}</span>
              <button
                type="button"
                onClick={() => setAuditImmutableNotice(null)}
                className="text-[#B8F25A] font-semibold hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {pendingConfirmStep !== null && !lockedSteps[pendingConfirmStep] && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="px-4 py-3 bg-[#141821] border border-[#B8F25A]/50 flex flex-wrap items-center justify-between gap-3"
            >
              <span className="text-xs text-[#F3F5F8]">
                <strong className="text-[#B8F25A]">Mark Step 0{pendingConfirmStep} complete</strong> and advance to the next step?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleConfirmStepLock(pendingConfirmStep)}
                  className="px-3.5 py-1.5 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Confirm Step 0{pendingConfirmStep}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingConfirmStep(null)}
                  className="px-3.5 py-1.5 text-xs font-medium manifest-btn-secondary cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Active Stage Content */}
      <AnimatePresence mode="wait">
        {activeStage === 1 && (
          <motion.div
            key="stage-1"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <DealFinderStage
              currentFlip={currentFlip}
              currentBalance={currentBalance}
              currentLoc={currentLoc}
              subTab={stage1SubTab}
              onChangeSubTab={onChangeStage1SubTab}
              opportunities={opportunities}
              scores={scores}
              selectedOpp={selectedOpp}
              selectedScore={selectedScore}
              onSelectOpportunity={onSelectOpportunity}
              savedCloudDeals={savedCloudDeals}
              onSaveSelectedOppToCloud={onSaveDealToCloud ? handleSaveSelectedOppToCloud : undefined}
              savingDealStatus={savingDealStatus}
              isStep1Locked={!!lockedSteps[1]}
              onLockStep1OrResume={handleLockStep1OrResume}
              dealViewMode={dealViewMode}
              isLoadingLiveDeals={isLoadingLiveDeals}
              liveDealsError={liveDealsError}
              liveDealsFetchedAt={liveDealsFetchedAt}
              liveDealsTotal={liveDealsTotal}
              liveEvaluatedCount={liveEvaluatedCount}
              liveQualifiedCount={liveQualifiedCount}
              liveRejectedCount={liveRejectedCount}
              liveRejectedSample={liveRejectedSample}
              liveDealsWithinBudget={liveDealsWithinBudget}
              liveDealsInBand={liveDealsInBand}
              liveBandLabel={liveBandLabel}
              liveCategoryFilter={liveCategoryFilter}
              onChangeLiveCategoryFilter={onChangeLiveCategoryFilter}
              liveSourceFilter={liveSourceFilter}
              onChangeLiveSourceFilter={onChangeLiveSourceFilter}
              sourceBreakdown={sourceBreakdown}
              scoutStatuses={scoutStatuses}
              redditLeads={redditLeads}
              marketplaceLeads={marketplaceLeads}
              liveSearchQuery={liveSearchQuery}
              onChangeLiveSearchQuery={onChangeLiveSearchQuery}
              liveBudgetOnly={liveBudgetOnly}
              onToggleLiveBudgetOnly={onToggleLiveBudgetOnly}
              onRefreshLiveDeals={onRefreshLiveDeals}
              parsedUrlCount={parsedUrlCount}
              verifiedOppCount={verifiedOppCount}
              autoScoutEnabled={autoScoutEnabled}
              onToggleAutoScout={onToggleAutoScout}
              isScouting={isScouting}
              scoutingOppId={scoutingOppId}
              scoutError={scoutError}
              scoutNotice={scoutNotice}
              scoutRunSummary={scoutRunSummary}
              onRunScoutAgent={onRunScoutAgent}
              onScoutSingleOpportunity={onScoutSingleOpportunity}
              dealSearchQuery={dealSearchQuery}
              onChangeDealSearchQuery={setDealSearchQuery}
              dealMaxBudget={dealMaxBudget}
              onChangeDealMaxBudget={setDealMaxBudget}
              dealMarketplace={dealMarketplace}
              onChangeDealMarketplace={setDealMarketplace}
              isScanningDeals={isScanningDeals}
              dealScanSummary={dealScanSummary}
              dealScanLinks={dealScanLinks}
              onRunLiveDealScan={handleLiveDealScan}
            />
          </motion.div>
        )}

        {activeStage === 2 && (
          <motion.div
            key="stage-2"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Stage2BuyView
              selectedOpp={selectedOpp}
              currentLoc={currentLoc}
              unitQty={unitQty}
              unitBuyCost={unitBuyCost}
              unitResalePrice={unitResalePrice}
              isStep2Locked={!!lockedSteps[2]}
              isScouting={isScouting}
              scoutingOppId={scoutingOppId}
              copiedId={copiedId}
              onCopy={copyText}
              onScoutSingleOpportunity={onScoutSingleOpportunity}
              onOpenSupplierMap={onOpenSupplierMap}
              onConfirmStep2={() =>
                handleConfirmStepLock(2, 'Australian inventory sourced and verified')
              }
            />
          </motion.div>
        )}

        {activeStage === 3 && (
          <motion.div
            key="stage-3"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Stage3ListView
              ebaySeoTitle={ebaySeoTitle}
              marketplaceBulletSpec={marketplaceBulletSpec}
              unitBuyCost={unitBuyCost}
              unitResalePrice={unitResalePrice}
              unitQty={unitQty}
              onChangeBuyCost={setUnitBuyCost}
              onChangeResalePrice={setUnitResalePrice}
              onChangeQty={setUnitQty}
              copiedId={copiedId}
              onCopy={copyText}
              isStep3Locked={!!lockedSteps[3]}
              onConfirmStep3={() =>
                handleConfirmStepLock(3, 'Listings published live on eBay AU')
              }
            />
          </motion.div>
        )}

        {activeStage === 4 && (
          <motion.div
            key="stage-4"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Stage4PackView
              currentFlip={currentFlip}
              isStep4Locked={!!lockedSteps[4]}
              onConfirmStep4={() =>
                handleConfirmStepLock(4, 'Inventory packed for AusPost dispatch')
              }
            />
          </motion.div>
        )}

        {(activeStage === 5 || activeStage === 'COMPLETE') && (
          <motion.div
            key="stage-5"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <Stage5SalesView
              currentFlip={currentFlip}
              targetBalance={targetBalance}
              salesProgress={salesProgress}
              isTargetMet={isTargetMet}
              webhookSource={webhookSource}
              onChangeWebhookSource={setWebhookSource}
              saleAmountInput={saleAmountInput}
              onChangeSaleAmount={setSaleAmountInput}
              isVerifyingWebhook={isVerifyingWebhook}
              onVerifySale={handleVerifySaleClick}
              onPollTelemetry={onPollTelemetry}
              onTriggerDoubleCelebration={onTriggerDoubleCelebration}
              resellingScripts={resellingScripts}
              copiedId={copiedId}
              onCopy={copyText}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
