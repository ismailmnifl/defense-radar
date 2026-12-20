import { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { RefreshCw, WifiOff, Briefcase } from 'lucide-react';
import type {
  ActiveTab,
  CountryDossier as CountryDossierType,
  DossierTab,
  Equipment,
  RadarItem,
} from './types/defense';
import { ALL_COUNTRIES, EQUIPMENT, RADAR_ITEMS } from './data/mockData';
import {
  loadStaticBoot,
  loadStaticCountries,
  loadStaticEquipmentIndex,
  getDataTimestamp,
  wasServedFromCache,
} from './data/staticData';
import { formatDate } from './lib/format';
import { buildHash, parseHash, sectionSlug } from './lib/routing';
import {
  readStoredJson,
  readStoredStringRecord,
  readStoredStrings,
} from './lib/storage';
import {
  computeVisitDelta,
  createVisitSnapshot,
  readVisitSnapshot,
} from './lib/delta';
import { Navbar } from './components/Navbar';
import { BootSkeleton } from './components/BootSkeleton';
import { RadarFeed } from './components/RadarFeed';
import { ArsenalCatalog } from './components/ArsenalCatalog';
import { EquipmentModal } from './components/EquipmentModal';
import { BriefingModal } from './components/BriefingModal';
import { CommandPalette } from './components/CommandPalette';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PwaUpdateToast } from './components/PwaUpdateToast';
import { DeltaFeed, type DeltaDeal } from './components/DeltaFeed';
import { MethodologyModal } from './components/MethodologyModal';
import { WorkspaceModal } from './components/WorkspaceModal';

// Heavy tabs (map libraries, big comparison views) load on demand.
const TacticalMap = lazy(() =>
  import('./components/TacticalMap').then((module) => ({
    default: module.TacticalMap,
  }))
);
const CountryDossier = lazy(() =>
  import('./components/CountryDossier').then((module) => ({
    default: module.CountryDossier,
  }))
);
const CompareView = lazy(() =>
  import('./components/CompareView').then((module) => ({
    default: module.CompareView,
  }))
);

interface ServerPayload {
  countries?: CountryDossierType[];
  equipment?: Equipment[];
  radarItems?: RadarItem[];
}

const DOSSIER_SECTIONS: DossierTab[] = [
  'All',
  'Air Force',
  'Ground Troops',
  'Navy',
  'Small Arms',
  'Ammunition',
  'In Talks',
  'Deals',
];

const readDossierSection = (hash: string): DossierTab => {
  const section = parseHash(hash).section;
  return (
    DOSSIER_SECTIONS.find(
      (candidate) => sectionSlug(candidate) === section?.toLowerCase()
    ) ?? 'All'
  );
};

