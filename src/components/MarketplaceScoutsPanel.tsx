import React, { useState } from 'react';
import scoutRadarSurface from '../assets/images/scout_radar_surface_1797708160675.jpg';
import {
  LiveAustralianDeal,
  MarketplaceBoloLead,
  ScoutAgentStatus,
} from '../types';
import { UserLocationProfile } from '../services/locationService';
import { formatRelativeAge } from '../services/liveDealFeed';
import {
  DirectWatchLink,
  buildMarketplaceDirectWatchLinks,
} from '../services/marketplaceScouts';
import { soundEngine } from '../services/soundEngine';
import {
  ArrowUpRight,
  Loader2,
  Radar,
  RefreshCw,
  Search,
} from 'lucide-react';

interface GroundingLink {
  title: string;
  uri: string;
}

interface MarketplaceScoutsPanelProps {
  currentBalance: number;
  currentLoc: UserLocationProfile;
  scoutStatuses: ScoutAgentStatus[];
  redditLeads: MarketplaceBoloLead[];
  marketplaceLeads: MarketplaceBoloLead[];
  isLoadingFeed: boolean;
  onRefreshFeed: () => void;
  onFilterMainFeedBySource: (source: 'all' | 'retail' | 'reddit' | 'marketplace') => void;
}

type LeadFilter = 'all' | 'reddit' | 'marketplace';

