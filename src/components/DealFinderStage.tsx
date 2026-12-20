import React from 'react';
import { motion } from 'framer-motion';
import vaultEmblem from '../assets/images/vault_obsidian_emblem_1797708160680.jpg';
import {
  Opportunity,
  RiskScore,
  ScoutRunSummary,
  RejectedDealSummary,
  ScoutStockStatus,
  ScoutAgentStatus,
  MarketplaceBoloLead,
  ScoutSourcePlatform,
} from '../types';
import { SavedDealRecord } from '../lib/firebase';
import { soundEngine } from '../services/soundEngine';
import { formatRelativeAge } from '../services/liveDealFeed';
import { Stage1SubTab } from '../services/navigationConfig';
import { RiskAnalyzer } from './RiskAnalyzer';
import { MarketplaceScoutsPanel } from './MarketplaceScoutsPanel';
import { DealSpreadBar } from './DealSpreadBar';
import { UserLocationProfile } from '../services/locationService';
import {
  Search,
  Loader2,
  AlertTriangle,
  ArrowUpRight,
  Radar,
  RefreshCw,
} from 'lucide-react';

interface GroundingLink {
  title: string;
  uri: string;
}

interface DealFinderStageProps {
  currentFlip: number;
  currentBalance: number;
  currentLoc: UserLocationProfile;
  subTab: Stage1SubTab;
  onChangeSubTab: (tab: Stage1SubTab) => void;
  opportunities: Opportunity[];
  scores: RiskScore[];
  selectedOpp: Opportunity;
  selectedScore: RiskScore;
  onSelectOpportunity: (oppId: number) => void;
  savedCloudDeals: SavedDealRecord[];
  onSaveSelectedOppToCloud?: () => void;
  savingDealStatus: string | null;
  isStep1Locked: boolean;
  onLockStep1OrResume: () => void;

  dealViewMode: 'live' | 'playbooks';
  isLoadingLiveDeals: boolean;
  liveDealsError: string | null;
  liveDealsFetchedAt: string | null;
  liveDealsTotal: number;
  liveEvaluatedCount: number;
  liveQualifiedCount: number;
  liveRejectedCount: number;
  liveRejectedSample: RejectedDealSummary[];
  liveDealsWithinBudget: number;
  liveDealsInBand: number;
  liveBandLabel?: string;
  liveCategoryFilter: string;
  onChangeLiveCategoryFilter?: (cat: string) => void;
  liveSourceFilter: 'all' | ScoutSourcePlatform;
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
  liveSearchQuery: string;
  onChangeLiveSearchQuery?: (q: string) => void;
  liveBudgetOnly: boolean;
  onToggleLiveBudgetOnly?: () => void;
  onRefreshLiveDeals?: (qOverride?: string) => void;

  parsedUrlCount: number;
  verifiedOppCount: number;
  autoScoutEnabled: boolean;
  onToggleAutoScout?: () => void;
  isScouting: boolean;
  scoutingOppId: number | null;
  scoutError: string | null;
  scoutNotice: string | null;
  scoutRunSummary: ScoutRunSummary | null;
  onRunScoutAgent?: () => void;
  onScoutSingleOpportunity?: (oppId: number) => void;
  dealSearchQuery: string;
  onChangeDealSearchQuery: (q: string) => void;
  dealMaxBudget: number;
  onChangeDealMaxBudget: (val: number) => void;
  dealMarketplace: string;
  onChangeDealMarketplace: (val: string) => void;
  isScanningDeals: boolean;
  dealScanSummary: string | null;
  dealScanLinks: GroundingLink[];
  onRunLiveDealScan: (e?: React.FormEvent) => void;
}

const getStockTextStyle = (status: ScoutStockStatus): { label: string; className: string } => {
  switch (status) {
    case 'IN_STOCK':
      return { label: 'In Stock', className: 'text-[#B8F25A] font-semibold' };
    case 'LOW_STOCK':
      return { label: 'Low Stock', className: 'text-[#F0B45A] font-semibold' };
    case 'OUT_OF_STOCK':
      return { label: 'Out of Stock', className: 'text-[#F26C60] font-semibold' };
    case 'CHECK_STORE':
      return { label: 'Check Local Store', className: 'text-[#7EB4FF] font-semibold' };
    default:
      return { label: 'Verify Stock', className: 'text-[#9AA5B8] font-semibold' };
  }
};

