/**
 * Subpath-aware URL helpers so the app runs cleanly both at root (`/`, e.g. Vercel)
 * and under a repository subpath (`/classic-game-hub/`, e.g. GitHub Pages).
 */

export function getBasePrefix(baseUrl: string = import.meta.env.BASE_URL ?? '/'): string {
  const trimmed = baseUrl.trim();
  if (!trimmed || trimmed === '/') return '';
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return withLeading.replace(/\/+$/, '');
}

export function stripBasePath(pathname: string, baseUrl: string = import.meta.env.BASE_URL ?? '/'): string {
  const prefix = getBasePrefix(baseUrl);
  if (!pathname) return '/';
  if (prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    const rest = pathname.slice(prefix.length);
    return rest.startsWith('/') ? rest : `/${rest}`;
  }
  return pathname.startsWith('/') ? pathname : `/${pathname}`;
}

export function withBasePath(route: string, baseUrl: string = import.meta.env.BASE_URL ?? '/'): string {
  const prefix = getBasePrefix(baseUrl);
  const normalized = route.startsWith('/') ? route : `/${route}`;
  if (!prefix) return normalized;
  if (normalized === '/') return `${prefix}/`;
  return `${prefix}${normalized}`;
}
