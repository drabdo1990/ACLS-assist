import { describe, it, expect } from 'vitest';
import { memoryKV } from '../../testing/memoryKV';
import { THEME_KEY, applyTheme, readThemePref, resolveTheme, saveThemePref, type ThemeEnv } from './theme';

const COLORS = { dark: '#000000', light: '#ffffff' };
function fakeEnv(systemDark: boolean) {
  const classes = new Set<string>();
  const listeners = new Set<() => void>();
  const mql = { matches: systemDark, addEventListener: (_: 'change', f: () => void) => listeners.add(f), removeEventListener: (_: 'change', f: () => void) => listeners.delete(f) };
  const env: ThemeEnv = {
    root: { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) }, style: { colorScheme: '' } },
    meta: { setAttribute: (_n, v) => (meta.value = v) },
    matchMedia: () => mql,
  };
  const meta = { value: '' };
  const flip = (dark: boolean) => { mql.matches = dark; listeners.forEach((f) => f()); };
  return { env, classes, meta, listeners, flip };
}

describe('theme preference', () => {
  it('defaults to system and ignores a corrupt stored value', () => {
    const kv = memoryKV();
    expect(readThemePref(kv)).toBe('system');
    kv.set(THEME_KEY, 'purple');
    expect(readThemePref(kv)).toBe('system');
    expect(readThemePref(null)).toBe('system');
  });
  it('round-trips a saved choice', () => {
    const kv = memoryKV();
    expect(saveThemePref(kv, 'light')).toBe(true);
    expect(readThemePref(kv)).toBe('light');
  });
  it('resolves system from the OS setting', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });
});

describe('applyTheme', () => {
  it('sets exactly one theme class, color-scheme and theme-color', () => {
    const f = fakeEnv(true);
    applyTheme('light', f.env, COLORS);
    expect([...f.classes]).toEqual(['light']);
    expect(f.env.root.style.colorScheme).toBe('light');
    expect(f.meta.value).toBe('#ffffff');
  });
  it('system follows OS changes until unsubscribed', () => {
    const f = fakeEnv(true);
    const stop = applyTheme('system', f.env, COLORS);
    expect([...f.classes]).toEqual(['dark']);
    f.flip(false);
    expect([...f.classes]).toEqual(['light']);
    stop();
    expect(f.listeners.size).toBe(0);
  });
  it('a fixed choice does not listen to the OS', () => {
    const f = fakeEnv(true);
    applyTheme('dark', f.env, COLORS);
    expect(f.listeners.size).toBe(0);
  });
  it('is a no-op outside a browser', () => {
    expect(() => applyTheme('dark', null, COLORS)()).not.toThrow();
  });
});
