import React from 'react';

const Block: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    className={`animate-pulse rounded-3xl bg-slate-300/40 dark:bg-white/[0.06] ${className}`}
  />
);

/** Placeholder shown while the first (small) static payload loads. */
export const BootSkeleton: React.FC = () => (
  <div
    role="status"
    aria-label="Loading intelligence data"
    className="space-y-6"
  >
    <span className="sr-only">Loading intelligence data...</span>
    <Block className="h-28" />
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      <Block className="h-64 lg:col-span-7" />
      <Block className="h-64 lg:col-span-5" />
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[0, 1, 2, 3, 4, 5].map((index) => (
        <Block key={index} className="h-40" />
      ))}
    </div>
  </div>
);
