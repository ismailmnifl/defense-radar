import React, { useState } from 'react';
import {
  Plane,
  Shield,
  Anchor,
  Crosshair,
  TrendingUp,
  Coins,
  Users,
  Layers,
  ChevronRight,
  Star,
  Award,
  RefreshCw,
  Radio,
} from 'lucide-react';
import type {
  CountryDossier as CountryDossierType,
  Equipment,
  MilitaryBranch,
  ProcurementDeal,
} from '../types/defense';
import { CountrySwitcher } from './CountrySwitcher';
import { SafeImage } from './SafeImage';
import { Flag } from './Flag';
import { DealModal, type DealWithContext } from './DealModal';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { upgradeImageWidth } from '../lib/images';

interface CountryDossierProps {
  countries: CountryDossierType[];
  selectedCountryId: string;
  onSelectCountry: (id: string) => void;
  equipmentList: Equipment[];
  onSelectEquipment: (equipment: Equipment) => void;
  watchlist: string[];
  onToggleWatchlist: (id: string) => void;
  onSyncArsenal: (countryId: string) => void;
  isSyncingArsenal: boolean;
}

type DossierTab = 'All' | MilitaryBranch | 'Deals' | 'In Talks' | 'Small Arms';

const TABS: { id: DossierTab; label: string; icon: React.ReactNode }[] = [
  { id: 'All', label: 'All Branches', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'Air Force', label: 'Air Force', icon: <Plane className="w-3.5 h-3.5" /> },
  { id: 'Ground Troops', label: 'Ground Troops', icon: <Shield className="w-3.5 h-3.5" /> },
  { id: 'Navy', label: 'Navy', icon: <Anchor className="w-3.5 h-3.5" /> },
  { id: 'Small Arms', label: 'Small Arms & Systems', icon: <Crosshair className="w-3.5 h-3.5" /> },
  { id: 'In Talks', label: 'In Talks & Rumors', icon: <Radio className="w-3.5 h-3.5" /> },
  { id: 'Deals', label: 'Active Deals', icon: <TrendingUp className="w-3.5 h-3.5" /> },
];

