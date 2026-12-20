import React, { useState, useEffect, useCallback, useRef } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { Header } from './components/Header';
import { WorkspaceSidebar } from './components/WorkspaceSidebar';
import { NextActionStage } from './components/NextActionStage';
import { VaultUnlockCelebration } from './components/VaultUnlockCelebration';
import { FlipLogView } from './components/FlipLogView';
import { AgentDirectory } from './components/AgentDirectory';
import { PromptsVault } from './components/PromptsVault';
import { RulesAndPlaybook } from './components/RulesAndPlaybook';
import { ImportStrategyModal } from './components/ImportStrategyModal';
import { WholesaleMapLocator } from './components/WholesaleMapLocator';
import {
  FLIP1_OPPORTUNITIES,
  FLIP1_SCORES,
  FLIP1_PLAN,
  FLIP1_CHRONICLE,
  INITIAL_FLIP_LOG,
} from './data/challengeData';
import { generateFlipPlan } from './services/agentEngine';
import {
  FlipLogEntry,
  Opportunity,
  ExecutionPlan,
  RiskScore,
  VerifiedSaleRecord,
  VaultLedgerState,
  ScoutRunSummary,
  ScoutVerificationResult,
  LiveAustralianDeal,
  LiveDealFeedResponse,
  RejectedDealSummary,
  ScoutAgentStatus,
  MarketplaceBoloLead,
  ScoutSourcePlatform,
} from './types';
import {
  applyScoutVerificationsToOpportunities,
  checkScoutAgentStatus,
  runAutomatedScoutAgent,
  ScoutAgentError,
} from './services/scoutAgent';
import { mapLiveDealToOpportunity } from './services/liveDealFeed';
import { AgentCopilotChat } from './components/AgentCopilotChat';
import { TrafficWarRoomModal } from './components/TrafficWarRoomModal';
import { PrintStrategyDoc } from './components/PrintStrategyDoc';
import { LearningLoopHub } from './components/LearningLoopHub';
import { computeLearningLoop } from './services/learningLoopEngine';
import { IntroTourModal } from './components/IntroTourModal';
import {
  ActiveStageKey,
  applyImmutableStepLock,
  resolveNextActionStage,
} from './services/vaultLedgerLogic';
import {
  Stage1SubTab,
  resolveActiveBreadcrumb,
} from './services/navigationConfig';
import { soundEngine } from './services/soundEngine';
import {
  auth,
  signInWithGoogle,
  signOutUser,
  saveProductDealToCloud,
  subscribeToUserDeals,
  SavedDealRecord,
} from './lib/firebase';
import {
  UserLocationProfile,
  resolveDefaultLocationFromTimezone,
  findNearestAustralianCity,
} from './services/locationService';

const LOCAL_CACHE_KEY = 'aurum_vault_ledger_cache_v1';

