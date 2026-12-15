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
  it('loads a run saved with a v1 caseSnapshot and allows toggling actions', () => {
    const kv = memoryKV();
    const rawV1Run = {
      caseSnapshot: {
        id: 'legacy1',
        version: 1,
        title: 'Old VF',
        course: 'ACLS',
        stem: 'Ward arrest',
        weightKg: null,
        stages: [
          {
            id: 'st1',
            cue: 'VF',
            rhythm: 'VF',
            rhythmText: '',
            vitals: { hr: '0', bp: '0/0', spo2: '—', other: '' },
            actions: [
              { id: 'shock', label: 'Shock', critical: true, targetSec: 60 },
              { id: 'epi', label: 'Epinephrine', critical: false, targetSec: 180 },
            ],
            debrief: [],
          },
        ],
        updatedAt: T - 1000,
      },
      startedAt: T,
      stageIndex: 0,
      stageEnteredAt: [T],
      done: { shock: T + 3000 },
      endedAt: null,
    };
    kv.set(RUN_KEY, JSON.stringify(rawV1Run));

    const loaded = loadRun(kv);
    expect(loaded).not.toBeNull();
    expect(loaded!.caseSnapshot.version).toBe(2);
    expect(loaded!.caseSnapshot.templateId).toBeNull();
    expect(loaded!.caseSnapshot.reviewedAt).toBeNull();
    expect(loaded!.caseSnapshot.stages[0].actions.map((a) => a.kind)).toEqual(['clinical', 'clinical']);
    expect(loaded!.done).toEqual({ shock: T + 3000 });

    const next = toggleAction(loaded!, 'epi', T + 9000);
    expect(next.done).toEqual({ shock: T + 3000, epi: T + 9000 });
  });
});
