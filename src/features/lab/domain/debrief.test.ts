import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { newCase, type LabCase } from './case';
import { endRun, nextStage, startRun, toggleAction } from './run';
import { buildDebrief, debriefText } from './debrief';

const T = 1_000_000;
function megacode(): LabCase {
  let n = 0;
  const c = newCase('ACLS', T, () => `x${++n}`);
  c.title = 'VF to ROSC';
  c.stages = [
    { ...c.stages[0], id: 'a', cue: 'Monitor shows VF', rhythm: 'VF', debrief: ['Time to first shock'],
      actions: [{ id: 'shock1', label: 'First shock', critical: true, targetSec: 60, kind: 'clinical' }, { id: 'cpr', label: 'Resume CPR', critical: true, targetSec: 10, kind: 'clinical' }] },
    { ...c.stages[0], id: 'b', cue: 'VF persists', rhythm: 'VF', debrief: [],
      actions: [{ id: 'epi', label: 'Epinephrine', critical: true, targetSec: 120, kind: 'clinical' }, { id: 'causes', label: "Review H's and T's", critical: false, targetSec: null, kind: 'clinical' }] },
  ];
  return c;
}
function played() {
  let r = startRun(megacode(), T);
  r = toggleAction(r, 'shock1', T + 45_000);   // done (45 ≤ 60)
  r = toggleAction(r, 'cpr', T + 58_000);      // late (58 > 10)
  r = nextStage(r, T + 120_000);
  r = toggleAction(r, 'causes', T + 150_000);  // done, no target
  return endRun(r, T + 300_000);               // epi missed
}

describe('buildDebrief', () => {
  it('classifies done, late and missed and lists missed critical actions', () => {
    const d = buildDebrief(played(), T + 999_999);
    expect(d.totalSec).toBe(300);
    expect(d.counts).toEqual({ done: 2, late: 1, missed: 1 });
    expect(d.stages[0].actions.map((a) => [a.status, a.atSec])).toEqual([['done', 45], ['late', 58]]);
    expect(d.stages[1].actions.map((a) => [a.status, a.atSec])).toEqual([['missed', null], ['done', 30]]);
    expect(d.criticalMissed).toEqual([{ stage: 2, label: 'Epinephrine' }]);
  });
  it('counts actions of never-entered stages as missed', () => {
    const d = buildDebrief(endRun(startRun(megacode(), T), T + 1000), T + 1000);
    expect(d.counts.missed).toBe(4);
  });
});

describe('debriefText', () => {
  it('matches the English golden file', () => {
    const golden = fs.readFileSync(path.join(__dirname, 'debrief.golden.txt'), 'utf8');
    expect(debriefText(buildDebrief(played(), T), 'en')).toBe(golden);
  });
  it('renders Arabic without throwing and keeps instructor text', () => {
    expect(debriefText(buildDebrief(played(), T), 'ar')).toContain('Epinephrine');
  });
});
