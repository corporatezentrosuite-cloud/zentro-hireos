// Reserved route prefixes that cannot be used as org slugs
const RESERVED_ROUTES = [
  'login',
  'auth',
  'platform-admin',
  'interview',
  'status',
  'apply',
  'api',
  'health',
  'invite',
];

/**
 * Check if a path segment is a reserved system route (not an org slug).
 */
export function isReservedRoute(slug: string): boolean {
  return RESERVED_ROUTES.includes(slug.toLowerCase());
}

/**
 * Extract the org slug from the current URL path.
 * Returns null if the first path segment is a reserved route or empty.
 *
 * Examples:
 *   /acme/r/jobs       → "acme"
 *   /acme/dashboard    → "acme"
 *   /login             → null
 *   /platform-admin    → null
 *   /interview/abc123  → null
 */
export function getOrgSlugFromPath(pathname: string): string | null {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const firstSegment = segments[0];
  if (isReservedRoute(firstSegment)) return null;

  return firstSegment;
}

/**
 * Build a path prefixed with the org slug.
 * e.g. buildOrgPath("acme", "/r/jobs") → "/acme/r/jobs"
 */
export function buildOrgPath(orgSlug: string, path: string = '/'): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `/${orgSlug}${cleanPath}`;
}

/**
 * Strip the org slug prefix from a path.
 * e.g. stripOrgPrefix("/acme/r/jobs", "acme") → "/r/jobs"
 */
export function stripOrgPrefix(pathname: string, orgSlug: string): string {
  const prefix = `/${orgSlug}`;
  if (pathname.startsWith(prefix)) {
    const rest = pathname.slice(prefix.length);
    return rest || '/';
  }
  return pathname;
}
