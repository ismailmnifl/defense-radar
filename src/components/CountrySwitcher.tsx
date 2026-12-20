import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Star,
  Search,
  LayoutGrid,
} from 'lucide-react';
import type { CountryDossier } from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';

interface CountrySwitcherProps {
  countries: CountryDossier[];
  selectedId: string;
  onSelect: (id: string) => void;
  watchlist: string[];
  onToggleWatchlist: (id: string) => void;
}

/**
 * Command Deck: prev/next + flag ribbon + searchable grid for the whole
 * tracked-country list in rank order.
 */
export const CountrySwitcher: React.FC<CountrySwitcherProps> = ({
  countries,
  selectedId,
  onSelect,
  watchlist,
  onToggleWatchlist,
}) => {
  const sorted = useMemo(
    () => [...countries].sort((a, b) => a.globalRank - b.globalRank),
    [countries]
  );

  const index = Math.max(
    0,
    sorted.findIndex((c) => c.id === selectedId)
  );
  const current = sorted[index] ?? sorted[0];

  const [gridOpen, setGridOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ribbonRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef<HTMLButtonElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const gridInputRef = useRef<HTMLInputElement>(null);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    const ribbon = ribbonRef.current;
    const active = activeRef.current;
    if (!ribbon || !active) return;
    // jsdom (component tests) has no scrollTo on elements.
    if (typeof ribbon.scrollTo !== 'function') return;
    ribbon.scrollTo({
      left: active.offsetLeft - ribbon.clientWidth / 2 + active.clientWidth / 2,
      behavior: 'smooth',
    });
  }, [selectedId]);

  // Arrow-key navigation lives on the section, but must never hijack keys
  // typed into the search field.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return;
      }
      const dir =
        event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
      if (!dir || sorted.length === 0) return;
      event.preventDefault();
      const next = (index + dir + sorted.length) % sorted.length;
      const nextCountry = sorted[next];
      if (nextCountry) onSelect(nextCountry.id);
    };
    section.addEventListener('keydown', onKeyDown);
    return () => section.removeEventListener('keydown', onKeyDown);
  }, [index, sorted, onSelect]);

  // Focus the search field when the grid opens (instead of autoFocus).
  useEffect(() => {
    if (gridOpen) gridInputRef.current?.focus();
  }, [gridOpen]);

  if (!current) return null;

  const registry = REGISTRY_BY_ID[current.id];
  const isPrimary = Boolean(registry?.pinned);
  const isPending = current.dataStatus === 'pending';
  const isStarred = watchlist.includes(current.id);

  const step = (dir: 1 | -1) => {
    const next = (index + dir + sorted.length) % sorted.length;
    const nextCountry = sorted[next];
    if (nextCountry) onSelect(nextCountry.id);
  };

  const filtered = query.trim()
    ? sorted.filter((c) =>
        `${c.name} ${c.region}`.toLowerCase().includes(query.toLowerCase())
      )
    : sorted;

  return (
    <section
      ref={sectionRef}
      onTouchStart={(e) => {
        touchX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchX.current === null) return;
        const delta =
          (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
        if (Math.abs(delta) > 50) step(delta > 0 ? -1 : 1);
        touchX.current = null;
      }}
      aria-label="Country switcher"
      className="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5"
    >
      <div className="flex items-center gap-2 sm:gap-4">
        <button
          type="button"
          aria-label="Previous country"
          onClick={() => step(-1)}
          className="w-9 h-9 shrink-0 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
          <Flag
            iso2={registry?.iso2 ?? 'UN'}
            title={current.name}
            className="w-12 h-8 sm:w-16 sm:h-11 shrink-0 rounded-lg shadow-md ring-1 ring-black/10"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-xl font-bold text-slate-900 dark:text-white truncate">
                {current.name}
              </h2>
              {isPrimary && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                  <Star className="w-2.5 h-2.5 fill-current" /> Primary
                </span>
              )}
              {isPending && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                  Awaiting Sync
                </span>
              )}
            </div>
            <p className="text-[11px] sm:text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              #{current.globalRank} / 145 GFP · {current.region}
            </p>
          </div>
        </div>

        <div className="hidden lg:flex items-center gap-5 shrink-0 text-right">
          <div>
            <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
              Right Track
            </p>
            <p className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-300">
              {isPending ? '–' : `${current.rightTrack.score}/100`}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
              Budget
            </p>
            <p className="text-sm font-mono font-bold text-slate-800 dark:text-slate-100">
              {current.economy.defenseBudget}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
              Active
            </p>
            <p className="text-sm font-mono font-bold text-slate-800 dark:text-slate-100">
              {current.activePersonnel}
            </p>
          </div>
        </div>

        <button
          type="button"
          aria-label={isStarred ? 'Remove from watchlist' : 'Add to watchlist'}
          onClick={() => onToggleWatchlist(current.id)}
          className="w-9 h-9 shrink-0 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center transition cursor-pointer hover:scale-105"
        >
          <Star
            className={`w-4 h-4 ${
              isStarred
                ? 'text-amber-400 fill-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
        </button>

        <button
          type="button"
          aria-label="Next country"
          onClick={() => step(1)}
          className="w-9 h-9 shrink-0 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Flag ribbon - all tracked countries in rank order */}
      <div
        ref={ribbonRef}
        className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto no-scrollbar py-2 scroll-smooth"
      >
        {sorted.map((country) => {
          const entry = REGISTRY_BY_ID[country.id];
          const isActive = country.id === current.id;
          return (
            <button
              key={country.id}
              ref={isActive ? activeRef : undefined}
              type="button"
              onClick={() => onSelect(country.id)}
              title={`#${country.globalRank} ${country.name}`}
              className={`shrink-0 rounded-md p-0.5 transition-all cursor-pointer ${
                isActive
                  ? 'scale-110 ring-2 ring-indigo-500 ring-offset-2 ring-offset-transparent'
                  : 'opacity-60 hover:opacity-100 hover:scale-105'
              }`}
            >
              <Flag
                iso2={entry?.iso2 ?? 'UN'}
                className="w-8 h-5 sm:w-10 sm:h-6 rounded-[4px]"
              />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setGridOpen((open) => !open)}
          className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 transition cursor-pointer"
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          {gridOpen ? 'Hide' : 'Browse'} all {sorted.length} countries
        </button>
        <span className="hidden sm:inline text-[11px] font-mono text-slate-500 dark:text-slate-400">
          ← → keys · swipe on mobile
        </span>
      </div>

      {gridOpen && (
        <div className="rounded-2xl border border-white dark:border-white/10 bg-white/60 dark:bg-white/[0.03] p-3 space-y-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              ref={gridInputRef}
              aria-label="Search countries by name or region"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search a country or region..."
              className="w-full rounded-full bg-white/80 dark:bg-white/[0.05] border border-white dark:border-white/10 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-60 overflow-y-auto">
            {filtered.map((country) => {
              const entry = REGISTRY_BY_ID[country.id];
              const isActive = country.id === current.id;
              return (
                <button
                  key={country.id}
                  type="button"
                  onClick={() => {
                    onSelect(country.id);
                    setGridOpen(false);
                    setQuery('');
                  }}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded-xl text-left transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-500/15 dark:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200'
                      : 'hover:bg-white/80 dark:hover:bg-white/[0.06] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <Flag
                    iso2={entry?.iso2 ?? 'UN'}
                    className="w-5 h-3.5 shrink-0 rounded-[2px]"
                  />
                  <span className="text-[11px] font-medium truncate">
                    {country.name}
                  </span>
                  <span className="ml-auto text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                    #{country.globalRank}
                  </span>
                </button>
              );
            })}
          </div>

          {filtered.length === 0 && (
            <p className="text-xs font-mono text-slate-500 text-center py-4">
              No country matches “{query}”.
            </p>
          )}
        </div>
      )}
    </section>
  );
};
