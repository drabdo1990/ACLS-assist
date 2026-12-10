/**
 * Theme preference (dark / light / system) and its application to the document.
 *
 * Platform layer: no React and no `shared/ui` import — the caller passes the theme colours
 * (`THEME_COLOR` from `shared/ui/tokens.ts`) so this stays testable in Node.
 */
import type { KV } from './kv';
import { canWriteSession } from './tabLock';

export type ThemePref = 'dark' | 'light' | 'system';
export const THEME_KEY = 'resuscode.theme';

/** Missing or corrupt stored value falls back to the OS setting. */
export function readThemePref(kv: KV | null): ThemePref {
  try {
    const v = kv?.get(THEME_KEY);
    return v === 'dark' || v === 'light' ? v : 'system';
  } catch {
    return 'system';
  }
}

/** Returns false when storage is unavailable, blocked, or read-only (second tab). */
export function saveThemePref(kv: KV | null, p: ThemePref): boolean {
  if (!kv || !canWriteSession()) return false;
  try {
    return kv.set(THEME_KEY, p);
  } catch {
    return false;
  }
}

export function resolveTheme(p: ThemePref, systemDark: boolean): 'dark' | 'light' {
  if (p === 'system') return systemDark ? 'dark' : 'light';
  return p;
}

export interface ThemeEnv {
  root: { classList: { add(c: string): void; remove(c: string): void }; style: { colorScheme: string } };
  meta: { setAttribute(n: string, v: string): void } | null;
  matchMedia(q: string): {
    matches: boolean;
    addEventListener(t: 'change', f: () => void): void;
    removeEventListener(t: 'change', f: () => void): void;
  };
}

/** The real document, or null during SSR / Node tests. */
export function browserThemeEnv(): ThemeEnv | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  return {
    root: document.documentElement,
    meta: document.querySelector('meta[name="theme-color"]'),
    matchMedia: (q) => window.matchMedia(q),
  };
}

/** Applies the theme now; for 'system' also follows OS changes. Returns an unsubscribe. */
export function applyTheme(
  p: ThemePref,
  env: ThemeEnv | null = browserThemeEnv(),
  colors: Record<'dark' | 'light', string>,
): () => void {
  if (!env) return () => {};
  const query = env.matchMedia('(prefers-color-scheme: dark)');
  const paint = () => {
    const theme = resolveTheme(p, query.matches);
    // Exactly one theme class, so a stale class never fights the new choice.
    env.root.classList.remove('dark');
    env.root.classList.remove('light');
    env.root.classList.add(theme);
    env.root.style.colorScheme = theme;
    env.meta?.setAttribute('content', colors[theme]);
  };
  paint();
  if (p !== 'system') return () => {};
  const onChange = () => paint();
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
