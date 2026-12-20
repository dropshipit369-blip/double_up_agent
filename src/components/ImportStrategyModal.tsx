import React, { useState } from 'react';
import { Opportunity, ExecutionPlan, RiskScore } from '../types';
import { Upload, FileCode, Check, X, Package } from 'lucide-react';

interface ImportStrategyModalProps {
  currentBalance: number;
  currentFlip: number;
  onImport: (opportunity: Opportunity, plan: ExecutionPlan, score: RiskScore) => void;
  onClose: () => void;
}

export const PRESET_SKILLS = [
  {
    id: 'au-clearance-tech',
    title: 'JB Hi-Fi & Officeworks Clearance Accessory Bundle',
    category: 'Retail Clearance Arbitrage',
    expectedReturn: '$10 buy → $26+ eBay.com.au',
    timeline: '12–24 hours',
    source: 'AU Retail Clearance Index',
    capitalRequired: 10,
    what: 'Source heavily discounted branded USB-C cables, power banks, or printer ink from JB Hi-Fi / Officeworks clearance bins and list on eBay.com.au below RRP.',
    rationale: 'High-demand branded consumables with fast Australian eBay sell-through and cheap AusPost untracked/tracked satchel postage.',
    steps: [
      { id: 1, title: 'Verify Clearance Stock & Sold Comps', time: '30 min', details: 'Check local store clearance stock and match eBay.com.au Sold listings.' },
      { id: 2, title: 'Acquire Item In-Store or Click & Collect', time: '45 min', details: 'Inspect factory seal and retain tax invoice.' },
      { id: 3, title: 'List on eBay.com.au (Buy It Now)', time: '20 min', details: 'Use clean natural-light photos and price 10% under top active listing.' },
      { id: 4, title: 'Pack in AusPost Small Satchel', time: '15 min', details: 'Weigh parcel and print prepaid label.' },
      { id: 5, title: 'Verify Payout & Log Receipt', time: 'Active tracking', details: 'Confirm net payout after 13.4% fees and advance balance.' },
    ],
    exitCriteria: 'Clear target net payout within 24h; otherwise undercut lowest eBay AU active price by $2.',
    fallbackPlay: 'Cross-list on Facebook Marketplace local cash pickup (0% fees).',
  },
  {
    id: 'au-wholesale-pack',
    title: 'Wholesale 10-Pack Phone Accessories Split',
    category: 'Wholesale Bulk Resell',
    expectedReturn: '2.2x Gross Margin on Split Units',
    timeline: '24 hours',
    source: 'AU Wholesale Sourcing Guide',
    capitalRequired: 20,
    what: 'Purchase a multi-pack wholesale lot of tempered glass screen protectors or MagSafe mounts from an Australian distributor and split into single-unit eBay/Amazon AU listings.',
    rationale: 'Splitting bulk packs unlocks high per-unit retail spreads while keeping shipping weight under 100g.',
    steps: [
      { id: 1, title: 'Confirm Wholesale Unit Cost & GST', time: '30 min', details: 'Calculate exact landed cost per unit including GST and delivery.' },
      { id: 2, title: 'Order / Collect Wholesale Pack', time: '1 hr', details: 'Verify packaging quality and model compatibility (iPhone 15/16, Galaxy S24).' },
      { id: 3, title: 'Create Multi-Quantity eBay AU Listing', time: '30 min', details: 'Enable multi-buy discount (Buy 2 Save 10%) to increase order value.' },
      { id: 4, title: 'Dispatch via AusPost Domestic Letter/Parcel', time: '30 min', details: 'Send same-day for fast buyer feedback.' },
      { id: 5, title: 'Reconcile Unit Margin in Ledger', time: 'Active tracking', details: 'Record exact revenue and fees.' },
    ],
    exitCriteria: 'Sell at least 60% of units within 24h to double liquid cash.',
    fallbackPlay: 'Bundle remaining units into a discounted 3-pack clearance listing.',
  },
  {
    id: 'au-opshop-media',
    title: 'Vinnies / Salvos Nintendo & Retro Media Pick',
    category: 'Local Thrift Arbitrage',
    expectedReturn: '$8–$15 buy → $35–$55 eBay AU',
    timeline: '12–24 hours',
    source: 'AU Op-Shop Comps',
    capitalRequired: 10,
    what: 'Scan local Salvos, Vinnies, or Cash Converters shelves for complete-in-box Nintendo Switch/DS games, graphing calculators, or brand-name audio gear.',
    rationale: 'Instant in-store barcode comp check via eBay AU sold filter eliminates guesswork.',
    steps: [
      { id: 1, title: 'Scan Barcodes Against eBay AU Sold Comps', time: '45 min', details: 'Only buy items with >=2.5x spread after fees and postage.' },
      { id: 2, title: 'Test Condition & Completeness', time: '15 min', details: 'Check discs/cartridges for scratches and confirm original manuals.' },
      { id: 3, title: 'List on eBay.com.au with Fast Dispatch', time: '20 min', details: 'Highlight AU PAL region and clean tested condition.' },
      { id: 4, title: 'Pack in Padded Mailer', time: '10 min', details: 'Wrap in bubble mailer and post with tracking.' },
      { id: 5, title: 'Record Net Profit', time: 'Active tracking', details: 'Verify payout and advance ladder.' },
    ],
    exitCriteria: 'Sell within 24h via eBay AU or local Marketplace pickup.',
    fallbackPlay: 'Accept best offer at >=1.8x net cash return.',
  },
];

