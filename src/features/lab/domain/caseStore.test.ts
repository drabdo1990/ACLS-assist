import { describe, it, expect } from 'vitest';
import { memoryKV, throwingKV } from '../../../testing/memoryKV';
import { newCase, type LabCase, type LabResource } from './case';
import {
  CASES_CORRUPT_KEY,
  CASES_KEY,
  FILE_FORMAT,
  FILE_VERSION,
  caseFileName,
  exportCaseJson,
  fromTemplate,
  importCaseJson,
  loadCases,
  saveCases,
} from './caseStore';

let n = 0;
const id = () => `id${++n}`;

function rawV1Case() {
  return {
    id: 'v1_case',
    version: 1,
    title: 'Legacy VF',
    course: 'ACLS',
    stem: 'Collapse in ward',
    weightKg: null,
    stages: [
      {
        id: 'st1',
        cue: 'VF on monitor',
        rhythm: 'VF',
        rhythmText: '',
        vitals: { hr: '0', bp: '0/0', spo2: '—', other: '' },
        actions: [{ id: 'a1', label: 'Defibrillate', critical: true, targetSec: 60 }],
        debrief: ['Check pads'],
      },
    ],
    updatedAt: 500,
  };
}

function richV2Case(): LabCase {
  const c = newCase('ACLS', 100, id);
  return {
    ...c,
    id: 'tpl-vf',
    title: 'VF to ROSC',
    stem: 'Witnessed arrest',
    objectives: ['Early shock'],
    prebrief: ['Confirm pads'],
    stages: [
      {
        ...c.stages[0],
        id: 'st1',
        cue: 'VF',
        rhythm: 'VF',
        vitals: { hr: '0', bp: '0/0', spo2: '—', other: '' },
        actions: [
          { id: 'a1', label: 'Shock', critical: true, targetSec: 60, kind: 'clinical' },
          { id: 'a2', label: 'Name leader', critical: false, targetSec: 30, kind: 'team' },
        ],
        debrief: ['Pause under 10s'],
      },
    ],
    debriefQuestions: ['What went well?'],
    resources: [
      {
        id: 'r1',
        title: 'AHA Part 9',
        source: 'AHA',
        url: 'https://cpr.heart.org/en/resuscitation-science',
        note: 'Reference',
      },
    ],
    templateId: 'tpl-src',
    reviewedAt: 250,
  };
}

