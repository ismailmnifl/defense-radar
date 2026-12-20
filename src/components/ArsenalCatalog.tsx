import React, { useDeferredValue, useMemo, useState } from 'react';
import { Crosshair, Search, ChevronRight } from 'lucide-react';
import type {
  Equipment,
  EquipmentCategory,
} from '../types/defense';
import { SafeImage } from './SafeImage';
import { ratingLabel } from '../lib/badges';
import {
  CATEGORY_PRIORITY,
  equipmentPriority,
  groupForEquipment,
  type ArsenalGroup,
} from '../lib/categories';

interface ArsenalCatalogProps {
  equipmentList: Equipment[];
  onSelectEquipment: (equipment: Equipment) => void;
}

const BRANCHES: ('All' | ArsenalGroup)[] = [
  'All',
  'Air Force',
  'Ground Troops',
  'Navy',
  'Small Arms',
];

const CATEGORY_LABELS: Record<string, string> = {
  'Small Arms': 'Small Arms & Systems',
};

export const ArsenalCatalog: React.FC<ArsenalCatalogProps> = ({
  equipmentList,
  onSelectEquipment,
}) => {
  const [selectedBranch, setSelectedBranch] = useState<'All' | ArsenalGroup>('All');
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | EquipmentCategory
  >('All');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [sortBy, setSortBy] = useState<'priority' | 'rating' | 'name'>(
    'priority'
  );
  const [visibleByKey, setVisibleByKey] = useState<Record<string, number>>({});

  const categories = useMemo(
    () =>
      Array.from(
        new Set(
          equipmentList
            .filter(
              (eq) =>
                selectedBranch === 'All' ||
                groupForEquipment(eq.category, eq.branch) === selectedBranch
            )
            .map((eq) => eq.category)
            .filter((category): category is EquipmentCategory =>
              Boolean(category)
            )
        )
      ).sort((a, b) => (CATEGORY_PRIORITY[b] ?? 0) - (CATEGORY_PRIORITY[a] ?? 0)),
    [equipmentList, selectedBranch]
  );

  const activeCategory =
    selectedCategory !== 'All' && categories.includes(selectedCategory)
      ? selectedCategory
      : 'All';

  // Counts per category for the current branch (facets stay visible).
  const categoryCounts = useMemo(() => {
    const counts = new Map<EquipmentCategory, number>();
    for (const eq of equipmentList) {
      if (
        selectedBranch !== 'All' &&
        groupForEquipment(eq.category, eq.branch) !== selectedBranch
      ) {
        continue;
      }
      if (!eq.category) continue;
      counts.set(eq.category, (counts.get(eq.category) ?? 0) + 1);
    }
    return counts;
  }, [equipmentList, selectedBranch]);

  const sorted = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return equipmentList
      .filter((eq) => {
        const matchesBranch =
          selectedBranch === 'All' ||
          groupForEquipment(eq.category, eq.branch) === selectedBranch;
        const matchesCategory =
          activeCategory === 'All' || eq.category === activeCategory;
        const matchesQuery =
          !q ||
          eq.name.toLowerCase().includes(q) ||
          eq.manufacturer.toLowerCase().includes(q) ||
          eq.role.toLowerCase().includes(q);
        return matchesBranch && matchesCategory && matchesQuery;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'rating') {
          return (
            b.ratings.overall - a.ratings.overall ||
            a.name.localeCompare(b.name)
          );
        }
        return equipmentPriority(b) - equipmentPriority(a);
      });
  }, [
    equipmentList,
    selectedBranch,
    activeCategory,
    deferredQuery,
    sortBy,
  ]);

  // Every view paginates; a broad category can hold thousands of systems.
  const PAGE_SIZE = 36;
  const isUnfilteredAll =
    selectedBranch === 'All' &&
    activeCategory === 'All' &&
    deferredQuery.trim() === '';
  const filterKey = `${selectedBranch}|${activeCategory}|${deferredQuery}|${sortBy}`;
  const visibleCount = visibleByKey[filterKey] ?? PAGE_SIZE;
  const visible = sorted.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Global Defense Arsenal
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Tap any platform for specs, telemetry radar, and &ldquo;Good vs. Bad&rdquo; ratings.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by system or company..."
              className="w-full rounded-full bg-white/80 dark:bg-white/[0.05] border border-white dark:border-white/10 pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 shadow-xs"
            />
          </div>
          <select
            aria-label="Sort systems"
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as 'priority' | 'rating' | 'name')
            }
            className="rounded-full bg-white/80 dark:bg-white/[0.05] border border-white dark:border-white/10 px-3.5 py-2.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:border-indigo-400 cursor-pointer"
          >
            <option value="priority">Sort: Priority</option>
            <option value="rating">Sort: Rating</option>
            <option value="name">Sort: Name A-Z</option>
          </select>
        </div>
      </div>

      {/* Branch Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {BRANCHES.map((branch) => (
          <button
            key={branch}
            onClick={() => {
              setSelectedBranch(branch);
              setSelectedCategory('All');
            }}
            className={`px-4 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
              selectedBranch === branch
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-sm'
                : 'glass-card text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10'
            }`}
          >
            {branch}
          </button>
        ))}
      </div>

      {/* Category Filter Pills (Armor, Air Defense, Small Arms, ...) */}
      {categories.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(['All', ...categories] as ('All' | EquipmentCategory)[]).map(
            (category) => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-3.5 py-1 rounded-full text-[11px] font-mono whitespace-nowrap border transition cursor-pointer ${
                  activeCategory === category
                    ? 'bg-indigo-600 text-white border-transparent shadow-sm'
                    : 'bg-white/60 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 border-white/80 dark:border-white/10 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                {category === 'All'
                  ? 'All Categories'
                  : `${CATEGORY_LABELS[category] ?? category} (${
                      categoryCounts.get(category as EquipmentCategory) ?? 0
                    })`}
              </button>
            )
          )}
        </div>
      )}

      {/* Result count */}
      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
        <span>
          {sorted.length} systems · showing{' '}
          {Math.min(visibleCount, sorted.length)}
        </span>
        <span className="hidden sm:inline truncate">
          {selectedBranch}
          {activeCategory !== 'All' ? ` · ${activeCategory}` : ''}
        </span>
      </div>

      {/* Equipment Telemetry Photo Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {visible.map((eq) => {
          const miniBars = [
            { k: 'CAP', v: eq.ratings.capability },
            { k: 'REL', v: eq.ratings.reliability },
            { k: 'CST', v: eq.ratings.costEfficiency },
            { k: 'CMB', v: eq.ratings.combatProven },
          ];

          return (
            <div
              key={eq.id}
              role="button"
              tabIndex={0}
              aria-label={`Inspect ${eq.name}`}
              onClick={() => onSelectEquipment(eq)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectEquipment(eq);
                }
              }}
              className="group glass-card rounded-3xl overflow-hidden flex flex-col cursor-pointer hover:shadow-xl transition"
            >
              <div className="relative h-48 overflow-hidden">
                <SafeImage
                  src={eq.imageUrl}
                  alt={eq.name}
                  eager={!isUnfilteredAll}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

                <div className="absolute top-3 left-3 flex items-center gap-1.5">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-white/20 text-white border border-white/25 backdrop-blur-md">
                    {eq.category === 'Small Arms' ? 'Small Arms' : eq.branch}
                  </span>
                  {eq.category && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono uppercase bg-indigo-500/30 text-indigo-100 border border-indigo-300/30 backdrop-blur-md">
                      {eq.category}
                    </span>
                  )}
                </div>

                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/20 border border-white/25 backdrop-blur-md text-xs font-mono font-bold text-white">
                  {eq.ratings.overall > 0 ? eq.ratings.overall.toFixed(1) : 'NR'}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                    <span>{eq.manufacturer}</span>
                    <span>{eq.originCountry}</span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition mt-1">
                    {eq.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {eq.role}
                  </p>
                </div>

                {/* Mini 4-Bar Telemetry Strip */}
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                  {miniBars.map((b) => (
                    <div key={b.k} className="space-y-1">
                      <div className="flex justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                        <span title={ratingLabel(b.k)}>{b.k}</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {b.v > 0 ? b.v.toFixed(0) : '–'}
                        </span>
                      </div>
                      <div className="h-1 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            b.v >= 8.5
                              ? 'bg-emerald-500'
                              : b.v >= 7.5
                              ? 'bg-indigo-500'
                              : 'bg-amber-500'
                          }`}
                          style={{ width: `${b.v * 10}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-xs">
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                    {eq.unitCost}
                  </span>
                  <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                    Ratings &amp; Specs <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {sorted.length > visibleCount && (
        <div className="text-center">
          <button
            onClick={() =>
              setVisibleByKey((prev) => ({
                ...prev,
                [filterKey]: visibleCount + PAGE_SIZE,
              }))
            }
            className="px-5 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-md hover:opacity-90 transition cursor-pointer"
          >
            Load more ({sorted.length - visibleCount} remaining)
          </button>
        </div>
      )}

      {sorted.length === 0 && (
        <div className="glass-card rounded-3xl p-10 text-center">
          <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
            No system matches these filters. Try another branch, category or
            search term.
          </p>
        </div>
      )}
    </div>
  );
};