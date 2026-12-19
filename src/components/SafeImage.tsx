import React from 'react';
import placeholderUrl from '../assets/placeholder.svg';

/**
 * <img> that never shows a broken image: empty or failed sources fall back to
 * the bundled placeholder.
 */
export const SafeImage: React.FC<
  React.ImgHTMLAttributes<HTMLImageElement>
> = ({ src, alt = '', ...props }) => (
  <img
    src={src || placeholderUrl}
    alt={alt}
    onError={(event) => {
      const img = event.currentTarget;
      img.onerror = null;
      img.src = placeholderUrl;
    }}
    {...props}
  />
);
