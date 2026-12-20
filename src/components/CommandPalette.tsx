import React, {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Bookmark,
  Briefcase,
  Crosshair,
  Database,
  Globe,
  Layers,
  MapPin,
  Moon,
  Newspaper,
  Radar,
  Search,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type {
  ActiveTab,
  CountryDossier,
  Equipment,
  RadarItem,
} from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { useDialogA11y } from '../lib/useDialogA11y';
import { readStoredStrings } from '../lib/storage';

interface CommandPaletteProps {
  countries: CountryDossier[];
  equipment: Equipment[];
  radarItems: RadarItem[];
  isDark: boolean;
  onClose: () => void;
  onSelectCountry: (countryId: string) => void;
  onSelectEquipment: (equipment: Equipment) => void;
  onSelectBriefing: (item: RadarItem) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onToggleTheme: () => void;
  onOpenMethodology: () => void;
  onOpenWorkspace: () => void;
}

type ResultKind = 'country' | 'equipment' | 'briefing' | 'deal' | 'action';

interface PaletteResult {
  /** Stable id used for recents, e.g. `country:mar`. */
  id: string;
  kind: ResultKind;
  label: string;
  hint: string;
  icon: React.ReactNode;
  value: string;
}

const RECENTS_KEY = 'aegis-recent-commands';
const MAX_PER_GROUP = 8;

const TAB_ACTIONS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'radar',
    label: 'Go to Radar',
    icon: <Radar className="w-3.5 h-3.5" />,
  },
  { id: 'map', label: 'Go to Map', icon: <MapPin className="w-3.5 h-3.5" /> },
  {
    id: 'countries',
    label: 'Go to Countries',
    icon: <Globe className="w-3.5 h-3.5" />,
  },
  {
    id: 'arsenal',
    label: 'Go to Arsenal',
    icon: <Crosshair className="w-3.5 h-3.5" />,
  },
  {
    id: 'compare',
    label: 'Go to Compare',
    icon: <Layers className="w-3.5 h-3.5" />,
  },
];

const includes = (haystack: string, needle: string) =>
  haystack.toLowerCase().includes(needle);

/**
 * Command palette: countries, equipment, briefings, deals and app actions in
 * one keyboard-driven list, with recent picks persisted locally.
 */
