import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { newCase, sanitizeCase, type LabCase } from './case';
import { endRun, nextStage, startRun, toggleAction } from './run';
import { buildDebrief, debriefText } from './debrief';
import { EN } from '../../../domain/i18n/en';
import { AR } from '../../../domain/i18n/ar';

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
function play(c: LabCase) {
  let r = startRun(c, T);
  r = toggleAction(r, 'shock1', T + 45_000);   // done (45 ≤ 60)
  r = toggleAction(r, 'cpr', T + 58_000);      // late (58 > 10)
  r = nextStage(r, T + 120_000);
  r = toggleAction(r, 'causes', T + 150_000);  // done, no target
  return endRun(r, T + 300_000);               // epi missed
}
const played = () => play(megacode());

/** Raw v1 data as stored by the previous app version. */
function rawV1Case() {
  const vitals = { hr: '0', bp: '0/0', spo2: '--', other: '' };
  return {
    id: 'v1case',
    version: 1,
    title: 'VF to ROSC',
    course: 'ACLS',
    stem: 'Collapse',
    weightKg: null,
    stages: [
      {
        id: 'a',
        cue: 'Monitor shows VF',
        rhythm: 'VF',
        rhythmText: '',
        vitals,
        actions: [
          { id: 'shock1', label: 'First shock', critical: true, targetSec: 60 },
          { id: 'cpr', label: 'Resume CPR', critical: true, targetSec: 10 },
        ],
        debrief: ['Time to first shock'],
      },
      {
        id: 'b',
        cue: 'VF persists',
        rhythm: 'VF',
        rhythmText: '',
        vitals,
        actions: [
          { id: 'epi', label: 'Epinephrine', critical: true, targetSec: 120 },
          { id: 'causes', label: "Review H's and T's", critical: false, targetSec: null },
        ],
        debrief: [],
      },
    ],
    updatedAt: T,
  };
}

function v2Case(): LabCase {
  let n = 0;
  const c = newCase('ACLS', T, () => `v${++n}`);
  c.title = 'Team debrief';
  c.debriefQuestions = ['What went well?', 'What would you change?'];
  c.resources = [
    {
      id: 'r1',
      title: 'AHA Part 9',
      source: 'AHA',
      url: 'https://cpr.heart.org/en/resuscitation-science',
      note: 'Reference',
    },
  ];
  c.stages = [
    {
      ...c.stages[0],
      id: 'st1',
      cue: 'Monitor shows VF',
      rhythm: 'VF',
      debrief: ['Time to first shock'],
      actions: [
        { id: 'shock1', label: 'First shock', critical: true, targetSec: 60, kind: 'clinical' },
        { id: 'leader', label: 'Name team leader', critical: false, targetSec: 30, kind: 'team' },
      ],
    },
    {
      ...c.stages[0],
      id: 'st2',
      cue: 'ROSC',
      rhythm: 'Sinus',
      debrief: [],
      actions: [
        { id: 'epi', label: 'Epinephrine', critical: true, targetSec: 120, kind: 'clinical' },
        { id: 'closed', label: 'Closed-loop confirmation', critical: false, targetSec: null, kind: 'team' },
      ],
    },
  ];
  return c;
}

function playedV2() {
  let r = startRun(v2Case(), T);
  r = toggleAction(r, 'shock1', T + 45_000);   // done
  r = toggleAction(r, 'leader', T + 40_000);   // late (40 > 30)
  r = nextStage(r, T + 120_000);
  r = toggleAction(r, 'closed', T + 150_000);  // done, no target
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

describe('v1 compatibility', () => {
  it('keeps the v1 debrief byte-identical to the golden file with no not-reviewed note', () => {
    const c = sanitizeCase(rawV1Case());
    expect(c).not.toBeNull();
    const d = buildDebrief(play(c!), T);
    expect(d.unreviewed).toBe(false);
    expect(d.hasTeam).toBe(false);
    expect(d.questions).toEqual([]);
    expect(d.resources).toEqual([]);
    expect(d.kinds.clinical).toEqual(d.counts);
    expect(d.kinds.team).toEqual({ done: 0, late: 0, missed: 0 });
    expect(debriefText(d, 'en')).not.toContain(EN['lab.debrief.unreviewed']);
    expect(debriefText(d, 'en')).not.toContain(EN['lab.debrief.split']);
    const golden = fs.readFileSync(path.join(__dirname, 'debrief.golden.txt'), 'utf8');
    expect(debriefText(d, 'en')).toBe(golden);
  });

  it('shows the not-reviewed line only for unreviewed template copies', () => {
    const copy: LabCase = { ...megacode(), templateId: 'tpl-vf', reviewedAt: null };
    const d = buildDebrief(play(copy), T);
    expect(d.unreviewed).toBe(true);
    const lines = debriefText(d, 'en').split('\n');
    expect(lines[1]).toBe(EN['lab.debrief.summary'].replace('{course}', 'ACLS').replace('{time}', '5:00'));
    expect(lines[2]).toBe(EN['lab.debrief.unreviewed']);
    expect(lines[3]).toBe('Done 2 · Late 1 · Missed 1');

    const reviewed: LabCase = { ...copy, reviewedAt: T + 1 };
    const reviewedDebrief = buildDebrief(play(reviewed), T);
    expect(reviewedDebrief.unreviewed).toBe(false);
    expect(debriefText(reviewedDebrief, 'en')).not.toContain(EN['lab.debrief.unreviewed']);
  });
});

describe('v2 debrief', () => {
  it('splits clinical and team counts when the case has team actions', () => {
    const d = buildDebrief(playedV2(), T);
    expect(d.hasTeam).toBe(true);
    expect(d.kinds).toEqual({
      clinical: { done: 1, late: 0, missed: 1 },
      team: { done: 1, late: 1, missed: 0 },
    });
    expect(d.questions).toEqual(['What went well?', 'What would you change?']);
    expect(d.resources.map((r) => r.title)).toEqual(['AHA Part 9']);
    expect(d.stages[0].actions.map((a) => a.kind)).toEqual(['clinical', 'team']);
    expect(debriefText(d, 'en')).toContain('Clinical: Done 1 · Late 0 · Missed 1 · Team: Done 1 · Late 1 · Missed 0');
  });

  it('matches the v2 golden file', () => {
    const golden = fs.readFileSync(path.join(__dirname, 'debrief.v2.golden.txt'), 'utf8');
    expect(debriefText(buildDebrief(playedV2(), T), 'en')).toBe(golden);
  });

  it('renders Arabic and keeps instructor text', () => {
    const text = debriefText(buildDebrief(playedV2(), T), 'ar');
    expect(text).toContain(AR['lab.debrief.questions']);
    expect(text).toContain(AR['lab.debrief.resources']);
    expect(text).toContain('What would you change?');
    expect(text).toContain('AHA Part 9');
    expect(text).toContain('https://cpr.heart.org/en/resuscitation-science');
  });
});
