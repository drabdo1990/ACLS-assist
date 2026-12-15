import { describe, it, expect } from 'vitest';
import { newCase, type LabCase } from './domain/case';
import { endRun, nextStage, startRun, toggleAction } from './domain/run';
import { runView } from './runView';

const T = 1_000_000;
function threeStage(): LabCase {
  let n = 0;
  const c = newCase('ACLS', T, () => `rv${++n}`);
  c.title = 'Three stage';
  c.stages = [
    { ...c.stages[0], id: 's1', cue: 'One', actions: [{ id: 'a', label: 'A', critical: true, targetSec: 30, kind: 'clinical' }] },
    { ...c.stages[0], id: 's2', cue: 'Two', actions: [{ id: 'b', label: 'B', critical: false, targetSec: null, kind: 'clinical' }] },
    { ...c.stages[0], id: 's3', cue: 'Three', actions: [] },
  ];
  return c;
}

describe('runView', () => {
  it('first stage: 1 of 3, no back, can advance, elapsed from start', () => {
    const v = runView(startRun(threeStage(), T), T + 5000);
    expect(v).toMatchObject({ stageNo: 1, stageCount: 3, canBack: false, canNext: true, elapsedSec: 5 });
    expect(v.actions.map((a) => a.id)).toEqual(['a']);
  });

  it('middle stage can go both ways', () => {
    const v = runView(nextStage(startRun(threeStage(), T), T + 2000), T + 65_000);
    expect(v).toMatchObject({ stageNo: 2, canBack: true, canNext: true, elapsedSec: 65 });
  });

  it('last stage cannot advance and lists its own actions', () => {
    const r = nextStage(nextStage(startRun(threeStage(), T), T + 1000), T + 2000);
    const v = runView(r, T + 3000);
    expect(v).toMatchObject({ stageNo: 3, canBack: true, canNext: false });
    expect(v.actions).toEqual([]);
  });

  it('a ticked action reports seconds from its stage entry', () => {
    let r = startRun(threeStage(), T);
    r = nextStage(r, T + 10_000);
    r = toggleAction(r, 'b', T + 34_000);
    const v = runView(r, T + 40_000);
    expect(v.actions[0]).toEqual({ id: 'b', label: 'B', critical: false, kind: 'clinical', doneSec: 24 });
  });

  it('an ended run freezes elapsed and keeps the tick times', () => {
    const r = endRun(toggleAction(startRun(threeStage(), T), 'a', T + 4000), T + 30_000);
    const v = runView(r, T + 999_999);
    expect(v.elapsedSec).toBe(30);
    expect(v.actions[0].doneSec).toBe(4);
  });

  it('carries action kind through for both clinical and team actions', () => {
    const c = threeStage();
    c.stages[0].actions = [
      { id: 'c1', label: 'Defibrillate', critical: true, targetSec: 60, kind: 'clinical' },
      { id: 't1', label: 'Name leader', critical: false, targetSec: 30, kind: 'team' },
    ];
    const v = runView(startRun(c, T), T + 1000);
    expect(v.actions.map((a) => ({ id: a.id, kind: a.kind }))).toEqual([
      { id: 'c1', kind: 'clinical' },
      { id: 't1', kind: 'team' },
    ]);
  });
});
