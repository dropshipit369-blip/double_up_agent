import { VerifiedSaleRecord, VaultLedgerState } from '../types';

export type ActiveStageKey = 1 | 2 | 3 | 4 | 5 | 'COMPLETE';

/**
 * Computes the next unlocked milestone in the 5-step execution workflow.
 * If activeTourStep is 3 (Blueprint), previews step 2 (or first unlocked 1-4).
 * If activeTourStep is 4 (Traffic Mission), previews step 5.
 */
export function resolveNextActionStage(
  lockedSteps: Record<number, boolean>,
  manualInspectStep: ActiveStageKey | null,
  activeTourStep?: number | null
): ActiveStageKey {
  if (activeTourStep === 4) {
    return 5;
  }
  if (activeTourStep === 3) {
    const firstUnlocked1To4 = ([1, 2, 3, 4] as const).find((id) => !lockedSteps[id]);
    return firstUnlocked1To4 || 2;
  }
  if (manualInspectStep !== null) {
    return manualInspectStep;
  }
  const ordered: (1 | 2 | 3 | 4 | 5)[] = [1, 2, 3, 4, 5];
  for (const stepId of ordered) {
    if (!lockedSteps[stepId]) {
      return stepId;
    }
  }
  return 'COMPLETE';
}

/**
 * Enforces immutable step locking: once a step is locked with a timestamp,
 * it can never be unlocked within the same flip.
 */
export function applyImmutableStepLock(
  currentLocked: Record<number, boolean>,
  currentTimestamps: Record<number, string>,
  stepId: number,
  nowIso: string
): {
  lockedSteps: Record<number, boolean>;
  lockedStepTimestamps: Record<number, string>;
  wasNewlyLocked: boolean;
} {
  if (stepId < 1 || stepId > 5) {
    return {
      lockedSteps: { ...currentLocked },
      lockedStepTimestamps: { ...currentTimestamps },
      wasNewlyLocked: false,
    };
  }
  if (currentLocked[stepId]) {
    return {
      lockedSteps: { ...currentLocked },
      lockedStepTimestamps: { ...currentTimestamps },
      wasNewlyLocked: false,
    };
  }
  return {
    lockedSteps: { ...currentLocked, [stepId]: true },
    lockedStepTimestamps: { ...currentTimestamps, [stepId]: nowIso },
    wasNewlyLocked: true,
  };
}

/**
 * Merges incoming client state with existing server ledger state while strictly
 * preserving already-locked steps and their original lock timestamps for the same flip.
 */
export function mergeVaultLedgerState(
  existing: VaultLedgerState,
  incoming: Partial<VaultLedgerState>,
  nowIso: string
): VaultLedgerState {
  const isNewFlip =
    typeof incoming.currentFlip === 'number' && incoming.currentFlip !== existing.currentFlip;

  const mergedLocked: Record<number, boolean> = isNewFlip
    ? { ...(incoming.lockedSteps || { 1: true }) }
    : { ...existing.lockedSteps };

  const mergedTimestamps: Record<number, string> = isNewFlip
    ? { ...(incoming.lockedStepTimestamps || { 1: nowIso }) }
    : { ...existing.lockedStepTimestamps };

  if (!isNewFlip && incoming.lockedSteps) {
    for (const [key, val] of Object.entries(incoming.lockedSteps)) {
      const stepNum = Number(key);
      if (val === true && !mergedLocked[stepNum]) {
        mergedLocked[stepNum] = true;
        mergedTimestamps[stepNum] =
          incoming.lockedStepTimestamps?.[stepNum] || nowIso;
      }
      // Note: if existing had mergedLocked[stepNum] === true, we NEVER allow setting it to false.
    }
  }

  const mergedChecklist: Record<number, boolean> = {
    ...(isNewFlip ? {} : existing.checklist),
    ...(incoming.checklist || {}),
  };
  // Any locked step must also be checked
  for (const [k, isLocked] of Object.entries(mergedLocked)) {
    if (isLocked) {
      mergedChecklist[Number(k)] = true;
    }
  }

  return {
    version: existing.version || '1.2.0',
    currentBalance:
      typeof incoming.currentBalance === 'number'
        ? incoming.currentBalance
        : existing.currentBalance,
    currentFlip:
      typeof incoming.currentFlip === 'number'
        ? incoming.currentFlip
        : existing.currentFlip,
    lockedSteps: mergedLocked,
    lockedStepTimestamps: mergedTimestamps,
    checklist: mergedChecklist,
    salesCount:
      typeof incoming.salesCount === 'number'
        ? incoming.salesCount
        : existing.salesCount,
    verifiedSales: Array.isArray(incoming.verifiedSales)
      ? incoming.verifiedSales
      : existing.verifiedSales,
    flipLog: Array.isArray(incoming.flipLog) ? incoming.flipLog : existing.flipLog,
    lastUpdated: nowIso,
  };
}

/**
 * Calculates gross proceeds and progress toward the 2x target from verified sales.
 */
export function calculateVerifiedSalesProgress(
  verifiedSales: VerifiedSaleRecord[],
  flipNumber: number,
  targetBalance: number
): {
  flipSales: VerifiedSaleRecord[];
  salesCount: number;
  grossProceeds: number;
  progressPct: number;
  targetReached: boolean;
} {
  const flipSales = verifiedSales.filter(
    (s) => s.flipNumber === flipNumber && s.verified
  );
  const salesCount = flipSales.length;
  const grossProceeds = Number(
    flipSales.reduce((sum, s) => sum + s.amount, 0).toFixed(2)
  );
  const progressPct = Math.min(
    100,
    Math.round((grossProceeds / Math.max(1, targetBalance)) * 100)
  );
  return {
    flipSales,
    salesCount,
    grossProceeds,
    progressPct,
    targetReached: grossProceeds >= targetBalance,
  };
}
