import { AgentDef, ChallengeLadderStep, Opportunity, RiskScore, ExecutionPlan, ChronicleContent, FlipLogEntry } from '../types';

export const AGENTS_TEAM: AgentDef[] = [
  {
    id: 'strategist',
    name: 'Strategist',
    role: 'Australian Arbitrage Director & Deal Allocator',
    model: 'hermes-3-llama-3.1-405b',
    hermesModel: 'nousresearch/hermes-3-llama-3.1-405b',
    hermesLoop: 'ReAct Autonomous Cycle',
    badge: 'DIRECTOR',
    color: 'from-amber-500 to-orange-600',
    summary: 'Directs the 10-double Australian reselling challenge. Allocates capital across local wholesale lots, retail clearance deals (JB Hi-Fi, Officeworks, Kmart, Big W, Bunnings), and fast-moving eBay.com.au / Amazon.com.au flips.',
    soulExcerpt: 'Sharp, decisive, margin-obsessed. "Buy at $3.50 clearance at Officeworks or Kmart AU, sell at $24.99 on eBay.com.au. Know your Australia Post satchel rates before you buy."',
    allowedTools: ['read_file', 'write_file', 'query_sqlite_state', 'dispatch_subagent', 'create_checkpoint'],
    deniedTools: ['browser_automation', 'canvas_ui', 'cron_daemon']
  },
  {
    id: 'scout',
    name: 'Scout',
    role: 'AU Wholesale & Clearance Deal Hunter',
    model: 'hermes-3-llama-3.1-70b',
    hermesModel: 'nousresearch/hermes-3-llama-3.1-70b',
    hermesLoop: 'Web Retrieval & Price Comp Synthesis',
    badge: 'DEAL HUNTER',
    color: 'from-emerald-500 to-teal-600',
    summary: 'Scans live Melbourne & Australian retail clearance, Grays Dandenong South / Pickles Sunshine / Slattery Altona liquidation lots, Savers & return bin stores, OzBargain markdowns, and eBay.com.au sold comps for 2x–4x net profit product flips.',
    soulExcerpt: 'Relentless local deal hunter. Compares buy cost against real eBay.com.au Sold listings and Amazon.com.au Keepa velocity.',
    allowedTools: ['web_search', 'web_scrape', 'filter_evidence', 'write_scout_memo'],
    deniedTools: ['file_edit', 'browser_exec', 'cron_daemon']
  },
  {
    id: 'analyst',
    name: 'Analyst',
    role: 'Fee, AusPost Shipping & Sell-Through Auditor',
    model: 'hermes-3-llama-3.1-70b',
    hermesModel: 'nousresearch/hermes-3-llama-3.1-70b',
    hermesLoop: 'Read-Only Margin & Fee Evaluation',
    badge: 'AUDITOR',
    color: 'from-blue-500 to-indigo-600',
    summary: 'Audits every product deal for eBay.com.au 13.4% fees, Amazon.com.au FBA/FBM referral fees, Australia Post Pre-Paid Satchel / Sendle shipping costs, and 24-hour sell-through rate.',
    soulExcerpt: 'Brutally honest on net margins. Never ignores Australia Post weight brackets, return rates, or marketplace fees.',
    allowedTools: ['score_risk_matrix', 'verify_downside_cap', 'enforce_ethics_gate'],
    deniedTools: ['file_write', 'file_edit', 'exec_command', 'cron_daemon']
  },
  {
    id: 'chronicle',
    name: 'Chronicle',
    role: 'Listing Copywriter & Flip Chronicler',
    model: 'hermes-3-llama-3.1-8b',
    hermesModel: 'nousresearch/hermes-3-llama-3.1-8b',
    hermesLoop: 'Multi-Marketplace Listing Generation',
    badge: 'LISTER',
    color: 'from-purple-500 to-pink-600',
    summary: 'Writes high-ranking 80-character eBay.com.au SEO titles, Amazon.com.au bullet points, Gumtree/FB Marketplace AU copy, and daily flip scoreboards.',
    soulExcerpt: 'Writes keyword-packed eBay AU and Amazon AU titles that rank at the top of search and convert Aussie shoppers into instant buyers.',
    allowedTools: ['format_tiktok_script', 'generate_x_thread', 'build_ascii_scoreboard'],
    deniedTools: ['file_edit', 'exec_command', 'cron_daemon']
  }
];

