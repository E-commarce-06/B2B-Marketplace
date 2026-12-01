const KNOWN_SPREE_SUFFIXES = [
  "/api/v3/store",
  "/api/v3/admin",
  "/api/v3/seller",
  "/api/v3",
  "/admin",
] as const;

/**
 * Normalize a configured `SPREE_API_URL` so copy-pasted URLs without a scheme
 * (e.g. `api.example.com`) or with an accidental Spree mount suffix (e.g.
 * `https://api.example.com/admin` or `.../api/v3/store`) resolve cleanly to
 * the backend root URL that `@spree/sdk` expects.
 */
export function normalizeSpreeApiUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";

  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const parsed = new URL(withScheme);
    let pathname = parsed.pathname.replace(/\/+$/, "");
    for (const suffix of KNOWN_SPREE_SUFFIXES) {
      if (pathname.toLowerCase().endsWith(suffix)) {
        pathname = pathname.slice(0, -suffix.length);
        break;
      }
    }
    return `${parsed.origin}${pathname}`;
  } catch {
    return withScheme.replace(/\/+$/, "");
  }
}
