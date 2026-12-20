import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveNextActionStage,
  applyImmutableStepLock,
  mergeVaultLedgerState,
  calculateVerifiedSalesProgress,
} from './vaultLedgerLogic';
import { VaultLedgerState, VerifiedSaleRecord } from '../types';

test('resolveNextActionStage automatically selects the first unlocked step', () => {
  assert.equal(resolveNextActionStage({ 1: true }, null, null), 2);
  assert.equal(resolveNextActionStage({ 1: true, 2: true, 3: true }, null, null), 4);
  assert.equal(
    resolveNextActionStage({ 1: true, 2: true, 3: true, 4: true, 5: true }, null, null),
    'COMPLETE'
  );
});

test('resolveNextActionStage synchronizes with activeTourStep for Steps 3 and 4', () => {
  // Even if manualInspectStep is 1, tour step 4 forces stage 5 (Traffic War Room)
  assert.equal(resolveNextActionStage({ 1: true }, 1, 4), 5);
  // Tour step 3 forces Blueprint step preview
  assert.equal(resolveNextActionStage({ 1: true }, 5, 3), 2);
});

test('applyImmutableStepLock locks a step once and preserves original timestamp', () => {
  const initialLocked = { 1: true };
  const initialTimestamps = { 1: '2026-11-12T00:00:00.000Z' };

  const res1 = applyImmutableStepLock(
    initialLocked,
    initialTimestamps,
    2,
    '2026-11-12T01:00:00.000Z'
  );
  assert.equal(res1.wasNewlyLocked, true);
  assert.equal(res1.lockedSteps[2], true);
  assert.equal(res1.lockedStepTimestamps[2], '2026-11-12T01:00:00.000Z');

  // Re-locking step 2 does not overwrite timestamp
  const res2 = applyImmutableStepLock(
    res1.lockedSteps,
    res1.lockedStepTimestamps,
    2,
    '2026-11-12T05:00:00.000Z'
  );
  assert.equal(res2.wasNewlyLocked, false);
  assert.equal(res2.lockedStepTimestamps[2], '2026-11-12T01:00:00.000Z');
});

test('mergeVaultLedgerState rejects attempts to unlock an already locked step on same flip', () => {
  const existing: VaultLedgerState = {
    version: '1.2.0',
    currentBalance: 10,
    currentFlip: 1,
    lockedSteps: { 1: true, 2: true },
    lockedStepTimestamps: {
      1: '2026-11-12T00:00:00.000Z',
      2: '2026-11-12T01:00:00.000Z',
    },
    checklist: { 1: true, 2: true },
    salesCount: 0,
    verifiedSales: [],
    flipLog: [],
    lastUpdated: '2026-11-12T01:00:00.000Z',
  };

  const merged = mergeVaultLedgerState(
    existing,
    {
      lockedSteps: { 1: true, 2: false, 3: true },
      checklist: { 1: true, 2: false, 3: true },
    },
    '2026-11-12T02:00:00.000Z'
  );

  // Step 2 must remain locked!
  assert.equal(merged.lockedSteps[2], true);
  assert.equal(merged.checklist[2], true);
  assert.equal(merged.lockedSteps[3], true);
});

test('calculateVerifiedSalesProgress computes gross proceeds and 2x target threshold', () => {
  const sales: VerifiedSaleRecord[] = [
    {
      sale_id: 'gum_1',
      flipNumber: 1,
      timestamp: '2026-11-12T01:00:00Z',
      amount: 7,
      source: 'gumroad',
      productTitle: '50 AI Prompts',
      buyerEmailMask: 'f***@founder.io',
      verified: true,
      signatureHash: 'abc1234',
    },
    {
      sale_id: 'gum_2',
      flipNumber: 1,
      timestamp: '2026-11-12T01:10:00Z',
      amount: 7,
      source: 'gumroad',
      productTitle: '50 AI Prompts',
      buyerEmailMask: 'a***@saas.co',
      verified: true,
      signatureHash: 'def5678',
    },
    {
      sale_id: 'gum_3',
      flipNumber: 1,
      timestamp: '2026-11-12T01:20:00Z',
      amount: 7,
      source: 'stripe',
      productTitle: '50 AI Prompts',
      buyerEmailMask: 'm***@build.dev',
      verified: true,
      signatureHash: 'ghi9012',
    },
  ];

  const progress = calculateVerifiedSalesProgress(sales, 1, 20);
  assert.equal(progress.salesCount, 3);
  assert.equal(progress.grossProceeds, 21);
  assert.equal(progress.targetReached, true);
  assert.equal(progress.progressPct, 100);
});

