import { FlipLogEntry, LearningLoopState, LearnedRule, CategoryPerformance, Opportunity, RiskScore } from '../types';

/**
 * Normalizes loose category titles into standardized core clusters
 */
export function normalizeCategory(categoryName: string): string {
  const lower = (categoryName || '').toLowerCase();
  if (lower.includes('digital') || lower.includes('template') || lower.includes('prompt') || lower.includes('notion')) {
    return 'Digital Asset / Product';
  }
  if (lower.includes('b2b') || lower.includes('service') || lower.includes('lead') || lower.includes('consult')) {
    return 'B2B Service & Outbound Kit';
  }
  if (lower.includes('physical') || lower.includes('thrift') || lower.includes('hardware') || lower.includes('arbitrage')) {
    return 'Physical Goods Resale';
  }
  if (lower.includes('affiliate') || lower.includes('pre-order') || lower.includes('referral')) {
    return 'Affiliate & Pre-Sales';
  }
  if (lower.includes('speculat') || lower.includes('crypto') || lower.includes('market trade')) {
    return 'Speculative Market Trading';
  }
  return 'Alternative Micro-Play';
}

/**
 * Ingests historical flip logs (successes and failures) and builds an adaptive
 * learning policy matrix with weights, post-mortems, and execution heuristics.
 */
