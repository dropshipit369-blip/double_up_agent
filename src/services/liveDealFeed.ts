import {
  DealDoublingEvaluation,
  LiveAustralianDeal,
  Opportunity,
  RejectedDealSummary,
  RiskScore,
  ScoutSourcePlatform,
} from '../types';

const HTML_ENTITY_MAP: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#039;': "'",
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&ndash;': '–',
  '&mdash;': '—',
};

export function decodeHtmlEntities(input: string): string {
  if (!input) return '';
  return input
    .replace(/&(?:amp|lt|gt|quot|#0?39|apos|nbsp|ndash|mdash);/gi, (match) => {
      return HTML_ENTITY_MAP[match.toLowerCase()] ?? match;
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code <= 126
        ? String.fromCharCode(code)
        : ' ';
    });
}

export function stripHtmlToPlainText(html: string, maxLength = 220): string {
  if (!html) return '';
  const noCdata = html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  const noTags = noCdata.replace(/<[^>]+>/g, ' ');
  const decoded = decodeHtmlEntities(noTags).replace(/\s+/g, ' ').trim();
  if (decoded.length <= maxLength) return decoded;
  return `${decoded.slice(0, maxLength - 1).trimEnd()}…`;
}

export function sanitizeExternalHttpUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = decodeHtmlEntities(rawUrl.trim());
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomainFromUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return 'ozbargain.com.au';
  }
}