function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    () => parseHash(window.location.hash).tab
  );
  const [selectedCountryId, setSelectedCountryId] = useState<string>(
    () => parseHash(window.location.hash).country ?? 'mar'
  );
  const [dossierSection, setDossierSection] = useState<DossierTab>(() =>
    readDossierSection(window.location.hash)
  );
  // The boot sequence only needs the country that was in the URL at mount.
  const bootCountryRef = useRef(selectedCountryId);
  const equipmentRequestedRef = useRef(false);

  const [bootReady, setBootReady] = useState(false);
  const [dataOrigin, setDataOrigin] = useState<'baseline' | 'static' | 'api'>(
    'baseline'
  );
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [servedFromCache, setServedFromCache] = useState(false);
  const [dataTimestamp, setDataTimestamp] = useState<string | undefined>(
    undefined
  );

  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(
    null
  );
  const [selectedBriefing, setSelectedBriefing] = useState<RadarItem | null>(
    null
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Refs let the global keyboard listener stay registered once.
  const searchOpenRef = useRef(false);

  const [countries, setCountries] =
    useState<CountryDossierType[]>(ALL_COUNTRIES);
  const [equipment, setEquipment] = useState<Equipment[]>(EQUIPMENT);
  const [radarItems, setRadarItems] = useState<RadarItem[]>(RADAR_ITEMS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncingArsenal, setIsSyncingArsenal] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('aegis-theme');
      if (saved) return saved === 'dark';
    } catch {
      // Storage unavailable: fall through to the system preference.
    }
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? true;
  });

  const [watchlist, setWatchlist] = useState<string[]>(() =>
    readStoredStrings('aegis-watchlist', ['mar', 'usa', 'pol'])
  );

  const [savedBriefings, setSavedBriefings] = useState<string[]>(() =>
    readStoredStrings('aegis-saved-briefings', ['r1'])
  );

  const [briefingNotes, setBriefingNotes] = useState<Record<string, string>>(
    () => readStoredStringRecord('aegis-briefing-notes', {})
  );
  const [isMethodologyOpen, setIsMethodologyOpen] = useState(false);
  const [isWorkspaceOpen, setIsWorkspaceOpen] = useState(false);
  const [countriesHydrated, setCountriesHydrated] = useState(false);
  const [visitDelta, setVisitDelta] = useState<{
    seenAt?: string;
    radar: RadarItem[];
    deals: DeltaDeal[];
  } | null>(null);
  const deltaComputedRef = useRef(false);
  const [deepLinkedEquipmentId, setDeepLinkedEquipmentId] = useState<
    string | undefined
  >(() => {
    const initial = parseHash(window.location.hash);
    return initial.tab === 'arsenal' ? initial.section : undefined;
  });

  const applyServerPayload = (data: ServerPayload | null | undefined) => {
    if (!data) return;
    if (Array.isArray(data.countries) && data.countries.length > 0) {
      setCountries(data.countries);
      setDataOrigin('api');
    }
    if (Array.isArray(data.equipment)) setEquipment(data.equipment);
    if (Array.isArray(data.radarItems)) setRadarItems(data.radarItems);
  };

  /** Read a JSON API response, rejecting SPA-fallback HTML served with 200. */
  const readJsonResponse = async (
    res: Response
  ): Promise<ServerPayload | null> => {
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) return null;
    try {
      return (await res.json()) as ServerPayload;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    let cancelled = false;
    const bootCountryId = bootCountryRef.current;

    const applyCountries = (incoming: CountryDossierType[]) => {
      setCountries((prev) => {
        const byId = new Map(incoming.map((country) => [country.id, country]));
        return prev.map((country) => byId.get(country.id) ?? country);
      });
    };

    (async () => {
      // Phase 1 (boot): one dossier + the small radar feed. The multi-megabyte
      // equipment catalog and the other 55 dossiers no longer block first paint.
      const boot = await loadStaticBoot(bootCountryId);
      if (cancelled) return;
      setServedFromCache(wasServedFromCache());
      setDataTimestamp(getDataTimestamp());

      const hasStatic = Boolean(
        boot.countries?.length || boot.radarItems?.length
      );
      if (boot.countries?.length) applyCountries(boot.countries);
      if (boot.radarItems?.length) setRadarItems(boot.radarItems);
      if (hasStatic) setDataOrigin('static');

      // Legacy Worker/D1 API, only when no static dataset is available.
      if (!hasStatic) {
        try {
          const res = await fetch('/api/bootstrap');
          if (res.ok) {
            const data = (await res.json()) as ServerPayload;
            if (!cancelled) applyServerPayload(data);
          }
        } catch {
          // Offline PWA fallback: keep the local baseline.
        }
      }

      if (cancelled) return;
      setBootReady(true);
      if (!hasStatic) {
        setCountriesHydrated(true);
        return;
      }

      // Phase 2 (background hydration): the remaining country dossiers. The
      // 6 MB equipment index loads only when a tab (or search) needs it.
      const remaining = await loadStaticCountries(
        boot.countries?.map((country) => country.id) ?? []
      );
      if (cancelled) return;
      if (remaining?.length) applyCountries(remaining);
      setCountriesHydrated(true);
    })();

    return () => {
      cancelled = true;
    };
    // Boot runs once; later data arrives through the background hydration above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The equipment catalog is large (~6 MB): only fetch it when a view that
  // resolves inventory or lists systems is actually opened.
  useEffect(() => {
    const needsEquipment =
      isSearchOpen ||
      activeTab === 'countries' ||
      activeTab === 'arsenal' ||
      activeTab === 'compare';
    if (
      !needsEquipment ||
      dataOrigin !== 'static' ||
      equipmentRequestedRef.current
    ) {
      return;
    }
    equipmentRequestedRef.current = true;
    loadStaticEquipmentIndex().then((catalog) => {
      if (catalog?.length) setEquipment(catalog);
      else equipmentRequestedRef.current = false;
    });
  }, [isSearchOpen, activeTab, dataOrigin]);

  // Compare this visit with the previous one (a local snapshot) once the
  // dossier list has fully hydrated.
  useEffect(() => {
    if (!bootReady || !countriesHydrated || deltaComputedRef.current) return;
    deltaComputedRef.current = true;

    const dealList = countries.flatMap((country) =>
      country.deals.map((deal) => ({
        ...deal,
        countryId: country.id,
        countryName: country.name,
      }))
    );
    const radarIds = radarItems.map((item) => item.id);
    const dealIds = dealList.map((deal) => deal.id);
    const snapshot = readVisitSnapshot(
      readStoredJson<unknown>('aegis-visit-snapshot', null)
    );

    if (snapshot) {
      const delta = computeVisitDelta(snapshot, radarIds, dealIds);
      setVisitDelta({
        seenAt: snapshot.seenAt,
        radar: delta.newRadarIds
          .map((id) => radarItems.find((item) => item.id === id))
          .filter((item): item is RadarItem => Boolean(item)),
        deals: delta.newDealIds
          .map((id) => dealList.find((deal) => deal.id === id))
          .filter((deal): deal is NonNullable<typeof deal> => Boolean(deal))
          .map((deal) => ({
            id: deal.id,
            title: deal.title,
            stage: deal.stage,
            countryId: deal.countryId,
            countryName: deal.countryName,
          })),
      });
    }

    try {
      localStorage.setItem(
        'aegis-visit-snapshot',
        JSON.stringify(createVisitSnapshot(radarIds, dealIds))
      );
    } catch {
      // Storage unavailable: the delta simply won't persist.
    }
  }, [bootReady, countriesHydrated, countries, radarItems]);

  const showSyncNotice = (message: string) => {
    setSyncNotice(message);
    window.setTimeout(() => {
      setSyncNotice((current) => (current === message ? null : current));
    }, 4000);
  };

  const handleSyncLiveNews = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      const data = await readJsonResponse(res);
      if (!data) {
        showSyncNotice('Sync API unavailable on this deployment.');
        return;
      }
      applyServerPayload(data);
      showSyncNotice('Live news synced.');
    } catch {
      showSyncNotice('Sync failed - check your connection.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSyncCountryArsenal = async (countryId: string) => {
    if (isSyncingArsenal) return;
    setIsSyncingArsenal(true);
    try {
      const res = await fetch(`/api/sync-arsenal/${countryId}`, {
        method: 'POST',
      });
      const data = await readJsonResponse(res);
      if (!data) {
        showSyncNotice('Arsenal sync API unavailable on this deployment.');
        return;
      }
      applyServerPayload(data);
      showSyncNotice('Arsenal synced.');
    } catch {
      showSyncNotice('Arsenal sync failed - check your connection.');
    } finally {
      setIsSyncingArsenal(false);
    }
  };

  // Keep the URL in sync with the active view. The first run normalizes the
  // incoming URL with replaceState so it never adds a phantom history entry.
  const isFirstRoute = useRef(true);
  useEffect(() => {
    const currentHash = window.location.hash;
    // Compare and Arsenal keep their own sub-route in the hash.
    if (
      (activeTab === 'compare' && currentHash.startsWith('#/compare')) ||
      (activeTab === 'arsenal' && currentHash.startsWith('#/arsenal'))
    ) {
      isFirstRoute.current = false;
      return;
    }
    const hash = buildHash(
      activeTab,
      selectedCountryId,
      activeTab === 'countries' ? dossierSection : undefined
    );
    if (currentHash === hash) {
      isFirstRoute.current = false;
      return;
    }
    if (isFirstRoute.current) {
      window.history.replaceState(null, '', hash);
    } else {
      window.history.pushState(null, '', hash);
    }
    isFirstRoute.current = false;
  }, [activeTab, selectedCountryId, dossierSection]);

  // Back/forward navigation (popstate) and manual hash edits (hashchange).
  useEffect(() => {
    const onRouteChange = () => {
      const route = parseHash(window.location.hash);
      setActiveTab(route.tab);
      if (route.country) setSelectedCountryId(route.country);
      if (route.tab === 'countries') {
        setDossierSection(readDossierSection(window.location.hash));
      }
      if (route.tab === 'arsenal') {
        setDeepLinkedEquipmentId(route.section);
      } else {
        setDeepLinkedEquipmentId(undefined);
      }
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  // Track connectivity so the UI can say when it shows cached data.
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDark ? '#070b12' : '#dce5f5');
  }, [isDark]);

  // Follow the OS theme until the user explicitly picks one.
  useEffect(() => {
    const hasSavedTheme = () => {
      try {
        return Boolean(localStorage.getItem('aegis-theme'));
      } catch {
        return false;
      }
    };
    if (hasSavedTheme()) return;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (event: MediaQueryListEvent) => {
      if (!hasSavedTheme()) setIsDark(event.matches);
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    try {
      localStorage.setItem('aegis-theme', next ? 'dark' : 'light');
    } catch {
      // Private mode: the theme still applies for this session.
    }
  };

  useEffect(() => {
    localStorage.setItem('aegis-watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  useEffect(() => {
    localStorage.setItem(
      'aegis-saved-briefings',
      JSON.stringify(savedBriefings)
    );
  }, [savedBriefings]);

  useEffect(() => {
    localStorage.setItem('aegis-briefing-notes', JSON.stringify(briefingNotes));
  }, [briefingNotes]);

  const openSearch = () => {
    searchOpenRef.current = true;
    setIsSearchOpen(true);
  };

  const closeSearch = () => {
    searchOpenRef.current = false;
    setIsSearchOpen(false);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (searchOpenRef.current) closeSearch();
        else openSearch();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // openSearch/closeSearch only touch refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleWatchlist = (countryId: string) => {
    setWatchlist((prev) =>
      prev.includes(countryId)
        ? prev.filter((id) => id !== countryId)
        : [...prev, countryId]
    );
  };

  const toggleSavedBriefing = (id: string) => {
    setSavedBriefings((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSelectCountry = (countryId: string) => {
    setSelectedCountryId(countryId);
    setDossierSection('All');
    setActiveTab('countries');
    scrollToTop();
  };

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  const openEquipment = (eq: Equipment, deepLink = false) => {
    setSelectedEquipment(eq);
    if (deepLink && activeTab === 'arsenal') {
      window.history.replaceState(
        null,
        '',
        buildHash('arsenal', undefined, eq.id)
      );
    }
  };

  const closeEquipment = () => {
    setSelectedEquipment(null);
    setDeepLinkedEquipmentId(undefined);
    if (
      activeTab === 'arsenal' &&
      window.location.hash.startsWith('#/arsenal/')
    ) {
      window.history.replaceState(null, '', '#/arsenal');
    }
  };

  const deepLinkedEquipment = deepLinkedEquipmentId
    ? equipment.find((eq) => eq.id === deepLinkedEquipmentId)
    : undefined;
  const equipmentToShow = selectedEquipment ?? deepLinkedEquipment ?? null;

  return (
    <div className="min-h-screen bg-spatial-canvas text-slate-900 dark:text-slate-100 sm:p-4 lg:p-6 transition-colors">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:z-[60] focus:top-3 focus:left-3 focus:px-4 focus:py-2 focus:rounded-full focus:bg-slate-900 focus:text-white focus:text-xs focus:font-semibold"
      >
        Skip to content
      </a>
      <div className="max-w-7xl mx-auto min-h-[calc(100vh-3rem)] sm:rounded-[32px] glass-shell flex flex-col overflow-hidden">
        <Navbar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            setDeepLinkedEquipmentId(undefined);
            scrollToTop();
          }}
          onOpenSearch={openSearch}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />

        {/* Data source & sync status bar */}
        <div className="px-4 sm:px-8 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <button
            type="button"
            onClick={() => setIsMethodologyOpen(true)}
            title="Sources, methodology and open data"
            className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition cursor-pointer"
          >
            <span
              className={`w-2 h-2 rounded-full ${
                !bootReady
                  ? 'bg-sky-400 animate-pulse'
                  : dataOrigin === 'baseline'
                    ? 'bg-amber-400'
                    : 'bg-emerald-500 animate-pulse'
              }`}
            />
            {!bootReady
              ? 'SYNCING INTELLIGENCE DATA...'
              : dataOrigin === 'baseline'
                ? 'OFFLINE / LOCAL BASELINE'
                : dataOrigin === 'api'
                  ? `LIVE D1 DATABASE · ${equipment.length} SYSTEMS TRACKED`
                  : `INTEL DATABASE · ${equipment.length} SYSTEMS TRACKED`}
          </button>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsWorkspaceOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/10 border border-white dark:border-white/10 text-slate-700 dark:text-slate-200 transition cursor-pointer"
            >
              <Briefcase className="w-3 h-3 text-indigo-500" />
              Workspace
            </button>
            {syncNotice && (
              <span
                aria-live="polite"
                className="text-slate-500 dark:text-slate-400"
              >
                {syncNotice}
              </span>
            )}
            {dataOrigin === 'api' && (
              <button
                onClick={handleSyncLiveNews}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/70 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/10 border border-white dark:border-white/10 text-slate-700 dark:text-slate-200 transition cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 text-indigo-500 ${
                    isSyncing ? 'animate-spin' : ''
                  }`}
                />
                <span>{isSyncing ? 'Syncing RSS...' : 'Sync Live News'}</span>
              </button>
            )}
          </div>
        </div>

        {(!isOnline || servedFromCache) && (
          <output
            aria-live="polite"
            className="mx-4 sm:mx-8 mt-2 rounded-2xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-[11px] font-mono text-amber-700 dark:text-amber-300 flex flex-wrap items-center gap-2"
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isOnline ? 'Cached data' : 'Offline'}
              {dataTimestamp ? ` from ${formatDate(dataTimestamp)}` : ''} ·
              showing the last downloaded intelligence
            </span>
          </output>
        )}

        {/* Main Content Canvas */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 w-full px-4 sm:px-8 pt-4 pb-28 md:pb-10 outline-none"
        >
          {!bootReady ? (
            <BootSkeleton />
          ) : (
            <ErrorBoundary key={activeTab}>
              <Suspense fallback={<BootSkeleton />}>
                <>
                  {activeTab === 'radar' && (
                    <div className="space-y-6">
                      {visitDelta && (
                        <DeltaFeed
                          seenAt={visitDelta.seenAt}
                          newRadar={visitDelta.radar}
                          newDeals={visitDelta.deals}
                          onOpenBriefing={setSelectedBriefing}
                          onOpenCountry={handleSelectCountry}
                          onDismiss={() => setVisitDelta(null)}
                        />
                      )}
                      <RadarFeed
                        items={radarItems}
                        countries={countries}
                        onSelectCountry={handleSelectCountry}
                        onSelectBriefing={setSelectedBriefing}
                        savedIds={savedBriefings}
                        onToggleSave={toggleSavedBriefing}
                      />
                    </div>
                  )}

                  {activeTab === 'map' && (
                    <TacticalMap
                      countries={countries}
                      radarItems={radarItems}
                      watchlist={watchlist}
                      onToggleWatchlist={toggleWatchlist}
                      onOpenDossier={handleSelectCountry}
                    />
                  )}

                  {activeTab === 'countries' && (
                    <CountryDossier
                      countries={countries}
                      selectedCountryId={selectedCountryId}
                      onSelectCountry={setSelectedCountryId}
                      equipmentList={equipment}
                      onSelectEquipment={setSelectedEquipment}
                      watchlist={watchlist}
                      onToggleWatchlist={toggleWatchlist}
                      onSyncArsenal={handleSyncCountryArsenal}
                      isSyncingArsenal={isSyncingArsenal}
                      canSyncArsenal={dataOrigin === 'api'}
                      activeTab={dossierSection}
                      onTabChange={setDossierSection}
                    />
                  )}

                  {activeTab === 'arsenal' && (
                    <ArsenalCatalog
                      equipmentList={equipment}
                      onSelectEquipment={(eq) => openEquipment(eq, true)}
                    />
                  )}

                  {activeTab === 'compare' && (
                    <CompareView
                      countries={countries}
                      equipmentList={equipment}
                      onSelectEquipment={setSelectedEquipment}
                      onSelectCountry={handleSelectCountry}
                    />
                  )}
                </>
              </Suspense>
            </ErrorBoundary>
          )}
        </main>
      </div>

      <EquipmentModal
        equipment={equipmentToShow}
        countries={countries}
        onSelectCountry={(countryId) => {
          closeEquipment();
          handleSelectCountry(countryId);
        }}
        onClose={closeEquipment}
      />

      <BriefingModal
        item={selectedBriefing}
        onClose={() => setSelectedBriefing(null)}
        onOpenCountry={handleSelectCountry}
        saved={
          selectedBriefing
            ? savedBriefings.includes(selectedBriefing.id)
            : false
        }
        onToggleSave={toggleSavedBriefing}
      />

      {isSearchOpen && (
        <CommandPalette
          countries={countries}
          equipment={equipment}
          radarItems={radarItems}
          isDark={isDark}
          onClose={closeSearch}
          onSelectCountry={handleSelectCountry}
          onSelectEquipment={setSelectedEquipment}
          onSelectBriefing={setSelectedBriefing}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            scrollToTop();
          }}
          onToggleTheme={toggleTheme}
          onOpenMethodology={() => setIsMethodologyOpen(true)}
          onOpenWorkspace={() => setIsWorkspaceOpen(true)}
        />
      )}

      {isMethodologyOpen && (
        <MethodologyModal onClose={() => setIsMethodologyOpen(false)} />
      )}

      {isWorkspaceOpen && (
        <WorkspaceModal
          countries={countries}
          radarItems={radarItems}
          watchlist={watchlist}
          savedIds={savedBriefings}
          notes={briefingNotes}
          onNoteChange={(id, note) =>
            setBriefingNotes((previous) => ({ ...previous, [id]: note }))
          }
          onOpenCountry={(countryId) => {
            setIsWorkspaceOpen(false);
            handleSelectCountry(countryId);
          }}
          onOpenBriefing={(item) => {
            setIsWorkspaceOpen(false);
            setSelectedBriefing(item);
          }}
          onClose={() => setIsWorkspaceOpen(false)}
        />
      )}

      <PwaUpdateToast />
    </div>
  );
}

export default App;
