/**
 * ResusCode design tokens — the single source of truth for both themes.
 *
 * `src/index.css` mirrors these values as CSS custom properties (`--rc-*` -> `--color-*`);
 * `tokens.test.ts` keeps the two in sync and enforces WCAG AA contrast in both themes.
 *
 * Clinical colour meanings are fixed: crit = arrest/shock/danger, warn = warning,
 * cyber = CPR/info, good = ROSC/OK, peds = pediatric badge. Never reuse them decoratively.
 */

export type ThemeName = 'dark' | 'light';

export const TOKEN_NAMES = ['bg', 'panel', 'panel2', 'panel3', 'line', 'line-bright', 'ink', 'mute',
  'crit', 'critdeep', 'warn', 'cyber', 'good', 'peds'] as const;
export type TokenName = (typeof TOKEN_NAMES)[number];

export const TOKENS: Record<ThemeName, Record<TokenName, string>> = {
  dark: {
    bg: '#070b14',
    panel: '#0d1524',
    panel2: '#131f33',
    panel3: '#1a2942',
    line: '#24374f',
    'line-bright': '#38547a',
    ink: '#eff4fd',
    mute: '#9aabc5',
    crit: '#f05252',
    critdeep: '#7f1d1d',
    warn: '#fbbf24',
    cyber: '#22d3ee',
    good: '#34d399',
    peds: '#a78bfa',
  },
  light: {
    bg: '#f6f8fc',
    panel: '#ffffff',
    panel2: '#edf1f7',
    panel3: '#e2e8f1',
    line: '#cdd7e5',
    'line-bright': '#93a6bf',
    ink: '#0e1729',
    mute: '#4a5a72',
    crit: '#c0272d',
    critdeep: '#7f1d1d',
    warn: '#9a5b00',
    cyber: '#0b6f88',
    good: '#067a5b',
    peds: '#6b21a8',
  },
};

/** `<meta name="theme-color">` follows the active theme's background. */
export const THEME_COLOR: Record<ThemeName, string> = { dark: TOKENS.dark.bg, light: TOKENS.light.bg };

const channel = (hex: string, i: number): number => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};

const luminance = (hex: string): number =>
  0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);

/** WCAG 2.x contrast ratio for two `#rrggbb` colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