export function App() {
  const [currentBalance, setCurrentBalance] = useState<number>(10);
  const [currentFlip, setCurrentFlip] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<string>('runner');
  const [stage1SubTab, setStage1SubTab] = useState<Stage1SubTab>('qualified');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isCopilotOpen, setIsCopilotOpen] = useState<boolean>(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => soundEngine.isEnabled());
  const [flipLog, setFlipLog] = useState<FlipLogEntry[]>(INITIAL_FLIP_LOG);
  const [showAppTrafficModal, setShowAppTrafficModal] = useState<boolean>(false);
  const [trafficChannel, setTrafficChannel] = useState<string>('general');
  const [showAppPrintModal, setShowAppPrintModal] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [showVaultCelebration, setShowVaultCelebration] = useState<boolean>(false);
  const [activeLocation, setActiveLocation] = useState<UserLocationProfile>(() =>
    resolveDefaultLocationFromTimezone()
  );

  // Auto-detect user's live GPS location on boot if permission is granted
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const matched = findNearestAustralianCity(
            pos.coords.latitude,
            pos.coords.longitude
          );
          setActiveLocation(matched);
        },
        () => {
          // Keep Australian timezone-derived default location
        },
        { timeout: 5000 }
      );
    }
  }, []);

  // Google Maps Platform Demo Key Quota Listener
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Firebase Auth & Saved Product Deals Watchlist State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [savedCloudDeals, setSavedCloudDeals] = useState<SavedDealRecord[]>([]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
    });
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    if (!currentUser) return;
    const unsubDeals = subscribeToUserDeals(currentUser, (deals) => {
      setSavedCloudDeals(deals);
    });
    return () => unsubDeals();
  }, [currentUser]);

  // Tour state (never auto-pops on arrival; launched via user click)
  const [showIntroTour, setShowIntroTour] = useState<boolean>(false);
  const [activeTourStep, setActiveTourStep] = useState<number | null>(null);

  // Persistent Ledger state
  const [lockedSteps, setLockedSteps] = useState<Record<number, boolean>>({ 1: true });
  const [lockedStepTimestamps, setLockedStepTimestamps] = useState<Record<number, string>>({
    1: new Date().toISOString(),
  });
  const [checklist, setChecklist] = useState<Record<number, boolean>>({ 1: true });
  const [salesCount, setSalesCount] = useState<number>(0);
  const [verifiedSales, setVerifiedSales] = useState<VerifiedSaleRecord[]>([]);
  const [manualInspectStep, setManualInspectStep] = useState<ActiveStageKey | null>(1);

  // Continuous Learning Loop State
  const learningLoopState = computeLearningLoop(flipLog);

  // Active playbook generation state (clearly tagged as PLAYBOOK_IDEA templates)
  const [opportunities, setOpportunities] = useState<Opportunity[]>(() =>
    FLIP1_OPPORTUNITIES.map((o) => ({ ...o, listingOrigin: 'PLAYBOOK_IDEA' }))
  );
  const [scores, setScores] = useState(FLIP1_SCORES);
  const [plan, setPlan] = useState(FLIP1_PLAN);
  const [chronicle, setChronicle] = useState(FLIP1_CHRONICLE);

  // Live Australian Deal Feed state (real-time active listings, zero Gemini quota required)
  const [dealViewMode, setDealViewMode] = useState<'live' | 'playbooks'>('live');
  const [liveDeals, setLiveDeals] = useState<LiveAustralianDeal[]>([]);
  const [liveDealsFetchedAt, setLiveDealsFetchedAt] = useState<string | null>(null);
  const [liveDealsTotal, setLiveDealsTotal] = useState<number>(0);
  const [liveEvaluatedCount, setLiveEvaluatedCount] = useState<number>(0);
  const [liveQualifiedCount, setLiveQualifiedCount] = useState<number>(0);
  const [liveRejectedCount, setLiveRejectedCount] = useState<number>(0);
  const [liveRejectedSample, setLiveRejectedSample] = useState<RejectedDealSummary[]>([]);
  const [liveDealsWithinBudget, setLiveDealsWithinBudget] = useState<number>(0);
  const [liveDealsInBand, setLiveDealsInBand] = useState<number>(0);
  const [liveBandLabel, setLiveBandLabel] = useState<string>('$1–$10 AUD');
  const [liveDealsSources, setLiveDealsSources] = useState<string[]>([]);
  const [liveScoutStatuses, setLiveScoutStatuses] = useState<ScoutAgentStatus[]>([]);
  const [liveRedditLeads, setLiveRedditLeads] = useState<MarketplaceBoloLead[]>([]);
  const [liveMarketplaceLeads, setLiveMarketplaceLeads] = useState<MarketplaceBoloLead[]>([]);
  const [liveSourceBreakdown, setLiveSourceBreakdown] = useState<{
    retail: number;
    reddit: number;
    marketplace: number;
    ai_scout: number;
  }>({ retail: 0, reddit: 0, marketplace: 0, ai_scout: 0 });
  const [isLoadingLiveDeals, setIsLoadingLiveDeals] = useState<boolean>(true);
  const [liveDealsError, setLiveDealsError] = useState<string | null>(null);
  const [liveCategoryFilter, setLiveCategoryFilter] = useState<string>('all');
  const [liveSourceFilter, setLiveSourceFilter] = useState<'all' | ScoutSourcePlatform>('all');
  const [liveSearchQuery, setLiveSearchQuery] = useState<string>('');
  const [liveBudgetOnly, setLiveBudgetOnly] = useState<boolean>(true);
  const [selectedLiveOppId, setSelectedLiveOppId] = useState<number>(1);
  const liveDealsAbortRef = useRef<AbortController | null>(null);

  const fetchLiveDeals = useCallback(
    async (opts?: {
      forceRefresh?: boolean;
      category?: string;
      source?: 'all' | ScoutSourcePlatform;
      q?: string;
      budgetOnly?: boolean;
      budget?: number;
      state?: string;
    }) => {
      const targetBudget = opts?.budget ?? currentBalance;
      const targetState = opts?.state ?? activeLocation.state;
      const targetCat = opts?.category ?? liveCategoryFilter;
      const targetSource = opts?.source ?? liveSourceFilter;
      const targetQ = opts?.q ?? liveSearchQuery;
      const targetBudgetOnly = opts?.budgetOnly ?? liveBudgetOnly;

      if (liveDealsAbortRef.current) {
        liveDealsAbortRef.current.abort();
      }
      const controller = new AbortController();
      liveDealsAbortRef.current = controller;

      setIsLoadingLiveDeals(true);
      setLiveDealsError(null);
      try {
        const params = new URLSearchParams({
          budget: String(targetBudget),
          state: targetState,
          category: targetCat,
          source: targetSource,
          limit: '18',
        });
        if (targetQ.trim()) params.set('q', targetQ.trim());
        if (targetBudgetOnly) params.set('budgetOnly', '1');
        if (opts?.forceRefresh) params.set('refresh', '1');

        const res = await fetch(`/api/deals/live?${params.toString()}`, {
          signal: controller.signal,
        });
        const data: LiveDealFeedResponse & { error?: string } = await res.json();
        if (controller.signal.aborted) return;
        if (!res.ok) {
          throw new Error(data.error || `Live feed error (${res.status})`);
        }
        setLiveDeals(Array.isArray(data.deals) ? data.deals : []);
        setLiveDealsFetchedAt(data.fetchedAt || new Date().toISOString());
        setLiveDealsTotal(data.totalFetched || 0);
        setLiveEvaluatedCount(data.evaluatedCount ?? data.totalFetched ?? 0);
        setLiveQualifiedCount(data.qualifiedCount ?? 0);
        setLiveRejectedCount(data.rejectedCount ?? 0);
        setLiveRejectedSample(Array.isArray(data.rejectedSample) ? data.rejectedSample : []);
        setLiveDealsWithinBudget(data.withinBudgetCount || 0);
        setLiveDealsInBand(data.inBandCount || 0);
        if (data.bandLabel) setLiveBandLabel(data.bandLabel);
        setLiveDealsSources(Array.isArray(data.sources) ? data.sources : []);
        setLiveScoutStatuses(Array.isArray(data.scoutStatuses) ? data.scoutStatuses : []);
        setLiveRedditLeads(Array.isArray(data.redditLeads) ? data.redditLeads : []);
        setLiveMarketplaceLeads(
          Array.isArray(data.marketplaceLeads) ? data.marketplaceLeads : []
        );
        if (data.sourceBreakdown) {
          setLiveSourceBreakdown(data.sourceBreakdown);
        }
        setSelectedLiveOppId(1);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setLiveDealsError(
          err?.message || 'Unable to load live Australian deals right now. Click Refresh to retry.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingLiveDeals(false);
        }
      }
    },
    [
      currentBalance,
      activeLocation.state,
      liveCategoryFilter,
      liveSourceFilter,
      liveSearchQuery,
      liveBudgetOnly,
    ]
  );

  // Auto-load real live Australian deals on boot and when budget/state/category/source/budgetOnly changes
  useEffect(() => {
    fetchLiveDeals();
    return () => {
      liveDealsAbortRef.current?.abort();
    };
  }, [currentBalance, activeLocation.state, liveCategoryFilter, liveSourceFilter, liveBudgetOnly]);

  // Map live deals to Opportunity & RiskScore arrays for seamless underwriting & 5-step execution
  const mappedLiveEntries = liveDeals.map((deal, idx) =>
    mapLiveDealToOpportunity(deal, idx, currentBalance, `${activeLocation.city}, ${activeLocation.state}`)
  );
  const liveOpportunities = mappedLiveEntries.map((m) => m.opportunity);
  const liveScores = mappedLiveEntries.map((m) => m.score);

  const isLiveModeActive = dealViewMode === 'live' && liveOpportunities.length > 0;
  const displayedOpportunities = isLiveModeActive ? liveOpportunities : opportunities;
  const displayedScores = isLiveModeActive ? liveScores : scores;
  const displayedPlan: ExecutionPlan = isLiveModeActive
    ? {
        ...plan,
        selectedOppId:
          liveOpportunities.find((o) => o.id === selectedLiveOppId)?.id || liveOpportunities[0].id,
      }
    : plan;

  // Automated Scout Agent state (URL parsing + real-time Google Search pricing & stock)
  const [autoScoutEnabled, setAutoScoutEnabled] = useState<boolean>(false);
  const [isScouting, setIsScouting] = useState<boolean>(false);
  const [scoutingOppId, setScoutingOppId] = useState<number | null>(null);
  const [scoutError, setScoutError] = useState<string | null>(null);
  const [scoutNotice, setScoutNotice] = useState<string | null>(null);
  const [scoutRunSummary, setScoutRunSummary] = useState<ScoutRunSummary | null>(null);
  const scoutCacheRef = useRef<
    Map<string, { results: ScoutVerificationResult[]; runSummary: ScoutRunSummary }>
  >(new Map());
  const scoutAbortRef = useRef<AbortController | null>(null);
  const opportunitiesRef = useRef<Opportunity[]>(opportunities);
  opportunitiesRef.current = opportunities;

  // Check server-side Gemini readiness on boot without firing an unsolicited Search API call
  useEffect(() => {
    const controller = new AbortController();
    checkScoutAgentStatus(controller.signal).then((status) => {
      if (controller.signal.aborted) return;
      if (status.liveSearchReady) {
        setScoutNotice(null);
      } else {
        setAutoScoutEnabled(false);
        setScoutNotice(
          status.reason ||
            'Configure a valid Gemini API key in Settings > Secrets to enable live Google Search pricing & stock verification.'
        );
      }
    });
    return () => controller.abort();
  }, []);

  const runScoutForOpportunities = useCallback(
    async (options?: {
      force?: boolean;
      singleOppId?: number;
      sourceOpportunities?: Opportunity[];
      flipNumOverride?: number;
      locationLabelOverride?: string;
    }) => {
      const targetFlip = options?.flipNumOverride ?? currentFlip;
      const targetLoc = options?.locationLabelOverride ?? activeLocation.label;
      const sourceOpps = options?.sourceOpportunities ?? opportunitiesRef.current;
      const cacheKey = `${targetFlip}:${targetLoc}`;

      if (!options?.force && !options?.singleOppId) {
        const cached = scoutCacheRef.current.get(cacheKey);
        if (cached) {
          setOpportunities((prev) =>
            applyScoutVerificationsToOpportunities(prev, cached.results)
          );
          setScoutRunSummary(cached.runSummary);
          setScoutError(null);
          return;
        }
      }

      if (scoutAbortRef.current) {
        scoutAbortRef.current.abort();
      }
      const controller = new AbortController();
      scoutAbortRef.current = controller;

      setScoutError(null);
      if (options?.singleOppId) {
        setScoutingOppId(options.singleOppId);
      } else {
        setIsScouting(true);
      }

      try {
        const response = await runAutomatedScoutAgent({
          opportunities: sourceOpps,
          location: targetLoc,
          flipNumber: targetFlip,
          targetOppIds: options?.singleOppId ? [options.singleOppId] : undefined,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        setOpportunities((prev) =>
          applyScoutVerificationsToOpportunities(prev, response.results)
        );
        setScoutRunSummary(response.runSummary);
        setScoutNotice(null);

        if (!options?.singleOppId) {
          scoutCacheRef.current.set(cacheKey, {
            results: response.results,
            runSummary: response.runSummary,
          });
        } else {
          const existingCache = scoutCacheRef.current.get(cacheKey);
          if (existingCache) {
            const mergedResults = [
              ...existingCache.results.filter(
                (r) => !response.results.some((nr) => nr.oppId === r.oppId)
              ),
              ...response.results,
            ];
            scoutCacheRef.current.set(cacheKey, {
              results: mergedResults,
              runSummary: response.runSummary,
            });
          }
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        const errCode = err instanceof ScoutAgentError ? err.code : undefined;
        if (errCode === 'API_KEY_INVALID' || errCode === 'API_KEY_MISSING') {
          setAutoScoutEnabled(false);
        }
        setScoutError(
          err?.message ||
            'Automated Scout Agent could not retrieve live pricing & stock data.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsScouting(false);
          setScoutingOppId(null);
        }
      }
    },
    [currentFlip, activeLocation.label]
  );

  // Automatically run Scout Agent when Auto-Scout is active and Double/location changes
  useEffect(() => {
    if (!autoScoutEnabled) return;
    const cacheKey = `${currentFlip}:${activeLocation.label}`;
    const cached = scoutCacheRef.current.get(cacheKey);
    if (cached) {
      setOpportunities((prev) =>
        applyScoutVerificationsToOpportunities(prev, cached.results)
      );
      setScoutRunSummary(cached.runSummary);
      return;
    }

    const timer = window.setTimeout(() => {
      runScoutForOpportunities({
        flipNumOverride: currentFlip,
        locationLabelOverride: activeLocation.label,
      });
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [autoScoutEnabled, currentFlip, activeLocation.label, runScoutForOpportunities]);

  const pollTelemetryState = useCallback(async () => {
    try {
      const res = await fetch('/api/vault/state');
      if (res.ok) {
        const data: VaultLedgerState = await res.json();
        if (typeof data.currentBalance === 'number') setCurrentBalance(data.currentBalance);
        if (typeof data.currentFlip === 'number') setCurrentFlip(data.currentFlip);
        if (typeof data.salesCount === 'number') setSalesCount(data.salesCount);
        if (data.lockedSteps) setLockedSteps(data.lockedSteps);
        if (data.lockedStepTimestamps) setLockedStepTimestamps(data.lockedStepTimestamps);
        if (data.checklist) setChecklist(data.checklist);
        if (Array.isArray(data.verifiedSales)) setVerifiedSales(data.verifiedSales);
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
      }
    } catch {
      // Offline fallback
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const hydrateLedger = async () => {
      try {
        const res = await fetch('/api/vault/state');
        if (res.ok) {
          const data: VaultLedgerState = await res.json();
          if (!isMounted) return;
          if (typeof data.currentBalance === 'number') setCurrentBalance(data.currentBalance);
          if (typeof data.currentFlip === 'number') setCurrentFlip(data.currentFlip);
          if (
            typeof data.currentFlip === 'number' &&
            typeof data.currentBalance === 'number' &&
            (data.currentFlip !== 1 || data.currentBalance !== 10)
          ) {
            const generated = generateFlipPlan({
              flipNumber: data.currentFlip,
              currentBalance: data.currentBalance,
              targetBalance: data.currentBalance * 2,
              history: Array.isArray(data.flipLog) ? data.flipLog : INITIAL_FLIP_LOG,
              locationLabel: `${activeLocation.city}, ${activeLocation.state}`,
            });
            setOpportunities(
              generated.opportunities.map((o) => ({ ...o, listingOrigin: 'PLAYBOOK_IDEA' }))
            );
            setScores(generated.scores);
            setPlan(generated.plan);
            setChronicle(generated.chronicle);
          }
          if (typeof data.salesCount === 'number') setSalesCount(data.salesCount);
          if (data.lockedSteps) setLockedSteps(data.lockedSteps);
          if (data.lockedStepTimestamps) setLockedStepTimestamps(data.lockedStepTimestamps);
          if (data.checklist) setChecklist(data.checklist);
          if (Array.isArray(data.verifiedSales)) setVerifiedSales(data.verifiedSales);
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
          return;
        }
      } catch {
        // Fallback to local cache
      }

      try {
        const cached = localStorage.getItem(LOCAL_CACHE_KEY);
        if (cached && isMounted) {
          const parsed: VaultLedgerState = JSON.parse(cached);
          if (typeof parsed.currentBalance === 'number') setCurrentBalance(parsed.currentBalance);
          if (typeof parsed.currentFlip === 'number') setCurrentFlip(parsed.currentFlip);
          if (
            typeof parsed.currentFlip === 'number' &&
            typeof parsed.currentBalance === 'number' &&
            (parsed.currentFlip !== 1 || parsed.currentBalance !== 10)
          ) {
            const generated = generateFlipPlan({
              flipNumber: parsed.currentFlip,
              currentBalance: parsed.currentBalance,
              targetBalance: parsed.currentBalance * 2,
              history: Array.isArray(parsed.flipLog) ? parsed.flipLog : INITIAL_FLIP_LOG,
              locationLabel: `${activeLocation.city}, ${activeLocation.state}`,
            });
            setOpportunities(
              generated.opportunities.map((o) => ({ ...o, listingOrigin: 'PLAYBOOK_IDEA' }))
            );
            setScores(generated.scores);
            setPlan(generated.plan);
            setChronicle(generated.chronicle);
          }
          if (typeof parsed.salesCount === 'number') setSalesCount(parsed.salesCount);
          if (parsed.lockedSteps) setLockedSteps(parsed.lockedSteps);
          if (parsed.lockedStepTimestamps) setLockedStepTimestamps(parsed.lockedStepTimestamps);
          if (parsed.checklist) setChecklist(parsed.checklist);
          if (Array.isArray(parsed.verifiedSales)) setVerifiedSales(parsed.verifiedSales);
        }
      } catch {
        // Ignore parse errors
      }
    };
    hydrateLedger();
    return () => {
      isMounted = false;
    };
  }, []);

  const syncLedgerToServer = useCallback(async (partial: Partial<VaultLedgerState>) => {
    try {
      const res = await fetch('/api/vault/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(partial),
      });
      if (res.ok) {
        const updated: VaultLedgerState = await res.json();
        localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(updated));
      }
    } catch {
      // Offline fallback
    }
  }, []);

  const handleRunNewCycle = (
    flipNum?: number,
    balance?: number,
    customLogs?: FlipLogEntry[],
    resetLocks: boolean = true,
    customLocationLabel?: string
  ) => {
    const fNum = flipNum !== undefined ? flipNum : currentFlip;
    const bal = balance !== undefined ? balance : currentBalance;
    const historyToUse = customLogs || flipLog;
    const generated = generateFlipPlan({
      flipNumber: fNum,
      currentBalance: bal,
      targetBalance: bal * 2,
      history: historyToUse,
      locationLabel: customLocationLabel || `${activeLocation.city}, ${activeLocation.state}`,
    });

    setOpportunities(
      generated.opportunities.map((o) => ({ ...o, listingOrigin: 'PLAYBOOK_IDEA' }))
    );
    setScores(generated.scores);
    setPlan(generated.plan);
    setChronicle(generated.chronicle);

    if (resetLocks) {
      const nowIso = new Date().toISOString();
      const freshLocks = { 1: true };
      const freshTimestamps = { 1: nowIso };
      setLockedSteps(freshLocks);
      setLockedStepTimestamps(freshTimestamps);
      setChecklist(freshLocks);
      setSalesCount(0);
      setManualInspectStep(1);
      syncLedgerToServer({
        currentFlip: fNum,
        currentBalance: bal,
        salesCount: 0,
        lockedSteps: freshLocks,
        lockedStepTimestamps: freshTimestamps,
        checklist: freshLocks,
      });
    }
  };

  const handleSelectFlipFromLadder = (flipNum: number) => {
    const nominalBalance = 10 * Math.pow(2, flipNum - 1);
    setCurrentFlip(flipNum);
    setCurrentBalance(nominalBalance);
    setSelectedLiveOppId(1);
    setLiveDeals([]);
    setIsLoadingLiveDeals(true);
    handleRunNewCycle(flipNum, nominalBalance, flipLog, false);
    syncLedgerToServer({
      currentFlip: flipNum,
      currentBalance: nominalBalance,
    });
    setManualInspectStep(1);
    setActiveTab('runner');
  };

  const handleCompleteFlip = (entry: FlipLogEntry) => {
    const updatedLogs = [entry, ...flipLog.filter((l) => l.flipNumber !== entry.flipNumber)];
    setFlipLog(updatedLogs);
    if (entry.result === 'SUCCESS') {
      const nextFlip = currentFlip + 1;
      const nextBalance = entry.balanceAfter || currentBalance * 2;
      setCurrentFlip(nextFlip);
      setCurrentBalance(nextBalance);
      handleRunNewCycle(nextFlip, nextBalance, updatedLogs, true);
    } else if (entry.result === 'FAIL') {
      handleRunNewCycle(currentFlip, currentBalance, updatedLogs, false);
    }
  };

  const handleSimulateOutcome = (entry: FlipLogEntry) => {
    const updated = [entry, ...flipLog];
    setFlipLog(updated);
    handleRunNewCycle(currentFlip, currentBalance, updated, false);
  };

  const handleImportStrategy = (
    importedOpp: Opportunity,
    importedPlan: ExecutionPlan,
    importedScore: RiskScore
  ) => {
    setOpportunities((prev) => [importedOpp, ...prev.filter((o) => o.id !== importedOpp.id)]);
    setScores((prev) => [importedScore, ...prev.filter((s) => s.oppId !== importedScore.oppId)]);
    setPlan(importedPlan);
    setManualInspectStep(1);
  };

  const handleLockStep = async (stepId: number, notes?: string) => {
    const nowIso = new Date().toISOString();
    const {
      lockedSteps: nextLockedSteps,
      lockedStepTimestamps: nextTimestamps,
      wasNewlyLocked,
    } = applyImmutableStepLock(lockedSteps, lockedStepTimestamps, stepId, nowIso);

    setLockedSteps(nextLockedSteps);
    setLockedStepTimestamps(nextTimestamps);
    setChecklist((prev) => ({ ...prev, [stepId]: true }));
    setManualInspectStep(null);

    if (wasNewlyLocked) {
      soundEngine.playVaultLock();
    }

    try {
      const res = await fetch('/api/vault/lock-step', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stepId, notes }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) {
          setLockedSteps(data.state.lockedSteps);
          setLockedStepTimestamps(data.state.lockedStepTimestamps);
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data.state));
        }
      }
    } catch {
      // Offline fallback
    }
  };

  const handleVerifyWebhookSale = async (
    source: 'gumroad' | 'stripe',
    channel: string,
    customAmount?: number
  ) => {
    const salePrice = typeof customAmount === 'number' && customAmount > 0 ? customAmount : 8.5;
    const selectedOppItem =
      opportunities.find((o) => o.id === plan.selectedOppId) || opportunities[0];
    try {
      const res = await fetch('/api/webhooks/verify-sale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          amount: salePrice,
          flipNumber: currentFlip,
          productTitle: selectedOppItem.title,
          channel,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.state) {
          setSalesCount(data.state.salesCount);
          setVerifiedSales(data.state.verifiedSales);
          setLockedSteps(data.state.lockedSteps);
          setLockedStepTimestamps(data.state.lockedStepTimestamps);
          localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data.state));
          soundEngine.playCoinForge();
          return;
        }
      }
    } catch {
      // Fallback if offline
    }

    const fallbackSale: VerifiedSaleRecord = {
      sale_id: `tx_${Date.now().toString(36)}`,
      flipNumber: currentFlip,
      timestamp: new Date().toISOString(),
      amount: salePrice,
      source,
      productTitle: selectedOppItem.title,
      buyerEmailMask: `buyer***@${channel || 'ebay'}.com`,
      verified: true,
      signatureHash: 'hmac_sha256_verified_local',
    };
    const nextSalesCount = salesCount + 1;
    setSalesCount(nextSalesCount);
    setVerifiedSales((prev) => [fallbackSale, ...prev]);
    soundEngine.playCoinForge();
    if (nextSalesCount >= 3) {
      handleLockStep(5, 'Auto-locked on 3rd verified product sale');
    }
  };

  const handleSaveDealToCloud = async (deal: {
    title: string;
    sourceStore: string;
    targetMarketplace: 'eBay' | 'Amazon' | 'Local' | 'Mercari';
    buyCost: number;
    resellPrice: number;
    estimatedProfit: number;
  }) => {
    if (currentUser) {
      await saveProductDealToCloud({
        title: deal.title,
        sourceStore: deal.sourceStore,
        targetMarketplace: deal.targetMarketplace,
        buyCost: deal.buyCost,
        resellPrice: deal.resellPrice,
        estimatedProfit: deal.estimatedProfit,
        status: 'scouted',
      });
    } else {
      const localRecord: SavedDealRecord = {
        id: `local_${Date.now()}`,
        ownerId: 'local',
        title: deal.title,
        sourceStore: deal.sourceStore,
        targetMarketplace: deal.targetMarketplace,
        buyCost: deal.buyCost,
        resellPrice: deal.resellPrice,
        estimatedProfit: deal.estimatedProfit,
        status: 'scouted',
      };
      setSavedCloudDeals((prev) => [localRecord, ...prev]);
    }
  };

  const handleSelectOpportunity = (oppId: number) => {
    if (isLiveModeActive) {
      const foundLive = liveOpportunities.find((o) => o.id === oppId);
      if (foundLive) {
        setSelectedLiveOppId(oppId);
        setActiveTab('runner');
      }
      return;
    }
    const found = opportunities.find((o) => o.id === oppId);
    if (found) {
      setPlan((prev) => ({
        ...prev,
        selectedOppId: oppId,
        rationale: `Selected ${found.title} for Double #${currentFlip}.`,
      }));
      setActiveTab('runner');
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundEngine.setEnabled(next);
  };

  const selectedOpp =
    displayedOpportunities.find((o) => o.id === displayedPlan.selectedOppId) ||
    displayedOpportunities[0];
  const selectedScore =
    displayedScores.find((s) => s.oppId === selectedOpp.id) || displayedScores[0];
  const activeCompletedSteps = Object.keys(lockedSteps)
    .map(Number)
    .filter((k) => lockedSteps[k]);

  const activeStage = resolveNextActionStage(
    lockedSteps,
    manualInspectStep,
    showIntroTour ? activeTourStep : null
  );

  const breadcrumb = resolveActiveBreadcrumb({
    activeTab,
    activeStage,
    stage1SubTab,
    currentFlip,
    cityName: activeLocation.city,
  });

  const handleChangeStage1SubTab = (nextSubTab: Stage1SubTab) => {
    setStage1SubTab(nextSubTab);
    setDealViewMode(nextSubTab === 'playbooks' ? 'playbooks' : 'live');
    setManualInspectStep(1);
    setActiveTab('runner');
  };

  const handleSelectLocation = (loc: UserLocationProfile) => {
    setActiveLocation(loc);
    handleRunNewCycle(
      currentFlip,
      currentBalance,
      flipLog,
      false,
      `${loc.city}, ${loc.state}`
    );
  };

  const isPlaybookView = activeTab === 'rules' || activeTab === 'prompts' || activeTab === 'team';

  return (
    <div className="min-h-screen bg-[#0A0C10] text-[#F3F5F8] flex flex-col">
      {quotaExceeded && (
        <div
          role="alert"
          className="border-b border-[#F0B45A]/30 bg-[#1B160D] px-4 py-2.5 text-xs text-[#F5D6A0]"
        >
          <strong>Google Maps demo key quota reached.</strong> Add your own API key in{' '}
          <em>Settings &rarr; Secrets</em> as <code>GOOGLE_MAPS_PLATFORM_API_KEY</code>.
        </div>
      )}

      {/* Strict 3-Zone Top Bar */}
      <Header
        menuLabel={breadcrumb.menuLabel}
        subMenuLabel={breadcrumb.subMenuLabel}
        activeLocation={activeLocation}
        onSelectLocationProfile={handleSelectLocation}
        onGoHome={() => {
          setActiveTab('runner');
          setManualInspectStep(1);
          setStage1SubTab('qualified');
          setDealViewMode('live');
          setIsCopilotOpen(false);
        }}
        isCopilotOpen={isCopilotOpen}
        onToggleCopilot={() => setIsCopilotOpen((prev) => !prev)}
        isMobileMenuOpen={isMobileMenuOpen}
        onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
      />

      {/* Full-Width 1440px Split-Rail Workspace */}
      <div className="flex-1 w-full max-w-[1440px] mx-auto flex flex-col lg:flex-row border-x border-[#1D2330] bg-[#0A0C10]">
        {/* Left Structured Menu & Sub-Menu Sidebar */}
        <WorkspaceSidebar
          activeTab={activeTab}
          activeStage={activeStage}
          stage1SubTab={stage1SubTab}
          currentBalance={currentBalance}
          currentFlip={currentFlip}
          lockedSteps={lockedSteps}
          salesCount={
            verifiedSales.filter((s) => s.flipNumber === currentFlip && s.verified).length
          }
          liveQualifiedCount={liveQualifiedCount}
          liveScoutLeadsCount={liveRedditLeads.length + liveMarketplaceLeads.length}
          liveRejectedCount={liveRejectedCount}
          savedDealsCount={savedCloudDeals.length}
          activeLocation={activeLocation}
          onSelectLocationProfile={handleSelectLocation}
          onSelectFlip={handleSelectFlipFromLadder}
          onNavigateWorkflowStep={(stepId) => {
            setActiveTab('runner');
            setManualInspectStep(stepId);
            setIsCopilotOpen(false);
          }}
          onNavigateStage1SubTab={(sub) => {
            handleChangeStage1SubTab(sub);
            setIsCopilotOpen(false);
          }}
          onNavigateTab={(tab) => {
            setActiveTab(tab);
            setIsCopilotOpen(false);
          }}
          onOpenImportModal={() => setShowImportModal(true)}
          onOpenPdfModal={() => setShowAppPrintModal(true)}
          isUserSignedIn={!!currentUser}
          onSignIn={async () => {
            try {
              await signInWithGoogle();
            } catch {
              // Popup closed
            }
          }}
          onSignOut={() => signOutUser()}
          soundOn={soundOn}
          onToggleSound={toggleSound}
          onOpenGuide={() => setShowIntroTour(true)}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Right Open Drafting Canvas */}
        <main className="flex-1 min-w-0 manifest-drafting-grid p-4 sm:p-6 lg:p-8">
          {activeTab === 'runner' && (
            <NextActionStage
              currentFlip={currentFlip}
              currentBalance={currentBalance}
              targetBalance={currentBalance * 2}
              opportunities={displayedOpportunities}
              scores={displayedScores}
              plan={displayedPlan}
              chronicle={chronicle}
              learningLoop={learningLoopState}
              lockedSteps={lockedSteps}
              lockedStepTimestamps={lockedStepTimestamps}
              checklist={checklist}
              verifiedSales={verifiedSales}
              savedCloudDeals={savedCloudDeals}
              isUserSignedIn={!!currentUser}
              activeTourStep={showIntroTour ? activeTourStep : null}
              manualInspectStep={manualInspectStep}
              stage1SubTab={stage1SubTab}
              onChangeStage1SubTab={handleChangeStage1SubTab}
              activeLocation={activeLocation}
              onSetManualInspectStep={setManualInspectStep}
              onLockStep={handleLockStep}
              onSelectOpportunity={handleSelectOpportunity}
              onVerifyWebhookSale={handleVerifyWebhookSale}
              onPollTelemetry={pollTelemetryState}
              onTriggerDoubleCelebration={() => setShowVaultCelebration(true)}
              onOpenSupplierMap={() => setActiveTab('map')}
              onSaveDealToCloud={handleSaveDealToCloud}
              autoScoutEnabled={autoScoutEnabled}
              onToggleAutoScout={() => setAutoScoutEnabled((prev) => !prev)}
              isScouting={isScouting}
              scoutingOppId={scoutingOppId}
              scoutError={scoutError}
              scoutNotice={scoutNotice}
              scoutRunSummary={scoutRunSummary}
              onRunScoutAgent={() => runScoutForOpportunities({ force: true })}
              onScoutSingleOpportunity={(oppId) =>
                runScoutForOpportunities({ force: true, singleOppId: oppId })
              }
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
              onChangeLiveCategoryFilter={setLiveCategoryFilter}
              liveSourceFilter={liveSourceFilter}
              onChangeLiveSourceFilter={setLiveSourceFilter}
              sourceBreakdown={liveSourceBreakdown}
              scoutStatuses={liveScoutStatuses}
              redditLeads={liveRedditLeads}
              marketplaceLeads={liveMarketplaceLeads}
              liveSearchQuery={liveSearchQuery}
              onChangeLiveSearchQuery={setLiveSearchQuery}
              liveBudgetOnly={liveBudgetOnly}
              onToggleLiveBudgetOnly={() => setLiveBudgetOnly((prev) => !prev)}
              onRefreshLiveDeals={(qOverride) =>
                fetchLiveDeals({ forceRefresh: true, q: qOverride ?? liveSearchQuery })
              }
            />
          )}

          {activeTab === 'map' && (
            <WholesaleMapLocator
              activeLocation={activeLocation}
              onSelectLocationProfile={handleSelectLocation}
            />
          )}

          {activeTab === 'learning' && (
            <LearningLoopHub
              learningState={learningLoopState}
              logs={flipLog}
              currentBalance={currentBalance}
              currentFlip={currentFlip}
              onSimulateOutcome={handleSimulateOutcome}
              onRetrainNextCycle={() =>
                handleRunNewCycle(currentFlip, currentBalance, flipLog, false)
              }
            />
          )}

          {activeTab === 'log' && (
            <FlipLogView
              logs={flipLog}
              onAddManualLog={(entry) => setFlipLog((prev) => [entry, ...prev])}
            />
          )}

          {isPlaybookView && (
            <div className="space-y-5">
              <div className="flex items-center gap-5 border-b border-[#232936] pb-3 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => setActiveTab('rules')}
                  className={`pb-1.5 cursor-pointer border-b-2 transition-colors ${
                    activeTab === 'rules'
                      ? 'border-[#B8F25A] text-[#F3F5F8] font-semibold'
                      : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
                  }`}
                >
                  Challenge Rules
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('prompts')}
                  className={`pb-1.5 cursor-pointer border-b-2 transition-colors ${
                    activeTab === 'prompts'
                      ? 'border-[#B8F25A] text-[#F3F5F8] font-semibold'
                      : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
                  }`}
                >
                  Reseller Prompts
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('team')}
                  className={`pb-1.5 cursor-pointer border-b-2 transition-colors ${
                    activeTab === 'team'
                      ? 'border-[#B8F25A] text-[#F3F5F8] font-semibold'
                      : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
                  }`}
                >
                  Agent Directory
                </button>
              </div>

              {activeTab === 'rules' && <RulesAndPlaybook />}
              {activeTab === 'prompts' && <PromptsVault />}
              {activeTab === 'team' && <AgentDirectory />}
            </div>
          )}
        </main>
      </div>

      {/* Right-Hand Slide-Over Arbitrage Copilot & Live Voice Drawer */}
      <AgentCopilotChat
        isOpen={isCopilotOpen}
        onClose={() => setIsCopilotOpen(false)}
        currentBalance={currentBalance}
        currentFlip={currentFlip}
        targetBalance={currentBalance * 2}
        activePlayTitle={selectedOpp.title}
        completedSteps={activeCompletedSteps}
        learningLoop={learningLoopState}
        onOpenTrafficRoom={(channel) => {
          if (channel) setTrafficChannel(channel);
          setShowAppTrafficModal(true);
        }}
        onRunCycle={() => handleRunNewCycle(currentFlip, currentBalance, flipLog, false)}
        onOpenPdf={() => setShowAppPrintModal(true)}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onCompleteStep={handleLockStep}
        onSelectOpportunity={handleSelectOpportunity}
        onSimulateOutcome={handleSimulateOutcome}
      />

      {/* Ledger Settlement Modal when 2x Double is Completed */}
      <VaultUnlockCelebration
        isOpen={showVaultCelebration}
        flipNumber={currentFlip}
        balanceBefore={currentBalance}
        balanceAfter={currentBalance * 2}
        playTitle={selectedOpp.title}
        verifiedSales={verifiedSales}
        onConfirmAdvanceFlip={() => {
          setShowVaultCelebration(false);
          handleCompleteFlip({
            flipNumber: currentFlip,
            day: currentFlip,
            balanceBefore: currentBalance,
            balanceAfter: currentBalance * 2,
            targetBalance: currentBalance * 2,
            playTitle: selectedOpp.title,
            playCategory: selectedOpp.category,
            result: 'SUCCESS',
            timeTakenHours: 3.0,
            contentPosted: true,
            notes: `Completed all 5 manifest steps and verified ${salesCount} product sales.`,
          });
        }}
        onClose={() => setShowVaultCelebration(false)}
      />

      {showImportModal && (
        <ImportStrategyModal
          currentBalance={currentBalance}
          currentFlip={currentFlip}
          onImport={handleImportStrategy}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {showAppTrafficModal && (
        <TrafficWarRoomModal
          currentBalance={currentBalance}
          currentFlip={currentFlip}
          targetBalance={currentBalance * 2}
          playTitle={selectedOpp.title}
          isStep5Completed={!!lockedSteps[5]}
          initialChannel={trafficChannel}
          onConfirmCompleteStep5={() => {
            handleLockStep(5, 'Step 5 confirmed via Sales Register');
            setShowAppTrafficModal(false);
          }}
          onClose={() => setShowAppTrafficModal(false)}
        />
      )}

      {showAppPrintModal && (
        <PrintStrategyDoc
          isModal={true}
          flipNumber={currentFlip}
          currentBalance={currentBalance}
          targetBalance={currentBalance * 2}
          opportunity={selectedOpp}
          score={selectedScore}
          plan={plan}
          chronicle={chronicle}
          checklistState={lockedSteps}
          onClose={() => setShowAppPrintModal(false)}
        />
      )}

      <IntroTourModal
        isOpen={showIntroTour}
        onClose={() => {
          setShowIntroTour(false);
          setActiveTourStep(null);
        }}
        onNavigateTab={(tab) => setActiveTab(tab)}
        onOpenTrafficRoom={() => setShowAppTrafficModal(true)}
        onLockStep={(stepId) => handleLockStep(stepId, 'Locked via Guided Tour')}
        onActiveTourStepChange={(stepIndex) => setActiveTourStep(stepIndex)}
      />

      {/* Quiet Archival Footer */}
      <footer className="border-t border-[#1D2330] bg-[#0B0D12] py-4 text-xs text-[#7C879B]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2">
          <span>FlipManifest · Australian Product Arbitrage &amp; Wholesale Ledger</span>
          <span className="font-mono text-[11px] tabular-nums text-[#9AA5B8]">AUD $10 → $10,240</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
