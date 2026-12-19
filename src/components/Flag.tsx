import React from 'react';

interface FlagProps {
  iso2: string;
  className?: string;
  title?: string;
}

/**
 * SVG flag from /public/flags. Emoji flags are not used because Windows
 * does not render flag emoji (it shows "MA" instead of the Moroccan flag).
 */
export const Flag: React.FC<FlagProps> = ({ iso2, className = '', title }) => (
  <img
    src={`${import.meta.env.BASE_URL}flags/${iso2.toUpperCase()}.svg`}
    alt={title ?? ''}
    title={title}
    loading="lazy"
    className={`object-cover ${className}`}
  />
);
