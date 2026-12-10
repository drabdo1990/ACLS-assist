/**
 * Import boundaries. Every non-test source file belongs to a layer; a layer may import only itself and the
 * layers in MAY_IMPORT. A feature may import another feature only through its index. docs/ARCHITECTURE.md.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { parse } from '@babel/parser';

/** First matching src-relative prefix wins. Phase 2 step 1: platform, domain and test moved. Task 2.2 finishes. */
export const LAYERS: Array<[string, string]> = [
  ['testing/', 'test'],
  ['shared/platform/', 'platform'],
  ['domain/', 'domain'],
  ['i18n/useT.ts', 'view'],
  ['engine/', 'core'],
  ['admin/', 'admin'],
  ['hooks/', 'view'],
  ['components/', 'view'],
  ['screens/', 'view'],
  ['App.tsx', 'app'],
  ['main.tsx', 'app'],
  ['vite-env.d.ts', 'app'],
];
export const MAY_IMPORT: Record<string, string[]> = {
  platform: [],
  domain: ['platform'],
  core: ['platform', 'domain'],
  admin: [],
  view: ['core', 'platform', 'domain'],
  app: ['core', 'view', 'platform', 'domain'],
  test: ['core', 'view', 'app', 'admin', 'platform', 'domain'],
};
/** Layers that must not import React or React-only packages. */
export const REACT_FREE = ['platform', 'domain', 'admin'];
const REACT_PKGS = ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'zustand/react/shallow'];

const SRC = path.resolve(__dirname);

export function layerOf(rel: string): string | null {
  const hit = LAYERS.find(([prefix]) => rel === prefix || rel.startsWith(prefix));
  return hit ? hit[1] : null;
}

export function importsOf(code: string): string[] {
  const ast = parse(code, { sourceType: 'module', plugins: ['typescript', 'jsx'] });
  const out: string[] = [];
  for (const n of ast.program.body) {
    if ((n.type === 'ImportDeclaration' || n.type === 'ExportNamedDeclaration' || n.type === 'ExportAllDeclaration') && n.source) {
      out.push(n.source.value);
    }
  }
  return out;
}

const featureOf = (rel: string) => /^features\/([^/]+)\//.exec(rel)?.[1] ?? null;

export function violations(files: Array<{ rel: string; code: string }>): string[] {
  const known = new Set(files.map((f) => f.rel.replace(/\.(tsx?|jsx?|d\.ts)$/, '')));
  const out: string[] = [];
  for (const f of files) {
    const from = layerOf(f.rel);
    if (from == null) {
      out.push(`${f.rel}: not in any layer (add it to LAYERS)`);
      continue;
    }
    for (const spec of importsOf(f.code)) {
      if (!spec.startsWith('.')) {
        if (REACT_FREE.includes(from) && REACT_PKGS.includes(spec)) out.push(`${f.rel}: ${from} may not import '${spec}'`);
        continue;
      }
      const target = path.posix.normalize(path.posix.join(path.posix.dirname(f.rel), spec)).replace(/\.(tsx?|jsx?)$/, '');
      const to = layerOf(target) ?? layerOf(`${target}/`) ?? layerOf(`${target}.ts`) ?? layerOf(`${target}.tsx`);
      if (to == null) continue; // non-source asset (css)
      if (to !== from && !(MAY_IMPORT[from] ?? []).includes(to)) {
        out.push(`${f.rel}: ${from} may not import ${target} (${to})`);
        continue;
      }
      const a = featureOf(f.rel);
      const b = featureOf(`${target}/`);
      if (a && b && a !== b && !(target === `features/${b}` || target === `features/${b}/index`)) {
        out.push(`${f.rel}: feature ${a} must import feature ${b} through features/${b}/index`);
      }
      void known;
    }
  }
  return out;
}

function sourceFiles(dir: string, base = dir): Array<{ rel: string; code: string }> {
  const out: Array<{ rel: string; code: string }> = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...sourceFiles(p, base));
    else if (/\.(tsx?|js)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) && !e.name.endsWith('.d.ts')) {
      out.push({ rel: path.relative(base, p).split(path.sep).join('/'), code: fs.readFileSync(p, 'utf8') });
    }
  }
  return out;
}

describe('architecture checker', () => {
  it('flags an upward import and React in a React-free layer', () => {
    expect(
      violations([
        { rel: 'domain/a.ts', code: "import x from '../components/B';" },
        { rel: 'domain/b.ts', code: "import { useState } from 'react';" },
        { rel: 'components/B.tsx', code: "import { a } from '../domain/a';" },
      ]),
    ).toEqual(["domain/a.ts: domain may not import components/B (view)", "domain/b.ts: domain may not import 'react'"]);
  });
});

describe('architecture', () => {
  it('every source file respects the layer rules', () => {
    expect(violations(sourceFiles(SRC))).toEqual([]);
  });
});