test('findNearestAustralianCity resolves Melbourne and Sydney coordinates to Australian city profiles', async () => {
  const { findNearestAustralianCity, resolveDefaultLocationFromTimezone } = await import('./locationService');
  const melb = findNearestAustralianCity(-37.8136, 144.9631);
  assert.equal(melb.city, 'Melbourne');
  assert.equal(melb.state, 'VIC');
  assert.equal(melb.countryCode, 'AU');

  const syd = findNearestAustralianCity(-33.8688, 151.2093);
  assert.equal(syd.city, 'Sydney');
  assert.equal(syd.state, 'NSW');

  const defaultProfile = resolveDefaultLocationFromTimezone();
  assert.equal(defaultProfile.countryCode, 'AU');
  assert.ok(defaultProfile.retailers.includes('JB Hi-Fi'));
});

test('getTieredOpportunitiesForFlip provides 10 distinct Melbourne-tailored Double playbooks where every suggested buy has exact links and real-world task descriptions', async () => {
  const { getTieredOpportunitiesForFlip } = await import('../data/doublePlaybooksCatalog');
  const seenPrimaryTitles = new Set<string>();

  for (let flip = 1; flip <= 10; flip++) {
    const startBal = 10 * Math.pow(2, flip - 1);
    const targetBal = startBal * 2;
    const { tierName, opportunities } = getTieredOpportunitiesForFlip(
      flip,
      startBal,
      targetBal,
      'Melbourne, VIC'
    );

    assert.ok(tierName.includes(`Double #${flip}`), `Expected tierName for flip ${flip}`);
    assert.equal(opportunities.length, 5, `Expected 5 opportunities for flip ${flip}`);

    // Primary play title must be unique across all 10 Doubles
    const primaryTitle = opportunities[0].title;
    assert.equal(
      seenPrimaryTitles.has(primaryTitle),
      false,
      `Duplicate primary play title found on Flip #${flip}: ${primaryTitle}`
    );
    seenPrimaryTitles.add(primaryTitle);

    // Every single suggested buy must have exactProductSku, realWorldTask, buyUrl, and sellCompUrl
    for (const opp of opportunities) {
      assert.ok(
        opp.exactProductSku && opp.exactProductSku.length > 5,
        `Missing exactProductSku on Flip #${flip} Opp #${opp.id}`
      );
      assert.ok(
        opp.realWorldTask && opp.realWorldTask.length > 20,
        `Missing realWorldTask on Flip #${flip} Opp #${opp.id}`
      );
      assert.ok(
        opp.buyUrl && opp.buyUrl.startsWith('https://'),
        `Missing valid buyUrl on Flip #${flip} Opp #${opp.id}`
      );
      assert.ok(
        opp.sellCompUrl && opp.sellCompUrl.startsWith('https://www.ebay.com.au/'),
        `Missing valid eBay.com.au sellCompUrl on Flip #${flip} Opp #${opp.id}`
      );
      // Gumtree links for Melbourne region should carry the Melbourne location filter
      if (opp.buyUrl.includes('gumtree.com.au') && opp.id <= 4) {
        assert.ok(
          opp.buyUrl.includes('/melbourne/k0l3001317'),
          `Expected Melbourne Gumtree filter on Flip #${flip} Opp #${opp.id}: ${opp.buyUrl}`
        );
      }
    }
  }
});

test('Scout Agent parseOpportunityUrls extracts buyUrl, sellCompUrl, embedded URLs, and Australian retailer domains', async () => {
  const { parseOpportunityUrls, countParsedOpportunityUrls } = await import('./scoutAgent');
  const { FLIP1_OPPORTUNITIES } = await import('../data/challengeData');

  const parsed = parseOpportunityUrls(FLIP1_OPPORTUNITIES);
  assert.equal(parsed.length, FLIP1_OPPORTUNITIES.length);
  assert.ok(countParsedOpportunityUrls(FLIP1_OPPORTUNITIES) >= FLIP1_OPPORTUNITIES.length * 2);

  // Verify embedded URL extraction in freeform task descriptions
  const customOpp = {
    ...FLIP1_OPPORTUNITIES[0],
    id: 99,
    buyUrl: 'https://www.officeworks.com.au/shop/officeworks/c/technology/clearance',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=Apple+20W+USB-C&LH_Sold=1&LH_Complete=1',
    realWorldTask: 'Check live markdowns at https://www.ozbargain.com.au/tag/clearance before visiting store.',
  };

  const [target] = parseOpportunityUrls([customOpp]);
  assert.equal(target.retailerDomain, 'officeworks.com.au');
  assert.equal(target.retailerName, 'Officeworks AU');
  assert.equal(target.extractedUrls.length, 3);
  assert.ok(target.extractedUrls.includes('https://www.ozbargain.com.au/tag/clearance'));
});

