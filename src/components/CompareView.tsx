import React, { useState, useRef, useEffect } from 'react';
import {
  Globe,
  Crosshair,
  ArrowLeftRight,
  Award,
  ChevronDown,
  Check,
  Users,
} from 'lucide-react';
import type { CountryDossier, Equipment, EquipmentCategory } from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { equipmentPriority, groupForEquipment } from '../lib/categories';

interface CompareViewProps {
  countries: CountryDossier[];
  equipmentList: Equipment[];
  onSelectEquipment: (equipment: Equipment) => void;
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

  const selected = options.find((o) => o.id === selectedId) ?? options[0];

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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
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
        <div className="absolute left-0 right-0 mt-2 z-30 glass-shell rounded-2xl p-1.5 shadow-2xl max-h-64 overflow-y-auto">
          {options.length > 12 && (
            <div className="sticky top-0 z-10 pb-1.5">
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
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
                onClick={() => {
                  onSelect(opt.id);
                  setOpen(false);
                  setQuery('');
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
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {opt.sublabel}
                    </p>
                  </div>
                </div>
                {isActive && <Check className="w-4 h-4 text-indigo-500 shrink-0" />}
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
}) => {
  const [mode, setMode] = useState<
    'countries' | 'coalition' | 'equipment' | 'rankings'
  >('countries');
  const [rankingDomain, setRankingDomain] = useState<
    'overall' | 'air' | 'navy' | 'land' | 'airdef' | 'drones' | 'budget'
  >('overall');
  const [countryAId, setCountryAId] = useState<string>(countries[0]?.id ?? '');
  const [countryBId, setCountryBId] = useState<string>(
    countries[3]?.id ?? countries[1]?.id ?? ''
  );
  const [coalitionA, setCoalitionA] = useState<string[]>(['mar', 'fra']);
  const [coalitionB, setCoalitionB] = useState<string[]>(['pol', 'kor']);
  const [equipAId, setEquipAId] = useState<string>(equipmentList[0]?.id ?? '');
  const [equipBId, setEquipBId] = useState<string>(equipmentList[1]?.id ?? '');

  const countryA = countries.find((c) => c.id === countryAId) ?? countries[0];
  const countryB = countries.find((c) => c.id === countryBId) ?? countries[1];
  const equipA = equipmentList.find((e) => e.id === equipAId) ?? equipmentList[0];
  const equipB = equipmentList.find((e) => e.id === equipBId) ?? equipmentList[1];

  const countryOptions: DropdownOption[] = countries.map((c) => ({
    id: c.id,
    label: c.name,
    sublabel: `Rank #${c.globalRank} · Track ${c.rightTrack.score}/100 · ${c.economy.defenseBudget}`,
    flagIso2: REGISTRY_BY_ID[c.id]?.iso2 ?? 'UN',
  }));

  const equipmentOptions: DropdownOption[] = [...equipmentList]
    .sort((a, b) => equipmentPriority(b) - equipmentPriority(a))
    .map((eq) => ({
      id: eq.id,
      label: eq.name,
      sublabel: `${eq.category ?? eq.branch} · ${eq.role} · ${
        eq.ratings.overall > 0 ? `${eq.ratings.overall.toFixed(1)}/10` : 'Unrated'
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
    const avgTrack = members.length
      ? Math.round(
          members.reduce((acc, c) => acc + c.rightTrack.score, 0) /
            members.length
        )
      : 0;
    const totalSystems = members.reduce(
      (acc, c) => acc + c.inventory.length,
      0
    );
    return { members, totalBudget, totalTroops, avgTrack, totalSystems };
  };

  const equipById = React.useMemo(
    () => new Map(equipmentList.map((e) => [e.id, e])),
    [equipmentList]
  );

  const domainCounts = (country: CountryDossier) => {
    let air = 0;
    let navy = 0;
    let land = 0;
    let airDef = 0;
    let drones = 0;
    let fighters = 0;
    let tanks = 0;
    const isCat = (cat: EquipmentCategory | undefined, target: EquipmentCategory) =>
      cat === target;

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
  };

  const cADomains = countryA ? domainCounts(countryA) : null;
  const cBDomains = countryB ? domainCounts(countryB) : null;

  const rankedCountries = [...countries]
    .map((c) => ({ country: c, counts: domainCounts(c) }))
    .sort((a, b) => {
      switch (rankingDomain) {
        case 'air':
          return b.counts.air - a.counts.air;
        case 'navy':
          return b.counts.navy - a.counts.navy;
        case 'land':
          return b.counts.land - a.counts.land;
        case 'airdef':
          return b.counts.airDef - a.counts.airDef;
        case 'drones':
          return b.counts.drones - a.counts.drones;
        case 'budget':
          return b.country.economy.budgetNumericBillions - a.country.economy.budgetNumericBillions;
        default:
          return a.country.globalRank - b.country.globalRank;
      }
    });

  const cAStats = sumCoalition(coalitionA);
  const cBStats = sumCoalition(coalitionB);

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
            Compare 1v1 nations, build multi-nation alliances, or duel weapon systems.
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <CustomDropdown
              options={countryOptions}
              selectedId={countryA.id}
              onSelect={setCountryAId}
            />
            <CustomDropdown
              options={countryOptions}
              selectedId={countryB.id}
              onSelect={setCountryBId}
            />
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
                a: `${countryA.rightTrack.score} / 100`,
                b: `${countryB.rightTrack.score} / 100`,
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
                      label: 'Air Force Platforms',
                      a: `${cADomains.air} (${cADomains.fighters} fighters)`,
                      b: `${cBDomains.air} (${cBDomains.fighters} fighters)`,
                    },
                    {
                      label: 'Naval Fleet Classes',
                      a: `${cADomains.navy} classes`,
                      b: `${cBDomains.navy} classes`,
                    },
                    {
                      label: 'Ground & Armor',
                      a: `${cADomains.land} (${cADomains.tanks} MBTs)`,
                      b: `${cBDomains.land} (${cBDomains.tanks} MBTs)`,
                    },
                    {
                      label: 'Air Defense & MANPADS',
                      a: `${cADomains.airDef} systems`,
                      b: `${cBDomains.airDef} systems`,
                    },
                    {
                      label: 'Drones & UAVs',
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
                {typeof row.barA === 'number' && typeof row.barB === 'number' && (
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

          <div className="glass-card rounded-3xl overflow-hidden">
            {rankedCountries.map(({ country: c, counts }, idx) => (
              <div
                key={c.id}
                className={`px-4 sm:px-6 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm ${
                  idx !== 0
                    ? 'border-t border-slate-200/60 dark:border-white/10'
                    : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-right font-mono font-bold text-slate-400">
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
                    <p className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      GFP #{c.globalRank} · {c.economy.defenseBudget} · {c.activePersonnel} troops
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
                  <span className="px-2.5 py-1 rounded-full bg-slate-900/5 dark:bg-white/10 font-bold text-slate-900 dark:text-white">
                    {rankingDomain === 'overall'
                      ? `GFP #${c.globalRank}`
                      : rankingDomain === 'budget'
                      ? c.economy.defenseBudget
                      : rankingDomain === 'air'
                      ? `${counts.air} Air`
                      : rankingDomain === 'navy'
                      ? `${counts.navy} Navy`
                      : rankingDomain === 'land'
                      ? `${counts.land} Land`
                      : rankingDomain === 'airdef'
                      ? `${counts.airDef} AD`
                      : `${counts.drones} UAV`}
                  </span>
                </div>
              </div>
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
                      {c.flag} {c.name}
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
                      {c.flag} {c.name}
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
                a: `$${cAStats.totalBudget.toFixed(1)}B`,
                b: `$${cBStats.totalBudget.toFixed(1)}B`,
              },
              {
                label: 'Combined Active Troops',
                a: cAStats.totalTroops.toLocaleString(),
                b: cBStats.totalTroops.toLocaleString(),
              },
              {
                label: 'Avg. Right Track Score',
                a: `${cAStats.avgTrack} / 100`,
                b: `${cBStats.avgTrack} / 100`,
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
                {typeof row.barA === 'number' && typeof row.barB === 'number' && (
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
              onSelect={setEquipAId}
            />
            <CustomDropdown
              options={equipmentOptions}
              selectedId={equipB.id}
              onSelect={setEquipBId}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[equipA, equipB].map((eq) => (
              <div
                key={eq.id}
                onClick={() => onSelectEquipment(eq)}
                className="glass-card rounded-3xl overflow-hidden cursor-pointer hover:shadow-xl transition"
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
                      <p className="text-[10px] font-mono text-indigo-300 uppercase">
                        {eq.manufacturer}
                      </p>
                      <h3 className="text-base font-bold text-white">
                        {eq.name}
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/20 border border-white/25 backdrop-blur-md font-mono text-xs font-bold text-white flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-emerald-300" />
                      {eq.ratings.overall.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="glass-card rounded-3xl overflow-hidden">
            {[
              { label: 'Unit Cost', a: equipA.unitCost, b: equipB.unitCost },
              { label: 'Verdict', a: equipA.verdict, b: equipB.verdict },
              {
                label: 'Capability',
                a: `${equipA.ratings.capability.toFixed(1)} / 10`,
                b: `${equipB.ratings.capability.toFixed(1)} / 10`,
                barA: equipA.ratings.capability * 10,
                barB: equipB.ratings.capability * 10,
              },
              {
                label: 'Reliability',
                a: `${equipA.ratings.reliability.toFixed(1)} / 10`,
                b: `${equipB.ratings.reliability.toFixed(1)} / 10`,
                barA: equipA.ratings.reliability * 10,
                barB: equipB.ratings.reliability * 10,
              },
              {
                label: 'Cost Efficiency',
                a: `${equipA.ratings.costEfficiency.toFixed(1)} / 10`,
                b: `${equipB.ratings.costEfficiency.toFixed(1)} / 10`,
                barA: equipA.ratings.costEfficiency * 10,
                barB: equipB.ratings.costEfficiency * 10,
              },
              {
                label: 'Combat Proven',
                a: `${equipA.ratings.combatProven.toFixed(1)} / 10`,
                b: `${equipB.ratings.combatProven.toFixed(1)} / 10`,
                barA: equipA.ratings.combatProven * 10,
                barB: equipB.ratings.combatProven * 10,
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