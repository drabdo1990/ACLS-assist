import type { ActionKind, Course, LabAction, LabCase, LabResource, LabRhythm, LabStage } from '../domain/case';
import { TRACK_GUIDES } from './tracks';

/**
 * Starter cases shipped inside the app. Written at the level of algorithm steps: doses, energies,
 * intervals, pressures and saturations come from the instructor's local protocol, never from this
 * text (starterCases.test.ts enforces it). A copy opens Not reviewed until the instructor ticks
 * "Reviewed against local protocol". English only: instructor text renders with dir="auto".
 */

const NO_VITALS = { hr: '', bp: '', spo2: '', other: '' };

const clinical = (id: string, label: string, critical = false): LabAction => ({
  id,
  label,
  critical,
  targetSec: null,
  kind: 'clinical',
});
const team = (id: string, label: string): LabAction => ({ id, label, critical: false, targetSec: null, kind: 'team' as ActionKind });

function stage(
  id: string,
  cue: string,
  rhythm: LabRhythm,
  vitals: Partial<typeof NO_VITALS>,
  actions: LabAction[],
  debrief: string[],
): LabStage {
  return { id, cue, rhythm, rhythmText: '', vitals: { ...NO_VITALS, ...vitals }, actions, debrief };
}

/** A resource is a track entry copied by id, so titles, publishers and URLs live in one place. */
function resources(course: Course, ids: string[]): LabResource[] {
  const track = [...TRACK_GUIDES[course].references, ...TRACK_GUIDES[course].videos];
  return ids.map((id) => {
    const t = track.find((x) => x.id === id);
    if (!t) throw new Error(`Unknown track link: ${id}`);
    return { id: t.id, title: t.title, source: t.source, url: t.url, note: t.note };
  });
}

const base = { version: 2 as const, weightKg: null, templateId: null, reviewedAt: null, updatedAt: 0 };

const NO_PULSE = { bp: 'No pulse', spo2: 'No reading' };

