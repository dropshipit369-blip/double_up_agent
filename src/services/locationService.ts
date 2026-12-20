export interface UserLocationProfile {
  id: string;
  label: string;
  city: string;
  state: string;
  country: string;
  countryCode: string;
  currency: string;
  lat: number;
  lng: number;
  ebayDomain: string;
  amazonDomain: string;
  localClassifieds: string;
  shippingCarrier: string;
  retailers: string[];
  wholesalers: string[];
}

export const AUSTRALIAN_CITY_PRESETS: Record<string, UserLocationProfile> = {
  melbourne: {
    id: 'melbourne',
    label: 'Melbourne, VIC, Australia',
    city: 'Melbourne',
    state: 'VIC',
    country: 'Australia',
    countryCode: 'AU',
    currency: 'AUD',
    lat: -37.8136,
    lng: 144.9631,
    ebayDomain: 'ebay.com.au',
    amazonDomain: 'amazon.com.au',
    localClassifieds: 'Facebook Marketplace Melbourne & Gumtree VIC',
    shippingCarrier: 'Australia Post Pre-Paid Satchel / Sendle VIC',
    retailers: [
      'JB Hi-Fi',
      'Officeworks',
      'Kmart AU',
      'Big W',
      'Bunnings',
      'Target AU',
      'DFO South Wharf / Moorabbin / Essendon',
      'Scorptec / PC Case Gear VIC',
    ],
    wholesalers: [
      'Grays.com Dandenong South & Laverton North',
      'Pickles Auctions Sunshine / Tullamarine',
      'Slattery Auctions Altona',
      'Savers Footscray / Preston / Ringwood',
      'Melbourne Return Bin Stores (Dandenong & Hoppers Crossing)',
      'Cash Converters VIC',
    ],
  },
  sydney: {
    id: 'sydney',
    label: 'Sydney, NSW, Australia',
    city: 'Sydney',
    state: 'NSW',
    country: 'Australia',
    countryCode: 'AU',
    currency: 'AUD',
    lat: -33.8688,
    lng: 151.2093,
    ebayDomain: 'ebay.com.au',
    amazonDomain: 'amazon.com.au',
    localClassifieds: 'Facebook Marketplace AU & Gumtree',
    shippingCarrier: 'Australia Post Pre-Paid Satchel / Sendle',
    retailers: ['JB Hi-Fi', 'Officeworks', 'Kmart AU', 'Big W', 'Bunnings', 'Target AU', 'Harvey Norman'],
    wholesalers: ['Grays.com Clearance Auctions', 'Allbids', 'Catch.com.au Bulk', 'Western Sydney Liquidation Outlets', 'Cash Converters'],
  },
  brisbane: {
    id: 'brisbane',
    label: 'Brisbane, QLD, Australia',
    city: 'Brisbane',
    state: 'QLD',
    country: 'Australia',
    countryCode: 'AU',
    currency: 'AUD',
    lat: -27.4705,
    lng: 153.026,
    ebayDomain: 'ebay.com.au',
    amazonDomain: 'amazon.com.au',
    localClassifieds: 'Facebook Marketplace AU & Gumtree',
    shippingCarrier: 'Australia Post Pre-Paid Satchel / Sendle',
    retailers: ['JB Hi-Fi', 'Officeworks', 'Kmart AU', 'Big W', 'Bunnings', 'Target AU'],
    wholesalers: ['Lloyds Auctions QLD', 'Grays.com Brisbane', 'QLD Liquidation Bin Outlets', 'Cash Converters'],
  },
  perth: {
    id: 'perth',
    label: 'Perth, WA, Australia',
    city: 'Perth',
    state: 'WA',
    country: 'Australia',
    countryCode: 'AU',
    currency: 'AUD',
    lat: -31.9505,
    lng: 115.8605,
    ebayDomain: 'ebay.com.au',
    amazonDomain: 'amazon.com.au',
    localClassifieds: 'Facebook Marketplace AU & Gumtree',
    shippingCarrier: 'Australia Post Pre-Paid Satchel / Sendle',
    retailers: ['JB Hi-Fi', 'Officeworks', 'Kmart AU', 'Big W', 'Bunnings', 'Target AU'],
    wholesalers: ['Ross’s Auctioneers WA', 'Grays.com WA', 'Perth Clearance & Bin Outlets', 'Cash Converters'],
  },
  adelaide: {
    id: 'adelaide',
    label: 'Adelaide, SA, Australia',
    city: 'Adelaide',
    state: 'SA',
    country: 'Australia',
    countryCode: 'AU',
    currency: 'AUD',
    lat: -34.9285,
    lng: 138.6007,
    ebayDomain: 'ebay.com.au',
    amazonDomain: 'amazon.com.au',
    localClassifieds: 'Facebook Marketplace AU & Gumtree',
    shippingCarrier: 'Australia Post Pre-Paid Satchel / Sendle',
    retailers: ['JB Hi-Fi', 'Officeworks', 'Kmart AU', 'Big W', 'Bunnings', 'Target AU'],
    wholesalers: ['Mason Gray Strange SA', 'Grays.com SA', 'Adelaide Clearance Warehouses', 'Cash Converters'],
  },
};

export function resolveDefaultLocationFromTimezone(timeZone?: string): UserLocationProfile {
  const tz =
    timeZone ||
    (typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : 'Australia/Melbourne') ||
    'Australia/Melbourne';

  const lower = tz.toLowerCase();
  if (lower.includes('sydney') || lower.includes('canberra')) {
    return AUSTRALIAN_CITY_PRESETS.sydney;
  }
  if (lower.includes('brisbane') || lower.includes('lindeman')) {
    return AUSTRALIAN_CITY_PRESETS.brisbane;
  }
  if (lower.includes('perth')) {
    return AUSTRALIAN_CITY_PRESETS.perth;
  }
  if (lower.includes('adelaide') || lower.includes('darwin')) {
    return AUSTRALIAN_CITY_PRESETS.adelaide;
  }
  return AUSTRALIAN_CITY_PRESETS.melbourne;
}

export function findNearestAustralianCity(lat: number, lng: number): UserLocationProfile {
  let closest = AUSTRALIAN_CITY_PRESETS.melbourne;
  let minDistance = Number.POSITIVE_INFINITY;

  for (const preset of Object.values(AUSTRALIAN_CITY_PRESETS)) {
    const dLat = preset.lat - lat;
    const dLng = preset.lng - lng;
    const dist = dLat * dLat + dLng * dLng;
    if (dist < minDistance) {
      minDistance = dist;
      closest = preset;
    }
  }

  return {
    ...closest,
    lat,
    lng,
    label: `${closest.city} Area (${lat.toFixed(2)}, ${lng.toFixed(2)}), Australia`,
  };
}
