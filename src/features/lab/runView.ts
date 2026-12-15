/** View model for the runner: everything the screen needs, derived purely from a run. */
import type { ActionKind } from './domain/case';
import type { LabRun } from './domain/run';

export interface RunViewAction {
  id: string;
  label: string;
  critical: boolean;
  kind: ActionKind;
  /** Seconds from stage entry when ticked; null while un-ticked. */
  doneSec: number | null;
}

export interface RunView {
  /** 1-based. */
  stageNo: number;
  stageCount: number;
  elapsedSec: number;
  actions: RunViewAction[];
  canBack: boolean;
  canNext: boolean;
}

export function runView(r: LabRun, now: number): RunView {
  const stageCount = r.caseSnapshot.stages.length;
  const stage = r.caseSnapshot.stages[r.stageIndex];
  const entered = r.stageEnteredAt[r.stageIndex] ?? null;
  const elapsedSec = Math.max(0, Math.floor(((r.endedAt ?? now) - r.startedAt) / 1000));

  return {
    stageNo: r.stageIndex + 1,
    stageCount,
    elapsedSec,
    actions: stage.actions.map((a) => {
      const doneAt = r.done[a.id];
      const doneSec = doneAt == null || entered == null ? null : Math.max(0, Math.round((doneAt - entered) / 1000));
      return { id: a.id, label: a.label, critical: a.critical, kind: a.kind, doneSec };
    }),
    canBack: r.stageIndex > 0,
    canNext: r.stageIndex < stageCount - 1,
  };
}