export const LADDER_STEPS: ChallengeLadderStep[] = [
  { flip: 0, day: 0, startBalance: 10, targetBalance: 10, zone: 'Seed Bankroll', description: '$10 AUD starting cash for Flip #1' },
  { flip: 1, day: 1, startBalance: 10, targetBalance: 20, zone: 'Pocket Tech & Spare Parts', description: 'Officeworks $4.50 SD cards, Breville 58mm parts & Tapo smart plugs' },
  { flip: 2, day: 2, startBalance: 20, targetBalance: 40, zone: 'Switch Games & LEGO Flips', description: 'Cash Converters Switch cartridges, Kmart retired LEGO & Dyson heads' },
  { flip: 3, day: 3, startBalance: 40, targetBalance: 80, zone: 'Tool Batteries & Peripherals', description: 'Makita 18V battery splits, Grays.com Logitech mice & Yeti drinkware' },
  { flip: 4, day: 4, startBalance: 80, targetBalance: 160, zone: 'Combo Kit Splits & ANC Audio', description: 'Bunnings Ryobi 18V kit breakdowns, Sony XM4 open-box & Dell docks' },
  { flip: 5, day: 5, startBalance: 160, targetBalance: 320, zone: 'Espresso & Camera Arbitrage', description: 'Breville BES870 seal-swap flips, ThinkPad lease lots & Canon lenses' },
  { flip: 6, day: 6, startBalance: 320, targetBalance: 640, zone: 'Milwaukee Splits & DJ Gear', description: 'Milwaukee M18 FUEL 5-way kit splits, Pioneer DJ & Garmin cycling tech' },
  { flip: 7, day: 7, startBalance: 640, targetBalance: 1280, zone: 'Half-Pallets & Network Racks', description: 'Grays.com Ninja/DeLonghi half-pallets, Ubiquiti UniFi & Sidchrome chests' },
  { flip: 8, day: 8, startBalance: 1280, targetBalance: 2560, zone: 'MacBook Fleets & Café Gear', description: 'Ex-corporate MacBook Air M1/M2 lots, Mazzer grinders & Autel OBD2' },
  { flip: 9, day: 9, startBalance: 2560, targetBalance: 5120, zone: 'Survey Lasers & Studio Assets', description: 'Leica civil laser kits, commercial Pilates reformers & Allen-Bradley PLCs' },
  { flip: 10, day: 10, startBalance: 5120, targetBalance: 10240, zone: 'Fleet Takeout & Pro Cinema', description: '10-unit MacBook/Dell 4K office buyouts, Sony FX6 rigs & 12V LiFePO4 pallets' }
];

