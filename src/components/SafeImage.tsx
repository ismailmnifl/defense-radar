import React from 'react';
import placeholderUrl from '../assets/placeholder.svg';

/** Thumbnail sizes Wikimedia actually serves (others 404). */
const WIDTH_BUCKETS = [1280, 500, 330, 250];

function nextSmallerWidth(url: string): string | null {
  const match = url.match(/\/(\d+)px-/);
  if (!match) return null;
  const current = Number(match[1]);
  const next = WIDTH_BUCKETS.find((width) => width < current);
  return next ? url.replace(/\/\d+px-/, `/${next}px-`) : null;
}

/**
 * <img> that never shows a broken image: empty or failed sources step down
 * through the available Wikimedia thumbnail sizes, then fall back to the
 * bundled placeholder.
 */
const SafeImageComponent: React.FC<
  React.ImgHTMLAttributes<HTMLImageElement> & { eager?: boolean }
> = ({ src, alt = '', eager = false, ...props }) => (
  <img
    src={src || placeholderUrl}
    alt={alt}
    loading={eager ? 'eager' : 'lazy'}
    decoding="async"
    onError={(event) => {
      const img = event.currentTarget;
      const smaller = nextSmallerWidth(img.src);
      if (smaller) {
        img.src = smaller;
      } else {
        img.onerror = null;
        img.src = placeholderUrl;
      }
    }}
    {...props}
  />
);

// Cards re-render often; memo keeps image elements stable.
export const SafeImage = React.memo(SafeImageComponent);
