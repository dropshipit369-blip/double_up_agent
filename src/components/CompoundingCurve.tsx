import React, { useState } from 'react';
import { LADDER_STEPS } from '../data/challengeData';
import { soundEngine } from '../services/soundEngine';

interface CompoundingCurveProps {
  currentFlip: number;
  currentBalance: number;
  onSelectFlip: (flipNum: number) => void;
  compact?: boolean;
}

/**
 * Interactive 10-step exponential compounding curve ($10 -> $10,240 AUD).
 * Hover any bar/node to preview that tier; click to switch your active flip budget immediately.
 */
export const CompoundingCurve: React.FC<CompoundingCurveProps> = ({
  currentFlip,
  onSelectFlip,
  compact = false,
}) => {
  const [hoveredFlip, setHoveredFlip] = useState<number | null>(null);
  const flipsOnly = LADDER_STEPS.filter((s) => s.flip > 0);
  const previewStep =
    flipsOnly.find((s) => s.flip === (hoveredFlip ?? currentFlip)) || flipsOnly[0];

  // Log-visual bar heights so $10..$10,240 shows crisp escalating architectural steps
  const getStepHeightPct = (flipNum: number) => {
    const normalized = flipNum / 10;
    return Math.round(16 + Math.pow(normalized, 1.35) * 84);
  };

  return (
    <div className={compact ? 'space-y-2' : 'space-y-2.5'}>
      <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums">
        <span className="text-[#9AA5B8]">
          {hoveredFlip ? `Preview D${String(previewStep.flip).padStart(2, '0')}` : '10-Step Ladder'}
        </span>
        <span className={hoveredFlip ? 'text-[#B8F25A] font-semibold' : 'text-[#7C879B]'}>
          ${previewStep.startBalance.toLocaleString()} → ${previewStep.targetBalance.toLocaleString()}
        </span>
      </div>

      <div
        role="group"
        aria-label="Interactive 10-step compounding ladder"
        className={`grid grid-cols-10 gap-1 items-end ${compact ? 'h-12' : 'h-14'} pt-1 border-b border-[#232936] pb-1`}
        onMouseLeave={() => setHoveredFlip(null)}
      >
        {flipsOnly.map((step) => {
          const isCurrent = step.flip === currentFlip;
          const isCompleted = step.flip < currentFlip;
          const isHovered = step.flip === hoveredFlip;
          const hPct = getStepHeightPct(step.flip);

          return (
            <button
              key={step.flip}
              type="button"
              onMouseEnter={() => setHoveredFlip(step.flip)}
              onFocus={() => setHoveredFlip(step.flip)}
              onBlur={() => setHoveredFlip(null)}
              onClick={() => {
                soundEngine.playMechanicalClick();
                onSelectFlip(step.flip);
              }}
              aria-label={`Jump to Double ${step.flip}: $${step.startBalance.toLocaleString()} to $${step.targetBalance.toLocaleString()} AUD`}
              aria-pressed={isCurrent}
              className="group h-full flex items-end justify-center cursor-pointer focus-visible:outline-1 focus-visible:outline-[#B8F25A]"
            >
              <span
                className={`block w-full transition-all duration-150 ${
                  isCurrent
                    ? 'bg-[#B8F25A]'
                    : isHovered
                    ? 'bg-[#C8F776]'
                    : isCompleted
                    ? 'bg-[#B8F25A]/45'
                    : 'bg-[#252C3B] group-hover:bg-[#3A455C]'
                }`}
                style={{ height: `${hPct}%` }}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
};
