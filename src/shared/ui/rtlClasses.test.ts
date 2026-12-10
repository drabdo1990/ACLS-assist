/**
 * RTL guard: the UI must stay mirror-safe in Arabic, so Tailwind classes use logical
 * directions (ms/me/ps/pe/start/end/text-start/text-end/border-s/border-e) never physical ones.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const SRC = path.resolve(__dirname, '../..');

export function physicalClasses(code: string): string[] {
  const out: string[] = [];
  for (const m of code.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/gs)) {
    // Only strings that look like class lists (contain a space or a hyphenated token).
    for (const tok of m[2].split(/\s+/)) {
      const t = tok.replace(/^[\w-]+:/, '').replace(/^(?:[\w-]+:)+/, '');
      if (/^-?(?:m[lr]|p[lr]|left|right|border-[lr]|rounded-[lr]|rounded-t[lr]|rounded-b[lr]|text-(?:left|right))-[\w[\]./%]+$/.test(t) || /^text-(?:left|right)$/.test(t) || /^border-[lr]$/.test(t)) out.push(tok);
    }
  }
  return out;
}

function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...tsxFiles(p));
    else if (e.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

describe('physicalClasses', () => {
  it('flags physical classes, including variants, and ignores logical ones', () => {
    expect(physicalClasses('className="ml-2 md:pr-4 text-left ms-2 pe-4 text-start -mr-1"')).toEqual(['ml-2', 'md:pr-4', 'text-left', '-mr-1']);
    expect(physicalClasses('const right = 1; <Panel right={x} />')).toEqual([]);
  });
});

describe('RTL', () => {
  it('no component uses a physical-direction Tailwind class', () => {
    const bad = tsxFiles(SRC).flatMap((f) => physicalClasses(fs.readFileSync(f, 'utf8')).map((c) => `${path.relative(SRC, f)}: ${c}`));
    expect(bad).toEqual([]);
  });
});
