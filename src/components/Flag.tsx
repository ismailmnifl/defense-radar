import React, { useState } from 'react';

interface FlagProps {
  iso2: string;
  className?: string;
  title?: string;
  /** Intrinsic size hints (CSS classes still control the rendered size). */
  width?: number;
  height?: number;
}

const FALLBACK_ISO = 'UN';

/**
 * SVG flag from /public/flags. Emoji flags are not used because Windows
 * does not render flag emoji (it shows "MA" instead of the Moroccan flag).
 * Unknown codes and failed loads fall back to the neutral UN flag.
 */
const FlagComponent: React.FC<FlagProps> = ({
  iso2,
  className = '',
  title,
  width = 24,
  height = 16,
}) => {
  const [failedIso, setFailedIso] = useState<string | null>(null);
  const code = iso2.toUpperCase();
  const resolved = failedIso === code ? FALLBACK_ISO : code;

  return (
    <img
      src={`${import.meta.env.BASE_URL}flags/${resolved}.svg`}
      alt={title ?? ''}
      title={title}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      onError={() => setFailedIso(code)}
      className={`object-cover ${className}`}
    />
  );
};

// Flags are rendered in long lists (maps, switchers, rankings): memoize them.
export const Flag = React.memo(FlagComponent);
