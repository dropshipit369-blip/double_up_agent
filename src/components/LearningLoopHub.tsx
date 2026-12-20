import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { LearningLoopState, FlipLogEntry } from '../types';
import {
  TrendingUp,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Layers,
  Sliders,
  Zap,
  Info,
} from 'lucide-react';

interface LearningLoopHubProps {
  learningState: LearningLoopState;
  logs: FlipLogEntry[];
  currentBalance: number;
  currentFlip: number;
  onSimulateOutcome: (newLog: FlipLogEntry) => void;
  onRetrainNextCycle: () => void;
}

export const LearningLoopHub: React.FC<LearningLoopHubProps> = ({
  learningState,
  logs,
  currentBalance,
  onSimulateOutcome,
  onRetrainNextCycle,
}) => {
  const [activeTab, setActiveTab] = useState<'matrix' | 'rules' | 'sandbox'>('matrix');
  const [simPlayTitle, setSimPlayTitle] = useState('JB Hi-Fi Clearance Headphone Arbitrage');
  const [simCategory, setSimCategory] = useState('Physical Goods Resale');
  const [simResult, setSimResult] = useState<'SUCCESS' | 'FAIL'>('SUCCESS');
  const [simHours, setSimHours] = useState(14);
  const [simNotes, setSimNotes] = useState(
    'Sold via eBay.com.au Buy It Now within 14 hours; AusPost satchel dispatched same afternoon.'
  );
  const [justSimulated, setJustSimulated] = useState<string | null>(null);

  const handleSimulateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const simEntry: FlipLogEntry = {
      flipNumber: logs.length + 1,
      day: logs.length + 1,
      balanceBefore: currentBalance,
      balanceAfter: simResult === 'SUCCESS' ? currentBalance * 2 : currentBalance,
      targetBalance: currentBalance * 2,
      playTitle: simPlayTitle,
      playCategory: simCategory,
      result: simResult,
      timeTakenHours: Number(simHours) || 20,
      contentPosted: true,
      notes: simNotes,
    };

    onSimulateOutcome(simEntry);
    setJustSimulated(
      `Logged ${simResult} for "${simPlayTitle}". Category policy weights and next manifest rankings updated.`
    );
    setTimeout(() => setJustSimulated(null), 4000);
  };

  const handlePreset = (type: 'clearance_win' | 'slow_stock_fail' | 'wholesale_win') => {
    if (type === 'clearance_win') {
      setSimPlayTitle('Officeworks Clearance Ink & Label Bundle');
      setSimCategory('Retail Clearance Arbitrage');
      setSimResult('SUCCESS');
      setSimHours(11);
      setSimNotes('Bought at 65% off local clearance shelf; sold same day on eBay.com.au.');
    } else if (type === 'slow_stock_fail') {
      setSimPlayTitle('Unbranded Homewares Liquidation Lot');
      setSimCategory('Physical Goods Resale');
      setSimResult('FAIL');
      setSimHours(32);
      setSimNotes('Low sell-through velocity; cash remained tied up past the 24h cycle.');
    } else if (type === 'wholesale_win') {
      setSimPlayTitle('Wholesale 10-Pack USB-C GaN Chargers');
      setSimCategory('Wholesale Bulk Resell');
      setSimResult('SUCCESS');
      setSimHours(16);
      setSimNotes('Cleared 8 of 10 units on eBay AU & Amazon AU within 16 hours.');
    }
  };

  const categories = Object.values(learningState.categoryPerformance);

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#353F54]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9AA5B8]">
            EMPIRICAL POLICY ENGINE · ADAPTIVE WEIGHTING
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F5F8] font-display tracking-tight mt-1">
            Flip Analytics &amp; Continuous Learning Matrix
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-1">
            Ingests every completed or failed double to re-weight category multipliers and risk scores.
          </p>
        </div>

        <button
          type="button"
          onClick={onRetrainNextCycle}
          className="manifest-btn-ink px-4 py-2 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Retrain &amp; Re-Rank Manifest</span>
        </button>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="manifest-sheet grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[#232936]">
        <div className="p-4">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#7C879B]">
            Doubles Ingested
          </div>
          <div className="text-lg font-bold font-mono text-[#F3F5F8] tabular-nums mt-1 flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-[#9AA5B8]" />
            <span>{learningState.totalFlips} Flips</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#7C879B]">
            Empirical Win Rate
          </div>
          <div className="text-lg font-bold font-mono text-[#B8F25A] tabular-nums mt-1 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4" />
            <span>{learningState.overallWinRate}%</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#7C879B]">
            Active Heuristics
          </div>
          <div className="text-lg font-bold font-mono text-[#F3F5F8] tabular-nums mt-1 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#7EB4FF]" />
            <span>{learningState.learnedRules.length} Rules</span>
          </div>
        </div>

        <div className="p-4">
          <div className="text-[10px] font-mono uppercase tracking-wider text-[#7C879B]">
            Top Archetype
          </div>
          <div
            className="text-xs font-semibold text-[#F3F5F8] truncate mt-2"
            title={learningState.recommendedArchetype}
          >
            {learningState.recommendedArchetype}
          </div>
        </div>
      </div>

      {justSimulated && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3.5 rounded-[6px] bg-[#B8F25A]/10 border border-[#B8F25A]/30 text-[#B8F25A] text-xs flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#B8F25A] shrink-0" />
            <span>{justSimulated}</span>
          </div>
          <button
            type="button"
            onClick={onRetrainNextCycle}
            className="text-xs font-mono font-semibold underline cursor-pointer shrink-0"
          >
            Apply to Manifest →
          </button>
        </motion.div>
      )}

      {/* Hairline Tab Strip */}
      <div className="flex items-center gap-6 border-b border-[#232936] text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('matrix')}
          className={`pb-2.5 font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'matrix'
              ? 'border-[#353F54] text-[#F3F5F8]'
              : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Category Policy Matrix</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('rules')}
          className={`pb-2.5 font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'rules'
              ? 'border-[#353F54] text-[#F3F5F8]'
              : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Learned Heuristics ({learningState.learnedRules.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sandbox')}
          className={`pb-2.5 font-semibold flex items-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'sandbox'
              ? 'border-[#353F54] text-[#F3F5F8]'
              : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Outcome Simulator</span>
        </button>
      </div>

      {/* TAB 1: CATEGORY POLICY MATRIX */}
      {activeTab === 'matrix' && (
        <div className="manifest-sheet overflow-hidden">
          <div className="px-4 py-3 bg-[#0F1218] border-b border-[#232936] flex items-center justify-between">
            <div>
              <h3 className="text-xs font-mono font-semibold uppercase tracking-wider text-[#F3F5F8]">
                Empirical Category Multipliers
              </h3>
              <p className="text-xs text-[#9AA5B8] mt-0.5">
                Adjusts candidate risk scores and deal ranking based on verified flip history.
              </p>
            </div>
            <span className="text-[11px] font-mono text-[#7C879B]">Baseline: 1.00x</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0F1218] text-[#7C879B] font-mono uppercase text-[10px] border-b border-[#232936]">
                <tr>
                  <th className="p-3">Category Domain</th>
                  <th className="p-3">Weight</th>
                  <th className="p-3">Attempts (W/L)</th>
                  <th className="p-3">Win Rate</th>
                  <th className="p-3">Avg Speed</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Key Takeaway</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#232936]">
                {categories.map((cat) => {
                  const isHigh = cat.weight >= 1.15;
                  const isLow = cat.weight < 0.85;

                  return (
                    <tr key={cat.category} className="hover:bg-[#0F1218] transition-colors">
                      <td className="p-3 font-semibold text-[#F3F5F8]">{cat.category}</td>
                      <td className="p-3 font-mono tabular-nums font-bold">
                        <span
                          className={
                            isHigh
                              ? 'text-[#B8F25A]'
                              : isLow
                              ? 'text-[#F26C60]'
                              : 'text-[#F3F5F8]'
                          }
                        >
                          {cat.weight.toFixed(2)}x
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[#9AA5B8] tabular-nums">
                        {cat.attempts} ({cat.successes}W / {cat.fails}L)
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2 font-mono tabular-nums">
                          <div className="w-16 bg-[#232936] h-1.5 overflow-hidden">
                            <div
                              className={`h-full ${
                                cat.winRate >= 70
                                  ? 'bg-[#B8F25A]'
                                  : cat.winRate >= 40
                                  ? 'bg-[#B45309]'
                                  : 'bg-[#F26C60]'
                              }`}
                              style={{ width: `${cat.winRate}%` }}
                            />
                          </div>
                          <span className="text-[11px] text-[#F3F5F8]">{cat.winRate}%</span>
                        </div>
                      </td>
                      <td className="p-3 font-mono text-[#9AA5B8] tabular-nums">~{cat.avgHours}h</td>
                      <td className="p-3 font-mono text-[10px] font-bold uppercase">
                        <span
                          className={
                            cat.status === 'PREFERRED'
                              ? 'text-[#B8F25A]'
                              : cat.status === 'CAUTION'
                              ? 'text-[#F0B45A]'
                              : 'text-[#F26C60]'
                          }
                        >
                          {cat.status}
                        </span>
                      </td>
                      <td className="p-3 text-[#9AA5B8] text-[11px]">{cat.keyTakeaway}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: ACTIVE LEARNED HEURISTICS */}
      {activeTab === 'rules' && (
        <div className="space-y-3">
          <div className="text-xs text-[#9AA5B8]">
            Heuristics synthesized automatically from completed flip records.
          </div>

          <div className="manifest-sheet divide-y divide-[#232936]">
            {learningState.learnedRules.map((rule) => (
              <div key={rule.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`font-mono text-[10px] font-bold uppercase ${
                        rule.impact === 'BOOST'
                          ? 'text-[#B8F25A]'
                          : rule.impact === 'PENALIZE'
                          ? 'text-[#F26C60]'
                          : 'text-[#7EB4FF]'
                      }`}
                    >
                      {rule.impact} ({rule.weightAdjustment > 0 ? `+${rule.weightAdjustment}` : rule.weightAdjustment})
                    </span>
                    <span className="text-[#D0D5DD]" aria-hidden="true">·</span>
                    <span className="font-semibold text-[#F3F5F8]">{rule.category}</span>
                  </div>

                  <span className="text-[10px] font-mono text-[#7C879B]">
                    Flip #{rule.sourceFlip} · {rule.timestamp}
                  </span>
                </div>

                <p className="text-xs text-[#9AA5B8] leading-relaxed">{rule.rule}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SIMULATE OUTCOMES & RETRAIN LOOP */}
      {activeTab === 'sandbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 manifest-sheet p-5 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#F3F5F8]">
                Simulate Flip Outcome to Test Policy Weights
              </h3>
              <p className="text-xs text-[#9AA5B8] mt-0.5">
                Log a sample outcome to verify how category multipliers adjust before the next double.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono text-[#7C879B] uppercase">Presets:</span>
              <button
                type="button"
                onClick={() => handlePreset('clearance_win')}
                className="manifest-btn-secondary px-2.5 py-1 text-[11px] font-mono cursor-pointer"
              >
                + Retail Clearance Win
              </button>
              <button
                type="button"
                onClick={() => handlePreset('slow_stock_fail')}
                className="manifest-btn-secondary px-2.5 py-1 text-[11px] font-mono cursor-pointer"
              >
                − Slow Liquidation Miss (32h)
              </button>
              <button
                type="button"
                onClick={() => handlePreset('wholesale_win')}
                className="manifest-btn-secondary px-2.5 py-1 text-[11px] font-mono cursor-pointer"
              >
                + Wholesale Bulk Win
              </button>
            </div>

            <form onSubmit={handleSimulateSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Flip Title</label>
                  <input
                    type="text"
                    value={simPlayTitle}
                    onChange={(e) => setSimPlayTitle(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] focus:border-[#353F54] focus:bg-[#141821] rounded-[6px] px-3 py-2 text-[#F3F5F8] text-xs focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Category Cluster</label>
                  <select
                    value={simCategory}
                    onChange={(e) => setSimCategory(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] focus:border-[#353F54] focus:bg-[#141821] rounded-[6px] px-3 py-2 text-[#F3F5F8] text-xs focus:outline-none"
                  >
                    <option value="Retail Clearance Arbitrage">Retail Clearance Arbitrage</option>
                    <option value="Wholesale Bulk Resell">Wholesale Bulk Resell</option>
                    <option value="Physical Goods Resale">Physical Goods Resale</option>
                    <option value="Digital Asset / Product">Digital Asset / Product</option>
                    <option value="B2B Service & Outbound Kit">B2B Service &amp; Outbound Kit</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Outcome Result</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSimResult('SUCCESS')}
                      className={`p-2 rounded-[6px] font-mono font-bold flex items-center justify-center gap-1.5 border cursor-pointer ${
                        simResult === 'SUCCESS'
                          ? 'bg-[#B8F25A] text-[#0A0C10] border-[#B8F25A]'
                          : 'bg-[#0F1218] text-[#9AA5B8] border-[#232936]'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      SUCCESS
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimResult('FAIL')}
                      className={`p-2 rounded-[6px] font-mono font-bold flex items-center justify-center gap-1.5 border cursor-pointer ${
                        simResult === 'FAIL'
                          ? 'bg-[#F26C60] text-white border-[#F26C60]'
                          : 'bg-[#0F1218] text-[#9AA5B8] border-[#232936]'
                      }`}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      FAIL
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Time Taken (Hours)</label>
                  <input
                    type="number"
                    min="1"
                    max="72"
                    value={simHours}
                    onChange={(e) => setSimHours(Number(e.target.value))}
                    className="w-full bg-[#0F1218] border border-[#232936] focus:border-[#353F54] focus:bg-[#141821] rounded-[6px] px-3 py-2 text-[#F3F5F8] font-mono text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#9AA5B8] font-medium block mb-1">Outcome Notes / Root Cause</label>
                <textarea
                  rows={2}
                  value={simNotes}
                  onChange={(e) => setSimNotes(e.target.value)}
                  className="w-full bg-[#0F1218] border border-[#232936] focus:border-[#353F54] focus:bg-[#141821] rounded-[6px] px-3 py-2 text-[#F3F5F8] text-xs focus:outline-none"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="manifest-btn-primary px-4 py-2 text-xs font-mono cursor-pointer"
                >
                  Log Outcome &amp; Retrain Weights
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-4 manifest-tray p-5 space-y-3 text-xs leading-relaxed">
            <h4 className="font-bold text-[#F3F5F8] flex items-center gap-1.5">
              <Info className="w-4 h-4 text-[#7EB4FF]" />
              <span>How Weights Change Next Choices</span>
            </h4>
            <div className="space-y-2.5 text-[#9AA5B8]">
              <p>
                <strong className="text-[#B8F25A]">1. On Success:</strong> Category policy weight climbs by +0.30x (up to 2.00x), elevating similar fast-selling AU arbitrage plays.
              </p>
              <p>
                <strong className="text-[#F26C60]">2. On Failure:</strong> Category weight drops by −0.45x and shifts status to CAUTION or RESTRICTED.
              </p>
              <p>
                <strong className="text-[#F3F5F8]">3. Post-Mortem Memory:</strong> Root causes (shipping delays, thin margins, slow sell-through) persist as active guardrails.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