export const DealFinderStage: React.FC<DealFinderStageProps> = ({
  currentFlip,
  currentBalance,
  currentLoc,
  subTab,
  onChangeSubTab,
  opportunities,
  scores,
  selectedOpp,
  selectedScore,
  onSelectOpportunity,
  savedCloudDeals,
  onSaveSelectedOppToCloud,
  savingDealStatus,
  isStep1Locked,
  onLockStep1OrResume,
  isLoadingLiveDeals,
  liveDealsError,
  liveDealsFetchedAt,
  liveDealsTotal,
  liveEvaluatedCount,
  liveQualifiedCount,
  liveRejectedCount,
  liveRejectedSample,
  liveDealsWithinBudget,
  liveCategoryFilter,
  onChangeLiveCategoryFilter,
  liveSourceFilter,
  onChangeLiveSourceFilter,
  sourceBreakdown,
  scoutStatuses = [],
  redditLeads = [],
  marketplaceLeads = [],
  liveSearchQuery,
  onChangeLiveSearchQuery,
  liveBudgetOnly,
  onToggleLiveBudgetOnly,
  onRefreshLiveDeals,
  parsedUrlCount,
  verifiedOppCount,
  autoScoutEnabled,
  onToggleAutoScout,
  isScouting,
  scoutingOppId,
  scoutError,
  scoutNotice,
  scoutRunSummary,
  onRunScoutAgent,
  onScoutSingleOpportunity,
  dealSearchQuery,
  onChangeDealSearchQuery,
  dealMaxBudget,
  onChangeDealMaxBudget,
  dealMarketplace,
  onChangeDealMarketplace,
  isScanningDeals,
  dealScanSummary,
  dealScanLinks,
  onRunLiveDealScan,
}) => {
  const showPlaybooks = subTab === 'playbooks';

  return (
    <div className="space-y-5">
      {/* Sub-Menu Navigation Bar with Sliding Framer Motion Indicator */}
      <div className="manifest-sheet flex flex-wrap items-center justify-between gap-3 px-3.5 py-2 bg-[#141821]">
        <div
          role="tablist"
          aria-label="Deal Finder Sub-Menus"
          className="flex flex-wrap items-center gap-1 text-xs"
        >
          {(
            [
              {
                id: 'qualified' as const,
                label: 'Qualified 2x Deals',
                count: liveQualifiedCount > 0 ? liveQualifiedCount : undefined,
              },
              {
                id: 'scouts' as const,
                label: 'Marketplaces & Reddit',
                count:
                  redditLeads.length + marketplaceLeads.length > 0
                    ? redditLeads.length + marketplaceLeads.length
                    : undefined,
              },
              {
                id: 'rejected' as const,
                label: 'Rejected Audit',
                count: liveRejectedCount > 0 ? liveRejectedCount : undefined,
              },
              {
                id: 'watchlist' as const,
                label: 'Watchlist',
                count: savedCloudDeals.length > 0 ? savedCloudDeals.length : undefined,
              },
              {
                id: 'playbooks' as const,
                label: 'Playbooks & AI Scan',
              },
            ]
          ).map((tab) => {
            const isActive = subTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onChangeSubTab(tab.id);
                }}
                className={`relative px-3 py-1.5 font-medium transition-colors cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap ${
                  isActive
                    ? 'text-[#0A0C10] font-bold'
                    : 'text-[#9AA5B8] hover:text-[#F3F5F8]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeSubMenuPill"
                    transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    aria-hidden="true"
                    className="absolute inset-0 bg-[#B8F25A]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`relative z-10 font-mono text-[11px] tabular-nums ${
                      isActive ? 'text-[#0A0C10]/80' : 'text-[#7C879B]'
                    }`}
                  >
                    ({tab.count})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            soundEngine.playMechanicalClick();
            onRefreshLiveDeals?.(liveSearchQuery);
          }}
          className="px-3 py-1.5 text-xs font-medium manifest-btn-secondary inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLiveDeals ? 'animate-spin text-[#B8F25A]' : ''}`} />
          <span>Refresh Feed</span>
        </button>
      </div>

      {/* SUB-MENU 2: MARKETPLACES & REDDIT SCOUTS */}
      {subTab === 'scouts' && (
        <MarketplaceScoutsPanel
          currentBalance={currentBalance}
          currentLoc={currentLoc}
          scoutStatuses={scoutStatuses}
          redditLeads={redditLeads}
          marketplaceLeads={marketplaceLeads}
          isLoadingFeed={isLoadingLiveDeals}
          onRefreshFeed={() => onRefreshLiveDeals?.(liveSearchQuery)}
          onFilterMainFeedBySource={(src) => {
            onChangeLiveSourceFilter?.(src);
            onChangeSubTab('qualified');
          }}
        />
      )}

      {/* SUB-MENU 3: REJECTED DEALS AUDIT */}
      {subTab === 'rejected' && (
        <div className="manifest-sheet divide-y divide-[#232936]">
          <div className="px-5 py-4 bg-[#0F1218] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F3F5F8] font-display">
                Blocked Before Listing ({liveRejectedCount} Filtered Out)
              </h2>
              <p className="text-xs text-[#9AA5B8] mt-0.5">
                Deals under 50% off RRP, missing RRP proof, or consumables are excluded automatically.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeSubTab('qualified')}
              className="px-3.5 py-2 text-xs font-bold manifest-btn-ink cursor-pointer"
            >
              Back to Qualified Deals
            </button>
          </div>

          {liveRejectedSample.length === 0 ? (
            <div className="p-6 text-xs text-[#9AA5B8]">
              No rejected listings recorded yet for this filter.
            </div>
          ) : (
            <div className="divide-y divide-[#1E2430]">
              {liveRejectedSample.map((rej) => (
                <div
                  key={rej.id}
                  className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-[#1A1F2B] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#F3F5F8] truncate">{rej.title}</div>
                    <div className="text-[11px] text-[#F0B45A] mt-0.5">{rej.reason}</div>
                  </div>
                  <div className="font-mono text-[11px] text-[#9AA5B8] shrink-0 tabular-nums">
                    {rej.priceAud !== null ? `$${rej.priceAud.toFixed(2)}` : 'No price'}
                    {rej.rrpAud !== null ? ` / RRP $${rej.rrpAud.toFixed(0)}` : ''}
                    {rej.discountPct !== null ? ` (${rej.discountPct}% off)` : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-MENU 4: SAVED WATCHLIST */}
      {subTab === 'watchlist' && (
        <div className="manifest-sheet divide-y divide-[#232936]">
          <div className="px-5 py-4 bg-[#0F1218] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[#F3F5F8] font-display">
                Saved Deal Watchlist ({savedCloudDeals.length})
              </h2>
              <p className="text-xs text-[#9AA5B8] mt-0.5">
                Shortlisted items synced across sessions when signed in.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onChangeSubTab('qualified')}
              className="px-3.5 py-2 text-xs font-bold manifest-btn-ink cursor-pointer"
            >
              Browse Live 2x Deals
            </button>
          </div>

          {savedCloudDeals.length === 0 ? (
            <div className="p-8 flex flex-col items-center text-center gap-4">
              <img
                src={vaultEmblem}
                alt="Ten ascending precision dark slate plates"
                referrerPolicy="no-referrer"
                className="w-24 h-24 object-cover border border-[#232936]"
              />
              <div className="space-y-1 max-w-sm">
                <div className="text-sm font-bold text-[#F3F5F8] font-display">
                  Your watchlist is empty
                </div>
                <p className="text-xs text-[#9AA5B8]">
                  Select any verified 2x deal and click Save to track spreads and local stock across flips.
                </p>
              </div>
            </div>
          ) : (
            <div className="divide-y divide-[#1E2430]">
              {savedCloudDeals.map((deal) => (
                <div
                  key={deal.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs hover:bg-[#1A1F2B] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-[#F3F5F8] truncate">{deal.title}</div>
                    <div className="font-mono text-[11px] text-[#9AA5B8] mt-0.5 tabular-nums">
                      {deal.sourceStore} · Buy ${deal.buyCost.toFixed(2)} → ${deal.resellPrice.toFixed(2)} ({deal.targetMarketplace})
                    </div>
                  </div>
                  <div className="font-mono font-bold text-[#B8F25A] tabular-nums shrink-0">
                    +${deal.estimatedProfit.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUB-MENU 1 (QUALIFIED LIVE DEALS) & SUB-MENU 5 (PLAYBOOKS & AI SCAN) */}
      {(subTab === 'qualified' || subTab === 'playbooks') && (
        <div className="space-y-5">
          {subTab === 'qualified' ? (
            <div className="manifest-sheet p-4 bg-[#0F1218] space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  soundEngine.playMechanicalClick();
                  onRefreshLiveDeals?.(liveSearchQuery);
                }}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2"
              >
                <input
                  type="text"
                  value={liveSearchQuery}
                  onChange={(e) => onChangeLiveSearchQuery?.(e.target.value)}
                  placeholder={`Search ${currentLoc.state} deals (Breville, Makita, LEGO, Switch)...`}
                  className="sm:col-span-6 px-3 py-2 bg-[#141821] border border-[#232936] text-xs text-[#F3F5F8] placeholder:text-[#7C879B] focus:outline-none focus:border-[#B8F25A]"
                />
                <select
                  aria-label="Filter Live Australian Deal Category"
                  value={liveCategoryFilter}
                  onChange={(e) => onChangeLiveCategoryFilter?.(e.target.value)}
                  className="sm:col-span-2 px-2.5 py-2 bg-[#141821] border border-[#232936] text-xs text-[#F3F5F8] focus:outline-none focus:border-[#B8F25A]"
                >
                  <option value="all">All Categories</option>
                  <option value="electronics">Electronics</option>
                  <option value="computing">Computing</option>
                  <option value="home">Home &amp; Tools</option>
                  <option value="gaming">Gaming</option>
                  <option value="toys">Toys &amp; LEGO</option>
                  <option value="sports">Sports &amp; Outdoors</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playMechanicalClick();
                    onToggleLiveBudgetOnly?.();
                  }}
                  className={`sm:col-span-2 px-2.5 py-2 text-xs font-mono font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                    liveBudgetOnly
                      ? 'bg-[#B8F25A]/12 border-[#B8F25A]/60 text-[#B8F25A]'
                      : 'bg-[#141821] border-[#232936] text-[#9AA5B8] hover:border-[#353F54] hover:text-[#F3F5F8]'
                  }`}
                >
                  {liveBudgetOnly
                    ? `≤ $${currentBalance.toLocaleString()} (${liveDealsWithinBudget})`
                    : `Any Budget (${liveQualifiedCount})`}
                </button>
                <button
                  type="submit"
                  disabled={isLoadingLiveDeals}
                  className="sm:col-span-2 px-3 py-2 text-xs font-bold manifest-btn-ink flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isLoadingLiveDeals ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Search className="w-3.5 h-3.5" />
                  )}
                  <span>Filter</span>
                </button>
              </form>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#7C879B]">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all' as const, label: 'All Sources' },
                      {
                        id: 'reddit' as const,
                        label: `Reddit${sourceBreakdown ? ` (${sourceBreakdown.reddit})` : ''}`,
                      },
                      {
                        id: 'marketplace' as const,
                        label: `Marketplaces${sourceBreakdown ? ` (${sourceBreakdown.marketplace})` : ''}`,
                      },
                      {
                        id: 'retail' as const,
                        label: `AU Retail${sourceBreakdown ? ` (${sourceBreakdown.retail})` : ''}`,
                      },
                    ]
                  ).map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playMechanicalClick();
                        onChangeLiveSourceFilter?.(src.id);
                      }}
                      className={`px-2.5 py-1 border cursor-pointer transition-colors tabular-nums ${
                        liveSourceFilter === src.id
                          ? 'bg-[#B8F25A]/15 border-[#B8F25A]/70 text-[#B8F25A] font-semibold'
                          : 'bg-[#141821] border-[#232936] text-[#9AA5B8] hover:border-[#353F54] hover:text-[#F3F5F8]'
                      }`}
                    >
                      {src.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 tabular-nums">
                  <span>
                    Evaluated{' '}
                    <strong className="text-[#F3F5F8]">{liveEvaluatedCount || liveDealsTotal}</strong>{' '}
                    {currentLoc.state}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#B8F25A] font-semibold">
                    {liveQualifiedCount} passed 2x
                  </span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => onChangeSubTab('rejected')}
                    className="text-[#F0B45A] hover:underline font-medium cursor-pointer"
                  >
                    {liveRejectedCount} rejected →
                  </button>
                  {liveDealsFetchedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Synced {formatRelativeAge(liveDealsFetchedAt)}</span>
                    </>
                  )}
                </div>
              </div>

              {liveDealsError && (
                <div className="px-3.5 py-2.5 bg-[#261414] border border-[#F26C60]/40 text-xs text-[#FBD0CC] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#F26C60]" />
                    {liveDealsError}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRefreshLiveDeals?.()}
                    className="font-semibold underline cursor-pointer shrink-0 text-[#F3F5F8]"
                  >
                    Retry
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="manifest-sheet divide-y divide-[#232936]">
              <div className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#141821]">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-semibold text-[#F3F5F8] inline-flex items-center gap-1.5">
                    {isScouting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B8F25A]" />
                    ) : (
                      <Radar className="w-3.5 h-3.5 text-[#7EB4FF]" />
                    )}
                    Scout Agent
                  </span>
                  <span aria-hidden="true" className="text-[#353F54]">·</span>
                  <span className="font-mono text-[#9AA5B8] tabular-nums">
                    {parsedUrlCount} links · {verifiedOppCount} verified
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {onToggleAutoScout && (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playMechanicalClick();
                        onToggleAutoScout();
                      }}
                      className={`px-3 py-1.5 text-xs font-mono border cursor-pointer whitespace-nowrap transition-colors ${
                        autoScoutEnabled
                          ? 'bg-[#B8F25A]/12 border-[#B8F25A]/60 text-[#B8F25A]'
                          : 'bg-[#0F1218] border-[#232936] text-[#9AA5B8]'
                      }`}
                    >
                      Auto: {autoScoutEnabled ? 'On' : 'Off'}
                    </button>
                  )}
                  {onRunScoutAgent && (
                    <button
                      type="button"
                      disabled={isScouting}
                      onClick={() => {
                        soundEngine.playMechanicalClick();
                        onRunScoutAgent();
                      }}
                      className="px-3.5 py-1.5 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {isScouting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Radar className="w-3.5 h-3.5" />}
                      <span>{isScouting ? 'Scouting...' : 'Verify Stock'}</span>
                    </button>
                  )}
                </div>
              </div>

              <form onSubmit={onRunLiveDealScan} className="p-4 bg-[#0F1218] space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <input
                    type="text"
                    value={dealSearchQuery}
                    onChange={(e) => onChangeDealSearchQuery(e.target.value)}
                    placeholder={`AI search ${currentLoc.city} clearance deals...`}
                    className="sm:col-span-6 px-3 py-2 bg-[#141821] border border-[#232936] text-xs text-[#F3F5F8] placeholder:text-[#7C879B] focus:outline-none focus:border-[#B8F25A]"
                  />
                  <div className="sm:col-span-2 flex items-center bg-[#141821] border border-[#232936] px-2.5">
                    <span className="text-[11px] font-mono text-[#7C879B] mr-1">$</span>
                    <input
                      type="number"
                      aria-label="Max Budget AUD"
                      value={dealMaxBudget}
                      onChange={(e) => onChangeDealMaxBudget(Number(e.target.value))}
                      className="w-full py-1.5 bg-transparent text-xs font-mono font-semibold text-[#F3F5F8] focus:outline-none tabular-nums"
                    />
                  </div>
                  <select
                    aria-label="Target Australian Marketplace"
                    value={dealMarketplace}
                    onChange={(e) => onChangeDealMarketplace(e.target.value)}
                    className="sm:col-span-2 px-2.5 py-2 bg-[#141821] border border-[#232936] text-xs text-[#F3F5F8]"
                  >
                    <option value="eBay.com.au & Amazon.com.au">eBay &amp; Amazon</option>
                    <option value="eBay.com.au Sold Comps">eBay AU</option>
                    <option value="Amazon.com.au FBM">Amazon AU</option>
                  </select>
                  <button
                    type="submit"
                    disabled={isScanningDeals}
                    className="sm:col-span-2 px-3 py-2 text-xs font-bold manifest-btn-ink flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{isScanningDeals ? 'Scanning...' : 'AI Scan'}</span>
                  </button>
                </div>

                {scoutError && (
                  <div className="text-xs text-[#FBD0CC] bg-[#261414] border border-[#F26C60]/40 px-3 py-2">
                    {scoutError}
                  </div>
                )}
                {!scoutError && scoutNotice && !scoutRunSummary && (
                  <div className="text-xs text-[#9AA5B8]">{scoutNotice}</div>
                )}
                {scoutRunSummary && !scoutError && (
                  <div className="text-xs text-[#C8D0DD] bg-[#141821] border border-[#232936] px-3 py-2">
                    <strong className="text-[#B8F25A]">Scout:</strong> {scoutRunSummary.summary}
                  </div>
                )}
                {dealScanSummary && (
                  <div className="p-3.5 bg-[#141821] border border-[#232936] space-y-2 text-xs">
                    <div className="text-[#F3F5F8] whitespace-pre-wrap leading-relaxed">
                      {dealScanSummary}
                    </div>
                    {dealScanLinks.length > 0 && (
                      <div className="pt-2 border-t border-[#232936] flex flex-wrap gap-3">
                        {dealScanLinks.map((link, idx) => (
                          <a
                            key={`${link.uri}-${idx}`}
                            href={link.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#7EB4FF] hover:text-[#B8F25A] hover:underline"
                          >
                            <span className="truncate max-w-[200px]">{link.title}</span>
                            <ArrowUpRight className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </form>
            </div>
          )}

          {/* Master-Detail Split: Scannable List (Left 7) + Tabbed Inspector (Right 5) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
            <div className="xl:col-span-7 manifest-sheet overflow-hidden">
              <div className="px-4 py-3 border-b border-[#232936] bg-[#0F1218] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#F3F5F8] font-display">
                  {showPlaybooks
                    ? `${currentLoc.city} Playbook Templates (Double ${String(currentFlip).padStart(2, '0')})`
                    : `Verified 2x Deals (Double ${String(currentFlip).padStart(2, '0')})`}
                </span>
                <span className="font-mono text-[#9AA5B8] tabular-nums">
                  {!showPlaybooks && opportunities.every((o) => o.listingOrigin !== 'LIVE_FEED')
                    ? isLoadingLiveDeals
                      ? 'Sweeping feeds...'
                      : '0 Qualified'
                    : `${opportunities.length} Shown`}
                </span>
              </div>

              {/* Multi-Stream Precision Loading Skeleton */}
              {!showPlaybooks &&
              isLoadingLiveDeals &&
              opportunities.every((o) => o.listingOrigin !== 'LIVE_FEED') ? (
                <div className="divide-y divide-[#1E2430]" aria-busy="true" aria-label="Loading live Australian deals">
                  {[0, 1, 2, 3].map((row) => (
                    <div key={row} className="px-4 py-4 space-y-2.5">
                      <div className="flex items-center justify-between gap-4">
                        <div className="h-4 w-2/3 obsidian-skeleton" />
                        <div className="h-4 w-20 obsidian-skeleton" />
                      </div>
                      <div className="h-1.5 w-full obsidian-skeleton" />
                      <div className="flex items-center justify-between gap-4">
                        <div className="h-3 w-1/2 obsidian-skeleton" />
                        <div className="h-3 w-12 obsidian-skeleton" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : !showPlaybooks &&
                !isLoadingLiveDeals &&
                opportunities.every((o) => o.listingOrigin !== 'LIVE_FEED') ? (
                <div className="p-6 sm:p-8 flex flex-col sm:flex-row items-center sm:items-start gap-5 text-xs text-[#9AA5B8]">
                  <img
                    src={vaultEmblem}
                    alt="Ascending dark slate plates sculpture"
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 object-cover border border-[#232936] shrink-0"
                  />
                  <div className="space-y-3">
                    <div className="text-sm font-bold text-[#F3F5F8] font-display">
                      0 live deals in ≤ ${currentBalance.toLocaleString()} AUD passed the 2x gate right now.
                    </div>
                    <p className="leading-relaxed">
                      {liveRejectedCount} weak or unverified discounts were filtered out.
                      {liveQualifiedCount > 0
                        ? ` ${liveQualifiedCount} qualified deals are available across other price tiers.`
                        : ''}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {liveBudgetOnly && liveQualifiedCount > 0 && onToggleLiveBudgetOnly && (
                        <button
                          type="button"
                          onClick={onToggleLiveBudgetOnly}
                          className="px-3.5 py-2 font-bold manifest-btn-primary cursor-pointer"
                        >
                          Show All {liveQualifiedCount} Qualified 2x Deals
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onChangeSubTab('playbooks')}
                        className="px-3.5 py-2 font-medium manifest-btn-secondary cursor-pointer"
                      >
                        Open {currentLoc.city} Playbooks
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-[#1E2430]">
                  {opportunities.map((opp) => {
                    const sc = scores.find((s) => s.oppId === opp.id) || scores[0];
                    const isSelected = opp.id === selectedOpp.id;
                    const scout = opp.scoutVerification;
                    const stockMeta = scout ? getStockTextStyle(scout.stockStatus) : null;
                    const isItemScouting = scoutingOppId === opp.id;
                    const liveMeta = opp.liveFeedMeta;
                    const isLiveListing = opp.listingOrigin === 'LIVE_FEED' && !!liveMeta;
                    const barBuy =
                      isLiveListing && liveMeta.priceAud !== null
                        ? liveMeta.priceAud
                        : opp.unitBuyPrice || opp.capitalRequired;
                    const barResale =
                      isLiveListing && liveMeta.evaluation?.estimatedResaleAud
                        ? liveMeta.evaluation.estimatedResaleAud
                        : opp.unitSellPrice || barBuy * 2;

                    return (
                      <div
                        key={liveMeta?.dealId || opp.id}
                        onClick={() => {
                          soundEngine.playMechanicalClick();
                          onSelectOpportunity(opp.id);
                        }}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            soundEngine.playMechanicalClick();
                            onSelectOpportunity(opp.id);
                          }
                        }}
                        className={`px-4 py-3.5 transition-colors cursor-pointer space-y-2 ${
                          isSelected
                            ? 'bg-[#1A202D] ring-1 ring-inset ring-[#B8F25A]/70'
                            : 'bg-[#141821] hover:bg-[#191E2A]'
                        }`}
                      >
                        {/* Line 1: Index + Clamped Headline + Tabular Price & Return */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-baseline gap-2.5 min-w-0">
                            <span
                              className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                                isSelected ? 'text-[#B8F25A]' : 'text-[#6A768C]'
                              }`}
                            >
                              {String(opp.id).padStart(2, '0')}
                            </span>
                            <h3 className="text-sm font-semibold text-[#F3F5F8] font-display leading-snug line-clamp-1">
                              {opp.title}
                            </h3>
                          </div>

                          <div className="flex items-baseline gap-2.5 font-mono shrink-0 tabular-nums text-xs">
                            <span className="font-bold text-[#F3F5F8]">
                              {isLiveListing && liveMeta.priceAud !== null
                                ? `$${liveMeta.priceAud.toFixed(2)}`
                                : `$${(opp.unitBuyPrice || opp.capitalRequired).toFixed(0)}`}
                            </span>
                            <span
                              className={`font-bold ${
                                isLiveListing
                                  ? liveMeta.evaluation?.verdict === 'QUALIFIED_2X'
                                    ? 'text-[#B8F25A]'
                                    : 'text-[#F0B45A]'
                                  : 'text-[#B8F25A]'
                              }`}
                            >
                              {isLiveListing && liveMeta.evaluation?.bestNetMultiple
                                ? `${liveMeta.evaluation.bestNetMultiple.toFixed(2)}x`
                                : `${sc.doublePct}% 2x`}
                            </span>
                          </div>
                        </div>

                        {/* Visual Spread Bar (Buy Cost | 13.4% Fee | Net Profit) */}
                        <div className="pl-6">
                          <DealSpreadBar
                            buyCost={barBuy}
                            estimatedResale={barResale}
                            heightClass="h-1"
                          />
                        </div>

                        {/* Line 2: Clean Unboxed Metadata + Single Action Link */}
                        <div className="pl-6 flex items-center justify-between gap-3 text-[11px] text-[#7C879B] min-w-0">
                          {isLiveListing ? (
                            <div className="flex items-center gap-1.5 font-mono min-w-0 flex-1 overflow-hidden">
                              {liveMeta.sourceBadge && liveMeta.sourcePlatform !== 'retail' && (
                                <>
                                  <span
                                    className={`font-semibold shrink-0 ${
                                      liveMeta.sourcePlatform === 'reddit'
                                        ? 'text-[#F26C60]'
                                        : 'text-[#7EB4FF]'
                                    }`}
                                  >
                                    {liveMeta.sourceBadge}
                                  </span>
                                  <span aria-hidden="true" className="shrink-0">·</span>
                                </>
                              )}
                              <span className="font-semibold text-[#C8D0DD] truncate">
                                {liveMeta.sourceBadge === 'Cash Converters AU'
                                  ? liveMeta.merchantName.replace(/^Cash Converters\s*/i, '').replace(/^\(|\)$/g, '') || liveMeta.merchantName
                                  : liveMeta.merchantName}
                              </span>
                              {liveMeta.evaluation?.discountPct !== null &&
                                liveMeta.evaluation?.discountPct !== undefined && (
                                  <>
                                    <span aria-hidden="true" className="shrink-0">·</span>
                                    <span className="text-[#B8F25A] font-semibold shrink-0">
                                      {liveMeta.evaluation.discountPct}% off
                                    </span>
                                  </>
                                )}
                              {liveMeta.evaluation?.estimatedResaleAud !== null &&
                                liveMeta.evaluation?.estimatedResaleAud !== undefined && (
                                  <>
                                    <span aria-hidden="true" className="shrink-0">·</span>
                                    <span className="shrink-0 text-[#9AA5B8]">
                                      Est. ${liveMeta.evaluation.estimatedResaleAud.toFixed(0)}
                                    </span>
                                  </>
                                )}
                              <span aria-hidden="true" className="shrink-0">·</span>
                              <span className="whitespace-nowrap shrink-0">{formatRelativeAge(liveMeta.postedAt)}</span>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5 font-mono min-w-0 flex-1 overflow-hidden">
                              {stockMeta ? (
                                <span className={`${stockMeta.className} shrink-0`}>{stockMeta.label}</span>
                              ) : (
                                <span className="text-[#F0B45A] font-semibold shrink-0">Playbook Idea</span>
                              )}
                              <span aria-hidden="true" className="shrink-0">·</span>
                              <span className="truncate text-[#9AA5B8]">
                                {opp.exactProductSku || opp.category}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center gap-3 shrink-0">
                            {!isLiveListing && onScoutSingleOpportunity && (
                              <button
                                type="button"
                                disabled={isItemScouting || isScouting}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  soundEngine.playMechanicalClick();
                                  onScoutSingleOpportunity(opp.id);
                                }}
                                className="inline-flex items-center gap-1 font-mono font-semibold text-[#9AA5B8] hover:text-[#F3F5F8] cursor-pointer"
                              >
                                <Radar className="w-3 h-3" />
                                <span>{isItemScouting ? 'Checking...' : 'Scout'}</span>
                              </button>
                            )}
                            {opp.buyUrl && (
                              <a
                                href={opp.buyUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-0.5 font-semibold text-[#B8F25A] hover:underline"
                              >
                                <span>Store</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right 5 Cols: Elevated Deal Inspector */}
            <div className="xl:col-span-5 xl:sticky xl:top-20">
              {!showPlaybooks && selectedOpp.listingOrigin !== 'LIVE_FEED' ? (
                <aside
                  aria-label="Deal Inspector"
                  className="manifest-sheet p-6 text-xs text-[#9AA5B8] space-y-2.5"
                >
                  <div className="font-mono font-semibold text-[#F3F5F8]">Deal Inspector</div>
                  <p>
                    {isLoadingLiveDeals
                      ? 'Loading live Australian retail listing details...'
                      : 'Select a deal from the list or switch to Playbooks & AI Scan.'}
                  </p>
                </aside>
              ) : (
                <RiskAnalyzer
                  opportunity={selectedOpp}
                  score={selectedScore}
                  currentBalance={currentBalance}
                  onSaveDeal={onSaveSelectedOppToCloud}
                  savingDealStatus={savingDealStatus}
                  onLockAndContinue={onLockStep1OrResume}
                  isStep1Locked={isStep1Locked}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
