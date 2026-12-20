import React from 'react';
import { AlertTriangle, Info, RotateCcw } from 'lucide-react';

type BadgeTone =
  | 'slate'
  | 'emerald'
  | 'indigo'
  | 'amber'
  | 'rose'
  | 'sky';

const BADGE_TONES: Record<BadgeTone, string> = {
  slate:
    'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
  emerald:
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
  indigo:
    'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
  amber:
    'bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30',
  rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/30',
  sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-400 border-sky-500/30',
};

export const Badge: React.FC<{
  tone?: BadgeTone;
  className?: string;
  title?: string;
  children: React.ReactNode;
}> = ({ tone = 'slate', className = '', title, children }) => (
  <span
    title={title}
    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-mono font-semibold ${BADGE_TONES[tone]} ${className}`}
  >
    {children}
  </span>
);

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'ghost';
    size?: 'sm' | 'md';
  }
> = ({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) => {
  const variants = {
    primary:
      'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90 shadow-md',
    secondary:
      'bg-white/80 dark:bg-white/[0.06] border border-white dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10',
    ghost:
      'text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/[0.06]',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-[11px]',
    md: 'px-4 py-2 text-xs',
  };
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const Skeleton: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    className={`animate-pulse rounded-2xl bg-slate-300/40 dark:bg-white/[0.06] ${className}`}
  />
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon, title, description, action, className = '' }) => (
  <div
    className={`glass-card rounded-3xl p-8 sm:p-10 text-center flex flex-col items-center gap-3 ${className}`}
  >
    {icon && (
      <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
        {icon}
      </div>
    )}
    <p className="text-sm font-semibold text-slate-900 dark:text-white">
      {title}
    </p>
    {description && (
      <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
        {description}
      </p>
    )}
    {action}
  </div>
);

/** Small inline provenance/methodology note. */
export const InfoNote: React.FC<{
  children: React.ReactNode;
  tone?: 'info' | 'warning';
}> = ({ children, tone = 'info' }) => (
  <p
    className={`flex items-start gap-1.5 text-[11px] font-mono leading-relaxed ${
      tone === 'warning'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-slate-500 dark:text-slate-400'
    }`}
  >
    {tone === 'warning' ? (
      <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
    ) : (
      <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
    )}
    <span>{children}</span>
  </p>
);

export const ReloadButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <Button variant="secondary" size="sm" onClick={onClick}>
    <RotateCcw className="w-3.5 h-3.5" />
    Reload data
  </Button>
);
