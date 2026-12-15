import { describe, it, expect } from 'vitest';
import { LAB_RHYTHMS, LIMITS, emptyStage, newCase, sanitizeCase, type LabCase } from './case';

let n = 0;
const id = () => `id${++n}`;
const valid = (): LabCase => {
  const c = newCase('ACLS', 1000, id);
  c.title = 'VF to ROSC';
  c.stages[0] = {
    ...c.stages[0],
    cue: 'Monitor shows VF',
    rhythm: 'VF',
    actions: [{ id: 'a1', label: 'Shock', critical: true, targetSec: 60, kind: 'clinical' }],
  };
  return c;
};

const v1 = () => ({
  id: 'old1',
  version: 1,
  title: 'Old case',
  course: 'ACLS',
  stem: 'Stem',
  weightKg: null,
  stages: [
    {
      id: 's1',
      cue: 'Monitor shows VF',
      rhythm: 'VF',
      rhythmText: '',
      vitals: { hr: '', bp: '', spo2: '', other: '' },
      actions: [{ id: 'a1', label: 'Shock', critical: true, targetSec: 60 }],
      debrief: ['Point one'],
    },
  ],
  updatedAt: 1000,
});

describe('newCase', () => {
  it('starts as version 2 with one empty stage, no clinical content and empty new fields', () => {
    const c = newCase('PALS', 5, id);
    expect(c.stages).toHaveLength(1);
    expect(c.stages[0].actions).toEqual([]);
    expect(c).toMatchObject({
      version: 2,
      course: 'PALS',
      title: '',
      weightKg: null,
      objectives: [],
      prebrief: [],
      debriefQuestions: [],
      resources: [],
      templateId: null,
      reviewedAt: null,
      updatedAt: 5,
    });
  });
});

describe('LAB_RHYTHMS', () => {
  it('lists all twelve rhythms', () => {
    expect(LAB_RHYTHMS).toEqual([
      'VF',
      'pVT',
      'PEA',
      'Asystole',
      'Sinus',
      'SinusBrady',
      'AVBlock',
      'SVT',
      'AF',
      'VTPulse',
      'SinusTach',
      'Other',
    ]);
  });
});

