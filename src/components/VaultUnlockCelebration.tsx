import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import vaultEmblem from '../assets/images/vault_obsidian_emblem_1797708160680.jpg';
import { VerifiedSaleRecord } from '../types';
import { soundEngine } from '../services/soundEngine';
import { ArrowRight, Check, X } from 'lucide-react';

interface VaultUnlockCelebrationProps {
  isOpen: boolean;
  flipNumber: number;
  balanceBefore: number;
  balanceAfter: number;
  playTitle: string;
  verifiedSales: VerifiedSaleRecord[];
  onConfirmAdvanceFlip: () => void;
  onClose: () => void;
}

export const VaultUnlockCelebration: React.FC<VaultUnlockCelebrationProps> = ({
  isOpen,
  flipNumber,
  balanceBefore,
  balanceAfter,
  playTitle,
  verifiedSales,
  onConfirmAdvanceFlip,
  onClose,
}) => {
  useEffect(() => {
    if (isOpen) {
      soundEngine.playDoubleCelebration();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const flipSales = verifiedSales.filter((s) => s.flipNumber === flipNumber);

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vault-unlock-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050608]/80 backdrop-blur-sm overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full max-w-xl bg-[#141821] border border-[#B8F25A]/50 p-6 sm:p-8 space-y-6 my-auto"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settlement Modal"
            className="absolute top-4 right-4 p-2 text-[#7C879B] hover:text-[#F3F5F8] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-start gap-5 border-b border-[#232936] pb-5">
            <img
              src={vaultEmblem}
              alt="Ascending precision dark slate plates sculpture"
              referrerPolicy="no-referrer"
              className="w-20 h-20 object-cover border border-[#232936] shrink-0 hidden sm:block"
            />
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono font-semibold text-[#B8F25A]">
                <Check className="w-4 h-4" />
                <span>Double #{flipNumber} Cleared · Ledger Settled</span>
              </div>
              <h2
                id="vault-unlock-title"
                className="text-2xl sm:text-3xl font-extrabold text-[#F3F5F8] font-display tabular-nums"
              >
                ${balanceBefore.toFixed(2)} → ${balanceAfter.toFixed(2)} AUD Verified
              </h2>
              <p className="text-sm text-[#9AA5B8]">
                Completed play: <strong className="text-[#F3F5F8]">{playTitle}</strong>. Your verified orders and margin weights are recorded in the ledger.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 border border-[#232936] divide-x divide-[#232936] bg-[#0D1016]">
            <div className="p-4">
              <div className="text-[11px] text-[#7C879B]">Starting Capital</div>
              <div className="text-base font-bold font-mono text-[#F3F5F8] tabular-nums mt-0.5">
                ${balanceBefore.toFixed(2)}
              </div>
            </div>
            <div className="p-4">
              <div className="text-[11px] text-[#7C879B]">New Bankroll</div>
              <div className="text-base font-bold font-mono text-[#B8F25A] tabular-nums mt-0.5">
                ${balanceAfter.toFixed(2)}
              </div>
            </div>
            <div className="p-4">
              <div className="text-[11px] text-[#7C879B]">Verified Orders</div>
              <div className="text-base font-bold font-mono text-[#F3F5F8] tabular-nums mt-0.5">
                {Math.max(3, flipSales.length)} Cleared
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-xs font-semibold manifest-btn-secondary cursor-pointer"
            >
              Review Ledger
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playVaultLock();
                onConfirmAdvanceFlip();
              }}
              className="px-5 py-2.5 text-xs font-bold manifest-btn-primary flex items-center gap-2 cursor-pointer"
            >
              <span>Advance to Double #{flipNumber + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
