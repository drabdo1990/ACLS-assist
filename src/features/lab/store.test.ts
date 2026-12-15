import { describe, it, expect } from 'vitest';
import { memoryKV, throwingKV } from '../../testing/memoryKV';
import type { KV } from '../../shared/platform/kv';
import { newCase, type LabCase } from './domain/case';
import { FILE_FORMAT, exportCaseJson } from './domain/caseStore';
import { createLabStore } from './store';

let n = 0;
const mk = (kv: KV = memoryKV(), now: () => number = () => 1000) =>
  createLabStore(kv, now, () => `id${++n}`);

function sampleTemplate(): LabCase {
  const c = newCase('ACLS', 100, () => 'tpl-s1');
  return {
    ...c,
    id: 'tpl-vf-rosc',
    title: 'VF/pVT to ROSC',
    templateId: null,
    reviewedAt: null,
  };
}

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
  it('imports a file and reports a bad one without touching existing cases', () => {
    const kv = memoryKV();
    const a = mk();
    const id = a.getState().createCase('PALS');
    const exported = a.getState().cases.find((x) => x.id === id)!;
    const text = exportCaseJson(exported);
    const b = mk(kv);
    expect(b.getState().importFile(text)).toBe(true);
    expect(b.getState().importFile('nope')).toBe(false);
    expect(b.getState().importError).toBe('not_json');

    const hostile = JSON.stringify({
      format: FILE_FORMAT,
      version: 2,
      case: {
        ...exported,
        id: 'hostile1',
        resources: [{ id: 'r1', title: 'Bad', source: 'X', url: 'javascript:alert(1)', note: '' }],
      },
    });
    expect(b.getState().importFile(hostile)).toBe(false);
    expect(b.getState().importError).toBe('invalid');
    expect(b.getState().cases.map((x) => x.id)).toEqual([exported.id]);
    expect(mk(kv).getState().cases.map((x) => x.id)).toEqual([exported.id]);
  });
  it('creates a case from a template, persists it unreviewed, and does not mutate the template', () => {
    const kv = memoryKV();
    const s = mk(kv, () => 2000);
    const tpl = sampleTemplate();
    const newId = s.getState().createFromTemplate(tpl);
    expect(newId).not.toBe(tpl.id);
    const stored = mk(kv).getState().cases.find((x) => x.id === newId)!;
    expect(stored.templateId).toBe(tpl.id);
    expect(stored.reviewedAt).toBeNull();
    expect(stored.updatedAt).toBe(2000);
    expect(tpl.templateId).toBeNull();
  });
  it('toggles reviewedAt with setReviewed and reports save failures', () => {
    const kv = memoryKV();
    let clock = 2000;
    const s = mk(kv, () => clock);
    const id = s.getState().createFromTemplate(sampleTemplate());

    clock = 3500;
    expect(s.getState().setReviewed(id, true)).toBe(true);
    expect(mk(kv).getState().cases.find((x) => x.id === id)?.reviewedAt).toBe(3500);

    clock = 4000;
    expect(s.getState().setReviewed(id, false)).toBe(true);
    expect(mk(kv).getState().cases.find((x) => x.id === id)?.reviewedAt).toBeNull();

    expect(s.getState().setReviewed('missing-id', true)).toBe(false);

    const full = mk(throwingKV(kv), () => 5000);
    expect(full.getState().setReviewed(id, true)).toBe(false);
    expect(full.getState().saveFailed).toBe(true);
    expect(full.getState().cases.find((x) => x.id === id)?.reviewedAt).toBeNull();
    expect(mk(kv).getState().cases.find((x) => x.id === id)?.reviewedAt).toBeNull();
  });
  it('resets reviewedAt when duplicating a template copy, but leaves instructor cases untouched', () => {
    const kv = memoryKV();
    const s = mk(kv, () => 3000);

    const tplCopyId = s.getState().createFromTemplate(sampleTemplate());
    expect(s.getState().setReviewed(tplCopyId, true)).toBe(true);
    const dupTplId = s.getState().duplicateCase(tplCopyId)!;
    const dupTpl = mk(kv).getState().cases.find((x) => x.id === dupTplId)!;
    expect(dupTpl.templateId).toBe('tpl-vf-rosc');
    expect(dupTpl.reviewedAt).toBeNull();
    expect(mk(kv).getState().cases.find((x) => x.id === tplCopyId)?.reviewedAt).toBe(3000);

    const ownId = s.getState().createCase('ACLS');
    const own = s.getState().cases.find((x) => x.id === ownId)!;
    expect(s.getState().updateCase({ ...own, reviewedAt: 1234 })).toBe(true);
    const dupOwnId = s.getState().duplicateCase(ownId)!;
    const dupOwn = mk(kv).getState().cases.find((x) => x.id === dupOwnId)!;
    expect(dupOwn.templateId).toBeNull();
    expect(dupOwn.reviewedAt).toBe(1234);
  });
  it('restores an active run after a reload', () => {
    const kv = memoryKV();
    const s = mk(kv);
    const id = s.getState().createCase('ACLS');
    s.getState().start(id);
    expect(mk(kv).getState().run?.caseSnapshot.id).toBe(id);
  });
});
