import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowDownUp,
  Bell,
  Clock,
  Compass,
  LocateFixed,
  MapPin,
  Music,
  Search,
  Sparkles,
  Tag,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {AlertsDrawer} from './components/AlertsDrawer';
import {DealCard} from './components/DealCard';
import {OfflineIndicator, PWAInstallButton} from './components/PWAInstallButton';
import {
  ALL_BRANDS,
  DEFAULT_USER_LOCATION,
  OFFERS,
  PRESET_ZONES,
  STORES,
} from './data/storesAndOffers';
import {
  AlertPreferences,
  BrandName,
  Offer,
  SortMode,
  Store,
  UrgencyTier,
  UserCoordinates,
} from './types/deals';
import {ambientPlayer} from './utils/ambientAudio';
import {
  formatCountdownCatalan,
  formatDistanceCatalan,
  getUrgencyTier,
  haversineDistanceKm,
} from './utils/geoAndTime';

const STORAGE_SAVED_KEY = 'ritmesport_saved_offers_v1';
const STORAGE_PREFS_KEY = 'ritmesport_alert_prefs_v1';
const STORAGE_LOC_KEY = 'ritmesport_location_v1';

const DEFAULT_PREFS: AlertPreferences = {
  browserNotificationsEnabled: false,
  onlyUrgentUnderHours: 24,
  favoriteBrands: [],
  preferMusicStores: true,
  maxDistanceKm: 5,
};

