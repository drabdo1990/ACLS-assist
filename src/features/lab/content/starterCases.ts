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

const BRADY: LabCase = {
  ...base,
  id: 'tpl-unstable-bradycardia',
  title: 'Unstable bradycardia',
  course: 'ACLS',
  stem: 'A patient on the ward becomes pale, sweaty and drowsy. The monitor shows a slow rhythm. Lead the team through the symptomatic bradycardia steps.',
  objectives: [
    'Name the signs of instability out loud.',
    'Place pacing pads early.',
    'Choose the next step when the first treatment does not work.',
    'Call for expert help.',
  ],
  prebrief: [
    'Monitor, pacing pads and defibrillator in place',
    'Roles assigned: leader, airway, medication, recorder',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'brady-s1',
      'The monitor shows a slow rhythm. The patient is pale, sweaty and drowsy.',
      'SinusBrady',
      { hr: 'Slow', bp: 'Low', spo2: 'Check now' },
      [
        clinical('brady-s1-a1', 'Check airway, breathing and oxygen need', true),
        clinical('brady-s1-a2', 'Attach monitor and get IV access'),
        clinical('brady-s1-a3', 'Give atropine per local protocol', true),
        team('brady-s1-t1', 'Signs of instability named out loud'),
        team('brady-s1-t2', 'Pacing pads placed early'),
      ],
      ['Which signs of instability did the team name?', 'When were the pads placed?'],
    ),
    stage(
      'brady-s2',
      'There is no response to the first treatment. The patient is still drowsy and the rhythm is slow.',
      'AVBlock',
      { hr: 'Slow', bp: 'Low', spo2: 'Check now' },
      [
        clinical('brady-s2-a1', 'Start transcutaneous pacing or an infusion per local protocol', true),
        clinical('brady-s2-a2', 'Confirm the pacer captures and a pulse follows'),
        clinical('brady-s2-a3', 'Look for and treat the cause'),
        team('brady-s2-t1', 'Closed-loop confirmation when a setting or medication is changed'),
      ],
      ['How did the team choose between pacing and an infusion?'],
    ),
    stage(
      'brady-s3',
      'The patient is more stable but still needs support.',
      'SinusBrady',
      { hr: 'Improving', bp: 'Recheck', spo2: 'Recheck' },
      [
        clinical('brady-s3-a1', 'Call for expert help and prepare the transfer', true),
        clinical('brady-s3-a2', 'Reassess the patient and the rhythm'),
        team('brady-s3-t1', 'Handover given with closed-loop checks'),
      ],
      ['What did the team ask the expert for?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you choose each treatment?',
    'What would you change next time?',
  ],
  resources: resources('ACLS', [
    'acls-aha-p9',
    'acls-sha',
    'acls-bradycardia-teaching-case',
    'acls-effective-communication',
  ]),
};

const TACHY: LabCase = {
  ...base,
  id: 'tpl-tachycardia',
  title: 'Tachycardia',
  course: 'ACLS',
  stem: 'A patient on the ward feels their heart racing. The monitor shows a fast, narrow, regular rhythm. Lead the team through a stable case first, then an unstable one.',
  objectives: [
    'Say aloud whether the patient is stable or unstable.',
    'Use the stable pathway: vagal manoeuvre, then medication.',
    'Use synchronized cardioversion when unstable.',
    'Confirm sync mode before every shock.',
  ],
  prebrief: [
    'Monitor, defibrillator with sync mode and pads in place',
    'Roles assigned: leader, airway, medication, recorder',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'tachy-s1',
      'A fast, narrow, regular rhythm. The patient is awake, talking and comfortable.',
      'SVT',
      { hr: 'Fast', bp: 'Adequate', spo2: 'Adequate' },
      [
        clinical('tachy-s1-a1', 'Assess for signs of instability', true),
        clinical('tachy-s1-a2', 'Attach monitor, get IV access and record a 12-lead ECG'),
        clinical('tachy-s1-a3', 'Try a vagal manoeuvre', true),
        clinical('tachy-s1-a4', 'Give adenosine per local protocol', true),
        team('tachy-s1-t1', 'Stable or unstable said aloud'),
      ],
      ['What made the team call this patient stable?'],
    ),
    stage(
      'tachy-s2',
      'The rhythm is fast and wide. The patient becomes drowsy and short of breath.',
      'VTPulse',
      { hr: 'Fast', bp: 'Low', spo2: 'Falling' },
      [
        clinical('tachy-s2-a1', 'Recognise instability and stop the stable pathway', true),
        clinical('tachy-s2-a2', 'Prepare for synchronized cardioversion, with sedation if the patient is awake', true),
        clinical('tachy-s2-a3', 'Deliver synchronized cardioversion', true),
        team('tachy-s2-t1', 'Stable or unstable said aloud'),
        team('tachy-s2-t2', 'Sync mode confirmed before the shock'),
      ],
      ['How did the team confirm sync mode?', 'What changed the call from stable to unstable?'],
    ),
    stage(
      'tachy-s3',
      'After the shock the rhythm settles and the patient improves.',
      'SinusTach',
      { hr: 'Settling', bp: 'Recheck', spo2: 'Recheck' },
      [
        clinical('tachy-s3-a1', 'Reassess the patient and the rhythm', true),
        clinical('tachy-s3-a2', 'Look for the cause and plan monitoring'),
        team('tachy-s3-t1', 'Handover given with closed-loop checks'),
      ],
      ['What does the team monitor after the shock?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you change from the stable to the unstable pathway?',
    'What would you change next time?',
  ],
  resources: resources('ACLS', [
    'acls-aha-p9',
    'acls-sha',
    'acls-tachycardia-teaching-case',
    'acls-effective-communication',
  ]),
};

const POST_ROSC: LabCase = {
  ...base,
  id: 'tpl-first-hour-after-rosc',
  title: 'First hour after ROSC',
  course: 'ACLS',
  stem: 'A patient has just regained a pulse after a cardiac arrest. Lead the team through the first hour of post-arrest care. Use the targets in your local protocol or in the app\'s post-ROSC checklist.',
  objectives: [
    'Secure the airway and manage ventilation and oxygen.',
    'Check blood pressure and oxygen against the local targets.',
    'Get a 12-lead ECG and decide on the next step.',
    'Plan temperature control and hand over with closed-loop checks.',
  ],
  prebrief: [
    'Monitor, ventilation equipment and 12-lead ECG ready',
    'Roles assigned: leader, airway, medication, recorder',
    'Local post-ROSC targets or the app\'s post-ROSC checklist open',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'rosc-s1',
      'A pulse has returned. The patient is not yet awake.',
      'Sinus',
      { hr: 'Pulse present', bp: 'Measure now', spo2: 'Measure now' },
      [
        clinical('rosc-s1-a1', 'Confirm the pulse and the rhythm', true),
        clinical('rosc-s1-a2', 'Secure the airway and support ventilation', true),
        clinical('rosc-s1-a3', 'Avoid over-ventilation'),
        team('rosc-s1-t1', 'Leader says what the team does next'),
      ],
      ['What did the team do first?'],
    ),
    stage(
      'rosc-s2',
      'Ventilation is under way. The monitor shows the first readings.',
      'Sinus',
      { hr: 'Monitored', bp: 'Compare with local target', spo2: 'Compare with local target' },
      [
        clinical('rosc-s2-a1', 'Check blood pressure against the local target and treat if low', true),
        clinical('rosc-s2-a2', 'Adjust oxygen against the local target', true),
        clinical('rosc-s2-a3', 'Check blood glucose'),
        team('rosc-s2-t1', 'Targets read from the local protocol or the post-ROSC checklist'),
      ],
      ['Where did the team find the targets?'],
    ),
    stage(
      'rosc-s3',
      'The patient is stable enough for further tests.',
      'Sinus',
      { hr: 'Stable', bp: 'On target', spo2: 'On target' },
      [
        clinical('rosc-s3-a1', 'Record a 12-lead ECG and act on it', true),
        clinical('rosc-s3-a2', 'Plan temperature control per local protocol', true),
        clinical('rosc-s3-a3', 'Look for the cause of the arrest'),
        team('rosc-s3-t1', 'Handover given with closed-loop checks'),
      ],
      ['What did the ECG change in the plan?', 'Did the receiving team repeat the handover back?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you order the first hour of care as you did?',
    'What would you change next time?',
  ],
  resources: resources('ACLS', [
    'acls-aha-p11',
    'acls-sha',
    'acls-post-cardiac-arrest-care',
    'acls-effective-communication',
  ]),
};

export const STARTER_CASES: readonly LabCase[] = [VF_PVT, PEA, BRADY, TACHY, POST_ROSC];
