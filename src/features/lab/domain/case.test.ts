import { describe, it, expect } from 'vitest';
import { LIMITS, emptyStage, newCase, sanitizeCase, type LabCase } from './case';

let n = 0;
const id = () => `id${++n}`;
const valid = (): LabCase => {
  const c = newCase('ACLS', 1000, id);
  c.title = 'VF to ROSC';
  c.stages[0] = { ...c.stages[0], cue: 'Monitor shows VF', rhythm: 'VF', actions: [{ id: 'a1', label: 'Shock', critical: true, targetSec: 60 }] };
  return c;
};

describe('newCase', () => {
  it('starts with one empty stage and no clinical content', () => {
    const c = newCase('PALS', 5, id);
    expect(c.stages).toHaveLength(1);
    expect(c.stages[0].actions).toEqual([]);
    expect(c).toMatchObject({ version: 1, course: 'PALS', title: '', weightKg: null, updatedAt: 5 });
  });
});

describe('sanitizeCase', () => {
  it('accepts a valid case and trims text', () => {
    const c = valid();
    c.title = '  VF to ROSC  ';
    expect(sanitizeCase(JSON.parse(JSON.stringify(c)))?.title).toBe('VF to ROSC');
  });
  it.each([
    ['null', null],
    ['wrong course', { ...valid(), course: 'NRP' }],
    ['no stages', { ...valid(), stages: [] }],
    ['too many stages', { ...valid(), stages: Array.from({ length: LIMITS.stages + 1 }, () => emptyStage(id)) }],
    ['title too long', { ...valid(), title: 'x'.repeat(LIMITS.title + 1) }],
    ['bad target', { ...valid(), stages: [{ ...valid().stages[0], actions: [{ id: 'a', label: 'x', critical: false, targetSec: -5 }] }] }],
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
