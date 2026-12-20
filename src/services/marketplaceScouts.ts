import {
  LiveAustralianDeal,
  MarketplaceBoloLead,
  ScoutSourcePlatform,
} from '../types';
import {
  buildEbayAuSoldCompUrl,
  checkStateEligibility,
  decodeHtmlEntities,
  evaluateDealForDoubling,
  extractDomainFromUrl,
  extractMerchantName,
  extractPrimaryAudPrice,
  extractRrpAud,
  extractStateTags,
  isLikelyPhysicalProduct,
  sanitizeExternalHttpUrl,
} from './liveDealFeed';

// Hardcoded server-side Reddit scout allowlist (no arbitrary external user URLs)
export const REDDIT_SCOUT_SUBREDDITS: ReadonlyArray<{
  subreddit: string;
  label: string;
  category: string;
  isFlippingForum?: boolean;
}> = [
  { subreddit: 'bapcsalesaustralia', label: 'r/bapcsalesaustralia', category: 'Computing & PC Parts' },
  { subreddit: 'AussieFrugal', label: 'r/AussieFrugal', category: 'AU Retail & Clearance' },
  { subreddit: 'Flipping', label: 'r/Flipping', category: 'Reseller BOLO & Flips', isFlippingForum: true },
  { subreddit: 'melbourne', label: 'r/melbourne', category: 'Melbourne Local Deals' },
  { subreddit: 'GameDeals', label: 'r/GameDeals', category: 'Gaming Hardware & Bundles' },
];

// Hardcoded server-side Reseller Marketplace JSON endpoints (Cash Converters AU public search API)
export const CASH_CONVERTERS_SCOUT_FEEDS: ReadonlyArray<{
  key: string;
  label: string;
  url: string;
  category: string;
}> = [
  {
    key: 'cc_sale_newest_1',
    label: 'Cash Converters Markdowns (Newest)',
    url: 'https://www.cashconverters.com.au/c3api/search/results?Sort=newest&isOnSale=true&page=1',
    category: 'Reseller Marketplace',
  },
  {
    key: 'cc_sale_newest_2',
    label: 'Cash Converters Markdowns (Page 2)',
    url: 'https://www.cashconverters.com.au/c3api/search/results?Sort=newest&isOnSale=true&page=2',
    category: 'Reseller Marketplace',
  },
  {
    key: 'cc_sale_price_low',
    label: 'Cash Converters Low-Tier Sale',
    url: 'https://www.cashconverters.com.au/c3api/search/results?Sort=price&isOnSale=true&page=1',
    category: 'Reseller Marketplace',
  },
  {
    key: 'cc_gaming',
    label: 'Cash Converters Gaming & Consoles',
    url: 'https://www.cashconverters.com.au/c3api/search/results?Sort=newest&query=nintendo&page=1',
    category: 'Gaming',
  },
  {
    key: 'cc_tools',
    label: 'Cash Converters Power Tools',
    url: 'https://www.cashconverters.com.au/c3api/search/results?Sort=newest&query=makita&page=1',
    category: 'Home & Tools',
  },
];

const REDDIT_NOISE_FLAIR_OR_TITLE_RX =
  /\b(?:megathread|daily\s+newbie|off\s*topic|referral|self[- ]promotion|mod\s+post|weekly\s+hurt|parking\s+at|public\s+transport|myki|politics|rant|protest|psa\s+for\s+black\s+friday|website\s+legit|office\s+365\s+pro\s+plus|lifetime\s+license|good\s+things|concert\s+tickets?)\b/i;

const REDDIT_DEAL_OR_BOLO_SIGNAL_RX =
  /(?:\$\s*\d|\b\d{2}%\s*off\b|\brrp\b|\bclearance\b|\bstacked\b|\bflip(?:ped|ping)?\b|\bbolo\b|\bprofit\b|\bresell(?:er|ing)?\b|\bebay\b|\bgumtree\b|\bmarketplace\b|\bkmart\b|\btarget\b|\bbunnings\b|\bjb\s*hi-?fi\b|\bofficeworks\b|\beb\s*games\b|\bamazon\b|\bbig\s*w\b|\bcash\s*converters\b|\bgrays\b|\bpickles\b|\bsavers\b|\bop\s*shop\b|\bunderpriced\b|\bmarkdown\b|\breduced\b)/i;

