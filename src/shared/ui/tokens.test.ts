import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { TOKENS, TOKEN_NAMES, THEME_COLOR, contrastRatio } from './tokens';

describe('contrastRatio', () => {
  it('matches WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 1);
  });
});

describe.each(['dark', 'light'] as const)('%s theme', (theme) => {
  const t = TOKENS[theme];
  it('body text and muted text meet AA on bg and panels', () => {
    for (const surface of [t.bg, t.panel, t.panel2]) {
      expect(contrastRatio(t.ink, surface)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(t.mute, surface)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('clinical colours are readable as text on bg and panel', () => {
    for (const c of [t.crit, t.warn, t.cyber, t.good, t.peds]) {
      expect(contrastRatio(c, t.bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c, t.panel)).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('theme-color matches bg', () => expect(THEME_COLOR[theme]).toBe(t.bg));
});

describe('index.css', () => {
  const css = fs.readFileSync(path.resolve(__dirname, '../../index.css'), 'utf8');
  const block = (sel: RegExp) => css.slice(css.search(sel), css.indexOf('}', css.search(sel)));
  it('declares every token for both themes with the same values as tokens.ts', () => {
    const dark = block(/:root,\s*:root\.dark\s*\{/);
    const light = block(/:root\.light\s*\{/);
    for (const n of TOKEN_NAMES) {
      expect(css).toContain(`--color-${n}: var(--rc-${n});`);
      expect(dark).toContain(`--rc-${n}: ${TOKENS.dark[n]};`);
      expect(light).toContain(`--rc-${n}: ${TOKENS.light[n]};`);
    }
  });
});
