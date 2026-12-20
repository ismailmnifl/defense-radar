/** Thumbnail sizes Wikimedia actually serves (others 404). */
const WIDTH_BUCKETS = [1280, 500, 330, 250];

/**
 * Ask Wikimedia for a larger thumbnail of the same file. Pair with SafeImage,
 * which steps back down if the larger bucket does not exist for that file.
 */
export function upgradeImageWidth(url: string, target = 1280): string {
  if (!url) return url;
  if (/[?&]width=\d+/i.test(url)) {
    return url.replace(/([?&]width=)\d+/i, `$1${target}`);
  }
  const match = url.match(/\/(\d+)px-/);
  if (!match) return url;
  const current = Number(match[1]);
  const best = WIDTH_BUCKETS.find((width) => width >= target);
  return best && best > current
    ? url.replace(/\/\d+px-/, `/${best}px-`)
    : url;
}