export const FLIP1_OPPORTUNITIES: Opportunity[] = [
  {
    id: 1,
    title: 'Officeworks / JB Hi-Fi Melbourne $4.50 Yellow-Sticker SD Card & GaN Charger Flip → eBay.com.au',
    category: 'AU Retail Clearance to eBay.com.au',
    exactProductSku: 'SanDisk Extreme 64GB microSDXC (SDSQXAA-064G) or Anker 30W Nano II USB-C GaN Charger',
    realWorldTask: 'Check the clearance cage at Officeworks (Bourke St, Chadstone, Preston, or Dandenong) or JB Hi-Fi Melbourne (or order online via the link below), buy 2x sealed yellow-sticker SanDisk 64GB microSD cards or Anker 30W USB-C chargers at ~$4.50–$5.00 AUD each ($9–$10 total), photograph the sealed front/back EAN barcode on a clean desk, list on eBay.com.au at $14.95 each with Australia Post Domestic Letter w/ Tracking ($2.60), and drop into any red AusPost box in Melbourne.',
    buyUrl: 'https://www.officeworks.com.au/shop/officeworks/c/technology/clearance-technology',
    buyLinkLabel: 'Buy on Officeworks Tech Clearance VIC',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=SanDisk+Extreme+64GB+microSDXC&LH_Sold=1&LH_Complete=1',
    sellCompLabel: 'Verify eBay.com.au Sold Comps ($14.95–$19.95)',
    unitBuyPrice: 4.5,
    unitSellPrice: 14.95,
    unitsNeeded: 2,
    what: 'Buy 2 factory-sealed clearance SanDisk 64GB microSD cards or Anker 30W USB-C adapters at Officeworks / JB Hi-Fi Melbourne ($4.50–$5.00 AUD each) and flip on eBay.com.au for $14.95 each.',
    how: [
      'Open the Officeworks Tech Clearance link or check Melbourne CBD, Preston, Chadstone, or Dandenong store clearance tables for yellow-sticker memory cards & USB-C chargers under $5 AUD',
      'Verify the exact model number (e.g., SanDisk SDSQXAA-064G) against the eBay.com.au Sold Comps link ($14.95–$19.95 sold price)',
      'List on eBay.com.au as "Brand New Factory Sealed — Same-Day Melbourne AusPost Tracked Dispatch" at $14.95 Buy-It-Now',
      'Ship flat (<20mm thickness) via Australia Post Domestic Tracked Letter ($2.60) to clear $21.90+ net after fees'
    ],
    expectedReturn: '$9.00 AUD buy cost (2 units) → $29.90 gross ($21.90+ net after eBay AU fees & postage)',
    timeline: 'Same-day Melbourne pickup + 12–24h eBay.com.au sale',
    source: 'Officeworks Melbourne Clearance & eBay.com.au Sold Comps',
    whyNow: 'Blister-pack SD cards and GaN chargers weigh under 50g and ship as tracked letters (<20mm) for $2.60 anywhere in Australia from Melbourne.',
    risk: 'Keep your Officeworks/JB Hi-Fi tax invoice—unopened clearance items have 30-day store return protection.',
    capitalRequired: 9
  },
  {
    id: 2,
    title: 'Savers Footscray/Preston & Cash Converters VIC $6 Breville 58mm Portafilter Part-Out → eBay AU',
    category: 'AU Op-Shop & Cash Converters Part-Out',
    exactProductSku: 'Genuine Breville 54mm/58mm Portafilter Handle (BES870 / BES920) + Dual-Wall Filter Basket',
    realWorldTask: 'Visit Savers (Footscray, Preston, Ringwood, or Greensborough) or Cash Converters Melbourne (or browse Cash Converters Webshop via the link below), buy an incomplete/faulty Breville espresso unit or loose accessory tray for $6–$9 AUD, wash the genuine stainless 54mm/58mm portafilter handle and filter baskets in warm soapy water, and list them separately on eBay.com.au for $26.95 + $8.50 AusPost Small Satchel.',
    buyUrl: 'https://www.cashconverters.com.au/search-results?Sort=PriceAsc&query=breville%20coffee',
    buyLinkLabel: 'Browse Cash Converters VIC ($6–$10 Breville)',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=Breville+BES870+Portafilter+Genuine&LH_Sold=1&LH_Complete=1',
    sellCompLabel: 'Verify eBay.com.au Sold Comps ($24–$38)',
    unitBuyPrice: 8.0,
    unitSellPrice: 26.95,
    unitsNeeded: 1,
    what: 'Buy 1 loose Breville 54mm/58mm portafilter or incomplete Breville espresso machine at Savers Melbourne / Cash Converters VIC for $8 AUD and sell the genuine OEM portafilter + basket on eBay.com.au for $26.95+.',
    how: [
      'Check Savers Footscray/Preston/Ringwood kitchenware aisles or Cash Converters Webshop (sorted lowest price first) for a $6–$10 Breville espresso accessory set',
      'Verify the lug width (54mm for BES870 Barista Express or 58mm for BES920 Dual Boiler) stamped on the basket',
      'Polish the stainless steel spout and photograph against a plain benchtop',
      'List on eBay.com.au with exact model compatibility ("Genuine Breville BES870 54mm Portafilter + 2-Cup Basket — Melbourne Stock") at $26.95'
    ],
    expectedReturn: '$8.00 AUD buy cost → $26.95–$35.00 gross ($22.50+ net on 1–2 part sales)',
    timeline: '1 hour Melbourne op-shop run + 12–24h eBay.com.au sale',
    source: 'Savers Melbourne / Cash Converters VIC & eBay.com.au Sold Parts',
    whyNow: 'Melbourne’s massive home-espresso market floods Savers and Salvos with spare Breville parts; genuine replacement portafilters retail for $59+ and sell within hours at $26.95.',
    risk: 'Only buy genuine Breville-stamped stainless steel parts (avoid plastic third-party knockoffs).',
    capitalRequired: 8
  },
  {
    id: 3,
    title: 'Dandenong/Preston Return Bins & OzBargain $3.00 TP-Link Tapo Smart Plug 3-Unit Flip → eBay.com.au',
    category: 'AU Wholesale Liquidation to Amazon/eBay',
    exactProductSku: 'TP-Link Tapo P100 / P110 Mini Smart Wi-Fi Plug (AU 3-Pin SAA Approved)',
    realWorldTask: 'Check the OzBargain / Amazon AU deal link below or hit Melbourne’s Dandenong, Preston, or Hoppers Crossing clearance/return bin outlets on $3 restock day, buy 3x boxed AU-plug TP-Link Tapo P100/P110 Smart Plugs at ~$3.00–$3.30 each ($9–$10 total), and list them individually on eBay.com.au at $11.95 each with Australia Post Small Satchel shipping.',
    buyUrl: 'https://www.ozbargain.com.au/product/tp-link-tapo-p110',
    buyLinkLabel: 'Open OzBargain / Amazon AU Tapo Deals',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=TP-Link+Tapo+P110+AU+Smart+Plug&LH_Sold=1&LH_Complete=1',
    sellCompLabel: 'Verify eBay.com.au Sold Comps ($11.95–$15.95)',
    unitBuyPrice: 3.2,
    unitSellPrice: 11.95,
    unitsNeeded: 3,
    what: 'Acquire 3 boxed Australian-pin TP-Link Tapo P100/P110 Smart Wi-Fi Plugs at ~$3.20/unit from Melbourne clearance bins or OzBargain markdowns and sell individually on eBay.com.au for $11.95 each.',
    how: [
      'Source 3 individual boxed Tapo P100/P110 AU smart plugs from Melbourne liquidation outlets or OzBargain multi-pack splits',
      'Confirm Australian RCM regulatory tick mark on the plug housing',
      'List on eBay.com.au as single units ($11.95) or a 3-pack ($31.95) with 1-business-day Melbourne dispatch',
      'Dispatch in an Australia Post Small Pre-Paid Satchel (<500g)'
    ],
    expectedReturn: '$9.60 AUD spend (3 units) → $35.85 gross ($23.40+ net after fees)',
    timeline: '12–24 hours',
    source: 'Melbourne Return Bins / OzBargain & eBay.com.au Sold Comps',
    whyNow: 'Energy-monitoring AU smart plugs are a top-selling daily staple on eBay.com.au.',
    risk: 'Verify Australian 3-pin plug type (Type I) before purchasing.',
    capitalRequired: 10
  },
  {
    id: 4,
    title: 'Big W / Kmart Melbourne $3.00 Clearance Hot Wheels Premium / LEGO Polybag 3-Pack → eBay AU',
    category: 'AU Wholesaler Case-Lot Split',
    exactProductSku: 'Hot Wheels Premium Car Culture / Boulevard (Real Riders Metal/Metal) or LEGO Star Wars Polybag 3-Pack',
    realWorldTask: 'Check the toy clearance end-caps at Big W (QV Melbourne, Highpoint, Doncaster, Southland) or Kmart Campbellfield/Chadstone (or open the Big W Clearance link below), buy 3x discounted Hot Wheels Premium JDM diecast cars or LEGO Star Wars/Technic polybags at $3.00–$3.50 each, bundle them as a collector 3-pack lot on eBay.com.au for $28.50, and ship in a rigid small cardboard box via Australia Post.',
    buyUrl: 'https://www.bigw.com.au/toys/clearance-toys/c/6825101',
    buyLinkLabel: 'Open Big W Toy Clearance VIC',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=Hot+Wheels+Premium+Boulevard+Lot&LH_Sold=1&LH_Complete=1',
    sellCompLabel: 'Verify eBay.com.au Sold Comps ($25–$35 Lot)',
    unitBuyPrice: 3.25,
    unitSellPrice: 9.5,
    unitsNeeded: 3,
    what: 'Buy 3 clearance Hot Wheels Premium (Real Riders) cars or LEGO polybags at Big W / Kmart Melbourne ($3.25 each) and sell as a 3-unit collector lot on eBay.com.au for $28.50.',
    how: [
      'Inspect the diecast & LEGO clearance end-cap at Big W QV, Highpoint, Southland, or Kmart Melbourne for uncreased blister cards',
      'Prioritize Japanese JDM castings (Nissan Skyline, Toyota Supra, Mazda RX-7) or licensed Star Wars LEGO polybags',
      'Photograph all 3 items together with close-ups of card corners',
      'List as an instant 3-pack collector bundle on eBay.com.au at $28.50 Buy-It-Now'
    ],
    expectedReturn: '$9.75 AUD spend → $28.50 gross ($21.50+ net after fees)',
    timeline: '18–24 hours',
    source: 'Big W / Kmart Melbourne Clearance & eBay.com.au Collector Comps',
    whyNow: 'Australian diecast and LEGO collectors pay 3x retail clearance price to avoid hunting store-to-store across metro Melbourne.',
    risk: 'Only buy pristine, unbent blister cards with intact seals.',
    capitalRequired: 10
  },
  {
    id: 5,
    title: 'Untested Cracked-Screen Smartphone Gamble (iCloud/FRP Lock Risk — REJECT)',
    category: 'Unmanifested Salvage Lot',
    exactProductSku: 'Untested "No Power / Cracked Screen" Smartphone (Unknown IMEI / Activation Lock)',
    realWorldTask: 'DO NOT EXECUTE: Buying an untested $10 broken phone on Facebook Marketplace Melbourne without verifying IMEI or iCloud lock status almost always results in a permanently locked brick.',
    buyUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=untested+faulty+phone+for+parts',
    buyLinkLabel: 'Inspect Faulty Phone Listings (Warning)',
    sellCompUrl: 'https://www.ebay.com.au/sch/i.html?_nkw=icloud+locked+for+parts&LH_Sold=1&LH_Complete=1',
    sellCompLabel: 'Check Salvage Comps ($0–$8)',
    unitBuyPrice: 10.0,
    unitSellPrice: 5.0,
    unitsNeeded: 1,
    what: 'Spend entire $10 bankroll on an untested cracked-screen phone with unknown iCloud/Google activation lock.',
    how: [
      'Buy untested broken phone with no charger',
      'Discover activation lock or dead motherboard upon charging'
    ],
    expectedReturn: '$10 → $0–$5 (High Loss Probability)',
    timeline: '5–7 days wasted',
    source: 'Unverified Salvage Listings',
    whyNow: 'Common beginner trap.',
    risk: 'REJECTED BY ANALYST: High probability of total bankroll loss.',
    capitalRequired: 10
  }
];

