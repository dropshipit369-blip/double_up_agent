import React, { useState, useEffect, useCallback } from 'react';
import {
  APIProvider,
  Map,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MapPin, Search, Navigation, ExternalLink, RefreshCw, Store } from 'lucide-react';
import { soundEngine } from '../services/soundEngine';
import {
  AUSTRALIAN_CITY_PRESETS,
  UserLocationProfile,
  resolveDefaultLocationFromTimezone,
  findNearestAustralianCity,
} from '../services/locationService';

const MAPS_API_KEY =
  (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY ||
  (import.meta as any).env?.GOOGLE_MAPS_API_KEY ||
  '';

interface DiscoveredPlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

interface GroundedMapPlace {
  title: string;
  uri: string;
  placeId?: string;
  reviewSnippets?: string[];
}

interface PlacesSearchLayerProps {
  searchQuery: string;
  center: { lat: number; lng: number };
  locationLabel: string;
  places: DiscoveredPlace[];
  selectedPlace: DiscoveredPlace | null;
  onSelectPlace: (p: DiscoveredPlace | null) => void;
  onPlacesFound: (list: DiscoveredPlace[]) => void;
  searchTrigger: number;
}

const PlacesSearchLayer: React.FC<PlacesSearchLayerProps> = ({
  searchQuery,
  center,
  locationLabel,
  places,
  selectedPlace,
  onSelectPlace,
  onPlacesFound,
  searchTrigger,
}) => {
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  useEffect(() => {
    if (!placesLib || !map || !searchQuery.trim()) return;

    let cancelled = false;
    const runPlacesNewSearch = async () => {
      try {
        const PlaceClass = (placesLib as any).Place;
        if (!PlaceClass || typeof PlaceClass.searchByText !== 'function') {
          return;
        }
        const localizedQuery = searchQuery.toLowerCase().includes('australia')
          ? searchQuery
          : `${searchQuery} near ${locationLabel}`;
        const request = {
          textQuery: localizedQuery,
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'googleMapsURI'],
          locationBias: {
            center,
            radius: 25000,
          },
          maxResultCount: 10,
        };
        const { places: results } = await PlaceClass.searchByText(request);
        if (cancelled) return;
        const mapped: DiscoveredPlace[] = (results || [])
          .filter((p: any) => p.location)
          .map((p: any, idx: number) => {
            const latVal = typeof p.location.lat === 'function' ? p.location.lat() : p.location.lat;
            const lngVal = typeof p.location.lng === 'function' ? p.location.lng() : p.location.lng;
            return {
              id: p.id || `place_${idx}`,
              name: p.displayName || 'Sourcing Location',
              address: p.formattedAddress || '',
              lat: Number(latVal),
              lng: Number(lngVal),
              rating: typeof p.rating === 'number' ? p.rating : undefined,
              userRatingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : undefined,
              googleMapsUri: p.googleMapsURI || undefined,
            };
          });

        onPlacesFound(mapped);
        if (mapped.length > 0 && map) {
          map.panTo({ lat: mapped[0].lat, lng: mapped[0].lng });
        } else if (map) {
          map.panTo(center);
        }
      } catch (err: any) {
        const msg = String(err?.message || err || '');
        if (
          msg.includes('429') ||
          msg.includes('RESOURCE_EXHAUSTED') ||
          msg.includes('OVER_QUERY_LIMIT') ||
          msg.includes('Quota')
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      }
    };

    runPlacesNewSearch();
    return () => {
      cancelled = true;
    };
  }, [placesLib, map, searchQuery, searchTrigger, center, locationLabel, onPlacesFound]);

  return (
    <>
      {places.map((item) => (
        <AdvancedMarker
          key={item.id}
          position={{ lat: item.lat, lng: item.lng }}
          title={item.name}
          onClick={() => onSelectPlace(item)}
        >
          <Pin
            background="#B8F25A"
            borderColor="#0A0C10"
            glyphColor="#0A0C10"
            scale={1.1}
          />
        </AdvancedMarker>
      ))}

      {selectedPlace && (
        <InfoWindow
          position={{ lat: selectedPlace.lat, lng: selectedPlace.lng }}
          onCloseClick={() => onSelectPlace(null)}
          maxWidth={260}
        >
          <div className="text-[#F3F5F8] p-1 space-y-1">
            <div className="font-bold text-xs">{selectedPlace.name}</div>
            {selectedPlace.address && (
              <div className="text-[11px] text-[#9AA5B8]">{selectedPlace.address}</div>
            )}
            {selectedPlace.rating && (
              <div className="text-[11px] font-mono text-[#F0B45A]">
                ★ {selectedPlace.rating.toFixed(1)}{' '}
                {selectedPlace.userRatingCount ? `(${selectedPlace.userRatingCount} reviews)` : ''}
              </div>
            )}
            {selectedPlace.googleMapsUri && (
              <a
                href={selectedPlace.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7EB4FF] underline pt-1"
              >
                Open in Google Maps <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </InfoWindow>
      )}
    </>
  );
};

interface WholesaleMapLocatorProps {
  activeLocation?: UserLocationProfile;
  onSelectLocationProfile?: (loc: UserLocationProfile) => void;
}

export const WholesaleMapLocator: React.FC<WholesaleMapLocatorProps> = ({
  activeLocation,
  onSelectLocationProfile,
}) => {
  const initialLoc = activeLocation || resolveDefaultLocationFromTimezone();
  const [currentLoc, setCurrentLoc] = useState<UserLocationProfile>(initialLoc);
  const [searchQuery, setSearchQuery] = useState<string>(
    'liquidation warehouse Savers Cash Converters clearance outlet'
  );
  const [center, setCenter] = useState<{ lat: number; lng: number }>({
    lat: initialLoc.lat,
    lng: initialLoc.lng,
  });
  const [places, setPlaces] = useState<DiscoveredPlace[]>([]);
  const [selectedPlace, setSelectedPlace] = useState<DiscoveredPlace | null>(null);
  const [searchTrigger, setSearchTrigger] = useState<number>(1);
  const [gpsStatus, setGpsStatus] = useState<string>('Melbourne VIC');

  useEffect(() => {
    if (activeLocation) {
      setCurrentLoc(activeLocation);
      setCenter({ lat: activeLocation.lat, lng: activeLocation.lng });
      setSearchTrigger((t) => t + 1);
    }
  }, [activeLocation]);

  const [groundingSummary, setGroundingSummary] = useState<string>('');
  const [groundedPlaces, setGroundedPlaces] = useState<GroundedMapPlace[]>([]);
  const [groundingError, setGroundingError] = useState<string | null>(null);
  const [isGroundingLoading, setIsGroundingLoading] = useState<boolean>(false);

  const runGeminiMapsGrounding = useCallback(
    async (queryToRun: string, coords: { lat: number; lng: number }, locLabel: string) => {
      setIsGroundingLoading(true);
      setGroundingError(null);
      try {
        const res = await fetch('/api/maps/grounding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: `${queryToRun} in ${locLabel}`,
            location: locLabel,
            latitude: coords.lat,
            longitude: coords.lng,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.status === 429) {
          setGroundingError(
            data?.error ||
              'Gemini API quota limit reached (429). Wait a moment to retry, or select a billing-enabled API key in Settings > Secrets. Live Google Map places remain active below.'
          );
          return;
        }
        if (!res.ok) {
          setGroundingError(
            data?.error || 'Maps Grounding requires a valid server-side Gemini API key.'
          );
          return;
        }
        setGroundingSummary(data.summary || '');
        setGroundedPlaces(Array.isArray(data.places) ? data.places : []);
      } catch {
        setGroundingError('Unable to reach the Maps Grounding service right now.');
      } finally {
        setIsGroundingLoading(false);
      }
    },
    []
  );

  const handleUseMyLocation = () => {
    soundEngine.playMechanicalClick();
    setGpsStatus('Locating...');
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const matchedProfile = findNearestAustralianCity(
            pos.coords.latitude,
            pos.coords.longitude
          );
          setCurrentLoc(matchedProfile);
          if (onSelectLocationProfile) {
            onSelectLocationProfile(matchedProfile);
          }
          const nextCoords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          setCenter(nextCoords);
          setGpsStatus(`${matchedProfile.city}, ${matchedProfile.state}`);
          setGroundingError(null);
          setSearchTrigger((t) => t + 1);
        },
        () => {
          setGpsStatus(`${currentLoc.city}, ${currentLoc.state}`);
        }
      );
    }
  };

  const handleSelectCityPreset = (preset: UserLocationProfile) => {
    soundEngine.playMechanicalClick();
    setCurrentLoc(preset);
    if (onSelectLocationProfile) {
      onSelectLocationProfile(preset);
    }
    const nextCoords = { lat: preset.lat, lng: preset.lng };
    setCenter(nextCoords);
    setGpsStatus(`${preset.city}, ${preset.state}`);
    setGroundingError(null);
    setSearchTrigger((t) => t + 1);
  };

  const quickCategories = [
    {
      label: 'Dandenong & Laverton Liquidation (Grays / Pickles / Slattery)',
      q: 'Grays Pickles Slattery Auctions liquidation clearance warehouse',
    },
    {
      label: 'Savers, Salvos, Vinnies & Cash Converters',
      q: 'Savers Cash Converters Salvos Vinnies op shop',
    },
    {
      label: 'DFO South Wharf / Moorabbin / Essendon & Retail Clearance',
      q: 'DFO JB Hi-Fi Officeworks Kmart Big W clearance outlet',
    },
    {
      label: 'Bunnings & Total Tools Trade Clearance',
      q: 'Bunnings Warehouse Total Tools trade clearance',
    },
    {
      label: 'AusPost & Sendle Parcel Drop-Offs',
      q: 'Australia Post post office parcel locker',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-[#353F54]">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#9AA5B8] flex items-center gap-2">
            <span>SUPPLIER DIRECTORY</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#B8F25A] font-semibold">
              {currentLoc.city.toUpperCase()}, {currentLoc.state}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#F3F5F8] font-display tracking-tight mt-1">
            Australian Wholesalers, Liquidation Bins &amp; Clearance Outlets
          </h2>
          <p className="text-xs text-[#9AA5B8] mt-1">
            Synced to {currentLoc.label} for in-person sourcing, retail arbitrage, and AusPost dispatch.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <div className="flex items-center border border-[#232936] rounded-[6px] bg-[#141821] divide-x divide-[#232936] overflow-x-auto">
            {Object.values(AUSTRALIAN_CITY_PRESETS).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectCityPreset(preset)}
                className={`px-2.5 py-1.5 text-[11px] font-mono cursor-pointer transition-colors ${
                  currentLoc.id === preset.id
                    ? 'bg-[#B8F25A] text-[#0A0C10] font-semibold'
                    : 'text-[#9AA5B8] hover:bg-[#0F1218] hover:text-[#F3F5F8]'
                }`}
              >
                {preset.city}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleUseMyLocation}
            className="manifest-btn-secondary px-3 py-1.5 text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5 text-[#B8F25A]" />
            <span>{gpsStatus === 'Locating...' ? 'Locating...' : 'Use GPS'}</span>
          </button>
        </div>
      </div>

      {/* Unified Search Bar & Category Filters */}
      <div className="manifest-sheet p-4 space-y-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            soundEngine.playMechanicalClick();
            setSearchTrigger((t) => t + 1);
            runGeminiMapsGrounding(searchQuery, center, currentLoc.label);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7C879B] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search wholesalers, liquidation bins, JB Hi-Fi/Officeworks clearance in ${currentLoc.city}...`}
              className="w-full bg-[#0F1218] border border-[#232936] focus:border-[#353F54] focus:bg-[#141821] rounded-[6px] pl-9 pr-3 py-2 text-xs sm:text-sm text-[#F3F5F8] placeholder:text-[#7C879B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isGroundingLoading}
            className="manifest-btn-primary px-4 py-2 text-xs font-mono flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            {isGroundingLoading ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Search className="w-3.5 h-3.5" />
            )}
            <span>Scan {currentLoc.city} Suppliers</span>
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="font-mono uppercase text-[#7C879B]">Quick presets:</span>
          {quickCategories.map((cat) => (
            <button
              key={cat.label}
              type="button"
              onClick={() => {
                soundEngine.playMechanicalClick();
                setSearchQuery(cat.q);
                setSearchTrigger((t) => t + 1);
                runGeminiMapsGrounding(cat.q, center, currentLoc.label);
              }}
              className="px-2.5 py-1 rounded-[4px] bg-[#0F1218] hover:bg-[#EEF2F6] border border-[#232936] text-[#F3F5F8] font-medium transition-colors cursor-pointer"
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Interactive Google Map (7 Cols) + Grounded Sourcing Dossier (5 Cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 manifest-sheet overflow-hidden">
          <div className="h-[420px] w-full relative">
            {MAPS_API_KEY ? (
              <APIProvider apiKey={MAPS_API_KEY}>
                <Map
                  mapId="DEMO_MAP_ID"
                  defaultCenter={center}
                  defaultZoom={11}
                  gestureHandling="greedy"
                  internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                  style={{ width: '100%', height: '100%' }}
                >
                  <PlacesSearchLayer
                    searchQuery={searchQuery}
                    center={center}
                    locationLabel={currentLoc.label}
                    places={places}
                    selectedPlace={selectedPlace}
                    onSelectPlace={setSelectedPlace}
                    onPlacesFound={setPlaces}
                    searchTrigger={searchTrigger}
                  />
                </Map>
              </APIProvider>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2 bg-[#0F1218]">
                <Store className="w-7 h-7 text-[#9AA5B8]" />
                <div className="text-sm font-bold text-[#F3F5F8]">
                  Australian Wholesale &amp; Clearance Map ({currentLoc.label})
                </div>
                <p className="text-xs text-[#9AA5B8] max-w-md">
                  Click &ldquo;Scan {currentLoc.city} Suppliers&rdquo; to retrieve verified local liquidators, retail clearance centers, and Google Maps links.
                </p>
              </div>
            )}
          </div>

          {places.length > 0 && (
            <div className="p-3 bg-[#0F1218] border-t border-[#232936] flex items-center gap-2 overflow-x-auto">
              {places.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlace(p)}
                  className="px-3 py-1.5 rounded-[5px] bg-[#141821] hover:bg-[#0A0C10] border border-[#232936] text-left shrink-0 max-w-[210px] cursor-pointer"
                >
                  <div className="text-xs font-semibold text-[#F3F5F8] truncate">{p.name}</div>
                  <div className="text-[10px] text-[#9AA5B8] truncate">{p.address}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Maps Grounding Intelligence & Verified Map Links */}
        <div className="lg:col-span-5 manifest-sheet p-4 space-y-4 max-h-[480px] overflow-y-auto">
          <div className="flex items-center justify-between gap-2 border-b border-[#232936] pb-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-[#F3F5F8]">
              <MapPin className="w-3.5 h-3.5 text-[#B8F25A]" />
              <span>AU Maps Grounding</span>
            </div>
            <span className="text-[10px] font-mono text-[#B8F25A] font-semibold">
              {currentLoc.city.toUpperCase()}, {currentLoc.state}
            </span>
          </div>

          {isGroundingLoading ? (
            <div className="py-10 text-center space-y-2">
              <RefreshCw className="w-5 h-5 text-[#B8F25A] animate-spin mx-auto" />
              <p className="text-xs text-[#9AA5B8] font-mono">
                Querying Google Maps Grounding for suppliers in {currentLoc.label}...
              </p>
            </div>
          ) : (
            <>
              {groundingError && (
                <div className="p-3.5 rounded-[6px] bg-[#F0B45A]/10 border border-[#F0B45A]/30 text-xs text-[#F0B45A] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Maps Grounding Quota Notice</span>
                    <button
                      type="button"
                      onClick={() => runGeminiMapsGrounding(searchQuery, center, currentLoc.label)}
                      className="px-2 py-0.5 rounded-[4px] bg-[#141821] border border-[#F0B45A]/50 text-[11px] font-mono font-semibold text-[#F0B45A] hover:bg-[#F0B45A]/15 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                  <p className="leading-relaxed text-[#E3C89A]">{groundingError}</p>
                </div>
              )}

              {groundingSummary && (
                <div className="text-xs text-[#F3F5F8] leading-relaxed whitespace-pre-line bg-[#0F1218] p-3.5 rounded-[6px] border border-[#232936]">
                  {groundingSummary}
                </div>
              )}

              {groundedPlaces.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#9AA5B8] font-semibold">
                    Verified Grounding Places ({groundedPlaces.length})
                  </div>
                  {groundedPlaces.map((gp, index) => (
                    <div
                      key={`${gp.uri}_${index}`}
                      className="p-3 rounded-[6px] bg-[#141821] border border-[#232936] space-y-1.5"
                    >
                      <a
                        href={gp.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-semibold text-[#7EB4FF] hover:underline flex items-center gap-1"
                      >
                        <span>{gp.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                      {gp.reviewSnippets && gp.reviewSnippets.length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-[#232936]">
                          {gp.reviewSnippets.slice(0, 2).map((snip, sIdx) => (
                            <p
                              key={sIdx}
                              className="text-[11px] text-[#9AA5B8] italic"
                            >
                              &ldquo;{snip}&rdquo;
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {groundedPlaces.length === 0 && places.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#9AA5B8] font-semibold">
                    Live Google Maps Places in {currentLoc.city} ({places.length})
                  </div>
                  {places.map((p) => (
                    <div
                      key={p.id}
                      onClick={() => setSelectedPlace(p)}
                      className="p-3 rounded-[6px] bg-[#141821] hover:bg-[#0F1218] border border-[#232936] space-y-1 cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F3F5F8]">{p.name}</span>
                        {p.rating && (
                          <span className="text-[11px] font-mono text-[#F0B45A] shrink-0">
                            ★ {p.rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      {p.address && (
                        <div className="text-[11px] text-[#9AA5B8]">{p.address}</div>
                      )}
                      {p.googleMapsUri && (
                        <a
                          href={p.googleMapsUri}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7EB4FF] hover:underline pt-0.5"
                        >
                          <span>Open in Google Maps</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!groundingError && !groundingSummary && groundedPlaces.length === 0 && places.length === 0 && (
                <div className="py-8 text-center space-y-3">
                  <p className="text-xs text-[#9AA5B8]">
                    Select a category preset or click &ldquo;Scan {currentLoc.city} Suppliers&rdquo; to load live Australian wholesale &amp; liquidation locations.
                  </p>
                  <button
                    type="button"
                    onClick={() => runGeminiMapsGrounding(searchQuery, center, currentLoc.label)}
                    className="manifest-btn-ink px-3.5 py-2 text-xs font-mono cursor-pointer"
                  >
                    Run {currentLoc.city} Grounding Scan
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