test('Scout Agent extracts fenced JSON and applies live pricing/stock verifications non-destructively', async () => {
  const {
    parseOpportunityUrls,
    extractJsonObjectFromModelText,
    normalizeScoutVerificationItem,
    applyScoutVerificationsToOpportunities,
  } = await import('./scoutAgent');
  const { FLIP1_OPPORTUNITIES } = await import('../data/challengeData');

  const rawModelOutput = `Here is the live verification:
\`\`\`json
{
  "summary": "Verified 1 live Australian clearance deal.",
  "verifications": [
    {
      "oppId": 1,
      "stockStatus": "IN_STOCK",
      "linkHealth": "VERIFIED",
      "liveBuyPriceAud": 4.95,
      "liveSellCompAud": 18.50,
      "verifiedBuyUrl": "https://www.officeworks.com.au/shop/officeworks/p/apple-20w-usb-c-power-adapter",
      "verifiedSellCompUrl": "not-a-valid-url",
      "accurateDescription": "Live verified Apple 20W USB-C Power Adapter clearance in Australia at $4.95 AUD with $18.50 AUD eBay.com.au sold comps.",
      "stockNotes": "In stock across metro Sydney & Melbourne Officeworks clearance tables."
    }
  ]
}
\`\`\``;

  const parsedJson = extractJsonObjectFromModelText(rawModelOutput);
  assert.ok(parsedJson && Array.isArray(parsedJson.verifications));

  const targets = parseOpportunityUrls([FLIP1_OPPORTUNITIES[0]]);
  const normalized = normalizeScoutVerificationItem(
    parsedJson.verifications[0],
    targets[0],
    [{ title: 'Officeworks AU Clearance', uri: 'https://www.officeworks.com.au/' }],
    ['Officeworks Apple 20W USB-C clearance Australia'],
    'gemini-4-hydrogen',
    '2026-11-19T03:00:00.000Z'
  );

  assert.equal(normalized.stockStatus, 'IN_STOCK');
  assert.equal(normalized.linkHealth, 'UPDATED');
  assert.equal(normalized.liveBuyPriceAud, 4.95);
  assert.equal(normalized.liveSellCompAud, 18.5);
  // Invalid sellCompUrl must safely fall back to the original eBay.com.au URL
  assert.ok(normalized.verifiedSellCompUrl.startsWith('https://www.ebay.com.au/'));

  const updated = applyScoutVerificationsToOpportunities(FLIP1_OPPORTUNITIES, [normalized]);
  assert.equal(updated[0].unitBuyPrice, 4.95);
  assert.equal(updated[0].unitSellPrice, 18.5);
  assert.equal(
    updated[0].buyUrl,
    'https://www.officeworks.com.au/shop/officeworks/p/apple-20w-usb-c-power-adapter'
  );
  assert.ok(updated[0].realWorldTask?.includes('$4.95 AUD'));
  assert.equal(updated[0].scoutVerification?.stockStatus, 'IN_STOCK');
});

