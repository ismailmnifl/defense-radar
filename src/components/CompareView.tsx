import React, { useState, useRef, useEffect } from 'react';
import {
  Globe,
  Crosshair,
  ArrowLeftRight,
  Award,
  ChevronDown,
  Check,
  Copy,
  Users,
} from 'lucide-react';
import type {
  CountryDossier,
  Equipment,
  EquipmentCategory,
} from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { equipmentPriority, groupForEquipment } from '../lib/categories';
import { formatBillions, formatPersonnel } from '../lib/format';
import { readStoredStrings } from '../lib/storage';
import {
  buildCompareHash,
  parseCompareHash,
  type CompareMode,
  type RankingDomain,
} from '../lib/compareRoute';

interface CompareViewProps {
  countries: CountryDossier[];
  equipmentList: Equipment[];
  onSelectEquipment: (equipment: Equipment) => void;
  onSelectCountry: (countryId: string) => void;
}

interface DropdownOption {
  id: string;
  label: string;
  sublabel: string;
  prefix?: string;
  flagIso2?: string;
}

interface CustomDropdownProps {
  options: DropdownOption[];
  selectedId: string;
  onSelect: (id: string) => void;
}

const CustomDropdown: React.FC<CustomDropdownProps> = ({
  options,
  selectedId,
  onSelect,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = React.useId();

  const selected = options.find((o) => o.id === selectedId) ?? options[0];
  const hasSearch = options.length > 12;

  const filteredOptions = query.trim()
    ? options.filter((option) =>
        `${option.label} ${option.sublabel}`
          .toLowerCase()
          .includes(query.toLowerCase())
      )
    : options;

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Move focus into the list when it opens.
  useEffect(() => {
    if (!open) return;
    if (hasSearch) {
      inputRef.current?.focus();
      return;
    }
    const list = listRef.current;
    const target =
      list?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      list?.querySelector<HTMLElement>('[role="option"]');
    target?.focus();
  }, [open, hasSearch]);

  const closeDropdown = (restoreFocus = true) => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) buttonRef.current?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      closeDropdown();
      return;
    }
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const nodes = Array.from(
        listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []
      );
      if (nodes.length === 0) return;
      const current = nodes.indexOf(document.activeElement as HTMLElement);
      const next =
        current === -1
          ? event.key === 'ArrowDown'
            ? 0
            : nodes.length - 1
          : event.key === 'ArrowDown'
            ? (current + 1) % nodes.length
            : (current - 1 + nodes.length) % nodes.length;
      nodes[next]?.focus();
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onKeyDown={handleKeyDown}
        onClick={() => {
          if (open) closeDropdown(false);
          else {
            setOpen(true);
            setQuery('');
          }
        }}
        className="w-full glass-card rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-white/80 dark:hover:bg-white/[0.08] transition cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {selected?.flagIso2 ? (
            <Flag
              iso2={selected.flagIso2}
              className="w-6 h-4 rounded-[2px] shrink-0"
            />
          ) : selected?.prefix ? (
            <span className="text-lg shrink-0">{selected.prefix}</span>
          ) : null}
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {selected?.label}
            </p>
            <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
              {selected?.sublabel}
            </p>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-slate-500 transition-transform shrink-0 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Options"
          tabIndex={-1}
          onKeyDown={handleKeyDown}
          className="absolute left-0 right-0 mt-2 z-30 glass-shell rounded-2xl p-1.5 shadow-2xl max-h-64 overflow-y-auto"
        >
          {hasSearch && (
            <div className="sticky top-0 z-10 pb-1.5">
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                aria-label="Search options"
                placeholder="Search..."
                className="w-full rounded-xl bg-white/90 dark:bg-[#111a2e] border border-white dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
              />
            </div>
          )}
          {filteredOptions.map((opt) => {
            const isActive = opt.id === selectedId;
            return (
              <button
                key={opt.id}
                type="button"
                role="option"
                aria-selected={isActive}
                tabIndex={-1}
                onClick={() => {
                  onSelect(opt.id);
                  closeDropdown();
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition cursor-pointer ${
                  isActive
                    ? 'bg-indigo-500/15 dark:bg-indigo-500/25 text-indigo-700 dark:text-indigo-200'
                    : 'hover:bg-white/70 dark:hover:bg-white/[0.06] text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {opt.flagIso2 ? (
                    <Flag
                      iso2={opt.flagIso2}
                      className="w-5 h-3.5 rounded-[2px] shrink-0"
                    />
                  ) : opt.prefix ? (
                    <span className="text-base shrink-0">{opt.prefix}</span>
                  ) : null}
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-semibold truncate">
                      {opt.label}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {opt.sublabel}
                    </p>
                  </div>
                </div>
                {isActive && (
                  <Check className="w-4 h-4 text-indigo-500 shrink-0" />
                )}
              </button>
            );
          })}
          {filteredOptions.length === 0 && (
            <p className="text-[11px] font-mono text-slate-500 text-center py-3">
              No matching option.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const CompareView: React.FC<CompareViewProps> = ({
  countries,
  equipmentList,
  onSelectEquipment,
  onSelectCountry,
}) => {
  const initialRoute = React.useMemo(
    () => parseCompareHash(window.location.hash),
    []
  );

  const [mode, setMode] = useState<CompareMode>(
    initialRoute?.mode ?? 'countries'
  );
  const [rankingDomain, setRankingDomain] = useState<RankingDomain>(
    initialRoute?.mode === 'rankings'
      ? (initialRoute.domain ?? 'overall')
      : 'overall'
  );
  const [countryAId, setCountryAId] = useState<string>(
    initialRoute?.mode === 'countries' && initialRoute.a
      ? initialRoute.a
      : (countries[0]?.id ?? '')
  );
  const [countryBId, setCountryBId] = useState<string>(
    initialRoute?.mode === 'countries' && initialRoute.b
      ? initialRoute.b
      : (countries[3]?.id ?? countries[1]?.id ?? '')
  );
  const [coalitionA, setCoalitionA] = useState<string[]>(() =>
    initialRoute?.mode === 'coalition' && initialRoute.listA?.length
      ? initialRoute.listA
      : readStoredStrings('aegis-coalition-a', ['mar', 'fra'])
  );
  const [coalitionB, setCoalitionB] = useState<string[]>(() =>
    initialRoute?.mode === 'coalition' && initialRoute.listB?.length
      ? initialRoute.listB
      : readStoredStrings('aegis-coalition-b', ['pol', 'kor'])
  );
  const [equipAId, setEquipAId] = useState<string>(
    initialRoute?.mode === 'equipment' && initialRoute.a
      ? initialRoute.a
      : (equipmentList[0]?.id ?? '')
  );
  const [equipBId, setEquipBId] = useState<string>(
    initialRoute?.mode === 'equipment' && initialRoute.b
      ? initialRoute.b
      : (equipmentList[1]?.id ?? '')
  );
  const [copiedMatchup, setCopiedMatchup] = useState(false);

  // Coalitions are a small workspace: persist them across visits.
  useEffect(() => {
    try {
      localStorage.setItem('aegis-coalition-a', JSON.stringify(coalitionA));
      localStorage.setItem('aegis-coalition-b', JSON.stringify(coalitionB));
    } catch {
      // Private mode: they still live in memory.
    }
  }, [coalitionA, coalitionB]);

  // Keep the compare state in the URL so any matchup can be shared.
  useEffect(() => {
    const hash = buildCompareHash({
      mode,
      a: mode === 'equipment' ? equipAId : countryAId,
      b: mode === 'equipment' ? equipBId : countryBId,
      listA: coalitionA,
      listB: coalitionB,
      domain: rankingDomain,
    });
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  }, [
    mode,
    countryAId,
    countryBId,
    coalitionA,
    coalitionB,
    equipAId,
    equipBId,
    rankingDomain,
  ]);

  // Restore state from back/forward navigation or a pasted deep link.
  useEffect(() => {
    const onHashChange = () => {
      const route = parseCompareHash(window.location.hash);
      if (!route) return;
      setMode(route.mode);
      if (route.mode === 'countries') {
        if (route.a) setCountryAId(route.a);
        if (route.b) setCountryBId(route.b);
      } else if (route.mode === 'equipment') {
        if (route.a) setEquipAId(route.a);
        if (route.b) setEquipBId(route.b);
      } else if (route.mode === 'coalition') {
        if (route.listA?.length) setCoalitionA(route.listA);
        if (route.listB?.length) setCoalitionB(route.listB);
      } else if (route.domain) {
        setRankingDomain(route.domain);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const countryA = countries.find((c) => c.id === countryAId) ?? countries[0];
  const countryB = countries.find((c) => c.id === countryBId) ?? countries[1];
  const equipA =
    equipmentList.find((e) => e.id === equipAId) ?? equipmentList[0];
  const equipB =
    equipmentList.find((e) => e.id === equipBId) ?? equipmentList[1];

  const countryOptions: DropdownOption[] = countries.map((c) => ({
    id: c.id,
    label: c.name,
    sublabel: `Rank #${c.globalRank} · ${
      c.rightTrack.score > 0
        ? `Track ${c.rightTrack.score}/100`
        : 'No track data'
    } · ${c.economy.defenseBudget}`,
    flagIso2: REGISTRY_BY_ID[c.id]?.iso2 ?? 'UN',
  }));

  const equipmentOptions: DropdownOption[] = [...equipmentList]
    .sort((a, b) => equipmentPriority(b) - equipmentPriority(a))
    .map((eq) => ({
      id: eq.id,
      label: eq.name,
      sublabel: `${eq.category ?? eq.branch} · ${eq.role} · ${
        eq.ratings.overall > 0
          ? `${eq.ratings.overall.toFixed(1)}/10`
          : 'Unrated'
      }`,
    }));

  const toggleCoalitionMember = (
    list: string[],
    setList: React.Dispatch<React.SetStateAction<string[]>>,
    id: string
  ) => {
    if (list.includes(id)) {
      if (list.length > 1) setList(list.filter((x) => x !== id));
    } else {
      setList([...list, id]);
    }
  };

  const sumCoalition = (ids: string[]) => {
    const members = countries.filter((c) => ids.includes(c.id));
    const totalBudget = members.reduce(
      (acc, c) => acc + c.economy.budgetNumericBillions,
      0
    );
    const totalTroops = members.reduce(
      (acc, c) => acc + c.activePersonnelNum,
      0
    );
    // Stubs with a 0 score have no assessment yet - averaging them in would
    // make a coalition with pending data look weak.
    const scored = members.filter((c) => c.rightTrack.score > 0);
    const avgTrack = scored.length
      ? Math.round(
          scored.reduce((acc, c) => acc + c.rightTrack.score, 0) / scored.length
        )
      : 0;
    const totalSystems = members.reduce(
      (acc, c) => acc + c.inventory.length,
      0
    );
    return {
      members,
      totalBudget,
      totalTroops,
      avgTrack,
      scoredCount: scored.length,
      totalSystems,
    };
  };

  const equipById = React.useMemo(
    () => new Map(equipmentList.map((e) => [e.id, e])),
    [equipmentList]
  );

  const domainCounts = React.useCallback(
    (country: CountryDossier) => {
      let air = 0;
      let navy = 0;
      let land = 0;
      let airDef = 0;
      let drones = 0;
      let fighters = 0;
      let tanks = 0;
      const isCat = (
        cat: EquipmentCategory | undefined,
        target: EquipmentCategory
      ) => cat === target;

      for (const item of country.inventory) {
        const eq = equipById.get(item.equipmentId);
        const cat = eq?.category;
        const grp = groupForEquipment(cat, item.branch);
        if (grp === 'Air Force') air++;
        else if (grp === 'Navy') navy++;
        else if (grp === 'Ground Troops') land++;
        if (isCat(cat, 'Air Defense') || isCat(cat, 'MANPADS')) airDef++;
        if (isCat(cat, 'Drones & UAVs')) drones++;
        if (isCat(cat, 'Fighter Aircraft')) fighters++;
        if (isCat(cat, 'Main Battle Tanks')) tanks++;
      }
      return { air, navy, land, airDef, drones, fighters, tanks };
    },
    [equipById]
  );

  // Computed once per dataset, not on every render.
  const countsById = React.useMemo(() => {
    const map = new Map<string, ReturnType<typeof domainCounts>>();
    for (const country of countries) map.set(country.id, domainCounts(country));
    return map;
  }, [countries, domainCounts]);

  const cADomains = countryA ? (countsById.get(countryA.id) ?? null) : null;
  const cBDomains = countryB ? (countsById.get(countryB.id) ?? null) : null;

  const rankedCountries = React.useMemo(
    () =>
      [...countries]
        .map((c) => ({ country: c, counts: countsById.get(c.id)! }))
        .sort((a, b) => {
          switch (rankingDomain) {
            case 'air':
              return (
                b.counts.air - a.counts.air ||
                a.country.globalRank - b.country.globalRank
              );
            case 'navy':
              return (
                b.counts.navy - a.counts.navy ||
                a.country.globalRank - b.country.globalRank
              );
            case 'land':
              return (
                b.counts.land - a.counts.land ||
                a.country.globalRank - b.country.globalRank
              );
            case 'airdef':
              return (
                b.counts.airDef - a.counts.airDef ||
                a.country.globalRank - b.country.globalRank
              );
            case 'drones':
              return (
                b.counts.drones - a.counts.drones ||
                a.country.globalRank - b.country.globalRank
              );
            case 'budget':
              return (
                b.country.economy.budgetNumericBillions -
                  a.country.economy.budgetNumericBillions ||
                a.country.globalRank - b.country.globalRank
              );
            default:
              return a.country.globalRank - b.country.globalRank;
          }
        }),
    [countries, countsById, rankingDomain]
  );

  const cAStats = sumCoalition(coalitionA);
  const cBStats = sumCoalition(coalitionB);

  const swapCountries = () => {
    if (!countryA || !countryB) return;
    setCountryAId(countryB.id);
    setCountryBId(countryA.id);
  };

  const applyPreset = (kind: 'rank' | 'region' | 'budget') => {
    if (!countryA) return;
    const [candidate] = countries
      .filter((country) => country.id !== countryA.id)
      .map((country) => ({
        country,
        score:
          kind === 'rank'
            ? Math.abs(country.globalRank - countryA.globalRank)
            : kind === 'region'
              ? (country.region === countryA.region ? 0 : 1000) +
                Math.abs(country.globalRank - countryA.globalRank) / 100
              : Math.abs(
                  country.economy.budgetNumericBillions -
                    countryA.economy.budgetNumericBillions
                ),
      }))
      .sort((a, b) => a.score - b.score);
    if (candidate) setCountryBId(candidate.country.id);
  };

  const copyMatchup = async () => {
    if (!countryA || !countryB) return;
    const text = [
      `AEGIS matchup: ${countryA.name} vs ${countryB.name}`,
      `- Global rank: #${countryA.globalRank} vs #${countryB.globalRank}`,
      `- Defense budget: ${countryA.economy.defenseBudget} vs ${countryB.economy.defenseBudget}`,
      `- GDP share: ${countryA.economy.gdpShare} vs ${countryB.economy.gdpShare}`,
      `- Active personnel: ${countryA.activePersonnel} vs ${countryB.activePersonnel}`,
      `- Right Track: ${countryA.rightTrack.score}/100 vs ${countryB.rightTrack.score}/100`,
      `- Catalogued systems: ${countryA.inventory.length} vs ${countryB.inventory.length}`,
      '',
      `Shared view: ${window.location.href}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMatchup(true);
      window.setTimeout(() => setCopiedMatchup(false), 2000);
    } catch {
      // Clipboard unavailable (insecure context).
    }
  };

  const ratingText = (value: number) =>
    value > 0 ? `${value.toFixed(1)} / 10` : 'Unrated';
  const ratingBar = (value: number) => (value > 0 ? value * 10 : 0);

  const rankingValue = (
    country: CountryDossier,
    counts: ReturnType<typeof domainCounts>
  ) => {
    if (rankingDomain === 'overall') return `GFP #${country.globalRank}`;
    if (rankingDomain === 'budget') {
      return country.economy.budgetNumericBillions > 0
        ? country.economy.defenseBudget
        : 'No data';
    }
    const value =
      rankingDomain === 'air'
        ? counts.air
        : rankingDomain === 'navy'
          ? counts.navy
          : rankingDomain === 'land'
            ? counts.land
            : rankingDomain === 'airdef'
              ? counts.airDef
              : counts.drones;
    return value > 0 ? `${value} types` : 'No data';
  };

  return (
    <div className="space-y-6">
      {/* Header & 3-Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Tactical Matchup &amp; Coalition Builder
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Compare 1v1 nations, build multi-nation alliances, or duel weapon
            systems.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10 self-start sm:self-auto">
          <button
            onClick={() => setMode('countries')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'countries'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            1v1 Nations
          </button>
          <button
            onClick={() => setMode('coalition')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'coalition'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            Coalitions
          </button>
          <button
            onClick={() => setMode('equipment')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'equipment'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            Equipment
          </button>
          <button
            onClick={() => setMode('rankings')}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              mode === 'rankings'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            Rankings
          </button>
        </div>
      </div>

      {mode === 'countries' && countryA && countryB && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] gap-2 sm:gap-3 items-center">
            <CustomDropdown
              options={countryOptions}
              selectedId={countryA.id}
              onSelect={setCountryAId}
            />
            <button
              type="button"
              onClick={swapCountries}
              aria-label="Swap countries"
              title="Swap sides"
              className="justify-self-center w-8 h-8 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center text-slate-500 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
            <CustomDropdown
              options={countryOptions}
              selectedId={countryB.id}
              onSelect={setCountryBId}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <span>Quick matchup:</span>
            {(
              [
                { id: 'rank', label: 'Closest rank' },
                { id: 'region', label: 'Same region' },
                { id: 'budget', label: 'Nearest budget' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.id)}
                className="px-2.5 py-1 rounded-full border border-white/80 dark:border-white/10 bg-white/60 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={copyMatchup}
              className="ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/80 dark:border-white/10 bg-white/60 dark:bg-white/[0.05] hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              {copiedMatchup ? 'Copied' : 'Copy matchup'}
            </button>
          </div>

          <div className="glass-card rounded-3xl overflow-hidden">
            {[
              {
                label: 'Global Power Rank',
                a: `#${countryA.globalRank} (${countryA.powerTrend})`,
                b: `#${countryB.globalRank} (${countryB.powerTrend})`,
              },
              {
                label: 'Right Track Score',
                a:
                  countryA.rightTrack.score > 0
                    ? `${countryA.rightTrack.score} / 100`
                    : 'No data',
                b:
                  countryB.rightTrack.score > 0
                    ? `${countryB.rightTrack.score} / 100`
                    : 'No data',
                barA: countryA.rightTrack.score,
                barB: countryB.rightTrack.score,
              },
              {
                label: 'Defense Budget',
                a: countryA.economy.defenseBudget,
                b: countryB.economy.defenseBudget,
              },
              {
                label: 'GDP Share',
                a: countryA.economy.gdpShare,
                b: countryB.economy.gdpShare,
              },
              {
                label: 'Active Personnel',
                a: countryA.activePersonnel,
                b: countryB.activePersonnel,
              },
              {
                label: 'Modernization Pace',
                a: `${countryA.rightTrack.modernization}/100`,
                b: `${countryB.rightTrack.modernization}/100`,
                barA: countryA.rightTrack.modernization,
                barB: countryB.rightTrack.modernization,
              },
              {
                label: 'Supply Resilience',
                a: `${countryA.rightTrack.supplyResilience}/100`,
                b: `${countryB.rightTrack.supplyResilience}/100`,
                barA: countryA.rightTrack.supplyResilience,
                barB: countryB.rightTrack.supplyResilience,
              },
              ...(cADomains && cBDomains
                ? [
                    {
                      label: 'Air Force Types',
                      a: `${cADomains.air} (${cADomains.fighters} fighters)`,
                      b: `${cBDomains.air} (${cBDomains.fighters} fighters)`,
                    },
                    {
                      label: 'Naval Fleet Types',
                      a: `${cADomains.navy} types`,
                      b: `${cBDomains.navy} types`,
                    },
                    {
                      label: 'Ground & Armor Types',
                      a: `${cADomains.land} (${cADomains.tanks} MBTs)`,
                      b: `${cBDomains.land} (${cBDomains.tanks} MBTs)`,
                    },
                    {
                      label: 'Air Defense Systems',
                      a: `${cADomains.airDef} systems`,
                      b: `${cBDomains.airDef} systems`,
                    },
                    {
                      label: 'Drone Types',
                      a: `${cADomains.drones} systems`,
                      b: `${cBDomains.drones} systems`,
                    },
                  ]
                : []),
            ].map((row, idx) => (
              <div
                key={row.label}
                className={`px-4 sm:px-6 py-3.5 ${
                  idx !== 0
                    ? 'border-t border-slate-200/60 dark:border-white/10'
                    : ''
                }`}
              >
                <div className="grid grid-cols-3 items-center text-xs sm:text-sm">
                  <div className="font-mono font-semibold text-slate-900 dark:text-white">
                    {row.a}
                  </div>
                  <div className="text-center font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="text-right font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                    {row.b}
                  </div>
                </div>
                {typeof row.barA === 'number' &&
                  typeof row.barB === 'number' && (
                    <div className="grid grid-cols-2 gap-4 mt-2">
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden flex justify-end">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${row.barA}%` }}
                        />
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${row.barB}%` }}
                        />
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'rankings' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'overall', label: 'Overall Power (GFP)' },
                { id: 'air', label: 'Air Force' },
                { id: 'navy', label: 'Naval Fleet' },
                { id: 'land', label: 'Ground & Armor' },
                { id: 'airdef', label: 'Air Defense & MANPADS' },
                { id: 'drones', label: 'Drones & UAVs' },
                { id: 'budget', label: 'Defense Budget ($B)' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                onClick={() => setRankingDomain(d.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-mono border transition cursor-pointer ${
                  rankingDomain === d.id
                    ? 'bg-indigo-600 text-white border-transparent shadow-xs'
                    : 'glass-card text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            Ranked by catalogued equipment types for the selected domain - not
            unit counts.
          </p>

          <div className="glass-card rounded-3xl overflow-hidden">
            {rankedCountries.map(({ country: c, counts }, idx) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onSelectCountry(c.id)}
                aria-label={`Open ${c.name} dossier`}
                className={`w-full text-left px-4 sm:px-6 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm transition hover:bg-white/60 dark:hover:bg-white/[0.05] cursor-pointer ${
                  idx !== 0
                    ? 'border-t border-slate-200/60 dark:border-white/10'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-right font-mono font-bold text-slate-500 dark:text-slate-400">
                    #{idx + 1}
                  </span>
                  <Flag
                    iso2={REGISTRY_BY_ID[c.id]?.iso2 ?? 'UN'}
                    className="w-6 h-4 rounded-[2px] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white truncate">
                      {c.name}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      GFP #{c.globalRank} · {c.economy.defenseBudget} ·{' '}
                      {c.activePersonnel} troops
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4 font-mono text-xs shrink-0">
                  <span className="hidden sm:inline text-sky-600 dark:text-sky-400">
                    Air {counts.air}
                  </span>
                  <span className="hidden sm:inline text-indigo-600 dark:text-indigo-400">
                    Navy {counts.navy}
                  </span>
                  <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400">
                    Land {counts.land}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full font-bold ${
                      rankingValue(c, counts) === 'No data'
                        ? 'bg-slate-500/10 text-slate-500 dark:text-slate-400'
                        : 'bg-slate-900/5 dark:bg-white/10 text-slate-900 dark:text-white'
                    }`}
                  >
                    {rankingValue(c, counts)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'coalition' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Coalition Alpha Picker */}
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <p className="text-xs font-mono uppercase tracking-wider text-emerald-600 dark:text-emerald-400 font-bold">
                Coalition Alpha ({cAStats.members.length} Nations)
              </p>
              <div className="flex flex-wrap gap-2">
                {countries.map((c) => {
                  const active = coalitionA.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() =>
                        toggleCoalitionMember(coalitionA, setCoalitionA, c.id)
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border-emerald-500/40'
                          : 'bg-white/50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-400 border-white dark:border-white/10'
                      }`}
                    >
                      <Flag
                        iso2={REGISTRY_BY_ID[c.id]?.iso2 ?? 'UN'}
                        className="inline-block w-4 h-3 rounded-[2px] mr-1 align-[-1px]"
                      />
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Coalition Beta Picker */}
            <div className="glass-card rounded-3xl p-5 space-y-3">
              <p className="text-xs font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400 font-bold">
                Coalition Beta ({cBStats.members.length} Nations)
              </p>
              <div className="flex flex-wrap gap-2">
                {countries.map((c) => {
                  const active = coalitionB.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() =>
                        toggleCoalitionMember(coalitionB, setCoalitionB, c.id)
                      }
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
                        active
                          ? 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-300 border-indigo-500/40'
                          : 'bg-white/50 dark:bg-white/[0.04] text-slate-600 dark:text-slate-400 border-white dark:border-white/10'
                      }`}
                    >
                      <Flag
                        iso2={REGISTRY_BY_ID[c.id]?.iso2 ?? 'UN'}
                        className="inline-block w-4 h-3 rounded-[2px] mr-1 align-[-1px]"
                      />
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Combined Alliance Totals */}
          <div className="glass-card rounded-3xl overflow-hidden">
            {[
              {
                label: 'Combined Defense Budget',
                a: formatBillions(cAStats.totalBudget),
                b: formatBillions(cBStats.totalBudget),
              },
              {
                label: 'Combined Active Troops',
                a: formatPersonnel(cAStats.totalTroops),
                b: formatPersonnel(cBStats.totalTroops),
              },
              {
                label: 'Avg. Right Track Score',
                a: cAStats.scoredCount
                  ? `${cAStats.avgTrack} / 100`
                  : 'No data',
                b: cBStats.scoredCount
                  ? `${cBStats.avgTrack} / 100`
                  : 'No data',
                barA: cAStats.avgTrack,
                barB: cBStats.avgTrack,
              },
              {
                label: 'Tracked Major Platforms',
                a: `${cAStats.totalSystems} Systems`,
                b: `${cBStats.totalSystems} Systems`,
              },
            ].map((row, idx) => (
              <div
                key={row.label}
                className={`px-4 sm:px-6 py-4 ${
                  idx !== 0
                    ? 'border-t border-slate-200/60 dark:border-white/10'
                    : ''
                }`}
              >
                <div className="grid grid-cols-3 items-center text-xs sm:text-sm">
                  <div className="font-mono font-bold text-slate-900 dark:text-white">
                    {row.a}
                  </div>
                  <div className="text-center font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="text-right font-mono font-bold text-indigo-600 dark:text-indigo-300">
                    {row.b}
                  </div>
                </div>
                {typeof row.barA === 'number' &&
                  typeof row.barB === 'number' && (
                    <div className="grid grid-cols-2 gap-4 mt-2">
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden flex justify-end">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${row.barA}%` }}
                        />
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${row.barB}%` }}
                        />
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>
        </div>
      )}

      {mode === 'equipment' && equipA && equipB && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CustomDropdown
              options={equipmentOptions}
              selectedId={equipA.id}
              onSelect={(id) => {
                // Picking the other side's system swaps them instead of
                // comparing a system with itself.
                if (id === equipBId) setEquipBId(equipAId);
                setEquipAId(id);
              }}
            />
            <CustomDropdown
              options={equipmentOptions}
              selectedId={equipB.id}
              onSelect={(id) => {
                if (id === equipAId) setEquipAId(equipBId);
                setEquipBId(id);
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[equipA, equipB].map((eq) => (
              <button
                type="button"
                key={eq.id}
                onClick={() => onSelectEquipment(eq)}
                aria-label={`Inspect ${eq.name}`}
                className="glass-card rounded-3xl overflow-hidden cursor-pointer hover:shadow-xl transition text-left w-full"
              >
                <div className="relative h-44">
                  <img
                    src={eq.imageUrl}
                    alt={eq.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                    <div>
                      <p className="text-[11px] font-mono text-indigo-300 uppercase">
                        {eq.manufacturer}
                      </p>
                      <h3 className="text-base font-bold text-white">
                        {eq.name}
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/20 border border-white/25 backdrop-blur-md font-mono text-xs font-bold text-white flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-emerald-300" />
                      {eq.ratings.overall > 0
                        ? eq.ratings.overall.toFixed(1)
                        : 'NR'}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="glass-card rounded-3xl overflow-hidden">
            {[
              { label: 'Unit Cost', a: equipA.unitCost, b: equipB.unitCost },
              { label: 'Verdict', a: equipA.verdict, b: equipB.verdict },
              {
                label: 'Capability',
                a: ratingText(equipA.ratings.capability),
                b: ratingText(equipB.ratings.capability),
                barA: ratingBar(equipA.ratings.capability),
                barB: ratingBar(equipB.ratings.capability),
              },
              {
                label: 'Reliability',
                a: ratingText(equipA.ratings.reliability),
                b: ratingText(equipB.ratings.reliability),
                barA: ratingBar(equipA.ratings.reliability),
                barB: ratingBar(equipB.ratings.reliability),
              },
              {
                label: 'Cost Efficiency',
                a: ratingText(equipA.ratings.costEfficiency),
                b: ratingText(equipB.ratings.costEfficiency),
                barA: ratingBar(equipA.ratings.costEfficiency),
                barB: ratingBar(equipB.ratings.costEfficiency),
              },
              {
                label: 'Combat Proven',
                a: ratingText(equipA.ratings.combatProven),
                b: ratingText(equipB.ratings.combatProven),
                barA: ratingBar(equipA.ratings.combatProven),
                barB: ratingBar(equipB.ratings.combatProven),
              },
            ].map((row, idx) => (
              <div
                key={row.label}
                className={`px-4 sm:px-6 py-3.5 ${
                  idx !== 0
                    ? 'border-t border-slate-200/60 dark:border-white/10'
                    : ''
                }`}
              >
                <div className="grid grid-cols-3 items-center text-xs sm:text-sm">
                  <div className="font-mono font-semibold text-slate-900 dark:text-white">
                    {row.a}
                  </div>
                  <div className="text-center font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {row.label}
                  </div>
                  <div className="text-right font-mono font-semibold text-indigo-600 dark:text-indigo-300">
                    {row.b}
                  </div>
                </div>
                {typeof row.barA === 'number' &&
                  typeof row.barB === 'number' && (
                    <div className="grid grid-cols-2 gap-4 mt-2">
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden flex justify-end">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${row.barA}%` }}
                        />
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-indigo-500"
                          style={{ width: `${row.barB}%` }}
                        />
                      </div>
                    </div>
                  )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