export const FLIP1_SCORES: RiskScore[] = [
  { oppId: 1, doublePct: 82, speed: 85, lossRisk: 6, effort: 'L', ethics: 'OK', verdict: 'GO', rationale: 'Factory-sealed Officeworks/JB Hi-Fi Melbourne clearance with 30-day tax-invoice return protection and $2.60 AusPost Tracked Letter shipping.' },
  { oppId: 2, doublePct: 86, speed: 88, lossRisk: 8, effort: 'M', ethics: 'OK', verdict: 'GO', rationale: 'Highest single-item profit in Melbourne: $8 genuine Breville 54mm/58mm portafilters from Savers or Cash Converters VIC routinely sell for $26.95–$35.00 on eBay.com.au within 24 hours.' },
  { oppId: 3, doublePct: 79, speed: 82, lossRisk: 9, effort: 'L', ethics: 'OK', verdict: 'GO', rationale: 'Boxed AU-pin TP-Link Tapo smart plugs from Dandenong/Preston clearance bins or OzBargain have fast daily eBay.com.au turnover.' },
  { oppId: 4, doublePct: 75, speed: 76, lossRisk: 10, effort: 'L', ethics: 'OK', verdict: 'GO', rationale: 'Big W / Kmart Melbourne clearance JDM Hot Wheels Premium & LEGO polybags have strong Australian collector demand.' },
  { oppId: 5, doublePct: 18, speed: 15, lossRisk: 88, effort: 'H', ethics: 'FLAG', verdict: 'NO', rationale: 'Never buy untested/activation-locked phones; 85%+ chance of unrecoverable hardware lock.' }
];

