/**
 * Skills-lab case storage and .json import/export. Device-local only: the lab never reads or
 * writes the code session, history, outbox or upload keys.
 */
import type { KV } from '../../../shared/platform/kv';
import { LIMITS, sanitizeCase, type LabCase, type MakeId } from './case';

export const CASES_KEY = 'resuscode.lab.cases.v1';
export const CASES_CORRUPT_KEY = 'resuscode.lab.cases.v1.corrupt';
export const FILE_FORMAT = 'resuscode-lab-case';
export const FILE_VERSION = 2;

export function loadCases(kv: KV): LabCase[] {
  let raw: string | null;
  try {
    raw = kv.get(CASES_KEY);
  } catch {
    return [];
  }
  if (raw == null) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    park(raw, kv);
    return [];
  }
  if (!Array.isArray(parsed)) {
    park(raw, kv);
    return [];
  }

  const good: LabCase[] = [];
  const bad: unknown[] = [];
  for (const entry of parsed) {
    const c = sanitizeCase(entry);
    if (c) good.push(c);
    else bad.push(entry);
  }
  if (bad.length) park(JSON.stringify(bad), kv);
  return good;
}

function park(value: string, kv: KV): void {
  try {
    kv.set(CASES_CORRUPT_KEY, value);
  } catch {
    /* the corrupt copy is best-effort: never block loading the good cases */
  }
}

/** False on storage failure or too many cases; the previous saved list is then untouched. */
export function saveCases(kv: KV, cases: LabCase[]): boolean {
  if (cases.length > LIMITS.cases) return false;
  try {
    return kv.set(CASES_KEY, JSON.stringify(cases));
  } catch {
    return false;
  }
}

export function exportCaseJson(c: LabCase): string {
  return JSON.stringify({ format: FILE_FORMAT, version: FILE_VERSION, case: c }, null, 2);
}

export type ImportResult =
  | { ok: true; case: LabCase }
  | { ok: false; error: 'too_big' | 'not_json' | 'wrong_format' | 'invalid' };

export function importCaseJson(text: string, existing: LabCase[], makeId: MakeId, now: number): ImportResult {
  if (text.length > LIMITS.fileChars) return { ok: false, error: 'too_big' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not_json' };
  }

  const wrap = parsed as { format?: unknown; version?: unknown; case?: unknown } | null;
  if (
    typeof wrap !== 'object' ||
    wrap === null ||
    wrap.format !== FILE_FORMAT ||
    (wrap.version !== 1 && wrap.version !== 2)
  ) {
    return { ok: false, error: 'wrong_format' };
  }

  const c = sanitizeCase(wrap.case);
  if (!c) return { ok: false, error: 'invalid' };

  // An imported case never overwrites one already on the device.
  let id = c.id;
  while (existing.some((e) => e.id === id)) id = makeId();

  return { ok: true, case: { ...c, id, updatedAt: now } };
}

/** Deep copy of a starter case, always starting Not reviewed. */
export function fromTemplate(t: LabCase, now: number, makeId: MakeId): LabCase {
  const copy = JSON.parse(JSON.stringify(t)) as LabCase;
  return { ...copy, id: makeId(), templateId: t.id, reviewedAt: null, updatedAt: now };
}

/** `resuscode-case-<slug>.json`, slug [a-z0-9-] ≤ 40, `case` when the title has no letters. */
export function caseFileName(c: LabCase): string {
  const slug = c.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return `resuscode-case-${slug || 'case'}.json`;
}