describe('sanitizeCase', () => {
  it('accepts a valid case and trims text', () => {
    const c = valid();
    c.title = '  VF to ROSC  ';
    expect(sanitizeCase(JSON.parse(JSON.stringify(c)))?.title).toBe('VF to ROSC');
  });

  it('upgrades a v1 case with the v2 defaults and clinical actions', () => {
    const upgraded = sanitizeCase(v1());
    expect(upgraded).toEqual({
      ...v1(),
      version: 2,
      objectives: [],
      prebrief: [],
      debriefQuestions: [],
      resources: [],
      templateId: null,
      reviewedAt: null,
      stages: [
        {
          ...v1().stages[0],
          actions: [{ ...v1().stages[0].actions[0], kind: 'clinical' }],
        },
      ],
    });
  });

  it('round-trips a valid v2 case unchanged', () => {
    const c: LabCase = {
      ...valid(),
      objectives: ['Recognise VF'],
      prebrief: ['Assign roles'],
      debriefQuestions: ['What went well?'],
      resources: [
        {
          id: 'r1',
          title: 'Adult ALS',
          source: 'AHA',
          url: 'https://example.com/als',
          note: 'Review the algorithm',
        },
      ],
      templateId: 'tpl-vf',
      reviewedAt: 1234,
      stages: [
        {
          ...valid().stages[0],
          actions: [
            { id: 'a1', label: 'Shock', critical: true, targetSec: 60, kind: 'clinical' },
            { id: 'a2', label: 'Shock decision said aloud', critical: false, targetSec: null, kind: 'team' },
          ],
        },
      ],
    };
    expect(sanitizeCase(c)).toEqual(c);
    expect(sanitizeCase(JSON.parse(JSON.stringify(c)))).toEqual(c);
  });

  it.each([
    ['SinusBrady' as const],
    ['AVBlock' as const],
    ['SVT' as const],
    ['AF' as const],
    ['VTPulse' as const],
    ['SinusTach' as const],
  ])('accepts the %s rhythm', (rhythm) => {
    const c = valid();
    c.stages[0].rhythm = rhythm;
    expect(sanitizeCase(JSON.parse(JSON.stringify(c)))?.stages[0].rhythm).toBe(rhythm);
  });

  it.each([
    ['bad action kind', { ...valid(), stages: [{ ...valid().stages[0], actions: [{ id: 'a1', label: 'Shock', critical: true, targetSec: 60, kind: 'other' }] }] }],
    [
      'javascript resource url',
      { ...valid(), resources: [{ id: 'r1', title: 'Bad', source: 'X', url: 'javascript:alert(1)', note: '' }] },
    ],
    [
      'data resource url',
      { ...valid(), resources: [{ id: 'r1', title: 'Bad', source: 'X', url: 'data:text/html,x', note: '' }] },
    ],
    [
      'http resource url',
      { ...valid(), resources: [{ id: 'r1', title: 'Bad', source: 'X', url: 'http://example.com', note: '' }] },
    ],
    [
      'credentials resource url',
      { ...valid(), resources: [{ id: 'r1', title: 'Bad', source: 'X', url: 'https://user:pw@example.com', note: '' }] },
    ],
    [
      'overlong resource url',
      { ...valid(), resources: [{ id: 'r1', title: 'Long', source: 'X', url: 'https://example.com/' + 'a'.repeat(600), note: '' }] },
    ],
    [
      '11 resources',
      {
        ...valid(),
        resources: Array.from({ length: LIMITS.resources + 1 }, (_, i) => ({
          id: `r${i}`,
          title: 'Guide',
          source: 'AHA',
          url: 'https://example.com/guide',
          note: '',
        })),
      },
    ],
    ['9 objectives', { ...valid(), objectives: Array.from({ length: LIMITS.objectives + 1 }, (_, i) => `o${i}`) }],
    [
      'duplicate resource ids',
      {
        ...valid(),
        resources: [
          { id: 'r1', title: 'One', source: 'AHA', url: 'https://example.com/1', note: '' },
          { id: 'r1', title: 'Two', source: 'AHA', url: 'https://example.com/2', note: '' },
        ],
      },
    ],
    ['bad templateId', { ...valid(), templateId: '../x' }],
    ['non-number reviewedAt', { ...valid(), reviewedAt: 'yes' }],
  ])('rejects %s', (_name, x) => {
    expect(sanitizeCase(x)).toBeNull();
  });

  it.each([
    ['null', null],
    ['wrong course', { ...valid(), course: 'NRP' }],
    ['no stages', { ...valid(), stages: [] }],
    ['too many stages', { ...valid(), stages: Array.from({ length: LIMITS.stages + 1 }, () => emptyStage(id)) }],
    ['title too long', { ...valid(), title: 'x'.repeat(LIMITS.title + 1) }],
    [
      'bad target',
      { ...valid(), stages: [{ ...valid().stages[0], actions: [{ id: 'a', label: 'x', critical: false, targetSec: -5, kind: 'clinical' }] }] },
    ],
    ['duplicate action ids', { ...valid(), stages: [valid().stages[0], { ...valid().stages[0], id: 's2' }] }],
    ['bad id', { ...valid(), id: '../etc' }],
  ])('rejects %s', (_name, x) => {
    expect(sanitizeCase(x)).toBeNull();
  });

  it('drops weight for non-PALS and out-of-range PALS weight', () => {
    expect(sanitizeCase({ ...valid(), weightKg: 20 })?.weightKg).toBeNull();
    expect(sanitizeCase({ ...valid(), course: 'PALS', weightKg: 20 })?.weightKg).toBe(20);
    expect(sanitizeCase({ ...valid(), course: 'PALS', weightKg: 900 })?.weightKg).toBeNull();
  });
});
