/**
 * Generates a size-appropriate image URL so catalog cards, thumbnails, and PDP
 * galleries only download the bytes they actually display.
 */
export function getOptimizedImageUrl(
  src: string | undefined,
  width?: number,
  quality = 76
): string {
  if (!src) return "";
  const trimmed = src.trim();
  if (!trimmed || !width || width <= 0) return trimmed;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return trimmed;

  const safeW = Math.min(1600, Math.max(80, Math.round(width)));
  const safeQ = Math.min(92, Math.max(40, Math.round(quality)));

  // Local MongoDB-backed media routes (skip videos & streams)
  if (
    trimmed.startsWith("/api/media/") &&
    !trimmed.includes("/product-video/") &&
    !trimmed.endsWith("/stream")
  ) {
    const [basePath, existingQuery = ""] = trimmed.split("?");
    const params = new URLSearchParams(existingQuery);
    params.set("w", String(safeW));
    params.set("q", String(safeQ));
    return `${basePath}?${params.toString()}`;
  }

  // Cloudflare R2 media proxy routes (image extensions only)
  if (
    trimmed.startsWith("/api/r2/media/") &&
    /\.(webp|jpe?g|png|avif)(\?|$)/i.test(trimmed)
  ) {
    const [basePath, existingQuery = ""] = trimmed.split("?");
    const params = new URLSearchParams(existingQuery);
    params.set("w", String(safeW));
    params.set("q", String(safeQ));
    return `${basePath}?${params.toString()}`;
  }

  // Unsplash CDN URLs support native width/quality resizing
  if (/^https:\/\/images\.unsplash\.com\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      url.searchParams.set("w", String(safeW));
      url.searchParams.set("q", String(safeQ));
      url.searchParams.set("auto", "format");
      url.searchParams.set("fit", "max");
      return url.toString();
    } catch {
      return trimmed;
    }
  }

  return trimmed;
}

/**
 * Lightweight browser prefetch for adjacent gallery images so swiping or clicking
 * thumbnails feels instant.
 */
const prefetchedUrls = new Set<string>();

export function prefetchImageUrl(url: string | undefined): void {
  if (typeof window === "undefined" || !url) return;
  if (url.startsWith("data:") || url.startsWith("blob:")) return;
  if (prefetchedUrls.has(url)) return;
  prefetchedUrls.add(url);
  if (prefetchedUrls.size > 120) {
    const first = prefetchedUrls.values().next().value;
    if (first) prefetchedUrls.delete(first);
  }
  const img = new Image();
  img.decoding = "async";
  img.src = url;
}
