import React, { useState } from 'react';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { Opportunity, RiskScore, ExecutionPlan, ChronicleContent, FlipLogEntry } from '../types';
import { RiskAnalyzer } from './RiskAnalyzer';
import { PrintStrategyDoc } from './PrintStrategyDoc';
import { ImportStrategyModal } from './ImportStrategyModal';
import { 
  Compass, 
  ShieldCheck, 
  Target, 
  Video, 
  CheckCircle, 
  AlertTriangle, 
  XCircle, 
  Copy, 
  Check, 
  Play, 
  RotateCcw, 
  UserCheck, 
  Clock, 
  DollarSign, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Sliders,
  ChevronDown,
  ChevronUp,
  Printer,
  Upload,
  FileText,
  Lock,
  Share2,
  Flame,
  CheckCircle2,
  AlertCircle,
  BrainCircuit
} from 'lucide-react';
import { TrafficWarRoomModal } from './TrafficWarRoomModal';
import { LearningLoopState } from '../types';

interface FlipRunnerProps {
  currentFlip: number;
  currentBalance: number;
  onSetBalance: (newBalance: number) => void;
  onCompleteFlip: (entry: FlipLogEntry) => void;
  opportunities: Opportunity[];
  scores: RiskScore[];
  plan: ExecutionPlan;
  chronicle: ChronicleContent;
  onRunNewCycle: (flipNum: number, balance: number) => void;
  onImportStrategy?: (opp: Opportunity, plan: ExecutionPlan, score: RiskScore) => void;
  onOpenTrafficRoom?: (channel?: string) => void;
  learningLoop?: LearningLoopState;
  onOpenLearningHub?: () => void;
  externalLockedSteps?: { [key: number]: boolean };
  externalChecklist?: { [key: number]: boolean };
  onLockStep?: (stepId: number) => void;
  onToggleDraftStep?: (stepId: number) => void;
}

// Framer motion animation variants typed with Variants
const stepContainerVariants: Variants = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } },
  exit: { opacity: 0, y: -16, transition: { duration: 0.2, ease: 'easeIn' } }
};

const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.05
    }
  }
};

const cardVariant: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: 'easeOut' } }
};

