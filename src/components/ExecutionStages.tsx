import React, { useState } from 'react';
import { Opportunity, VerifiedSaleRecord } from '../types';
import { UserLocationProfile } from '../services/locationService';
import { soundEngine } from '../services/soundEngine';
import { DealSpreadBar } from './DealSpreadBar';
import {
  Lock,
  Check,
  Copy,
  ArrowRight,
  ArrowUpRight,
  Radar,
  Loader2,
} from 'lucide-react';

interface Stage2BuyProps {
  selectedOpp: Opportunity;
  currentLoc: UserLocationProfile;
  unitQty: number;
  unitBuyCost: number;
  unitResalePrice: number;
  isStep2Locked: boolean;
  isScouting: boolean;
  scoutingOppId: number | null;
  copiedId: string | null;
  onCopy: (text: string, key: string) => void;
  onScoutSingleOpportunity?: (oppId: number) => void;
  onOpenSupplierMap?: () => void;
  onConfirmStep2: () => void;
}

export const Stage2BuyView: React.FC<Stage2BuyProps> = ({
  selectedOpp,
  currentLoc,
  unitQty,
  unitBuyCost,
  unitResalePrice,
  isStep2Locked,
  isScouting,
  scoutingOppId,
  copiedId,
  onCopy,
  onScoutSingleOpportunity,
  onOpenSupplierMap,
  onConfirmStep2,
}) => {
  return (
    <div className="manifest-sheet divide-y divide-[#232936]">
      <div className="p-5 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <div className="text-[11px] font-mono text-[#7C879B]">
            Active Item · {currentLoc.city}, {currentLoc.state}
          </div>
          <h2 className="text-lg font-bold text-[#F3F5F8] font-display leading-snug">
            {selectedOpp.exactProductSku || selectedOpp.title}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onScoutSingleOpportunity && (
            <button
              type="button"
              disabled={scoutingOppId === selectedOpp.id || isScouting}
              onClick={() => {
                soundEngine.playMechanicalClick();
                onScoutSingleOpportunity(selectedOpp.id);
              }}
              className="px-3 py-2 text-xs font-semibold manifest-btn-secondary inline-flex items-center gap-1.5 cursor-pointer"
            >
              {scoutingOppId === selectedOpp.id || isScouting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#B8F25A]" />
              ) : (
                <Radar className="w-3.5 h-3.5 text-[#7EB4FF]" />
              )}
              <span>Verify Stock</span>
            </button>
          )}

          {selectedOpp.buyUrl && (
            <a
              href={selectedOpp.buyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>{selectedOpp.buyLinkLabel || 'Open Buy Link'}</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}

          {selectedOpp.sellCompUrl && (
            <a
              href={selectedOpp.sellCompUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 text-xs font-semibold manifest-btn-secondary text-[#7EB4FF] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>eBay Sold Comps</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
        {selectedOpp.how.map((stepText, idx) => (
          <div
            key={idx}
            className="p-3.5 bg-[#0D1016] border border-[#232936] flex items-start gap-2.5 text-xs text-[#C8D0DD]"
          >
            <span className="font-mono font-bold text-[#B8F25A] shrink-0">0{idx + 1}</span>
            <span className="leading-snug">{stepText}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#232936] bg-[#0F1218]">
        <div className="p-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-[11px] text-[#7C879B]">Max Capital</div>
            <div className="text-lg font-bold font-mono text-[#F3F5F8] tabular-nums">
              ${selectedOpp.capitalRequired.toLocaleString()} AUD
            </div>
          </div>
          <button
            type="button"
            onClick={() => onCopy(selectedOpp.exactProductSku || selectedOpp.title, 'sourcing-sku')}
            className="text-xs font-semibold text-[#7EB4FF] hover:text-[#B8F25A] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            {copiedId === 'sourcing-sku' ? <Check className="w-3.5 h-3.5 text-[#B8F25A]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedId === 'sourcing-sku' ? 'Copied' : 'Copy SKU'}</span>
          </button>
        </div>

        <div className="p-4 space-y-2">
          <div className="text-[11px] text-[#7C879B]">Target Spread</div>
          <div className="text-sm font-bold font-mono text-[#B8F25A] tabular-nums">
            {unitQty}x @ ${unitBuyCost.toFixed(2)} → ${unitResalePrice.toFixed(2)}
          </div>
          <DealSpreadBar
            buyCost={unitBuyCost * unitQty}
            estimatedResale={unitResalePrice * unitQty}
            heightClass="h-1"
          />
        </div>

        <div className="p-4 flex items-center justify-between gap-3">
          {onOpenSupplierMap && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick();
                onOpenSupplierMap();
              }}
              className="text-xs font-semibold text-[#F3F5F8] hover:text-[#B8F25A] underline cursor-pointer"
            >
              {currentLoc.city} Map
            </button>
          )}
          {!isStep2Locked && (
            <button
              type="button"
              onClick={onConfirmStep2}
              className="px-4 py-2 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ml-auto"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Confirm Bought → Step 3</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface Stage3ListProps {
  ebaySeoTitle: string;
  marketplaceBulletSpec: string;
  unitBuyCost: number;
  unitResalePrice: number;
  unitQty: number;
  onChangeBuyCost: (val: number) => void;
  onChangeResalePrice: (val: number) => void;
  onChangeQty: (val: number) => void;
  copiedId: string | null;
  onCopy: (text: string, key: string) => void;
  isStep3Locked: boolean;
  onConfirmStep3: () => void;
}

export const Stage3ListView: React.FC<Stage3ListProps> = ({
  ebaySeoTitle,
  marketplaceBulletSpec,
  unitBuyCost,
  unitResalePrice,
  unitQty,
  onChangeBuyCost,
  onChangeResalePrice,
  onChangeQty,
  copiedId,
  onCopy,
  isStep3Locked,
  onConfirmStep3,
}) => {
  const grossRevenue = unitResalePrice * unitQty;
  const totalBuyCost = unitBuyCost * unitQty;
  const marketplaceFees = grossRevenue * 0.134;
  const netProfitTotal = grossRevenue - totalBuyCost - marketplaceFees;

  return (
    <div className="manifest-sheet divide-y divide-[#232936]">
      <div className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#F3F5F8] font-display">
            eBay.com.au Copy &amp; 13.4% Fee Worksheet
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-0.5">
            Copy listing text and verify post-fee margin before publishing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onCopy(`${ebaySeoTitle}\n\n${marketplaceBulletSpec}`, 'full-listing')}
            className="px-3.5 py-2 text-xs font-semibold manifest-btn-secondary inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedId === 'full-listing' ? (
              <Check className="w-3.5 h-3.5 text-[#B8F25A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedId === 'full-listing' ? 'Copied' : 'Copy Full Listing'}</span>
          </button>

          {!isStep3Locked && (
            <button
              type="button"
              onClick={onConfirmStep3}
              className="px-4 py-2 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Mark Listed → Step 4</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-[#232936]">
        <div className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#F3F5F8]">eBay SEO Title</span>
            <button
              type="button"
              onClick={() => onCopy(ebaySeoTitle, 'seo-title')}
              className="text-xs font-semibold text-[#7EB4FF] hover:text-[#B8F25A] hover:underline cursor-pointer"
            >
              {copiedId === 'seo-title' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <div className="p-3 bg-[#0D1016] border border-[#232936] font-mono text-xs text-[#F3F5F8]">
            {ebaySeoTitle}
          </div>
          <div className="text-xs font-semibold text-[#F3F5F8] pt-1">Dispatch Bullet Specs</div>
          <pre className="p-3.5 bg-[#0D1016] border border-[#232936] text-xs text-[#C8D0DD] whitespace-pre-wrap font-sans leading-relaxed">
            {marketplaceBulletSpec}
          </pre>
        </div>

        <div className="p-5 space-y-4">
          <div className="text-xs font-semibold text-[#F3F5F8]">
            Net Margin Calculator (13.4% eBay AU Fee)
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 block">
              <span className="text-[11px] font-mono text-[#7C879B] block">Buy (AUD)</span>
              <input
                type="number"
                step="0.5"
                value={unitBuyCost}
                onChange={(e) => onChangeBuyCost(Number(e.target.value))}
                className="w-full px-2.5 py-2 bg-[#0D1016] border border-[#232936] focus:border-[#B8F25A] focus:outline-none font-mono text-sm font-semibold text-[#F3F5F8] tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] font-mono text-[#7C879B] block">Sell (AUD)</span>
              <input
                type="number"
                step="0.5"
                value={unitResalePrice}
                onChange={(e) => onChangeResalePrice(Number(e.target.value))}
                className="w-full px-2.5 py-2 bg-[#0D1016] border border-[#232936] focus:border-[#B8F25A] focus:outline-none font-mono text-sm font-semibold text-[#F3F5F8] tabular-nums"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[11px] font-mono text-[#7C879B] block">Units</span>
              <input
                type="number"
                min="1"
                value={unitQty}
                onChange={(e) => onChangeQty(Math.max(1, Number(e.target.value)))}
                className="w-full px-2.5 py-2 bg-[#0D1016] border border-[#232936] focus:border-[#B8F25A] focus:outline-none font-mono text-sm font-semibold text-[#F3F5F8] tabular-nums"
              />
            </label>
          </div>

          <DealSpreadBar
            buyCost={totalBuyCost}
            estimatedResale={grossRevenue}
            showLegend
            heightClass="h-2"
          />

          <div className="border-t border-[#232936] divide-y divide-[#1E2430] text-xs font-mono tabular-nums">
            <div className="py-2 flex justify-between">
              <span className="text-[#9AA5B8]">Gross Revenue</span>
              <span className="font-semibold text-[#F3F5F8]">${grossRevenue.toFixed(2)} AUD</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-[#9AA5B8]">Acquisition Cost</span>
              <span className="text-[#F26C60]">-${totalBuyCost.toFixed(2)} AUD</span>
            </div>
            <div className="py-2 flex justify-between">
              <span className="text-[#9AA5B8]">Marketplace Fees (13.4%)</span>
              <span className="text-[#F0B45A]">-${marketplaceFees.toFixed(2)} AUD</span>
            </div>
            <div className="py-2.5 flex justify-between text-sm font-bold">
              <span className="text-[#F3F5F8]">Net Profit</span>
              <span className={netProfitTotal >= 0 ? 'text-[#B8F25A]' : 'text-[#F26C60]'}>
                {netProfitTotal >= 0 ? '+' : ''}${netProfitTotal.toFixed(2)} AUD
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface Stage4PackProps {
  currentFlip: number;
  isStep4Locked: boolean;
  onConfirmStep4: () => void;
}

export const Stage4PackView: React.FC<Stage4PackProps> = ({
  currentFlip,
  isStep4Locked,
  onConfirmStep4,
}) => {
  return (
    <div className="manifest-sheet divide-y divide-[#232936]">
      <div className="p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#F3F5F8] font-display">
            AusPost &amp; Sendle Fulfillment Checklist
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-0.5">
            Prep stock for fast tracked dispatch to unlock payouts cleanly.
          </p>
        </div>

        {!isStep4Locked && (
          <button
            type="button"
            onClick={onConfirmStep4}
            className="px-4 py-2 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Confirm Packed → Step 5</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[#232936]">
        <div className="p-5 space-y-1.5">
          <div className="font-mono text-xs font-bold text-[#B8F25A]">01</div>
          <h3 className="text-sm font-bold text-[#F3F5F8] font-display">Clean &amp; Serial-Log</h3>
          <p className="text-xs text-[#9AA5B8] leading-relaxed">
            Remove store stickers cleanly and photograph serial numbers or EAN barcodes before sealing.
          </p>
        </div>
        <div className="p-5 space-y-1.5">
          <div className="font-mono text-xs font-bold text-[#B8F25A]">02</div>
          <h3 className="text-sm font-bold text-[#F3F5F8] font-display">Lowest AU Postage Tier</h3>
          <p className="text-xs text-[#9AA5B8] leading-relaxed">
            Under 20mm thick: Tracked Letter ($2.60–$5.50). Under 500g: Small AusPost Satchel or Sendle.
          </p>
        </div>
        <div className="p-5 space-y-1.5">
          <div className="font-mono text-xs font-bold text-[#B8F25A]">03</div>
          <h3 className="text-sm font-bold text-[#F3F5F8] font-display">Same-Day Tracking</h3>
          <p className="text-xs text-[#9AA5B8] leading-relaxed">
            Upload tracking right away to speed up eBay payout release for Double #{currentFlip + 1}.
          </p>
        </div>
      </div>
    </div>
  );
};

interface Stage5SalesProps {
  currentFlip: number;
  targetBalance: number;
  salesProgress: {
    flipSales: VerifiedSaleRecord[];
    salesCount: number;
    grossProceeds: number;
    progressPct: number;
    targetReached: boolean;
  };
  isTargetMet: boolean;
  webhookSource: 'gumroad' | 'stripe';
  onChangeWebhookSource: (val: 'gumroad' | 'stripe') => void;
  saleAmountInput: number;
  onChangeSaleAmount: (val: number) => void;
  isVerifyingWebhook: boolean;
  onVerifySale: () => void;
  onPollTelemetry: () => void;
  onTriggerDoubleCelebration: () => void;
  resellingScripts: {
    ebay_offer: string;
    fb_local: string;
    amazon_fbm: string;
  };
  copiedId: string | null;
  onCopy: (text: string, key: string) => void;
}

export const Stage5SalesView: React.FC<Stage5SalesProps> = ({
  currentFlip,
  targetBalance,
  salesProgress,
  isTargetMet,
  webhookSource,
  onChangeWebhookSource,
  saleAmountInput,
  onChangeSaleAmount,
  isVerifyingWebhook,
  onVerifySale,
  onPollTelemetry,
  onTriggerDoubleCelebration,
  resellingScripts,
  copiedId,
  onCopy,
}) => {
  const [stage5Tab, setStage5Tab] = useState<'receipts' | 'scripts'>('receipts');
  const [activeTrafficChannel, setActiveTrafficChannel] = useState<
    'ebay_offer' | 'fb_local' | 'amazon_fbm'
  >('ebay_offer');

  return (
    <div
      className={`manifest-sheet divide-y divide-[#232936] ${
        isTargetMet ? 'sale-threshold-pulse border-[#B8F25A]' : ''
      }`}
    >
      <div className="p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono text-[#7C879B]">
            Double {String(currentFlip).padStart(2, '0')} Receipts Progress
          </div>
          <h2 className="text-xl font-bold text-[#F3F5F8] font-display tabular-nums mt-0.5">
            ${salesProgress.grossProceeds.toFixed(2)} / ${targetBalance.toFixed(2)} AUD Verified
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Sale Channel"
            value={webhookSource}
            onChange={(e) => onChangeWebhookSource(e.target.value as 'gumroad' | 'stripe')}
            className="px-2.5 py-2 bg-[#0D1016] border border-[#232936] text-xs font-mono text-[#F3F5F8]"
          >
            <option value="stripe">eBay.com.au Order</option>
            <option value="gumroad">Amazon.com.au / Local</option>
          </select>

          <div className="flex items-center bg-[#0D1016] border border-[#232936] px-2.5">
            <span className="text-xs font-mono text-[#7C879B] mr-1">$</span>
            <input
              type="number"
              step="0.5"
              aria-label="Verified Sale Amount AUD"
              value={saleAmountInput}
              onChange={(e) => onChangeSaleAmount(Number(e.target.value))}
              className="w-20 py-2 bg-transparent font-mono text-xs font-semibold text-[#F3F5F8] tabular-nums focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={isVerifyingWebhook}
            onClick={onVerifySale}
            className="px-4 py-2 text-xs font-bold manifest-btn-primary cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {isVerifyingWebhook ? 'Verifying...' : 'Verify Live Sale'}
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playMechanicalClick();
              onPollTelemetry();
            }}
            className="px-3 py-2 text-xs font-medium manifest-btn-secondary cursor-pointer"
          >
            Sync
          </button>
        </div>
      </div>

      <div className="px-5 py-3.5 bg-[#0F1218] space-y-2">
        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
          <span className="text-[#9AA5B8]">{salesProgress.salesCount} Verified Orders Logged</span>
          <span className="font-semibold text-[#B8F25A]">
            {salesProgress.progressPct}% of Double Target
          </span>
        </div>
        <div className="w-full h-2 bg-[#1C222E] overflow-hidden">
          <div
            className="h-full bg-[#B8F25A] transition-all duration-300"
            style={{ width: `${salesProgress.progressPct}%` }}
          />
        </div>

        {isTargetMet && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#B8F25A]">
              2x Target Reached — settle Double #{currentFlip} and unlock ${targetBalance.toLocaleString()} AUD.
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playVaultLock();
                onTriggerDoubleCelebration();
              }}
              className="px-4 py-2 text-xs font-bold manifest-btn-primary inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span>Settle Double #{currentFlip}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="px-5 py-2.5 bg-[#141821] flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => {
            soundEngine.playMechanicalClick();
            setStage5Tab('receipts');
          }}
          className={`px-3 py-1.5 font-medium cursor-pointer transition-colors ${
            stage5Tab === 'receipts'
              ? 'bg-[#B8F25A] text-[#0A0C10] font-bold'
              : 'text-[#9AA5B8] hover:bg-[#1A1F2B] hover:text-[#F3F5F8]'
          }`}
        >
          Verified Receipts ({salesProgress.flipSales.length})
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playMechanicalClick();
            setStage5Tab('scripts');
          }}
          className={`px-3 py-1.5 font-medium cursor-pointer transition-colors ${
            stage5Tab === 'scripts'
              ? 'bg-[#B8F25A] text-[#0A0C10] font-bold'
              : 'text-[#9AA5B8] hover:bg-[#1A1F2B] hover:text-[#F3F5F8]'
          }`}
        >
          Buyer Message Scripts
        </button>
      </div>

      {stage5Tab === 'receipts' ? (
        <div className="p-5">
          {salesProgress.flipSales.length === 0 ? (
            <div className="p-4 bg-[#0D1016] border border-[#232936] text-xs text-[#9AA5B8]">
              No verified sales logged for Double #{currentFlip} yet. Log each completed order above.
            </div>
          ) : (
            <div className="divide-y divide-[#1E2430] border border-[#232936]">
              {salesProgress.flipSales.slice(0, 8).map((sale) => (
                <div
                  key={sale.sale_id}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs bg-[#0D1016]"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#F3F5F8] truncate">{sale.productTitle}</div>
                    <div className="font-mono text-[10px] text-[#7C879B]">
                      {sale.sale_id} · {sale.buyerEmailMask}
                    </div>
                  </div>
                  <div className="font-mono font-bold text-[#B8F25A] tabular-nums shrink-0">
                    +${sale.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center border border-[#232936] divide-x divide-[#232936] text-xs">
              {(
                [
                  { id: 'ebay_offer', label: 'eBay Offer' },
                  { id: 'fb_local', label: 'Local Pickup' },
                  { id: 'amazon_fbm', label: 'Amazon AU' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTrafficChannel(tab.id)}
                  className={`px-3 py-1.5 cursor-pointer transition-colors ${
                    activeTrafficChannel === tab.id
                      ? 'bg-[#B8F25A] text-[#0A0C10] font-bold'
                      : 'bg-[#0D1016] text-[#9AA5B8] hover:text-[#F3F5F8]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onCopy(resellingScripts[activeTrafficChannel], 'buyer-script')}
              className="text-xs font-semibold text-[#7EB4FF] hover:text-[#B8F25A] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedId === 'buyer-script' ? (
                <Check className="w-3.5 h-3.5 text-[#B8F25A]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'buyer-script' ? 'Copied Script' : 'Copy Script'}</span>
            </button>
          </div>

          <pre className="p-4 bg-[#0D1016] border border-[#232936] text-xs text-[#C8D0DD] whitespace-pre-wrap font-sans leading-relaxed">
            {resellingScripts[activeTrafficChannel]}
          </pre>
        </div>
      )}
    </div>
  );
};
