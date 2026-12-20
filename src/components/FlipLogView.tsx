import React, { useState } from 'react';
import { FlipLogEntry } from '../types';
import { Copy, Check, Plus, X } from 'lucide-react';

interface FlipLogViewProps {
  logs: FlipLogEntry[];
  onAddManualLog?: (entry: FlipLogEntry) => void;
}

export const FlipLogView: React.FC<FlipLogViewProps> = ({ logs, onAddManualLog }) => {
  const [copied, setCopied] = useState<boolean>(false);
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [newLog, setNewLog] = useState<Partial<FlipLogEntry>>({
    flipNumber: logs.length + 1,
    day: logs.length + 1,
    balanceBefore: 10,
    balanceAfter: 20,
    targetBalance: 20,
    playTitle: '',
    playCategory: 'Retail Clearance Arbitrage',
    result: 'SUCCESS',
    notes: '',
  });

  const generateMarkdownLog = () => {
    let md = `# FlipManifest — AU Arbitrage Flip Log\n\n## Ladder: $10 → $10,240 AUD | 10 Doubles\n\n| Flip | Day | Before | After | Play | Result |\n|------|-----|--------|-------|------|--------|\n`;
    logs.forEach((log) => {
      md += `| ${log.flipNumber} | ${log.day} | $${log.balanceBefore} | ${log.balanceAfter ? '$' + log.balanceAfter : '—'} | ${log.playTitle} | ${log.result} |\n`;
    });
    md += `\n---\n\n`;
    logs.forEach((log) => {
      md += `## FLIP #${log.flipNumber} — Day ${log.day} | Balance: $${log.balanceBefore} → Target: $${log.targetBalance}\n`;
      md += `- **Play:** ${log.playTitle}\n`;
      md += `- **Result:** ${log.result}\n`;
      md += `- **Balance After:** ${log.balanceAfter ? '$' + log.balanceAfter : 'PENDING'}\n`;
      md += `- **Notes:** ${log.notes}\n\n`;
    });
    return md;
  };

  const handleCopyMarkdown = () => {
    navigator.clipboard.writeText(generateMarkdownLog());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCreateLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLog.playTitle) return;
    if (onAddManualLog) {
      onAddManualLog({
        flipNumber: Number(newLog.flipNumber) || logs.length + 1,
        day: Number(newLog.day) || logs.length + 1,
        balanceBefore: Number(newLog.balanceBefore) || 10,
        balanceAfter: newLog.balanceAfter ? Number(newLog.balanceAfter) : null,
        targetBalance: Number(newLog.targetBalance) || 20,
        playTitle: newLog.playTitle || 'Custom AU Flip',
        playCategory: newLog.playCategory || 'Retail Clearance Arbitrage',
        result: (newLog.result as any) || 'SUCCESS',
        timeTakenHours: 24,
        contentPosted: true,
        notes: newLog.notes || 'Recorded in ledger.',
      });
    }
    setShowAddModal(false);
  };

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#353F54]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9AA5B8]">
            PUBLIC RECEIPTS LEDGER · FLIP-LOG.MD
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F5F8] font-display tracking-tight mt-1">
            Audit-Ready Flip Receipts Register
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-1">
            Every purchase, eBay.com.au sale, gain, and loss is logged verbatim — receipts over claims.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="manifest-btn-secondary px-3.5 py-2 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Receipt</span>
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="manifest-btn-ink px-4 py-2 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied flip-log.md' : 'Copy Markdown'}</span>
          </button>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="manifest-sheet overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[#0F1218] text-[#7C879B] font-mono uppercase text-[10px] border-b border-[#232936]">
              <tr>
                <th className="p-3.5">Flip</th>
                <th className="p-3.5">Day</th>
                <th className="p-3.5">Before</th>
                <th className="p-3.5">After</th>
                <th className="p-3.5">Item / Flip Play</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5">Result</th>
                <th className="p-3.5">Weight Delta</th>
                <th className="p-3.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#232936]">
              {logs.map((log) => (
                <tr key={log.flipNumber} className="hover:bg-[#0F1218] transition-colors">
                  <td className="p-3.5 font-mono font-bold text-[#F3F5F8] tabular-nums">
                    #{log.flipNumber}
                  </td>
                  <td className="p-3.5 font-mono text-[#7C879B] tabular-nums">D{log.day}</td>
                  <td className="p-3.5 font-mono font-semibold text-[#F3F5F8] tabular-nums">
                    ${log.balanceBefore}
                  </td>
                  <td className="p-3.5 font-mono font-bold text-[#B8F25A] tabular-nums">
                    {log.balanceAfter !== null ? `$${log.balanceAfter}` : '—'}
                  </td>
                  <td className="p-3.5 font-medium text-[#F3F5F8] max-w-xs">{log.playTitle}</td>
                  <td className="p-3.5 text-[#9AA5B8] text-[11px]">{log.playCategory}</td>
                  <td className="p-3.5 font-mono text-[10px] font-bold">
                    <span
                      className={
                        log.result === 'SUCCESS'
                          ? 'text-[#B8F25A]'
                          : log.result === 'PENDING'
                          ? 'text-[#F0B45A]'
                          : 'text-[#F26C60]'
                      }
                    >
                      {log.result}
                    </span>
                  </td>
                  <td className="p-3.5 font-mono text-[11px]">
                    {log.result === 'SUCCESS' ? (
                      <span className="text-[#B8F25A] font-semibold">+0.30x Reinforced</span>
                    ) : log.result === 'FAIL' ? (
                      <span className="text-[#F26C60] font-semibold">−0.45x Guardrail</span>
                    ) : (
                      <span className="text-[#7C879B]">Pending</span>
                    )}
                  </td>
                  <td className="p-3.5 text-[#9AA5B8] max-w-sm truncate" title={log.notes}>
                    {log.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Markdown Export Preview */}
      <div className="manifest-sheet p-4 space-y-2">
        <div className="flex items-center justify-between text-[11px] font-mono text-[#7C879B]">
          <span className="uppercase">Raw Markdown Export</span>
          <span>flip-log.md</span>
        </div>
        <pre className="text-xs font-mono text-[#F3F5F8] bg-[#0F1218] p-4 rounded-[6px] border border-[#232936] overflow-x-auto max-h-64 whitespace-pre">
          {generateMarkdownLog()}
        </pre>
      </div>

      {/* Add Receipt Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-[#050608]/75 backdrop-blur-[2px] z-50 flex items-center justify-center p-4">
          <div className="manifest-sheet max-w-md w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#232936] pb-3">
              <h3 className="text-sm font-bold text-[#F3F5F8] font-display">
                Record Flip in Public Ledger
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-[#7C879B] hover:text-[#F3F5F8] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateLog} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Flip Number</label>
                  <input
                    type="number"
                    value={newLog.flipNumber}
                    onChange={(e) => setNewLog({ ...newLog, flipNumber: Number(e.target.value) })}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8] font-mono"
                  />
                </div>
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Day</label>
                  <input
                    type="number"
                    value={newLog.day}
                    onChange={(e) => setNewLog({ ...newLog, day: Number(e.target.value) })}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Balance Before (AUD)</label>
                  <input
                    type="number"
                    value={newLog.balanceBefore}
                    onChange={(e) => setNewLog({ ...newLog, balanceBefore: Number(e.target.value) })}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8] font-mono"
                  />
                </div>
                <div>
                  <label className="text-[#9AA5B8] font-medium block mb-1">Balance After (AUD)</label>
                  <input
                    type="number"
                    value={newLog.balanceAfter || ''}
                    onChange={(e) => setNewLog({ ...newLog, balanceAfter: Number(e.target.value) })}
                    className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-[#9AA5B8] font-medium block mb-1">Item / Flip Description</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. JB Hi-Fi Clearance Headset sold on eBay.com.au"
                  value={newLog.playTitle}
                  onChange={(e) => setNewLog({ ...newLog, playTitle: e.target.value })}
                  className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                />
              </div>

              <div>
                <label className="text-[#9AA5B8] font-medium block mb-1">Result</label>
                <select
                  value={newLog.result}
                  onChange={(e) => setNewLog({ ...newLog, result: e.target.value as any })}
                  className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8] font-mono"
                >
                  <option value="SUCCESS">SUCCESS</option>
                  <option value="FAIL">FAIL</option>
                  <option value="PENDING">PENDING</option>
                </select>
              </div>

              <div>
                <label className="text-[#9AA5B8] font-medium block mb-1">Notes &amp; Receipts</label>
                <textarea
                  rows={2}
                  placeholder="Supplier receipt, eBay order #, shipping cost..."
                  value={newLog.notes}
                  onChange={(e) => setNewLog({ ...newLog, notes: e.target.value })}
                  className="w-full bg-[#0F1218] border border-[#232936] rounded-[6px] p-2 text-[#F3F5F8]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#232936]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="manifest-btn-secondary px-3 py-1.5 text-xs font-mono cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="manifest-btn-primary px-4 py-1.5 text-xs font-mono cursor-pointer"
                >
                  Save Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
