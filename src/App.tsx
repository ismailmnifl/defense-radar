import { useState, useEffect } from 'react';
import { Search, X, Globe, Crosshair, RefreshCw } from 'lucide-react';
import type {
  ActiveTab,
  CountryDossier as CountryDossierType,
  Equipment,
  RadarItem,
} from './types/defense';
import { ALL_COUNTRIES, EQUIPMENT, RADAR_ITEMS } from './data/mockData';
import { REGISTRY_BY_ID } from './data/countryRegistry';
import { Flag } from './components/Flag';
import { Navbar } from './components/Navbar';
import { RadarFeed } from './components/RadarFeed';
import { TacticalMap } from './components/TacticalMap';
import { CountryDossier } from './components/CountryDossier';
import { ArsenalCatalog } from './components/ArsenalCatalog';
import { CompareView } from './components/CompareView';
import { EquipmentModal } from './components/EquipmentModal';

const VALID_TABS: ActiveTab[] = ['radar', 'map', 'countries', 'arsenal', 'compare'];

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function parseHash(): { tab: ActiveTab; country?: string } {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [tabPart, countryPart] = raw.split('/');
  const tab = (VALID_TABS as string[]).includes(tabPart)
    ? (tabPart as ActiveTab)
    : 'radar';
  return { tab, country: countryPart || undefined };
}

export function App() {
  const initialRoute = parseHash();
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialRoute.tab);
  const [selectedCountryId, setSelectedCountryId] = useState<string>(
    initialRoute.country ?? 'mar'
  );
  const [selectedEquipment, setSelectedEquipment] = useState<Equipment | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [countries, setCountries] = useState<CountryDossierType[]>(ALL_COUNTRIES);
  const [equipment, setEquipment] = useState<Equipment[]>(EQUIPMENT);
  const [radarItems, setRadarItems] = useState<RadarItem[]>(RADAR_ITEMS);
  const [isLiveDb, setIsLiveDb] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSyncingArsenal, setIsSyncingArsenal] = useState(false);

  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = localStorage.getItem('aegis-theme');
    return saved ? saved === 'dark' : true;
  });

  const [watchlist, setWatchlist] = useState<string[]>(() =>
    readStoredJson('aegis-watchlist', ['mar', 'usa', 'pol'])
  );

  const [savedBriefings, setSavedBriefings] = useState<string[]>(() =>
    readStoredJson('aegis-saved-briefings', ['r1'])
  );

  useEffect(() => {
    fetch('/api/bootstrap')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.countries?.length) {
          setCountries(data.countries);
          setEquipment(data.equipment);
          setRadarItems(data.radarItems);
          setIsLiveDb(true);
        }
      })
      .catch(() => {
        // Offline PWA fallback
      });
  }, []);

  const handleSyncLiveNews = async () => {
    if (isSyncing) return;
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sync', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data?.countries?.length) {
          setCountries(data.countries);
          setEquipment(data.equipment);
          setRadarItems(data.radarItems);
          setIsLiveDb(true);
        }
      }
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
      if (res.ok) {
        const data = await res.json();
        if (data?.countries?.length) {
          setCountries(data.countries);
          setEquipment(data.equipment);
          setRadarItems(data.radarItems);
          setIsLiveDb(true);
        }
      }
    } finally {
      setIsSyncingArsenal(false);
    }
  };

  useEffect(() => {
    const hash = `#/${activeTab}${
      activeTab === 'countries' ? `/${selectedCountryId}` : ''
    }`;
    if (window.location.hash !== hash) {
      window.history.pushState(null, '', hash);
    }
  }, [activeTab, selectedCountryId]);

  useEffect(() => {
    const onPopState = () => {
      const route = parseHash();
      setActiveTab(route.tab);
      if (route.country) setSelectedCountryId(route.country);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('aegis-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('aegis-theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    localStorage.setItem('aegis-watchlist', JSON.stringify(watchlist));
  }, [watchlist]);

  useEffect(() => {
    localStorage.setItem('aegis-saved-briefings', JSON.stringify(savedBriefings));
  }, [savedBriefings]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
      if (e.key === 'Escape') {
        setIsSearchOpen(false);
        setSelectedEquipment(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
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
    setActiveTab('countries');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const matchedCountries = countries.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const matchedEquipment = equipment.filter(
    (eq) =>
      eq.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      eq.manufacturer.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-spatial-canvas text-slate-900 dark:text-slate-100 sm:p-4 lg:p-6 transition-colors">
      <div className="max-w-7xl mx-auto min-h-[calc(100vh-3rem)] sm:rounded-[32px] glass-shell flex flex-col overflow-hidden">
        <Navbar
          activeTab={activeTab}
          onTabChange={(tab) => {
            setActiveTab(tab);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenSearch={() => setIsSearchOpen(true)}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
        />

        {/* Live D1 & Auto-RSS Status Bar */}
        <div className="px-4 sm:px-8 pt-3 flex items-center justify-between gap-2 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
            <span
              className={`w-2 h-2 rounded-full ${
                isLiveDb ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
              }`}
            />
            {isLiveDb
              ? `INTEL DATABASE · ${equipment.length} SYSTEMS TRACKED`
              : 'OFFLINE / LOCAL BASELINE'}
          </span>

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
        </div>

        {/* Main Content Canvas */}
        <main className="flex-1 w-full px-4 sm:px-8 pt-4 pb-28 md:pb-10">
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
        </main>
      </div>

      <EquipmentModal
        equipment={selectedEquipment}
        onClose={() => setSelectedEquipment(null)}
      />

      {isSearchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/50 backdrop-blur-md px-4"
          onClick={() => setIsSearchOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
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
                onClick={() => setIsSearchOpen(false)}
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
                          setIsSearchOpen(false);
                          setSearchQuery('');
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
                          setIsSearchOpen(false);
                          setSearchQuery('');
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