import { describe, it, expect } from 'vitest';
import { EN, type MessageKey } from '../../../domain/i18n/en';
import { AR } from '../../../domain/i18n/ar';
import { LAB_RHYTHMS, newCase, sanitizeCase } from './case';
import { fromTemplate } from './caseStore';
import { caseWeight, dropBlankItems, filterCases, isResourceUrlInvalid, isUnreviewed } from './caseView';

let n = 0;
const id = () => `id${++n}`;

describe('isUnreviewed', () => {
  it('is false for instructor-written cases', () => {
    const c = newCase('ACLS', 100, id);
    expect(isUnreviewed(c)).toBe(false);
  });

  it('is false for v1-upgraded cases', () => {
    const upgraded = sanitizeCase({
      id: 'v1_1',
      version: 1,
      title: 'Legacy',
      course: 'ACLS',
      stem: '',
      weightKg: null,
      stages: [
        {
          id: 'st1',
          cue: 'VF',
          rhythm: 'VF',
          rhythmText: '',
          vitals: { hr: '', bp: '', spo2: '', other: '' },
          actions: [],
          debrief: [],
        },
      ],
      updatedAt: 100,
    });
    expect(upgraded).not.toBeNull();
    expect(isUnreviewed(upgraded!)).toBe(false);
  });

  it('is true for an unreviewed template copy and false once reviewed', () => {
    const tpl = { ...newCase('PALS', 100, id), id: 'tpl-shock' };
    const copy = fromTemplate(tpl, 200, id);
    expect(isUnreviewed(copy)).toBe(true);
    expect(isUnreviewed({ ...copy, reviewedAt: 300 })).toBe(false);
  });
});

describe('filterCases', () => {
  const bls = { ...newCase('BLS', 1, id), title: 'BLS 1' };
  const acls = { ...newCase('ACLS', 1, id), title: 'ACLS 1' };
  const pals = { ...newCase('PALS', 1, id), title: 'PALS 1' };
  const all = [bls, acls, pals];

  it('returns all cases for ALL without mutating the input array', () => {
    const res = filterCases(all, 'ALL');
    expect(res).toEqual(all);
    expect(res).not.toBe(all);
  });

  it('filters by course', () => {
    expect(filterCases(all, 'BLS')).toEqual([bls]);
    expect(filterCases(all, 'ACLS')).toEqual([acls]);
    expect(filterCases(all, 'PALS')).toEqual([pals]);
  });
});

describe('dropBlankItems', () => {
  it('drops empty and whitespace-only rows and keeps non-blank text in order', () => {
    const input = ['', '  ', 'First', '\t\n', 'Second'];
    expect(dropBlankItems(input)).toEqual(['First', 'Second']);
    expect(input).toEqual(['', '  ', 'First', '\t\n', 'Second']);
  });
});

describe('isResourceUrlInvalid', () => {
  it('accepts valid https URLs and rejects unsafe or empty URLs', () => {
    expect(isResourceUrlInvalid('https://cpr.heart.org/en')).toBe(false);
    expect(isResourceUrlInvalid('javascript:alert(1)')).toBe(true);
    expect(isResourceUrlInvalid('http://example.com')).toBe(true);
    expect(isResourceUrlInvalid('data:text/html,x')).toBe(true);
    expect(isResourceUrlInvalid('')).toBe(true);
  });
});

describe('rhythm i18n coverage', () => {
  it('has en and ar labels for every LAB_RHYTHMS entry', () => {
    for (const r of LAB_RHYTHMS) {
      const key = `lab.rhythm.${r}` as MessageKey;
      expect(EN[key], `missing EN ${key}`).toBeTruthy();
      expect(AR[key], `missing AR ${key}`).toBeTruthy();
    }
  });
});

describe('caseWeight', () => {
  it('returns the weight only for a PALS case that has one', () => {
    expect(caseWeight({ course: 'PALS', weightKg: 20 })).toBe(20);
    expect(caseWeight({ course: 'PALS', weightKg: null })).toBeNull();
    expect(caseWeight({ course: 'ACLS', weightKg: null })).toBeNull();
    expect(caseWeight({ course: 'BLS', weightKg: null })).toBeNull();
  });

  it('every bundled PALS starter case has a weight to show', async () => {
    const { STARTER_CASES } = await import('../content/starterCases');
    for (const c of STARTER_CASES.filter((x) => x.course === 'PALS')) expect(caseWeight(c), c.id).not.toBeNull();
  });

  it('has the weight label in English and Arabic', () => {
    expect(EN['lab.weight' as MessageKey]).toContain('{kg}');
    expect(AR['lab.weight' as MessageKey]).toContain('{kg}');
  });
});