export default function App() {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [sortMode, setSortMode] = useState<SortMode>('urgency');
  const [selectedBrand, setSelectedBrand] = useState<BrandName | 'ALL'>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyTier | 'all'>('all');
  const [onlyMusicStores, setOnlyMusicStores] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedStoreId, setSelectedStoreId] = useState<string>(STORES[0].id);
  const [playingStoreId, setPlayingStoreId] = useState<string | null>(null);
  const [isAlertsOpen, setIsAlertsOpen] = useState<boolean>(false);
  const [dismissedUrgentNotice, setDismissedUrgentNotice] = useState<boolean>(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const [userLocation, setUserLocation] = useState<UserCoordinates>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_LOC_KEY);
      if (raw) return JSON.parse(raw) as UserCoordinates;
    } catch {
      // ignore storage read error
    }
    return DEFAULT_USER_LOCATION;
  });

  const [savedOfferIds, setSavedOfferIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_KEY);
      if (raw) return JSON.parse(raw) as string[];
    } catch {
      // ignore
    }
    return ['offer-1', 'offer-2'];
  });

  const [alertPrefs, setAlertPrefs] = useState<AlertPreferences>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      if (raw) return JSON.parse(raw) as AlertPreferences;
    } catch {
      // ignore
    }
    return DEFAULT_PREFS;
  });

  const storesSectionRef = useRef<HTMLElement | null>(null);
  const dealsSectionRef = useRef<HTMLElement | null>(null);
  const brandsSectionRef = useRef<HTMLDivElement | null>(null);

  // Live 1-second tick for real-time countdowns
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => ambientPlayer.stop();
  }, []);

  // Persist user preferences & saved deals
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedOfferIds));
    } catch {
      // ignore
    }
  }, [savedOfferIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(alertPrefs));
    } catch {
      // ignore
    }
  }, [alertPrefs]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LOC_KEY, JSON.stringify(userLocation));
    } catch {
      // ignore
    }
  }, [userLocation]);

  const storeById = useMemo(() => {
    const map = new Map<string, Store>();
    STORES.forEach((s) => map.set(s.id, s));
    return map;
  }, []);

  const enrichedOffers = useMemo(() => {
    return OFFERS.map((offer) => {
      const store = storeById.get(offer.storeId) ?? STORES[0];
      const distanceKm = haversineDistanceKm(
        userLocation.lat,
        userLocation.lng,
        store.lat,
        store.lng
      );
      const tier = getUrgencyTier(offer.expiresAtMs, nowMs);
      return {offer, store, distanceKm, tier};
    });
  }, [storeById, userLocation, nowMs]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = enrichedOffers.filter(({offer, store, tier}) => {
      if (selectedBrand !== 'ALL' && offer.brand !== selectedBrand) return false;
      if (urgencyFilter !== 'all' && tier !== urgencyFilter) return false;
      if (onlyMusicStores && !store.hasBackgroundMusic) return false;
      if (q.length > 0) {
        const hay =
          `${offer.brand} ${offer.title} ${offer.subtitle} ${offer.category} ${store.name} ${store.neighborhood} ${store.musicGenre}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'urgency') {
        return a.offer.expiresAtMs - b.offer.expiresAtMs;
      }
      if (sortMode === 'proximity') {
        return a.distanceKm - b.distanceKm;
      }
      if (sortMode === 'brand') {
        const cmp = a.offer.brand.localeCompare(b.offer.brand, 'ca');
        return cmp !== 0 ? cmp : a.offer.expiresAtMs - b.offer.expiresAtMs;
      }
      // sortMode === 'music'
      if (a.store.hasBackgroundMusic !== b.store.hasBackgroundMusic) {
        return a.store.hasBackgroundMusic ? -1 : 1;
      }
      return a.offer.expiresAtMs - b.offer.expiresAtMs;
    });

    return list;
  }, [
    enrichedOffers,
    selectedBrand,
    urgencyFilter,
    onlyMusicStores,
    searchQuery,
    sortMode,
  ]);

  const matchingAlertOffers = useMemo(() => {
    return enrichedOffers
      .filter(({offer, store, distanceKm}) => {
        const hoursLeft = (offer.expiresAtMs - nowMs) / (1000 * 60 * 60);
        if (hoursLeft > alertPrefs.onlyUrgentUnderHours) return false;
        if (distanceKm > alertPrefs.maxDistanceKm) return false;
        if (
          alertPrefs.favoriteBrands.length > 0 &&
          !alertPrefs.favoriteBrands.includes(offer.brand)
        ) {
          return false;
        }
        if (alertPrefs.preferMusicStores && !store.hasBackgroundMusic) {
          return false;
        }
        return true;
      })
      .sort((a, b) => a.offer.expiresAtMs - b.offer.expiresAtMs);
  }, [enrichedOffers, alertPrefs, nowMs]);

  const stats = useMemo(() => {
    const urgentCount = enrichedOffers.filter((x) => x.tier === 'urgent').length;
    const musicStoresCount = STORES.filter((s) => s.hasBackgroundMusic).length;
    const nearest = [...enrichedOffers].sort(
      (a, b) => a.distanceKm - b.distanceKm
    )[0];
    return {
      totalOffers: OFFERS.length,
      urgentCount,
      musicStoresCount,
      nearestDistance: nearest ? formatDistanceCatalan(nearest.distanceKm) : '—',
      nearestStoreName: nearest ? nearest.store.neighborhood : '',
    };
  }, [enrichedOffers]);

  const featuredUrgent = useMemo(() => {
    return [...enrichedOffers].sort(
      (a, b) => a.offer.expiresAtMs - b.offer.expiresAtMs
    )[0];
  }, [enrichedOffers]);

  const handleRequestGps = () => {
    if (!('geolocation' in navigator)) {
      setGeoStatus('Aquest navegador no permet geolocalització.');
      return;
    }
    setGeoStatus('Localitzant...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          label: 'La teva ubicació GPS',
          isGps: true,
        });
        setSortMode('proximity');
        setGeoStatus('Ubicació GPS actualitzada');
      },
      () => {
        setGeoStatus('No s’ha pogut obtenir el GPS; pots triar una zona.');
      },
      {enableHighAccuracy: true, timeout: 6000}
    );
  };

  const handleToggleSave = (offerId: string) => {
    setSavedOfferIds((prev) =>
      prev.includes(offerId)
        ? prev.filter((id) => id !== offerId)
        : [...prev, offerId]
    );
  };

  const handleToggleMusic = (store: Store) => {
    const isNowPlaying = ambientPlayer.toggleStoreMusic(
      store.id,
      store.musicMood,
      store.musicBpm ?? 110,
      () => setPlayingStoreId(null)
    );
    setPlayingStoreId(isNowPlaying ? store.id : null);
  };

  const handleSelectStore = (storeId: string) => {
    setSelectedStoreId(storeId);
    storesSectionRef.current?.scrollIntoView({behavior: 'smooth', block: 'start'});
  };

  const storesSortedByProximity = useMemo(() => {
    return [...STORES]
      .map((store) => ({
        store,
        distanceKm: haversineDistanceKm(
          userLocation.lat,
          userLocation.lng,
          store.lat,
          store.lng
        ),
        activeOffers: enrichedOffers
          .filter((item) => item.store.id === store.id)
          .sort((a, b) => a.offer.expiresAtMs - b.offer.expiresAtMs),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [userLocation, enrichedOffers]);

  const playingStore = playingStoreId ? storeById.get(playingStoreId) : null;

  // Group items clearly when sorting by urgency or brand
  const urgentItems = filteredAndSorted.filter((x) => x.tier !== 'plenty');
  const plentyItems = filteredAndSorted.filter((x) => x.tier === 'plenty');

  const brandGroups = useMemo(() => {
    if (sortMode !== 'brand') return [];
    const map = new Map<
      BrandName,
      Array<{offer: Offer; store: Store; distanceKm: number; tier: UrgencyTier}>
    >();
    filteredAndSorted.forEach((item) => {
      const arr = map.get(item.offer.brand) ?? [];
      arr.push(item);
      map.set(item.offer.brand, arr);
    });
    return Array.from(map.entries());
  }, [filteredAndSorted, sortMode]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] pb-20 md:pb-12">
      {/* Slim urgent radar alert strip */}
      {!dismissedUrgentNotice && stats.urgentCount > 0 && (
        <div className="bg-[#0F172A] text-white text-xs px-4 py-2 flex items-center justify-between gap-4">
          <div className="max-w-7xl mx-auto w-full flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setSortMode('urgency');
                setUrgencyFilter('urgent');
                dealsSectionRef.current?.scrollIntoView({behavior: 'smooth'});
              }}
              className="flex items-center gap-2 text-left hover:underline min-w-0"
            >
              <Clock className="h-3.5 w-3.5 text-red-400 shrink-0" />
              <span className="truncate">
                <strong>Avís d’última hora:</strong> {stats.urgentCount} ofertes
                esportives caduquen en menys de 6 hores a prop teu.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedUrgentNotice(true)}
              aria-label="Amagar avís"
              className="text-slate-400 hover:text-white shrink-0 p-1"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Top Bar Contract: 3 exact zones separated by gap-8 */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#inici"
            className="font-display text-2xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            RitmeSport
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Navegació principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#ofertes"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ofertes
            </a>
            <a
              href="#marques"
              onClick={() => setSortMode('brand')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Marques
            </a>
            <a
              href="#botigues"
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Botigues i adreces
            </a>
            <button
              type="button"
              onClick={() => {
                setOnlyMusicStores((v) => !v);
                dealsSectionRef.current?.scrollIntoView({behavior: 'smooth'});
              }}
              className={`hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                onlyMusicStores ? 'text-[#2563EB] font-semibold' : ''
              }`}
            >
              Amb música
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setIsAlertsOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Bell className="h-4 w-4 shrink-0" />
              <span>Avisos ({matchingAlertOffers.length})</span>
            </button>
          </div>
        </div>
      </header>

      <main id="inici" className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-12">
        {/* Hero Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div>
              <p className="text-xs font-semibold text-[#2563EB]">
                Radar d’ofertes esportives · {userLocation.label}
              </p>
              <h1 className="mt-3 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 leading-[1.04] [text-wrap:balance]">
                Totes les ofertes esportives a prop teu, ordenades per quan caduquen.
              </h1>
              <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                Troba descomptes en calçat i roba tècnica per marca i proximitat.
                Mira quines promocions acaben avui, quines encara tenen marge i
                tria botigues amb bona música de fons.
              </p>

              {/* Primary CTA row + PWA Install */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href="#ofertes"
                  onClick={() => {
                    setSortMode('urgency');
                    setUrgencyFilter('all');
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <Clock className="h-4 w-4" />
                  <span>Veure ofertes urgents</span>
                </a>
                <a
                  href="#botigues"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <MapPin className="h-4 w-4 text-slate-500" />
                  <span>Veure botigues</span>
                </a>
                <PWAInstallButton />
              </div>
            </div>

            {/* Location selector bar */}
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <Compass className="h-4 w-4 text-[#2563EB] shrink-0" />
                  <span>Punt de referència per calcular proximitat</span>
                </div>
                <button
                  type="button"
                  onClick={handleRequestGps}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] min-h-[36px]"
                >
                  <LocateFixed className="h-3.5 w-3.5" />
                  <span>Usar el meu GPS</span>
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {PRESET_ZONES.map((zone) => {
                  const active =
                    !userLocation.isGps && userLocation.label === zone.label;
                  return (
                    <button
                      key={zone.label}
                      type="button"
                      onClick={() => {
                        setUserLocation({
                          lat: zone.lat,
                          lng: zone.lng,
                          label: zone.label,
                          isGps: false,
                        });
                        setGeoStatus(null);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap min-h-[36px] ${
                        active
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {zone.label}
                    </button>
                  );
                })}
              </div>
              {geoStatus && (
                <p className="mt-2 text-xs text-slate-500">{geoStatus}</p>
              )}
            </div>
          </div>

          {/* Right Hero Media Showcase */}
          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[300px] lg:min-h-[420px]">
            <img
              src="/src/assets/images/hero_athletic_store_1797595036457.jpg"
              alt="Interior de botiga esportiva moderna amb calçat tècnic i equip de so"
              referrerPolicy="no-referrer"
              className="w-full h-full lg:h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
            {featuredUrgent && (
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-red-300">
                    Oferta més urgent ara · Caduca en{' '}
                    <span className="font-mono-num">
                      {formatCountdownCatalan(
                        featuredUrgent.offer.expiresAtMs,
                        nowMs
                      )}
                    </span>
                  </p>
                  <h2 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight">
                    {featuredUrgent.offer.title}
                  </h2>
                  <p className="mt-1 text-xs text-slate-200">
                    {featuredUrgent.store.name} · {featuredUrgent.store.address} ·{' '}
                    {formatDistanceCatalan(featuredUrgent.distanceKm)}
                    {featuredUrgent.store.hasBackgroundMusic
                      ? ` · ♪ ${featuredUrgent.store.musicGenre}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectStore(featuredUrgent.store.id)}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-bold text-slate-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <span>-{featuredUrgent.offer.discountPercent}% · Veure</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* 4-Column Summary Strip */}
        <section
          aria-label="Resum en temps real"
          className="grid grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Ofertes disponibles
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {stats.totalOffers}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              8 marques esportives actives
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Caducaran avui (&lt; 6 h)
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-red-600 tabular-nums">
              {stats.urgentCount}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Prioritat màxima d’avís
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Botigues amb música
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-[#2563EB] tabular-nums">
              {stats.musicStoresCount} / {STORES.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Amb previsualització d’àudio
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">
              Botiga més propera
            </p>
            <p className="mt-1 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {stats.nearestDistance}
            </p>
            <p className="mt-1 text-xs text-slate-500 truncate">
              {stats.nearestStoreName}
            </p>
          </div>
        </section>

        {/* Deals Catalog + Clear Filtering & Sorting Controls */}
        <section
          id="ofertes"
          ref={dealsSectionRef}
          className="space-y-6 scroll-mt-20"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
                Tauler d’ofertes esportives
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Ordena per urgència, proximitat, marca o ambient musical a la
                botiga.
              </p>
            </div>

            {/* Search & Music preference */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 sm:w-64">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cerca producte, marca o barri..."
                  aria-label="Cercar ofertes"
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none min-h-[40px]"
                />
              </div>
              <button
                type="button"
                aria-pressed={onlyMusicStores}
                onClick={() => setOnlyMusicStores((v) => !v)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap min-h-[40px] ${
                  onlyMusicStores
                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Music className="h-4 w-4 shrink-0" />
                <span>Només amb música de fons</span>
              </button>
            </div>
          </div>

          {/* Sort Modes + Urgency Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            {/* Sort Segmented Control */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 md:pb-0">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 shrink-0 mr-1">
                <ArrowDownUp className="h-3.5 w-3.5" />
                Ordenar:
              </span>
              {(
                [
                  {id: 'urgency', label: 'Més urgents primer'},
                  {id: 'proximity', label: 'Més properes'},
                  {id: 'brand', label: 'Per marques'},
                  {id: 'music', label: 'Música de fons primer'},
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSortMode(tab.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                    sortMode === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Urgency Filter Segmented Control */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/80 overflow-x-auto no-scrollbar shrink-0">
              {(
                [
                  {id: 'all', label: 'Totes'},
                  {id: 'urgent', label: 'Caducaran ja'},
                  {id: 'soon', label: 'Pròximes'},
                  {id: 'plenty', label: 'Encara tens temps'},
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setUrgencyFilter(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[34px] ${
                    urgencyFilter === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Brand Filter Strip */}
          <div
            id="marques"
            ref={brandsSectionRef}
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 scroll-mt-24"
          >
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 shrink-0 mr-1">
              <Tag className="h-3.5 w-3.5" />
              Marques:
            </span>
            <button
              type="button"
              onClick={() => setSelectedBrand('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                selectedBrand === 'ALL'
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              Totes ({OFFERS.length})
            </button>
            {ALL_BRANDS.map((brand) => {
              const count = OFFERS.filter((o) => o.brand === brand).length;
              const active = selectedBrand === brand;
              return (
                <button
                  key={brand}
                  type="button"
                  onClick={() => setSelectedBrand(brand)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                    active
                      ? 'bg-[#2563EB] border-[#2563EB] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {brand} ({count})
                </button>
              );
            })}
          </div>

          {/* Results Grid */}
          {filteredAndSorted.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <p className="text-base font-semibold text-slate-900">
                No s’han trobat ofertes amb aquests filtres.
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Prova de mostrar totes les marques o desactivar el filtre
                d’urgència.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedBrand('ALL');
                  setUrgencyFilter('all');
                  setOnlyMusicStores(false);
                  setSearchQuery('');
                }}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Restablir filtres
              </button>
            </div>
          ) : sortMode === 'urgency' && urgencyFilter === 'all' ? (
            <div className="space-y-10">
              {urgentItems.length > 0 && (
                <div>
                  <div className="flex items-baseline justify-between mb-4">
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Clock className="h-4 w-4 text-red-600" />
                      <span>Caducaran aviat · Actua avui o demà</span>
                    </h3>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {urgentItems.length} ofertes prioritàries
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {urgentItems.map(({offer, store, distanceKm}) => (
                      <DealCard
                        key={offer.id}
                        offer={offer}
                        store={store}
                        distanceKm={distanceKm}
                        nowMs={nowMs}
                        isSaved={savedOfferIds.includes(offer.id)}
                        isPlayingMusic={playingStoreId === store.id}
                        onToggleSave={handleToggleSave}
                        onToggleMusic={handleToggleMusic}
                        onSelectStore={handleSelectStore}
                      />
                    ))}
                  </div>
                </div>
              )}

              {plentyItems.length > 0 && (
                <div className="pt-4 border-t border-slate-200">
                  <div className="flex items-baseline justify-between mb-4">
                    <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-emerald-700" />
                      <span>Encara tens temps · Ofertes amb marge</span>
                    </h3>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {plentyItems.length} ofertes vigents
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {plentyItems.map(({offer, store, distanceKm}) => (
                      <DealCard
                        key={offer.id}
                        offer={offer}
                        store={store}
                        distanceKm={distanceKm}
                        nowMs={nowMs}
                        isSaved={savedOfferIds.includes(offer.id)}
                        isPlayingMusic={playingStoreId === store.id}
                        onToggleSave={handleToggleSave}
                        onToggleMusic={handleToggleMusic}
                        onSelectStore={handleSelectStore}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : sortMode === 'brand' ? (
            <div className="space-y-10">
              {brandGroups.map(([brand, items]) => (
                <div key={brand} className="space-y-4">
                  <div className="flex items-baseline justify-between border-b border-slate-200 pb-2">
                    <h3 className="font-display text-2xl font-bold text-slate-900">
                      {brand}
                    </h3>
                    <span className="text-xs font-medium text-slate-500 tabular-nums">
                      {items.length} {items.length === 1 ? 'oferta' : 'ofertes'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {items.map(({offer, store, distanceKm}) => (
                      <DealCard
                        key={offer.id}
                        offer={offer}
                        store={store}
                        distanceKm={distanceKm}
                        nowMs={nowMs}
                        isSaved={savedOfferIds.includes(offer.id)}
                        isPlayingMusic={playingStoreId === store.id}
                        onToggleSave={handleToggleSave}
                        onToggleMusic={handleToggleMusic}
                        onSelectStore={handleSelectStore}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAndSorted.map(({offer, store, distanceKm}) => (
                <DealCard
                  key={offer.id}
                  offer={offer}
                  store={store}
                  distanceKm={distanceKm}
                  nowMs={nowMs}
                  isSaved={savedOfferIds.includes(offer.id)}
                  isPlayingMusic={playingStoreId === store.id}
                  onToggleSave={handleToggleSave}
                  onToggleMusic={handleToggleMusic}
                  onSelectStore={handleSelectStore}
                />
              ))}
            </div>
          )}
        </section>

        {/* Written Store Locations & Ambient Music Directory */}
        <section
          id="botigues"
          ref={storesSectionRef}
          className="space-y-6 pt-4 border-t border-slate-200 scroll-mt-20"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
                Botigues i ubicacions per escrit
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Adreça exacta, distància des de {userLocation.label}, horari
                d’obertura i música ambiental de cada botiga.
              </p>
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {storesSortedByProximity.length} botigues ordenades per proximitat
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {storesSortedByProximity.map(
              ({store, distanceKm, activeOffers}) => {
                const isSelected = store.id === selectedStoreId;
                const isPlaying = playingStoreId === store.id;
                return (
                  <article
                    key={store.id}
                    className={`rounded-2xl border bg-white p-6 transition-colors ${
                      isSelected
                        ? 'border-[#2563EB] ring-1 ring-[#2563EB]'
                        : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          {store.neighborhood}{' '}
                          <span aria-hidden="true">·</span>{' '}
                          <span className="font-mono-num font-semibold text-slate-900">
                            {formatDistanceCatalan(distanceKm)}
                          </span>
                        </p>
                        <h3 className="mt-1 text-lg font-bold text-slate-900">
                          {store.name}
                        </h3>
                      </div>
                      <span className="text-xs font-medium text-slate-500 shrink-0 tabular-nums">
                        Fins a les {store.openUntil} h
                      </span>
                    </div>

                    <div className="mt-3 space-y-1.5 text-sm text-slate-600 border-b border-slate-100 pb-4">
                      <p className="flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                        <span>{store.address}</span>
                      </p>
                      <p className="text-xs text-slate-500 pl-6">
                        Marques: {store.brandFocus.join(', ')} · Tel.{' '}
                        <span className="font-mono-num">{store.phone}</span>
                      </p>
                    </div>

                    <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200/80 p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {store.hasBackgroundMusic ? (
                          <Music className="h-4 w-4 text-[#2563EB] shrink-0" />
                        ) : (
                          <VolumeX className="h-4 w-4 text-slate-400 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {store.hasBackgroundMusic
                              ? `Música de fons · ${store.musicLevel}`
                              : 'Sense música ambiental'}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {store.musicGenre}
                          </p>
                        </div>
                      </div>
                      {store.hasBackgroundMusic && (
                        <button
                          type="button"
                          onClick={() => handleToggleMusic(store)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
                            isPlaying
                              ? 'bg-[#2563EB] text-white'
                              : 'bg-white border border-slate-300 text-slate-800 hover:bg-slate-100'
                          }`}
                        >
                          <Volume2 className="h-3.5 w-3.5" />
                          <span>{isPlaying ? 'Aturar' : 'Escoltar'}</span>
                        </button>
                      )}
                    </div>

                    <div className="mt-4">
                      <p className="text-xs font-semibold text-slate-500">
                        Ofertes actives a la botiga ({activeOffers.length})
                      </p>
                      <div className="mt-2 divide-y divide-slate-100">
                        {activeOffers.map(({offer, tier}) => (
                          <div
                            key={offer.id}
                            className="py-2 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                {offer.title}
                              </p>
                              <p
                                className={`tabular-nums font-medium ${
                                  tier === 'urgent'
                                    ? 'text-red-600'
                                    : tier === 'soon'
                                    ? 'text-amber-700'
                                    : 'text-emerald-700'
                                }`}
                              >
                                {formatCountdownCatalan(offer.expiresAtMs, nowMs)}
                              </p>
                            </div>
                            <span className="font-mono-num font-bold text-slate-900 shrink-0">
                              {offer.offerPrice} € (-{offer.discountPercent}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </article>
                );
              }
            )}
          </div>
        </section>
      </main>

      {/* Clean Quiet Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 mt-14 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
        <p>
          RitmeSport · Aplicació web progressiva d’ofertes esportives i ambient
          de botiga.
        </p>
        <div className="flex items-center gap-5">
          <button
            type="button"
            onClick={() => setIsAlertsOpen(true)}
            className="hover:text-slate-900 font-medium"
          >
            Preferències d’avisos
          </button>
          <a href="#ofertes" className="hover:text-slate-900 font-medium">
            Tornar dalt
          </a>
        </div>
      </footer>

      {/* Active Audio Bar (only shown while playing store music preview) */}
      {playingStore && (
        <div className="fixed bottom-16 md:bottom-5 right-4 z-40 rounded-xl bg-slate-900 text-white px-4 py-2.5 shadow-xl border border-slate-700 flex items-center gap-3 max-w-xs">
          <Volume2 className="h-4 w-4 text-[#60A5FA] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate">{playingStore.name}</p>
            <p className="text-[11px] text-slate-300 truncate">
              {playingStore.musicGenre}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              ambientPlayer.stop();
              setPlayingStoreId(null);
            }}
            className="rounded-md bg-slate-800 px-2.5 py-1 text-xs font-semibold hover:bg-slate-700 shrink-0"
          >
            Aturar
          </button>
        </div>
      )}

      {/* Mobile Bottom Thumb-Zone Navigation Bar (<= 56px height) */}
      <nav
        aria-label="Navegació mòbil"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <a
          href="#ofertes"
          onClick={() => setSortMode('urgency')}
          className="flex flex-col items-center justify-center h-full text-slate-700 hover:text-[#2563EB]"
        >
          <Clock className="h-5 w-5" />
          <span className="text-[10px] font-semibold mt-0.5">Urgents</span>
        </a>
        <a
          href="#marques"
          onClick={() => setSortMode('brand')}
          className="flex flex-col items-center justify-center h-full text-slate-700 hover:text-[#2563EB]"
        >
          <Tag className="h-5 w-5" />
          <span className="text-[10px] font-semibold mt-0.5">Marques</span>
        </a>
        <a
          href="#botigues"
          className="flex flex-col items-center justify-center h-full text-slate-700 hover:text-[#2563EB]"
        >
          <MapPin className="h-5 w-5" />
          <span className="text-[10px] font-semibold mt-0.5">Botigues</span>
        </a>
        <button
          type="button"
          onClick={() => setIsAlertsOpen(true)}
          className="flex flex-col items-center justify-center h-full text-slate-700 hover:text-[#2563EB]"
        >
          <Bell className="h-5 w-5" />
          <span className="text-[10px] font-semibold mt-0.5">
            Avisos ({matchingAlertOffers.length})
          </span>
        </button>
      </nav>

      <AlertsDrawer
        isOpen={isAlertsOpen}
        onClose={() => setIsAlertsOpen(false)}
        preferences={alertPrefs}
        onUpdatePreferences={setAlertPrefs}
        matchingOffers={matchingAlertOffers}
        nowMs={nowMs}
        onSelectStore={handleSelectStore}
      />

      <OfflineIndicator />
    </div>
  );
}
