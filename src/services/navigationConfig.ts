import { ActiveStageKey } from './vaultLedgerLogic';

export type Stage1SubTab = 'qualified' | 'scouts' | 'rejected' | 'watchlist' | 'playbooks';

export type WorkspaceMenuId = 'workflow' | 'ladder' | 'sourcing' | 'reports' | 'playbook';

export const WORKFLOW_STEP_SHORT_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: 'Pick Deal',
  2: 'Buy Stock',
  3: 'List Item',
  4: 'Pack & Post',
  5: 'Confirm Sale',
};

export function getShortStepLabel(stepId: number, fallbackTitle?: string): string {
  if (stepId >= 1 && stepId <= 5) {
    return WORKFLOW_STEP_SHORT_LABELS[stepId as 1 | 2 | 3 | 4 | 5];
  }
  return fallbackTitle || `Step ${stepId}`;
}

export function resolveActiveBreadcrumb(params: {
  activeTab: string;
  activeStage: ActiveStageKey;
  stage1SubTab: Stage1SubTab;
  currentFlip: number;
  cityName: string;
}): { menuLabel: string; subMenuLabel: string } {
  const { activeTab, activeStage, stage1SubTab, currentFlip, cityName } = params;
  const doublePrefix = `Double ${String(currentFlip).padStart(2, '0')}`;

  if (activeTab === 'runner') {
    if (activeStage === 1) {
      const subMap: Record<Stage1SubTab, string> = {
        qualified: '01. Qualified 2x Deals',
        scouts: '01. Marketplaces & Reddit',
        rejected: '01. Rejected Audit',
        watchlist: '01. Saved Watchlist',
        playbooks: '01. Playbooks & AI Scan',
      };
      return { menuLabel: doublePrefix, subMenuLabel: subMap[stage1SubTab] };
    }
    if (activeStage === 'COMPLETE') {
      return { menuLabel: doublePrefix, subMenuLabel: '05. Ready to Settle' };
    }
    return {
      menuLabel: doublePrefix,
      subMenuLabel: `0${activeStage}. ${getShortStepLabel(activeStage)}`,
    };
  }

  switch (activeTab) {
    case 'map':
      return { menuLabel: 'Sourcing & Maps', subMenuLabel: `${cityName} Suppliers` };
    case 'learning':
      return { menuLabel: 'Analytics & Ledger', subMenuLabel: 'Learning Matrix' };
    case 'log':
      return { menuLabel: 'Analytics & Ledger', subMenuLabel: 'Flip Receipts Log' };
    case 'rules':
      return { menuLabel: 'Playbook & Guides', subMenuLabel: 'Rules & Safeguards' };
    case 'prompts':
      return { menuLabel: 'Playbook & Guides', subMenuLabel: 'Listing Prompts' };
    case 'team':
      return { menuLabel: 'Playbook & Guides', subMenuLabel: 'Agent Cluster' };
    default:
      return { menuLabel: doublePrefix, subMenuLabel: 'Workspace' };
  }
}

export function getConciseStageHeader(params: {
  activeStage: ActiveStageKey;
  stage1SubTab: Stage1SubTab;
  currentFlip: number;
  currentBalance: number;
  targetBalance: number;
  city: string;
  state: string;
}): { title: string; subtitle: string } {
  const { activeStage, stage1SubTab, currentFlip, currentBalance, targetBalance, city, state } = params;

  if (activeStage === 1) {
    if (stage1SubTab === 'scouts') {
      return {
        title: `Marketplaces & Reddit Scouts`,
        subtitle: `Live Reddit BOLO threads and Australian reseller marketplaces tuned for ${city} ($${currentBalance.toLocaleString()} → $${targetBalance.toLocaleString()} AUD).`,
      };
    }
    if (stage1SubTab === 'rejected') {
      return {
        title: `Pre-Listing 2x Gate Audit`,
        subtitle: `Blocked ${state} deals filtered out for small discounts, missing RRP, or consumables.`,
      };
    }
    if (stage1SubTab === 'watchlist') {
      return {
        title: `Saved Deal Watchlist`,
        subtitle: `Shortlisted arbitrage candidates for Double ${String(currentFlip).padStart(2, '0')} ($${currentBalance.toLocaleString()} → $${targetBalance.toLocaleString()} AUD).`,
      };
    }
    if (stage1SubTab === 'playbooks') {
      return {
        title: `${city} Playbooks & AI Web Scan`,
        subtitle: `Static category templates & live search tools when exact live deals are thin.`,
      };
    }
    return {
      title: `Step 01 · Pick a Verified 2x Deal`,
      subtitle: `Live ${city} retail, Reddit & marketplace listings pre-screened for ≥50% off RRP ($${currentBalance.toLocaleString()} → $${targetBalance.toLocaleString()}).`,
    };
  }

  switch (activeStage) {
    case 2:
      return {
        title: `Step 02 · Buy & Verify Stock`,
        subtitle: `Confirm merchant stock, price, and sold comps in ${city} before committing $${currentBalance.toLocaleString()} AUD.`,
      };
    case 3:
      return {
        title: `Step 03 · List & Check Margin`,
        subtitle: `Publish clean AU listing copy and confirm net profit after 13.4% marketplace fees.`,
      };
    case 4:
      return {
        title: `Step 04 · Pack & Post`,
        subtitle: `Prep packaging, choose the cheapest AusPost/Sendle tier, and upload tracking.`,
      };
    case 5:
    case 'COMPLETE':
      return {
        title: `Step 05 · Sales & Payout`,
        subtitle: `Log verified receipts toward $${targetBalance.toLocaleString()} AUD to unlock Double ${String(currentFlip + 1).padStart(2, '0')}.`,
      };
  }
}

export function getDefaultMenusForState(activeTab: string): Record<WorkspaceMenuId, boolean> {
  return {
    workflow: activeTab === 'runner' || activeTab === 'map',
    ladder: false,
    sourcing: activeTab === 'runner' || activeTab === 'map',
    reports: activeTab === 'learning' || activeTab === 'log',
    playbook: activeTab === 'rules' || activeTab === 'prompts' || activeTab === 'team',
  };
}
