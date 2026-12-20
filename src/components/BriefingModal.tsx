import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ExternalLink,
  ArrowUpRight,
  ShieldCheck,
  Bookmark,
  Copy,
  Download,
} from 'lucide-react';
import type { RadarItem } from '../types/defense';
import { REGISTRY_BY_ID } from '../data/countryRegistry';
import { Flag } from './Flag';
import { SafeImage } from './SafeImage';
import { radarTime } from '../lib/radar';
import { sourceTierColor } from '../lib/badges';
import { useDialogA11y } from '../lib/useDialogA11y';

interface BriefingModalProps {
  item: RadarItem | null;
  onClose: () => void;
  onOpenCountry?: (countryId: string) => void;
  saved?: boolean;
  onToggleSave?: (id: string) => void;
}

const confidenceColor = (confidence: RadarItem['confidence']) => {
  switch (confidence) {
    case 'Confirmed':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30';
    case 'Likely':
      return 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30';
    default:
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
  }
};

const impactColor = (impact: RadarItem['impact']) => {
  switch (impact) {
    case 'High':
      return 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30';
    case 'Medium':
      return 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30';
    default:
      return 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30';
  }
};

/** Full briefing reader: complete summary, source link and country jump. */
export const BriefingModal: React.FC<BriefingModalProps> = ({
  item,
  onClose,
  onOpenCountry,
  saved = false,
  onToggleSave,
}) => {
  const [copied, setCopied] = useState(false);
  const dialogRef = useDialogA11y<HTMLDivElement>(Boolean(item), { onClose });

  if (!item) return null;

  const iso2 = REGISTRY_BY_ID[item.countryId]?.iso2 ?? 'UN';

  const copyBriefing = async () => {
    const briefing = [
      item.title,
      `${item.countryName} · ${item.category} · ${radarTime(item)}`,
      `Source: ${item.source} (${item.sourceTier})`,
      item.summary,
      item.link ? `Read more: ${item.link}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    try {
      await navigator.clipboard.writeText(briefing);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable (insecure context).
    }
  };

  /** Download a cited Markdown brief (PDF comes from the browser print dialog). */
  const exportMarkdown = () => {
    const lines = [
      `# ${item.title}`,
      '',
      `- **Country:** ${item.countryName}`,
      `- **Category:** ${item.category}`,
      `- **Source:** ${item.source} (${item.sourceTier})`,
      `- **Confidence:** ${item.confidence} · **Impact:** ${item.impact}`,
      `- **Published:** ${item.publishedAt ?? item.timestamp}`,
      ...(item.link ? [`- **Link:** ${item.link}`] : []),
      '',
      item.summary,
      '',
      '---',
      'Exported from AEGIS // Defense & Economy Intelligence',
    ];
    const blob = new Blob([lines.join('\n')], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `aegis-briefing-${item.id}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-md p-0 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={item.title}
        tabIndex={-1}
        className="w-full sm:max-w-2xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl glass-shell shadow-2xl overflow-y-auto outline-none"
      >
        <div className="relative">
          {item.imageUrl && (
            <div className="relative h-48 sm:h-56 overflow-hidden rounded-t-3xl">
              <SafeImage
                src={item.imageUrl}
                alt={item.title}
                eager
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
            </div>
          )}
          <button
            onClick={onClose}
            aria-label="Close briefing"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/20 hover:bg-white/30 border border-white/30 flex items-center justify-center text-white backdrop-blur-md transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30">
              {item.category}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-semibold ${sourceTierColor(
                item.sourceTier
              )}`}
            >
              <ShieldCheck className="w-3 h-3" />
              {item.sourceTier}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${confidenceColor(
                item.confidence
              )}`}
            >
              {item.confidence}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold border ${impactColor(
                item.impact
              )}`}
            >
              {item.impact} impact
            </span>
          </div>

          <h2 className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white leading-snug">
            {item.title}
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500 dark:text-slate-400">
            <Flag iso2={iso2} className="w-5 h-3.5 rounded-[2px]" />
            {onOpenCountry ? (
              <button
                onClick={() => {
                  onOpenCountry(item.countryId);
                  onClose();
                }}
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                {item.countryName}
              </button>
            ) : (
              <span>{item.countryName}</span>
            )}
            <span>·</span>
            <span>{radarTime(item)}</span>
            <span>·</span>
            <span>{item.source}</span>
            {item.company && (
              <>
                <span>·</span>
                <span>{item.company}</span>
              </>
            )}
          </div>

          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {item.summary}
          </p>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-slate-200/60 dark:border-white/10">
            {onOpenCountry ? (
              <button
                onClick={() => {
                  onOpenCountry(item.countryId);
                  onClose();
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition cursor-pointer"
              >
                Open {item.countryName} dossier
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              {onToggleSave && (
                <button
                  onClick={() => onToggleSave(item.id)}
                  aria-pressed={saved}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-300/70 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/[0.06] transition cursor-pointer"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      saved ? 'fill-indigo-500 text-indigo-500' : ''
                    }`}
                  />
                  {saved ? 'Saved' : 'Save'}
                </button>
              )}
              <button
                onClick={copyBriefing}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-300/70 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/[0.06] transition cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={exportMarkdown}
                title="Download this briefing as Markdown"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full border border-slate-300/70 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/[0.06] transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                .md
              </button>
            </div>

            {item.link && (
              <a
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full border border-slate-300/70 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-white/[0.06] transition"
              >
                Read original article
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