const VF_PVT: LabCase = {
  ...base,
  id: 'tpl-vf-pvt-to-rosc',
  title: 'VF/pVT to ROSC',
  course: 'ACLS',
  stem: 'A patient collapses on the ward. They are unresponsive and not breathing normally. Compressions have started and the defibrillator is on. Lead the team through a shockable rhythm until a pulse returns.',
  objectives: [
    'Name a team leader and give each member a role.',
    'Decide aloud to shock at each rhythm check.',
    'Keep pauses in compressions short.',
    'Review reversible causes out loud.',
  ],
  prebrief: [
    'Defibrillator and pads checked',
    'Roles assigned: leader, compressor, airway, medication, recorder',
    'Medication and IV/IO supplies ready',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'vf-s1',
      'The monitor shows VF. Compressions are under way.',
      'VF',
      NO_PULSE,
      [
        clinical('vf-s1-a1', 'Confirm the rhythm and decide to shock', true),
        clinical('vf-s1-a2', 'Charge, clear and deliver the shock', true),
        clinical('vf-s1-a3', 'Resume compressions straight away', true),
        team('vf-s1-t1', 'Team leader named out loud'),
        team('vf-s1-t2', 'Shock decision said aloud before the shock'),
        team('vf-s1-t3', 'CPR pause kept short'),
      ],
      ['Was the decision to shock clear to everyone?', 'How long were compressions paused?'],
    ),
    stage(
      'vf-s2',
      'Rhythm check: still VF.',
      'VF',
      NO_PULSE,
      [
        clinical('vf-s2-a1', 'Shock again', true),
        clinical('vf-s2-a2', 'Resume compressions straight away', true),
        clinical('vf-s2-a3', 'Establish IV/IO access'),
        clinical('vf-s2-a4', 'Give epinephrine per local protocol', true),
        team('vf-s2-t1', 'Closed-loop confirmation when the medication is given'),
      ],
      ['Who gave the medication, and did they repeat the order back?'],
    ),
    stage(
      'vf-s3',
      'Rhythm check: VF persists.',
      'VF',
      NO_PULSE,
      [
        clinical('vf-s3-a1', 'Shock again', true),
        clinical('vf-s3-a2', 'Resume compressions straight away', true),
        clinical('vf-s3-a3', 'Give the antiarrhythmic per local protocol', true),
        clinical('vf-s3-a4', 'Consider an advanced airway'),
        team('vf-s3-t1', 'Reversible causes reviewed out loud'),
        team('vf-s3-t2', 'Compressor switched at the rhythm check'),
      ],
      ['Which reversible causes did the team name?', 'Was the compressor switched without a long pause?'],
    ),
    stage(
      'vf-s4',
      'Rhythm check: an organised rhythm and a palpable pulse.',
      'Sinus',
      { hr: 'Pulse present', bp: 'Measure now', spo2: 'Titrate per protocol' },
      [
        clinical('vf-s4-a1', 'Confirm the pulse and the rhythm', true),
        clinical('vf-s4-a2', 'Start post-ROSC care: airway, oxygenation, 12-lead ECG'),
        team('vf-s4-t1', 'Handover given with closed-loop checks'),
      ],
      ['What does the team do first after the pulse returns?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you make each decision to shock?',
    'What would you change next time?',
  ],
  resources: resources('ACLS', [
    'acls-aha-p9',
    'acls-sha',
    'acls-vf-arrest-teaching-case',
    'acls-high-performance-cpr',
    'acls-effective-communication',
  ]),
};

const PEA: LabCase = {
  ...base,
  id: 'tpl-pea-to-rosc',
  title: 'PEA to ROSC',
  course: 'ACLS',
  stem: 'A patient is found unresponsive on the ward. The monitor shows an organised rhythm but there is no pulse. Compressions have started. Lead the team through a non-shockable arrest until a pulse returns.',
  objectives: [
    'Recognise a non-shockable rhythm and say no shock.',
    'Give epinephrine early and repeat it when due.',
    'Search for reversible causes out loud.',
    'Keep pauses in compressions short.',
  ],
  prebrief: [
    'Monitor and defibrillator in place',
    'Roles assigned: leader, compressor, airway, medication, recorder',
    'Medication and IV/IO supplies ready',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'pea-s1',
      'The monitor shows an organised rhythm. There is no pulse.',
      'PEA',
      NO_PULSE,
      [
        clinical('pea-s1-a1', 'Check for a pulse and confirm PEA', true),
        clinical('pea-s1-a2', 'No shock: continue compressions', true),
        clinical('pea-s1-a3', 'Establish IV/IO access'),
        clinical('pea-s1-a4', 'Give epinephrine per local protocol', true),
        team('pea-s1-t1', 'No shock for PEA said aloud'),
        team('pea-s1-t2', 'Reversible causes reviewed out loud'),
      ],
      ['Did the team say clearly why there was no shock?', 'How early was epinephrine given?'],
    ),
    stage(
      'pea-s2',
      'Rhythm check: still PEA.',
      'PEA',
      NO_PULSE,
      [
        clinical('pea-s2-a1', 'No shock: resume compressions straight away', true),
        clinical('pea-s2-a2', 'Repeat epinephrine when it is due', true),
        clinical('pea-s2-a3', 'Treat the most likely reversible cause'),
        team('pea-s2-t1', 'Compressor switched at the rhythm check'),
        team('pea-s2-t2', 'Closed-loop confirmation when the medication is given'),
      ],
      ['Which cause did the team choose to treat, and why?'],
    ),
    stage(
      'pea-s3',
      'Rhythm check: an organised rhythm and a palpable pulse.',
      'Sinus',
      { hr: 'Pulse present', bp: 'Measure now', spo2: 'Titrate per protocol' },
      [
        clinical('pea-s3-a1', 'Confirm the pulse and the rhythm', true),
        clinical('pea-s3-a2', 'Start post-ROSC care: airway, oxygenation, 12-lead ECG'),
        team('pea-s3-t1', 'Handover given with closed-loop checks'),
      ],
      ['What does the team do first after the pulse returns?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you decide against a shock?',
    'What would you change next time?',
  ],
  resources: resources('ACLS', [
    'acls-aha-p9',
    'acls-sha',
    'acls-pea-teaching-case',
    'acls-team-roles-and-responsibilities',
    'acls-effective-communication',
  ]),
};

export const STARTER_CASES: readonly LabCase[] = [VF_PVT, PEA];