test('liveDealFeed accurately parses AUD prices, RRP, state tags, and filters non-physical promos', async () => {
  const {
    extractPrimaryAudPrice,
    extractRrpAud,
    checkStateEligibility,
    extractStateTags,
    isLikelyPhysicalProduct,
    sanitizeExternalHttpUrl,
    parseOzBargainRssXml,
    mapLiveDealToOpportunity,
  } = await import('./liveDealFeed');

  // Must ignore "+ $8 Delivery", "($0 C&C)", and "RRP $1,499" commas when extracting item price
  assert.equal(
    extractPrimaryAudPrice('Alienware 34" QD-OLED Monitor AW3425DW $973 (RRP $1,499) Delivered @ Amazon AU'),
    973
  );
  assert.equal(
    extractRrpAud('Alienware 34" QD-OLED Monitor AW3425DW $973 (RRP $1,499) Delivered @ Amazon AU', ''),
    1499
  );
  assert.equal(
    extractPrimaryAudPrice('[Switch] Pokemon Legends: Z-A $39 + $8 Delivery ($0 C&C/In-Store) @ Target'),
    39
  );
  assert.equal(
    extractPrimaryAudPrice('Vention Power Bank US$15.50 (~A$23.42) Delivered @ AliExpress'),
    23.42
  );
  assert.equal(
    extractPrimaryAudPrice('TP-Link LS1005G Gigabit Switch 5-Port $13.99 + Delivery ($0 Prime/$59 Spend) @ Amazon AU'),
    13.99
  );

  // State eligibility checks
  assert.equal(checkStateEligibility(extractStateTags('[ACT, NSW, VIC] TinyFab 3x Filament $34.99'), 'VIC'), true);
  assert.equal(checkStateEligibility(extractStateTags('[NSW] Sydney Warehouse Clearance $9'), 'VIC'), false);
  assert.equal(checkStateEligibility(extractStateTags('Meguiar Car Wash $17.99 @ Supercheap Auto'), 'VIC'), true);

  // Non-physical app/service filter
  assert.equal(isLikelyPhysicalProduct('[iOS, Android] Free - LockPlay App @ App Store', ['Computing']), false);
  assert.equal(isLikelyPhysicalProduct('TP-Link LS1005G Gigabit Switch $13.99 @ Amazon AU', ['Computing']), true);

  // Security: block javascript: and data: URLs
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<h1>x</h1>'), null);
  assert.equal(
    sanitizeExternalHttpUrl('https://www.supercheapauto.com.au/p/meguiars/721981.html'),
    'https://www.supercheapauto.com.au/p/meguiars/721981.html'
  );

  // Full RSS XML parse + honest LIVE_FEED Opportunity mapping
  const sampleXml = `<?xml version="1.0" encoding="utf-8"?>
  <rss version="2.0" xmlns:ozb="https://www.ozbargain.com.au">
    <channel>
      <item>
        <title>Breville BES003 Temperature Control Milk Jug $22.46 + Delivery ($0 Prime) @ Amazon AU</title>
        <link>https://www.ozbargain.com.au/node/985700</link>
        <description><![CDATA[<p>Stainless steel milk jug, RRP $49.95.</p>]]></description>
        <category>Home &amp; Garden</category>
        <ozb:meta comment-count="12" votes-pos="34" votes-neg="0" url="https://www.amazon.com.au/dp/B075123456" />
        <pubDate>Thu, 26 Nov 2026 20:45:00 +1100</pubDate>
      </item>
      <item>
        <title>Expired Widget $5 @ TestStore</title>
        <link>https://www.ozbargain.com.au/node/985699</link>
        <description><![CDATA[<p>Sold out</p>]]></description>
        <ozb:meta comment-count="2" votes-pos="1" votes-neg="0" url="javascript:alert(1)" />
        <ozb:title-msg type="expired">Expired</ozb:title-msg>
        <pubDate>Thu, 26 Nov 2026 19:00:00 +1100</pubDate>
      </item>
    </channel>
  </rss>`;

  const parsed = parseOzBargainRssXml(sampleXml, 'Home & Garden', '2026-11-26T10:00:00.000Z', 'VIC', 25);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].priceAud, 22.46);
  assert.equal(parsed[0].rrpAud, 49.95);
  assert.equal(parsed[0].merchantName, 'Amazon AU');
  assert.equal(parsed[0].buyUrl, 'https://www.amazon.com.au/dp/B075123456');
  assert.equal(parsed[0].fitsBudget, true);
  assert.equal(parsed[0].isExpired, false);
  // Malicious merchant url must fall back safely to https OzBargain link
  assert.equal(parsed[1].buyUrl, 'https://www.ozbargain.com.au/node/985699');
  assert.equal(parsed[1].isExpired, true);

  const { opportunity } = mapLiveDealToOpportunity(parsed[0], 0, 25, 'Melbourne, VIC');
  assert.equal(opportunity.listingOrigin, 'LIVE_FEED');
  assert.equal(opportunity.liveFeedMeta?.merchantName, 'Amazon AU');
  assert.ok(opportunity.sellCompUrl?.startsWith('https://www.ebay.com.au/sch/i.html?'));
});

