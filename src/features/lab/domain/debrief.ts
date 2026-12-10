/**
 * Debrief: a judgement-free summary of what was ticked, when, and what was missed.
 * The instructor's text is reproduced as typed; only the status words are translated.
 */
import type { Lang } from '../../../domain/i18n/lang';
import { formatClock } from '../../../domain/timing';
import { translate } from '../../../domain/i18n/translate';
import type { Course } from './case';
import type { LabRun } from './run';

export type ActionStatus = 'done' | 'late' | 'missed';

export interface DebriefAction {
  label: string;
  critical: boolean;
  status: ActionStatus;
  /** Seconds from stage entry when ticked; null when missed. */
  atSec: number | null;
  targetSec: number | null;
}

export interface DebriefStage {
  /** 1-based stage number. */
  index: number;
  cue: string;
  actions: DebriefAction[];
  points: string[];
}

export interface Debrief {
  title: string;
  course: Course;
  totalSec: number;
  stages: DebriefStage[];
  counts: { done: number; late: number; missed: number };
  criticalMissed: Array<{ stage: number; label: string }>;
}

export function buildDebrief(r: LabRun, now: number): Debrief {
  const totalSec = Math.max(0, Math.round(((r.endedAt ?? now) - r.startedAt) / 1000));
  const counts = { done: 0, late: 0, missed: 0 };
  const criticalMissed: Array<{ stage: number; label: string }> = [];

  const stages: DebriefStage[] = r.caseSnapshot.stages.map((stage, i) => {
    const entered = r.stageEnteredAt[i] ?? null;
    const actions: DebriefAction[] = stage.actions.map((a) => {
      const doneAt = r.done[a.id];
      if (doneAt == null) {
        counts.missed += 1;
        if (a.critical) criticalMissed.push({ stage: i + 1, label: a.label });
        return { label: a.label, critical: a.critical, status: 'missed', atSec: null, targetSec: a.targetSec };
      }
      const atSec = entered == null ? null : Math.max(0, Math.round((doneAt - entered) / 1000));
      const late = a.targetSec != null && (atSec == null || atSec > a.targetSec);
      const status: ActionStatus = late ? 'late' : 'done';
      counts[status] += 1;
      return { label: a.label, critical: a.critical, status, atSec, targetSec: a.targetSec };
    });
    return { index: i + 1, cue: stage.cue, actions, points: stage.debrief };
  });

  return { title: r.caseSnapshot.title, course: r.caseSnapshot.course, totalSec, stages, counts, criticalMissed };
}

/** `5:00` / `0:45`: the debrief drops the leading zero that the on-screen clocks keep. */
const clock = (sec: number): string => formatClock(sec * 1000).replace(/^0(?=\d:)/, '');

export function debriefText(d: Debrief, lang: Lang): string {
  const t = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) => translate(lang, key, params);
  const lines: string[] = [
    d.title,
    t('lab.debrief.summary', { course: d.course, time: clock(d.totalSec) }),
    t('lab.debrief.counts', { ...d.counts }),
  ];

  if (d.criticalMissed.length > 0) {
    lines.push('', t('lab.debrief.missedCritical'));
    for (const m of d.criticalMissed) lines.push(t('lab.debrief.criticalLine', { stage: m.stage, label: m.label }));
  }

  for (const stage of d.stages) {
    lines.push('', t('lab.debrief.stage', { n: stage.index, cue: stage.cue }));
    for (const a of stage.actions) {
      if (a.status === 'missed') {
        lines.push(t('lab.debrief.actionMissed', { label: a.label }));
        continue;
      }
      const time = a.atSec == null ? '' : clock(a.atSec);
      if (a.status === 'late') {
        lines.push(t('lab.debrief.actionLate', { time, target: a.targetSec == null ? '' : clock(a.targetSec), label: a.label }));
      } else {
        lines.push(t('lab.debrief.actionDone', { time, label: a.label }));
      }
    }
    if (stage.points.length > 0) {
      lines.push(t('lab.debrief.points'));
      for (const p of stage.points) lines.push(t('lab.debrief.point', { point: p }));
    }
  }

  return lines.join('\n') + '\n';
}
