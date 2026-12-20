import React from 'react';

interface DealSpreadBarProps {
  buyCost: number;
  estimatedResale: number;
  feeRate?: number;
  showLegend?: boolean;
  heightClass?: string;
}

/**
 * Proportional multi-segment arbitrage spread instrument:
 * Buy Cost | Marketplace Fee Slice | Net Take-Home Profit
 */
export const DealSpreadBar: React.FC<DealSpreadBarProps> = ({
  buyCost,
  estimatedResale,
  feeRate = 0.134,
  showLegend = false,
  heightClass = 'h-1.5',
}) => {
  if (!(estimatedResale > 0) || !(buyCost >= 0)) return null;

  const feeCost = estimatedResale * feeRate;
  const netProfit = Math.max(0, estimatedResale - buyCost - feeCost);
  const totalBase = Math.max(estimatedResale, buyCost + feeCost);

  const buyPct = Math.min(100, Math.max(0, (buyCost / totalBase) * 100));
  const feePct = Math.min(100 - buyPct, Math.max(0, (feeCost / totalBase) * 100));
  const netPct = Math.min(100 - buyPct - feePct, Math.max(0, (netProfit / totalBase) * 100));

  return (
    <div className="space-y-1.5">
      <div
        className={`w-full ${heightClass} bg-[#1C222E] flex overflow-hidden`}
        role="img"
        aria-label={`Spread breakdown: Buy $${buyCost.toFixed(0)}, Fees $${feeCost.toFixed(0)}, Net Profit $${netProfit.toFixed(0)}`}
      >
        <div
          className="h-full bg-[#4B566B] transition-all duration-300"
          style={{ width: `${buyPct}%` }}
        />
        <div
          className="h-full bg-[#F0B45A]/75 transition-all duration-300"
          style={{ width: `${feePct}%` }}
        />
        <div
          className="h-full bg-[#B8F25A] transition-all duration-300"
          style={{ width: `${netPct}%` }}
        />
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono tabular-nums text-[#9AA5B8]">
          <span>Buy ${buyCost.toFixed(0)}</span>
          <span className="text-[#F0B45A]">Fee ${feeCost.toFixed(0)}</span>
          <span className="text-[#B8F25A] font-semibold">Net +${netProfit.toFixed(0)}</span>
        </div>
      )}
    </div>
  );
};
