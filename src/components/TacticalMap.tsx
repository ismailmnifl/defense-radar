import React, { useState, useMemo } from 'react';
import {
  MapPin,
  Star,
  ArrowRight,
  TrendingUp,
  Minus,
  ShieldCheck,
  Crosshair,
} from 'lucide-react';
import {
  geoNaturalEarth1,
  geoPath,
  geoGraticule10,
  geoCentroid,
  geoCircle,
} from 'd3-geo';
import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import type { CountryDossier, RadarItem } from '../types/defense';
import { REGISTRY_BY_MAP_NAME, REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { radarTime } from '../lib/radar';

interface TacticalMapProps {
  countries: CountryDossier[];
  radarItems: RadarItem[];
  watchlist: string[];
  onToggleWatchlist: (countryId: string) => void;
  onOpenDossier: (countryId: string) => void;
}

type TheaterView = 'global' | 'eu-med' | 'indo-pacific';

const SUPPLY_ARCS: { from: string; to: string; label: string }[] = [
  { from: 'usa', to: 'mar', label: 'F-16V / HIMARS' },
  { from: 'fra', to: 'mar', label: 'FREMM / Defense' },
  { from: 'usa', to: 'pol', label: 'F-35 / Abrams / HIMARS' },
  { from: 'kor', to: 'pol', label: 'K2 Black Panther' },
  { from: 'usa', to: 'gbr', label: 'F-35B / Apache' },
  { from: 'usa', to: 'deu', label: 'F-35A / CH-47F' },
  { from: 'usa', to: 'jpn', label: 'F-35 / Tomahawk' },
];

const THEATER_VIEWBOX: Record<TheaterView, string> = {
  global: '0 0 960 480',
  'eu-med': '370 65 255 190',
  'indo-pacific': '615 90 310 225',
};

export const TacticalMap: React.FC<TacticalMapProps> = ({
  countries,
  radarItems,
  watchlist,
  onToggleWatchlist,
  onOpenDossier,
}) => {
  const [activeId, setActiveId] = useState<string>(countries[0]?.id ?? 'mar');
  const [filterWatchlist, setFilterWatchlist] = useState(false);
  const [theater, setTheater] = useState<TheaterView>('global');
  const [rangeKm, setRangeKm] = useState<number>(0);

  const visibleCountries = filterWatchlist
    ? countries.filter((c) => watchlist.includes(c.id))
    : countries;

  const activeCountry =
    countries.find((c) => c.id === activeId) ?? countries[0];

  const countryAlerts = radarItems.filter(
    (item) => item.countryId === activeCountry.id
  );

  const isStarred = watchlist.includes(activeCountry.id);

  // Build Natural Earth vector paths, country geography & graticule once
  const { countryPaths, graticulePath, projectPoint, pathGenerator, geoByCountryId, trackedIso } =
    useMemo(() => {
      const topology = worldData as unknown as Parameters<typeof feature>[0] & {
        objects: { countries: Parameters<typeof feature>[1] };
      };
      const geojson = feature(topology, topology.objects.countries) as unknown as {
        type: 'FeatureCollection';
        features: Array<{
          id?: string | number;
          type: 'Feature';
          geometry: GeoJSON.Geometry;
          properties: Record<string, unknown>;
        }>;
      };

      const filteredFeatures = geojson.features.filter(
        (f) => String(f.id) !== '010'
      );

      const projection = geoNaturalEarth1().fitSize([960, 480], {
        type: 'FeatureCollection',
        features: filteredFeatures,
      } as GeoJSON.FeatureCollection);

      const pathGen = geoPath(projection);

      const paths = filteredFeatures.map((f, idx) => ({
        id: String(f.id ?? idx),
        d: pathGen(f as GeoJSON.Feature) ?? '',
      }));

      const grat = pathGen(geoGraticule10()) ?? '';

      const proj = (lonLat: [number, number]): [number, number] => {
        const coords = projection(lonLat);
        return coords ? [coords[0], coords[1]] : [0, 0];
      };

      // Derive pin coordinates and map feature ids from the registry, so new
      // countries only need a registry entry (no manual lon/lat table).
      const geoMap: Record<
        string,
        { lonLat: [number, number]; isoNumeric: string }
      > = {};
      for (const f of filteredFeatures) {
        const name = String(f.properties?.name ?? '').toLowerCase();
        const entry = REGISTRY_BY_MAP_NAME[name];
        if (!entry) continue;
        const [lon, lat] = geoCentroid(f as GeoJSON.Feature);
        geoMap[entry.id] = {
          lonLat: [lon, lat],
          isoNumeric: String(f.id),
        };
      }

      return {
        countryPaths: paths,
        graticulePath: grat,
        projectPoint: proj,
        pathGenerator: pathGen,
        geoByCountryId: geoMap,
        trackedIso: new Set(
          Object.values(geoMap).map((entry) => entry.isoNumeric)
        ),
      };
    }, []);

  const activeGeo = geoByCountryId[activeCountry.id];
  const activeIso = activeGeo?.isoNumeric;
  const activePin = activeGeo ? projectPoint(activeGeo.lonLat) : null;
  const rangePath = useMemo(() => {
    if (!rangeKm || !activeGeo) return null;
    const deg = (rangeKm / 6371) * (180 / Math.PI);
    return pathGenerator(geoCircle().center(activeGeo.lonLat).radius(deg)()) ?? null;
  }, [rangeKm, activeGeo, pathGenerator]);

  return (
    <div className="space-y-6">
      {/* Header + Map Layer Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Global Tactical Map &amp; Watchlist
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
            Natural Earth OSINT theater map across {countries.length} tracked nations with live arms-supply arcs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Theater Zoom Pills */}
          <div className="inline-flex p-1 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10">
            {(
              [
                { id: 'global', label: 'Global' },
                { id: 'eu-med', label: 'Europe & Med' },
                { id: 'indo-pacific', label: 'Indo-Pacific' },
              ] as { id: TheaterView; label: string }[]
            ).map((t) => (
              <button
                key={t.id}
                onClick={() => setTheater(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                  theater === t.id
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Range Rings (km) */}
          <div className="inline-flex p-1 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10">
            {[
              { km: 0, label: 'Ring: Off' },
              { km: 500, label: '500km' },
              { km: 1500, label: '1,500km' },
              { km: 2500, label: '2,500km' },
              { km: 5500, label: '5,500km' },
            ].map((opt) => (
              <button
                key={opt.km}
                onClick={() => setRangeKm(opt.km)}
                className={`px-2.5 py-1.5 rounded-full text-[11px] font-mono transition cursor-pointer ${
                  rangeKm === opt.km
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* All vs Watchlist */}
          <div className="inline-flex p-1 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10">
            <button
              onClick={() => setFilterWatchlist(false)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                !filterWatchlist
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All ({countries.length})
            </button>
            <button
              onClick={() => setFilterWatchlist(true)}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                filterWatchlist
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              Watchlist ({watchlist.length})
            </button>
          </div>
        </div>
      </div>

      {/* Main Map + Right-Hand Briefing Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Interactive Vector World Map */}
        <div className="lg:col-span-8 glass-card rounded-3xl p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pb-2">
            <span className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-indigo-500" />
              THEATER // {theater.toUpperCase()}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {visibleCountries.length} TRACKED NODES · ARMS SUPPLY ARCS
            </span>
          </div>

          <div className="relative w-full aspect-[2/1] rounded-2xl overflow-hidden bg-slate-200/45 dark:bg-[#060a16]/75 border border-white/70 dark:border-white/[0.07]">
            <svg
              viewBox={THEATER_VIEWBOX[theater]}
              className="w-full h-full transition-all duration-500"
            >
              {/* Geodesic Range Ring Overlay */}
              {rangePath && (
                <path
                  d={rangePath}
                  fill="rgba(244, 63, 94, 0.12)"
                  stroke="#f43f5e"
                  strokeWidth="1.4"
                  strokeDasharray="5 4"
                  className="pointer-events-none"
                />
              )}

              {/* Graticule Lat/Lon Lines */}
              <path
                d={graticulePath}
                fill="none"
                className="stroke-slate-400/20 dark:stroke-indigo-300/10"
                strokeWidth="0.6"
              />

              {/* Detailed 177-Country Polygons */}
              {countryPaths.map((cp) => {
                const isSelectedCountry = cp.id === activeIso;
                const isTracked = trackedIso.has(cp.id);
                return (
                  <path
                    key={cp.id}
                    d={cp.d}
                    className={
                      isSelectedCountry
                        ? 'fill-indigo-500/45 dark:fill-indigo-500/40 stroke-indigo-600 dark:stroke-indigo-300 transition-colors'
                        : isTracked
                        ? 'fill-slate-400/35 dark:fill-slate-600/45 stroke-white/80 dark:stroke-slate-500/40'
                        : 'fill-slate-300/55 dark:fill-slate-800/70 stroke-white/70 dark:stroke-slate-700/45'
                    }
                    strokeWidth={isSelectedCountry ? '1.1' : '0.45'}
                  />
                );
              })}

              {/* Curved Arms-Supply Arcs */}
              {SUPPLY_ARCS.map((arc, idx) => {
                const fromGeo = geoByCountryId[arc.from];
                const toGeo = geoByCountryId[arc.to];
                if (!fromGeo || !toGeo) return null;
                const [x1, y1] = projectPoint(fromGeo.lonLat);
                const [x2, y2] = projectPoint(toGeo.lonLat);
                const mx = (x1 + x2) / 2;
                const my = Math.min(y1, y2) - Math.abs(x2 - x1) * 0.16;
                const isRelevant =
                  arc.from === activeCountry.id || arc.to === activeCountry.id;

                return (
                  <path
                    key={idx}
                    d={`M ${x1},${y1} Q ${mx},${my} ${x2},${y2}`}
                    fill="none"
                    className={
                      isRelevant
                        ? 'stroke-sky-500 dark:stroke-sky-400'
                        : 'stroke-indigo-400/30 dark:stroke-indigo-400/20'
                    }
                    strokeWidth={isRelevant ? '1.4' : '0.8'}
                    strokeDasharray="4 3"
                  />
                );
              })}

              {/* Radar Range Rings on Selected Country */}
              {activePin && (
                <g>
                  <circle
                    cx={activePin[0]}
                    cy={activePin[1]}
                    r={theater === 'global' ? 24 : 11}
                    fill="none"
                    className="stroke-indigo-500/40 dark:stroke-indigo-400/45"
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={activePin[0]}
                    cy={activePin[1]}
                    r={theater === 'global' ? 42 : 19}
                    fill="none"
                    className="stroke-indigo-500/20 dark:stroke-indigo-400/20"
                    strokeWidth="0.7"
                  />
                </g>
              )}

              {/* Interactive Country Marker Pins */}
              {visibleCountries.map((c) => {
                const geo = geoByCountryId[c.id];
                if (!geo) return null;
                const [px, py] = projectPoint(geo.lonLat);
                const isSelected = c.id === activeCountry.id;
                const isPinStarred = watchlist.includes(c.id);
                const scaleFactor = theater === 'global' ? 1 : 0.45;

                return (
                  <g
                    key={c.id}
                    transform={`translate(${px}, ${py}) scale(${scaleFactor})`}
                    onClick={() => setActiveId(c.id)}
                    className="cursor-pointer"
                  >
                    {isSelected && (
                      <circle
                        r="14"
                        className="fill-indigo-500/30 animate-ping"
                      />
                    )}
                    <circle
                      r={isSelected ? '7' : isPinStarred ? '4.5' : '3.2'}
                      className={
                        isSelected
                          ? 'fill-indigo-600 dark:fill-white stroke-white dark:stroke-indigo-500'
                          : 'fill-slate-900 dark:fill-sky-400 stroke-white dark:stroke-slate-950'
                      }
                      strokeWidth="2"
                    />
                    {(isSelected || isPinStarred) && (
                      <g transform="translate(0, -14)">
                      <rect
                        x="-22"
                        y="-11"
                        width="44"
                        height="16"
                        rx="8"
                        className={
                          isSelected
                            ? 'fill-slate-900 dark:fill-white'
                            : 'fill-white/90 dark:fill-[#0d1222]/90 stroke-slate-300 dark:stroke-white/20'
                        }
                        strokeWidth="0.8"
                      />
                      <text
                        textAnchor="middle"
                        y="0"
                        className={`text-[9px] font-mono font-bold ${
                          isSelected
                            ? 'fill-white dark:fill-slate-900'
                            : 'fill-slate-800 dark:fill-slate-100'
                        }`}
                      >
                        {c.code}
                        {isPinStarred ? ' ★' : ''}
                      </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-3">
            <span>
              Selected: {activeCountry.flag} {activeCountry.name}
            </span>
            <span>
              Dashed Arcs = Active Arms Supply Corridors · Rank #{activeCountry.globalRank}
            </span>
          </div>
        </div>

        {/* Right-Hand Selected Country Quick Intel Panel */}
        <div className="lg:col-span-4 glass-card rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Flag
                  iso2={REGISTRY_BY_ID[activeCountry.id]?.iso2 ?? 'UN'}
                  className="w-10 h-7 rounded-md shadow ring-1 ring-black/10"
                />
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
                    {activeCountry.name}
                  </h2>
                  <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    Rank #{activeCountry.globalRank} ·{' '}
                    <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                      {activeCountry.powerTrend === 'Up' ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : (
                        <Minus className="w-3 h-3" />
                      )}
                      {activeCountry.powerTrend}
                    </span>
                  </p>
                </div>
              </div>

              <button
                onClick={() => onToggleWatchlist(activeCountry.id)}
                title={isStarred ? 'Remove from Watchlist' : 'Add to Watchlist'}
                className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center transition cursor-pointer hover:scale-105"
              >
                <Star
                  className={`w-4 h-4 ${
                    isStarred
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-400'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  Budget
                </p>
                <p className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {activeCountry.economy.defenseBudget}
                </p>
              </div>
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[10px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  Right Track
                </p>
                <p className="text-sm font-mono font-bold text-indigo-600 dark:text-indigo-400 mt-0.5">
                  {activeCountry.rightTrack.score} / 100
                </p>
              </div>
            </div>

            {/* Recent Country Alerts */}
            <div className="space-y-2.5">
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Recent Intelligence ({countryAlerts.length})
              </p>
              {countryAlerts.map((alert) => (
                <div
                  key={alert.id}
                  className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      {alert.sourceTier}
                    </span>
                    <span className="text-slate-400">{radarTime(alert)}</span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                    {alert.title}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => onOpenDossier(activeCountry.id)}
            className="w-full py-2.5 px-4 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition cursor-pointer shadow-md"
          >
            <span>Open Full {activeCountry.name} Dossier</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};