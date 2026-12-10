import { describe, it, expect } from 'vitest';
import { memoryKV, throwingKV } from '../../testing/memoryKV';
import type { KV } from '../../shared/platform/kv';
import { createLabStore } from './store';
import { exportCaseJson } from './domain/caseStore';

let n = 0;
const mk = (kv: KV = memoryKV()) => createLabStore(kv, () => 1000, () => `id${++n}`);

describe('lab store', () => {
  it('creates, edits, duplicates and deletes cases, persisting each change', () => {
    const kv = memoryKV();
    const s = mk(kv);
    const id = s.getState().createCase('ACLS');
    const c = s.getState().cases.find((x) => x.id === id)!;
    expect(s.getState().updateCase({ ...c, title: 'Megacode 1' })).toBe(true);
    const copy = s.getState().duplicateCase(id)!;
    expect(mk(kv).getState().cases.map((x) => x.title)).toEqual(['Megacode 1', 'Megacode 1']);
    s.getState().deleteCase(copy);
    expect(mk(kv).getState().cases).toHaveLength(1);
  });
  it('flags a failed save and keeps the stored list', () => {
    const kv = memoryKV();
    const s = mk(kv);
    const id = s.getState().createCase('BLS');
    const full = mk(throwingKV(kv));
    const c = full.getState().cases.find((x) => x.id === id)!;
    expect(full.getState().updateCase({ ...c, title: 'x' })).toBe(false);
    expect(full.getState().saveFailed).toBe(true);
  });
  it('imports a file and reports a bad one', () => {
    const a = mk();
    const id = a.getState().createCase('PALS');
    const text = exportCaseJson(a.getState().cases.find((x) => x.id === id)!);
    const b = mk();
    expect(b.getState().importFile(text)).toBe(true);
    expect(b.getState().importFile('nope')).toBe(false);
    expect(b.getState().importError).toBe('not_json');
  });
  it('restores an active run after a reload', () => {
    const kv = memoryKV();
    const s = mk(kv);
    const id = s.getState().createCase('ACLS');
    s.getState().start(id);
    expect(mk(kv).getState().run?.caseSnapshot.id).toBe(id);
  });
});
