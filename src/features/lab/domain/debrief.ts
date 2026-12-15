/**
 * Debrief: a judgement-free summary of what was ticked, when, and what was missed.
 * The instructor's text is reproduced as typed; only the status words are translated.
 */
import type { Lang } from '../../../domain/i18n/lang';
import { formatClock } from '../../../domain/timing';
import { translate } from '../../../domain/i18n/translate';
import type { ActionKind, Course, LabResource } from './case';
import type { LabRun } from './run';

export type ActionStatus = 'done' | 'late' | 'missed';

export interface DebriefCounts {
  done: number;
  late: number;
  missed: number;
}

export interface DebriefAction {
  label: string;
  critical: boolean;
  kind: ActionKind;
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
  /** All actions together. */
  counts: DebriefCounts;
  kinds: { clinical: DebriefCounts; team: DebriefCounts };
  /** Any team action in the case. */
  hasTeam: boolean;
  /** The case's debrief questions. */
  questions: string[];
  /** The case's resource links. */
  resources: LabResource[];
  /** A starter-case copy that has not been ticked reviewed. */
  unreviewed: boolean;
  criticalMissed: Array<{ stage: number; label: string }>;
}

export function buildDebrief(r: LabRun, now: number): Debrief {
  const totalSec = Math.max(0, Math.round(((r.endedAt ?? now) - r.startedAt) / 1000));
  const counts: DebriefCounts = { done: 0, late: 0, missed: 0 };
  const kinds: { clinical: DebriefCounts; team: DebriefCounts } = {
    clinical: { done: 0, late: 0, missed: 0 },
    team: { done: 0, late: 0, missed: 0 },
  };
  let hasTeam = false;
  const criticalMissed: Array<{ stage: number; label: string }> = [];

  const stages: DebriefStage[] = r.caseSnapshot.stages.map((stage, i) => {
    const entered = r.stageEnteredAt[i] ?? null;
    const actions: DebriefAction[] = stage.actions.map((a) => {
      if (a.kind === 'team') hasTeam = true;
      const doneAt = r.done[a.id];
      if (doneAt == null) {
        counts.missed += 1;
        kinds[a.kind].missed += 1;
        if (a.critical) criticalMissed.push({ stage: i + 1, label: a.label });
        return {
          label: a.label,
          critical: a.critical,
          kind: a.kind,
          status: 'missed',
          atSec: null,
          targetSec: a.targetSec,
        };
      }
      const atSec = entered == null ? null : Math.max(0, Math.round((doneAt - entered) / 1000));
      const late = a.targetSec != null && (atSec == null || atSec > a.targetSec);
      const status: ActionStatus = late ? 'late' : 'done';
      counts[status] += 1;
      kinds[a.kind][status] += 1;
      return { label: a.label, critical: a.critical, kind: a.kind, status, atSec, targetSec: a.targetSec };
    });
    return { index: i + 1, cue: stage.cue, actions, points: stage.debrief };
  });

  return {
    title: r.caseSnapshot.title,
    course: r.caseSnapshot.course,
    totalSec,
    stages,
    counts,
    kinds,
    hasTeam,
    questions: r.caseSnapshot.debriefQuestions,
    resources: r.caseSnapshot.resources,
    unreviewed: r.caseSnapshot.templateId !== null && r.caseSnapshot.reviewedAt === null,
    criticalMissed,
  };
}

/** `5:00` / `0:45`: the debrief drops the leading zero that the on-screen clocks keep. */
const clock = (sec: number): string => formatClock(sec * 1000).replace(/^0(?=\d:)/, '');

export function debriefText(d: Debrief, lang: Lang): string {
  const t = (key: Parameters<typeof translate>[1], params?: Parameters<typeof translate>[2]) => translate(lang, key, params);
  const lines: string[] = [d.title, t('lab.debrief.summary', { course: d.course, time: clock(d.totalSec) })];
  if (d.unreviewed) lines.push(t('lab.debrief.unreviewed'));
  lines.push(t('lab.debrief.counts', { ...d.counts }));
  if (d.hasTeam) {
    lines.push(
      t('lab.debrief.split', {
        cDone: d.kinds.clinical.done,
        cLate: d.kinds.clinical.late,
        cMissed: d.kinds.clinical.missed,
        tDone: d.kinds.team.done,
        tLate: d.kinds.team.late,
        tMissed: d.kinds.team.missed,
      }),
    );
  }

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

  if (d.questions.length > 0) {
    lines.push('', t('lab.debrief.questions'));
    for (const q of d.questions) lines.push(t('lab.debrief.point', { point: q }));
  }

  if (d.resources.length > 0) {
    lines.push('', t('lab.debrief.resources'));
    for (const r of d.resources) {
      lines.push(t('lab.debrief.resourceLine', { title: r.title, source: r.source, url: r.url }));
    }
  }

  return lines.join('\n') + '\n';
}
