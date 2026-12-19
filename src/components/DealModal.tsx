import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ArrowUpRight,
  Megaphone,
  Calendar,
  Factory,
  DollarSign,
  Shield,
} from 'lucide-react';
import type { ProcurementDeal } from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';

export interface DealWithContext extends ProcurementDeal {
  countryId?: string;
  countryName?: string;
  countryFlag?: string;
}

interface DealModalProps {
  deal: DealWithContext | null;
  onClose: () => void;
  /** Optional: navigate to the country dossier. */
  onOpenCountry?: (countryId: string) => void;
}

const stageColor = (stage: DealWithContext['stage']) => {
  switch (stage) {
    case 'Rumor':
    case 'In Talks':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30';
    case 'Signed':
      return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    case 'Delivering':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    default:
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
  }
};

const confidenceColor = (confidence?: DealWithContext['confidence']) => {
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

export const DealModal: React.FC<DealModalProps> = ({
  deal,
  onClose,
  onOpenCountry,
}) => {
  useEffect(() => {
    if (!deal) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [deal, onClose]);

  if (!deal) return null;

  const isUnconfirmed = deal.stage === 'Rumor' || deal.stage === 'In Talks';
  const iso2 = deal.countryId ? REGISTRY_BY_ID[deal.countryId]?.iso2 : undefined;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-md p-0 sm:p-6"
      onClick={onClose}
    >
      <div
        onClick={(event) => event.stopPropagation()}
        className="w-full sm:max-w-xl max-h-[88vh] rounded-t-3xl sm:rounded-3xl glass-shell shadow-2xl overflow-y-auto"
      >
        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase border ${stageColor(
                  deal.stage
                )}`}
              >
                {deal.stage}
              </span>
              {deal.confidence && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold border ${confidenceColor(
                    deal.confidence
                  )}`}
                >
                  {deal.confidence}
                </span>
              )}
            </div>
            <button
              onClick={onClose}
              aria-label="Close deal details"
              className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
            {deal.title}
          </h2>

          {isUnconfirmed && (
            <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3.5 flex items-start gap-2.5">
              <Megaphone className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-[11px] sm:text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                {deal.stage === 'In Talks'
                  ? 'Reported negotiation - not a signed contract. Terms, quantities and value are unconfirmed.'
                  : 'Unverified rumor from open-source reporting. Treat as a lead to investigate, not a fact.'}
              </p>
            </div>
          )}

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {deal.summary}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
              <p className="text-[9px] font-mono uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <DollarSign className="w-3 h-3" /> Value
              </p>
              <p className="text-sm font-mono font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {deal.value}
              </p>
            </div>
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
              <p className="text-[9px] font-mono uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Date
              </p>
              <p className="text-sm font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {deal.date}
              </p>
            </div>
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
              <p className="text-[9px] font-mono uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Factory className="w-3 h-3" /> Supplier
              </p>
              <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                {deal.supplier}
              </p>
            </div>
            <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3">
              <p className="text-[9px] font-mono uppercase text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Shield className="w-3 h-3" /> Branch
              </p>
              <p className="text-xs font-semibold text-slate-900 dark:text-white mt-0.5">
                {deal.branch}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/60 dark:border-white/10">
            <div className="flex items-center gap-2 min-w-0">
              {iso2 && (
                <Flag
                  iso2={iso2}
                  title={deal.countryName}
                  className="w-6 h-4 rounded-[2px] shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                  {deal.countryName ?? 'Unknown country'}
                </p>
                {deal.source && (
                  <p className="text-[10px] font-mono text-slate-400 dark:text-slate-500 truncate">
                    Source: {deal.source}
                  </p>
                )}
              </div>
            </div>

            {onOpenCountry && deal.countryId && (
              <button
                onClick={() => {
                  onOpenCountry(deal.countryId as string);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition cursor-pointer shrink-0"
              >
                Open country dossier
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
