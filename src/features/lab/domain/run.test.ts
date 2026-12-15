import { describe, it, expect } from 'vitest';
import { memoryKV } from '../../../testing/memoryKV';
import { newCase, type LabCase } from './case';
import { RUN_KEY, clearRun, endRun, loadRun, nextStage, prevStage, saveRun, startRun, toggleAction } from './run';

const T = 1_000_000;
function twoStage(): LabCase {
  let n = 0;
  const c = newCase('ACLS', T, () => `s${++n}`);
  c.title = 'Two stage';
  c.stages = [
    { ...c.stages[0], id: 'st1', cue: 'VF', actions: [{ id: 'shock', label: 'Shock', critical: true, targetSec: 60, kind: 'clinical' }] },
    { ...c.stages[0], id: 'st2', cue: 'ROSC', actions: [{ id: 'rosc', label: 'Declare ROSC', critical: false, targetSec: null, kind: 'clinical' }] },
  ];
  return c;
}

describe('run steps', () => {
  it('ticks and unticks only current-stage actions', () => {
    let r = startRun(twoStage(), T);
    r = toggleAction(r, 'rosc', T + 1000);
    expect(r.done).toEqual({});
    r = toggleAction(r, 'shock', T + 5000);
    expect(r.done).toEqual({ shock: T + 5000 });
    r = toggleAction(r, 'shock', T + 6000);
    expect(r.done).toEqual({});
  });
  it('keeps the first entry time when going back and forward', () => {
    let r = startRun(twoStage(), T);
    r = nextStage(r, T + 10_000);
    r = prevStage(r);
    r = nextStage(r, T + 20_000);
    expect(r.stageEnteredAt).toEqual([T, T + 10_000]);
    expect(nextStage(r, T + 30_000)).toBe(r);
  });
  it('freezes after end', () => {
    let r = endRun(startRun(twoStage(), T), T + 1000);
    expect(toggleAction(r, 'shock', T + 2000)).toBe(r);
    expect(r.endedAt).toBe(T + 1000);
  });
  it('snapshots the case', () => {
    const c = twoStage();
    const r = startRun(c, T);
    c.stages[0].cue = 'edited';
    expect(r.caseSnapshot.stages[0].cue).toBe('VF');
  });
});

describe('run storage', () => {
  it('survives a reload', () => {
    const kv = memoryKV();
    const r = toggleAction(startRun(twoStage(), T), 'shock', T + 4000);
    expect(saveRun(kv, r)).toBe(true);
    expect(loadRun(kv)).toEqual(r);
    clearRun(kv);
    expect(loadRun(kv)).toBeNull();
  });
  it('drops a corrupt run', () => {
    const kv = memoryKV();
    kv.set(RUN_KEY, '{"bad":1}');
    expect(loadRun(kv)).toBeNull();
    expect(kv.get(RUN_KEY)).toBeNull();
  });
});
