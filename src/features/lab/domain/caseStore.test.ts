import { describe, it, expect } from 'vitest';
import { memoryKV, throwingKV } from '../../../testing/memoryKV';
import { newCase } from './case';
import { CASES_CORRUPT_KEY, CASES_KEY, caseFileName, exportCaseJson, importCaseJson, loadCases, saveCases } from './caseStore';

let n = 0;
const id = () => `id${++n}`;

describe('case storage', () => {
  it('round-trips cases', () => {
    const kv = memoryKV();
    const c = { ...newCase('BLS', 1, id), title: 'Adult BLS' };
    expect(saveCases(kv, [c])).toBe(true);
    expect(loadCases(kv)).toEqual([c]);
  });
  it('parks invalid entries instead of dropping them silently', () => {
    const kv = memoryKV();
    const good = { ...newCase('ACLS', 1, id), title: 'ok' };
    kv.set(CASES_KEY, JSON.stringify([good, { junk: true }]));
    expect(loadCases(kv)).toEqual([good]);
    expect(kv.get(CASES_CORRUPT_KEY)).toContain('junk');
  });
  it('reports a failed save (storage full) and keeps the old list', () => {
    const kv = memoryKV();
    const old = { ...newCase('ACLS', 1, id), title: 'old' };
    saveCases(kv, [old]);
    const full = throwingKV(kv);
    expect(saveCases(full, [old, { ...old, id: 'other' }])).toBe(false);
    expect(loadCases(kv)).toEqual([old]);
  });
});

describe('import / export', () => {
  const c = { ...newCase('PALS', 1, id), title: 'Infant PEA' };
  it('round-trips through the file format', () => {
    const r = importCaseJson(exportCaseJson(c), [], id, 99);
    expect(r).toMatchObject({ ok: true, case: { title: 'Infant PEA', updatedAt: 99, id: c.id } });
  });
  it('gives a new id when the id already exists', () => {
    const r = importCaseJson(exportCaseJson(c), [c], () => 'fresh1', 99);
    expect(r.ok && r.case.id).toBe('fresh1');
  });
  it.each([
    ['too_big', 'x'.repeat(200_001)],
    ['not_json', 'not json'],
    ['wrong_format', JSON.stringify({ format: 'other', version: 1, case: c })],
    ['invalid', JSON.stringify({ format: 'resuscode-lab-case', version: 1, case: { ...c, stages: [] } })],
  ])('rejects %s', (error, text) => {
    expect(importCaseJson(text, [], id, 1)).toEqual({ ok: false, error });
  });
  it('builds a safe file name', () => {
    expect(caseFileName({ ...c, title: 'Infant PEA / ROSC!' })).toBe('resuscode-case-infant-pea-rosc.json');
    expect(caseFileName({ ...c, title: '' })).toBe('resuscode-case-case.json');
  });
});