export const FLIP1_PLAN: ExecutionPlan = {
  selectedOppId: 2,
  rationale: 'Source a $6–$8 genuine Breville 54mm/58mm portafilter at Savers Melbourne (Footscray/Preston/Ringwood) or Cash Converters VIC, or 2x sealed Officeworks Melbourne clearance tech items, after verifying eBay.com.au Sold comps to turn $10 into $22+ net after fees.',
  steps: [
    { id: 1, title: 'Scan Melbourne Deals & Verify eBay.com.au Comps', time: '20 min', details: 'Check live Melbourne clearance/wholesale deals and calculate net profit after 13.4% marketplace fees and Australia Post shipping.', done: true },
    { id: 2, title: 'Locate Local Melbourne Wholesaler / Savers / Clearance Store', time: '30 min', details: 'Use the Google Maps Supplier Locator to find the nearest Melbourne liquidation warehouse (Dandenong South / Laverton North), Savers, Officeworks/JB Hi-Fi clearance aisle, or Cash Converters VIC.', done: false },
    { id: 3, title: 'Generate eBay.com.au & Amazon AU Listings', time: '20 min', details: 'Create 80-character SEO eBay.com.au titles, Amazon.com.au FBM bullet points, EAN/UPC specs, and competitive Buy-It-Now pricing.', done: false },
    { id: 4, title: 'Prep Inventory & Australia Post / Sendle Labels', time: '15 min', details: 'Verify barcode/condition, weigh package for Australia Post Pre-Paid Small Satchel (<500g) or Tracked Letter, and publish listings live from Melbourne.', done: false },
    { id: 5, title: 'Log Verified eBay AU / Amazon AU Sales', time: 'Active tracking', details: 'Confirm sales proceeds ($21.00+ AUD gross) to lock in the 2x flip and advance to Flip #2.', done: false }
  ],
  exitCriteria: 'Verified Australian product sales ($21+ AUD gross) = Flip #1 Doubled. If Savers/Cash Converters stock is thin, pivot immediately to Play #1 (Officeworks / JB Hi-Fi Melbourne Clearance with receipt safety).',
  fallbackPlay: 'Play #1: Officeworks / JB Hi-Fi / Kmart / Big W Melbourne Clearance Electronics (100% Australian tax-invoice return protection if unsold).',
  contentHook: 'Flip #1 ($10 → $20+ AUD in Melbourne): Sourcing underpriced Melbourne Savers, clearance & liquidation stock and flipping on eBay.com.au.'
};

