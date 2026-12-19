/**
 * Normalizes a Vite/deployment base path so it always starts and ends with a single '/'.
 * Empty, whitespace-only, undefined, or slash-only inputs resolve to '/'.
 */
export function normalizeBasePath(rawBase?: string): string {
  const trimmed = rawBase?.trim() ?? '';
  const stripped = trimmed.replace(/^\/+|\/+$/g, '');
  if (stripped.length === 0) {
    return '/';
  }
  return `/${stripped}/`;
}

/**
 * Resolves a static asset path against Vite's configured base URL (or an explicit override).
 * Strips leading slashes from relativePath and joins it onto the normalized base path.
 */
export function resolveAssetUrl(relativePath: string, baseUrl?: string): string {
  const normalizedBase = normalizeBasePath(baseUrl ?? import.meta.env?.BASE_URL);
  const cleanRelative = relativePath.replace(/^\/+/, '');
  return `${normalizedBase}${cleanRelative}`;
}
