import React from 'react';
import { CATEGORIES_LIST } from '../data/challengeData';
import { ShieldCheck, CheckCircle2, TrendingUp, Compass } from 'lucide-react';

export const RulesAndPlaybook: React.FC = () => {
  return (
    <div className="space-y-5">
      {/* Masthead */}
      <div className="pb-4 border-b border-[#353F54]">
        <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9AA5B8]">
          OPERATING CONSTITUTION · PUBLIC-RULES.MD
        </div>
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F5F8] font-display tracking-tight mt-1">
          Rules of Engagement &amp; Arbitrage Playbook
        </h2>
        <p className="text-xs text-[#9AA5B8] mt-1">
          Hard capital, ethics, and velocity constraints governing every $10 → $10,240 AUD doubling run.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Public Rules */}
        <div className="manifest-sheet p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#232936] pb-3">
            <ShieldCheck className="w-4 h-4 text-[#B8F25A]" />
            <div>
              <h3 className="text-sm font-bold text-[#F3F5F8]">Public Rules &amp; Safeguards</h3>
              <p className="text-[11px] font-mono text-[#7C879B]">docs/PUBLIC-RULES.md</p>
            </div>
          </div>

          <div className="divide-y divide-[#232936] text-xs text-[#9AA5B8]">
            {[
              {
                title: 'Fixed Small Bankroll',
                body: 'Start with $10 AUD. No borrowing, no credit cards, no debt. Only deploy verified liquid cash balance.',
              },
              {
                title: 'Strict Human Approval Gate',
                body: 'No autonomous spending. The agent scouts and underwrites; the operator approves and executes every buy.',
              },
              {
                title: 'Zero Gambling or Deception',
                body: 'Strictly legitimate retail clearance, wholesale lots, and physical arbitrage. No casinos, betting, or counterfeit stock.',
              },
              {
                title: 'Receipts Over Claims',
                body: 'Every purchase, marketplace fee, AusPost satchel, gain, and loss is logged verbatim in the public ledger.',
              },
              {
                title: 'Fast Capital Velocity',
                body: 'One active flip at a time. Prioritize fast-moving Australian eBay & Amazon comps to prevent stagnant inventory.',
              },
            ].map((rule) => (
              <div key={rule.title} className="py-3 first:pt-0 last:pb-0 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#B8F25A] shrink-0 mt-0.5" />
                <div>
                  <strong className="text-[#F3F5F8] block mb-0.5">{rule.title}</strong>
                  <span>{rule.body}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Operating Philosophy */}
        <div className="manifest-sheet p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#232936] pb-3">
            <TrendingUp className="w-4 h-4 text-[#B8F25A]" />
            <div>
              <h3 className="text-sm font-bold text-[#F3F5F8]">Operating Thesis &amp; Positioning</h3>
              <p className="text-[11px] font-mono text-[#7C879B]">docs/BRAND.md</p>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div className="p-4 bg-[#0F1218] border border-[#232936] rounded-[6px]">
              <span className="text-[10px] font-mono text-[#7C879B] uppercase">Core Thesis</span>
              <p className="text-[#F3F5F8] font-medium mt-1 leading-relaxed">
                &ldquo;Start with $10 AUD and compound it through real-world Australian clearance buys, wholesale lots, and verified eBay/Amazon resale — with every link, fee, and receipt audited in public.&rdquo;
              </p>
            </div>

            <div>
              <span className="text-[10px] font-mono text-[#7C879B] uppercase">Discipline</span>
              <p className="text-[#9AA5B8] mt-1 leading-relaxed">
                Every deal is scored against real Australian retail buy prices, sold-listing comps, 13.4% eBay AU fees, and AusPost postage before a single dollar moves.
              </p>
            </div>

            <div className="border-t border-[#232936] pt-3">
              <span className="text-[10px] font-mono text-[#7C879B] uppercase">Ledger Proof Points</span>
              <ul className="list-disc list-inside text-[#9AA5B8] space-y-1 mt-1.5">
                <li>Exact Australian supplier &amp; clearance links</li>
                <li>Live stock &amp; price verification via Scout Agent</li>
                <li>Transparent fee &amp; net-margin math per double</li>
                <li>Full post-mortem log on every miss or delay</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 10 Priority Arbitrage Categories */}
      <div className="manifest-sheet p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-[#232936] pb-3">
          <Compass className="w-4 h-4 text-[#F3F5F8]" />
          <div>
            <h3 className="text-sm font-bold text-[#F3F5F8]">10 Priority Sourcing Categories</h3>
            <p className="text-[11px] text-[#9AA5B8]">
              Scored by capital requirement, sell-through speed, and downside protection.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {CATEGORIES_LIST.map((cat) => (
            <div
              key={cat.id}
              className="p-3.5 rounded-[6px] bg-[#0F1218] border border-[#232936] space-y-1"
            >
              <span className="text-[10px] font-mono font-bold text-[#B8F25A]">
                #{String(cat.id).padStart(2, '0')}
              </span>
              <h4 className="text-xs font-bold text-[#F3F5F8] pt-0.5">{cat.name}</h4>
              <p className="text-[11px] text-[#9AA5B8] leading-relaxed">{cat.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
