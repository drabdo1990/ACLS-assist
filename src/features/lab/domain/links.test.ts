import { describe, it, expect } from 'vitest';
import { safeHttpsUrl } from './links';

describe('safeHttpsUrl', () => {
  it('accepts an https URL and trims surrounding whitespace', () => {
    expect(safeHttpsUrl('  https://example.com/a?b=1  ')).toBe('https://example.com/a?b=1');
  });

  it('accepts a URL of exactly 500 characters', () => {
    const url = 'https://example.com/' + 'a'.repeat(500 - 'https://example.com/'.length);
    expect(url).toHaveLength(500);
    expect(safeHttpsUrl(url)).toBe(url);
  });

  it.each([
    ['javascript scheme', 'javascript:alert(1)'],
    ['data scheme', 'data:text/html,x'],
    ['http scheme', 'http://example.com'],
    ['credentials', 'https://user:pw@example.com'],
    ['username only', 'https://user@example.com'],
    ['too long', 'https://example.com/' + 'a'.repeat(500)],
    ['protocol relative', '//example.com'],
    ['not a url', 'not a url'],
    ['empty', ''],
    ['whitespace only', '   '],
    ['internal whitespace', 'https://exa mple.com'],
  ])('rejects %s', (_name, value) => {
    expect(safeHttpsUrl(value)).toBeNull();
  });

  it('rejects non-strings', () => {
    expect(safeHttpsUrl(null)).toBeNull();
    expect(safeHttpsUrl(undefined)).toBeNull();
    expect(safeHttpsUrl(42)).toBeNull();
    expect(safeHttpsUrl({})).toBeNull();
  });
});
