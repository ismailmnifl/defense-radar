import React, { useEffect, useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  Factory,
  DollarSign,
  Shield,
  ExternalLink,
} from 'lucide-react';
import type { CountryDossier, Equipment } from '../types/defense';
import { SafeImage } from './SafeImage';
import { upgradeImageWidth } from '../lib/images';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { getWikiSummary, type WikiSummary } from '../lib/wiki';
import { useDialogA11y } from '../lib/useDialogA11y';

interface EquipmentModalProps {
  equipment: Equipment | null;
  countries?: CountryDossier[];
  onSelectCountry?: (countryId: string) => void;
  onClose: () => void;
}

interface LiveWikiInfo extends WikiSummary {
  id: string;
  year?: string;
}

function extractYearFromText(text?: string): string | undefined {
  if (!text) return undefined;
  const match =
    text.match(
      /(?:entered service|introduced|commissioned|built|launched|first flight|in service|adopted|deployed|designed)[^.]{0,40}?(\b(?:19|20)\d{2}\b)/i
    ) ?? text.match(/(\b(?:19|20)\d{2}\b)\s*[–-]\s*present/i);
  return match?.[1];
}

export const EquipmentModal: React.FC<EquipmentModalProps> = ({
  equipment,
  countries = [],
  onSelectCountry,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [wikiLookup, setWikiLookup] = useState<{
    id: string;
    data: WikiSummary | null;
    offline: boolean;
  } | null>(null);
  const dialogRef = useDialogA11y<HTMLDivElement>(Boolean(equipment), {
    onClose,
  });

  useEffect(() => {
    if (!equipment || (equipment.description && equipment.imageUrl)) {
      return;
    }

    let cancelled = false;
    getWikiSummary(equipment.name).then(({ data, offline }) => {
      if (cancelled) return;
      setWikiLookup({ id: equipment.id, data, offline });
    });

    return () => {
      cancelled = true;
    };
  }, [equipment]);

  if (!equipment) return null;

  const operators = countries
    .map((c) => {
      const items = c.inventory.filter(
        (item) => item.equipmentId === equipment.id
      );
      return items.length ? { country: c, items } : null;
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
    .sort((a, b) => a.country.globalRank - b.country.globalRank);

  const wikiForEquipment = wikiLookup?.id === equipment.id ? wikiLookup : null;
  const isLookingUp =
    (!equipment.description || !equipment.imageUrl) &&
    wikiForEquipment === null;
  // Network failures get an explicit message; "no article" stays quiet.
  const wikiUnavailable =
    Boolean(wikiForEquipment?.offline) && !equipment.description;

  const activeWiki: LiveWikiInfo | null = wikiForEquipment?.data
    ? {
        id: equipment.id,
        ...wikiForEquipment.data,
        year: extractYearFromText(wikiForEquipment.data.extract),
      }
    : null;
  const resolvedImageUrl = upgradeImageWidth(
    equipment.imageUrl || activeWiki?.imageUrl || '',
    1280
  );
  const resolvedDescription =
    equipment.description ?? activeWiki?.extract ?? equipment.summary;
  const wikiPageUrl =
    activeWiki?.pageUrl ??
    (equipment.sourcePage
      ? `https://en.wikipedia.org/wiki/${encodeURIComponent(
          equipment.sourcePage
        )}`
      : undefined);
  const hasRatings = equipment.ratings.overall > 0;
  const resolvedSpecs =
    activeWiki?.year &&
    !equipment.specs.some((s) => s.label === 'In Service / Built')
      ? [
          ...equipment.specs,
          { label: 'In Service / Built', value: activeWiki.year },
        ]
      : equipment.specs;

  const verdictColor =
    equipment.verdict === 'Excellent'
      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
      : equipment.verdict === 'Good'
        ? 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30'
        : equipment.verdict === 'Mixed'
          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30'
          : equipment.verdict === 'Unrated'
            ? 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30'
            : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30';

  const ratingBars = [
    { label: 'Capability & Tech', value: equipment.ratings.capability },
    { label: 'Reliability & Maint.', value: equipment.ratings.reliability },
    { label: 'Cost Efficiency', value: equipment.ratings.costEfficiency },
    { label: 'Combat Proven', value: equipment.ratings.combatProven },
  ];

  // SVG 4-Axis Diamond Radar Telemetry Math
  const cx = 110;
  const cy = 110;
  const maxR = 68;
  const capR = (equipment.ratings.capability / 10) * maxR;
  const relR = (equipment.ratings.reliability / 10) * maxR;
  const combR = (equipment.ratings.combatProven / 10) * maxR;
  const costR = (equipment.ratings.costEfficiency / 10) * maxR;

  const polygonPoints = [
    `${cx},${cy - capR}`,
    `${cx + relR},${cy}`,
    `${cx},${cy + combR}`,
    `${cx - costR},${cy}`,
  ].join(' ');

  const copyBrief = async () => {
    const brief = [
      `${equipment.name} - ${equipment.role}`,
      `${equipment.manufacturer} (${equipment.originCountry})`,
      resolvedDescription,
      wikiPageUrl ? `Source: ${wikiPageUrl}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(brief);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (insecure context): nothing to do.
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-md p-0 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${equipment.name} details`}
        tabIndex={-1}
        className="w-full sm:max-w-4xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl glass-shell shadow-2xl flex flex-col overflow-hidden outline-none"
      >
        <div className="overflow-y-auto flex-1">
          {/* Spacious Hero Photo */}
          <div className="relative h-60 sm:h-72 w-full overflow-hidden">
            <SafeImage
              src={resolvedImageUrl}
              alt={equipment.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />

            <button
              onClick={onClose}
              aria-label="Close equipment details"
              className="absolute top-5 right-5 w-10 h-10 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 flex items-center justify-center text-white backdrop-blur-md transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between gap-4">
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-[11px] font-mono uppercase tracking-wider bg-indigo-500/35 text-indigo-100 border border-indigo-300/40 mb-2 backdrop-blur-md">
                  {equipment.branch}
                  {equipment.category ? ` · ${equipment.category}` : ''} ·{' '}
                  {equipment.role}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                  {equipment.name}
                </h2>
              </div>

              <div className="text-right shrink-0">
                <div className="px-4 py-2 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-md">
                  <p className="text-[11px] font-mono text-slate-200 uppercase">
                    Overall Score
                  </p>
                  <p className="text-2xl font-bold font-mono text-white">
                    {equipment.ratings.overall > 0
                      ? equipment.ratings.overall.toFixed(1)
                      : '–'}
                    <span className="text-xs text-slate-300">
                      {equipment.ratings.overall > 0 ? '/10' : ' Unrated'}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Spacious Body Content */}
          <div className="p-6 sm:p-8 space-y-6">
            {/* Manufacturer, Cost & Verdict Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3">
                <Factory className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                    Manufacturer
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                    {equipment.manufacturer} ({equipment.originCountry})
                  </p>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3">
                <DollarSign className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                    Est. Unit Cost
                  </p>
                  <p className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white font-mono">
                    {equipment.unitCost}
                  </p>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-3.5 flex items-center gap-3">
                <Shield className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                <div>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                    Verdict
                  </p>
                  <span
                    className={`inline-block mt-0.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${verdictColor}`}
                  >
                    {equipment.verdict}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {resolvedDescription}
              {isLookingUp && !equipment.description && (
                <span className="ml-2 text-xs font-mono text-indigo-500">
                  Looking up Wikipedia dossier...
                </span>
              )}
              {wikiUnavailable && (
                <span className="ml-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                  Live lookup unavailable offline - showing local data.
                </span>
              )}
            </p>

            {(equipment.description ||
              activeWiki?.extract ||
              equipment.sourcePage) && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 -mt-3">
                <span>
                  {equipment.name} · {equipment.role} · Source: Wikipedia (CC
                  BY-SA)
                </span>
                <span className="flex items-center gap-3">
                  <button
                    onClick={copyBrief}
                    className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 hover:text-indigo-500 cursor-pointer"
                  >
                    {copied ? 'Copied' : 'Copy brief'}
                  </button>
                  {wikiPageUrl && (
                    <a
                      href={wikiPageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-500 hover:text-indigo-400"
                    >
                      Read on Wikipedia <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </span>
              </div>
            )}

            {/* Tactical Telemetry: SVG Diamond Radar + 4-Axis Bars (only for rated platforms) */}
            {hasRatings && (
              <div className="glass-card rounded-3xl p-5 sm:p-6">
                <h3 className="text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Multi-Axis Capability Telemetry
                </h3>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mb-4">
                  Analyst-entered 0-10 scores · unrated systems stay blank
                  instead of guessed
                </p>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                  <div className="md:col-span-5 flex justify-center">
                    <svg
                      viewBox="0 0 220 220"
                      className="w-48 h-48 text-slate-500 dark:text-slate-400"
                    >
                      {[0.25, 0.5, 0.75, 1].map((scale) => {
                        const r = maxR * scale;
                        const ringPoints = `${cx},${cy - r} ${cx + r},${cy} ${cx},${
                          cy + r
                        } ${cx - r},${cy}`;
                        return (
                          <polygon
                            key={scale}
                            points={ringPoints}
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity="0.22"
                            strokeWidth="1"
                          />
                        );
                      })}

                      <line
                        x1={cx}
                        y1={cy - maxR}
                        x2={cx}
                        y2={cy + maxR}
                        stroke="currentColor"
                        strokeOpacity="0.22"
                        strokeWidth="1"
                      />
                      <line
                        x1={cx - maxR}
                        y1={cy}
                        x2={cx + maxR}
                        y2={cy}
                        stroke="currentColor"
                        strokeOpacity="0.22"
                        strokeWidth="1"
                      />

                      <polygon
                        points={polygonPoints}
                        fill="rgba(99, 102, 241, 0.24)"
                        stroke="#6366f1"
                        strokeWidth="2"
                      />

                      {[
                        [cx, cy - capR],
                        [cx + relR, cy],
                        [cx, cy + combR],
                        [cx - costR, cy],
                      ].map(([px, py], i) => (
                        <circle
                          key={i}
                          cx={px}
                          cy={py}
                          r="4"
                          fill="#6366f1"
                          stroke="#ffffff"
                          strokeWidth="1.5"
                        />
                      ))}

                      <text
                        x={cx}
                        y="22"
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-semibold"
                      >
                        CAP {equipment.ratings.capability.toFixed(1)}
                      </text>
                      <text
                        x="196"
                        y={cy + 4}
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-semibold"
                      >
                        REL
                      </text>
                      <text
                        x={cx}
                        y="205"
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-semibold"
                      >
                        CMB {equipment.ratings.combatProven.toFixed(1)}
                      </text>
                      <text
                        x="22"
                        y={cy + 4}
                        textAnchor="middle"
                        className="fill-slate-600 dark:fill-slate-300 text-[11px] font-mono font-semibold"
                      >
                        CST
                      </text>
                    </svg>
                  </div>

                  <div className="md:col-span-7 space-y-3.5">
                    {ratingBars.map((bar) => (
                      <div key={bar.label} className="space-y-1.5">
                        <div className="flex justify-between text-xs sm:text-sm">
                          <span className="text-slate-700 dark:text-slate-300 font-medium">
                            {bar.label}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-white">
                            {bar.value.toFixed(1)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              bar.value >= 8.5
                                ? 'bg-emerald-500'
                                : bar.value >= 7.5
                                  ? 'bg-indigo-500'
                                  : 'bg-amber-500'
                            }`}
                            style={{ width: `${bar.value * 10}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tracked Operators */}
            {operators.length > 0 && (
              <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
                <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Known Operators ({operators.length} tracked nations)
                </p>
                <div className="flex flex-wrap gap-2">
                  {operators.map(({ country, items }) => (
                    <button
                      key={country.id}
                      type="button"
                      onClick={() => onSelectCountry?.(country.id)}
                      title={items
                        .map((item) => `${item.branch}: ${item.quantity}`)
                        .join(' · ')}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/80 dark:bg-white/[0.06] hover:bg-indigo-500/15 border border-white dark:border-white/10 text-xs transition cursor-pointer"
                    >
                      <Flag
                        iso2={REGISTRY_BY_ID[country.id]?.iso2 ?? 'UN'}
                        className="w-4 h-3 rounded-[2px]"
                      />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {country.name}
                      </span>
                      <span className="text-[11px] font-mono text-emerald-600 dark:text-emerald-400">
                        {[...new Set(items.map((item) => item.quantity))].join(
                          ' · '
                        )}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Key Specs */}
            {resolvedSpecs.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {resolvedSpecs.map((spec) => (
                  <div
                    key={spec.label}
                    className="glass-card rounded-2xl p-3.5"
                  >
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 uppercase">
                      {spec.label}
                    </p>
                    <p className="text-xs sm:text-sm font-mono font-semibold text-slate-900 dark:text-white mt-1">
                      {spec.value}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Strengths vs Weaknesses */}
            {(equipment.strengths.length > 0 || hasRatings) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-3xl bg-emerald-500/[0.08] border border-emerald-500/20 p-5 space-y-3">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    Why It&apos;s Good
                  </h4>
                  <ul className="space-y-2">
                    {equipment.strengths.map((s, idx) => (
                      <li
                        key={idx}
                        className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2"
                      >
                        <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                          +
                        </span>
                        <span>{s}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-3xl bg-rose-500/[0.08] border border-rose-500/20 p-5 space-y-3">
                  <h4 className="text-xs font-mono uppercase tracking-wider text-rose-700 dark:text-rose-400 font-semibold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4" />
                    Limitations
                  </h4>
                  <ul className="space-y-2">
                    {equipment.weaknesses.map((w, idx) => (
                      <li
                        key={idx}
                        className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed flex items-start gap-2"
                      >
                        <span className="text-rose-600 dark:text-rose-400 font-bold">
                          -
                        </span>
                        <span>{w}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