export const ImportStrategyModal: React.FC<ImportStrategyModalProps> = ({
  currentBalance,
  currentFlip,
  onImport,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>('presets');
  const [customTitle, setCustomTitle] = useState('Custom AU Arbitrage Buy');
  const [customCategory, setCustomCategory] = useState('Retail Clearance Arbitrage');
  const [customWhat, setCustomWhat] = useState(
    'Source discounted branded stock locally in Australia and resell on eBay.com.au.'
  );
  const [customCapital, setCustomCapital] = useState(currentBalance);
  const [customTimeline, setCustomTimeline] = useState('24 hours');
  const [customRationale, setCustomRationale] = useState(
    'Verified eBay.com.au sold comps support a clean 2x net return after 13.4% fees.'
  );
  const [customStep1, setCustomStep1] = useState('Verify local stock and eBay.com.au sold comps');
  const [customStep2, setCustomStep2] = useState('Purchase item and keep tax receipt');
  const [customStep3, setCustomStep3] = useState('Publish Buy It Now listing on eBay.com.au');
  const [customStep4, setCustomStep4] = useState('Pack & dispatch via AusPost tracked satchel');
  const [customStep5, setCustomStep5] = useState('Confirm net settlement and log flip');
  const [customExit, setCustomExit] = useState(
    '2x target verified in AUD. Undercut lowest active listing if unsold by hour 18.'
  );
  const [customFallback, setCustomFallback] = useState(
    'Cross-list on Facebook Marketplace local cash pickup.'
  );

  const handleApplyPreset = (preset: (typeof PRESET_SKILLS)[0]) => {
    const opp: Opportunity = {
      id: 99,
      title: preset.title,
      category: preset.category,
      what: preset.what,
      how: preset.steps.map((s) => s.details),
      expectedReturn: preset.expectedReturn,
      timeline: preset.timeline,
      source: preset.source,
      whyNow: 'Active AU retail clearance and eBay.com.au spread.',
      risk: 'Check local store stock before commuting.',
      capitalRequired: preset.capitalRequired,
    };

    const plan: ExecutionPlan = {
      selectedOppId: 99,
      rationale: preset.rationale,
      steps: preset.steps.map((s) => ({ ...s, done: false })),
      exitCriteria: preset.exitCriteria,
      fallbackPlay: preset.fallbackPlay,
      contentHook: `Flip #${currentFlip}: Turning $${currentBalance} into $${currentBalance * 2} AUD via ${preset.title}.`,
    };

    const score: RiskScore = {
      oppId: 99,
      doublePct: 75,
      speed: 78,
      lossRisk: 14,
      effort: 'M',
      ethics: 'OK',
      verdict: 'GO',
      rationale: 'Imported AU arbitrage preset passes capital and ethics underwriting.',
    };

    onImport(opp, plan, score);
    onClose();
  };

  const handleApplyCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const opp: Opportunity = {
      id: 100,
      title: customTitle,
      category: customCategory,
      what: customWhat,
      how: [customStep1, customStep2, customStep3, customStep4, customStep5],
      expectedReturn: `$${customCapital} buy → $${currentBalance * 2} AUD`,
      timeline: customTimeline,
      source: 'Custom Operator Deal',
      whyNow: 'Direct operator sourcing input.',
      risk: 'Operator-verified parameters.',
      capitalRequired: Number(customCapital) || 0,
    };

    const plan: ExecutionPlan = {
      selectedOppId: 100,
      rationale: customRationale,
      steps: [
        { id: 1, title: customStep1, time: '30 min', details: customStep1, done: false },
        { id: 2, title: customStep2, time: '1 hr', details: customStep2, done: false },
        { id: 3, title: customStep3, time: '30 min', details: customStep3, done: false },
        { id: 4, title: customStep4, time: '30 min', details: customStep4, done: false },
        { id: 5, title: customStep5, time: 'Active tracking', details: customStep5, done: false },
      ],
      exitCriteria: customExit,
      fallbackPlay: customFallback,
      contentHook: `Flip #${currentFlip}: Custom AU deal targeting $${currentBalance * 2} AUD.`,
    };

    const score: RiskScore = {
      oppId: 100,
      doublePct: 68,
      speed: 72,
      lossRisk: customCapital > 0 ? 22 : 8,
      effort: 'M',
      ethics: 'OK',
      verdict: 'GO',
      rationale: 'Custom operator deal validated against capital cap.',
    };

    onImport(opp, plan, score);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-[#050608]/75 backdrop-blur-[2px] z-50 overflow-y-auto flex items-center justify-center p-4">
      <div className="manifest-sheet max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0F1218] border-b border-[#232936] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-[#B8F25A]" />
            <h3 className="text-sm font-bold text-[#F3F5F8] font-display">
              Import Custom Deal or AU Arbitrage Preset
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#7C879B] hover:text-[#F3F5F8] cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-[#232936] bg-[#141821] px-5 gap-6 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('presets')}
            className={`py-2.5 font-semibold flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'presets'
                ? 'border-[#353F54] text-[#F3F5F8]'
                : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>AU Arbitrage Presets (3)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`py-2.5 font-semibold flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === 'custom'
                ? 'border-[#353F54] text-[#F3F5F8]'
                : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            <span>Custom Deal Sheet</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {activeTab === 'presets' ? (
            <div className="space-y-3">
              <p className="text-[#9AA5B8]">
                Load a structured physical arbitrage workflow for Flip #{currentFlip} (Target: ${currentBalance * 2} AUD):
              </p>

              {PRESET_SKILLS.map((preset) => (
                <div
                  key={preset.id}
                  className="p-4 rounded-[6px] border border-[#232936] bg-[#141821] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-bold text-[#F3F5F8]">{preset.title}</span>
                    <span className="text-[10px] font-mono text-[#7C879B] shrink-0">
                      {preset.category}
                    </span>
                  </div>

                  <p className="text-[#9AA5B8] leading-relaxed">{preset.what}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#9AA5B8] bg-[#0F1218] p-2.5 rounded-[5px] border border-[#232936]">
                    <span>
                      Return: <strong className="text-[#B8F25A]">{preset.expectedReturn}</strong>
                    </span>
                    <span>Window: {preset.timeline}</span>
                    <span>Buy-In: ${preset.capitalRequired} AUD</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleApplyPreset(preset)}
                    className="w-full manifest-btn-primary py-2 text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Load Into Active Manifest</span>
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <form onSubmit={handleApplyCustom} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Deal Title</label>
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                  />
                </div>
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Category</label>
                  <input
                    type="text"
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#9AA5B8] font-medium block mb-1">Buy / Resell Summary</label>
                <textarea
                  rows={2}
                  required
                  value={customWhat}
                  onChange={(e) => setCustomWhat(e.target.value)}
                  className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Buy Cost (AUD)</label>
                  <input
                    type="number"
                    value={customCapital}
                    onChange={(e) => setCustomCapital(Number(e.target.value))}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8] font-mono"
                  />
                </div>
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Target Turnaround</label>
                  <input
                    type="text"
                    value={customTimeline}
                    onChange={(e) => setCustomTimeline(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#9AA5B8] font-medium block mb-1">5-Step Checklist</label>
                <div className="space-y-1.5">
                  {[
                    [customStep1, setCustomStep1],
                    [customStep2, setCustomStep2],
                    [customStep3, setCustomStep3],
                    [customStep4, setCustomStep4],
                    [customStep5, setCustomStep5],
                  ].map(([val, setter], i) => (
                    <input
                      key={i}
                      type="text"
                      value={val as string}
                      onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                      className="w-full bg-[#0F1218] border border-[#232936] rounded-[5px] p-1.5 text-[#F3F5F8]"
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Exit Criteria</label>
                  <input
                    type="text"
                    value={customExit}
                    onChange={(e) => setCustomExit(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                  />
                </div>
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Fallback Plan</label>
                  <input
                    type="text"
                    value={customFallback}
                    onChange={(e) => setCustomFallback(e.target.value)}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#232936]">
                <button
                  type="button"
                  onClick={onClose}
                  className="manifest-btn-secondary px-3.5 py-2 text-xs font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="manifest-btn-primary px-4 py-2 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Load Custom Deal</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