const REDDIT_SPAM_URL_DOMAINS = ['i.redd.it', 'v.redd.it'];

export interface RedditArcticPost {
  id?: string;
  title?: string;
  subreddit?: string;
  permalink?: string;
  url?: string;
  selftext?: string;
  score?: number;
  num_comments?: number;
  created_utc?: number;
  link_flair_text?: string | null;
  over_18?: boolean;
}

export function isRedditPostActionable(post: RedditArcticPost, isFlippingForum = false): boolean {
  if (!post || post.over_18) return false;
  const title = (post.title || '').trim();
  if (title.length < 10) return false;
  const flair = (post.link_flair_text || '').trim();
  if (REDDIT_NOISE_FLAIR_OR_TITLE_RX.test(title) || REDDIT_NOISE_FLAIR_OR_TITLE_RX.test(flair)) {
    return false;
  }
  const combined = `${title} ${(post.selftext || '').slice(0, 400)}`;
  if (!REDDIT_DEAL_OR_BOLO_SIGNAL_RX.test(combined)) {
    return false;
  }
  if (isFlippingForum) {
    // Allow concrete flip wins, BOLO tips, or price mentions in r/Flipping
    return (
      /\$\s*\d|\b(?:flip|profit|sold|bolo|clearance|sourcing|thrift|stack|lot|pallet)\b/i.test(
        combined
      ) && !/\b(?:how do i start|is flipping dead|tax question|ebay ban)\b/i.test(title)
    );
  }
  return true;
}

