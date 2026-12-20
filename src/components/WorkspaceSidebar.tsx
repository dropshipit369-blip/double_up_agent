import React, { useState, useEffect } from 'react';
import { LADDER_STEPS } from '../data/challengeData';
import { soundEngine } from '../services/soundEngine';
import { ActiveStageKey } from '../services/vaultLedgerLogic';
import {
  Stage1SubTab,
  WorkspaceMenuId,
  WORKFLOW_STEP_SHORT_LABELS,
  getDefaultMenusForState,
} from '../services/navigationConfig';
import {
  AUSTRALIAN_CITY_PRESETS,
  UserLocationProfile,
} from '../services/locationService';
import { CompoundingCurve } from './CompoundingCurve';
import {
  ChevronDown,
  ChevronRight,
  Check,
  MapPin,
  BarChart3,
  BookOpen,
  Layers,
  ListChecks,
  Radar,
  Cloud,
  LogOut,
  Volume2,
  VolumeX,
  Compass,
  FileUp,
  Printer,
  X,
} from 'lucide-react';

interface WorkspaceSidebarProps {
  activeTab: string;
  activeStage: ActiveStageKey;
  stage1SubTab: Stage1SubTab;
  currentBalance: number;
  currentFlip: number;
  lockedSteps: Record<number, boolean>;
  salesCount: number;
  liveQualifiedCount: number;
  liveScoutLeadsCount: number;
  liveRejectedCount: number;
  savedDealsCount: number;
  activeLocation: UserLocationProfile;
  onSelectLocationProfile: (loc: UserLocationProfile) => void;
  onSelectFlip: (flipNum: number) => void;
  onNavigateWorkflowStep: (stepId: 1 | 2 | 3 | 4 | 5) => void;
  onNavigateStage1SubTab: (subTab: Stage1SubTab) => void;
  onNavigateTab: (tab: string) => void;
  onOpenImportModal: () => void;
  onOpenPdfModal: () => void;
  isUserSignedIn: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  soundOn: boolean;
  onToggleSound: () => void;
  onOpenGuide: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeTab,
  activeStage,
  stage1SubTab,
  currentBalance,
  currentFlip,
  lockedSteps,
  salesCount,
  liveQualifiedCount,
  liveScoutLeadsCount,
  liveRejectedCount,
  savedDealsCount,
  activeLocation,
  onSelectLocationProfile,
  onSelectFlip,
  onNavigateWorkflowStep,
  onNavigateStage1SubTab,
  onNavigateTab,
  onOpenImportModal,
  onOpenPdfModal,
  isUserSignedIn,
  onSignIn,
  onSignOut,
  soundOn,
  onToggleSound,
  onOpenGuide,
  isMobileOpen,
  onCloseMobile,
}) => {
  const [openMenus, setOpenMenus] = useState<Record<WorkspaceMenuId, boolean>>(() =>
    getDefaultMenusForState(activeTab)
  );

  useEffect(() => {
    setOpenMenus((prev) => {
      const next = { ...prev };
      if (activeTab === 'runner') next.workflow = true;
      if (activeTab === 'map') next.sourcing = true;
      if (activeTab === 'learning' || activeTab === 'log') next.reports = true;
      if (activeTab === 'rules' || activeTab === 'prompts' || activeTab === 'team') {
        next.playbook = true;
      }
      return next;
    });
  }, [activeTab]);

  const toggleMenu = (menuId: WorkspaceMenuId) => {
    soundEngine.playMechanicalClick();
    setOpenMenus((prev) => ({ ...prev, [menuId]: !prev[menuId] }));
  };

  const flipsOnly = LADDER_STEPS.filter((s) => s.flip > 0);
  const completedStepCount = [1, 2, 3, 4, 5].filter((id) => !!lockedSteps[id]).length;

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between bg-[#0F1218]">
      <div className="divide-y divide-[#1D2330]">
        {/* Active Capital Tier + Interactive 10-Step Compounding Instrument */}
        <div className="px-4 py-4 space-y-3">
          <div className="flex items-baseline justify-between gap-2 text-[11px] font-mono tabular-nums">
            <span className="text-[#B8F25A] font-semibold">
              Double {String(currentFlip).padStart(2, '0')} / 10
            </span>
            <span className="text-[#7C879B]">{completedStepCount}/5 Steps</span>
          </div>

          <div className="flex items-end justify-between gap-2">
            <div className="font-mono tabular-nums leading-none space-y-1">
              <div className="text-2xl font-bold text-[#F3F5F8] tracking-tight">
                ${currentBalance.toLocaleString()}
              </div>
              <div className="text-[11px] text-[#9AA5B8]">
                Target{' '}
                <span className="text-[#B8F25A] font-semibold">
                  ${(currentBalance * 2).toLocaleString()} AUD
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => toggleMenu('ladder')}
              aria-expanded={openMenus.ladder}
              className="text-[11px] font-mono font-semibold text-[#7EB4FF] hover:text-[#B8F25A] cursor-pointer shrink-0 transition-colors"
            >
              {openMenus.ladder ? 'Hide List' : 'All Tiers'}
            </button>
          </div>

          {/* Interactive 10-step visual ladder curve */}
          <CompoundingCurve
            currentFlip={currentFlip}
            currentBalance={currentBalance}
            onSelectFlip={(flipNum) => {
              onSelectFlip(flipNum);
              onCloseMobile();
            }}
            compact
          />
        </div>

        {/* Collapsible Tier List */}
        {openMenus.ladder && (
          <div
            id="ladder-progress-section"
            data-tour-id="ladder-progress"
            className="bg-[#0B0D12] py-1 max-h-80 overflow-y-auto divide-y divide-[#1A1F2B] border-b border-[#232936]"
          >
            {flipsOnly.map((step) => {
              const isPassed = currentBalance >= step.targetBalance;
              const isCurrent = step.flip === currentFlip;
              return (
                <button
                  key={step.flip}
                  type="button"
                  onClick={() => {
                    soundEngine.playMechanicalClick();
                    onSelectFlip(step.flip);
                    onCloseMobile();
                  }}
                  aria-label={`Flip ${step.flip}: Target $${step.targetBalance}`}
                  className={`w-full text-left px-4 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#B8F25A] text-[#0A0C10] font-bold'
                      : 'text-[#C8D0DD] hover:bg-[#141821]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        isCurrent ? 'text-[#0A0C10]' : isPassed ? 'text-[#B8F25A]' : 'text-[#7C879B]'
                      }`}
                    >
                      {String(step.flip).padStart(2, '0')}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums truncate">
                      ${step.startBalance.toLocaleString()} → ${step.targetBalance.toLocaleString()}
                    </span>
                  </div>
                  {isPassed ? (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${isCurrent ? 'text-[#0A0C10]' : 'text-[#B8F25A]'}`}
                    />
                  ) : isCurrent ? (
                    <span className="font-mono text-[10px] font-bold">Active</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        )}

        {/* Menu 1: Flip Workflow */}
        <div className="py-2">
          <button
            type="button"
            onClick={() => toggleMenu('workflow')}
            aria-expanded={openMenus.workflow}
            className="w-full px-4 py-2 flex items-center justify-between text-xs font-semibold text-[#F3F5F8] hover:bg-[#141821] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <ListChecks className="w-3.5 h-3.5 text-[#B8F25A]" />
              <span>Flip Workflow</span>
            </span>
            {openMenus.workflow ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#7C879B]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
            )}
          </button>

          {openMenus.workflow && (
            <div className="mt-1 px-3 space-y-0.5 pb-1.5">
              {([1, 2, 3, 4, 5] as const).map((stepId) => {
                const isSealed = !!lockedSteps[stepId];
                const isActive =
                  activeTab === 'runner' &&
                  (activeStage === stepId || (stepId === 5 && activeStage === 'COMPLETE'));

                return (
                  <button
                    key={stepId}
                    type="button"
                    onClick={() => {
                      soundEngine.playMechanicalClick();
                      onNavigateWorkflowStep(stepId);
                      onCloseMobile();
                    }}
                    className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1A1F2B] text-[#F3F5F8] font-semibold'
                        : 'text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8]'
                    }`}
                  >
                    <span className="truncate">
                      <span
                        className={`font-mono mr-2 text-[11px] tabular-nums ${
                          isActive ? 'text-[#B8F25A]' : isSealed ? 'text-[#B8F25A]/75' : 'text-[#596478]'
                        }`}
                      >
                        0{stepId}
                      </span>
                      {WORKFLOW_STEP_SHORT_LABELS[stepId]}
                    </span>
                    {isSealed ? (
                      <Check
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-[#B8F25A]' : 'text-[#B8F25A]/75'
                        }`}
                      />
                    ) : stepId === 5 ? (
                      <span className="font-mono text-[10px] tabular-nums text-[#7C879B] shrink-0">
                        {salesCount}/3
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Menu 2: Sourcing & Deals */}
        <div className="py-2">
          <button
            type="button"
            onClick={() => toggleMenu('sourcing')}
            aria-expanded={openMenus.sourcing}
            className="w-full px-4 py-2 flex items-center justify-between text-xs font-semibold text-[#F3F5F8] hover:bg-[#141821] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <Radar className="w-3.5 h-3.5 text-[#7EB4FF]" />
              <span>Sourcing &amp; Deals</span>
            </span>
            {openMenus.sourcing ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#7C879B]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
            )}
          </button>

          {openMenus.sourcing && (
            <div className="mt-1 px-3 space-y-0.5 pb-1.5">
              {(
                [
                  {
                    id: 'qualified' as const,
                    label: 'Live 2x Deals',
                    count: liveQualifiedCount > 0 ? liveQualifiedCount : undefined,
                  },
                  {
                    id: 'scouts' as const,
                    label: 'Marketplaces & Reddit',
                    count: liveScoutLeadsCount > 0 ? liveScoutLeadsCount : undefined,
                  },
                  {
                    id: 'rejected' as const,
                    label: 'Rejected Audit',
                    count: liveRejectedCount > 0 ? liveRejectedCount : undefined,
                  },
                  {
                    id: 'watchlist' as const,
                    label: 'Saved Watchlist',
                    count: savedDealsCount > 0 ? savedDealsCount : undefined,
                  },
                  {
                    id: 'playbooks' as const,
                    label: 'Playbooks & AI Scan',
                  },
                ]
              ).map((sub) => {
                const isActive =
                  activeTab === 'runner' && activeStage === 1 && stage1SubTab === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playMechanicalClick();
                      onNavigateStage1SubTab(sub.id);
                      onCloseMobile();
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#1A1F2B] text-[#B8F25A] font-semibold'
                        : 'text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8]'
                    }`}
                  >
                    <span className="truncate">{sub.label}</span>
                    {sub.count !== undefined && (
                      <span
                        className={`font-mono text-[11px] tabular-nums ${
                          isActive ? 'text-[#B8F25A]' : 'text-[#7C879B]'
                        }`}
                      >
                        {sub.count}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                id="nav-tab-map"
                data-tour-id="nav-tab-map"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onNavigateTab('map');
                  onCloseMobile();
                }}
                className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  activeTab === 'map'
                    ? 'bg-[#1A1F2B] text-[#B8F25A] font-semibold'
                    : 'text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8]'
                }`}
              >
                <span className="truncate">{activeLocation.city} Supplier Map</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onOpenImportModal();
                  onCloseMobile();
                }}
                className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8] cursor-pointer transition-colors"
              >
                <span className="truncate">Import Custom Deal</span>
                <FileUp className="w-3 h-3 text-[#7C879B] shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Menu 3: Analytics & Ledger */}
        <div className="py-2">
          <button
            type="button"
            onClick={() => toggleMenu('reports')}
            aria-expanded={openMenus.reports}
            className="w-full px-4 py-2 flex items-center justify-between text-xs font-semibold text-[#F3F5F8] hover:bg-[#141821] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <BarChart3 className="w-3.5 h-3.5 text-[#F0B45A]" />
              <span>Analytics &amp; Ledger</span>
            </span>
            {openMenus.reports ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#7C879B]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
            )}
          </button>

          {openMenus.reports && (
            <div className="mt-1 px-3 space-y-0.5 pb-1.5">
              <button
                type="button"
                id="nav-tab-learning"
                data-tour-id="nav-tab-learning"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onNavigateTab('learning');
                  onCloseMobile();
                }}
                className={`w-full px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  activeTab === 'learning'
                    ? 'bg-[#1A1F2B] text-[#B8F25A] font-semibold'
                    : 'text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8]'
                }`}
              >
                Learning Matrix
              </button>

              <button
                type="button"
                id="nav-tab-log"
                data-tour-id="nav-tab-log"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onNavigateTab('log');
                  onCloseMobile();
                }}
                className={`w-full px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                  activeTab === 'log'
                    ? 'bg-[#1A1F2B] text-[#B8F25A] font-semibold'
                    : 'text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8]'
                }`}
              >
                Flip Receipts Log
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playMechanicalClick();
                  onOpenPdfModal();
                  onCloseMobile();
                }}
                className="w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8] cursor-pointer transition-colors"
              >
                <span>Print Manifest Sheet</span>
                <Printer className="w-3 h-3 text-[#7C879B] shrink-0" />
              </button>
            </div>
          )}
        </div>

        {/* Menu 4: Playbook & Guides */}
        <div className="py-2">
          <button
            type="button"
            onClick={() => toggleMenu('playbook')}
            aria-expanded={openMenus.playbook}
            className="w-full px-4 py-2 flex items-center justify-between text-xs font-semibold text-[#F3F5F8] hover:bg-[#141821] cursor-pointer transition-colors"
          >
            <span className="inline-flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-[#9AA5B8]" />
              <span>Playbook &amp; Guides</span>
            </span>
            {openMenus.playbook ? (
              <ChevronDown className="w-3.5 h-3.5 text-[#7C879B]" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 text-[#7C879B]" />
            )}
          </button>

          {openMenus.playbook && (
            <div className="mt-1 px-3 space-y-0.5 pb-1.5">
              {(
                [
                  { id: 'rules', label: 'Rules & Safeguards' },
                  { id: 'prompts', label: 'Listing Prompts' },
                  { id: 'team', label: 'Agent Cluster' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  id={`nav-tab-${item.id}`}
                  data-tour-id={`nav-tab-${item.id}`}
                  onClick={() => {
                    soundEngine.playMechanicalClick();
                    onNavigateTab(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full px-3 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                    activeTab === item.id
                      ? 'bg-[#1A1F2B] text-[#B8F25A] font-semibold'
                      : 'text-[#9AA5B8] hover:bg-[#141821] hover:text-[#F3F5F8]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Mobile City Selector */}
        <div className="md:hidden px-4 py-3 space-y-1.5 bg-[#0B0D12]">
          <div className="text-[11px] font-mono text-[#7C879B] flex items-center gap-1.5">
            <MapPin className="w-3 h-3 text-[#B8F25A]" />
            <span>Sourcing City</span>
          </div>
          <select
            aria-label="Mobile Select Australian City"
            value={activeLocation.id}
            onChange={(e) => {
              const next = AUSTRALIAN_CITY_PRESETS[e.target.value];
              if (next) onSelectLocationProfile(next);
            }}
            className="w-full px-2.5 py-2 bg-[#141821] border border-[#232936] text-xs font-medium text-[#F3F5F8]"
          >
            {Object.values(AUSTRALIAN_CITY_PRESETS).map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.city}, {preset.state}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Quiet Footer Utilities */}
      <div className="px-4 py-3 border-t border-[#1D2330] bg-[#0B0D12] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        {isUserSignedIn ? (
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1 font-medium text-[#B8F25A] hover:text-[#F3F5F8] cursor-pointer transition-colors"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Synced</span>
            <LogOut className="w-3 h-3 text-[#7C879B]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-1 font-medium text-[#9AA5B8] hover:text-[#F3F5F8] cursor-pointer transition-colors"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Cloud Sync</span>
          </button>
        )}

        <div className="flex items-center gap-2 text-[#9AA5B8]">
          <button
            type="button"
            onClick={onToggleSound}
            className="inline-flex items-center gap-1 hover:text-[#F3F5F8] cursor-pointer transition-colors"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{soundOn ? 'Sound' : 'Muted'}</span>
          </button>
          <span aria-hidden="true" className="text-[#2D3547]">·</span>
          <button
            type="button"
            onClick={() => {
              soundEngine.playMechanicalClick();
              onOpenGuide();
              onCloseMobile();
            }}
            className="inline-flex items-center gap-1 hover:text-[#F3F5F8] cursor-pointer transition-colors"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Guide</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Fixed Rail */}
      <aside
        aria-label="Workspace Menu Navigation"
        className="hidden lg:flex lg:w-[272px] shrink-0 bg-[#0F1218] border-r border-[#232936] flex-col"
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#050608]/75 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            aria-label="Mobile Navigation Drawer"
            className="relative w-72 max-w-[85vw] h-full bg-[#0F1218] border-r border-[#232936] z-10 flex flex-col overflow-y-auto"
          >
            <div className="px-4 h-14 border-b border-[#232936] flex items-center justify-between shrink-0">
              <span className="font-display font-extrabold text-base text-[#F3F5F8] inline-flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#B8F25A]" />
                <span>Menus</span>
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-2 text-[#9AA5B8] hover:text-[#F3F5F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebarContent}</div>
          </aside>
        </div>
      )}
    </>
  );
};
