import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowRight, ArrowLeft, Compass } from 'lucide-react';
import { soundEngine } from '../services/soundEngine';

const CURRENT_TOUR_VERSION = '2.0.0';
const STORAGE_KEY = 'doubling_agent_tour_version';

interface IntroTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateTab: (tab: string) => void;
  onOpenTrafficRoom: () => void;
  onLockStep?: (stepId: number) => void;
  onActiveTourStepChange?: (stepNumber: number | null) => void;
}

interface TourStepDef {
  stepNumber: number;
  badge: string;
  title: string;
  subtitle: string;
  description: string;
  whereToClick: string;
}

const STEPS: TourStepDef[] = [
  {
    stepNumber: 1,
    badge: '10-DOUBLE ESCALATOR RAIL',
    title: 'The $10 → $10,240 AUD Doubling Ladder',
    subtitle: 'Left Fixed Rail · 10 Sequential Physical Arbitrage Floors',
    description:
      'Track your compounding Australian bankroll across 10 consecutive doubles — from $10 retail clearance buys all the way to $10,240 wholesale pallet lots. Click any floor on the left rail to inspect that level’s real-world Australian deals.',
    whereToClick:
      'Use the left Escalator Rail to switch between Flip #1 ($10 → $20) through Flip #10 ($5,120 → $10,240).',
  },
  {
    stepNumber: 2,
    badge: 'DEAL MANIFEST & SCOUT AGENT',
    title: 'Live Australian Stock & Price Verification',
    subtitle: 'Stage 01 · Unified Scout & AU Deal Scanner',
    description:
      'Every suggested flip includes direct Australian store links (JB Hi-Fi, Officeworks, Kmart, Big W, Bunnings, Grays, Catch) and matching eBay.com.au / Amazon.com.au sold comps. Run the Scout Agent to parse URLs and check live pricing via Google Search.',
    whereToClick:
      'Select any row in the Deal Manifest ledger to inspect its full Underwriting Dossier on the right, then click "Run Scout Agent" or "Approve & Lock Deal".',
  },
  {
    stepNumber: 3,
    badge: '5-STEP DISPATCH PIPELINE',
    title: 'Buy, List, Dispatch & Settle With 13.4% Fee Math',
    subtitle: 'Stages 01–05 · Immutable Ledger Checkpoints',
    description:
      'Progress step by step through Source, Acquire, List on eBay/Amazon AU (with automatic 13.4% eBay AU fee & AusPost net profit calculation), Dispatch, and Verified Sale settlement.',
    whereToClick:
      'Use the 5-step hairline workflow strip at the top of the drafting canvas to step through each stage.',
  },
  {
    stepNumber: 4,
    badge: 'SLIDE-OVER COPILOT & SUPPLIERS MAP',
    title: 'On-Demand Copilot & Local Australian Suppliers',
    subtitle: 'Top Bar · Ask Copilot Drawer & Suppliers Directory',
    description:
      'Open "Ask Copilot" from the top-right bar anytime for live voice or text sourcing assistance without crowding your workspace. Switch to "Suppliers" to locate nearby Australian wholesalers, liquidation bins, and AusPost drop-offs.',
    whereToClick:
      'Click "Ask Copilot" in the top-right corner or "Suppliers" in the top navigation bar.',
  },
];

export const IntroTourModal: React.FC<IntroTourModalProps> = ({
  isOpen,
  onClose,
  onActiveTourStepChange,
}) => {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(true);

  const activeStep = STEPS[currentStep];

  useEffect(() => {
    if (!onActiveTourStepChange) return;
    if (isOpen) {
      onActiveTourStepChange(activeStep.stepNumber);
    } else {
      onActiveTourStepChange(null);
    }
  }, [isOpen, activeStep.stepNumber, onActiveTourStepChange]);

  const handleClose = useCallback(() => {
    soundEngine.playMechanicalClick();
    if (dontShowAgain) {
      localStorage.setItem(STORAGE_KEY, CURRENT_TOUR_VERSION);
    }
    if (onActiveTourStepChange) onActiveTourStepChange(null);
    onClose();
  }, [dontShowAgain, onActiveTourStepChange, onClose]);

  const handleNext = useCallback(() => {
    soundEngine.playMechanicalClick();
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleClose();
    }
  }, [currentStep, handleClose]);

  const handlePrev = () => {
    soundEngine.playMechanicalClick();
    if (currentStep > 0) setCurrentStep((s) => s - 1);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
      else if (e.key === 'ArrowRight') handleNext();
      else if (e.key === 'ArrowLeft' && currentStep > 0) setCurrentStep((s) => s - 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, currentStep, handleClose, handleNext]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guide-step-title"
        className="fixed inset-0 z-50 bg-[#050608]/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="manifest-sheet max-w-lg w-full overflow-hidden flex flex-col"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-[#0F1218] border-b border-[#232936] flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-mono font-semibold text-[#B8F25A] uppercase tracking-wider">
                STEP {activeStep.stepNumber} OF {STEPS.length} · {activeStep.badge}
              </div>
              <h2
                id="guide-step-title"
                className="text-lg font-extrabold text-[#F3F5F8] font-display mt-0.5"
              >
                {activeStep.title}
              </h2>
              <p className="text-xs font-mono text-[#7C879B] mt-0.5">{activeStep.subtitle}</p>
            </div>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close Guide"
              className="p-1 text-[#7C879B] hover:text-[#F3F5F8] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-5 space-y-4 text-xs">
            <p className="text-sm text-[#F3F5F8] leading-relaxed">{activeStep.description}</p>

            <div className="p-3.5 rounded-[6px] bg-[#0F1218] border border-[#232936] space-y-1">
              <div className="font-mono font-bold text-[#F3F5F8] flex items-center gap-1.5 text-[11px] uppercase">
                <Compass className="w-3.5 h-3.5 text-[#B8F25A]" />
                <span>How to use</span>
              </div>
              <p className="text-[#9AA5B8] leading-relaxed">{activeStep.whereToClick}</p>
            </div>
          </div>

          {/* Footer */}
          <div className="px-5 py-3.5 bg-[#0F1218] border-t border-[#232936] flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs text-[#9AA5B8] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={dontShowAgain}
                onChange={(e) => setDontShowAgain(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-[#232936]"
              />
              <span>Don&apos;t auto-open</span>
            </label>

            <div className="flex items-center gap-2 ml-auto">
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="manifest-btn-secondary px-3 py-1.5 text-xs font-mono flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="manifest-btn-primary px-4 py-1.5 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
              >
                <span>{currentStep < STEPS.length - 1 ? 'Next' : 'Done'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