export const CommandPalette: React.FC<CommandPaletteProps> = ({
  countries,
  equipment,
  radarItems,
  isDark,
  onClose,
  onSelectCountry,
  onSelectEquipment,
  onSelectBriefing,
  onSelectTab,
  onToggleTheme,
  onOpenMethodology,
  onOpenWorkspace,
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [activeIndex, setActiveIndex] = useState(0);
  const [recents, setRecents] = useState<string[]>(() =>
    readStoredStrings(RECENTS_KEY, [])
  );
  const listRef = useRef<HTMLDivElement>(null);
  const dialogRef = useDialogA11y<HTMLDivElement>(true, { onClose });

  const allDeals = useMemo(
    () =>
      countries.flatMap((country) =>
        country.deals.map((deal) => ({
          ...deal,
          countryId: country.id,
          countryName: country.name,
        }))
      ),
    [countries]
  );

  // Search index built once per catalog; filtering then stays cheap.
  const equipmentIndex = useMemo(
    () =>
      equipment.map((eq) => ({
        eq,
        haystack: `${eq.name} ${eq.manufacturer} ${eq.role}`.toLowerCase(),
      })),
    [equipment]
  );

  const groups = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    const countryResults = (list: CountryDossier[]) =>
      list
        .filter(
          (country) =>
            !q || includes(country.name, q) || includes(country.region, q)
        )
        .slice(0, MAX_PER_GROUP)
        .map<PaletteResult>((country) => ({
          id: `country:${country.id}`,
          kind: 'country',
          label: country.name,
          hint: `#${country.globalRank} · ${country.region}`,
          icon: (
            <Flag
              iso2={REGISTRY_BY_ID[country.id]?.iso2 ?? 'UN'}
              className="w-5 h-3.5 rounded-[2px]"
            />
          ),
          value: country.id,
        }));

    const groups: { title: string; items: PaletteResult[] }[] = [];

    if (!q) {
      const recentItems = recents
        .map((id) => resolveResult(id))
        .filter((item): item is PaletteResult => item !== null);
      if (recentItems.length > 0) {
        groups.push({ title: 'Recent', items: recentItems });
      }
    }

    const themeAction: PaletteResult = {
      id: 'action:theme',
      kind: 'action',
      label: isDark ? 'Switch to light theme' : 'Switch to dark theme',
      hint: 'Appearance',
      icon: isDark ? (
        <Sun className="w-3.5 h-3.5" />
      ) : (
        <Moon className="w-3.5 h-3.5" />
      ),
      value: 'theme',
    };
    const allActions: PaletteResult[] = [
      ...TAB_ACTIONS.map<PaletteResult>((action) => ({
        id: `action:${action.id}`,
        kind: 'action',
        label: action.label,
        hint: 'Navigation',
        icon: action.icon,
        value: action.id,
      })),
      themeAction,
      {
        id: 'action:workspace',
        kind: 'action',
        label: 'Open workspace',
        hint: 'Watchlist, notes & backup',
        icon: <Briefcase className="w-3.5 h-3.5" />,
        value: 'workspace',
      },
      {
        id: 'action:methodology',
        kind: 'action',
        label: 'Methodology & open data',
        hint: 'Sources & formulas',
        icon: <Database className="w-3.5 h-3.5" />,
        value: 'methodology',
      },
    ];
    const actions = allActions.filter(
      (action) => !q || includes(action.label, q)
    );
    if (actions.length > 0) groups.push({ title: 'Actions', items: actions });

    const matchedCountries = countryResults(countries);
    if (matchedCountries.length > 0) {
      groups.push({ title: 'Countries', items: matchedCountries });
    }

    const matchedEquipment = equipmentIndex
      .filter(({ haystack }) => !q || haystack.includes(q))
      .slice(0, MAX_PER_GROUP)
      .map<PaletteResult>(({ eq }) => ({
        id: `equipment:${eq.id}`,
        kind: 'equipment',
        label: eq.name,
        hint: eq.manufacturer,
        icon: <Crosshair className="w-3.5 h-3.5 text-indigo-500" />,
        value: eq.id,
      }));
    if (matchedEquipment.length > 0) {
      groups.push({ title: 'Equipment & Systems', items: matchedEquipment });
    }

    const matchedBriefings = radarItems
      .filter(
        (item) =>
          !q ||
          includes(item.title, q) ||
          includes(item.summary, q) ||
          includes(item.countryName, q)
      )
      .slice(0, MAX_PER_GROUP)
      .map<PaletteResult>((item) => ({
        id: `briefing:${item.id}`,
        kind: 'briefing',
        label: item.title,
        hint: `${item.countryName} · ${item.category}`,
        icon: <Newspaper className="w-3.5 h-3.5 text-sky-500" />,
        value: item.id,
      }));
    if (matchedBriefings.length > 0) {
      groups.push({ title: 'Briefings', items: matchedBriefings });
    }

    const matchedDeals = allDeals
      .filter(
        (deal) =>
          !q ||
          includes(deal.title, q) ||
          includes(deal.supplier, q) ||
          includes(deal.countryName, q)
      )
      .slice(0, MAX_PER_GROUP)
      .map<PaletteResult>((deal) => ({
        id: `deal:${deal.id}`,
        kind: 'deal',
        label: deal.title,
        hint: `${deal.countryName} · ${deal.stage}`,
        icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />,
        value: deal.countryId,
      }));
    if (matchedDeals.length > 0) {
      groups.push({ title: 'Procurement Deals', items: matchedDeals });
    }

    // Resolve a persisted recent id back to a live result.
    function resolveResult(id: string): PaletteResult | null {
      const [kind, value] = id.split(':');
      if (kind === 'country') {
        const country = countries.find((entry) => entry.id === value);
        return country ? (countryResults([country])[0] ?? null) : null;
      }
      if (kind === 'equipment') {
        const eq = equipment.find((entry) => entry.id === value);
        return eq
          ? {
              id,
              kind: 'equipment',
              label: eq.name,
              hint: eq.manufacturer,
              icon: <Crosshair className="w-3.5 h-3.5 text-indigo-500" />,
              value: eq.id,
            }
          : null;
      }
      if (kind === 'briefing') {
        const item = radarItems.find((entry) => entry.id === value);
        return item
          ? {
              id,
              kind: 'briefing',
              label: item.title,
              hint: `${item.countryName} · ${item.category}`,
              icon: <Newspaper className="w-3.5 h-3.5 text-sky-500" />,
              value: item.id,
            }
          : null;
      }
      if (kind === 'deal') {
        const deal = allDeals.find((entry) => entry.id === value);
        return deal
          ? {
              id,
              kind: 'deal',
              label: deal.title,
              hint: `${deal.countryName} · ${deal.stage}`,
              icon: <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />,
              value: deal.countryId,
            }
          : null;
      }
      if (kind === 'action') {
        return allActions.find((action) => action.id === id) ?? null;
      }
      return null;
    }

    return groups;
  }, [
    deferredQuery,
    countries,
    equipment,
    equipmentIndex,
    radarItems,
    allDeals,
    recents,
    isDark,
  ]);

  const flatResults = useMemo(
    () => groups.flatMap((group) => group.items),
    [groups]
  );

  useEffect(() => {
    const active = listRef.current?.querySelector<HTMLElement>(
      '[data-active="true"]'
    );
    active?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, groups]);

  const remember = (id: string) => {
    const next = [id, ...recents.filter((entry) => entry !== id)].slice(0, 6);
    setRecents(next);
    try {
      localStorage.setItem(RECENTS_KEY, JSON.stringify(next));
    } catch {
      // Private mode: recents stay in memory.
    }
  };

  const run = (result: PaletteResult) => {
    remember(result.id);
    onClose();
    switch (result.kind) {
      case 'country':
        onSelectCountry(result.value);
        break;
      case 'equipment': {
        const eq = equipment.find((entry) => entry.id === result.value);
        if (eq) onSelectEquipment(eq);
        break;
      }
      case 'briefing': {
        const item = radarItems.find((entry) => entry.id === result.value);
        if (item) onSelectBriefing(item);
        break;
      }
      case 'deal':
        onSelectCountry(result.value);
        break;
      case 'action':
        if (result.value === 'theme') onToggleTheme();
        else if (result.value === 'workspace') onOpenWorkspace();
        else if (result.value === 'methodology') onOpenMethodology();
        else onSelectTab(result.value as ActiveTab);
        break;
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (flatResults.length === 0) return;
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex(
        (current) => (current + delta + flatResults.length) % flatResults.length
      );
      return;
    }
    if (event.key === 'Enter') {
      const result = flatResults[activeIndex];
      if (result) {
        event.preventDefault();
        run(result);
      }
    }
  };

  let itemIndex = -1;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 bg-slate-950/50 backdrop-blur-md px-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg rounded-3xl glass-shell shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200/70 dark:border-white/10">
          <Search className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search countries, systems, briefings, deals or actions..."
            aria-label="Search"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          <kbd className="hidden sm:inline px-1.5 py-0.5 rounded-md border border-slate-300/70 dark:border-white/15 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Esc
          </kbd>
        </div>

        <div
          ref={listRef}
          className="max-h-80 overflow-y-auto p-3 space-y-4"
          role="listbox"
          aria-label="Results"
        >
          {groups.map((group) => (
            <div key={group.title}>
              <p className="px-2 pb-1.5 text-[11px] font-mono uppercase tracking-wider text-slate-500">
                {group.title}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  itemIndex += 1;
                  const index = itemIndex;
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={`${group.title}-${item.id}`}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      data-active={isActive}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => run(item)}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-2xl text-left transition cursor-pointer ${
                        isActive
                          ? 'bg-indigo-500/10 dark:bg-indigo-500/20 text-slate-900 dark:text-white'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="shrink-0">{item.icon}</span>
                        <span className="text-sm truncate">{item.label}</span>
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate shrink-0 max-w-[45%]">
                        {item.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {flatResults.length === 0 && (
            <p className="text-xs font-mono text-slate-500 text-center py-6">
              Nothing matches “{query}”.
            </p>
          )}
        </div>

        <div className="px-5 py-2.5 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
          <span>↑↓ navigate · Enter open</span>
          <span className="inline-flex items-center gap-1">
            <Bookmark className="w-3 h-3" /> recent picks saved locally
          </span>
        </div>
      </div>
    </div>
  );
};
