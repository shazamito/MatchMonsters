import { useSyncExternalStore } from 'react';

export const BASE_URL = (import.meta.env.BASE_URL || '/match-monsters/').replace(/\/+$/, '');

export function appPath(path: string): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (clean === '/' || clean === BASE_URL || clean === `${BASE_URL}/`) return `${BASE_URL}/`;
  if (clean.startsWith(`${BASE_URL}/`)) return clean;
  return `${BASE_URL}${clean}`;
}

export function stripBase(pathname: string): string {
  if (pathname === BASE_URL || pathname === `${BASE_URL}/`) return '/';
  if (pathname.startsWith(`${BASE_URL}/`)) return pathname.slice(BASE_URL.length) || '/';
  return pathname || '/';
}

const listeners = new Set<() => void>();
window.addEventListener('popstate', () => listeners.forEach((l) => l()));

export function navigate(path: string, replace = false): void {
  const full = appPath(path);
  if (replace) history.replaceState(null, '', full);
  else history.pushState(null, '', full);
  listeners.forEach((l) => l());
  window.scrollTo(0, 0);
}

export function usePath(): string {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => stripBase(location.pathname),
  );
}
