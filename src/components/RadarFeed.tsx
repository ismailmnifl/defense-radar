import React, { useState } from 'react';
import {
  ArrowRight,
  Layers,
  Radio,
  ChevronRight,
  Sparkles,
  Bookmark,
  ShieldCheck,
  Newspaper,
} from 'lucide-react';
import type {
  CountryDossier,
  DealStage,
  RadarCategory,
  RadarItem,
} from '../types/defense';
import { Flag } from './Flag';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { DealModal, type DealWithContext } from './DealModal';
import { SafeImage } from './SafeImage';
import { radarTime } from '../lib/radar';
import { sourceTierColor } from '../lib/badges';
import { formatBillions, parseMoneyToBillions } from '../lib/format';
import { Button, EmptyState } from './ui';

interface RadarFeedProps {
  items: RadarItem[];
  countries: CountryDossier[];
  onSelectCountry: (countryId: string) => void;
  onSelectBriefing: (item: RadarItem) => void;
  savedIds: string[];
  onToggleSave: (id: string) => void;
}

const CATEGORIES: ('All' | RadarCategory | 'Saved')[] = [
  'All',
  'Purchase',
  'Rumor',
  'Movement',
  'Economy',
  'Saved',
];

const DEAL_STAGES: DealStage[] = [
  'Rumor',
  'In Talks',
  'Signed',
  'Delivering',
  'Operational',
];

