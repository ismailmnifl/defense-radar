import React from 'react';
import { History, Newspaper, TrendingUp, X } from 'lucide-react';
import type { RadarItem } from '../types/defense';
import { formatDate } from '../lib/format';

export interface DeltaDeal {
  id: string;
  title: string;
  stage: string;
  countryId: string;
  countryName: string;
}

interface DeltaFeedProps {
  seenAt?: string;
  newRadar: RadarItem[];
  newDeals: DeltaDeal[];
  onOpenBriefing: (item: RadarItem) => void;
  onOpenCountry: (countryId: string) => void;
  onDismiss: () => void;
}

const MAX_PER_GROUP = 3;

/** "What changed since your last visit" - computed from a local snapshot. */
export const DeltaFeed: React.FC<DeltaFeedProps> = ({
  seenAt,
  newRadar,
  newDeals,
  onOpenBriefing,
  onOpenCountry,
  onDismiss,
}) => {
  const total = newRadar.length + newDeals.length;
  if (total === 0) return null;

  return (
    <section className="glass-card rounded-3xl p-4 sm:p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <History className="w-4 h-4 text-indigo-500" />
            What changed since your last visit
          </h2>
          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
            {seenAt
              ? `Compared with ${formatDate(seenAt)}`
              : 'Since your last visit'}{' '}
            · {total} new item{total === 1 ? '' : 's'}
          </p>
        </div>
        <button
          onClick={onDismiss}
          aria-label="Dismiss what changed"
          className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {newRadar.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Newspaper className="w-3 h-3 text-sky-500" /> New briefings
            </p>
            {newRadar.slice(0, MAX_PER_GROUP).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onOpenBriefing(item)}
                className="w-full text-left text-xs text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 line-clamp-2 cursor-pointer"
              >
                {item.title}
              </button>
            ))}
            {newRadar.length > MAX_PER_GROUP && (
              <p className="text-[10px] font-mono text-slate-400">
                +{newRadar.length - MAX_PER_GROUP} more
              </p>
            )}
          </div>
        )}

        {newDeals.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-500" /> New deals
            </p>
            {newDeals.slice(0, MAX_PER_GROUP).map((deal) => (
              <button
                key={deal.id}
                type="button"
                onClick={() => onOpenCountry(deal.countryId)}
                className="w-full text-left text-xs text-slate-700 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-300 line-clamp-2 cursor-pointer"
              >
                <span className="font-mono text-[10px] text-slate-400">
                  {deal.countryName} · {deal.stage}
                </span>{' '}
                {deal.title}
              </button>
            ))}
            {newDeals.length > MAX_PER_GROUP && (
              <p className="text-[10px] font-mono text-slate-400">
                +{newDeals.length - MAX_PER_GROUP} more
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
