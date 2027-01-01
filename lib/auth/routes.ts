export const protectedPathPrefixes = [
  "/account",

  "/dashboard",
  "/dealer",
  "/edit-advert",
  "/messages",
  "/payment-success",
  "/publish-advert",
  "/stock",
] as const;

export function isProtectedPath(pathname: string) {
  return protectedPathPrefixes.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

/**
 * A path on this site, or null. Browsers read "/\evil.com" as "//evil.com"
 * and ignore tabs and line breaks, so anything containing those is refused.
 */
export function safeNextPath(next: string | null) {
  return next?.startsWith("/") && !next.startsWith("//") && !/[\\\u0000-\u001f]/.test(next) ? next : null;
}

export function loginPathFor(pathname: string, reason = "session_expired") {
  const params = new URLSearchParams({ next: pathname, reason });
  return `/login?${params.toString()}`;
}
