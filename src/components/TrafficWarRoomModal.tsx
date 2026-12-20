import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  Lock,
  Send,
} from 'lucide-react';

interface TrafficWarRoomModalProps {
  currentBalance: number;
  currentFlip: number;
  targetBalance: number;
  playTitle: string;
  isStep5Completed: boolean;
  onConfirmCompleteStep5: () => void;
  onClose: () => void;
  initialChannel?: string;
}

export const TrafficWarRoomModal: React.FC<TrafficWarRoomModalProps> = ({
  currentBalance,
  currentFlip,
  targetBalance,
  playTitle,
  isStep5Completed,
  onConfirmCompleteStep5,
  onClose,
  initialChannel,
}) => {
  const [activeTab, setActiveTab] = useState<'ebay' | 'marketplace' | 'chat'>(() => {
    if (initialChannel === 'chat') return 'chat';
    if (initialChannel === 'marketplace') return 'marketplace';
    return 'ebay';
  });
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [chatInput, setChatInput] = useState('');
  const [showConfirmLock, setShowConfirmLock] = useState(false);

  const [chatMessages, setChatMessages] = useState<{ sender: 'agent' | 'user'; text: string }[]>([
    {
      sender: 'agent',
      text: `Dispatch Desk ready for Flip #${currentFlip} (${playTitle}). Target settlement: $${targetBalance} AUD. Use the eBay.com.au & Facebook Marketplace copy templates to move stock within 24 hours.`,
    },
  ]);

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const ebayDescription = `${playTitle} — Genuine AU Stock | Fast Same-Day AusPost Dispatch

Condition: Brand new / verified tested (see photos of exact item).
Location: Australian stock — shipped from Australia with tracking.
Postage: Dispatched within 24 hours via Australia Post Tracked Satchel.
Pickup: Local pickup available by arrangement.

Buy with confidence — real Australian seller, packed securely.`;

  const fbMarketplaceCopy = `${playTitle} — $${targetBalance} AUD (Firm / Cash or PayID)

Genuine stock, priced well below retail for a quick sale.
Available for immediate pickup today or express AusPost tracked delivery anywhere in Australia (+$10.95).

Message if you can collect today!`;

  const handleChatSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatMessages((prev) => [...prev, { sender: 'user', text: msg }]);
    setChatInput('');
    setTimeout(() => {
      setChatMessages((prev) => [
        ...prev,
        {
          sender: 'agent',
          text: `To accelerate sell-through on "${playTitle}", price 8–10% below the lowest Australian Buy It Now listing on eBay.com.au, enable Best Offer with auto-accept at your 2x net floor ($${targetBalance} AUD), and cross-list for local PayID pickup on Facebook Marketplace.`,
        },
      ]);
    }, 300);
  };

  return (
    <div className="fixed inset-0 bg-[#050608]/75 backdrop-blur-[2px] z-50 overflow-y-auto flex items-center justify-center p-4">
      <div className="manifest-sheet max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0F1218] border-b border-[#232936] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#B8F25A] font-semibold">
              STAGE 05 · DISPATCH &amp; LISTING DESK · FLIP #{currentFlip}
            </div>
            <h3 className="text-base font-extrabold text-[#F3F5F8] font-display mt-0.5">
              {playTitle}
            </h3>
            <p className="text-xs font-mono text-[#9AA5B8]">
              Bankroll: ${currentBalance} AUD → Target: ${targetBalance} AUD
            </p>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://www.ebay.com.au/sl/sell"
              target="_blank"
              rel="noopener noreferrer"
              className="manifest-btn-secondary px-3 py-1.5 text-xs font-mono flex items-center gap-1.5"
            >
              <span>eBay.com.au Sell</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#7EB4FF]" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#7C879B] hover:text-[#F3F5F8] cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Settlement Action Bar */}
        <div className="px-5 py-3 bg-[#141821] border-b border-[#232936] flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="text-[#9AA5B8]">
            Target Net Settlement:{' '}
            <strong className="text-[#B8F25A]">${targetBalance}.00 AUD</strong>
          </div>

          {isStep5Completed ? (
            <span className="text-[#B8F25A] font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" /> Stage 05 Settled &amp; Locked
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setShowConfirmLock(true)}
              className="manifest-btn-primary px-3.5 py-1.5 text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Confirm Sale &amp; Lock Stage 05</span>
            </button>
          )}
        </div>

        {showConfirmLock && !isStep5Completed && (
          <div className="px-5 py-3 bg-[#F0B45A]/10 border-b border-[#F0B45A]/30 text-xs flex flex-wrap items-center justify-between gap-3">
            <div className="text-[#E3C89A]">
              <strong className="text-[#F3F5F8] block">Confirm Stage 05 Settlement?</strong>
              Locking Stage 05 records the sale permanently in the ledger.
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowConfirmLock(false)}
                className="manifest-btn-secondary px-3 py-1.5 text-xs font-mono cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onConfirmCompleteStep5();
                  setShowConfirmLock(false);
                }}
                className="manifest-btn-ink px-3.5 py-1.5 text-xs font-mono flex items-center gap-1 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirm &amp; Lock</span>
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex border-b border-[#232936] bg-[#141821] px-5 gap-6 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('ebay')}
            className={`py-2.5 font-semibold border-b-2 cursor-pointer ${
              activeTab === 'ebay'
                ? 'border-[#353F54] text-[#F3F5F8]'
                : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
            }`}
          >
            eBay.com.au Listing Copy
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('marketplace')}
            className={`py-2.5 font-semibold border-b-2 cursor-pointer ${
              activeTab === 'marketplace'
                ? 'border-[#353F54] text-[#F3F5F8]'
                : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
            }`}
          >
            FB Marketplace / Gumtree AU
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`py-2.5 font-semibold border-b-2 cursor-pointer ${
              activeTab === 'chat'
                ? 'border-[#353F54] text-[#F3F5F8]'
                : 'border-transparent text-[#7C879B] hover:text-[#F3F5F8]'
            }`}
          >
            Pricing Advice
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
          {activeTab === 'ebay' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase text-[#9AA5B8]">
                  eBay.com.au Buy It Now Template
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(ebayDescription, 'ebay')}
                  className="manifest-btn-secondary px-2.5 py-1 text-[11px] font-mono flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'ebay' ? <Check className="w-3.5 h-3.5 text-[#B8F25A]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'ebay' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="text-xs text-[#F3F5F8] font-sans whitespace-pre-wrap bg-[#0F1218] p-4 rounded-[6px] border border-[#232936] leading-relaxed">
                {ebayDescription}
              </pre>
            </div>
          )}

          {activeTab === 'marketplace' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase text-[#9AA5B8]">
                  Local Cash / PayID Cross-Listing (0% Fees)
                </span>
                <button
                  type="button"
                  onClick={() => copyToClipboard(fbMarketplaceCopy, 'fb')}
                  className="manifest-btn-secondary px-2.5 py-1 text-[11px] font-mono flex items-center gap-1 cursor-pointer"
                >
                  {copiedKey === 'fb' ? <Check className="w-3.5 h-3.5 text-[#B8F25A]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedKey === 'fb' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <pre className="text-xs text-[#F3F5F8] font-sans whitespace-pre-wrap bg-[#0F1218] p-4 rounded-[6px] border border-[#232936] leading-relaxed">
                {fbMarketplaceCopy}
              </pre>
            </div>
          )}

          {activeTab === 'chat' && (
            <div className="flex flex-col h-64">
              <div className="flex-1 overflow-y-auto space-y-2.5 p-3 bg-[#0F1218] rounded-[6px] border border-[#232936] mb-3">
                {chatMessages.map((c, i) => (
                  <div
                    key={i}
                    className={`flex ${c.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`p-2.5 rounded-[6px] max-w-md ${
                        c.sender === 'user'
                          ? 'bg-[#B8F25A] text-[#0A0C10]'
                          : 'bg-[#141821] text-[#F3F5F8] border border-[#232936]'
                      }`}
                    >
                      <p className="whitespace-pre-wrap leading-relaxed">{c.text}</p>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleChatSend} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ask for pricing or quick-sale tactics..."
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  className="flex-1 bg-[#0F1218] border border-[#232936] focus:border-[#353F54] focus:bg-[#141821] rounded-[6px] px-3 py-2 text-xs text-[#F3F5F8] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!chatInput.trim()}
                  className="manifest-btn-ink px-4 py-2 text-xs font-mono flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ask</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