export const MarketplaceScoutsPanel: React.FC<MarketplaceScoutsPanelProps> = ({
  currentBalance,
  currentLoc,
  scoutStatuses,
  redditLeads,
  marketplaceLeads,
  isLoadingFeed,
  onRefreshFeed,
  onFilterMainFeedBySource,
}) => {
  const [scanScope, setScanScope] = useState<'all' | 'reddit' | 'marketplace'>('all');
  const [scanQuery, setScanQuery] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanSummary, setScanSummary] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [scannedLeads, setScannedLeads] = useState<MarketplaceBoloLead[]>([]);
  const [scannedQualifiedDeals, setScannedQualifiedDeals] = useState<LiveAustralianDeal[]>([]);
  const [groundingSources, setGroundingSources] = useState<GroundingLink[]>([]);
  const [customWatchLinks, setCustomWatchLinks] = useState<DirectWatchLink[] | null>(null);
  const [leadFilter, setLeadFilter] = useState<LeadFilter>('all');

  const activeWatchLinks =
    customWatchLinks ||
    buildMarketplaceDirectWatchLinks(
      currentBalance,
      currentLoc.city,
      currentLoc.state,
      scanQuery
    );

  const combinedLeadsMap = new Map<string, MarketplaceBoloLead>();
  for (const lead of [...scannedLeads, ...marketplaceLeads, ...redditLeads]) {
    if (!combinedLeadsMap.has(lead.id)) {
      combinedLeadsMap.set(lead.id, lead);
    }
  }
  const allLeads = Array.from(combinedLeadsMap.values());
  const visibleLeads = allLeads.filter((l) =>
    leadFilter === 'all' ? true : l.sourcePlatform === leadFilter
  );

  const redditCount = allLeads.filter((l) => l.sourcePlatform === 'reddit').length;
  const marketplaceCount = allLeads.filter((l) => l.sourcePlatform === 'marketplace').length;

  const handleRunDeepScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isScanning) return;
    soundEngine.playMechanicalClick();
    setIsScanning(true);
    setScanError(null);
    setScanNotice(null);

    try {
      const res = await fetch('/api/scouts/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: scanScope,
          budget: currentBalance,
          state: currentLoc.state,
          location: currentLoc.label,
          query: scanQuery.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Scout scan failed (${res.status})`);
      }
      setScanSummary(data.summary || null);
      setScanNotice(data.aiNotice || null);
      setScannedLeads(Array.isArray(data.leads) ? data.leads : []);
      setScannedQualifiedDeals(
        Array.isArray(data.qualifiedDeals) ? data.qualifiedDeals : []
      );
      setGroundingSources(
        Array.isArray(data.groundingSources) ? data.groundingSources : []
      );
      if (Array.isArray(data.directWatchLinks)) {
        setCustomWatchLinks(data.directWatchLinks);
      }
      if (scanScope === 'reddit' || scanScope === 'marketplace') {
        setLeadFilter(scanScope);
      } else {
        setLeadFilter('all');
      }
    } catch (err: any) {
      setScanError(err?.message || 'Unable to run Marketplace & Reddit Scout right now.');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. Active Autonomous Scouts Status Strip */}
      <div className="manifest-sheet grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#232936]">
        {(scoutStatuses.length > 0
          ? scoutStatuses
          : [
              {
                id: 'scout_retail_au',
                name: 'AU Retail Clearance Scout',
                platform: 'retail' as const,
                targets: ['OzBargain Deals', 'Electronics', 'Computing'],
                status: 'ACTIVE' as const,
                scannedCount: 0,
                qualifiedCount: 0,
                leadsCount: 0,
                lastScannedAt: new Date().toISOString(),
              },
              {
                id: 'scout_reddit',
                name: 'Reddit Deals & BOLO Scout',
                platform: 'reddit' as const,
                targets: ['r/bapcsalesaustralia', 'r/AussieFrugal', 'r/Flipping'],
                status: 'ACTIVE' as const,
                scannedCount: 0,
                qualifiedCount: 0,
                leadsCount: redditLeads.length,
                lastScannedAt: new Date().toISOString(),
              },
              {
                id: 'scout_marketplaces',
                name: 'Reseller Marketplace Scout',
                platform: 'marketplace' as const,
                targets: ['Cash Converters AU', 'eBay AU', 'Gumtree'],
                status: 'ACTIVE' as const,
                scannedCount: 0,
                qualifiedCount: 0,
                leadsCount: marketplaceLeads.length,
                lastScannedAt: new Date().toISOString(),
              },
            ]
        ).map((scout) => (
          <div key={scout.id} className="p-4 flex flex-col justify-between gap-2.5 bg-[#141821]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#F3F5F8] font-display truncate">
                  {scout.name}
                </div>
                <div className="text-[11px] font-mono text-[#7C879B] truncate mt-0.5">
                  {scout.targets.slice(0, 3).join(' · ')}
                </div>
              </div>
              <span
                className={`text-[10px] font-mono font-bold shrink-0 ${
                  scout.status === 'ACTIVE' ? 'text-[#B8F25A]' : 'text-[#F0B45A]'
                }`}
              >
                {scout.status === 'ACTIVE' ? 'Active' : 'Limited'}
              </span>
            </div>

            <div className="flex items-center justify-between pt-2.5 border-t border-[#232936] text-[11px] font-mono tabular-nums">
              <span className="text-[#9AA5B8]">
                {scout.scannedCount} scanned ·{' '}
                <strong className="text-[#B8F25A]">{scout.qualifiedCount} 2x</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onFilterMainFeedBySource(
                    scout.platform === 'ai_scout' ? 'all' : scout.platform
                  );
                }}
                className="text-[#7EB4FF] hover:text-[#B8F25A] hover:underline font-semibold cursor-pointer transition-colors"
              >
                View 2x →
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* 2. Topographic Radar Deploy Bar */}
      <form
        onSubmit={handleRunDeepScan}
        className="relative overflow-hidden border border-[#232936] bg-[#0F1218] p-4 sm:p-5 space-y-3"
      >
        <img
          src={scoutRadarSurface}
          alt="Dark obsidian topographic radar contour terrain"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40 pointer-events-none select-none"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#0A0C10]/92 via-[#0A0C10]/82 to-[#0A0C10]/70"
        />

        <div className="relative z-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-[#F3F5F8] font-display inline-flex items-center gap-2">
              <Radar className="w-3.5 h-3.5 text-[#B8F25A]" />
              <span>
                Deploy Targeted Scout · {currentLoc.city} (≤ ${currentBalance.toLocaleString()} AUD)
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick();
                onRefreshFeed();
              }}
              className="text-[11px] font-mono text-[#9AA5B8] hover:text-[#B8F25A] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <RefreshCw className={`w-3 h-3 ${isLoadingFeed ? 'animate-spin' : ''}`} />
              <span>Sync Background Streams</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <select
              aria-label="Target Scout Platform"
              value={scanScope}
              onChange={(e) => setScanScope(e.target.value as 'all' | 'reddit' | 'marketplace')}
              className="sm:col-span-3 px-2.5 py-2.5 bg-[#0D1016]/90 border border-[#2D3547] text-xs text-[#F3F5F8] focus:outline-none focus:border-[#B8F25A]"
            >
              <option value="all">All Marketplaces &amp; Reddit</option>
              <option value="marketplace">Reseller Marketplaces Only</option>
              <option value="reddit">Reddit (BOLO &amp; Deals) Only</option>
            </select>

            <input
              type="text"
              value={scanQuery}
              onChange={(e) => setScanQuery(e.target.value)}
              placeholder={`Keyword focus (Nintendo Switch, Makita, Dyson, LEGO...)`}
              className="sm:col-span-6 px-3 py-2.5 bg-[#0D1016]/90 border border-[#2D3547] text-xs text-[#F3F5F8] placeholder:text-[#7C879B] focus:outline-none focus:border-[#B8F25A]"
            />

            <button
              type="submit"
              disabled={isScanning}
              className="sm:col-span-3 px-3 py-2.5 text-xs font-bold manifest-btn-primary flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {isScanning ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>{isScanning ? 'Scouting...' : 'Scan Marketplaces & Reddit'}</span>
            </button>
          </div>

          {scanError && (
            <div className="px-3.5 py-2 bg-[#261414]/95 border border-[#F26C60]/40 text-xs text-[#FBD0CC]">
              {scanError}
            </div>
          )}

          {scanSummary && !scanError && (
            <div className="px-3.5 py-2.5 bg-[#0D1016]/92 border border-[#232936] text-xs text-[#F3F5F8] space-y-1.5">
              <div>
                <strong className="text-[#B8F25A] font-mono">Scout Report:</strong> {scanSummary}
              </div>
              {scanNotice && <div className="text-[11px] text-[#9AA5B8]">{scanNotice}</div>}
              {groundingSources.length > 0 && (
                <div className="pt-1.5 border-t border-[#232936] flex flex-wrap gap-3">
                  {groundingSources.slice(0, 5).map((src, i) => (
                    <a
                      key={`${src.uri}-${i}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#7EB4FF] hover:text-[#B8F25A] hover:underline"
                    >
                      <span className="truncate max-w-[180px]">{src.title}</span>
                      <ArrowUpRight className="w-3 h-3 shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </form>

      {/* 3. Master-Detail Grid: Live Leads (7) + Budget-Locked Watchers (5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 manifest-sheet overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#232936] bg-[#0F1218] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all' as const, label: `All Leads (${allLeads.length})` },
                  { id: 'marketplace' as const, label: `Marketplaces (${marketplaceCount})` },
                  { id: 'reddit' as const, label: `Reddit (${redditCount})` },
                ]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playMechanicalClick();
                    setLeadFilter(tab.id);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    leadFilter === tab.id
                      ? 'bg-[#B8F25A] text-[#0A0C10] font-bold'
                      : 'text-[#9AA5B8] hover:bg-[#1A1F2B] hover:text-[#F3F5F8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-[#7C879B] tabular-nums">
              {visibleLeads.length} Active
            </span>
          </div>

          {scannedQualifiedDeals.length > 0 && (
            <div className="px-4 py-2.5 bg-[#B8F25A]/10 border-b border-[#232936] text-xs flex items-center justify-between gap-2">
              <span className="font-medium text-[#B8F25A]">
                {scannedQualifiedDeals.length} scanned deals passed the 2x gate for ≤ ${currentBalance.toLocaleString()} AUD.
              </span>
              <button
                type="button"
                onClick={() => onFilterMainFeedBySource(scanScope === 'all' ? 'all' : scanScope)}
                className="font-mono font-semibold text-[#B8F25A] underline cursor-pointer shrink-0"
              >
                Open in 2x List →
              </button>
            </div>
          )}

          {visibleLeads.length === 0 ? (
            <div className="p-6 text-xs text-[#9AA5B8] space-y-2">
              <div className="font-semibold text-[#F3F5F8]">
                {isLoadingFeed
                  ? 'Polling live Reddit & Cash Converters streams...'
                  : 'No leads matched this filter right now.'}
              </div>
              <p>
                Try clearing the keyword filter or switching to All Leads, or open a direct {currentLoc.city} marketplace link on the right.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#1E2430]">
              {visibleLeads.slice(0, 16).map((lead) => (
                <div
                  key={lead.id}
                  className="px-4 py-3.5 bg-[#141821] hover:bg-[#1A1F2B] transition-colors space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-semibold text-[#F3F5F8] font-display leading-snug line-clamp-1">
                        {lead.title}
                      </h3>
                      <div className="text-[11px] text-[#9AA5B8] line-clamp-1 mt-0.5">
                        {lead.signalReason}
                      </div>
                    </div>
                    <div className="font-mono text-xs font-bold text-[#F3F5F8] tabular-nums shrink-0 text-right">
                      {lead.priceAud !== null ? `$${lead.priceAud.toFixed(2)}` : 'BOLO Lead'}
                      {lead.rrpAud !== null && lead.priceAud !== null && lead.rrpAud > lead.priceAud && (
                        <div className="text-[10px] font-normal text-[#B8F25A]">
                          Was ${lead.rrpAud.toFixed(0)}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 text-[11px] font-mono text-[#7C879B] min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-hidden">
                      <span
                        className={`font-semibold shrink-0 ${
                          lead.sourcePlatform === 'reddit' ? 'text-[#F26C60]' : 'text-[#7EB4FF]'
                        }`}
                      >
                        {lead.sourceBadge}
                      </span>
                      <span aria-hidden="true" className="shrink-0">·</span>
                      <span className="truncate">{formatRelativeAge(lead.postedAt)}</span>
                      {lead.commentCount > 0 && (
                        <>
                          <span aria-hidden="true" className="shrink-0">·</span>
                          <span className="shrink-0">{lead.commentCount} replies</span>
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <a
                        href={lead.sellCompUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#7EB4FF] hover:text-[#B8F25A] hover:underline font-medium"
                      >
                        <span>eBay Comps</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                      <a
                        href={lead.buyUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[#B8F25A] hover:underline font-semibold"
                      >
                        <span>{lead.sourcePlatform === 'reddit' ? 'Thread' : 'Listing'}</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 5 Cols: Pre-Filtered Direct Reseller Marketplace & Reddit Watchers */}
        <aside
          aria-label="Direct Marketplace Watchers"
          className="xl:col-span-5 manifest-sheet divide-y divide-[#232936] xl:sticky xl:top-20"
        >
          <div className="px-4 py-3.5 bg-[#0F1218]">
            <h2 className="text-xs font-bold text-[#F3F5F8] font-mono">
              {currentLoc.city} Budget-Locked Watchers (≤ ${currentBalance.toLocaleString()})
            </h2>
            <p className="text-[11px] text-[#9AA5B8] mt-0.5">
              Direct live search links pre-filtered for your Flip Tier and local pickup radius.
            </p>
          </div>

          <div className="divide-y divide-[#1E2430]">
            {activeWatchLinks.map((watch) => (
              <a
                key={watch.id}
                href={watch.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-3.5 flex items-center justify-between gap-3 bg-[#141821] hover:bg-[#1A1F2B] transition-colors group"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#F3F5F8] group-hover:text-[#B8F25A] transition-colors">
                    {watch.label}
                  </div>
                  <div className="text-[11px] text-[#9AA5B8] line-clamp-1 mt-0.5">
                    {watch.description}
                  </div>
                </div>
                <span className="font-mono text-[11px] font-semibold text-[#7EB4FF] group-hover:text-[#B8F25A] shrink-0 inline-flex items-center gap-0.5">
                  <span>
                    {watch.marketplace === 'Cash Converters AU'
                      ? 'Cashies AU'
                      : watch.marketplace === 'Facebook Marketplace'
                      ? 'FB Market'
                      : watch.marketplace === 'eBay.com.au'
                      ? 'eBay AU'
                      : watch.marketplace.split(' ')[0]}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </a>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};
