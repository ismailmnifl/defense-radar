import {
  useState,
  useEffect,
  useRef,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Search, X, Globe, Crosshair, RefreshCw } from 'lucide-react';
import type {
  ActiveTab,
  CountryDossier as CountryDossierType,
  Equipment,
  RadarItem,
} from './types/defense';
import { ALL_COUNTRIES, EQUIPMENT, RADAR_ITEMS } from './data/mockData';
import {
  loadStaticBoot,
  loadStaticCountries,
  loadStaticEquipment,
} from './data/staticData';
import { REGISTRY_BY_ID } from './data/countryRegistry';
import { buildHash, parseHash } from './lib/routing';
import { readStoredStrings } from './lib/storage';
import { Flag } from './components/Flag';
import { Navbar } from './components/Navbar';
import { BootSkeleton } from './components/BootSkeleton';
import { RadarFeed } from './components/RadarFeed';
import { TacticalMap } from './components/TacticalMap';
import { CountryDossier } from './components/CountryDossier';
import { ArsenalCatalog } from './components/ArsenalCatalog';
import { CompareView } from './components/CompareView';
import { EquipmentModal } from './components/EquipmentModal';

interface ServerPayload {
  countries?: CountryDossierType[];
  equipment?: Equipment[];
  radarItems?: RadarItem[];
}

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(
    () => parseHash(window.location.hash).tab
  );
  const [selectedCountryId, setSelectedCountryId] = useState<string>(
    () => parseHash(window.location.hash).country ?? 'mar'
  );
  // The boot sequence only needs the country that was in the URL at mount.
  const bootCountryRef = useRef(selectedCountryId);

  const [bootReady, setBootReady] = useState(false);
  const [dataOrigin, setDataOrigin] = useState<
    'baseline' | 'static' | 'api'
  >('baseline');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(
    null
  );
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  // Refs let the global keyboard listener stay registered once.
  const searchOpenRef = useRef(false);
  const searchDialogRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [countries, setCountries] = useState<CountryDossierType[]>(ALL_COUNTRIES);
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
  const readJsonResponse = async (res: Response): Promise<ServerPayload | null> => {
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
      if (!hasStatic) return;

      // Phase 2 (background hydration): equipment first (dossiers need it to
      // render their inventory), then the remaining country files.
      const fullEquipment = await loadStaticEquipment();
      if (cancelled) return;
      if (fullEquipment?.length) setEquipment(fullEquipment);

      const remaining = await loadStaticCountries(
        boot.countries?.map((country) => country.id) ?? []
      );
      if (cancelled) return;
      if (remaining?.length) applyCountries(remaining);
    })();

    return () => {
      cancelled = true;
    };
    // Boot runs once; later data arrives through the background hydration above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    const hash = buildHash(activeTab, selectedCountryId);
    if (window.location.hash === hash) {
      isFirstRoute.current = false;
      return;
    }
    if (isFirstRoute.current) {
      window.history.replaceState(null, '', hash);
    } else {
      window.history.pushState(null, '', hash);
    }
    isFirstRoute.current = false;
  }, [activeTab, selectedCountryId]);

  // Back/forward navigation (popstate) and manual hash edits (hashchange).
  useEffect(() => {
    const onRouteChange = () => {
      const route = parseHash(window.location.hash);
      setActiveTab(route.tab);
      if (route.country) setSelectedCountryId(route.country);
    };
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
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
    localStorage.setItem('aegis-saved-briefings', JSON.stringify(savedBriefings));
  }, [savedBriefings]);

  const openSearch = () => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    searchOpenRef.current = true;
    setIsSearchOpen(true);
  };

  const closeSearch = () => {
    searchOpenRef.current = false;
    setIsSearchOpen(false);
    setSearchQuery('');
    restoreFocusRef.current?.focus();
    restoreFocusRef.current = null;
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (searchOpenRef.current) closeSearch();
        else openSearch();
      }
      if (event.key === 'Escape') {
        // Only close the top-most layer.
        if (searchOpenRef.current) closeSearch();
        else setSelectedEquipment(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // openSearch/closeSearch only touch refs and stable setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchDialogKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== 'Tab') return;
    const container = searchDialogRef.current;
    if (!container) return;
    const focusable = Array.from(
      container.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      )
    ).filter((element) => !element.hasAttribute('disabled'));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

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
    setActiveTab('countries');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const matchedCountries = countries.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const matchedEquipment = equipment
    .filter(
      (eq) =>
        eq.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        eq.manufacturer.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      const ra = (a.ratings.overall > 0 ? 20 : 0) + (a.imageUrl ? 5 : 0);
      const rb = (b.ratings.overall > 0 ? 20 : 0) + (b.imageUrl ? 5 : 0);
      return rb - ra;
    });

  return (
    <div className="min-h-screen bg-spatial-canvas text-slate-900 dark:text-slate-100 sm:p-4 lg:p-6 transition-colors">
      <div className="max-w-7xl mx-auto min-h-[calc(100vh-3rem)] sm:rounded-[32px] glass-shell flex flex-col overflow-hidden">
        <Navbar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenSearch={openSearch}
          isDark={isDark}
          onToggleTheme={toggleTheme}
        />

        {/* Data source & sync status bar */}
        <div className="px-4 sm:px-8 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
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
          </span>

          <div className="flex items-center gap-2.5">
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

        {/* Main Content Canvas */}
        <main className="flex-1 w-full px-4 sm:px-8 pt-4 pb-28 md:pb-10">
          {!bootReady ? (
            <BootSkeleton />
          ) : (
            <>
              {activeTab === 'radar' && (
                <RadarFeed
                  items={radarItems}
                  countries={countries}
                  onSelectCountry={handleSelectCountry}
                  savedIds={savedBriefings}
                  onToggleSave={toggleSavedBriefing}
                />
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
                />
              )}

              {activeTab === 'arsenal' && (
                <ArsenalCatalog
                  equipmentList={equipment}
                  onSelectEquipment={setSelectedEquipment}
                />
              )}

              {activeTab === 'compare' && (
                <CompareView
                  countries={countries}
                  equipmentList={equipment}
                  onSelectEquipment={setSelectedEquipment}
                />
              )}
            </>
          )}
        </main>
      </div>

      <EquipmentModal
        equipment={selectedEquipment}
        countries={countries}
        onSelectCountry={(countryId) => {
          setSelectedEquipment(null);
          handleSelectCountry(countryId);
        }}
        onClose={() => setSelectedEquipment(null)}
      />

      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/50 backdrop-blur-md px-4"
          onClick={closeSearch}
        >
          <div
            ref={searchDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Search countries and equipment"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleSearchDialogKeyDown}
            className="w-full max-w-lg rounded-3xl glass-shell shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-white/10">
              <Search className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Jump to a country, fighter jet, tank, or manufacturer..."
                className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
              />
              <button
                onClick={closeSearch}
                aria-label="Close search"
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-3 space-y-4">
              {matchedCountries.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                    Countries
                  </p>
                  <div className="space-y-1">
                    {matchedCountries.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          setSelectedCountryId(c.id);
                          setActiveTab('countries');
                          closeSearch();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-2xl hover:bg-white/70 dark:hover:bg-white/[0.06] text-left transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 text-sm text-slate-900 dark:text-white">
                          <Flag
                            iso2={REGISTRY_BY_ID[c.id]?.iso2 ?? 'UN'}
                            className="w-5 h-3.5 rounded-[2px]"
                          />
                          <span>{c.name}</span>
                        </span>
                        <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                          <Globe className="w-3 h-3" /> #{c.globalRank} · {c.rightTrack.score}/100
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedEquipment.length > 0 && (
                <div>
                  <p className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                    Equipment &amp; Systems
                  </p>
                  <div className="space-y-1">
                    {matchedEquipment.slice(0, 20).map((eq) => (
                      <button
                        key={eq.id}
                        onClick={() => {
                          setSelectedEquipment(eq);
                          closeSearch();
                        }}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-2xl hover:bg-white/70 dark:hover:bg-white/[0.06] text-left transition cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5 text-sm text-slate-900 dark:text-white">
                          <Crosshair className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                          <span>{eq.name}</span>
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {eq.manufacturer}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {matchedCountries.length === 0 && matchedEquipment.length === 0 && (
                <p className="text-xs font-mono text-slate-500 text-center py-6">
                  No matching countries or equipment found.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
