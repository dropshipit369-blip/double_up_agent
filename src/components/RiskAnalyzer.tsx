import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Opportunity, RiskScore } from '../types';
import { soundEngine } from '../services/soundEngine';
import { DealSpreadBar } from './DealSpreadBar';
import { ArrowUpRight, BookmarkPlus, ArrowRight } from 'lucide-react';

interface RiskAnalyzerProps {
  opportunity: Opportunity;
  score: RiskScore;
  currentBalance: number;
  allOpportunities?: Opportunity[];
  allScores?: RiskScore[];
  onSelectOpp?: (id: number) => void;
  onSaveDeal?: () => void;
  savingDealStatus?: string | null;
  onLockAndContinue?: () => void;
  isStep1Locked?: boolean;
}

type InspectorTab = 'overview' | 'math' | 'steps';

export const RiskAnalyzer: React.FC<RiskAnalyzerProps> = ({
  opportunity,
  score,
  currentBalance,
  onSaveDeal,
  savingDealStatus,
  onLockAndContinue,
  isStep1Locked = false,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('overview');

  const capitalAtRisk = Math.min(currentBalance, opportunity.capitalRequired);
  const capitalRatio = currentBalance > 0 ? (capitalAtRisk / currentBalance) * 100 : 0;

  const ruinProbability = Math.round(
    capitalRatio === 0
      ? Math.min(score.lossRisk, 5)
      : Math.min(99, score.lossRisk * 0.7 + capitalRatio * 0.3)
  );

  const speedPenalty = (100 - score.speed) * 0.4;
  const effortWeight = score.effort === 'H' ? 25 : score.effort === 'M' ? 12 : 5;
  const volatilityScore = Math.min(
    100,
    Math.round(score.lossRisk * 0.3 + speedPenalty + effortWeight)
  );

  let riskLabel = 'Low Risk';
  let riskTextClass = 'text-[#B8F25A]';
  let barColorClass = 'bg-[#B8F25A]';

  if (ruinProbability >= 65) {
    riskLabel = 'High Risk';
    riskTextClass = 'text-[#F26C60]';
    barColorClass = 'bg-[#F26C60]';
  } else if (ruinProbability >= 35) {
    riskLabel = 'Elevated Risk';
    riskTextClass = 'text-[#F0B45A]';
    barColorClass = 'bg-[#F0B45A]';
  } else if (ruinProbability >= 15) {
    riskLabel = 'Moderate Risk';
    riskTextClass = 'text-[#7EB4FF]';
    barColorClass = 'bg-[#7EB4FF]';
  }

  const cashRemainingIfLost = Math.max(0, currentBalance - capitalAtRisk);
  const scout = opportunity.scoutVerification;
  const liveMeta = opportunity.listingOrigin === 'LIVE_FEED' ? opportunity.liveFeedMeta : undefined;
  const evalData = liveMeta?.evaluation;

  const numericBuy =
    liveMeta?.priceAud !== null && liveMeta?.priceAud !== undefined
      ? liveMeta.priceAud
      : typeof opportunity.unitBuyPrice === 'number'
      ? opportunity.unitBuyPrice
      : opportunity.capitalRequired;

  const numericResale =
    evalData?.estimatedResaleAud
      ? evalData.estimatedResaleAud
      : typeof opportunity.unitSellPrice === 'number'
      ? opportunity.unitSellPrice
      : numericBuy * 2;

  const buyDisplay =
    liveMeta?.priceAud !== null && liveMeta?.priceAud !== undefined
      ? `$${liveMeta.priceAud.toFixed(2)}`
      : typeof opportunity.unitBuyPrice === 'number'
      ? `$${opportunity.unitBuyPrice.toFixed(2)}`
      : `$${opportunity.capitalRequired.toFixed(0)}`;

  const resaleDisplay = evalData?.estimatedResaleAud
    ? `$${evalData.estimatedResaleAud.toFixed(2)}`
    : typeof opportunity.unitSellPrice === 'number'
    ? `$${opportunity.unitSellPrice.toFixed(2)}`
    : opportunity.expectedReturn;

  const multipleDisplay = evalData?.bestNetMultiple
    ? `${evalData.bestNetMultiple.toFixed(2)}x net`
    : `${score.doublePct}% 2x`;

  return (
    <aside
      aria-label="Deal Inspector"
      className="manifest-sheet flex flex-col divide-y divide-[#232936]"
    >
      {/* Header & Direct Action Controls */}
      <div className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono min-w-0">
          {liveMeta ? (
            <span
              className={`font-semibold truncate min-w-0 ${
                evalData?.verdict === 'QUALIFIED_2X' ? 'text-[#B8F25A]' : 'text-[#F0B45A]'
              }`}
            >
              {evalData?.verdict === 'QUALIFIED_2X' ? 'Qualified 2x' : 'Near 2x'} · {liveMeta.merchantName}
            </span>
          ) : (
            <span className="font-semibold text-[#F0B45A] truncate">Playbook Template</span>
          )}
          <span className={`font-semibold whitespace-nowrap shrink-0 ${riskTextClass}`}>{riskLabel}</span>
        </div>

        <h4 className="text-base font-bold text-[#F3F5F8] font-display leading-snug line-clamp-2">
          {opportunity.title}
        </h4>

        {/* Spread Readout */}
        <div className="grid grid-cols-3 border border-[#232936] bg-[#0D1016] divide-x divide-[#232936] text-center">
          <div className="p-3">
            <div className="text-[10px] text-[#7C879B] font-mono">Buy Cost</div>
            <div className="text-sm font-bold font-mono text-[#F3F5F8] tabular-nums mt-0.5">
              {buyDisplay}
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] text-[#7C879B] font-mono">Est. Resale</div>
            <div className="text-sm font-bold font-mono text-[#B8F25A] tabular-nums mt-0.5 truncate px-1">
              {resaleDisplay}
            </div>
          </div>
          <div className="p-3">
            <div className="text-[10px] text-[#7C879B] font-mono">Return</div>
            <div
              className={`text-sm font-bold font-mono tabular-nums mt-0.5 whitespace-nowrap ${
                evalData?.bestNetMultiple && evalData.bestNetMultiple >= 2
                  ? 'text-[#B8F25A]'
                  : 'text-[#F0B45A]'
              }`}
            >
              {multipleDisplay}
            </div>
          </div>
        </div>

        <DealSpreadBar
          buyCost={numericBuy}
          estimatedResale={numericResale}
          showLegend
          heightClass="h-2"
        />

        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {opportunity.buyUrl && (
            <a
              href={opportunity.buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={liveMeta ? `Buy at ${liveMeta.merchantName}` : 'Open Buy Link'}
              className="flex-1 min-w-[110px] overflow-hidden inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-bold manifest-btn-primary whitespace-nowrap"
            >
              <span className="truncate">{liveMeta ? 'Buy Listing' : 'Open Buy Link'}</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
            </a>
          )}
          {opportunity.sellCompUrl && (
            <a
              href={opportunity.sellCompUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-semibold manifest-btn-secondary text-[#7EB4FF] whitespace-nowrap"
            >
              <span>eBay Comps</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
          {onSaveDeal && (
            <button
              type="button"
              onClick={onSaveDeal}
              title="Save deal to watchlist"
              className="inline-flex items-center justify-center gap-1 px-3 py-2.5 text-xs font-medium manifest-btn-secondary cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>{savingDealStatus || 'Save'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sliding Inspector Sub-Tabs */}
      <div className="grid grid-cols-3 bg-[#0F1218] divide-x divide-[#232936] text-xs font-medium">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'math', label: 'Risk & Math' },
            { id: 'steps', label: 'Action Steps' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick();
                setActiveTab(tab.id);
              }}
              className={`relative py-2.5 text-center transition-colors cursor-pointer ${
                isActive ? 'bg-[#141821] text-[#F3F5F8] font-semibold' : 'text-[#7C879B] hover:text-[#F3F5F8]'
              }`}
            >
              <span>{tab.label}</span>
              {isActive && (
                <motion.span
                  layoutId="inspectorTabRule"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#B8F25A]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="p-5 space-y-4">
          <div className="grid grid-cols-3 divide-x divide-[#232936] border border-[#232936] bg-[#0D1016]">
            <div className="p-3">
              <div className="text-[11px] text-[#7C879B]">At Risk</div>
              <div className="text-base font-bold font-mono text-[#F3F5F8] tabular-nums mt-0.5">
                ${capitalAtRisk.toLocaleString()}
              </div>
              <div className="text-[10px] font-mono text-[#7C879B] tabular-nums">
                {capitalRatio.toFixed(0)}% bankroll
              </div>
            </div>

            <div className="p-3">
              <div className="text-[11px] text-[#7C879B]">Safe Floor</div>
              <div className="text-base font-bold font-mono text-[#B8F25A] tabular-nums mt-0.5">
                ${cashRemainingIfLost.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#7C879B]">Protected</div>
            </div>

            <div className="p-3">
              <div className="text-[11px] text-[#7C879B]">2x Odds</div>
              <div className="text-base font-bold font-mono text-[#F3F5F8] tabular-nums mt-0.5">
                {score.doublePct}%
              </div>
              <div className="text-[10px] font-mono text-[#9AA5B8]">{score.verdict}</div>
            </div>
          </div>

          {evalData && (
            <div className="p-3.5 bg-[#0D1016] border border-[#232936] text-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                <span className="text-[#7C879B] shrink-0">Best Exit Channel</span>
                <span className="font-semibold text-[#F3F5F8] text-right truncate">
                  {evalData.bestChannel}
                </span>
              </div>
              {evalData.discountPct !== null && (
                <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                  <span className="text-[#7C879B]">Discount vs RRP</span>
                  <span className="font-semibold text-[#B8F25A] tabular-nums">
                    {evalData.discountPct}% off (RRP ${liveMeta?.rrpAud?.toFixed(0) ?? '—'})
                  </span>
                </div>
              )}
            </div>
          )}

          {onLockAndContinue && (
            <button
              type="button"
              onClick={onLockAndContinue}
              className="w-full py-2.5 px-4 text-xs font-bold manifest-btn-ink inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isStep1Locked ? 'Proceed to Step 2: Buy Stock' : 'Lock Deal & Proceed to Step 2'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Tab 2: Risk & Math */}
      {activeTab === 'math' && (
        <div className="p-5 space-y-4">
          {evalData && (
            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono tabular-nums">
              <div className="p-3 bg-[#0D1016] border border-[#232936]">
                <div className="text-[10px] text-[#7C879B]">eBay Net (After 13.4%)</div>
                <div className="font-bold text-[#F3F5F8] mt-0.5">
                  ${evalData.ebayNetPayoutAud?.toFixed(2) ?? '—'} ({evalData.ebayNetMultiple?.toFixed(2) ?? '—'}x)
                </div>
              </div>
              <div className="p-3 bg-[#0D1016] border border-[#232936]">
                <div className="text-[10px] text-[#7C879B]">Local Cash / PayID</div>
                <div className="font-bold text-[#B8F25A] mt-0.5">
                  ${evalData.localNetPayoutAud?.toFixed(2) ?? '—'} ({evalData.localNetMultiple?.toFixed(2) ?? '—'}x)
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9AA5B8]">Downside Exposure</span>
              <span className={`font-mono font-semibold tabular-nums ${riskTextClass}`}>
                {ruinProbability}%
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#1C222E] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${barColorClass}`}
                style={{ width: `${ruinProbability}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#9AA5B8]">Execution Complexity</span>
              <span className="font-mono font-semibold text-[#F3F5F8] tabular-nums">
                {volatilityScore}/100
              </span>
            </div>
            <div className="w-full h-1.5 bg-[#1C222E] overflow-hidden">
              <div
                className="h-full bg-[#F3F5F8] transition-all duration-300"
                style={{ width: `${volatilityScore}%` }}
              />
            </div>
          </div>

          <p className="text-xs text-[#9AA5B8] leading-relaxed">
            <strong className="text-[#F3F5F8]">Stress test:</strong>{' '}
            {capitalAtRisk === 0
              ? `Zero upfront capital risk.`
              : `If unsold, cash falls from $${currentBalance.toLocaleString()} to $${cashRemainingIfLost.toLocaleString()} (${capitalRatio.toFixed(0)}% exposure).`}
          </p>
        </div>
      )}

      {/* Tab 3: Action Steps & Comments */}
      {activeTab === 'steps' && (
        <div className="p-5 space-y-3 text-xs">
          <div className="space-y-2">
            {opportunity.how.slice(0, 4).map((stepText, idx) => (
              <div
                key={idx}
                className="p-3 bg-[#0D1016] border border-[#232936] flex items-start gap-2.5 text-[#C8D0DD]"
              >
                <span className="font-mono font-bold text-[#B8F25A] shrink-0">
                  0{idx + 1}
                </span>
                <span className="leading-snug">{stepText}</span>
              </div>
            ))}
          </div>

          {liveMeta?.sourceDealUrl && (
            <a
              href={liveMeta.sourceDealUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#7EB4FF] hover:text-[#B8F25A] hover:underline"
            >
              <span>
                {liveMeta.sourcePlatform === 'reddit'
                  ? `Read ${liveMeta.sourceBadge || 'Reddit'} Thread (${liveMeta.commentCount})`
                  : liveMeta.sourcePlatform === 'marketplace'
                  ? `Inspect ${liveMeta.sourceBadge || 'Marketplace'} Listing`
                  : `Read Store Stock Comments (${liveMeta.commentCount})`}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}

          {scout && (
            <div className="pt-2.5 border-t border-[#232936] space-y-1">
              <div className="font-mono text-[11px] font-semibold text-[#B8F25A]">
                Scout Live: {scout.stockStatus.replace(/_/g, ' ')} · {scout.retailerName}
              </div>
              <p className="text-[#9AA5B8]">{scout.stockNotes}</p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
