import React from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  ExternalLink,
  Database,
  Calculator,
  ShieldAlert,
} from 'lucide-react';
import { useDialogA11y } from '../lib/useDialogA11y';
import { REPO_URL, correctionIssueUrl } from '../lib/constants';

interface MethodologyModalProps {
  onClose: () => void;
}

const SOURCES = [
  {
    name: 'Global Firepower 2026',
    href: 'https://www.globalfirepower.com/',
    usedFor:
      'The country power rank (#1-56). It is an opaque composite index, so it is shown as one input - not as ground truth.',
  },
  {
    name: 'SIPRI military expenditure',
    href: 'https://www.sipri.org/',
    usedFor:
      'Defense budgets and GDP share, read from SIPRI-based Wikipedia lists and the World Bank series (also SIPRI-sourced).',
  },
  {
    name: 'World Bank',
    href: 'https://data.worldbank.org/',
    usedFor:
      'Multi-year military expenditure history (indicator MS.MIL.XPND.CD, current US dollars).',
  },
  {
    name: 'Wikipedia / Wikimedia Commons',
    href: 'https://www.wikipedia.org/',
    usedFor:
      'Equipment order of battle, descriptions and imagery (CC BY-SA where applicable - attribution is kept on equipment pages).',
  },
  {
    name: 'Publisher RSS feeds',
    href: 'https://breakingdefense.com/',
    usedFor:
      'Briefings and news. Every item keeps its source name, tier and original link.',
  },
];

const DATA_FILES = [
  [
    'manifest.json',
    'Dataset version, content hash and the per-country file list.',
  ],
  [
    'countries/<id>.json',
    'One dossier per tracked country (budget, inventory, deals...).',
  ],
  [
    'equipment-index.json',
    'Slim equipment catalog the app loads (id, name, category...).',
  ],
  [
    'equipment.json',
    'Full equipment catalog including descriptions and specs.',
  ],
  [
    'radar.json',
    'The briefing feed (publishedAt, tier, confidence, source link).',
  ],
];

const Section: React.FC<{
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}> = ({ icon, title, children }) => (
  <section className="space-y-2">
    <h3 className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
      {icon}
      {title}
    </h3>
    <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed space-y-2">
      {children}
    </div>
  </section>
);

/** What the numbers mean, where they come from and how to reuse the data. */
export const MethodologyModal: React.FC<MethodologyModalProps> = ({
  onClose,
}) => {
  const dialogRef = useDialogA11y<HTMLDivElement>(true, { onClose });

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-md p-0 sm:p-6">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Methodology and open data"
        tabIndex={-1}
        className="w-full sm:max-w-3xl max-h-[90vh] rounded-t-3xl sm:rounded-3xl glass-shell shadow-2xl overflow-y-auto outline-none"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 sm:px-7 py-4 border-b border-slate-200/70 dark:border-white/10 bg-white/80 dark:bg-[#0d1222]/85 backdrop-blur-xl">
          <div>
            <p className="text-[11px] font-mono uppercase tracking-widest text-indigo-500">
              AEGIS
            </p>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
              Methodology &amp; Open Data
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close methodology"
            className="w-8 h-8 rounded-full bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-7 space-y-6">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Informational OSINT only. AEGIS is not affiliated with any
            government or armed force. Every figure is either curated, scraped
            from a public source or computed - and labelled as such.
          </p>

          <Section icon={<Database className="w-3.5 h-3.5" />} title="Sources">
            <ul className="space-y-2">
              {SOURCES.map((source) => (
                <li key={source.name}>
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    {source.name}
                  </a>{' '}
                  - {source.usedFor}
                </li>
              ))}
            </ul>
          </Section>

          <Section
            icon={<ShieldAlert className="w-3.5 h-3.5" />}
            title="Confidence labels"
          >
            <p>
              <strong>Source tiers</strong>: Tier 1 official/satellite, Tier 2
              defense press, Tier 3 OSINT rumor. <strong>Confidence</strong>:
              Confirmed (official or corroborated), Likely (credible reporting),
              Unverified (rumor - investigate, do not treat as fact).
            </p>
          </Section>

          <Section
            icon={<Calculator className="w-3.5 h-3.5" />}
            title="Right Track score (computed)"
          >
            <p>
              A transparent indicator, not an analyst verdict. Four axes are
              averaged:
            </p>
            <ul className="list-disc pl-5 space-y-1 font-mono text-[11px]">
              <li>Modernization = 10·log2(systems + 1), clamped 10-100</li>
              <li>
                Force balance = 25 + min(35, systems / 15) + origins·2, clamped
                20-90
              </li>
              <li>Supply resilience = 20 + origins·6, clamped 20-90</li>
              <li>
                Sustainability = 90 - (GDP share - 2)·12, clamped 25-85 (45
                without data)
              </li>
            </ul>
            <p>
              Status: Accelerating (score ≥ 75 and modernization ≥ 70), On Track
              (≥ 70), Mixed (≥ 50), At Risk, or Awaiting Data when no inputs
              exist.
            </p>
          </Section>

          <Section
            icon={<Calculator className="w-3.5 h-3.5" />}
            title="Equipment ratings"
          >
            <p>
              Analyst-entered 0-10 scores (capability, reliability, cost
              efficiency, combat proven). Scraped systems default to{' '}
              <strong>Unrated</strong> - AEGIS never invents a score. The
              supplier bar is an <strong>equipment origin mix</strong> from
              catalogued platforms, not SIPRI arms-transfer values.
            </p>
          </Section>

          <Section
            icon={<Database className="w-3.5 h-3.5" />}
            title="Open data"
          >
            <p>
              The generated dataset is published under <code>public/data/</code>{' '}
              and served next to the app (respect the deployment base path):
            </p>
            <ul className="space-y-1 font-mono text-[11px]">
              {DATA_FILES.map(([file, description]) => (
                <li key={file}>
                  <code className="text-indigo-600 dark:text-indigo-400">
                    /data/{file}
                  </code>{' '}
                  - {description}
                </li>
              ))}
            </ul>
            <p>
              <code>manifest.json</code> carries a <code>schemaVersion</code>{' '}
              and a deterministic <code>contentHash</code>, so clients can cache
              safely. Attribution: AEGIS // Defense &amp; Economy Intelligence,
              with the upstream sources above.
            </p>
          </Section>

          <Section
            icon={<ExternalLink className="w-3.5 h-3.5" />}
            title="Corrections & code"
          >
            <p>
              Spotted something wrong?{' '}
              <a
                href={correctionIssueUrl('Correction')}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                Open a data-correction issue
              </a>{' '}
              with a public source, or browse the{' '}
              <a
                href={REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                source code
              </a>
              .
            </p>
          </Section>
        </div>
      </div>
    </div>,
    document.body
  );
};