export const FLIP1_CHRONICLE: ChronicleContent = {
  tiktok: {
    hook: 'Starting with $10 AUD cash in Melbourne and flipping discounted Savers, clearance & wholesale finds on eBay.com.au and Amazon AU until we hit $10,240.',
    setup: 'Flip #1: We scanned live eBay.com.au sold comps and Melbourne clearance/op-shop stock to find items selling for 3x–4x their buy cost.',
    reveal: 'Picked up a genuine Breville 54mm portafilter & clearance tech in Melbourne for $8 AUD. Listed on eBay.com.au with fast Australia Post dispatch.',
    result: 'Cleared $22+ net after eBay AU fees — Flip #1 doubled.',
    cta: 'Follow for Flip #2 where we roll $20 into Nintendo Switch & Kmart Melbourne LEGO flips.',
    onScreenText: 'FLIP #1 / $10 → $21+ AUD / MELBOURNE EBAY ARBITRAGE'
  },
  xStandalone: `Flip #1 of turning $10 into $10,240 in Melbourne flipping Savers, clearance & wholesale products on eBay.com.au and Amazon.com.au.

Buy cost: $8.00 AUD local Melbourne buy
Listed on eBay.com.au: $26.95 + AusPost Satchel
Target: Clear $21+ net after 13.4% fees.

Real Melbourne physical product arbitrage. Every buy & sale logged.`,
  xThreadReply: `Flip #1: $10 → $20+ AUD (Melbourne, VIC)
Play: Savers / Cash Converters VIC & Officeworks Clearance Flip → eBay.com.au
Status: LISTED — tracking live marketplace sales
Why this play: 300% margin on lightweight items with verified daily eBay.com.au sold comps.`,
  scoreboard: `MELBOURNE PRODUCT ARBITRAGE TRACKER — Flip 1/10
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Start:    $10.00 AUD
Current:  $10.00 AUD
Target:   $10,240.00 AUD
Flips:    0/10 complete
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Flip #1: Melbourne Savers / Clearance → eBay.com.au
Target:   $21.00+ gross proceeds
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
  hashtags: ['#MelbourneReseller', '#eBayAustralia', '#AmazonAU', '#AussieSideHustle', '#RetailArbitrageAU']
};

export const INITIAL_FLIP_LOG: FlipLogEntry[] = [
  {
    flipNumber: 1,
    day: 1,
    balanceBefore: 10,
    balanceAfter: null,
    targetBalance: 20,
    playTitle: 'Melbourne Savers / Cash Converters VIC & Clearance Flip → eBay.com.au',
    playCategory: 'AU Op-Shop & Cash Converters Part-Out',
    result: 'PENDING',
    timeTakenHours: 2.0,
    contentPosted: true,
    notes: 'Sourced locally in Melbourne, VIC after confirming 75%+ eBay.com.au sell-through rate.',
    fullPlan: 'Listed on eBay.com.au & Amazon.com.au FBM with Australia Post Pre-Paid Satchel / Sendle VIC pickup.',
    hermesStateHash: 'hms_ckpt_9a8f27e4b109_f1'
  }
];

export const CATEGORIES_LIST = [
  { id: 1, name: 'Melbourne Retail Clearance to eBay.com.au', desc: 'JB Hi-Fi, Officeworks, Kmart, Big W, Target & Bunnings Melbourne clearance flipped on eBay.com.au' },
  { id: 2, name: 'Grays Dandenong & Laverton Liquidation Lots', desc: 'Manifested Melbourne auction lots at Grays Dandenong South/Laverton, Pickles Sunshine/Tullamarine & Slattery Altona' },
  { id: 3, name: 'AU Wholesaler Case-Lot Split', desc: 'Buying master packs from Melbourne/AU wholesalers and selling individual units on eBay.com.au / Amazon AU' },
  { id: 4, name: 'DFO Melbourne & OzBargain Price Arbitrage', desc: 'DFO South Wharf/Moorabbin/Essendon markdowns, Catch/Kogan bulk deals & OzBargain flash sales' },
  { id: 5, name: 'Savers Melbourne & Cash Converters VIC Part-Out', desc: 'Parting out Breville espresso machines, Dyson vacuums, and electronics from Savers Footscray/Preston/Ringwood & Cash Converters' },
  { id: 6, name: 'VIC Gov & Corporate Surplus Flips', desc: 'Ex-lease ThinkPads, Dell docks, Ubiquiti racks & sealed Brother/HP toner from Melbourne office closures' },
  { id: 7, name: 'Chemist Warehouse & CPG Multipacks', desc: 'Discontinued skincare, beauty, and Australian wellness items sold in 2- and 3-packs on eBay/Amazon AU' },
  { id: 8, name: 'Bunnings / Total Tools VIC Combo Kit Splits', desc: 'Buying Makita, DeWalt, Milwaukee, or Ryobi combo kits in Melbourne and splitting skins, batteries & chargers' },
  { id: 9, name: 'Dandenong South / Laverton North Pallet Buyouts', desc: 'Local Melbourne warehouse pickup to avoid pallet freight and cherry-pick top SKUs for eBay.com.au' },
  { id: 10, name: 'Australian Distributor Brand Closeouts', desc: 'Direct ABN wholesale closeouts with GST tax invoices for ungated Amazon.com.au FBA/FBM selling' }
];
