import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Star,
  Bookmark,
  Database,
  Copy,
  Upload,
  ChevronRight,
  Newspaper,
  TrendingUp,
} from 'lucide-react';
import type { CountryDossier, RadarItem } from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { Button, EmptyState } from './ui';
import { useDialogA11y } from '../lib/useDialogA11y';
import { applyWorkspaceBackup, createWorkspaceBackup } from '../lib/workspace';

interface WorkspaceModalProps {
  countries: CountryDossier[];
  radarItems: RadarItem[];
  watchlist: string[];
  savedIds: string[];
  notes: Record<string, string>;
  onNoteChange: (id: string, note: string) => void;
  onOpenCountry: (countryId: string) => void;
  onOpenBriefing: (item: RadarItem) => void;
  onClose: () => void;
}

/**
 * Personal workspace: watchlist digest, saved briefings with notes, and a
 * portable backup of everything stored locally.
 */
export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  countries,
  radarItems,
  watchlist,
  savedIds,
  notes,
  onNoteChange,
  onOpenCountry,
  onOpenBriefing,
  onClose,
}) => {
  const dialogRef = useDialogA11y<HTMLDivElement>(true, { onClose });
  const [backupText, setBackupText] = useState('');
  const [backupMessage, setBackupMessage] = useState<string | null>(null);

  const watchlistCountries = countries
    .filter((country) => watchlist.includes(country.id))
    .sort((a, b) => a.globalRank - b.globalRank);

  const savedItems = savedIds
    .map((id) => radarItems.find((item) => item.id === id))
    .filter((item): item is RadarItem => Boolean(item));

  const copyBackup = async () => {
    const backup = JSON.stringify(
      createWorkspaceBackup(window.localStorage),
      null,
      2
    );
    setBackupText(backup);
    try {
      await navigator.clipboard.writeText(backup);
      setBackupMessage('Backup copied to the clipboard.');
    } catch {
      setBackupMessage('Backup generated below - copy it manually.');
    }
  };

  const restoreBackup = () => {
    const result = applyWorkspaceBackup(backupText, window.localStorage);
    if ('error' in result) {
      setBackupMessage(result.error);
      return;
    }
    setBackupMessage(
      `Restored ${result.restored.length} settings - reloading...`
    );
    window.setTimeout(() => window.location.reload(), 400);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-md p-0 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Workspace"
        tabIndex={-1}
        className="w-full sm:max-w-3xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl glass-shell shadow-2xl overflow-y-auto outline-none"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-slate-200/70 dark:border-white/10 bg-white/80 dark:bg-[#0d1222]/85 backdrop-blur-xl">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-indigo-500">
              Personal
            </p>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Workspace
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close workspace"
            className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-7">
          {/* Watchlist digest */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Star className="w-3.5 h-3.5" />
              Watchlist digest ({watchlistCountries.length})
            </h3>
            {watchlistCountries.length === 0 ? (
              <EmptyState
                icon={<Star className="w-5 h-5" />}
                title="Nothing on your watchlist"
                description="Star a country in the dossier or on the map and its latest intelligence shows up here."
              />
            ) : (
              <div className="space-y-2">
                {watchlistCountries.map((country) => {
                  const latestBriefing = radarItems.find(
                    (item) => item.countryId === country.id
                  );
                  const latestDeal = country.deals[0];
                  return (
                    <div
                      key={country.id}
                      className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3 space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenCountry(country.id)}
                        className="flex items-center gap-2.5 text-left cursor-pointer group"
                      >
                        <Flag
                          iso2={REGISTRY_BY_ID[country.id]?.iso2 ?? 'UN'}
                          className="w-6 h-4 rounded-[2px] shrink-0"
                        />
                        <span className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-300">
                          {country.name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          #{country.globalRank} ·{' '}
                          {country.economy.defenseBudget}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400 ml-auto" />
                      </button>

                      {latestBriefing && (
                        <button
                          type="button"
                          onClick={() => onOpenBriefing(latestBriefing)}
                          className="w-full flex items-start gap-2 text-left text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                        >
                          <Newspaper className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-500" />
                          <span className="line-clamp-1">
                            {latestBriefing.title}
                          </span>
                        </button>
                      )}

                      {latestDeal && (
                        <button
                          type="button"
                          onClick={() => onOpenCountry(country.id)}
                          className="w-full flex items-start gap-2 text-left text-xs text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                          <span className="line-clamp-1">
                            {latestDeal.title}{' '}
                            <span className="font-mono text-[11px] text-slate-400">
                              · {latestDeal.stage}
                            </span>
                          </span>
                        </button>
                      )}

                      {!latestBriefing && !latestDeal && (
                        <p className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                          No recent briefings or deals yet.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Saved briefings with notes */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Bookmark className="w-3.5 h-3.5" />
              Saved briefings ({savedItems.length})
            </h3>
            {savedItems.length === 0 ? (
              <EmptyState
                icon={<Bookmark className="w-5 h-5" />}
                title="No saved briefings"
                description="Bookmark a story in the Radar and it lands here with room for notes."
              />
            ) : (
              <div className="space-y-2">
                {savedItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white dark:border-white/10 p-3 space-y-2"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenBriefing(item)}
                      className="text-left text-sm font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                    >
                      {item.title}
                    </button>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      {item.countryName} · {item.source}
                    </p>
                    <textarea
                      value={notes[item.id] ?? ''}
                      onChange={(event) =>
                        onNoteChange(item.id, event.target.value)
                      }
                      placeholder="Your note on this briefing..."
                      aria-label={`Note for ${item.title}`}
                      rows={2}
                      className="w-full rounded-xl bg-white/80 dark:bg-white/[0.05] border border-white dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 resize-y"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Backup */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Database className="w-3.5 h-3.5" />
              Backup &amp; transfer
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Everything here lives in this browser only. Copy a backup to move
              your watchlist, saved briefings, notes, coalitions and theme to
              another device.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" size="sm" onClick={copyBackup}>
                <Copy className="w-3.5 h-3.5" />
                Copy backup
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={restoreBackup}
                disabled={!backupText.trim()}
              >
                <Upload className="w-3.5 h-3.5" />
                Restore from text
              </Button>
              {backupMessage && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {backupMessage}
                </span>
              )}
            </div>
            <textarea
              value={backupText}
              onChange={(event) => setBackupText(event.target.value)}
              placeholder="Paste an AEGIS workspace backup here to restore it..."
              aria-label="Workspace backup JSON"
              rows={4}
              className="w-full rounded-xl bg-white/80 dark:bg-white/[0.05] border border-white dark:border-white/10 px-3 py-2 text-[11px] font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400 resize-y"
            />
          </section>
        </div>
      </div>
    </div>,
    document.body
  );
};