test('evaluateDealForDoubling strictly rejects small discounts, missing RRP, and unflippable consumables', async () => {
  const { evaluateDealForDoubling, extractRrpAud } = await import('./liveDealFeed');

  const base = {
    id: 'test_1',
    title: 'Sony WH-1000XM5 Headphones $249 (RRP $649) @ JB Hi-Fi',
    merchantName: 'JB Hi-Fi',
    merchantDomain: 'jbhifi.com.au',
    buyUrl: 'https://www.jbhifi.com.au/products/sony-xm5',
    sourceDealUrl: 'https://www.ozbargain.com.au/node/999001',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=Sony+WH-1000XM5&LH_Sold=1&LH_Complete=1',
    priceAud: 249,
    rrpAud: 649,
    deliveryInfo: '$0 Click & Collect',
    stateTags: [] as string[],
    category: 'Electronics',
    snippet: 'RRP $649',
    postedAt: '2026-11-26T10:00:00.000Z',
    fetchedAt: '2026-11-26T10:05:00.000Z',
    votesPos: 45,
    votesNeg: 0,
    commentCount: 12,
    isExpired: false,
    isUpcoming: false,
    isPhysicalProduct: true,
    vicEligible: true,
    fitsBudget: true,
  };

  // 1. 62% off RRP ($249 vs $649) -> est. $551.65 resale -> >1.95x net -> QUALIFIED_2X
  const strongEval = evaluateDealForDoubling(base);
  assert.equal(strongEval.passed, true);
  assert.equal(strongEval.verdict, 'QUALIFIED_2X');
  assert.equal(strongEval.discountPct, 62);
  assert.ok((strongEval.bestNetMultiple || 0) >= 2.0);

  // 2. 50% off RRP ($50 vs $100) -> est. $85 resale -> 1.70x local cash -> NEAR_2X
  const nearEval = evaluateDealForDoubling({
    ...base,
    id: 'test_near',
    title: 'Logitech MX Anywhere Mouse $50 (RRP $100) @ Amazon AU',
    priceAud: 50,
    rrpAud: 100,
  });
  assert.equal(nearEval.passed, true);
  assert.equal(nearEval.verdict, 'NEAR_2X');
  assert.equal(nearEval.discountPct, 50);

  // 3. Ordinary small discount: 25% off ($75 vs $100) -> REJECTED_SMALL_DISCOUNT
  const smallEval = evaluateDealForDoubling({
    ...base,
    id: 'test_small',
    title: 'USB-C Hub $75 (RRP $100) @ Officeworks',
    priceAud: 75,
    rrpAud: 100,
  });
  assert.equal(smallEval.passed, false);
  assert.equal(smallEval.verdict, 'REJECTED_SMALL_DISCOUNT');
  assert.equal(smallEval.discountPct, 25);

  // 4. Missing RRP / no resale proof -> REJECTED_NO_PROOF
  const noProofEval = evaluateDealForDoubling({
    ...base,
    id: 'test_noproof',
    title: 'Mystery Gadget $35 @ Kmart',
    priceAud: 35,
    rrpAud: null,
  });
  assert.equal(noProofEval.passed, false);
  assert.equal(noProofEval.verdict, 'REJECTED_NO_PROOF');

  // 5. Consumable even at 55% off -> REJECTED_UNFLIPPABLE
  const consumableEval = evaluateDealForDoubling({
    ...base,
    id: 'test_consumable',
    title: 'Finish Quantum Dishwasher Tablets 100pk $18 (RRP $42) @ Coles',
    priceAud: 18,
    rrpAud: 42,
  });
  assert.equal(consumableEval.passed, false);
  assert.equal(consumableEval.verdict, 'REJECTED_UNFLIPPABLE');

  // 6. RRP extraction supports "Save $X" and "% off" with sanity ratio cap
  assert.equal(extractRrpAud('Tefal Cookware $99 (Save $250) @ Myer', '', 99), 349);
  assert.equal(extractRrpAud('On Cloudmonster Shoes $119.95 (60% off) @ Rebel', '', 119.95), 299.88);
  // Sanity cap rejects mismatched delivery fee ($48) paired with RRP $3,899 (81x)
  assert.equal(extractRrpAud('E-Bike Delivery $48 (RRP $3,899) @ BikeStore', '', 48), null);
});