export function extractExternalMerchantUrlFromReddit(post: RedditArcticPost): string | null {
  const candidateUrls: string[] = [];
  if (post.url) candidateUrls.push(post.url);
  if (post.selftext) {
    const matches = post.selftext.match(/https?:\/\/[^\s<>"{}|\\^`[\])]+/gi) || [];
    candidateUrls.push(...matches);
  }

  for (const raw of candidateUrls) {
    const clean = sanitizeExternalHttpUrl(raw);
    if (!clean) continue;
    const domain = extractDomainFromUrl(clean).toLowerCase();
    if (
      domain === 'reddit.com' ||
      domain.endsWith('.reddit.com') ||
      REDDIT_SPAM_URL_DOMAINS.includes(domain)
    ) {
      continue;
    }
    return clean;
  }
  return null;
}

export function parseArcticShiftRedditPosts(
  posts: RedditArcticPost[],
  subredditLabel: string,
  feedCategory: string,
  fetchedAtIso: string,
  targetState = 'VIC',
  budget = 10,
  isFlippingForum = false
): {
  deals: LiveAustralianDeal[];
  leads: MarketplaceBoloLead[];
} {
  const deals: LiveAustralianDeal[] = [];
  const leads: MarketplaceBoloLead[] = [];

  if (!Array.isArray(posts)) {
    return { deals, leads };
  }

  for (const post of posts) {
    if (!isRedditPostActionable(post, isFlippingForum)) continue;

    const title = decodeHtmlEntities((post.title || '').trim());
    const selftext = decodeHtmlEntities((post.selftext || '').replace(/\s+/g, ' ').trim());
    const snippet = selftext.length > 210 ? `${selftext.slice(0, 209).trimEnd()}…` : selftext || title;
    const permalinkPath =
      typeof post.permalink === 'string' && post.permalink.startsWith('/')
        ? post.permalink
        : '';
    const discussionUrl =
      sanitizeExternalHttpUrl(
        permalinkPath
          ? `https://www.reddit.com${permalinkPath}`
          : post.url || `https://www.reddit.com/r/${post.subreddit || 'Australia'}`
      ) || `https://www.reddit.com/r/${post.subreddit || 'Australia'}`;

    const externalMerchantUrl = extractExternalMerchantUrlFromReddit(post);
    const buyUrl = externalMerchantUrl || discussionUrl;
    const subDisplay = post.subreddit ? `r/${post.subreddit}` : subredditLabel;

    const priceAud = extractPrimaryAudPrice(title) ?? extractPrimaryAudPrice(selftext.slice(0, 260));
    const rrpAud = extractRrpAud(title, selftext.slice(0, 350), priceAud);
    const stateTags = extractStateTags(title);
    const vicEligible = checkStateEligibility(stateTags, targetState);
    const isPhysicalProduct = isLikelyPhysicalProduct(title, [feedCategory]);
    if (!isPhysicalProduct) continue;

    const postedIso =
      typeof post.created_utc === 'number' && post.created_utc > 1500000000
        ? new Date(post.created_utc * 1000).toISOString()
        : fetchedAtIso;

    const sellCompUrl = buildEbayAuSoldCompUrl(title);
    const merchantDomain = extractDomainFromUrl(buyUrl);
    const merchantName = externalMerchantUrl
      ? extractMerchantName(title, buyUrl)
      : subDisplay;

    const idSuffix = post.id || String(Math.abs(hashStringLocal(discussionUrl)));
    const dealId = `reddit_${idSuffix}`;

    const deal: LiveAustralianDeal = {
      id: dealId,
      title,
      merchantName,
      merchantDomain,
      sourcePlatform: 'reddit',
      sourceBadge: subDisplay,
      leadKind: rrpAud && priceAud ? 'DEAL_2X' : 'OPPORTUNITY_LEAD',
      buyUrl,
      sourceDealUrl: discussionUrl,
      sellCompUrl,
      priceAud,
      rrpAud,
      deliveryInfo: externalMerchantUrl ? 'Reddit -> Merchant Link' : 'Reddit Lead Thread',
      stateTags,
      category: feedCategory,
      snippet,
      postedAt: postedIso,
      fetchedAt: fetchedAtIso,
      votesPos: Math.max(0, Number(post.score) || 0),
      votesNeg: 0,
      commentCount: Math.max(0, Number(post.num_comments) || 0),
      isExpired: /\b(?:expired|dead|oos|sold\s*out)\b/i.test(
        `${title} ${post.link_flair_text || ''}`
      ),
      isUpcoming: false,
      isPhysicalProduct: true,
      vicEligible,
      fitsBudget: priceAud !== null && priceAud > 0 && priceAud <= budget,
    };

    deal.evaluation = evaluateDealForDoubling(deal);
    deals.push(deal);

    const signalReason = deal.evaluation.passed
      ? `Verified ${deal.evaluation.discountPct ?? 50}% off (${deal.evaluation.bestNetMultiple?.toFixed(2) ?? '2.0'}x est.) on ${subDisplay}`
      : priceAud !== null
      ? `$${priceAud.toFixed(2)} lead spotted in ${subDisplay}`
      : `Flip/BOLO lead in ${subDisplay}`;

    leads.push({
      id: `lead_${dealId}`,
      title,
      sourceBadge: subDisplay,
      sourcePlatform: 'reddit',
      buyUrl,
      discussionUrl,
      sellCompUrl,
      priceAud,
      rrpAud,
      score: Math.max(0, Number(post.score) || 0),
      commentCount: Math.max(0, Number(post.num_comments) || 0),
      postedAt: postedIso,
      snippet,
      signalReason,
      category: feedCategory,
      locationTag: stateTags.length > 0 ? stateTags.join(', ') : 'AU / Global',
    });
  }

  return { deals, leads };
}

export interface CashConvertersProductItem {
  Code?: string;
  Title?: string;
  Rrp?: string | number;
  Sp?: string | number;
  Condition?: string | number;
  Url?: string;
  Category?: string;
  StoreNameWithState?: string;
  ShippingLabel?: string;
  ShippingCost?: string | number;
  Promotion?: string | null;
  ItemType?: string;
  ProductList?: string;
  Brand?: string;
}

const CC_NON_FLIPPABLE_CATEGORIES_RX =
  /\b(?:clothing|apparel|shoes|womenswear|menswear|jewellery|rings|earrings|pendant|necklace|bangle|bracelet|blu-ray|dvd|vinyl|gift\s*card)\b/i;

export function extractAuStateFromStoreLabel(storeLabel?: string): string[] {
  if (!storeLabel || typeof storeLabel !== 'string') return [];
  const m = storeLabel.toUpperCase().match(/\b(VIC|NSW|QLD|WA|SA|TAS|ACT|NT)\b/);
  return m ? [m[1]] : [];
}

export function parseCashConvertersSearchResponse(
  payload: any,
  feedCategory: string,
  fetchedAtIso: string,
  targetState = 'VIC',
  budget = 10
): {
  deals: LiveAustralianDeal[];
  leads: MarketplaceBoloLead[];
} {
  const deals: LiveAustralianDeal[] = [];
  const leads: MarketplaceBoloLead[] = [];

  const items: CashConvertersProductItem[] =
    payload?.Value?.ProductList?.ProductListItems || [];
  if (!Array.isArray(items)) return { deals, leads };

  for (const item of items) {
    const title = decodeHtmlEntities((item.Title || '').trim());
    if (!title || !item.Code || !item.Url) continue;

    const categoryText = `${item.Category || ''} ${item.ProductList || ''} ${item.ItemType || ''} ${feedCategory}`;
    if (!isLikelyPhysicalProduct(title, [categoryText])) continue;

    const sp = Number(item.Sp);
    if (!Number.isFinite(sp) || sp <= 0 || sp > 15000) continue;

    const rawRrp = Number(item.Rrp);
    // Strict sanity guard against store data-entry typos like "54701004.00" vs $169
    const validRrp =
      Number.isFinite(rawRrp) &&
      rawRrp > sp &&
      rawRrp <= 20000 &&
      rawRrp / sp <= 6.5
        ? Number(rawRrp.toFixed(2))
        : null;

    const rawBuyUrl = item.Url.startsWith('http')
      ? item.Url
      : `https://www.cashconverters.com.au${item.Url.startsWith('/') ? '' : '/'}${item.Url}`;
    const buyUrl = sanitizeExternalHttpUrl(rawBuyUrl);
    if (!buyUrl) continue;

    const storeLabel = (item.StoreNameWithState || 'Cash Converters AU').trim();
    const storeStates = extractAuStateFromStoreLabel(storeLabel);
    const isPostage = /postage|delivery|shipping/i.test(item.ShippingLabel || '');
    // Pickup-only items carry store state restriction; nationwide Postage items are accessible from any state
    const effectiveStateTags = isPostage ? [] : storeStates;
    const vicEligible = checkStateEligibility(effectiveStateTags, targetState);

    const shippingCostNum = Number(item.ShippingCost);
    const deliveryInfo = isPostage
      ? Number.isFinite(shippingCostNum) && shippingCostNum > 0
        ? `Postage ~$${shippingCostNum.toFixed(0)} · ${storeLabel}`
        : `Postage AU · ${storeLabel}`
      : `Pickup Only · ${storeLabel}`;

    const fullTitle = item.Brand && !title.toLowerCase().includes(item.Brand.toLowerCase())
      ? `${item.Brand} ${title}`
      : title;
    const sellCompUrl = buildEbayAuSoldCompUrl(fullTitle);
    const dealId = `cc_${item.Code}`;
    const isClothingOrDisc = CC_NON_FLIPPABLE_CATEGORIES_RX.test(categoryText);

    const snippet = [
      item.ProductList || item.Category || 'Secondhand AU',
      storeLabel,
      item.Condition ? `Cond ${item.Condition}/5` : '',
      validRrp ? `Was $${validRrp.toFixed(2)}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    const deal: LiveAustralianDeal = {
      id: dealId,
      title: `${fullTitle} $${sp.toFixed(2)}${validRrp ? ` (Was $${validRrp.toFixed(0)})` : ''} @ Cash Converters`,
      merchantName: `Cash Converters (${storeLabel})`,
      merchantDomain: 'cashconverters.com.au',
      sourcePlatform: 'marketplace',
      sourceBadge: 'Cash Converters AU',
      leadKind: validRrp ? 'DEAL_2X' : 'OPPORTUNITY_LEAD',
      buyUrl,
      sourceDealUrl: buyUrl,
      sellCompUrl,
      priceAud: Number(sp.toFixed(2)),
      rrpAud: isClothingOrDisc ? null : validRrp,
      deliveryInfo,
      stateTags: effectiveStateTags,
      category: item.ProductList || item.Category || feedCategory,
      snippet,
      postedAt: fetchedAtIso,
      fetchedAt: fetchedAtIso,
      votesPos: validRrp ? Math.max(5, Math.round((1 - sp / validRrp) * 100)) : 5,
      votesNeg: 0,
      commentCount: 0,
      isExpired: false,
      isUpcoming: false,
      isPhysicalProduct: !isClothingOrDisc,
      vicEligible,
      fitsBudget: sp <= budget,
    };

    deal.evaluation = evaluateDealForDoubling(deal);
    deals.push(deal);

    if (!isClothingOrDisc && (deal.evaluation.passed || sp <= budget * 1.25)) {
      leads.push({
        id: `lead_${dealId}`,
        title: fullTitle,
        sourceBadge: `Cash Converters · ${storeLabel}`,
        sourcePlatform: 'marketplace',
        buyUrl,
        discussionUrl: buyUrl,
        sellCompUrl,
        priceAud: Number(sp.toFixed(2)),
        rrpAud: validRrp,
        score: deal.votesPos,
        commentCount: 0,
        postedAt: fetchedAtIso,
        snippet,
        signalReason: deal.evaluation.passed
          ? `Markdown ${deal.evaluation.discountPct}% off (${deal.evaluation.bestNetMultiple?.toFixed(2)}x net)`
          : `${deliveryInfo} — Compare vs eBay Sold Comps`,
        category: item.ProductList || item.Category || 'Secondhand',
        locationTag: storeLabel,
      });
    }
  }

  return { deals, leads };
}

export interface DirectWatchLink {
  id: string;
  marketplace: string;
  platform: ScoutSourcePlatform;
  label: string;
  url: string;
  description: string;
}

export function buildMarketplaceDirectWatchLinks(
  budget: number,
  city = 'Melbourne',
  state = 'VIC',
  query = ''
): DirectWatchLink[] {
  const safeBudget = Math.max(5, Math.round(Number(budget) || 10));
  const cleanQuery = query.trim();
  const baseKeyword = cleanQuery || (safeBudget <= 40 ? 'nintendo switch OR sony OR lego' : 'makita OR breville OR sony wh OR switch');
  const isMelb = city.toLowerCase().includes('melbourne') || state.toUpperCase() === 'VIC';

  const gumtreeLocSlug = isMelb ? 'melbourne/k0l3001317' : 'australia/k0';
  const ccStateParam = state.toUpperCase() === 'VIC' ? '&state=VIC' : '';

  return [
    {
      id: 'watch_ebay_bin',
      marketplace: 'eBay.com.au',
      platform: 'marketplace',
      label: `eBay AU Newly Listed <= $${safeBudget}`,
      url: `https://www.ebay.com.au/sch/i.html?_nkw=${encodeURIComponent(baseKeyword)}&_udhi=${safeBudget}&LH_BIN=1&_sop=10&LH_PrefLoc=1`,
      description: `Buy-It-Now listings priced under $${safeBudget} AUD sorted newest first (AU stock).`,
    },
    {
      id: 'watch_ebay_auction',
      marketplace: 'eBay.com.au Auctions',
      platform: 'marketplace',
      label: `eBay AU Ending Soon <= $${safeBudget}`,
      url: `https://www.ebay.com.au/sch/i.html?_nkw=${encodeURIComponent(baseKeyword)}&_udhi=${safeBudget}&LH_Auction=1&_sop=1&LH_PrefLoc=1`,
      description: `Snipe expiring AU auctions under $${safeBudget} AUD.`,
    },
    {
      id: 'watch_gumtree',
      marketplace: 'Gumtree AU',
      platform: 'marketplace',
      label: `Gumtree ${city} <= $${safeBudget}`,
      url: `https://www.gumtree.com.au/s-${gumtreeLocSlug}?price=__${safeBudget}.00${cleanQuery ? `&keyword=${encodeURIComponent(cleanQuery)}` : ''}`,
      description: `Local pickup classifieds in ${city} capped at $${safeBudget} AUD.`,
    },
    {
      id: 'watch_cashies',
      marketplace: 'Cash Converters AU',
      platform: 'marketplace',
      label: `Cash Converters ${state} Sale`,
      url: `https://www.cashconverters.com.au/search-results?Sort=markdown,desc&isOnSale=true${ccStateParam}${cleanQuery ? `&query=${encodeURIComponent(cleanQuery)}` : ''}`,
      description: `Live secondhand markdowns in ${state} stores with RRP comparisons.`,
    },
    {
      id: 'watch_fbm',
      marketplace: 'Facebook Marketplace',
      platform: 'marketplace',
      label: `FB Marketplace ${city} <= $${safeBudget}`,
      url: `https://www.facebook.com/marketplace/${encodeURIComponent(city.toLowerCase())}/search/?query=${encodeURIComponent(cleanQuery || 'sealed clearance bundle')}&maxPrice=${safeBudget}`,
      description: `Local ${city} pickup listings sorted for Cash/PayID negotiation.`,
    },
    {
      id: 'watch_grays',
      marketplace: 'Grays.com Auctions',
      platform: 'marketplace',
      label: `Grays ${state} Liquidation`,
      url: `https://www.grays.com/search.aspx?tab=items${cleanQuery ? `&q=${encodeURIComponent(cleanQuery)}` : ''}`,
      description: `Australian commercial & retail return auction lots (${state} pickup).`,
    },
    {
      id: 'watch_reddit_flip',
      marketplace: 'Reddit r/Flipping + AU',
      platform: 'reddit',
      label: `Reddit Deal & Flip Search`,
      url: `https://www.reddit.com/search/?q=${encodeURIComponent(`(subreddit:bapcsalesaustralia OR subreddit:AussieFrugal OR subreddit:Flipping) ${cleanQuery || 'clearance OR deal OR profit'}`)}&sort=new`,
      description: `Newest BOLO and clearance posts across Aussie & reseller subreddits.`,
    },
  ];
}

export function parseScoutScanModelOutput(
  rawText: string | undefined | null,
  fetchedAtIso: string,
  budget: number,
  targetState: string
): {
  summary: string;
  deals: LiveAustralianDeal[];
  leads: MarketplaceBoloLead[];
} {
  if (!rawText || typeof rawText !== 'string') {
    return { summary: '', deals: [], leads: [] };
  }

  let parsed: any = null;
  const trimmed = rawText.trim();
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      try {
        parsed = JSON.parse(fenced[1].trim());
      } catch {
        // ignore
      }
    }
    if (!parsed) {
      const start = trimmed.indexOf('{');
      const end = trimmed.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try {
          parsed = JSON.parse(trimmed.slice(start, end + 1));
        } catch {
          // ignore
        }
      }
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { summary: '', deals: [], leads: [] };
  }

  const summary = typeof parsed.summary === 'string' ? parsed.summary.trim() : '';
  const rawLeads: any[] = Array.isArray(parsed.leads)
    ? parsed.leads
    : Array.isArray(parsed.deals)
    ? parsed.deals
    : [];

  const deals: LiveAustralianDeal[] = [];
  const leads: MarketplaceBoloLead[] = [];

  for (let i = 0; i < rawLeads.length; i++) {
    const item = rawLeads[i];
    const title = typeof item?.title === 'string' ? item.title.trim() : '';
    const buyUrl = sanitizeExternalHttpUrl(item?.buyUrl || item?.url);
    if (!title || !buyUrl) continue;

    const priceAud =
      typeof item.buyPriceAud === 'number' && Number.isFinite(item.buyPriceAud) && item.buyPriceAud > 0
        ? Number(item.buyPriceAud.toFixed(2))
        : extractPrimaryAudPrice(title);
    const estResaleAud =
      typeof item.estResaleAud === 'number' && Number.isFinite(item.estResaleAud) && item.estResaleAud > 0
        ? Number(item.estResaleAud.toFixed(2))
        : null;
    const rawRrp =
      typeof item.rrpAud === 'number' && Number.isFinite(item.rrpAud) && item.rrpAud > 0
        ? Number(item.rrpAud.toFixed(2))
        : estResaleAud
        ? Number((estResaleAud / 0.85).toFixed(2))
        : null;

    const sourceBadge =
      typeof item.sourceBadge === 'string' && item.sourceBadge.trim()
        ? item.sourceBadge.trim()
        : extractDomainFromUrl(buyUrl);
    const rawPlatform = String(item.sourcePlatform || '').toLowerCase();
    const sourcePlatform: ScoutSourcePlatform =
      rawPlatform === 'reddit' || buyUrl.includes('reddit.com')
        ? 'reddit'
        : 'marketplace';

    const sellCompUrl =
      sanitizeExternalHttpUrl(item.sellCompUrl) || buildEbayAuSoldCompUrl(title);
    const snippet =
      typeof item.notes === 'string' && item.notes.trim()
        ? item.notes.trim().slice(0, 220)
        : `Scouted on ${sourceBadge}`;

    const dealId = `scout_${Math.abs(hashStringLocal(`${buyUrl}_${i}`))}`;
    const deal: LiveAustralianDeal = {
      id: dealId,
      title,
      merchantName: sourceBadge,
      merchantDomain: extractDomainFromUrl(buyUrl),
      sourcePlatform,
      sourceBadge,
      leadKind: rawRrp && priceAud ? 'DEAL_2X' : 'OPPORTUNITY_LEAD',
      buyUrl,
      sourceDealUrl: buyUrl,
      sellCompUrl,
      priceAud,
      rrpAud: rawRrp,
      deliveryInfo:
        typeof item.location === 'string' && item.location.trim()
          ? item.location.trim()
          : `${targetState} / AU Online`,
      stateTags: [targetState],
      category: typeof item.category === 'string' ? item.category : 'Marketplace Scout',
      snippet,
      postedAt: fetchedAtIso,
      fetchedAt: fetchedAtIso,
      votesPos: 15,
      votesNeg: 0,
      commentCount: 0,
      isExpired: false,
      isUpcoming: false,
      isPhysicalProduct: true,
      vicEligible: true,
      fitsBudget: priceAud !== null && priceAud <= budget,
    };

    deal.evaluation = evaluateDealForDoubling(deal);
    deals.push(deal);

    leads.push({
      id: `lead_${dealId}`,
      title,
      sourceBadge,
      sourcePlatform,
      buyUrl,
      discussionUrl: buyUrl,
      sellCompUrl,
      priceAud,
      rrpAud: rawRrp,
      score: 15,
      commentCount: 0,
      postedAt: fetchedAtIso,
      snippet,
      signalReason: deal.evaluation.passed
        ? `Scout Verified ${deal.evaluation.bestNetMultiple?.toFixed(2) ?? '2.0'}x net spread`
        : snippet,
      category: deal.category,
      locationTag: deal.deliveryInfo,
    });
  }

  return { summary, deals, leads };
}

function hashStringLocal(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return hash;
}