export const CountryDossier: React.FC<CountryDossierProps> = ({
  countries,
  selectedCountryId,
  onSelectCountry,
  equipmentList,
  onSelectEquipment,
  watchlist,
  onToggleWatchlist,
  onSyncArsenal,
  isSyncingArsenal,
}) => {
  const [activeTab, setActiveTab] = useState<DossierTab>('All');
  const [expandedInventory, setExpandedInventory] = useState<Record<string, number>>({});
  const [selectedDeal, setSelectedDeal] = useState<DealWithContext | null>(null);

  const country =
    countries.find((c) => c.id === selectedCountryId) ?? countries[0];

  const isStarred = watchlist.includes(country.id);

  const getEquipment = (id: string) =>
    equipmentList.find((e) => e.id === id);

  /**
   * Exclusive display group per inventory item: an item appears in exactly one
   * tab. Equipment type wins over the source page's service so helicopters land
   * in Air Force and rifles in Small Arms.
   */
  const groupOf = (item: CountryDossierType['inventory'][number]): DossierTab => {
    const category = getEquipment(item.equipmentId)?.category;
    if (category === 'Small Arms') return 'Small Arms';
    if (
      category === 'Combat Aircraft' ||
      category === 'Helicopters' ||
      category === 'Drones'
    )
      return 'Air Force';
    if (category === 'Naval') return 'Navy';
    return item.branch;
  };

  const filteredInventory =
    activeTab === 'All'
      ? country.inventory
      : activeTab === 'Deals' || activeTab === 'In Talks'
      ? []
      : country.inventory.filter((item) => groupOf(item) === activeTab);

  const rumorDeals = country.deals.filter(
    (deal) => deal.stage === 'Rumor' || deal.stage === 'In Talks'
  );

  const tabCount = (tab: DossierTab): number => {
    if (tab === 'All') return country.inventory.length;
    if (tab === 'Deals') return country.deals.length;
    if (tab === 'In Talks') return rumorDeals.length;
    return country.inventory.filter((item) => groupOf(item) === tab).length;
  };

  // Keyed by country + tab so switching country resets the visible page.
  const inventoryKey = `${country.id}:${activeTab}`;
  const visibleInventory = expandedInventory[inventoryKey] ?? 24;

  // Circular gauge math
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset =
    circumference - (country.rightTrack.score / 100) * circumference;

  // 5-Year Budget Bar Chart Scaling
  const maxBudget = Math.max(
    ...country.budgetHistory.map((b) => b.amountBillions),
    1
  );

  const supplierColors = [
    'bg-indigo-500',
    'bg-sky-500',
    'bg-emerald-500',
    'bg-amber-500',
  ];

  const statusBadge = (status: string) => {
    switch (status) {
      case 'Active':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'On Order':
      case 'Delivering':
        return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
      case 'Rumored':
      case 'Rumor':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
    }
  };

  const trackAxes = [
    { label: 'Modernization Pace', value: country.rightTrack.modernization },
    { label: 'Force Balance', value: country.rightTrack.forceBalance },
    { label: 'Supply Resilience', value: country.rightTrack.supplyResilience },
    { label: 'Econ. Sustainability', value: country.rightTrack.sustainability },
  ];

  const confidenceBadge = (confidence?: ProcurementDeal['confidence']) => {
    switch (confidence) {
      case 'Confirmed':
        return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
      case 'Likely':
        return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
      case 'Unverified':
        return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
      default:
        return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
    }
  };

  const renderDealCard = (deal: ProcurementDeal) => (
    <div
      key={deal.id}
      role="button"
      tabIndex={0}
      onClick={() =>
        setSelectedDeal({
          ...deal,
          countryId: country.id,
          countryName: country.name,
          countryFlag: country.flag,
        })
      }
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          setSelectedDeal({
            ...deal,
            countryId: country.id,
            countryName: country.name,
            countryFlag: country.flag,
          });
        }
      }}
      className="glass-card rounded-3xl p-5 flex flex-col justify-between gap-4 cursor-pointer hover:shadow-lg transition"
    >
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${statusBadge(
                deal.stage
              )}`}
            >
              {deal.stage}
            </span>
            {deal.confidence && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${confidenceBadge(
                  deal.confidence
                )}`}
              >
                {deal.confidence}
              </span>
            )}
          </div>
          <span className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400">
            {deal.value}
          </span>
        </div>
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          {deal.title}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
          {deal.summary}
        </p>
        {deal.source && (
          <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
            Source: {deal.source}
          </p>
        )}
      </div>
      <div className="pt-3 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
        <span>{deal.supplier}</span>
        <span>
          {deal.branch} · {deal.date}
        </span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Command Deck: country switcher */}
      <CountrySwitcher
        countries={countries}
        selectedId={country.id}
        onSelect={(id) => {
          onSelectCountry(id);
          setActiveTab('All');
        }}
        watchlist={watchlist}
        onToggleWatchlist={onToggleWatchlist}
      />

      {/* Military Branch Tabs + Full Arsenal Sync Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 sm:pb-0 sm:flex-wrap sm:overflow-visible">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium whitespace-nowrap border transition cursor-pointer ${
                  isActive
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent shadow-sm'
                    : 'glass-card text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 rounded-full text-[10px] font-mono ${
                    isActive ? 'bg-white/20 dark:bg-slate-900/15' : 'bg-slate-500/10'
                  }`}
                >
                  {tabCount(tab.id)}
                </span>
              </button>
            );
          })}
        </div>

        {country.dataStatus !== 'generated' && (
          <button
            onClick={() => onSyncArsenal(country.id)}
            disabled={isSyncingArsenal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md shadow-indigo-500/20 transition cursor-pointer disabled:opacity-50 self-start sm:self-auto shrink-0"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isSyncingArsenal ? 'animate-spin' : ''}`}
            />
            <span>
              {isSyncingArsenal
                ? `Pulling ${country.name} Arsenal...`
                : `Sync Full ${country.name} Arsenal (${country.inventory.length})`}
            </span>
          </button>
        )}
      </div>

      {/* Bento Hero: Country Overview + Economy + Right Track HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 Cols: Hero Image & Defense Economy */}
        <div className="lg:col-span-7 glass-card rounded-3xl overflow-hidden flex flex-col">
          <div className="relative h-48 sm:h-56 overflow-hidden">
            <SafeImage
              src={upgradeImageWidth(country.heroImageUrl)}
              alt={country.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

            {/* Top Badges: Global Rank + Watchlist Star */}
            <div className="absolute top-4 left-5 right-5 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-md text-[11px] font-mono font-semibold text-white">
                <Award className="w-3.5 h-3.5 text-amber-300" />
                Global Rank #{country.globalRank} · {country.powerTrend}
              </span>

              <button
                onClick={() => onToggleWatchlist(country.id)}
                className="w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 border border-white/25 backdrop-blur-md flex items-center justify-center transition cursor-pointer"
                title={isStarred ? 'Remove from Watchlist' : 'Add to Watchlist'}
              >
                <Star
                  className={`w-4 h-4 ${
                    isStarred
                      ? 'text-amber-300 fill-amber-300'
                      : 'text-white'
                  }`}
                />
              </button>
            </div>

            <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-mono uppercase tracking-widest text-indigo-300">
                  {country.code} // {country.region}
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold text-white flex items-center gap-2.5 mt-0.5">
                  <Flag
                    iso2={REGISTRY_BY_ID[country.id]?.iso2 ?? 'UN'}
                    className="w-9 h-6 rounded shadow-md ring-1 ring-white/30"
                  />
                  <span>{country.name}</span>
                </h1>
              </div>

              <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/15 border border-white/20 backdrop-blur-md">
                <Users className="w-4 h-4 text-sky-300" />
                <div>
                  <p className="text-[9px] font-mono uppercase text-slate-200">
                    Active Troops
                  </p>
                  <p className="text-xs font-mono font-bold text-white">
                    {country.activePersonnel}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Defense Economy + SIPRI 5-Year Chart + Supplier Dependency */}
          <div className="p-5 flex-1 flex flex-col justify-between gap-5">
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <Coins className="w-3 h-3 text-indigo-500" /> 2026 Budget
                </p>
                <p className="text-sm sm:text-base font-mono font-bold text-slate-900 dark:text-white mt-1">
                  {country.economy.defenseBudget}
                </p>
              </div>
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  GDP Share
                </p>
                <p className="text-sm sm:text-base font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-1">
                  {country.economy.gdpShare}
                </p>
              </div>
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  YoY Trend
                </p>
                <p className="text-sm sm:text-base font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                  {country.economy.budgetTrend}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-white dark:border-white/10 p-3.5">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  5-Year Defense Spending ($B)
                </p>
                <div className="flex items-end justify-between gap-2 h-20 pt-2">
                  {country.budgetHistory.map((pt, i) => {
                    const heightPct = Math.max(
                      18,
                      Math.round((pt.amountBillions / maxBudget) * 100)
                    );
                    const isLast = i === country.budgetHistory.length - 1;
                    return (
                      <div
                        key={pt.year}
                        className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                      >
                        <span className="text-[9px] font-mono font-semibold text-slate-700 dark:text-slate-300">
                          ${pt.amountBillions}
                        </span>
                        <div
                          className={`w-full rounded-t-lg transition-all ${
                            isLast
                              ? 'bg-indigo-500'
                              : 'bg-indigo-500/35 dark:bg-indigo-400/30'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[9px] font-mono text-slate-400">
                          {pt.year.slice(2)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-white/60 dark:bg-white/[0.03] border border-white dark:border-white/10 p-3.5 flex flex-col justify-between">
                <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Arms Supply Dependency
                </p>
                <div className="h-3 w-full rounded-full overflow-hidden flex gap-0.5 my-1">
                  {country.suppliers.map((sup, i) => (
                    <div
                      key={sup.country}
                      className={`h-full ${
                        supplierColors[i % supplierColors.length]
                      }`}
                      style={{ width: `${sup.share}%` }}
                      title={`${sup.country}: ${sup.share}%`}
                    />
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 mt-2">
                  {country.suppliers.map((sup, i) => (
                    <div
                      key={sup.country}
                      className="flex items-center gap-1.5 text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate"
                    >
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          supplierColors[i % supplierColors.length]
                        }`}
                      />
                      <span className="truncate">{sup.country}</span>
                      <span className="font-bold text-slate-900 dark:text-white ml-auto">
                        {sup.share}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-start justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {country.economy.summary}
              </p>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold border ${
                  country.economy.economicHealth === 'Strong'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                    : country.economy.economicHealth === 'Stable'
                    ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
                }`}
              >
                Econ: {country.economy.economicHealth}
              </span>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: "Is It On The Right Track?" Strategic HUD */}
        <div className="lg:col-span-5 glass-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Strategic Buildup Assessment
              </p>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                Is {country.name} on the Right Track?
              </h2>
              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                Status: {country.rightTrack.status}
              </span>
            </div>

            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  className="stroke-slate-200 dark:stroke-white/10"
                  strokeWidth="8"
                  fill="none"
                />
                <circle
                  cx="48"
                  cy="48"
                  r={radius}
                  stroke="#6366f1"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                  {country.rightTrack.score}
                </span>
                <span className="text-[9px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                  / 100
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {trackAxes.map((axis) => (
              <div key={axis.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-700 dark:text-slate-300 font-medium">
                    {axis.label}
                  </span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {axis.value}/100
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      axis.value >= 85
                        ? 'bg-emerald-500'
                        : axis.value >= 75
                        ? 'bg-indigo-500'
                        : 'bg-amber-500'
                    }`}
                    style={{ width: `${axis.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-200/60 dark:border-white/10">
            {country.rightTrack.analysis}
          </p>
        </div>
      </div>

      {/* Content Area */}
      {activeTab === 'Deals' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {country.deals.map(renderDealCard)}
        </div>
      ) : activeTab === 'In Talks' ? (
        <div className="space-y-4">
          <div className="rounded-3xl border border-amber-400/40 bg-amber-500/10 p-4 flex items-start gap-3">
            <Radio className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-mono font-bold uppercase tracking-wider text-amber-800 dark:text-amber-200">
                Unconfirmed traffic
              </p>
              <p className="text-[11px] text-amber-700/90 dark:text-amber-200/80 mt-0.5">
                Reported negotiations, rumors and press chatter - not official
                confirmations. Treat values and quantities as unverified until a
                Tier 1 source appears.
              </p>
            </div>
          </div>
          {rumorDeals.length === 0 ? (
            <div className="glass-card rounded-3xl p-10 text-center">
              <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
                No in-talks or rumor items logged for {country.name} yet.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rumorDeals.map(renderDealCard)}
            </div>
          )}
        </div>
      ) : filteredInventory.length === 0 ? (
        <div className="glass-card rounded-3xl p-10 text-center space-y-3">
          <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
            No {activeTab} systems logged yet. Click &ldquo;Sync Full {country.name} Arsenal&rdquo; above to pull live inventory from Wikipedia!
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredInventory.slice(0, visibleInventory).map((item, idx) => {
            const eq = getEquipment(item.equipmentId);
            if (!eq) return null;

            const miniBars = [
              { k: 'CAP', v: eq.ratings.capability },
              { k: 'REL', v: eq.ratings.reliability },
              { k: 'CST', v: eq.ratings.costEfficiency },
              { k: 'CMB', v: eq.ratings.combatProven },
            ];

            return (
              <div
                key={`${item.equipmentId}-${idx}`}
                onClick={() => onSelectEquipment(eq)}
                className="group glass-card rounded-3xl overflow-hidden flex flex-col cursor-pointer hover:shadow-xl transition"
              >
                <div className="relative h-44 overflow-hidden">
                  <SafeImage
                    src={eq.imageUrl}
                    alt={eq.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-white/20 text-white border border-white/25 backdrop-blur-md">
                      {item.branch}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border backdrop-blur-md bg-white/90 dark:bg-black/60 ${statusBadge(
                        item.status
                      )}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-white/20 border border-white/25 backdrop-blur-md text-xs font-mono font-bold text-white">
                    {eq.ratings.overall > 0 ? eq.ratings.overall.toFixed(1) : 'NR'}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {eq.manufacturer}
                    </p>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300 transition mt-0.5">
                      {eq.name}
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-1">
                      {eq.role}
                    </p>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {eq.category && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-mono uppercase bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border border-indigo-500/25">
                          {eq.category}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-mono uppercase bg-white/70 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 border border-white dark:border-white/10">
                        {item.branch}
                      </span>
                    </div>
                    <p className="text-xs font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-1">
                      Qty: {item.quantity}
                    </p>
                    {item.note && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-2">
                        {item.note}
                      </p>
                    )}
                  </div>

                  {/* Mini 4-Bar Telemetry Strip */}
                  <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200/60 dark:border-white/10">
                    {miniBars.map((b) => (
                      <div key={b.k} className="space-y-1">
                        <div className="flex justify-between text-[9px] font-mono text-slate-500 dark:text-slate-400">
                          <span>{b.k}</span>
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
                    <span className="text-slate-500 dark:text-slate-400">
                      Verdict:{' '}
                      <strong className="text-slate-900 dark:text-white">
                        {eq.verdict}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium">
                      Inspect <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
          </div>

          {filteredInventory.length > visibleInventory && (
            <div className="text-center">
              <button
                onClick={() =>
                  setExpandedInventory((prev) => ({
                    ...prev,
                    [inventoryKey]: visibleInventory + 24,
                  }))
                }
                className="px-5 py-2.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-md hover:opacity-90 transition cursor-pointer"
              >
                Show more ({filteredInventory.length - visibleInventory} remaining)
              </button>
            </div>
          )}
        </div>
      )}

      <DealModal
        deal={selectedDeal}
        onClose={() => setSelectedDeal(null)}
      />
    </div>
  );
};