test('filterAndRankLiveDealsForBudget enforces pre-listing doubling gate and updates consistently when flip amount changes', async () => {
  const { filterAndRankLiveDealsForBudget } = await import('./liveDealFeed');

  const mkDeal = (
    id: string,
    title: string,
    priceAud: number,
    rrpAud: number | null,
    votesPos = 10
  ) => ({
    id,
    title,
    merchantName: 'AU Store',
    merchantDomain: 'austore.com.au',
    buyUrl: `https://austore.com.au/${id}`,
    sourceDealUrl: `https://www.ozbargain.com.au/node/${id}`,
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=test&LH_Sold=1&LH_Complete=1',
    priceAud,
    rrpAud,
    deliveryInfo: '$0 Click & Collect',
    stateTags: [] as string[],
    category: 'Electronics',
    snippet: title,
    postedAt: '2026-11-26T10:00:00.000Z',
    fetchedAt: '2026-11-26T10:05:00.000Z',
    votesPos,
    votesNeg: 0,
    commentCount: 5,
    isExpired: false,
    isUpcoming: false,
    isPhysicalProduct: true,
    vicEligible: true,
    fitsBudget: false,
  });

  const pool = [
    // Qualified >= 60% off deals across flip tiers
    mkDeal('d1', 'Mini Tool Box $4 (RRP $12) @ Bunnings', 4, 12, 120),
    mkDeal('d2', 'Hot Wheels 10pk $9 (RRP $24) @ Target', 9, 24, 40),
    mkDeal('d3', 'TP-Link Gigabit Switch $15 (RRP $39) @ Amazon AU', 15, 39, 25),
    mkDeal('d4', 'Logitech G305 Mouse $39 (RRP $99.95) @ Amazon AU', 39, 99.95, 30),
    mkDeal('d5', 'Kodak Compact Camera $129 (RRP $349) @ Kmart', 129, 349, 28),
    mkDeal('d6', 'Nintendo Switch 2 Bundle $529 (RRP $1,399) @ JB Hi-Fi', 529, 1399, 50),
    mkDeal('d7', 'Breville Dual Boiler $899 (RRP $2,299) @ Amazon AU', 899, 2299, 35),
    // Weak / unverified / consumable deals that MUST be blocked before arriving on the list
    mkDeal('bad_small', 'Anker Cable $16 (RRP $20) @ Amazon AU', 16, 20, 99),
    mkDeal('bad_noproof', 'Random Speaker $35 @ Kmart', 35, null, 88),
    mkDeal('bad_consumable', 'Finish Dishwasher Tablets $14 (RRP $36) @ Coles', 14, 36, 77),
  ];

  const flip10 = filterAndRankLiveDealsForBudget(pool, { budget: 10, targetState: 'VIC', budgetOnly: true });
  assert.equal(flip10.totalEvaluated, 10);
  assert.equal(flip10.qualifiedCount, 7);
  assert.equal(flip10.rejectedCount, 3);
  assert.ok(flip10.deals.every((d) => (d.priceAud || 0) <= 10 && d.evaluation?.passed));
  assert.ok(flip10.deals.some((d) => d.id === 'd1'));
  assert.equal(flip10.deals.some((d) => d.id.startsWith('bad_')), false);
  assert.ok(flip10.rejectedSample.some((r) => r.id === 'bad_small'));

  const flip20 = filterAndRankLiveDealsForBudget(pool, { budget: 20, targetState: 'VIC', budgetOnly: true });
  assert.equal(flip20.deals[0].id, 'd3'); // $15 sits in the $10-$20 band; bad_small ($16, 20% off) & bad_consumable ($14) are blocked
  assert.equal(flip20.deals.some((d) => d.id === 'bad_small' || d.id === 'bad_consumable'), false);

  const flip40 = filterAndRankLiveDealsForBudget(pool, { budget: 40, targetState: 'VIC', budgetOnly: true });
  assert.equal(flip40.deals[0].id, 'd4'); // $39 leads $20-$40 band; bad_noproof ($35) is blocked
  assert.equal(flip40.deals.some((d) => d.id === 'bad_noproof' || d.id === 'd1'), false);

  const flip160 = filterAndRankLiveDealsForBudget(pool, { budget: 160, targetState: 'VIC', budgetOnly: true });
  assert.equal(flip160.deals[0].id, 'd5'); // $129 leads $80-$160 band

  const flip640 = filterAndRankLiveDealsForBudget(pool, { budget: 640, targetState: 'VIC', budgetOnly: true });
  assert.equal(flip640.deals[0].id, 'd6'); // $529 leads $320-$640 band

  const flip1280 = filterAndRankLiveDealsForBudget(pool, { budget: 1280, targetState: 'VIC', budgetOnly: true });
  assert.equal(flip1280.deals[0].id, 'd7'); // $899 leads $640-$1,280 band
  assert.equal(flip1280.deals.some((d) => d.id === 'd1' || d.id === 'd3'), false);
});