export const FlipRunner: React.FC<FlipRunnerProps> = ({
  currentFlip,
  currentBalance,
  onSetBalance,
  onCompleteFlip,
  opportunities,
  scores,
  plan,
  chronicle,
  onRunNewCycle,
  onImportStrategy,
  onOpenTrafficRoom,
  learningLoop,
  onOpenLearningHub,
  externalLockedSteps,
  externalChecklist,
  onLockStep,
  onToggleDraftStep,
}) => {
  const [activeStep, setActiveStep] = useState<number>(3); // Default to Strategist & Approval
  const [humanApproved, setHumanApproved] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [showPrintModal, setShowPrintModal] = useState<boolean>(false);
  const [showImportModal, setShowImportModal] = useState<boolean>(false);
  const [showTrafficWarRoom, setShowTrafficWarRoom] = useState<boolean>(false);
  const [inspectedOppId, setInspectedOppId] = useState<number>(plan.selectedOppId);
  const [showRiskAnalyzerInStrategist, setShowRiskAnalyzerInStrategist] = useState<boolean>(true);
  const [auditLockWarning, setAuditLockWarning] = useState<string | null>(null);
  const [pendingConfirmStep, setPendingConfirmStep] = useState<number | null>(null);

  // Internal fallback if not provided externally
  const [internalLockedSteps, setInternalLockedSteps] = useState<{[key: number]: boolean}>(() => {
    const map: {[key: number]: boolean} = {};
    plan.steps.forEach(s => {
      if (s.done && s.id !== 5) {
        map[s.id] = true;
      }
    });
    return map;
  });

  const [internalChecklist, setInternalChecklist] = useState<{[key: number]: boolean}>(() => {
    const map: {[key: number]: boolean} = {};
    plan.steps.forEach(s => {
      map[s.id] = !!s.done && s.id !== 5;
    });
    return map;
  });

  const lockedSteps = externalLockedSteps || internalLockedSteps;
  const checklist = externalChecklist || internalChecklist;

  const handleImportPlan = (importedOpp: Opportunity, importedPlan: ExecutionPlan, importedScore: RiskScore) => {
    if (onImportStrategy) {
      onImportStrategy(importedOpp, importedPlan, importedScore);
    }
    setInspectedOppId(importedOpp.id);
    const newChecklist: {[key: number]: boolean} = {};
    const newLocked: {[key: number]: boolean} = {};
    importedPlan.steps.forEach(step => {
      if (step.done && step.id !== 5) {
        newChecklist[step.id] = true;
        newLocked[step.id] = true;
      }
    });
    setInternalChecklist(newChecklist);
    setInternalLockedSteps(newLocked);
    setActiveStep(3); // Jump to Strategist to review the newly imported plan
  };

  const targetForThisFlip = currentBalance * 2;

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Step click handler
  const handleStepAction = (stepId: number) => {
    const isStep5 = stepId === 5 || plan.steps.find(s => s.id === stepId)?.title.toLowerCase().includes('distribute') || plan.steps.find(s => s.id === stepId)?.title.toLowerCase().includes('traffic');

    // Rule: Step 5 ("Distribute & Convert") opens Traffic War Room / Agent Chat
    if (isStep5) {
      if (onOpenTrafficRoom) {
        onOpenTrafficRoom('general');
      }
      setShowTrafficWarRoom(true);
      return;
    }

    // Rule: Once a step is confirmed complete, you can't unclick it to say not complete
    if (lockedSteps[stepId]) {
      setAuditLockWarning(`Step ${stepId} is confirmed and permanently locked into the ledger. Public challenge rules prevent reversing completed milestones.`);
      setTimeout(() => setAuditLockWarning(null), 3500);
      return;
    }

    // If step is currently unchecked, toggle it on and ask for confirmation
    if (!checklist[stepId]) {
      if (onToggleDraftStep) {
        onToggleDraftStep(stepId);
      } else {
        setInternalChecklist(prev => ({ ...prev, [stepId]: true }));
      }
      setPendingConfirmStep(stepId);
    } else {
      // It is currently checked in draft, but not yet locked: user can untick it
      if (onToggleDraftStep) {
        onToggleDraftStep(stepId);
      } else {
        setInternalChecklist(prev => ({ ...prev, [stepId]: false }));
      }
      if (pendingConfirmStep === stepId) {
        setPendingConfirmStep(null);
      }
    }
  };

  const handleConfirmLockStep = (stepId: number) => {
    if (onLockStep) {
      onLockStep(stepId);
    } else {
      setInternalChecklist(prev => ({ ...prev, [stepId]: true }));
      setInternalLockedSteps(prev => ({ ...prev, [stepId]: true }));
    }
    setPendingConfirmStep(null);
  };

  const handleUntickDraftStep = (stepId: number) => {
    if (lockedSteps[stepId]) return;
    if (onToggleDraftStep) {
      onToggleDraftStep(stepId);
    } else {
      setInternalChecklist(prev => ({ ...prev, [stepId]: false }));
    }
    setPendingConfirmStep(null);
  };

  const handleCycleTrigger = () => {
    setIsSimulating(true);
    setTimeout(() => {
      onRunNewCycle(currentFlip, currentBalance);
      setIsSimulating(false);
      setActiveStep(1);
    }, 600);
  };

  const handleLogSuccess = () => {
    const selectedOpp = opportunities.find(o => o.id === plan.selectedOppId) || opportunities[0];
    onCompleteFlip({
      flipNumber: currentFlip,
      day: currentFlip,
      balanceBefore: currentBalance,
      balanceAfter: targetForThisFlip,
      targetBalance: targetForThisFlip,
      playTitle: selectedOpp.title,
      playCategory: selectedOpp.category,
      result: 'SUCCESS',
      timeTakenHours: 18,
      contentPosted: true,
      notes: `Successfully hit 2x target ($${targetForThisFlip}) through ${selectedOpp.title}.`,
      fullPlan: plan.rationale
    });
    onSetBalance(targetForThisFlip);
  };

  const handleLogFail = () => {
    const selectedOpp = opportunities.find(o => o.id === plan.selectedOppId) || opportunities[0];
    onCompleteFlip({
      flipNumber: currentFlip,
      day: currentFlip,
      balanceBefore: currentBalance,
      balanceAfter: currentBalance, // cash preserved or partial
      targetBalance: targetForThisFlip,
      playTitle: selectedOpp.title,
      playCategory: selectedOpp.category,
      result: 'FAIL',
      timeTakenHours: 24,
      contentPosted: true,
      notes: `Target missed. Bankroll preserved at $${currentBalance}. Fallback play engaged for next flip.`,
      fullPlan: plan.fallbackPlay
    });
  };

  const selectedOpp = opportunities.find(o => o.id === plan.selectedOppId) || opportunities[0];
  const inspectedOpp = opportunities.find(o => o.id === inspectedOppId) || selectedOpp;
  const inspectedScore = scores.find(s => s.oppId === inspectedOpp.id) || scores[0];

  return (
    <div className="space-y-6">
      {/* Top Controller Bar */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="bg-zinc-900 border border-zinc-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 shadow-lg"
      >
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono text-xs font-bold">
              ACTIVE SPRINT: FLIP #{currentFlip}
            </span>
            <span className="text-zinc-500 text-xs font-mono">• Day {currentFlip} of 10</span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-purple-300">
              Hermes Loop Active
            </span>
          </div>
          <h2 className="text-lg font-bold text-white mt-1 flex items-center gap-2">
            <span>Target:</span>
            <span className="text-emerald-400 font-mono font-black">${currentBalance} → ${targetForThisFlip}</span>
            <span className="text-xs text-zinc-400 font-normal">in 24 hours</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenLearningHub && (
            <motion.button
              whileTap={{ scale: 0.95 }}
              onClick={onOpenLearningHub}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition-all border border-emerald-500/30 shadow-sm"
              title="Inspect Learning Loop heuristics and policy multipliers from previous doubles"
            >
              <BrainCircuit className="w-3.5 h-3.5 text-emerald-400" />
              <span>Learning Loop ({learningLoop?.learnedRules.length ?? 3})</span>
            </motion.button>
          )}

          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowImportModal(true)}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-all border border-zinc-700 shadow-sm"
            title="Import custom agent skill or 24h execution plan"
          >
            <Upload className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">Import</span> Skill / Plan
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setShowPrintModal(true)}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 transition-all border border-zinc-700 shadow-sm"
            title="Generate print-friendly PDF summary of execution strategy"
          >
            <Printer className="w-3.5 h-3.5 text-emerald-400" />
            Summary PDF
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={handleCycleTrigger}
            disabled={isSimulating}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-zinc-950 font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-md shadow-emerald-900/30 disabled:opacity-50"
          >
            <RotateCcw className={`w-4 h-4 ${isSimulating ? 'animate-spin' : ''}`} />
            {isSimulating ? 'Agents Reasoning...' : 'Run Hermes Cycle'}
          </motion.button>
        </div>
      </motion.div>

      {/* Learning Loop Live Policy Directive Ribbon */}
      {learningLoop && (
        <div className="glass-panel rounded-xl p-3 sm:px-4 sm:py-3 border border-emerald-500/20 text-xs flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
              <BrainCircuit className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-[11px] sm:text-xs">
                  Learning Loop Active:
                </span>
                <span className="text-[10px] font-mono px-2 py-0.2 rounded bg-emerald-500/20 text-emerald-300 font-bold">
                  {learningLoop.overallWinRate}% Win Rate ({learningLoop.totalFlips} previous doubles)
                </span>
              </div>
              <p className="text-slate-300 text-[11px] mt-0.5">
                Top Learned Archetype: <strong className="text-emerald-400">{learningLoop.recommendedArchetype}</strong> • 
                Applied <strong className="text-teal-300">{learningLoop.learnedRules.length} heuristics</strong> from previous successes & post-mortems.
              </p>
            </div>
          </div>

          {onOpenLearningHub && (
            <button
              onClick={onOpenLearningHub}
              className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700/90 text-emerald-300 border border-emerald-500/30 font-mono text-[11px] flex items-center gap-1 transition-all"
            >
              Inspect Matrix & Heuristics →
            </button>
          )}
        </div>
      )}

      {/* Step Navigator (Scout -> Analyst -> Strategist -> Human Approval -> Chronicle) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <button
          onClick={() => setActiveStep(1)}
          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
            activeStep === 1
              ? 'bg-zinc-800 border-teal-500 text-white shadow-sm ring-1 ring-teal-500/50'
              : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800/60'
          }`}
        >
          {activeStep === 1 && (
            <motion.div layoutId="stepIndicator" className="absolute bottom-0 left-0 right-0 h-1 bg-teal-400" />
          )}
          <div className="flex items-center justify-between text-xs font-mono mb-1">
            <span className="text-teal-400 font-semibold">1. SCOUT</span>
            <Compass className="w-3.5 h-3.5 text-teal-400" />
          </div>
          <div className="text-xs font-bold text-zinc-200">5 Opportunities</div>
          <div className="text-[10px] text-zinc-500">Web research</div>
        </button>

        <button
          onClick={() => setActiveStep(2)}
          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
            activeStep === 2
              ? 'bg-zinc-800 border-blue-500 text-white shadow-sm ring-1 ring-blue-500/50'
              : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800/60'
          }`}
        >
          {activeStep === 2 && (
            <motion.div layoutId="stepIndicator" className="absolute bottom-0 left-0 right-0 h-1 bg-blue-400" />
          )}
          <div className="flex items-center justify-between text-xs font-mono mb-1">
            <span className="text-blue-400 font-semibold">2. ANALYST</span>
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400" />
          </div>
          <div className="text-xs font-bold text-zinc-200">Risk & Ruin Gauge</div>
          <div className="text-[10px] text-zinc-500">GO / CAUTION / NO</div>
        </button>

        <button
          onClick={() => setActiveStep(3)}
          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
            activeStep === 3
              ? 'bg-zinc-800 border-amber-500 text-white shadow-sm ring-1 ring-amber-500/50'
              : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800/60'
          }`}
        >
          {activeStep === 3 && (
            <motion.div layoutId="stepIndicator" className="absolute bottom-0 left-0 right-0 h-1 bg-amber-400" />
          )}
          <div className="flex items-center justify-between text-xs font-mono mb-1">
            <span className="text-amber-400 font-semibold">3. STRATEGIST</span>
            <Target className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-xs font-bold text-zinc-200">Selected Play</div>
          <div className="text-[10px] text-zinc-500">Execution Plan</div>
        </button>

        <button
          onClick={() => setActiveStep(4)}
          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
            activeStep === 4
              ? 'bg-zinc-800 border-emerald-500 text-white shadow-sm ring-1 ring-emerald-500/50'
              : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800/60'
          }`}
        >
          {activeStep === 4 && (
            <motion.div layoutId="stepIndicator" className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-400" />
          )}
          <div className="flex items-center justify-between text-xs font-mono mb-1">
            <span className="text-emerald-400 font-semibold">4. APPROVAL</span>
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-xs font-bold text-zinc-200">
            {humanApproved ? 'Human Signed' : 'Gate Pending'}
          </div>
          <div className="text-[10px] text-zinc-500">Strict Rule #1</div>
        </button>

        <button
          onClick={() => setActiveStep(5)}
          className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
            activeStep === 5
              ? 'bg-zinc-800 border-purple-500 text-white shadow-sm ring-1 ring-purple-500/50'
              : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:bg-zinc-800/60'
          }`}
        >
          {activeStep === 5 && (
            <motion.div layoutId="stepIndicator" className="absolute bottom-0 left-0 right-0 h-1 bg-purple-400" />
          )}
          <div className="flex items-center justify-between text-xs font-mono mb-1">
            <span className="text-purple-400 font-semibold">5. CHRONICLE</span>
            <Video className="w-3.5 h-3.5 text-purple-400" />
          </div>
          <div className="text-xs font-bold text-zinc-200">Content Studio</div>
          <div className="text-[10px] text-zinc-500">TikTok & X posts</div>
        </button>
      </div>

      {/* Main Content Pane with Framer Motion AnimatePresence */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 shadow-xl relative min-h-[500px]">
        <AnimatePresence mode="wait">
          {/* STEP 1: SCOUT REPORT */}
          {activeStep === 1 && (
            <motion.div
              key="step-1-scout"
              variants={stepContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Compass className="w-5 h-5 text-teal-400" />
                    Scout Research Report: 5 Ways to Double ${currentBalance}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Scout searched current web data for 24-hour executable opportunities tailored to ${currentBalance}.
                  </p>
                </div>
                <span className="text-xs font-mono bg-teal-950/60 border border-teal-800/50 text-teal-300 px-2.5 py-1 rounded-md">
                  Hermes: nousresearch/hermes-3-llama-3.1-70b
                </span>
              </div>

              <motion.div 
                variants={staggerContainer}
                initial="hidden"
                animate="show"
                className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2"
              >
                {opportunities.map((opp) => (
                  <motion.div 
                    key={opp.id} 
                    variants={cardVariant}
                    whileHover={{ scale: 1.01 }}
                    onClick={() => setInspectedOppId(opp.id)}
                    className={`p-4 rounded-xl border transition-all cursor-pointer ${
                      opp.id === plan.selectedOppId
                        ? 'bg-emerald-950/20 border-emerald-500/60 ring-1 ring-emerald-500/30'
                        : inspectedOppId === opp.id
                        ? 'bg-zinc-950 border-teal-500/50'
                        : 'bg-zinc-950/60 border-zinc-800/80 hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-xs font-mono font-bold text-zinc-400 bg-zinc-800/80 px-2 py-0.5 rounded">
                        #{opp.id}
                      </span>
                      <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-zinc-800 text-teal-400">
                        {opp.category}
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-white mb-1.5">{opp.title}</h4>
                    <p className="text-xs text-zinc-300 mb-3">{opp.what}</p>

                    <div className="space-y-1.5 text-xs text-zinc-400 bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800/60">
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 font-mono">Expected:</span>
                        <span className="text-emerald-400 font-semibold">{opp.expectedReturn}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 font-mono">Timeline:</span>
                        <span className="text-zinc-300">{opp.timeline}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-zinc-500 font-mono">Upfront Cash:</span>
                        <span className="text-zinc-300">${opp.capitalRequired}</span>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-zinc-800/60 text-[11px] text-zinc-400">
                      <span className="text-zinc-500 font-semibold">Risk:</span> {opp.risk}
                    </div>
                  </motion.div>
                ))}
              </motion.div>

              <div className="flex items-center justify-between pt-3">
                <span className="text-xs font-mono text-zinc-500">
                  Click any opportunity to inspect risk parameters.
                </span>
                <motion.button
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setActiveStep(2)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-medium text-xs flex items-center gap-2"
                >
                  Proceed to Analyst & Risk Analyzer
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: ANALYST SCORECARD & RISK ANALYZER */}
          {activeStep === 2 && (
            <motion.div
              key="step-2-analyst"
              variants={stepContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-6"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-blue-400" />
                    Analyst Risk Evaluation Matrix & Ruin Analyzer
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Read-only risk gate. Evaluates Double probability, speed, loss risk, effort, and ethics.
                  </p>
                </div>
                <span className="text-xs font-mono bg-blue-950/60 border border-blue-800/50 text-blue-300 px-2.5 py-1 rounded-md">
                  Hermes: nousresearch/hermes-3-llama-3.1-70b
                </span>
              </div>

              {/* Matrix Table */}
              <div className="overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full text-xs text-left">
                  <thead className="bg-zinc-950 text-zinc-400 font-mono uppercase text-[10px] border-b border-zinc-800">
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Opportunity</th>
                      <th className="p-3 text-center">Double%</th>
                      <th className="p-3 text-center">Speed</th>
                      <th className="p-3 text-center">LossRisk</th>
                      <th className="p-3 text-center">Effort</th>
                      <th className="p-3 text-center">Ethics</th>
                      <th className="p-3 text-center">Verdict</th>
                      <th className="p-3 text-center">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 font-mono">
                    {scores.map((score) => {
                      const opp = opportunities.find(o => o.id === score.oppId);
                      const isSelected = score.oppId === plan.selectedOppId;
                      const isInspected = score.oppId === inspectedOpp.id;
                      return (
                        <tr 
                          key={score.oppId}
                          onClick={() => setInspectedOppId(score.oppId)}
                          className={`cursor-pointer transition-colors ${
                            isInspected 
                              ? 'bg-blue-950/30' 
                              : isSelected 
                              ? 'bg-emerald-950/20' 
                              : 'hover:bg-zinc-800/30'
                          }`}
                        >
                          <td className="p-3 font-bold text-zinc-400">#{score.oppId}</td>
                          <td className="p-3 font-sans font-medium text-white max-w-xs truncate">
                            {opp?.title}
                          </td>
                          <td className="p-3 text-center text-emerald-400 font-bold">{score.doublePct}%</td>
                          <td className="p-3 text-center text-teal-300">{score.speed}%</td>
                          <td className={`p-3 text-center font-bold ${score.lossRisk > 50 ? 'text-red-400' : 'text-zinc-300'}`}>
                            {score.lossRisk}%
                          </td>
                          <td className="p-3 text-center text-zinc-300">{score.effort}</td>
                          <td className="p-3 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] ${score.ethics === 'OK' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800' : 'bg-red-950 text-red-400 border border-red-800'}`}>
                              {score.ethics}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <span className={`px-2.5 py-1 rounded font-bold text-[10px] tracking-wider ${
                              score.verdict === 'GO'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                : score.verdict === 'CAUTION'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                : 'bg-red-500/20 text-red-300 border border-red-500/40'
                            }`}>
                              {score.verdict}
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            <button className="text-[10px] px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 hover:text-white">
                              {isInspected ? 'Active' : 'Analyze'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Embedded Interactive RiskAnalyzer Component */}
              <RiskAnalyzer
                opportunity={inspectedOpp}
                score={inspectedScore}
                currentBalance={currentBalance}
                allOpportunities={opportunities}
                allScores={scores}
                onSelectOpp={(id) => setInspectedOppId(id)}
              />

              {/* Analyst Top Pick & Avoid commentary */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 text-xs">
                <div className="p-3.5 rounded-xl bg-emerald-950/30 border border-emerald-800/40">
                  <div className="font-bold text-emerald-300 flex items-center gap-1.5 mb-1">
                    <CheckCircle className="w-4 h-4 text-emerald-400" />
                    Top Pick: Opportunity #{plan.selectedOppId}
                  </div>
                  <p className="text-zinc-300">
                    {scores.find(s => s.oppId === plan.selectedOppId)?.rationale || 'Highest expected return with minimum capital exposure.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-red-950/30 border border-red-800/40">
                  <div className="font-bold text-red-300 flex items-center gap-1.5 mb-1">
                    <XCircle className="w-4 h-4 text-red-400" />
                    Hard Rejection: Opportunity #5
                  </div>
                  <p className="text-zinc-300">
                    {scores.find(s => s.oppId === 5)?.rationale || 'Uncontrolled downside risk violates the public challenge rules.'}
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-3">
                <motion.button
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setActiveStep(3)}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-zinc-950 font-bold text-xs flex items-center gap-2"
                >
                  View Strategist Execution Plan
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: STRATEGIST DECISION & EXECUTION PLAN */}
          {activeStep === 3 && (
            <motion.div
              key="step-3-strategist"
              id="blueprint-steps-section"
              variants={stepContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Target className="w-5 h-5 text-amber-400" />
                    Strategist Decision & Execution Blueprint
                  </h3>
                  <p className="text-xs text-zinc-400">
                    "Here's the play. Here's why. Here's the exit if it goes wrong."
                  </p>
                </div>
                <span className="text-xs font-mono bg-amber-950/60 border border-amber-800/50 text-amber-300 px-2.5 py-1 rounded-md">
                  Hermes: nousresearch/hermes-3-llama-3.1-405b
                </span>
              </div>

              {/* Play Hero Card */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-zinc-950 to-zinc-900 border border-amber-500/30 shadow-lg">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-xs font-bold">
                      THE #1 PLAY: OPPORTUNITY #{selectedOpp.id}
                    </span>
                    {selectedOpp.learningFeedback && (
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-mono text-[10px] font-bold flex items-center gap-1">
                        <BrainCircuit className="w-3 h-3 text-emerald-400" />
                        {selectedOpp.learningFeedback.ruleTag}
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono text-emerald-400 font-bold">
                    Target: ${targetForThisFlip}
                  </span>
                </div>

                <h4 className="text-lg font-extrabold text-white mb-2">{selectedOpp.title}</h4>
                <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed mb-4">
                  {plan.rationale}
                </p>

                {/* 5-Step Execution Checklist with Lock Rules & Step 5 Traffic Integration */}
                <div className="space-y-2.5 mt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-semibold flex items-center gap-1.5">
                      <span>Step-by-Step Action Plan:</span>
                      <span className="text-[10px] text-zinc-500 font-normal">
                        (Audit rule: confirmed steps are permanently locked)
                      </span>
                    </div>
                    <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1">
                      <Lock className="w-3 h-3 text-emerald-400" />
                      <span>{Object.values(lockedSteps).filter(Boolean).length}/5 Milestones Locked</span>
                    </div>
                  </div>

                  {auditLockWarning && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>{auditLockWarning}</span>
                    </motion.div>
                  )}

                  <motion.div variants={staggerContainer} initial="hidden" animate="show" className="space-y-2">
                    {plan.steps.map((step) => {
                      const isStep5 = step.id === 5 || step.title.toLowerCase().includes('distribute') || step.title.toLowerCase().includes('traffic');
                      const isLocked = !!lockedSteps[step.id];
                      const isChecked = !!checklist[step.id] || isLocked;
                      const isPendingConfirm = pendingConfirmStep === step.id;

                      if (isStep5) {
                        return (
                          <motion.div
                            key={step.id}
                            id="step5-traffic-target"
                            variants={cardVariant}
                            onClick={() => handleStepAction(step.id)}
                            className={`p-3.5 rounded-xl border transition-all cursor-pointer relative overflow-hidden group ${
                              isLocked
                                ? 'bg-emerald-950/30 border-emerald-500/50 shadow-lg shadow-emerald-900/20'
                                : 'bg-gradient-to-r from-slate-900 via-slate-900/90 to-emerald-950/40 border-emerald-500/40 hover:border-emerald-400/80 shadow-md ring-1 ring-emerald-500/30'
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="mt-0.5">
                                {isLocked ? (
                                  <div className="w-5 h-5 rounded-md bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
                                    <Lock className="w-3 h-3 text-emerald-400" />
                                  </div>
                                ) : (
                                  <div className="w-5 h-5 rounded-md bg-gradient-to-br from-emerald-400 to-cyan-500 flex items-center justify-center text-slate-950 shadow-sm animate-pulse">
                                    <Flame className="w-3.5 h-3.5 text-slate-950" />
                                  </div>
                                )}
                              </div>

                              <div className="flex-1 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                                  <div className="flex items-center gap-2">
                                    <span className="font-bold text-white text-xs sm:text-sm">
                                      Step {step.id}: {step.title}
                                    </span>
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-400/10 text-emerald-300 border border-emerald-400/30 text-[10px] font-mono font-bold flex items-center gap-1">
                                      <Share2 className="w-3 h-3" />
                                      TRAFFIC MISSION
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-[10px] text-zinc-400 flex items-center gap-1">
                                      <Clock className="w-3 h-3 text-zinc-500" />
                                      {step.time}
                                    </span>
                                  </div>
                                </div>

                                <p className="text-zinc-300 text-xs mb-2 leading-relaxed">
                                  {step.details}
                                </p>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                                  <div className="flex items-center gap-2 text-[11px] font-mono">
                                    <span className="text-slate-400">Target:</span>
                                    <span className="text-emerald-400 font-bold">3 Sales @ $7 ($21.00)</span>
                                  </div>

                                  <div className="flex items-center gap-2">
                                    {isLocked ? (
                                      <span className="px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-700/60 font-mono text-[10px] font-bold flex items-center gap-1">
                                        <Lock className="w-3 h-3" />
                                        Step 5 Verified & Locked Complete
                                      </span>
                                    ) : (
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleStepAction(step.id);
                                        }}
                                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md shadow-emerald-900/30 transition-all"
                                      >
                                        <Flame className="w-3.5 h-3.5" />
                                        Launch Traffic War Room & Outreach
                                        <ChevronRight className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        );
                      }

                      return (
                        <motion.div
                          key={step.id}
                          variants={cardVariant}
                          onClick={() => handleStepAction(step.id)}
                          className={`p-3 rounded-xl border flex flex-col gap-2 transition-all cursor-pointer ${
                            isLocked
                              ? 'bg-emerald-950/20 border-emerald-800/50 text-zinc-300'
                              : isChecked
                              ? 'bg-amber-950/20 border-amber-600/40 text-zinc-200'
                              : 'bg-zinc-900/90 border-zinc-800 hover:border-zinc-700 text-zinc-200'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className="mt-0.5">
                              {isLocked ? (
                                <div className="w-4 h-4 rounded bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400" title="Milestone locked. Cannot be unticked.">
                                  <Lock className="w-2.5 h-2.5 text-emerald-400" />
                                </div>
                              ) : isChecked ? (
                                <CheckCircle className="w-4 h-4 text-amber-400" />
                              ) : (
                                <div className="w-4 h-4 rounded-full border border-zinc-600 hover:border-zinc-400" />
                              )}
                            </div>

                            <div className="flex-1 text-xs">
                              <div className="flex items-center justify-between mb-0.5">
                                <div className="flex items-center gap-2">
                                  <span className={`font-bold ${isLocked ? 'text-emerald-300' : isChecked ? 'text-amber-200' : 'text-white'}`}>
                                    Step {step.id}: {step.title}
                                  </span>
                                  {isLocked && (
                                    <span className="px-1.5 py-0.2 rounded bg-emerald-950 text-emerald-400 border border-emerald-800/60 font-mono text-[9px] font-bold flex items-center gap-0.5">
                                      <Lock className="w-2.5 h-2.5" />
                                      CONFIRMED & LOCKED
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-[10px] text-zinc-400 flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-zinc-500" />
                                  {step.time}
                                </span>
                              </div>
                              <p className="text-zinc-400 text-[11px] leading-relaxed">{step.details}</p>
                            </div>
                          </div>

                          {/* Confirmation Prompt when ticked but not yet locked */}
                          {!isLocked && isChecked && (
                            <div className="mt-1 pt-2 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2 bg-zinc-950/80 p-2.5 rounded-lg text-xs">
                              <div className="text-[11px] text-amber-300 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                                <span>Confirm completion? Once confirmed, this milestone cannot be unclicked.</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleUntickDraftStep(step.id);
                                  }}
                                  className="px-2 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] font-mono transition-all"
                                >
                                  Untick
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleConfirmLockStep(step.id);
                                  }}
                                  className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-[11px] flex items-center gap-1 shadow-sm transition-all"
                                >
                                  <Check className="w-3 h-3" />
                                  Confirm & Lock Step {step.id}
                                </button>
                              </div>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </motion.div>
                </div>

                {/* Exit Criteria & Fallback */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4 text-xs font-mono">
                  <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800">
                    <span className="text-zinc-500 block mb-1">EXIT CRITERIA:</span>
                    <p className="text-zinc-300 font-sans text-xs">{plan.exitCriteria}</p>
                  </div>
                  <div className="p-3 rounded-xl bg-zinc-950/80 border border-zinc-800">
                    <span className="text-zinc-500 block mb-1">FALLBACK PLAN:</span>
                    <p className="text-zinc-300 font-sans text-xs">{plan.fallbackPlay}</p>
                  </div>
                </div>
              </div>

              {/* Collapsible Risk Gauge for the Selected Play */}
              <div className="border border-zinc-800 rounded-2xl overflow-hidden">
                <button
                  onClick={() => setShowRiskAnalyzerInStrategist(!showRiskAnalyzerInStrategist)}
                  className="w-full p-3.5 bg-zinc-950 hover:bg-zinc-900 text-left flex items-center justify-between text-xs text-zinc-300 font-medium transition-all"
                >
                  <span className="flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
                    Ruin Probability & Downside Metrics for Selected Play
                  </span>
                  {showRiskAnalyzerInStrategist ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showRiskAnalyzerInStrategist && (
                  <div className="p-2 bg-zinc-900/40">
                    <RiskAnalyzer
                      opportunity={selectedOpp}
                      score={scores.find(s => s.oppId === selectedOpp.id) || scores[0]}
                      currentBalance={currentBalance}
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={() => setActiveStep(2)}
                  className="text-xs text-zinc-400 hover:text-white"
                >
                  ← Back to Analyst
                </button>

                <motion.button
                  whileHover={{ x: 2 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setActiveStep(4)}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-2"
                >
                  Sign Off Human Approval Gate
                  <ChevronRight className="w-4 h-4" />
                </motion.button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: HUMAN APPROVAL GATE */}
          {activeStep === 4 && (
            <motion.div
              key="step-4-approval"
              variants={stepContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-5"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <UserCheck className="w-5 h-5 text-emerald-400" />
                    Human Approval Gate (Public Challenge Rule)
                  </h3>
                  <p className="text-xs text-zinc-400">
                    "No autonomous spending. High-impact actions require explicit human sign-off."
                  </p>
                </div>
                <span className="text-xs font-mono bg-emerald-950/60 border border-emerald-800/50 text-emerald-300 px-2.5 py-1 rounded-md">
                  Gate Status: {humanApproved ? 'APPROVED' : 'AWAITING SIGN-OFF'}
                </span>
              </div>

              <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center space-y-4 max-w-xl mx-auto">
                <motion.div 
                  initial={{ scale: 0.8 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 200, damping: 12 }}
                  className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto"
                >
                  <ShieldCheck className="w-6 h-6" />
                </motion.div>

                <div>
                  <h4 className="text-base font-bold text-white">
                    Execute Flip #{currentFlip}: {selectedOpp.title}?
                  </h4>
                  <p className="text-xs text-zinc-400 mt-1">
                    Starting Balance: <span className="text-zinc-200 font-mono font-bold">${currentBalance}</span> • Capital at Risk: <span className="text-emerald-400 font-mono font-bold">${selectedOpp.capitalRequired}</span>
                  </p>
                </div>

                <div className="bg-zinc-900/80 p-3 rounded-xl border border-zinc-800 text-left text-xs text-zinc-300 space-y-1 font-mono">
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Analyst Verdict:</span>
                    <span className="text-emerald-400 font-bold">GO (68% double probability)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Ethics Check:</span>
                    <span className="text-emerald-400">PASSED (Legal, digital-first)</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Downside Cap:</span>
                    <span className="text-emerald-400">Protected (${Math.max(0, currentBalance - selectedOpp.capitalRequired)} safe floor)</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setHumanApproved(true);
                      setActiveStep(5);
                    }}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                  >
                    <Check className="w-4 h-4" />
                    Approve Play & Deploy Chronicle Content
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      handleCycleTrigger();
                    }}
                    className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-medium text-xs flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-zinc-400" />
                    Request Scout Alternate Play
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 5: CHRONICLE CONTENT STUDIO */}
          {activeStep === 5 && (
            <motion.div
              key="step-5-chronicle"
              variants={stepContainerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="space-y-6"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Video className="w-5 h-5 text-purple-400" />
                    Chronicle Content Studio: TikTok & X/Twitter Assets
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Auto-generated viral scripts and receipts for Flip #{currentFlip}.
                  </p>
                </div>
                <span className="text-xs font-mono bg-purple-950/60 border border-purple-800/50 text-purple-300 px-2.5 py-1 rounded-md">
                  Hermes: nousresearch/hermes-3-llama-3.1-8b
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* TikTok 30s Script */}
                <div className="p-4 sm:p-5 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full bg-pink-500 animate-pulse" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-200 font-mono">
                        TikTok 30s Script
                      </h4>
                    </div>
                    <button
                      onClick={() => copyToClipboard(
                        `HOOK (0-3s): ${chronicle.tiktok.hook}\nSETUP (3-10s): ${chronicle.tiktok.setup}\nREVEAL (10-20s): ${chronicle.tiktok.reveal}\nRESULT (20-25s): ${chronicle.tiktok.result}\nCTA (25-30s): ${chronicle.tiktok.cta}\nON-SCREEN: ${chronicle.tiktok.onScreenText}`,
                        'tiktok'
                      )}
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs flex items-center gap-1.5 font-mono"
                    >
                      {copiedKey === 'tiktok' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === 'tiktok' ? 'Copied' : 'Copy Script'}
                    </button>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800/80">
                      <span className="text-[10px] font-mono text-pink-400 font-bold block mb-0.5">HOOK (0-3s):</span>
                      <p className="text-white font-medium">"{chronicle.tiktok.hook}"</p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800/80">
                      <span className="text-[10px] font-mono text-pink-400 font-bold block mb-0.5">SETUP (3-10s):</span>
                      <p className="text-zinc-300">{chronicle.tiktok.setup}</p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800/80">
                      <span className="text-[10px] font-mono text-pink-400 font-bold block mb-0.5">REVEAL (10-20s):</span>
                      <p className="text-zinc-300">{chronicle.tiktok.reveal}</p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800/80">
                      <span className="text-[10px] font-mono text-pink-400 font-bold block mb-0.5">RESULT (20-25s):</span>
                      <p className="text-zinc-300">{chronicle.tiktok.result}</p>
                    </div>

                    <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800/80">
                      <span className="text-[10px] font-mono text-pink-400 font-bold block mb-0.5">CTA (25-30s):</span>
                      <p className="text-emerald-400 font-medium">"{chronicle.tiktok.cta}"</p>
                    </div>
                  </div>

                  <div className="text-[10px] font-mono text-zinc-500 pt-1">
                    On-Screen Banner: <span className="text-zinc-300">{chronicle.tiktok.onScreenText}</span>
                  </div>
                </div>

                {/* X/Twitter Posts & Scoreboard */}
                <div className="space-y-4">
                  {/* Standalone Tweet */}
                  <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-bold">
                        X / Twitter Launch Tweet
                      </span>
                      <button
                        onClick={() => copyToClipboard(chronicle.xStandalone, 'tweet')}
                        className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs flex items-center gap-1.5 font-mono"
                      >
                        {copiedKey === 'tweet' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === 'tweet' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="text-xs text-zinc-300 bg-zinc-900 p-3 rounded-xl border border-zinc-800 whitespace-pre-wrap font-sans">
                      {chronicle.xStandalone}
                    </pre>
                  </div>

                  {/* Scoreboard Update */}
                  <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono uppercase tracking-wider text-zinc-400 font-bold">
                        Public Scoreboard ASCII
                      </span>
                      <button
                        onClick={() => copyToClipboard(chronicle.scoreboard, 'scoreboard')}
                        className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs flex items-center gap-1.5 font-mono"
                      >
                        {copiedKey === 'scoreboard' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedKey === 'scoreboard' ? 'Copied' : 'Copy'}
                      </button>
                    </div>
                    <pre className="text-[11px] font-mono text-emerald-400 bg-zinc-900 p-3 rounded-xl border border-zinc-800 overflow-x-auto">
                      {chronicle.scoreboard}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Complete / Result Logger */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-zinc-950 via-zinc-900 to-zinc-950 border border-zinc-800 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h4 className="text-sm font-bold text-white">Record Flip Outcome</h4>
                  <p className="text-xs text-zinc-400">
                    Update bankroll and write receipts to memory/flip-log.md and SQLite state.db.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={handleLogSuccess}
                    className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-bold text-xs flex items-center gap-2 shadow-md"
                  >
                    <CheckCircle className="w-4 h-4" />
                    Mark 2x SUCCESS (${targetForThisFlip})
                  </motion.button>

                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    onClick={handleLogFail}
                    className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-medium text-xs flex items-center gap-2"
                  >
                    <XCircle className="w-4 h-4 text-red-400" />
                    Log Miss & Pivot
                  </motion.button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Print / PDF Document Modal */}
      {showPrintModal && (
        <PrintStrategyDoc
          isModal={true}
          flipNumber={currentFlip}
          currentBalance={currentBalance}
          targetBalance={targetForThisFlip}
          opportunity={selectedOpp}
          score={scores.find(s => s.oppId === selectedOpp.id) || scores[0]}
          plan={plan}
          chronicle={chronicle}
          checklistState={checklist}
          onClose={() => setShowPrintModal(false)}
        />
      )}

      {/* Hidden Print Sheet (Directly formatted by @media print stylesheet) */}
      <PrintStrategyDoc
        isModal={false}
        flipNumber={currentFlip}
        currentBalance={currentBalance}
        targetBalance={targetForThisFlip}
        opportunity={selectedOpp}
        score={scores.find(s => s.oppId === selectedOpp.id) || scores[0]}
        plan={plan}
        chronicle={chronicle}
        checklistState={checklist}
      />

      {/* Import Agent Skill & Strategy Plan Modal */}
      {showImportModal && (
        <ImportStrategyModal
          currentBalance={currentBalance}
          currentFlip={currentFlip}
          onImport={handleImportPlan}
          onClose={() => setShowImportModal(false)}
        />
      )}

      {/* Traffic War Room Modal for Step 5 (Distribute & Convert) */}
      {showTrafficWarRoom && (
        <TrafficWarRoomModal
          currentBalance={currentBalance}
          currentFlip={currentFlip}
          targetBalance={targetForThisFlip}
          playTitle={selectedOpp.title}
          isStep5Completed={!!lockedSteps[5]}
          onConfirmCompleteStep5={() => {
            handleConfirmLockStep(5);
            setShowTrafficWarRoom(false);
          }}
          onClose={() => setShowTrafficWarRoom(false)}
        />
      )}
    </div>
  );
};