export function computeLearningLoop(history: FlipLogEntry[]): LearningLoopState {
  // Baseline category tracking map
  const categories: Record<string, CategoryPerformance> = {
    'Digital Asset / Product': {
      category: 'Digital Asset / Product',
      attempts: 0,
      successes: 0,
      fails: 0,
      winRate: 100,
      avgHours: 18,
      weight: 1.25,
      status: 'PREFERRED',
      keyTakeaway: 'Zero inventory cost, instant digital delivery, 100% gross margin.'
    },
    'B2B Service & Outbound Kit': {
      category: 'B2B Service & Outbound Kit',
      attempts: 0,
      successes: 0,
      fails: 0,
      winRate: 85,
      avgHours: 14,
      weight: 1.15,
      status: 'PREFERRED',
      keyTakeaway: 'High buyer intent from founders seeking verified SDR leads and templates.'
    },
    'Physical Goods Resale': {
      category: 'Physical Goods Resale',
      attempts: 0,
      successes: 0,
      fails: 0,
      winRate: 50,
      avgHours: 28,
      weight: 0.85,
      status: 'CAUTION',
      keyTakeaway: 'High single-unit margin, but meetup transit time and cash lockup hazard.'
    },
    'Affiliate & Pre-Sales': {
      category: 'Affiliate & Pre-Sales',
      attempts: 0,
      successes: 0,
      fails: 0,
      winRate: 40,
      avgHours: 36,
      weight: 0.70,
      status: 'CAUTION',
      keyTakeaway: 'Zero build time, but platform payout holds often breach 24h deadline.'
    },
    'Speculative Market Trading': {
      category: 'Speculative Market Trading',
      attempts: 0,
      successes: 0,
      fails: 0,
      winRate: 15,
      avgHours: 4,
      weight: 0.10,
      status: 'RESTRICTED',
      keyTakeaway: 'Hard rejection. Breaches public challenge rules on ruin and gambling.'
    }
  };

  const learnedRules: LearnedRule[] = [
    {
      id: 'heuristic-core-1',
      category: 'Digital Asset / Product',
      rule: 'Zero Capital Ruin Defense: Digital products require $0 upfront capital, leaving 100% of reserve bankroll protected if sales stall.',
      sourceFlip: 1,
      outcome: 'HEURISTIC',
      impact: 'BOOST',
      weightAdjustment: 0.25,
      timestamp: 'Challenge Origin'
    },
    {
      id: 'heuristic-core-2',
      category: 'Affiliate & Pre-Sales',
      rule: '24-Hour Settlement Constraint: Downgrade plays where payment clearance exceeds 24 hours (e.g. net-30 affiliate networks).',
      sourceFlip: 1,
      outcome: 'HEURISTIC',
      impact: 'SPEED_FILTER',
      weightAdjustment: -0.3,
      timestamp: 'Challenge Origin'
    },
    {
      id: 'heuristic-core-3',
      category: 'Physical Goods Resale',
      rule: 'Liquidity Lockup Rule: If deploying >50% of bankroll into physical inventory, require confirmed sold comps of 2.5x+ within past 7 days.',
      sourceFlip: 1,
      outcome: 'HEURISTIC',
      impact: 'STRICT_EXIT',
      weightAdjustment: -0.15,
      timestamp: 'Challenge Origin'
    }
  ];

  let completedSuccesses = 0;
  let completedFails = 0;
  let totalHours = 0;

  // Process all completed historical logs
  history.forEach((entry) => {
    if (entry.result === 'PENDING') return;

    const catKey = normalizeCategory(entry.playCategory);
    if (!categories[catKey]) {
      categories[catKey] = {
        category: catKey,
        attempts: 0,
        successes: 0,
        fails: 0,
        winRate: 50,
        avgHours: entry.timeTakenHours || 24,
        weight: 1.0,
        status: 'NEUTRAL',
        keyTakeaway: `Observed in Flip #${entry.flipNumber}`
      };
    }

    const cat = categories[catKey];
    cat.attempts += 1;
    totalHours += (entry.timeTakenHours || 20);

    if (entry.result === 'SUCCESS') {
      completedSuccesses += 1;
      cat.successes += 1;
      cat.weight = Math.min(2.0, Number((cat.weight + 0.30).toFixed(2)));
      cat.keyTakeaway = `Validated in Flip #${entry.flipNumber}: +$${((entry.balanceAfter || 0) - entry.balanceBefore).toFixed(0)} gain in ${entry.timeTakenHours || 18}h.`;

      learnedRules.unshift({
        id: `learned-success-f${entry.flipNumber}-${Date.now()}`,
        category: catKey,
        rule: `Reinforced Pattern (Flip #${entry.flipNumber}): "${entry.playTitle}" doubled $${entry.balanceBefore} → $${entry.balanceAfter || entry.targetBalance} in ${entry.timeTakenHours || 18}h. Continue prioritizing this archetype.`,
        sourceFlip: entry.flipNumber,
        outcome: 'SUCCESS',
        impact: 'BOOST',
        weightAdjustment: 0.30,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    } else if (entry.result === 'FAIL') {
      completedFails += 1;
      cat.fails += 1;
      cat.weight = Math.max(0.2, Number((cat.weight - 0.45).toFixed(2)));
      cat.status = cat.attempts >= 1 ? 'CAUTION' : 'RESTRICTED';
      cat.keyTakeaway = `Post-Mortem Flip #${entry.flipNumber}: Missed target. Reason: ${entry.notes || 'Execution delay'}.`;

      learnedRules.unshift({
        id: `learned-fail-f${entry.flipNumber}-${Date.now()}`,
        category: catKey,
        rule: `Post-Mortem Safeguard (Flip #${entry.flipNumber}): "${entry.playTitle}" failed. Root cause: ${entry.notes || 'Delivery or conversion bottleneck'}. Down-ranking category by 45% and enforcing tighter fallback stop-losses.`,
        sourceFlip: entry.flipNumber,
        outcome: 'FAIL',
        impact: 'PENALIZE',
        weightAdjustment: -0.45,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
    }

    // Recompute win rate
    cat.winRate = Math.round((cat.successes / cat.attempts) * 100);
    if (cat.winRate >= 75) cat.status = 'PREFERRED';
    else if (cat.winRate <= 40) cat.status = 'CAUTION';
  });

  const totalEvaluated = completedSuccesses + completedFails;
  const overallWinRate = totalEvaluated > 0 ? Math.round((completedSuccesses / totalEvaluated) * 100) : 100;

  // Build policy recommendations based on learned state
  const policyRecommendations: string[] = [];
  const avoidPatterns: string[] = [];

  // Sort categories by learned weight
  const sortedCategories = Object.values(categories).sort((a, b) => b.weight - a.weight);
  const bestCategory = sortedCategories[0]?.category || 'Digital Asset / Product';

  if (completedSuccesses > 0) {
    policyRecommendations.push(`Capitalize on ${bestCategory} (Weight: ${sortedCategories[0]?.weight}x) based on empirical double completion.`);
  } else {
    policyRecommendations.push('Prioritize zero-capital digital products to ensure 100% bankroll preservation during initial flips.');
  }

  if (completedFails > 0) {
    policyRecommendations.push(`Strictly enforce Fallback Plans before Hour 18 if conversion velocity trails target projection.`);
    avoidPatterns.push('Avoid unvalidated physical items or delayed payment networks that caused past missed targets.');
  } else {
    avoidPatterns.push('Avoid speculative bets with >30% capital loss risk.');
  }

  return {
    totalFlips: totalEvaluated,
    successCount: completedSuccesses,
    failCount: completedFails,
    overallWinRate,
    learnedRules,
    categoryPerformance: categories,
    accumulatedAlpha: completedSuccesses * 1.0 - completedFails * 0.5,
    policyRecommendations,
    avoidPatterns,
    recommendedArchetype: bestCategory,
    lastRetrained: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
}

/**
 * Applies the learning loop state to raw generated opportunities and scores,
 * dynamically boosting winning archetypes and penalizing failure modes.
 */
export function applyLearningLoop(
  rawOpportunities: Opportunity[],
  rawScores: RiskScore[],
  loopState: LearningLoopState
): {
  opportunities: Opportunity[];
  scores: RiskScore[];
  recommendedOppId: number;
  learningRationale: string;
} {
  const adjustedScores: RiskScore[] = [];
  const adjustedOpps: Opportunity[] = [];

  rawOpportunities.forEach((opp) => {
    const normCat = normalizeCategory(opp.category);
    const perf = loopState.categoryPerformance[normCat];
    const weight = perf ? perf.weight : 1.0;

    const originalScore = rawScores.find(s => s.oppId === opp.id) || {
      oppId: opp.id,
      doublePct: 60,
      speed: 60,
      lossRisk: 15,
      effort: 'M' as const,
      ethics: 'OK' as const,
      verdict: 'GO' as const
    };

    // Calculate dynamically adjusted scores
    let adjustedDoublePct = Math.min(95, Math.max(10, Math.round(originalScore.doublePct * weight)));
    let adjustedSpeed = Math.min(95, Math.max(10, Math.round(originalScore.speed * (weight >= 1.0 ? 1.05 : 0.85))));
    let adjustedLossRisk = originalScore.lossRisk;

    let learnedAdjustment = '';
    let ruleTag = '';

    if (weight > 1.1) {
      adjustedLossRisk = Math.max(2, Math.round(originalScore.lossRisk * 0.8));
      learnedAdjustment = `Boosted by Learning Loop (+${Math.round((weight - 1) * 100)}%): Category has proven success record (${perf?.winRate ?? 100}% win rate).`;
      ruleTag = `REINFORCED (${weight}x)`;
    } else if (weight < 0.8) {
      adjustedLossRisk = Math.min(95, Math.round(originalScore.lossRisk * 1.5));
      learnedAdjustment = `Penalized by Learning Loop (-${Math.round((1 - weight) * 100)}%): Down-ranked due to past missed target or settlement bottleneck.`;
      ruleTag = `PENALIZED (${weight}x)`;
    } else {
      learnedAdjustment = `Neutral baseline weight (${weight}x). No historical failures recorded in this cluster.`;
      ruleTag = `NEUTRAL (1.0x)`;
    }

    // Determine verdict
    let verdict: 'GO' | 'CAUTION' | 'NO' = originalScore.verdict;
    if (adjustedLossRisk > 60 || adjustedDoublePct < 35 || weight <= 0.4) {
      verdict = 'NO';
    } else if (adjustedLossRisk > 25 || adjustedDoublePct < 55 || weight < 1.0) {
      verdict = 'CAUTION';
    } else {
      verdict = 'GO';
    }

    adjustedScores.push({
      ...originalScore,
      doublePct: adjustedDoublePct,
      speed: adjustedSpeed,
      lossRisk: adjustedLossRisk,
      verdict,
      learnedAdjustment,
      rationale: `${originalScore.rationale || ''} [Learning Loop: ${learnedAdjustment}]`
    });

    adjustedOpps.push({
      ...opp,
      learningFeedback: {
        multiplier: weight,
        ruleTag,
        rationale: learnedAdjustment
      }
    });
  });

  // Pick best opportunity based on combined Learning-Weighted Score
  const ranked = [...adjustedScores]
    .filter(s => s.verdict !== 'NO')
    .sort((a, b) => {
      const scoreA = a.doublePct * 0.5 + a.speed * 0.3 - a.lossRisk * 0.5;
      const scoreB = b.doublePct * 0.5 + b.speed * 0.3 - b.lossRisk * 0.5;
      return scoreB - scoreA;
    });

  const recommendedOppId = ranked[0]?.oppId || adjustedOpps[0].id;
  const recommendedOpp = adjustedOpps.find(o => o.id === recommendedOppId) || adjustedOpps[0];

  const learningRationale = `Hermes Strategist applied the Learning Loop across ${loopState.totalFlips} previous doubles (${loopState.overallWinRate}% historical win rate). "${recommendedOpp.title}" was selected as the #1 play because its archetype (${normalizeCategory(recommendedOpp.category)}) has the highest empirical risk-adjusted expectation (${loopState.categoryPerformance[normalizeCategory(recommendedOpp.category)]?.weight ?? 1.0}x policy multiplier).`;

  return {
    opportunities: adjustedOpps,
    scores: adjustedScores,
    recommendedOppId,
    learningRationale
  };
}