test('buildValidGeminiContents drops leading model greetings, ignores errors, and strictly alternates roles', async () => {
  const { buildValidGeminiContents, resolveCopilotModelCandidates } = await import('./copilotHelpers');

  const turns = buildValidGeminiContents(
    [
      { sender: 'agent', text: 'Welcome greeting that must not start Gemini contents' },
      { sender: 'user', text: 'Check eBay fees' },
      { sender: 'agent', text: 'API error banner', isError: true },
      { sender: 'agent', text: 'eBay.com.au charges 13.4%.' },
      { sender: 'agent', text: 'Plus AusPost satchel.' },
    ],
    'Now check $40 deals'
  );

  assert.equal(turns.length, 3);
  assert.equal(turns[0].role, 'user');
  assert.equal(turns[0].parts[0].text, 'Check eBay fees');
  assert.equal(turns[1].role, 'model');
  assert.equal(turns[1].parts.length, 2);
  assert.equal(turns[2].role, 'user');
  assert.equal(turns[2].parts[0].text, 'Now check $40 deals');

  assert.deepEqual(resolveCopilotModelCandidates('general'), ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
  assert.deepEqual(resolveCopilotModelCandidates('fast'), ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']);
  assert.deepEqual(resolveCopilotModelCandidates('deep'), ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);
});

test('navigationConfig resolves crisp breadcrumbs, concise stage headers, and default open menus', async () => {
  const {
    resolveActiveBreadcrumb,
    getConciseStageHeader,
    getShortStepLabel,
    getDefaultMenusForState,
  } = await import('./navigationConfig');

  assert.deepEqual(
    resolveActiveBreadcrumb({
      activeTab: 'runner',
      activeStage: 1,
      stage1SubTab: 'rejected',
      currentFlip: 3,
      cityName: 'Melbourne',
    }),
    { menuLabel: 'Double 03', subMenuLabel: '01. Rejected Audit' }
  );

  assert.deepEqual(
    resolveActiveBreadcrumb({
      activeTab: 'map',
      activeStage: 1,
      stage1SubTab: 'qualified',
      currentFlip: 1,
      cityName: 'Melbourne',
    }),
    { menuLabel: 'Sourcing & Maps', subMenuLabel: 'Melbourne Suppliers' }
  );

  assert.equal(getShortStepLabel(1), 'Pick Deal');
  assert.equal(getShortStepLabel(5), 'Confirm Sale');

  const header = getConciseStageHeader({
    activeStage: 1,
    stage1SubTab: 'qualified',
    currentFlip: 2,
    currentBalance: 20,
    targetBalance: 40,
    city: 'Melbourne',
    state: 'VIC',
  });
  assert.equal(header.title, 'Step 01 · Pick a Verified 2x Deal');
  assert.ok(header.subtitle.includes('Melbourne'));
  assert.ok(header.subtitle.includes('$20 → $40'));

  const menus = getDefaultMenusForState('learning');
  assert.equal(menus.reports, true);
  assert.equal(menus.ladder, false);

  assert.deepEqual(
    resolveActiveBreadcrumb({
      activeTab: 'runner',
      activeStage: 1,
      stage1SubTab: 'scouts',
      currentFlip: 1,
      cityName: 'Melbourne',
    }),
    { menuLabel: 'Double 01', subMenuLabel: '01. Marketplaces & Reddit' }
  );
});

test('marketplaceScouts parses Reddit Arctic Shift posts, Cash Converters markdowns, blocks corrupt RRPs, and enforces URL sanitization', async () => {
  const {
    parseArcticShiftRedditPosts,
    parseCashConvertersSearchResponse,
    buildMarketplaceDirectWatchLinks,
    parseScoutScanModelOutput,
  } = await import('./marketplaceScouts');
  const { filterAndRankLiveDealsForBudget } = await import('./liveDealFeed');

  const nowIso = '2026-12-01T10:00:00.000Z';

  // 1. Reddit Arctic Shift posts (filtering mod/spam noise, sanitizing malicious links, keeping real deals & BOLOs)
  const redditSample = [
    {
      id: 'red1',
      subreddit: 'bapcsalesaustralia',
      title: '[Amazon AU] Keychron K2 Wireless Mechanical Keyboard $49 (RRP $149) Delivered',
      permalink: '/r/bapcsalesaustralia/comments/red1/keychron/',
      url: 'https://www.amazon.com.au/dp/B0KEYCHRON',
      selftext: 'Hot deal in Melbourne & AU.',
      score: 42,
      num_comments: 9,
      created_utc: 1796118000,
    },
    {
      id: 'red2',
      subreddit: 'Flipping',
      title: 'Stacked orders of $20.37 PS5 DualSense controllers on clearance for $75 resale BOLO',
      permalink: '/r/Flipping/comments/red2/ps5_controllers/',
      url: 'javascript:alert(1)',
      selftext: 'Check local clearance bins.',
      score: 18,
      num_comments: 5,
      created_utc: 1796117000,
    },
    {
      id: 'red_mod',
      subreddit: 'Flipping',
      title: 'Daily Newbie Thread',
      link_flair_text: 'Mod Post',
      permalink: '/r/Flipping/comments/mod1/daily/',
      url: 'https://www.reddit.com/r/Flipping/comments/mod1/daily/',
      selftext: 'Welcome!',
      score: 1,
      num_comments: 0,
      created_utc: 1796116000,
    },
  ];

  const redditParsed = parseArcticShiftRedditPosts(
    redditSample,
    'r/bapcsalesaustralia',
    'Computing',
    nowIso,
    'VIC',
    50,
    false
  );
  assert.equal(redditParsed.deals.length, 2); // Mod Post excluded
  assert.equal(redditParsed.deals[0].sourcePlatform, 'reddit');
  assert.equal(redditParsed.deals[0].sourceBadge, 'r/bapcsalesaustralia');
  assert.equal(redditParsed.deals[0].buyUrl, 'https://www.amazon.com.au/dp/B0KEYCHRON');
  assert.equal(redditParsed.deals[0].evaluation?.passed, true);
  assert.equal(redditParsed.deals[0].evaluation?.verdict, 'QUALIFIED_2X');
  // Malicious URL must fall back safely to https reddit permalink
  assert.equal(
    redditParsed.deals[1].buyUrl,
    'https://www.reddit.com/r/Flipping/comments/red2/ps5_controllers/'
  );
  assert.ok(redditParsed.leads.length >= 2);

  // 2. Cash Converters AU JSON parser
  const ccPayload = {
    Value: {
      ProductList: {
        ProductListItems: [
          {
            Code: '001122',
            Title: 'Nintendo Switch OLED Console',
            Sp: '199.00',
            Rrp: '499.00',
            Condition: '4',
            Url: '/shop/gaming/nintendo-switch-oled/001122',
            Category: 'Gaming Consoles',
            ProductList: 'Gaming',
            StoreNameWithState: 'Glenroy, VIC',
            ShippingLabel: 'Pick-up Only',
          },
          {
            Code: '003344',
            Title: 'Typo RRP Router',
            Sp: '25.00',
            Rrp: '54701004.00',
            Condition: '3',
            Url: '/shop/computing/router/003344',
            Category: 'Networking',
            ProductList: 'Computing',
            StoreNameWithState: 'Beenleigh, QLD',
            ShippingLabel: 'Postage',
          },
          {
            Code: '005566',
            Title: 'Perth Pickup Only Makita Drill',
            Sp: '39.00',
            Rrp: '119.00',
            Condition: '4',
            Url: '/shop/tools/makita/005566',
            Category: 'Power Tools',
            ProductList: 'Tools',
            StoreNameWithState: 'Victoria Park, WA',
            ShippingLabel: 'Pick-up Only',
          },
        ],
      },
    },
  };

  const ccParsed = parseCashConvertersSearchResponse(
    ccPayload,
    'Reseller Marketplace',
    nowIso,
    'VIC',
    200
  );
  assert.equal(ccParsed.deals.length, 3);
  assert.equal(ccParsed.deals[0].sourcePlatform, 'marketplace');
  assert.equal(ccParsed.deals[0].vicEligible, true); // Glenroy, VIC
  assert.equal(ccParsed.deals[0].evaluation?.passed, true); // $199 vs $499 -> 60% off
  // Corrupt RRP typo rejected
  assert.equal(ccParsed.deals[1].rrpAud, null);
  assert.equal(ccParsed.deals[1].evaluation?.passed, false);
  // Perth Pickup Only rejected for VIC buyer
  assert.equal(ccParsed.deals[2].vicEligible, false);

  // 3. Multi-source filtering (reddit / marketplace / all)
  const combined = [...redditParsed.deals, ...ccParsed.deals];
  const onlyMarketplaces = filterAndRankLiveDealsForBudget(combined, {
    budget: 200,
    targetState: 'VIC',
    source: 'marketplace',
    budgetOnly: true,
  });
  assert.equal(onlyMarketplaces.deals.length, 1);
  assert.equal(onlyMarketplaces.deals[0].id, 'cc_001122');
  assert.equal(onlyMarketplaces.sourceBreakdown.reddit, 1);
  assert.equal(onlyMarketplaces.sourceBreakdown.marketplace, 1);

  // 4. Direct Melbourne marketplace watch links & Gemini model output parser
  const watchLinks = buildMarketplaceDirectWatchLinks(40, 'Melbourne', 'VIC', 'switch');
  assert.ok(watchLinks.some((w) => w.url.includes('ebay.com.au') && w.url.includes('_udhi=40')));
  assert.ok(watchLinks.some((w) => w.url.includes('gumtree.com.au/s-melbourne/k0l3001317')));

  const modelParsed = parseScoutScanModelOutput(
    `{"summary":"Found 1 eBay deal","leads":[{"title":"Sony WH-1000XM4","sourceBadge":"eBay AU","sourcePlatform":"marketplace","buyUrl":"https://www.ebay.com.au/itm/123456","buyPriceAud":110,"rrpAud":399,"notes":"Listed below sold comps"}]}`,
    nowIso,
    160,
    'VIC'
  );
  assert.equal(modelParsed.deals.length, 1);
  assert.equal(modelParsed.deals[0].evaluation?.verdict, 'QUALIFIED_2X');
});





