import React from 'react';
import { LADDER_STEPS } from '../data/challengeData';
import { soundEngine } from '../services/soundEngine';
import { Check } from 'lucide-react';

interface LadderProgressProps {
  currentBalance: number;
  currentFlip: number;
  onSelectFlip?: (flipNum: number) => void;
}

export const LadderProgress: React.FC<LadderProgressProps> = ({
  currentBalance,
  currentFlip,
  onSelectFlip,
}) => {
  const flipsOnly = LADDER_STEPS.filter((step) => step.flip > 0);
  const progressPct = Math.min(100, Math.round((currentFlip / 10) * 100));

  return (
    <section
      id="ladder-progress-section"
      data-tour-id="ladder-progress"
      aria-label="10-Step Doubling Challenge Ladder"
      className="flex flex-col"
    >
      {/* Active Bankroll Escalator Summary */}
      <div className="px-4 py-4 border-b border-[#232936] space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-[#7C879B]">Active Bankroll</span>
          <span className="text-xs font-mono text-[#9AA5B8] tabular-nums">
            Double {String(currentFlip).padStart(2, '0')} / 10
          </span>
        </div>

        <div className="flex items-baseline gap-2 font-mono tabular-nums">
          <span className="text-2xl font-bold text-[#F3F5F8]">
            ${currentBalance.toLocaleString()}
          </span>
          <span className="text-xs text-[#7C879B]">→</span>
          <span className="text-base font-semibold text-[#B8F25A]">
            ${(currentBalance * 2).toLocaleString()} AUD
          </span>
        </div>

        <div className="w-full h-1 bg-[#1A1F2B] overflow-hidden">
          <div
            className="h-full bg-[#B8F25A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Vertical 10-Double Floor Directory */}
      <div className="divide-y divide-[#1E2430]">
        {flipsOnly.map((step) => {
          const isPassed = currentBalance >= step.targetBalance;
          const isCurrent = step.flip === currentFlip;

          return (
            <button
              key={step.flip}
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick();
                if (onSelectFlip) {
                  onSelectFlip(step.flip);
                }
              }}
              aria-label={`Flip ${step.flip}: Target $${step.targetBalance}`}
              className={`w-full text-left px-4 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                isCurrent
                  ? 'bg-[#B8F25A] text-[#0A0C10]'
                  : isPassed
                  ? 'bg-[#0F1218] text-[#F3F5F8] hover:bg-[#1A1F2B]'
                  : 'bg-[#141821] text-[#F3F5F8] hover:bg-[#0F1218]'
              }`}
            >
              <div className="min-w-0 flex items-center gap-2.5">
                <span
                  className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                    isCurrent
                      ? 'text-[#F26D52]'
                      : isPassed
                      ? 'text-[#B8F25A]'
                      : 'text-[#7C879B]'
                  }`}
                >
                  {String(step.flip).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <div
                    className={`text-xs font-semibold truncate ${
                      isCurrent ? 'text-white' : 'text-[#F3F5F8]'
                    }`}
                  >
                    {step.zone}
                  </div>
                  <div
                    className={`text-[11px] font-mono tabular-nums ${
                      isCurrent ? 'text-[#D0D5DD]' : 'text-[#7C879B]'
                    }`}
                  >
                    ${step.startBalance.toLocaleString()} → ${step.targetBalance.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-1.5">
                {isPassed ? (
                  <Check
                    className={`w-3.5 h-3.5 ${
                      isCurrent ? 'text-[#4ADE80]' : 'text-[#B8F25A]'
                    }`}
                  />
                ) : isCurrent ? (
                  <span className="text-[11px] font-mono text-[#F26D52]">Active</span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