describe('case storage', () => {
  it('round-trips cases', () => {
    const kv = memoryKV();
    const c = { ...newCase('BLS', 1, id), title: 'Adult BLS' };
    expect(saveCases(kv, [c])).toBe(true);
    expect(loadCases(kv)).toEqual([c]);
  });
  it('loads a stored v1 case array upgraded to v2', () => {
    const kv = memoryKV();
    kv.set(CASES_KEY, JSON.stringify([rawV1Case()]));
    const loaded = loadCases(kv);
    expect(loaded).toHaveLength(1);
    expect(loaded[0]).toMatchObject({
      id: 'v1_case',
      version: 2,
      title: 'Legacy VF',
      objectives: [],
      prebrief: [],
      debriefQuestions: [],
      resources: [],
      templateId: null,
      reviewedAt: null,
    });
    expect(loaded[0].stages[0].actions[0].kind).toBe('clinical');
    expect(kv.get(CASES_CORRUPT_KEY)).toBeNull();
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
  it('exports with FILE_VERSION 2', () => {
    expect(FILE_VERSION).toBe(2);
    const parsed = JSON.parse(exportCaseJson(c)) as { format: string; version: number; case: LabCase };
    expect(parsed.format).toBe(FILE_FORMAT);
    expect(parsed.version).toBe(2);
    expect(parsed.case).toEqual(c);
  });
  it('round-trips a v2 case with all fields intact', () => {
    const rich = richV2Case();
    const r = importCaseJson(exportCaseJson(rich), [], id, 99);
    expect(r).toEqual({ ok: true, case: { ...rich, updatedAt: 99 } });
  });
  it('imports a v1 file as v2 with defaults', () => {
    const v1File = JSON.stringify({ format: FILE_FORMAT, version: 1, case: rawV1Case() });
    const r = importCaseJson(v1File, [], id, 99);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.case).toMatchObject({
      id: 'v1_case',
      version: 2,
      title: 'Legacy VF',
      objectives: [],
      prebrief: [],
      debriefQuestions: [],
      resources: [],
      templateId: null,
      reviewedAt: null,
      updatedAt: 99,
    });
    expect(r.case.stages[0].actions[0].kind).toBe('clinical');
  });
  it('gives a new id when the id already exists', () => {
    const r = importCaseJson(exportCaseJson(c), [c], () => 'fresh1', 99);
    expect(r.ok && r.case.id).toBe('fresh1');
  });
  it.each([
    ['too_big', 'x'.repeat(200_001)],
    ['not_json', 'not json'],
    ['wrong_format', JSON.stringify({ format: 'other', version: 2, case: c })],
    ['wrong_format', JSON.stringify({ format: FILE_FORMAT, version: 3, case: c })],
    ['invalid', JSON.stringify({ format: FILE_FORMAT, version: 2, case: { ...c, stages: [] } })],
  ])('rejects %s', (error, text) => {
    expect(importCaseJson(text, [], id, 1)).toEqual({ ok: false, error });
  });
  it.each<[string, (base: LabCase) => unknown]>([
    ['http link', (base) => ({ ...base, resources: [{ ...base.resources[0], url: 'http://example.com' }] })],
    ['javascript link', (base) => ({ ...base, resources: [{ ...base.resources[0], url: 'javascript:alert(1)' }] })],
    ['data link', (base) => ({ ...base, resources: [{ ...base.resources[0], url: 'data:text/html,hi' }] })],
    ['credentials in URL', (base) => ({ ...base, resources: [{ ...base.resources[0], url: 'https://u:p@example.com' }] })],
    ['600-char URL', (base) => ({ ...base, resources: [{ ...base.resources[0], url: 'https://example.com/' + 'a'.repeat(580) }] })],
    [
      '11 resources',
      (base) => ({
        ...base,
        resources: Array.from({ length: 11 }, (_, i): LabResource => ({
          id: `r${i}`,
          title: 'Ref',
          source: 'Org',
          url: 'https://example.com',
          note: '',
        })),
      }),
    ],
    [
      'bad action kind',
      (base) => ({
        ...base,
        stages: [
          {
            ...base.stages[0],
            actions: [{ ...base.stages[0].actions[0], kind: 'bogus' }],
          },
        ],
      }),
    ],
  ])('rejects hostile v2 file with %s', (_label, mutate) => {
    const bad = mutate(richV2Case());
    const text = JSON.stringify({ format: FILE_FORMAT, version: 2, case: bad });
    expect(importCaseJson(text, [], id, 1)).toEqual({ ok: false, error: 'invalid' });
  });
  it('builds a safe file name', () => {
    expect(caseFileName({ ...c, title: 'Infant PEA / ROSC!' })).toBe('resuscode-case-infant-pea-rosc.json');
    expect(caseFileName({ ...c, title: '' })).toBe('resuscode-case-case.json');
  });
});

describe('fromTemplate', () => {
  it('creates an unreviewed deep copy with templateId set and a new id', () => {
    const tpl = richV2Case();
    const copy = fromTemplate(tpl, 9999, () => 'copy1');
    expect(copy.id).toBe('copy1');
    expect(copy.templateId).toBe(tpl.id);
    expect(copy.reviewedAt).toBeNull();
    expect(copy.updatedAt).toBe(9999);
    expect(copy.title).toBe(tpl.title);
    expect(copy.stages).toEqual(tpl.stages);
    expect(copy.resources).toEqual(tpl.resources);

    copy.objectives.push('mutated');
    copy.prebrief.push('mutated');
    copy.debriefQuestions.push('mutated');
    copy.stages[0].cue = 'mutated';
    copy.stages[0].actions[0].label = 'mutated';
    copy.stages[0].vitals.hr = '999';
    copy.resources[0].title = 'mutated';

    expect(tpl.objectives).toEqual(['Early shock']);
    expect(tpl.prebrief).toEqual(['Confirm pads']);
    expect(tpl.debriefQuestions).toEqual(['What went well?']);
    expect(tpl.stages[0].cue).toBe('VF');
    expect(tpl.stages[0].actions[0].label).toBe('Shock');
    expect(tpl.stages[0].vitals.hr).toBe('0');
    expect(tpl.resources[0].title).toBe('AHA Part 9');
    expect(tpl.reviewedAt).toBe(250);
  });
});
