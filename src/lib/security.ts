/**
 * One policy for both delivery paths: the meta tag injected at build time
 * (static hosting) and the HTTP headers the worker adds (Cloudflare).
 *
 * - scripts/styles need 'unsafe-inline' for the pre-paint theme script and
 *   React style attributes; everything else is locked to this origin.
 * - images allow any https host because RSS thumbnails come from publishers,
 *   but plain http is blocked.
 * - connect-src only permits this origin and the Wikipedia lookups.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://en.wikipedia.org",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-src 'none'",
].join('; ');

/** Header-only additions (frame-ancestors is ignored in a meta tag). */
export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': `${CONTENT_SECURITY_POLICY}; frame-ancestors 'none'`,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};
