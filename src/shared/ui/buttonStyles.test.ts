import { describe, it, expect } from 'vitest';
import { buttonClass } from './buttonStyles';

describe('buttonClass', () => {
  it('action size guarantees the 64px gloved-hand target', () => {
    expect(buttonClass('crit', 'action')).toMatch(/min-h-\[64px\]|min-h-16/);
  });
  it('uses tokens only, never raw colours', () => {
    for (const v of ['primary', 'crit', 'warn', 'good', 'cyber', 'neutral', 'ghost'] as const) {
      expect(buttonClass(v, 'regular')).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(/i);
    }
  });
  it('disabled and pressed states are distinct', () => {
    expect(buttonClass('primary', 'action', { disabled: true })).not.toBe(buttonClass('primary', 'action'));
    expect(buttonClass('primary', 'action', { pressed: true })).not.toBe(buttonClass('primary', 'action'));
  });
  it('every variant and size shows a keyboard focus ring', () => {
    for (const v of ['primary', 'crit', 'warn', 'good', 'cyber', 'neutral', 'ghost'] as const) {
      for (const s of ['action', 'regular', 'compact'] as const) {
        expect(buttonClass(v, s)).toMatch(/focus-visible:ring-2/);
      }
    }
  });
});