export function extractMerchantName(title: string, buyUrl: string): string {
  const atMatches = [...title.matchAll(/@\s*([^@|[\]()]{2,48})$/g)];
  if (atMatches.length > 0) {
    const candidate = atMatches[atMatches.length - 1][1]
      .replace(/\s*\(.*?\)\s*$/g, '')
      .trim();
    if (candidate.length >= 2) return candidate;
  }
  const midAt = title.match(/@\s*([A-Za-z0-9][A-Za-z0-9 &'./-]{1,36})/);
  if (midAt?.[1]) {
    return midAt[1].trim();
  }
  const domain = extractDomainFromUrl(buyUrl);
  const base = domain.split('.')[0] || 'AU Retailer';
  return base.charAt(0).toUpperCase() + base.slice(1);
}

export function extractStateTags(title: string): string[] {
  const bracketMatches = [...title.matchAll(/\[([^\]]{2,40})\]/g)];
  const knownStates = [
    'VIC',
    'NSW',
    'QLD',
    'WA',
    'SA',
    'TAS',
    'ACT',
    'NT',
    'MEL',
    'SYD',
    'BNE',
    'PER',
    'ADL',
  ];
  const found = new Set<string>();
  for (const m of bracketMatches) {
    const tokens = m[1].toUpperCase().split(/[^A-Z]+/).filter(Boolean);
    for (const tok of tokens) {
      if (knownStates.includes(tok)) {
        found.add(tok);
      }
    }
  }
  return Array.from(found);
}

export function checkStateEligibility(stateTags: string[], targetState: string): boolean {
  if (stateTags.length === 0) return true;
  const normalizedTarget = targetState.toUpperCase();
  const cityAliasMap: Record<string, string[]> = {
    VIC: ['VIC', 'MEL'],
    NSW: ['NSW', 'SYD'],
    QLD: ['QLD', 'BNE'],
    WA: ['WA', 'PER'],
    SA: ['SA', 'ADL'],
    ACT: ['ACT'],
    TAS: ['TAS'],
    NT: ['NT'],
  };
  const accepted = cityAliasMap[normalizedTarget] || [normalizedTarget];
  return stateTags.some((tag) => accepted.includes(tag));
}

export function extractPrimaryAudPrice(title: string): number | null {
  if (!title) return null;

  // Prefer explicit AUD conversion when title has foreign currency like "US$15.50 (~A$23.42)"
  const audExplicit = title.match(
    /(?:~?\s*A\$|AUD\s*\$?)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i
  );
  if (audExplicit?.[1]) {
    const val = Number(audExplicit[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0) return val;
  }

  let cleaned = title
    // Remove foreign currency prices
    .replace(/(?:US|USD|EUR|GBP|NZ)\$\s*\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?/gi, ' ')
    // Remove monthly/recurring subscription rates like "$0.99/Month" or "$49/M"
    .replace(/\$\d+(?:\.\d{1,2})?\s*\/\s*(?:m|mo|month|yr|year|wk|week)\b/gi, ' ')
    // Remove "+ $8 Delivery / Shipping / Postage"
    .replace(
      /\+\s*\$\d+(?:\.\d{1,2})?\s*(?:delivery|shipping|post|postage|freight|p&h)/gi,
      ' '
    )
    // Remove parenthetical delivery / spend thresholds like "($0 Prime/$59 Spend)"
    .replace(
      /\([^)]*(?:delivery|shipping|prime|onepass|spend|order|c&c|interstate|off|back|cap|credit|rrp|was|save|ongoing|month)[^)]*\)/gi,
      ' '
    )
    // Remove "RRP $1,499", "Was $99", "Save $50", "Over $99", "up to $1,050"
    .replace(
      /(?:rrp|was|normally|usually|retail|save|over|min\.?|minimum|orders?\s+over|spend|up\s+to|worth|value)\s*[:~]?\s*\$\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?/gi,
      ' '
    )
    // Remove "$25 off", "$20 back", "$20-$35 Credit", "$50 cashback"
    .replace(
      /\$\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?(?:\s*-\s*\$?\d+(?:\.\d{1,2})?)?\s*(?:off|back|cashback|credit|voucher|gift\s*card|egift)/gi,
      ' '
    );

  const matches = [
    ...cleaned.matchAll(/\$(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/g),
  ];
  const prices = matches
    .map((m) => Number(m[1].replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 25000);

  if (prices.length === 0) return null;
  return prices[0];
}

export function extractRrpAud(
  title: string,
  snippet: string,
  buyPriceAud?: number | null
): number | null {
  // 1. Check explicit RRP / Was / Normally / Retail price in title first, then snippet
  const explicitRx =
    /(?:RRP|Was|Retail|Normally|Usually|Compare\s+at)\s*[:~]?\s*(?:A\$|\$)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i;

  for (const text of [title, snippet]) {
    const m = text.match(explicitRx);
    if (m?.[1]) {
      const val = Number(m[1].replace(/,/g, ''));
      if (Number.isFinite(val) && val > 0) {
        if (!buyPriceAud || (val > buyPriceAud && val / buyPriceAud <= 7.5)) {
          return val;
        }
      }
    }
  }

  // 2. Check explicit "Save $X" when buyPriceAud is known
  if (buyPriceAud && buyPriceAud > 0) {
    const saveMatch = `${title} ${snippet}`.match(
      /\bsave\s*(?:A\$|\$)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?)/i
    );
    if (saveMatch?.[1]) {
      const saved = Number(saveMatch[1].replace(/,/g, ''));
      if (Number.isFinite(saved) && saved > 0 && saved / buyPriceAud <= 6.5) {
        return Number((buyPriceAud + saved).toFixed(2));
      }
    }

    // 3. Check explicit "% off" tied to a specific item price (exclude vague storewide "up to X% off" banners unless an example product price is explicitly named)
    const isExampleSpecific = /\b(?:e\.?g\.?|eg\.?)\b/i.test(title) || !/\bup\s+to\b/i.test(title);
    if (isExampleSpecific) {
      const pctMatch = `${title} ${snippet}`.match(/\b(\d{2})%\s*off\b/i);
      if (pctMatch?.[1]) {
        const pct = Number(pctMatch[1]);
        if (pct >= 20 && pct <= 86) {
          const impliedRrp = Number((buyPriceAud / (1 - pct / 100)).toFixed(2));
          if (impliedRrp > buyPriceAud && impliedRrp / buyPriceAud <= 7.5) {
            return impliedRrp;
          }
        }
      }
    }
  }

  return null;
}

export function extractDeliveryInfo(title: string): string {
  if (/in-?store\s+only/i.test(title)) return 'In-store only';
  if (/\$0\s*(?:c&c|click\s*&?\s*collect)/i.test(title) || /free\s+c&c/i.test(title)) {
    return '$0 Click & Collect';
  }
  if (/delivered|free\s+(?:delivery|shipping|post)/i.test(title)) {
    return 'Delivered / Free Ship';
  }
  if (/\+\s*(?:\$\d+(?:\.\d{1,2})?\s*)?(?:delivery|shipping|post)/i.test(title)) {
    return '+ Delivery';
  }
  return 'Check merchant page';
}

const NON_PHYSICAL_KEYWORDS = [
  /\b(?:ios|android|app store|google play|nintendo\s+eshop|eshop|playstation\s+store|xbox\s+store|digital\s+download|digital\s+edition|steam\s+key|pc\s+game\s+key|epub|ebook|audible|podcast\s+app|course|udemy|vpn|antivirus|hosting|domain|sim\s+plan|prepaid\s+sim|mobile\s+plan|nbn|internet\s+plan|electricity|energy\s+switch|gas\s+plan|credit\s+card|bank\s+account|cashback|statement\s+credit|topcashback|shopback|amex|insurance|flight|hotel|cruise|ticketmaster|movie\s+ticket|tickets|streaming|subscription|membership|meal\s+kit|meals|hello\s*fresh|youfoodz|uber\s*eats|doordash|menulog|coupon|voucher|curriculum|platform|licences?|licenses?)\b/i,
  /\$\d+(?:\.\d{1,2})?\s*\/\s*(?:m|mo|month|yr|year)\b/i,
];

// Low-resale-viability consumables, personal care, food, or vague sitewide banners that cannot reliably double on eBay/FB Marketplace
const UNFLIPPABLE_ITEM_RX =
  /\b(?:toothbrush|toothpaste|dishwasher|detergent|laundry|toilet\s+paper|tissues|nappies|diapers|shampoo|conditioner|body\s+wash|deodorant|skincare|serum|moisturiser|moisturizer|sunscreen|medication|cetrelief|pharmacy|vitamins|supplements|whey\s+protein|creatine|protein\s+powder|pet\s+food|cat\s+food|dog\s+food|coffee\s+beans|snacks|chocolate|biscuits|soft\s+drink|beer|wine|whisky|spirits|christmas\s+shop|sitewide|everything\s+else)\b/i;

export function isLikelyPhysicalProduct(title: string, categories: string[]): boolean {
  const lowerCats = categories.map((c) => c.toLowerCase());
  const nonPhysicalCats = [
    'financial',
    'internet',
    'travel',
    'dining & takeaway',
    'education',
    'software',
    'entertainment',
  ];
  if (lowerCats.some((c) => nonPhysicalCats.includes(c))) {
    return false;
  }
  if (NON_PHYSICAL_KEYWORDS.some((rx) => rx.test(title))) {
    return false;
  }
  return true;
}

export function buildEbayAuSoldCompUrl(dealTitle: string): string {
  let query = dealTitle
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/@\s*[^@]+$/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\+\s*(?:\$\d+(?:\.\d{1,2})?\s*)?(?:delivery|shipping|postage|post).*$/i, ' ')
    .replace(/\b(?:delivered|in-store|click\s*&\s*collect|free\s+shipping)\b.*$/i, ' ')
    .replace(/(?:~?\s*A|US)?\$\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?/gi, ' ')
    .replace(/[^a-zA-Z0-9\s/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = query.split(' ').filter((w) => w.length > 1).slice(0, 8);
  const finalQuery = words.join(' ') || dealTitle.slice(0, 48);
  return `https://www.ebay.com.au/sch/i.html?_nkw=${encodeURIComponent(
    finalQuery
  )}&LH_Sold=1&LH_Complete=1`;
}

/**
 * Strict Pre-Listing Doubling Gate Evaluator.
 * Every live deal MUST pass verifiable discount + post-fee resale math BEFORE arriving on the list.
 * Rejects small discounts (e.g. 10-45% off), consumables/groceries, and items with no verifiable retail reference.
 */
export function evaluateDealForDoubling(deal: LiveAustralianDeal): DealDoublingEvaluation {
  const buy = deal.priceAud;
  const rrp = deal.rrpAud;

  if (UNFLIPPABLE_ITEM_RX.test(`${deal.title} ${deal.category}`)) {
    return {
      verdict: 'REJECTED_UNFLIPPABLE',
      passed: false,
      buyPriceAud: buy,
      referenceRetailAud: rrp,
      discountPct: buy && rrp && rrp > buy ? Math.round((1 - buy / rrp) * 100) : null,
      estimatedResaleAud: null,
      ebayNetPayoutAud: null,
      ebayNetMultiple: null,
      localNetPayoutAud: null,
      localNetMultiple: null,
      bestNetMultiple: null,
      bestChannel: 'None',
      reason: 'Rejected: Consumable, personal-care, or generic sitewide promo — poor resale liquidity.',
    };
  }

  if (buy === null || buy <= 0) {
    return {
      verdict: 'REJECTED_NO_PROOF',
      passed: false,
      buyPriceAud: null,
      referenceRetailAud: rrp,
      discountPct: null,
      estimatedResaleAud: null,
      ebayNetPayoutAud: null,
      ebayNetMultiple: null,
      localNetPayoutAud: null,
      localNetMultiple: null,
      bestNetMultiple: null,
      bestChannel: 'None',
      reason: 'Rejected: No explicit AUD buy price found in listing.',
    };
  }

  if (rrp === null || rrp <= buy) {
    return {
      verdict: 'REJECTED_NO_PROOF',
      passed: false,
      buyPriceAud: buy,
      referenceRetailAud: null,
      discountPct: null,
      estimatedResaleAud: null,
      ebayNetPayoutAud: null,
      ebayNetMultiple: null,
      localNetPayoutAud: null,
      localNetMultiple: null,
      bestNetMultiple: null,
      bestChannel: 'None',
      reason: 'Rejected: No verifiable RRP / Was price / % discount in listing to prove a 2x spread.',
    };
  }

  const discountPct = Math.round((1 - buy / rrp) * 100);
  // Conservative real-world resale valuation: 85% of RRP on brand-new sealed retail clearance
  const estimatedResaleAud = Number((rrp * 0.85).toFixed(2));

  // Channel A: eBay.com.au (13.4% selling fee + $2.50 packaging; buyer pays Australia Post shipping)
  const ebayFee = estimatedResaleAud * 0.134;
  const packagingCost = buy < 20 ? 1.5 : 2.5;
  const ebayNetPayoutAud = Number(Math.max(0, estimatedResaleAud - ebayFee - packagingCost).toFixed(2));
  const ebayNetMultiple = Number((ebayNetPayoutAud / buy).toFixed(2));

  // Channel B: Local Cash / PayID pickup (Facebook Marketplace / Gumtree — 0% fee, $0 shipping)
  const localNetPayoutAud = estimatedResaleAud;
  const localNetMultiple = Number((localNetPayoutAud / buy).toFixed(2));

  const bestNetMultiple = Math.max(ebayNetMultiple, localNetMultiple);
  const bestChannel =
    ebayNetMultiple >= 1.9
      ? 'eBay.com.au (+ Buyer AusPost)'
      : 'Local Cash/PayID (FB Marketplace / Gumtree)';

  // Strict Doubling Gate:
  // - QUALIFIED_2X: >= 55% off AND >= 1.95x net return (true 2x double potential after realistic resale hair-cut)
  // - NEAR_2X: >= 50% off AND >= 1.70x net return (50%+ off retail — hits ~1.7x-1.94x net; strong local Cash/PayID double candidate)
  // - REJECTED_SMALL_DISCOUNT: < 50% off or < 1.70x net return (ordinary retail discount — blocked!)
  if (discountPct >= 55 && bestNetMultiple >= 1.95) {
    return {
      verdict: 'QUALIFIED_2X',
      passed: true,
      buyPriceAud: buy,
      referenceRetailAud: rrp,
      discountPct,
      estimatedResaleAud,
      ebayNetPayoutAud,
      ebayNetMultiple,
      localNetPayoutAud,
      localNetMultiple,
      bestNetMultiple,
      bestChannel,
      reason: `Passed 2x Gate: ${discountPct}% off RRP ($${buy.toFixed(2)} vs $${rrp.toFixed(2)}) → est. $${estimatedResaleAud.toFixed(2)} resale (${ebayNetMultiple.toFixed(2)}x eBay net / ${localNetMultiple.toFixed(2)}x local cash).`,
    };
  }

  if (discountPct >= 50 && bestNetMultiple >= 1.7) {
    return {
      verdict: 'NEAR_2X',
      passed: true,
      buyPriceAud: buy,
      referenceRetailAud: rrp,
      discountPct,
      estimatedResaleAud,
      ebayNetPayoutAud,
      ebayNetMultiple,
      localNetPayoutAud,
      localNetMultiple,
      bestNetMultiple,
      bestChannel,
      reason: `Passed Near-2x Gate: ${discountPct}% off RRP ($${buy.toFixed(2)} vs $${rrp.toFixed(2)}) → est. $${estimatedResaleAud.toFixed(2)} resale (${localNetMultiple.toFixed(2)}x local cash / ${ebayNetMultiple.toFixed(2)}x eBay net).`,
    };
  }

  return {
    verdict: 'REJECTED_SMALL_DISCOUNT',
    passed: false,
    buyPriceAud: buy,
    referenceRetailAud: rrp,
    discountPct,
    estimatedResaleAud,
    ebayNetPayoutAud,
    ebayNetMultiple,
    localNetPayoutAud,
    localNetMultiple,
    bestNetMultiple,
    bestChannel: 'None',
    reason: `Rejected: Only ${discountPct}% off RRP ($${buy.toFixed(2)} vs $${rrp.toFixed(2)}) — est. ${ebayNetMultiple.toFixed(2)}x eBay / ${localNetMultiple.toFixed(2)}x local fails 2x doubling gate.`,
  };
}

export function parseOzBargainRssXml(
  xml: string,
  feedCategory: string,
  fetchedAtIso: string,
  targetState = 'VIC',
  budget = 10
): LiveAustralianDeal[] {
  if (!xml) return [];
  const results: LiveAustralianDeal[] = [];
  const itemMatches = xml.matchAll(/<item>([\s\S]*?)<\/item>/gi);

  for (const match of itemMatches) {
    const block = match[1];
    const rawTitle = (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || '';
    const title = decodeHtmlEntities(rawTitle.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim();
    if (!title) continue;

    const rawLink = (block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || '';
    const sourceDealUrl = sanitizeExternalHttpUrl(rawLink);
    if (!sourceDealUrl) continue;

    const nodeMatch = sourceDealUrl.match(/\/node\/(\d+)/);
    const id = nodeMatch ? `ozb_${nodeMatch[1]}` : `ozb_${Math.abs(hashString(sourceDealUrl))}`;

    const metaTag = (block.match(/<ozb:meta\s+([^>]+?)\/?\s*>/i) || [])[1] || '';
    const rawMerchantUrl = (metaTag.match(/\burl="([^"]+)"/i) || [])[1] || '';
    const buyUrl = sanitizeExternalHttpUrl(rawMerchantUrl) || sourceDealUrl;

    const votesPos = Number((metaTag.match(/\bvotes-pos="(\d+)"/i) || [])[1] || 0);
    const votesNeg = Number((metaTag.match(/\bvotes-neg="(\d+)"/i) || [])[1] || 0);
    const commentCount = Number((metaTag.match(/\bcomment-count="(\d+)"/i) || [])[1] || 0);

    const isExpired = /<ozb:title-msg[^>]*type="expired"/i.test(block);
    const isUpcoming = /<ozb:title-msg[^>]*type="upcoming"/i.test(block);

    const rawDesc = (block.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || '';
    const snippet = stripHtmlToPlainText(rawDesc, 210);

    const rawPubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i) || [])[1] || '';
    const parsedDate = rawPubDate ? new Date(rawPubDate.trim()) : null;
    const postedAt =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : fetchedAtIso;

    const categories = [...block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)]
      .map((m) => decodeHtmlEntities(m[1]).trim())
      .filter(Boolean);

    const primaryCategory = categories[0] || feedCategory;
    const merchantName = extractMerchantName(title, buyUrl);
    const merchantDomain = extractDomainFromUrl(buyUrl);
    const stateTags = extractStateTags(title);
    const vicEligible = checkStateEligibility(stateTags, targetState);
    const priceAud = extractPrimaryAudPrice(title);
    const rrpAud = extractRrpAud(title, snippet, priceAud);
    const deliveryInfo = extractDeliveryInfo(title);
    const isPhysicalProduct = isLikelyPhysicalProduct(title, categories);
    const fitsBudget = priceAud !== null && priceAud > 0 && priceAud <= budget;

    const deal: LiveAustralianDeal = {
      id,
      title,
      merchantName,
      merchantDomain,
      sourcePlatform: 'retail',
      sourceBadge: 'OzBargain',
      leadKind: 'DEAL_2X',
      buyUrl,
      sourceDealUrl,
      sellCompUrl: buildEbayAuSoldCompUrl(title),
      priceAud,
      rrpAud,
      deliveryInfo,
      stateTags,
      category: primaryCategory,
      snippet,
      postedAt,
      fetchedAt: fetchedAtIso,
      votesPos,
      votesNeg,
      commentCount,
      isExpired,
      isUpcoming,
      isPhysicalProduct,
      vicEligible,
      fitsBudget,
    };

    deal.evaluation = evaluateDealForDoubling(deal);
    results.push(deal);
  }

  return results;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}

export function formatRelativeAge(isoString: string, nowMs = Date.now()): string {
  const ts = new Date(isoString).getTime();
  if (!Number.isFinite(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  const diffDays = Math.floor(diffHrs / 24);
  return `${diffDays}d ago`;
}

export interface FlipBudgetBand {
  minPrice: number;
  maxPrice: number;
  multiUnitFloor: number;
  stretchMaxPrice: number;
  label: string;
}

export function getFlipBudgetBand(budget: number): FlipBudgetBand {
  const safeBudget = Number.isFinite(budget) && budget > 0 ? budget : 10;
  if (safeBudget <= 10) {
    return {
      minPrice: 0.01,
      maxPrice: safeBudget,
      multiUnitFloor: 0.01,
      stretchMaxPrice: Number((safeBudget * 2).toFixed(2)),
      label: `$1–$${safeBudget.toLocaleString()} AUD`,
    };
  }
  const minPrice = Number((safeBudget / 2).toFixed(2));
  const multiUnitFloor = Number(Math.max(3, safeBudget * 0.15).toFixed(2));
  const stretchMaxPrice = Number((safeBudget * 1.85).toFixed(2));
  return {
    minPrice,
    maxPrice: safeBudget,
    multiUnitFloor,
    stretchMaxPrice,
    label: `$${minPrice.toLocaleString()}–$${safeBudget.toLocaleString()} AUD`,
  };
}

const LIVE_CATEGORY_MATCHERS: Record<string, RegExp> = {
  electronics: /electronic|mobile|audio|camera|tv|gadget|battery|electrical/i,
  computing: /comput|laptop|monitor|ssd|ram|network|router|usb|pc|keyboard|mouse/i,
  home: /home|garden|tool|kitchen|hardware|clean|car|auto|bunnings|kmart|supercheap|repco|cookware|knife/i,
  gaming: /gaming|switch|ps5|xbox|nintendo|playstation|controller|console/i,
  toys: /toy|lego|kid|board\s*game|hot\s*wheels/i,
  sports: /sport|outdoor|camp|fitness|bike|bicycle|helmet|running|shoe/i,
};

export interface RankLiveDealsOptions {
  budget: number;
  targetState: string;
  category?: string;
  source?: 'all' | ScoutSourcePlatform;
  query?: string;
  budgetOnly?: boolean;
  limit?: number;
}

export function filterAndRankLiveDealsForBudget(
  allDeals: LiveAustralianDeal[],
  options: RankLiveDealsOptions
): {
  deals: LiveAustralianDeal[];
  totalEvaluated: number;
  qualifiedCount: number;
  rejectedCount: number;
  rejectedSample: RejectedDealSummary[];
  withinBudgetCount: number;
  inBandCount: number;
  band: FlipBudgetBand;
  sourceBreakdown: {
    retail: number;
    reddit: number;
    marketplace: number;
    ai_scout: number;
  };
} {
  const band = getFlipBudgetBand(options.budget);
  const categoryFilter = (options.category || 'all').toLowerCase();
  const sourceFilter = (options.source || 'all').toLowerCase();
  const rawQuery = (options.query || '').trim().toLowerCase();
  const budgetOnly = options.budgetOnly ?? true;
  const limit = options.limit && options.limit > 0 ? options.limit : 18;

  // Step 1: Pre-evaluate every active physical listing in the user's state BEFORE anything arrives on the list
  const preFiltered = allDeals
    .filter((d) => !d.isExpired && d.isPhysicalProduct)
    .map((d) => {
      const sourcePlatform: ScoutSourcePlatform = d.sourcePlatform || 'retail';
      const vicEligible = checkStateEligibility(d.stateTags, options.targetState);
      const evaluation = d.evaluation || evaluateDealForDoubling(d);
      const price = d.priceAud;
      const matchesBudgetBand =
        price !== null &&
        price > 0 &&
        price <= band.maxPrice &&
        (band.maxPrice <= 10 ? price >= band.minPrice : price > band.minPrice);
      // For qualified 2x deals, allow multi-unit deployment (down to 10% of budget for high tiers >= $320, 15% otherwise)
      const effectiveFloor =
        band.maxPrice >= 320 ? Number((band.maxPrice * 0.08).toFixed(2)) : band.multiUnitFloor;
      const fitsBudget =
        price !== null &&
        price > 0 &&
        price <= band.maxPrice &&
        price >= effectiveFloor;
      return {
        ...d,
        sourcePlatform,
        vicEligible,
        fitsBudget,
        matchesBudgetBand,
        evaluation,
      };
    })
    .filter((d) => d.vicEligible)
    .filter((d) => {
      if (categoryFilter === 'all') return true;
      const rx = LIVE_CATEGORY_MATCHERS[categoryFilter];
      return rx ? rx.test(`${d.category} ${d.title} ${d.merchantName}`) : true;
    })
    .filter((d) => {
      if (!rawQuery) return true;
      const haystack = `${d.title} ${d.merchantName} ${d.category} ${d.snippet} ${d.sourceBadge || ''}`.toLowerCase();
      return rawQuery.split(/\s+/).every((term) => haystack.includes(term));
    });

  const qualifiedAllSources = preFiltered.filter((d) => d.evaluation.passed);
  const sourceBreakdown = {
    retail: qualifiedAllSources.filter((d) => d.sourcePlatform === 'retail').length,
    reddit: qualifiedAllSources.filter((d) => d.sourcePlatform === 'reddit').length,
    marketplace: qualifiedAllSources.filter((d) => d.sourcePlatform === 'marketplace').length,
    ai_scout: qualifiedAllSources.filter((d) => d.sourcePlatform === 'ai_scout').length,
  };

  const evaluated =
    sourceFilter === 'all'
      ? preFiltered
      : preFiltered.filter((d) => d.sourcePlatform === sourceFilter);

  // Step 2: Enforce the Pre-Listing Doubling Gate — ONLY passed deals can arrive on the list!
  const qualified = evaluated.filter((d) => d.evaluation.passed);
  const rejected = evaluated.filter((d) => !d.evaluation.passed);

  // Build an honest sample of rejected deals prioritized by deals in this price tier so user can audit WHY weak discounts were blocked
  const rejectedSample: RejectedDealSummary[] = [...rejected]
    .sort((a, b) => {
      const aInTier = a.matchesBudgetBand || a.fitsBudget ? 1 : 0;
      const bInTier = b.matchesBudgetBand || b.fitsBudget ? 1 : 0;
      if (aInTier !== bInTier) return bInTier - aInTier;
      const aHasSmallDiscount = a.evaluation.verdict === 'REJECTED_SMALL_DISCOUNT' ? 1 : 0;
      const bHasSmallDiscount = b.evaluation.verdict === 'REJECTED_SMALL_DISCOUNT' ? 1 : 0;
      if (aHasSmallDiscount !== bHasSmallDiscount) return bHasSmallDiscount - aHasSmallDiscount;
      return b.votesPos - a.votesPos;
    })
    .slice(0, 8)
    .map((d) => ({
      id: d.id,
      title: d.title,
      merchantName: d.merchantName,
      priceAud: d.priceAud,
      rrpAud: d.rrpAud,
      discountPct: d.evaluation.discountPct,
      verdict: d.evaluation.verdict,
      reason: d.evaluation.reason,
    }));

  const inBandCount = qualified.filter((d) => d.matchesBudgetBand).length;
  const withinBudgetCount = qualified.filter((d) => d.fitsBudget).length;

  // Step 3: Filter qualified doubling deals to stay consistent with selected flip amount
  // - budgetOnly=true: strictly qualified deals that fit this flip amount (exact band or multi-unit pack)
  // - budgetOnly=false: all qualified 2x deals across Australia, still ranked with this flip's band first
  const candidatePool = budgetOnly
    ? qualified.filter((d) => d.fitsBudget)
    : qualified;

  const sorted = [...candidatePool].sort((a, b) => {
    // 1. Active deals strictly in this flip's budget band FIRST
    const aActiveBand = !a.isUpcoming && a.matchesBudgetBand ? 1 : 0;
    const bActiveBand = !b.isUpcoming && b.matchesBudgetBand ? 1 : 0;
    if (aActiveBand !== bActiveBand) return bActiveBand - aActiveBand;

    if (a.matchesBudgetBand !== b.matchesBudgetBand) {
      return a.matchesBudgetBand ? -1 : 1;
    }

    // 2. Qualified 2x (true >= 1.95x net) beats Near-2x
    const aStrict2x = a.evaluation.verdict === 'QUALIFIED_2X' ? 1 : 0;
    const bStrict2x = b.evaluation.verdict === 'QUALIFIED_2X' ? 1 : 0;
    if (aStrict2x !== bStrict2x) return bStrict2x - aStrict2x;

    // 3. Fits budget beats above-budget (when budgetOnly=false)
    if (a.fitsBudget !== b.fitsBudget) return a.fitsBudget ? -1 : 1;

    // 4. For multi-unit sub-band deals, prefer higher-ticket deals closer to selected flip amount
    if (a.fitsBudget && b.fitsBudget && !a.matchesBudgetBand && !b.matchesBudgetBand) {
      const priceDiff = (b.priceAud || 0) - (a.priceAud || 0);
      if (Math.abs(priceDiff) > 0.01) return priceDiff;
    }

    // 5. Highest verified net doubling multiple first
    const multDiff = (b.evaluation.bestNetMultiple || 0) - (a.evaluation.bestNetMultiple || 0);
    if (Math.abs(multDiff) > 0.05) return multDiff;

    return b.votesPos - a.votesPos;
  });

  return {
    deals: sorted.slice(0, limit),
    totalEvaluated: evaluated.length,
    qualifiedCount: qualified.length,
    rejectedCount: rejected.length,
    rejectedSample,
    withinBudgetCount,
    inBandCount,
    band,
    sourceBreakdown,
  };
}

export function mapLiveDealToOpportunity(
  deal: LiveAustralianDeal,
  index: number,
  currentBalance: number,
  locationLabel: string
): { opportunity: Opportunity; score: RiskScore } {
  const oppId = index + 1;
  const band = getFlipBudgetBand(currentBalance);
  const evaluation = deal.evaluation || evaluateDealForDoubling(deal);
  const buyPrice = deal.priceAud !== null ? deal.priceAud : currentBalance;
  const matchesBudgetBand =
    deal.matchesBudgetBand ??
    (deal.priceAud !== null &&
      deal.priceAud > 0 &&
      deal.priceAud <= band.maxPrice &&
      (band.maxPrice <= 10 ? deal.priceAud >= band.minPrice : deal.priceAud > band.minPrice));

  const unitsNeeded =
    deal.priceAud !== null && deal.priceAud > 0 && deal.priceAud <= currentBalance
      ? Math.min(8, Math.max(1, Math.floor(currentBalance / deal.priceAud)))
      : 1;
  const deployedCapital =
    deal.priceAud !== null ? Number((deal.priceAud * unitsNeeded).toFixed(2)) : currentBalance;

  const estResaleUnit =
    evaluation.estimatedResaleAud !== null
      ? evaluation.estimatedResaleAud
      : Number((buyPrice * 2).toFixed(2));
  const bestNetPayoutUnit =
    evaluation.bestChannel.startsWith('eBay') && evaluation.ebayNetPayoutAud !== null
      ? evaluation.ebayNetPayoutAud
      : evaluation.localNetPayoutAud !== null
      ? evaluation.localNetPayoutAud
      : estResaleUnit;
  const projectedTotalPayout = Number((bestNetPayoutUnit * unitsNeeded).toFixed(2));

  const qtyPrefix = unitsNeeded > 1 ? `${unitsNeeded}x @ ` : '';
  const expectedReturnText =
    evaluation.discountPct !== null && evaluation.bestNetMultiple !== null
      ? `${qtyPrefix}$${buyPrice.toFixed(2)} → Est. $${projectedTotalPayout.toFixed(0)} net (${evaluation.bestNetMultiple.toFixed(2)}x · ${evaluation.discountPct}% off RRP)`
      : `Live ${qtyPrefix}$${buyPrice.toFixed(2)} AUD @ ${deal.merchantName}`;

  const postedAge = formatRelativeAge(deal.postedAt);

  const sourceBadge =
    deal.sourceBadge ||
    (deal.sourcePlatform === 'reddit'
      ? 'Reddit Scout'
      : deal.sourcePlatform === 'marketplace'
      ? 'Reseller Marketplace'
      : 'OzBargain');
  const sourceChannelLabel =
    deal.sourcePlatform === 'reddit'
      ? `${sourceBadge} Reddit Scout`
      : deal.sourcePlatform === 'marketplace'
      ? `${sourceBadge} Marketplace Scout`
      : 'OzBargain Live AU Feed';

  const opportunity: Opportunity = {
    id: oppId,
    title: deal.title,
    category: deal.category || 'Qualified 2x Deal',
    what: evaluation.reason,
    how: [
      `Pre-listing gate verified (${sourceBadge}): ${evaluation.reason}`,
      `Open the direct ${deal.merchantName} product link (${deal.merchantDomain}) to confirm live availability or ${locationLabel} pickup before buying${
        unitsNeeded > 1 ? ` ${unitsNeeded} units ($${deployedCapital.toFixed(2)} AUD)` : ''
      }.`,
      deal.sourcePlatform === 'reddit'
        ? `Check ${sourceBadge} discussion thread (${deal.commentCount} comments, score ${deal.votesPos}) for promo codes or stock limits.`
        : deal.sourcePlatform === 'marketplace'
        ? `Inspect condition notes, ${deal.deliveryInfo}, and store photos on ${sourceBadge} before purchasing.`
        : `Review real-time Aussie shopper stock comments on OzBargain (${deal.commentCount} comments, +${deal.votesPos} votes).`,
      `Confirm recent sold comps on eBay.com.au or sell via ${evaluation.bestChannel} to realize est. $${estResaleUnit.toFixed(2)} AUD/unit.`,
    ],
    expectedReturn: expectedReturnText,
    timeline: `Posted ${postedAge}`,
    source: `${deal.merchantName} (${sourceChannelLabel})`,
    whyNow: `${evaluation.discountPct ?? 50}% off verified via ${sourceBadge} · Posted ${postedAge} (${deal.deliveryInfo})`,
    risk: `Deep-discount and secondhand arbitrage stock sells fast; always confirm live listing details on ${deal.merchantDomain} and check completed eBay.com.au sold listings before buying.`,
    capitalRequired: deployedCapital,
    exactProductSku: `${deal.merchantName} · ${sourceBadge}`,
    realWorldTask: `${evaluation.reason} Best channel: ${evaluation.bestChannel}.`,
    buyUrl: deal.buyUrl,
    buyLinkLabel: `Buy @ ${deal.merchantName}`,
    sellCompUrl: deal.sellCompUrl,
    sellCompLabel: 'eBay.com.au Sold Comps',
    unitBuyPrice: buyPrice,
    unitSellPrice: estResaleUnit,
    unitsNeeded,
    listingOrigin: 'LIVE_FEED',
    liveFeedMeta: {
      dealId: deal.id,
      merchantName: deal.merchantName,
      merchantDomain: deal.merchantDomain,
      sourceName: `${sourceChannelLabel} (Doubling Gate Verified)`,
      sourcePlatform: deal.sourcePlatform || 'retail',
      sourceBadge,
      sourceDealUrl: deal.sourceDealUrl,
      postedAt: deal.postedAt,
      fetchedAt: deal.fetchedAt,
      votesPos: deal.votesPos,
      votesNeg: deal.votesNeg,
      commentCount: deal.commentCount,
      deliveryInfo: deal.deliveryInfo,
      rrpAud: deal.rrpAud,
      priceAud: deal.priceAud,
      stateTags: deal.stateTags,
      vicEligible: deal.vicEligible,
      fitsBudget: deal.fitsBudget,
      matchesBudgetBand,
      isUpcoming: deal.isUpcoming,
      evaluation,
    },
  };

  const mult = evaluation.bestNetMultiple || 1.7;
  const doublePct =
    evaluation.verdict === 'QUALIFIED_2X'
      ? Math.min(94, Math.round(74 + (mult - 1.95) * 14))
      : Math.min(78, Math.round(62 + (mult - 1.7) * 30));
  const speed = deal.deliveryInfo.includes('Click & Collect') ? 86 : 76;
  const lossRisk = evaluation.verdict === 'QUALIFIED_2X' ? 18 : 28;
  const verdict: 'GO' | 'CAUTION' | 'NO' =
    evaluation.verdict === 'QUALIFIED_2X' ? 'GO' : 'CAUTION';

  const score: RiskScore = {
    oppId,
    doublePct,
    speed,
    lossRisk,
    effort: 'L',
    ethics: 'OK',
    verdict,
    rationale: `${evaluation.reason} Recommended exit: ${evaluation.bestChannel}.`,
  };

  return { opportunity, score };
}
