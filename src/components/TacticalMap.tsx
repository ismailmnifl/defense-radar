import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Star,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  Minus,
  ShieldCheck,
  Crosshair,
  Maximize2,
  Minimize2,
  List,
} from 'lucide-react';
import {
  geoNaturalEarth1,
  geoPath,
  geoGraticule10,
  geoCentroid,
  geoCircle,
  geoArea,
} from 'd3-geo';
import { feature } from 'topojson-client';
import worldData from 'world-atlas/countries-110m.json';
import type { CountryDossier, RadarItem } from '../types/defense';
import {
  REGISTRY_BY_MAP_NAME,
  REGISTRY_BY_ID,
  COUNTRY_REGISTRY,
} from '../data/countryRegistry';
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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [listView, setListView] = useState(false);
  const [showArcs, setShowArcs] = useState(true);
  const mapCardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await mapCardRef.current?.requestFullscreen();
    } catch {
      // Fullscreen is unsupported or blocked; the map still works inline.
    }
  };

  const visibleCountries = filterWatchlist
    ? countries.filter((c) => watchlist.includes(c.id))
    : countries;

  // When the watchlist filter is on, the panel must show a watchlisted
  // country (or the empty state) - never a country that was filtered out.
  const activeCountry = filterWatchlist
    ? (countries.find((c) => c.id === activeId && watchlist.includes(c.id)) ??
      countries.find((c) => watchlist.includes(c.id)))
    : (countries.find((c) => c.id === activeId) ?? countries[0]);

  const countryAlerts = activeCountry
    ? radarItems.filter((item) => item.countryId === activeCountry.id)
    : [];

  const isStarred = activeCountry
    ? watchlist.includes(activeCountry.id)
    : false;

  // Build Natural Earth vector paths, country geography & graticule once
  const {
    countryPaths,
    graticulePath,
    projectPoint,
    pathGenerator,
    geoByCountryId,
    countryIdByIso,
    trackedIso,
  } = useMemo(() => {
    const topology = worldData as unknown as Parameters<typeof feature>[0] & {
      objects: { countries: Parameters<typeof feature>[1] };
    };
    const geojson = feature(
      topology,
      topology.objects.countries
    ) as unknown as {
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

    // Pin at the centroid of the largest landmass: a plain centroid puts
    // France in the Atlantic (French Guiana) or Norway near Svalbard.
    const pinForFeature = (f: GeoJSON.Feature): [number, number] => {
      const geometry = f.geometry;
      if (
        geometry &&
        geometry.type === 'MultiPolygon' &&
        geometry.coordinates.length > 1
      ) {
        let largest = geometry.coordinates[0];
        let largestArea = -1;
        for (const polygon of geometry.coordinates) {
          const area = geoArea({ type: 'Polygon', coordinates: polygon });
          if (area > largestArea) {
            largestArea = area;
            largest = polygon;
          }
        }
        if (!largest) return geoCentroid(f);
        const [lon, lat] = geoCentroid({
          type: 'Feature',
          properties: {},
          geometry: { type: 'Polygon', coordinates: largest },
        });
        return [lon, lat];
      }
      const [lon, lat] = geoCentroid(f);
      return [lon, lat];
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
      geoMap[entry.id] = {
        lonLat: pinForFeature(f as GeoJSON.Feature),
        isoNumeric: String(f.id),
      };
    }

    const idByIso: Record<string, string> = Object.fromEntries(
      Object.entries(geoMap).map(([id, entry]) => [entry.isoNumeric, id])
    );

    return {
      countryPaths: paths,
      graticulePath: grat,
      projectPoint: proj,
      pathGenerator: pathGen,
      geoByCountryId: geoMap,
      countryIdByIso: idByIso,
      trackedIso: new Set(
        Object.values(geoMap).map((entry) => entry.isoNumeric)
      ),
    };
  }, []);

  const activeGeo = activeCountry
    ? geoByCountryId[activeCountry.id]
    : undefined;
  const activeIso = activeGeo?.isoNumeric;
  const activePin = activeGeo ? projectPoint(activeGeo.lonLat) : null;
  const rangePath = useMemo(() => {
    if (!rangeKm || !activeGeo) return null;
    const deg = (rangeKm / 6371) * (180 / Math.PI);
    return (
      pathGenerator(geoCircle().center(activeGeo.lonLat).radius(deg)()) ?? null
    );
  }, [rangeKm, activeGeo, pathGenerator]);

  // Arms corridors derived from the catalogued equipment origin mix (not
  // arms-transfer values - see the methodology note).
  const supplyArcs = useMemo(() => {
    const idByName = new Map<string, string>();
    for (const country of COUNTRY_REGISTRY) {
      idByName.set(country.name.toLowerCase(), country.id);
      idByName.set(country.mapName.toLowerCase(), country.id);
    }
    const arcs: { from: string; to: string; label: string }[] = [];
    const seen = new Set<string>();
    for (const country of countries) {
      for (const supplier of country.suppliers) {
        const fromId = idByName.get(supplier.country.trim().toLowerCase());
        if (!fromId || fromId === country.id) continue;
        const key = `${fromId}->${country.id}`;
        if (seen.has(key)) continue;
        seen.add(key);
        arcs.push({
          from: fromId,
          to: country.id,
          label: `${supplier.share}% of ${country.name}'s catalogued equipment`,
        });
      }
    }
    return arcs;
  }, [countries]);

  const mappedCountries = visibleCountries.filter(
    (country) => geoByCountryId[country.id]
  );

  // Group pins that would overlap on screen (Europe/Asia at global zoom) so
  // the map stays readable instead of stacking markers on top of each other.
  const pinClusters = useMemo(() => {
    const threshold = theater === 'global' ? 11 : 5;
    const clusters: {
      key: string;
      x: number;
      y: number;
      countries: CountryDossier[];
    }[] = [];

    for (const country of visibleCountries) {
      const geo = geoByCountryId[country.id];
      if (!geo) continue;
      const [x, y] = projectPoint(geo.lonLat);
      const target = clusters.find(
        (cluster) => Math.hypot(cluster.x - x, cluster.y - y) < threshold
      );
      if (target) target.countries.push(country);
      else clusters.push({ key: country.id, x, y, countries: [country] });
    }

    return clusters.map((cluster) => ({
      ...cluster,
      label: cluster.countries.map((country) => country.name).join(', '),
    }));
  }, [visibleCountries, geoByCountryId, projectPoint, theater]);

  if (!activeCountry) {
    return (
      <div className="glass-card rounded-3xl p-10 text-center">
        <p className="text-sm font-mono text-slate-500 dark:text-slate-400">
          No country data available.
        </p>
      </div>
    );
  }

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
            Natural Earth OSINT theater map across {countries.length} tracked
            nations with live arms-supply arcs.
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
              aria-pressed={!filterWatchlist}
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
              aria-pressed={filterWatchlist}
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

          <button
            type="button"
            onClick={() => setListView((value) => !value)}
            aria-pressed={listView}
            aria-label={listView ? 'Show map view' : 'Show list view'}
            title={listView ? 'Map view' : 'List view (screen-reader friendly)'}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
          >
            {listView ? (
              <MapPin className="w-3.5 h-3.5" />
            ) : (
              <List className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowArcs((value) => !value)}
            aria-pressed={showArcs}
            title="Toggle equipment-origin corridors"
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer ${
              showArcs
                ? 'bg-sky-600 text-white border-transparent'
                : 'bg-white/60 dark:bg-white/[0.05] text-slate-600 dark:text-slate-400 border-white/80 dark:border-white/10'
            }`}
          >
            Supply arcs
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen map' : 'Fullscreen map'}
            title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.05] border border-white/80 dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Map + Right-Hand Briefing Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Interactive Vector World Map */}
        <div
          ref={mapCardRef}
          className={`lg:col-span-8 glass-card rounded-3xl p-4 sm:p-5 relative overflow-hidden flex flex-col justify-between ${
            isFullscreen
              ? 'h-screen w-screen rounded-none bg-spatial-canvas'
              : ''
          }`}
        >
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 pb-2">
            <span className="flex items-center gap-1.5">
              <Crosshair className="w-3.5 h-3.5 text-indigo-500" />
              THEATER // {theater.toUpperCase()}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              {mappedCountries.length} TRACKED NODES · ARMS SUPPLY ARCS
            </span>
          </div>

          {listView ? (
            <div className="rounded-2xl border border-white/70 dark:border-white/[0.07] bg-white/50 dark:bg-white/[0.03] overflow-y-auto max-h-[430px]">
              <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
                {mappedCountries.map((country) => (
                  <li key={country.id}>
                    <button
                      type="button"
                      onClick={() => setActiveId(country.id)}
                      aria-pressed={country.id === activeCountry.id}
                      className={`w-full flex items-center justify-between gap-3 px-3 py-2 text-left text-xs transition cursor-pointer ${
                        country.id === activeCountry.id
                          ? 'bg-indigo-500/10 dark:bg-indigo-500/20'
                          : 'hover:bg-white/70 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Flag
                          iso2={REGISTRY_BY_ID[country.id]?.iso2 ?? 'UN'}
                          className="w-5 h-3.5 rounded-[2px] shrink-0"
                        />
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {country.name}
                        </span>
                        {watchlist.includes(country.id) && (
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                        )}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        #{country.globalRank} · {country.economy.defenseBudget}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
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
                      onClick={() => {
                        const countryId = countryIdByIso[cp.id];
                        if (countryId) setActiveId(countryId);
                      }}
                      className={`${
                        isSelectedCountry
                          ? 'fill-indigo-500/45 dark:fill-indigo-500/40 stroke-indigo-600 dark:stroke-indigo-300 transition-colors'
                          : isTracked
                            ? 'fill-slate-400/35 dark:fill-slate-600/45 stroke-white/80 dark:stroke-slate-500/40'
                            : 'fill-slate-300/55 dark:fill-slate-800/70 stroke-white/70 dark:stroke-slate-700/45'
                      } ${countryIdByIso[cp.id] ? 'cursor-pointer' : ''}`}
                      strokeWidth={isSelectedCountry ? '1.1' : '0.45'}
                    >
                      {countryIdByIso[cp.id] && (
                        <title>
                          {REGISTRY_BY_ID[countryIdByIso[cp.id] ?? '']?.name ??
                            cp.id}
                        </title>
                      )}
                    </path>
                  );
                })}

                {/* Curved Equipment-Origin Corridors */}
                {showArcs &&
                  supplyArcs.map((arc, idx) => {
                    const fromGeo = geoByCountryId[arc.from];
                    const toGeo = geoByCountryId[arc.to];
                    if (!fromGeo || !toGeo) return null;
                    const [x1, y1] = projectPoint(fromGeo.lonLat);
                    const [x2, y2] = projectPoint(toGeo.lonLat);
                    const mx = (x1 + x2) / 2;
                    const my = Math.min(y1, y2) - Math.abs(x2 - x1) * 0.16;
                    const isRelevant =
                      arc.from === activeCountry.id ||
                      arc.to === activeCountry.id;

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
                      >
                        <title>
                          {REGISTRY_BY_ID[arc.from]?.name ?? arc.from} →{' '}
                          {REGISTRY_BY_ID[arc.to]?.name ?? arc.to}: {arc.label}
                        </title>
                      </path>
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

                {/* Interactive Country Marker Pins (clustered when overlapping) */}
                {pinClusters.map((cluster) => {
                  const representative = cluster.countries[0];
                  if (!representative) return null;
                  const isSelected = cluster.countries.some(
                    (country) => country.id === activeCountry.id
                  );
                  const isPinStarred = cluster.countries.some((country) =>
                    watchlist.includes(country.id)
                  );
                  const isCluster = cluster.countries.length > 1;

                  return (
                    <g
                      key={cluster.key}
                      transform={`translate(${cluster.x}, ${cluster.y})`}
                      tabIndex={0}
                      role="button"
                      aria-label={
                        isCluster
                          ? `${cluster.countries.length} countries: ${cluster.label}`
                          : cluster.label
                      }
                      onClick={() => setActiveId(representative.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setActiveId(representative.id);
                        }
                      }}
                      className="cursor-pointer outline-none focus-visible:opacity-70"
                    >
                      <title>{cluster.label}</title>
                      {isSelected && !isCluster && (
                        <circle
                          r="14"
                          className="fill-indigo-500/30 animate-ping"
                        />
                      )}
                      <circle
                        r={
                          isCluster
                            ? 6
                            : isSelected
                              ? 7
                              : isPinStarred
                                ? 4.5
                                : 3.2
                        }
                        className={
                          isSelected
                            ? 'fill-indigo-600 dark:fill-white stroke-white dark:stroke-indigo-500'
                            : isCluster
                              ? 'fill-amber-500 dark:fill-amber-400 stroke-white dark:stroke-slate-950'
                              : 'fill-slate-900 dark:fill-sky-400 stroke-white dark:stroke-slate-950'
                        }
                        strokeWidth="2"
                      />
                      {isCluster && (
                        <text
                          textAnchor="middle"
                          y="2.5"
                          className="fill-white text-[7px] font-mono font-bold pointer-events-none"
                        >
                          {cluster.countries.length}
                        </text>
                      )}
                      {!isCluster && (isSelected || isPinStarred) && (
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
                            className={`text-[10px] font-mono font-bold ${
                              isSelected
                                ? 'fill-white dark:fill-slate-900'
                                : 'fill-slate-800 dark:fill-slate-100'
                            }`}
                          >
                            {representative.code}
                            {isPinStarred ? ' ★' : ''}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-slate-500 dark:text-slate-400 pt-2">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-white" />
              Selected
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-sky-400" />
              Tracked
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Cluster
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-4 border-t border-dashed border-indigo-400" />
              Arms corridor
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-3 h-3 rounded-full border border-dashed border-rose-500 bg-rose-500/10" />
              Range ring
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-3">
            <span>
              Selected:{' '}
              <Flag
                iso2={REGISTRY_BY_ID[activeCountry.id]?.iso2 ?? 'UN'}
                className="inline-block w-4 h-3 rounded-[2px] align-[-1px]"
              />{' '}
              {activeCountry.name}
            </span>
            <span>
              Dashed Arcs = Catalogued Equipment Origin · Rank #
              {activeCountry.globalRank}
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
                    <span
                      className={`inline-flex items-center gap-0.5 font-semibold ${
                        activeCountry.powerTrend === 'Up'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : activeCountry.powerTrend === 'Down'
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {activeCountry.powerTrend === 'Up' ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : activeCountry.powerTrend === 'Down' ? (
                        <TrendingDown className="w-3 h-3" />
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
                aria-label={
                  isStarred ? 'Remove from watchlist' : 'Add to watchlist'
                }
                aria-pressed={isStarred}
                className="w-9 h-9 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center transition cursor-pointer hover:scale-105"
              >
                <Star
                  className={`w-4 h-4 ${
                    isStarred
                      ? 'text-amber-400 fill-amber-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  Budget
                </p>
                <p className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                  {activeCountry.economy.defenseBudget}
                </p>
              </div>
              <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
                <p className="text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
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
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      {alert.sourceTier}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {radarTime(alert)}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
                    {alert.title}
                  </p>
                </div>
              ))}
              {countryAlerts.length === 0 && (
                <p className="rounded-2xl border border-dashed border-slate-300/70 dark:border-white/10 py-4 text-center text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  No recent intelligence for {activeCountry.name}.
                </p>
              )}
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
