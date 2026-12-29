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
  rhythm: LabRhythm | null,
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

const SHOCK: LabCase = {
  ...base,
  id: 'tpl-hypovolaemic-shock',
  title: 'Hypovolaemic shock',
  course: 'PALS',
  weightKg: 20,
  stem: 'A child arrives with a history of vomiting and poor intake. They are fast, cool and quiet. An example weight is set on this case; use your own scale or length tape in practice. Lead the team through recognition and fluid resuscitation.',
  objectives: [
    'Recognise shock from the assessment.',
    'Say the weight and dose units aloud before every dose.',
    'Reassess after each fluid bolus.',
    'Decide when the child is improving.',
  ],
  prebrief: [
    'Pediatric equipment and a weight or length tape in reach',
    'Roles assigned: leader, airway, medication, recorder',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'shock-s1',
      'The child is fast, cool and quiet, with slow capillary refill.',
      'SinusTach',
      { hr: 'Fast', bp: 'Low normal', spo2: 'Adequate', other: 'Cool hands and feet' },
      [
        clinical('shock-s1-a1', 'Assess airway, breathing and circulation', true),
        clinical('shock-s1-a2', 'Give oxygen and attach the monitor'),
        clinical('shock-s1-a3', 'Obtain IV or IO access', true),
        clinical('shock-s1-a4', 'Give a fluid bolus per local protocol', true),
        team('shock-s1-t1', 'Weight and dose units said aloud'),
      ],
      ['How did the team confirm the weight?', 'Which signs showed shock?'],
    ),
    stage(
      'shock-s2',
      'After the first bolus the child is still fast and cool.',
      'SinusTach',
      { hr: 'Still fast', bp: 'Low normal', spo2: 'Adequate', other: 'Little change' },
      [
        clinical('shock-s2-a1', 'Reassess perfusion and look for the cause', true),
        clinical('shock-s2-a2', 'Give a second fluid bolus per local protocol', true),
        team('shock-s2-t1', 'Weight and dose units said aloud'),
        team('shock-s2-t2', 'Reassessment called out after the bolus'),
      ],
      ['What did the team look for when they reassessed?'],
    ),
    stage(
      'shock-s3',
      'The child is warmer and more alert.',
      'Sinus',
      { hr: 'Settling', bp: 'Improving', spo2: 'Adequate', other: 'Warmer, awake' },
      [
        clinical('shock-s3-a1', 'Reassess and decide that the child is improving', true),
        clinical('shock-s3-a2', 'Plan monitoring and look for the cause'),
        team('shock-s3-t1', 'Reassessment called out after the bolus'),
        team('shock-s3-t2', 'Handover given with closed-loop checks'),
      ],
      ['How did the team decide the child was improving?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you give a second bolus?',
    'What would you change next time?',
  ],
  resources: resources('PALS', [
    'pals-aha-p8',
    'pals-sha',
    'pals-ill-injured-child-approach',
    'pals-what-is-shock',
  ]),
};

const RESP: LabCase = {
  ...base,
  id: 'tpl-respiratory-distress-to-arrest',
  title: 'Respiratory distress to arrest',
  course: 'PALS',
  weightKg: 15,
  stem: 'A child is brought in breathing hard. Their condition worsens despite treatment and they go on to arrest. An example weight is set on this case. Lead the team from recognition to CPR.',
  objectives: [
    'Recognise the child who is getting worse.',
    'Call for help early.',
    'Move from respiratory support to CPR without delay.',
    'Say the weight and dose units aloud.',
  ],
  prebrief: [
    'Pediatric airway and oxygen equipment, monitor and defibrillator in reach',
    'Roles assigned: leader, airway, medication, recorder',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'resp-s1',
      'The child is breathing fast with effort, using extra muscles, and is anxious.',
      'SinusTach',
      { hr: 'Fast', bp: 'Adequate', spo2: 'Low', other: 'Working hard to breathe' },
      [
        clinical('resp-s1-a1', 'Position the child and give oxygen', true),
        clinical('resp-s1-a2', 'Attach the monitor and assess breathing effort', true),
        clinical('resp-s1-a3', 'Treat the likely cause per local protocol'),
        team('resp-s1-t1', 'Help called early'),
      ],
      ['When was help called?', 'Which signs showed distress?'],
    ),
    stage(
      'resp-s2',
      'The child is tiring. Breathing is weak and the child is drowsy.',
      'SinusTach',
      { hr: 'Fast', bp: 'Falling', spo2: 'Falling', other: 'Tiring, drowsy' },
      [
        clinical('resp-s2-a1', 'Recognise respiratory failure', true),
        clinical('resp-s2-a2', 'Support ventilation with a bag and mask', true),
        clinical('resp-s2-a3', 'Prepare for an advanced airway'),
        team('resp-s2-t1', 'Deterioration recognised and said aloud'),
      ],
      ['What told the team the child was getting worse?'],
    ),
    stage(
      'resp-s3',
      'The heart rate falls despite ventilation. The child is limp.',
      'SinusBrady',
      { hr: 'Slow', bp: 'Low', spo2: 'Low', other: 'Limp' },
      [
        clinical('resp-s3-a1', 'Check the pulse and start compressions if there is no good pulse', true),
        clinical('resp-s3-a2', 'Continue ventilation with oxygen', true),
        team('resp-s3-t1', 'Weight and dose units said aloud'),
        team('resp-s3-t2', 'Deterioration recognised and said aloud'),
      ],
      ['How quickly did the team respond to the slow heart rate?'],
    ),
    stage(
      'resp-s4',
      'There is no pulse. The monitor shows no organised electrical activity that produces a pulse.',
      'PEA',
      { hr: 'No pulse', bp: 'No pulse', spo2: 'No reading' },
      [
        clinical('resp-s4-a1', 'Start high-quality CPR', true),
        clinical('resp-s4-a2', 'Give epinephrine per local protocol', true),
        clinical('resp-s4-a3', 'Review reversible causes'),
        team('resp-s4-t1', 'Help called early'),
        team('resp-s4-t2', 'Weight and dose units said aloud'),
        team('resp-s4-t3', 'Compressor switched at the rhythm check'),
      ],
      ['Did the team start CPR without delay?', 'Which reversible causes did they name?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the case?',
    'Why did you act as you did at each change?',
    'What would you change next time?',
  ],
  resources: resources('PALS', [
    'pals-aha-p8',
    'pals-sha',
    'pals-ill-injured-child-approach',
    'pals-respiratory-distress-upper-airway',
    'pals-respiratory-distress-lower-airway',
    'pals-pediatric-bradycardia',
  ]),
};

const BLS_CASE: LabCase = {
  ...base,
  id: 'tpl-adult-and-infant-bls',
  title: 'Adult and infant BLS',
  course: 'BLS',
  stem: 'Two stations. At the first, an adult collapses and is unresponsive; the team uses a training AED. At the second, a rescuer finds an unresponsive infant. Use a feedback manikin so compression quality can be recorded.',
  objectives: [
    'Call out compression quality as it is given.',
    'Use the AED safely and say "clear" before the shock.',
    'Switch rescuers without a long pause.',
    'Use the right technique for the infant.',
  ],
  prebrief: [
    'Adult and infant feedback manikins and a training AED ready',
    'Roles assigned: rescuer, second rescuer, observer',
    'Observer knows what to record: compression quality, pauses and AED use',
    'Say what is simulated and what is real',
  ],
  stages: [
    stage(
      'bls-s1',
      'Adult station: an adult is unresponsive and not breathing normally. The training AED is nearby.',
      null,
      {},
      [
        clinical('bls-s1-a1', 'Check the scene, check for a response and call for help', true),
        clinical('bls-s1-a2', 'Start high-quality compressions straight away', true),
        clinical('bls-s1-a3', 'Attach the AED pads and follow its prompts', true),
        clinical('bls-s1-a4', 'Deliver the shock when the AED advises it', true),
        clinical('bls-s1-a5', 'Restart compressions straight away after the shock', true),
        team('bls-s1-t1', 'Compression quality called out'),
        team('bls-s1-t2', 'AED "clear" said aloud before the shock'),
        team('bls-s1-t3', 'Rescuer switch done with a short pause'),
      ],
      ['What did the feedback manikin show about compression quality?', 'How long were compressions paused for the AED?'],
    ),
    stage(
      'bls-s2',
      'Infant station: an infant is unresponsive and not breathing normally. Use the infant manikin.',
      null,
      {},
      [
        clinical('bls-s2-a1', 'Check the scene, check for a response and call for help', true),
        clinical('bls-s2-a2', 'Give breaths and start compressions with two-thumb encircling or the heel of one hand', true),
        clinical('bls-s2-a3', 'Use the AED with pediatric pads or a dose attenuator if the training device has one'),
        team('bls-s2-t1', 'Compression quality called out'),
        team('bls-s2-t2', 'Rescuer switch done with a short pause'),
      ],
      ['Which infant technique did the rescuer choose, and why?', 'How did the infant station differ from the adult station?'],
    ),
  ],
  debriefQuestions: [
    'What did the team notice during the stations?',
    'Why did you choose each technique?',
    'What would you change next time?',
  ],
  resources: resources('BLS', [
    'bls-aha-p7',
    'bls-aha-p6',
    'bls-sha',
    'bls-adult-cpr',
    'bls-adult-aed',
    'bls-infant-cpr',
  ]),
};

export const STARTER_CASES: readonly LabCase[] = [VF_PVT, PEA, BRADY, TACHY, POST_ROSC, SHOCK, RESP, BLS_CASE];
