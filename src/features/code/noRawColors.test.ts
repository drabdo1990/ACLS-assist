import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

/** Every feature and the app shell: tokens only, no raw colours. */
const INCLUDE = ['src/features', 'src/app'];
const RAW = /#[0-9a-fA-F]{6}\b|rgba?\(/;

function tsxFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name).replace(/\\/g, '/');
    if (e.isDirectory()) out.push(...tsxFiles(p));
    else if (e.name.endsWith('.tsx')) out.push(p);
  }
  return out;
}

describe('no raw colours', () => {
  it('feature and app tsx use the token classes only', () => {
    const offenders: string[] = [];
    for (const root of INCLUDE) {
      for (const file of tsxFiles(root)) {
        const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
        lines.forEach((line, i) => {
          if (RAW.test(line)) offenders.push(`${file}:${i + 1}: ${line.trim()}`);
        });
      }
    }
    expect(offenders).toEqual([]);
  });
});
