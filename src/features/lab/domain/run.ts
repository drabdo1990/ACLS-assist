/**
 * Skills-lab run state: pure steps over an immutable run snapshot, plus its own storage key.
 * Nothing here touches the code session, timers, history or upload.
 */
import type { KV } from '../../../shared/platform/kv';
import { sanitizeCase, type LabCase } from './case';

export interface LabRun {
  /** Frozen copy: editing the case mid-run changes nothing. */
  caseSnapshot: LabCase;
  startedAt: number;
  stageIndex: number;
  /** First time each stage was entered; null when never entered. */
  stageEnteredAt: Array<number | null>;
  /** actionId -> epoch ms when ticked. */
  done: Record<string, number>;
  endedAt: number | null;
}

export const RUN_KEY = 'resuscode.lab.run.v1';

export function startRun(c: LabCase, now: number): LabRun {
  return {
    // Deep copy so later edits to the case cannot rewrite the audit of what was run.
    caseSnapshot: JSON.parse(JSON.stringify(c)) as LabCase,
    startedAt: now,
    stageIndex: 0,
    stageEnteredAt: c.stages.map((_, i) => (i === 0 ? now : null)),
    done: {},
    endedAt: null,
  };
}

/** Only the current stage's actions can be ticked; an ended run is frozen. */
export function toggleAction(r: LabRun, actionId: string, now: number): LabRun {
  if (r.endedAt !== null) return r;
  const stage = r.caseSnapshot.stages[r.stageIndex];
  if (!stage.actions.some((a) => a.id === actionId)) return r;
  const done = { ...r.done };
  if (done[actionId] != null) delete done[actionId];
  else done[actionId] = now;
  return { ...r, done };
}

export function nextStage(r: LabRun, now: number): LabRun {
  if (r.endedAt !== null || r.stageIndex >= r.caseSnapshot.stages.length - 1) return r;
  const stageIndex = r.stageIndex + 1;
  // Remember the first entry only: going back and forward must not restart the stage clock.
  const stageEnteredAt = r.stageEnteredAt.map((t, i) => (i === stageIndex ? (t ?? now) : t));
  return { ...r, stageIndex, stageEnteredAt };
}

export function prevStage(r: LabRun): LabRun {
  if (r.endedAt !== null || r.stageIndex === 0) return r;
  return { ...r, stageIndex: r.stageIndex - 1 };
}

export function endRun(r: LabRun, now: number): LabRun {
  if (r.endedAt !== null) return r;
  return { ...r, endedAt: now };
}

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function sanitizeRun(x: unknown): LabRun | null {
  if (!isObj(x)) return null;
  const caseSnapshot = sanitizeCase(x.caseSnapshot);
  if (!caseSnapshot) return null;
  if (!isNum(x.startedAt)) return null;
  if (x.endedAt !== null && !isNum(x.endedAt)) return null;
  if (
    typeof x.stageIndex !== 'number' ||
    !Number.isInteger(x.stageIndex) ||
    x.stageIndex < 0 ||
    x.stageIndex >= caseSnapshot.stages.length
  ) {
    return null;
  }
  if (!Array.isArray(x.stageEnteredAt) || x.stageEnteredAt.length !== caseSnapshot.stages.length) return null;
  const entered: Array<number | null> = [];
  for (const t of x.stageEnteredAt) {
    if (t === null) entered.push(null);
    else if (isNum(t)) entered.push(t);
    else return null;
  }
  if (!isObj(x.done)) return null;
  const actionIds = new Set(caseSnapshot.stages.flatMap((s) => s.actions.map((a) => a.id)));
  const done: Record<string, number> = {};
  for (const [id, at] of Object.entries(x.done)) {
    if (!actionIds.has(id)) continue;
    if (!isNum(at)) return null;
    done[id] = at;
  }
  return {
    caseSnapshot,
    startedAt: x.startedAt,
    stageIndex: x.stageIndex,
    stageEnteredAt: entered,
    done,
    endedAt: x.endedAt as number | null,
  };
}

/** Sanitized read; a corrupt run is dropped (key removed) so the lab reopens cleanly. */
export function loadRun(kv: KV): LabRun | null {
  let raw: string | null;
  try {
    raw = kv.get(RUN_KEY);
  } catch {
    return null;
  }
  if (raw == null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    removeRun(kv);
    return null;
  }
  const run = sanitizeRun(parsed);
  if (!run) {
    removeRun(kv);
    return null;
  }
  return run;
}

export function saveRun(kv: KV, r: LabRun): boolean {
  try {
    return kv.set(RUN_KEY, JSON.stringify(r));
  } catch {
    return false;
  }
}

export function clearRun(kv: KV): void {
  removeRun(kv);
}

function removeRun(kv: KV): void {
  try {
    kv.remove(RUN_KEY);
  } catch {
    /* best effort: an unreadable run is ignored either way */
  }
}