export const RadarFeed: React.FC<RadarFeedProps> = ({
  items,
  countries,
  onSelectCountry,
  onSelectBriefing,
  savedIds,
  onToggleSave,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<
    'All' | RadarCategory | 'Saved'
  >('All');
  const [viewMode, setViewMode] = useState<'feed' | 'pipeline'>('feed');
  const [heroIndex, setHeroIndex] = useState<number>(0);
  const [selectedDeal, setSelectedDeal] = useState<DealWithContext | null>(
    null
  );
  const [countryFilter, setCountryFilter] = useState<string>('All');
  const [tierFilter, setTierFilter] = useState<string>('All');
  const [confidenceFilter, setConfidenceFilter] = useState<string>('All');
  const [impactFilter, setImpactFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'impact'>('newest');

  const flagFor = (countryId: string) =>
    REGISTRY_BY_ID[countryId]?.iso2 ?? 'UN';

  const impactWeight = (item: RadarItem) =>
    item.impact === 'High' ? 3 : item.impact === 'Medium' ? 2 : 1;

  const feedItems = items
    .filter((item) => {
      if (selectedCategory === 'Saved' && !savedIds.includes(item.id)) {
        return false;
      }
      if (
        selectedCategory !== 'All' &&
        selectedCategory !== 'Saved' &&
        item.category !== selectedCategory
      ) {
        return false;
      }
      if (countryFilter !== 'All' && item.countryId !== countryFilter) {
        return false;
      }
      if (tierFilter !== 'All' && !item.sourceTier.startsWith(tierFilter)) {
        return false;
      }
      if (confidenceFilter !== 'All' && item.confidence !== confidenceFilter) {
        return false;
      }
      if (impactFilter !== 'All' && item.impact !== impactFilter) {
        return false;
      }
      return true;
    })
    .sort((a, b) =>
      sortBy === 'impact' ? impactWeight(b) - impactWeight(a) : 0
    );

  const hasActiveFilters =
    countryFilter !== 'All' ||
    tierFilter !== 'All' ||
    confidenceFilter !== 'All' ||
    impactFilter !== 'All';

  const clearFilters = () => {
    setCountryFilter('All');
    setTierFilter('All');
    setConfidenceFilter('All');
    setImpactFilter('All');
  };

  const heroStories = feedItems.slice(0, 3);
  // Clamp when the feed shrinks (sync, filter or fresh data).
  const safeHeroIndex = Math.min(
    heroIndex,
    Math.max(heroStories.length - 1, 0)
  );
  const activeHero = heroStories[safeHeroIndex] ?? feedItems[0];
  const heroIds = new Set(heroStories.map((story) => story.id));

  // The hero and the recommended rail must never show the same story.
  const nonHeroItems = feedItems.filter((item) => !heroIds.has(item.id));
  const recommendedTop =
    nonHeroItems.find((item) => item.imageUrl) ?? nonHeroItems[0];
  const recommendedList = nonHeroItems
    .filter((item) => item.id !== recommendedTop?.id)
    .slice(0, 4);

  // On "All" the hero stories are already featured above, so the grid lists
  // everything else. Every other filter lists all its matches.
  const gridItems =
    selectedCategory === 'All'
      ? feedItems.filter((item) => !heroIds.has(item.id))
      : feedItems;

  // Saved ids can outlive the rotating feed; only count what is present.
  const savedCount = items.filter((item) => savedIds.includes(item.id)).length;

  const allDeals = countries.flatMap((c) =>
    c.deals.map((d) => ({
      ...d,
      countryId: c.id,
      countryName: c.name,
      countryFlag: c.flag,
    }))
  );

  const getFallbackImage = (countryId: string) =>
    countries.find((c) => c.id === countryId)?.heroImageUrl ?? '';

  const confidenceClasses = (
    confidence: NonNullable<DealWithContext['confidence']>
  ) =>
    confidence === 'Confirmed'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
      : confidence === 'Likely'
        ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
        : 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';

  return (
    <div className="space-y-6">
      <h1 className="sr-only">Defense &amp; Economy Radar</h1>
      {/* Top Filter & View Switcher Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 sm:pb-0">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              aria-pressed={selectedCategory === cat && viewMode === 'feed'}
              onClick={() => {
                setSelectedCategory(cat);
                setViewMode('feed');
              }}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                selectedCategory === cat && viewMode === 'feed'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-sm'
                  : 'bg-white/60 dark:bg-white/[0.05] text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 border border-white/80 dark:border-white/10'
              }`}
            >
              {cat === 'Saved' && <Bookmark className="w-3 h-3" />}
              <span>{cat === 'Saved' ? `Saved (${savedCount})` : cat}</span>
            </button>
          ))}
        </div>

        <div className="inline-flex p-1 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10 self-start sm:self-auto">
          <button
            onClick={() => setViewMode('feed')}
            aria-pressed={viewMode === 'feed'}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              viewMode === 'feed'
                ? 'bg-white dark:bg-indigo-500/30 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            Briefings
          </button>
          <button
            onClick={() => setViewMode('pipeline')}
            aria-pressed={viewMode === 'pipeline'}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
              viewMode === 'pipeline'
                ? 'bg-white dark:bg-indigo-500/30 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Deal Pipeline
          </button>
        </div>
      </div>

      {viewMode === 'feed' && (
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              label: 'Country',
              value: countryFilter,
              onChange: setCountryFilter,
              options: [
                { value: 'All', label: 'All countries' },
                ...[...countries]
                  .sort((a, b) => a.name.localeCompare(b.name))
                  .map((country) => ({
                    value: country.id,
                    label: country.name,
                  })),
              ],
            },
            {
              label: 'Source tier',
              value: tierFilter,
              onChange: setTierFilter,
              options: [
                { value: 'All', label: 'All tiers' },
                { value: 'Tier 1', label: 'Tier 1 · Official' },
                { value: 'Tier 2', label: 'Tier 2 · Defense press' },
                { value: 'Tier 3', label: 'Tier 3 · OSINT rumor' },
              ],
            },
            {
              label: 'Confidence',
              value: confidenceFilter,
              onChange: setConfidenceFilter,
              options: [
                { value: 'All', label: 'Any confidence' },
                { value: 'Confirmed', label: 'Confirmed' },
                { value: 'Likely', label: 'Likely' },
                { value: 'Unverified', label: 'Unverified' },
              ],
            },
            {
              label: 'Impact',
              value: impactFilter,
              onChange: setImpactFilter,
              options: [
                { value: 'All', label: 'Any impact' },
                { value: 'High', label: 'High' },
                { value: 'Medium', label: 'Medium' },
                { value: 'Low', label: 'Low' },
              ],
            },
            {
              label: 'Sort',
              value: sortBy,
              onChange: (value: string) =>
                setSortBy(value === 'impact' ? 'impact' : 'newest'),
              options: [
                { value: 'newest', label: 'Newest first' },
                { value: 'impact', label: 'Highest impact' },
              ],
            },
          ].map((filter) => (
            <select
              key={filter.label}
              aria-label={filter.label}
              value={filter.value}
              onChange={(event) => filter.onChange(event.target.value)}
              className="rounded-full bg-white/70 dark:bg-white/[0.05] border border-white dark:border-white/10 px-3 py-1.5 text-[11px] font-mono text-slate-600 dark:text-slate-300 focus:outline-none focus:border-indigo-400 cursor-pointer"
            >
              {filter.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          ))}

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-[11px] font-mono text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          )}

          <span className="ml-auto text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {feedItems.length} briefings
          </span>
        </div>
      )}

      {viewMode === 'feed' ? (
        <div className="space-y-6">
          {/* Editorial Split Showcase (Show when on 'All') */}
          {selectedCategory === 'All' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* LEFT 8 COLS: Featured Editorial Hero + Bottom 3-Story Strip */}
              {activeHero && (
                <div className="lg:col-span-8 glass-card rounded-3xl p-6 sm:p-8 flex flex-col justify-between gap-8 relative overflow-hidden">
                  <div className="pointer-events-none absolute -right-10 top-6 w-72 h-72 rounded-full bg-gradient-to-br from-indigo-400/25 via-sky-300/20 to-purple-400/25 dark:from-indigo-500/25 dark:via-sky-500/15 dark:to-purple-500/25 blur-2xl" />

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center relative z-10">
                    <div className="md:col-span-7 space-y-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-mono font-bold uppercase tracking-widest">
                          <Sparkles className="w-3 h-3" />
                          Priority Intel
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-mono font-semibold ${sourceTierColor(
                            activeHero.sourceTier
                          )}`}
                        >
                          <ShieldCheck className="w-3 h-3" />
                          {activeHero.sourceTier}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 font-medium">
                        <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                          {activeHero.category}
                        </span>
                        <span>·</span>
                        <span>{radarTime(activeHero)}</span>
                        <span>·</span>
                        <span>
                          <Flag
                            iso2={flagFor(activeHero.countryId)}
                            className="inline-block w-4 h-3 rounded-[2px] mr-1 align-[-1px]"
                          />
                          {activeHero.countryName}
                        </span>
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white leading-[1.18]">
                        {activeHero.title}
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                        {activeHero.summary}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span>
                          #{activeHero.countryName.replace(/\s+/g, '')}
                        </span>
                        {activeHero.company && (
                          <span>
                            #{activeHero.company.replace(/[\s/]+/g, '')}
                          </span>
                        )}
                        <span>#{activeHero.confidence}</span>
                      </div>

                      {/* Split Pill CTA + Briefing + Bookmark */}
                      <div className="pt-2 flex items-center gap-2.5">
                        <button
                          onClick={() => onSelectCountry(activeHero.countryId)}
                          className="inline-flex items-center gap-1.5 group cursor-pointer"
                        >
                          <span className="px-5 py-2.5 rounded-full bg-white dark:bg-white text-slate-900 text-xs font-semibold shadow-md shadow-indigo-500/10 group-hover:shadow-indigo-500/20 transition">
                            Open {activeHero.countryName} Dossier
                          </span>
                          <span className="w-9 h-9 rounded-full bg-white dark:bg-white text-slate-900 flex items-center justify-center shadow-md shadow-indigo-500/10 group-hover:translate-x-0.5 transition">
                            <ArrowRight className="w-4 h-4" />
                          </span>
                        </button>

                        <button
                          onClick={() => onSelectBriefing(activeHero)}
                          title="Read briefing"
                          aria-label="Read briefing"
                          className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-white hover:scale-105 transition cursor-pointer shadow-xs"
                        >
                          <Newspaper className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => onToggleSave(activeHero.id)}
                          title="Save Briefing"
                          aria-label="Save briefing"
                          aria-pressed={savedIds.includes(activeHero.id)}
                          className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/10 border border-white dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-white hover:scale-105 transition cursor-pointer shadow-xs"
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              savedIds.includes(activeHero.id)
                                ? 'fill-indigo-500 text-indigo-500'
                                : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* Soft Framed Hardware Orb */}
                    <div className="md:col-span-5 flex justify-center">
                      <button
                        onClick={() => onSelectBriefing(activeHero)}
                        aria-label={`Read: ${activeHero.title}`}
                        className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-full p-2 bg-gradient-to-br from-white/90 via-indigo-200/50 to-purple-200/60 dark:from-white/15 dark:via-indigo-500/20 dark:to-purple-500/20 shadow-2xl shadow-indigo-500/15 cursor-pointer"
                      >
                        <SafeImage
                          src={
                            activeHero.imageUrl ??
                            getFallbackImage(activeHero.countryId)
                          }
                          alt={activeHero.title}
                          eager
                          className="w-full h-full object-cover rounded-full"
                        />
                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-white/90 dark:bg-[#0d1222]/90 border border-white dark:border-white/15 shadow-lg text-[11px] font-mono font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {activeHero.confidence} · {activeHero.impact} Impact
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Bottom 3-Column Mini Story Switcher */}
                  <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-4 relative z-10">
                    {heroStories.map((story, idx) => {
                      const isSelected = idx === safeHeroIndex;
                      return (
                        <button
                          key={story.id}
                          onClick={() => setHeroIndex(idx)}
                          className="text-left group cursor-pointer space-y-1.5"
                        >
                          <div className="h-0.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                isSelected
                                  ? 'w-full bg-indigo-600 dark:bg-indigo-400'
                                  : 'w-0 group-hover:w-1/2 bg-slate-400'
                              }`}
                            />
                          </div>
                          <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                            {story.category} · {radarTime(story)}
                          </p>
                          <p
                            className={`text-xs font-semibold line-clamp-2 transition ${
                              isSelected
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                            }`}
                          >
                            {story.title}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* RIGHT 4 COLS: Recommended Briefing Rail */}
              <div className="lg:col-span-4 glass-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    Recommended
                  </h2>
                  <button
                    onClick={() => setViewMode('pipeline')}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition cursor-pointer"
                  >
                    Pipeline <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {recommendedTop && (
                  <button
                    onClick={() => onSelectBriefing(recommendedTop)}
                    className="relative h-40 rounded-2xl overflow-hidden group cursor-pointer shadow-md text-left"
                  >
                    <SafeImage
                      src={
                        recommendedTop.imageUrl ??
                        getFallbackImage(recommendedTop.countryId)
                      }
                      alt={recommendedTop.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
                    <div className="absolute bottom-3 left-3.5 right-3.5">
                      <span className="text-[11px] font-mono text-sky-300">
                        <Flag
                          iso2={flagFor(recommendedTop.countryId)}
                          className="inline-block w-3.5 h-2.5 rounded-[2px] mr-1 align-[-1px]"
                        />
                        {recommendedTop.category} · {radarTime(recommendedTop)}
                      </span>
                      <h3 className="text-xs sm:text-sm font-semibold text-white line-clamp-2 mt-0.5 leading-snug">
                        {recommendedTop.title}
                      </h3>
                    </div>
                  </button>
                )}

                <div className="space-y-3 flex-1">
                  {recommendedList.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => onSelectBriefing(item)}
                      className="w-full flex items-center justify-between gap-3 p-2 -mx-2 rounded-2xl hover:bg-white/70 dark:hover:bg-white/[0.05] transition cursor-pointer group text-left"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                          <span className="text-indigo-600 dark:text-indigo-400">
                            {item.category}
                          </span>{' '}
                          · {radarTime(item)}
                        </p>
                        <h4 className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-300 line-clamp-2 leading-snug">
                          {item.title}
                        </h4>
                      </div>
                      <SafeImage
                        src={item.imageUrl ?? getFallbackImage(item.countryId)}
                        alt={item.title}
                        className="w-14 h-14 rounded-2xl object-cover shrink-0 shadow-xs"
                      />
                    </button>
                  ))}

                  {recommendedList.length === 0 && !recommendedTop && (
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 py-6 text-center">
                      No more briefings to recommend yet.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Briefing grid: every filter (including All) lists all matches */}
          <div className="space-y-3">
            {selectedCategory === 'All' && (
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Latest Briefings
                </h2>
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {gridItems.length} in feed
                </span>
              </div>
            )}

            {gridItems.length === 0 ? (
              <EmptyState
                icon={<Newspaper className="w-5 h-5" />}
                title={
                  selectedCategory === 'Saved'
                    ? savedCount === 0
                      ? 'No saved briefings yet'
                      : 'Saved briefings rotated out'
                    : 'No briefings match'
                }
                description={
                  selectedCategory === 'Saved'
                    ? savedCount === 0
                      ? 'Bookmark any story and it will show up here.'
                      : 'Your saved stories left the rotating feed. New items arrive on the next data sync.'
                    : 'Try another category, or clear the country/tier/confidence filters.'
                }
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSelectedCategory('All');
                      clearFilters();
                    }}
                  >
                    Show all briefings
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {gridItems.map((item) => (
                  <article
                    key={item.id}
                    className="glass-card rounded-2xl p-4 flex items-start justify-between gap-3 hover:shadow-lg transition"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectBriefing(item)}
                      className="space-y-1.5 min-w-0 text-left cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400 uppercase">
                          <Flag
                            iso2={flagFor(item.countryId)}
                            className="inline-block w-3.5 h-2.5 rounded-[2px] mr-1 align-[-1px]"
                          />
                          {item.category}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${sourceTierColor(
                            item.sourceTier
                          )}`}
                        >
                          {item.sourceTier.split('·')[0]?.trim()}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                          {radarTime(item)}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                        {item.summary}
                      </p>
                    </button>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <SafeImage
                        src={item.imageUrl ?? getFallbackImage(item.countryId)}
                        alt={item.title}
                        className="w-16 h-16 rounded-2xl object-cover"
                      />
                      <button
                        onClick={() => onToggleSave(item.id)}
                        aria-pressed={savedIds.includes(item.id)}
                        aria-label={
                          savedIds.includes(item.id)
                            ? 'Remove from saved briefings'
                            : 'Save briefing'
                        }
                        className="text-slate-500 dark:text-slate-400 hover:text-indigo-500 cursor-pointer"
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 ${
                            savedIds.includes(item.id)
                              ? 'fill-indigo-500 text-indigo-500'
                              : ''
                          }`}
                        />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Deal Pipeline Columns */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
          {DEAL_STAGES.map((stage) => {
            const stageDeals = allDeals
              .filter((d) => d.stage === stage)
              .sort((a, b) => b.date.localeCompare(a.date));
            const stageTotal = stageDeals.reduce(
              (sum, deal) =>
                sum +
                (deal.valueBillions ?? parseMoneyToBillions(deal.value) ?? 0),
              0
            );
            return (
              <div
                key={stage}
                className="glass-card rounded-3xl p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200/70 dark:border-white/10">
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                    {stage}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-white/80 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                    {stageDeals.length}
                  </span>
                </div>

                {stageTotal > 0 && (
                  <p className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 -mt-1">
                    ≈ {formatBillions(stageTotal)} disclosed
                  </p>
                )}

                {stageDeals.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center font-mono">
                    No deals in this stage
                  </p>
                ) : (
                  stageDeals.map((deal) => (
                    <button
                      type="button"
                      key={deal.id}
                      onClick={() => setSelectedDeal(deal)}
                      className="rounded-2xl bg-white/75 dark:bg-white/[0.04] hover:bg-white dark:hover:bg-white/[0.08] border border-white dark:border-white/10 p-3.5 space-y-2 transition cursor-pointer shadow-xs text-left w-full"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          <Flag
                            iso2={flagFor(deal.countryId)}
                            className="inline-block w-3.5 h-2.5 rounded-[2px] mr-1 align-[-1px]"
                          />
                          {deal.countryName}
                        </span>
                        <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                          {deal.value}
                        </span>
                      </div>
                      <h4 className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                        {deal.title}
                      </h4>
                      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <span>{deal.supplier}</span>
                        <span>{deal.date}</span>
                      </div>
                      {deal.confidence && (
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-mono font-semibold ${confidenceClasses(
                            deal.confidence
                          )}`}
                        >
                          {deal.confidence}
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'pipeline' && (
        <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-500 dark:text-slate-400">
          <span>Confidence:</span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" /> Confirmed
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-indigo-500" /> Likely
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500" /> Unverified
          </span>
        </div>
      )}

      <DealModal
        deal={selectedDeal}
        onClose={() => setSelectedDeal(null)}
        onOpenCountry={onSelectCountry}
      />
    </div>
  );
};
