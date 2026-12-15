/**
 * Instructor-written skills-lab case model.
 *
 * The instructor's text is the standard: the app judges nothing clinically. Everything here is
 * pure and Node-testable — no React, no store, no clinical feature.
 */
import { safeHttpsUrl } from './links';

export type Course = 'BLS' | 'ACLS' | 'PALS';
export type LabRhythm =
  | 'VF'
  | 'pVT'
  | 'PEA'
  | 'Asystole'
  | 'Sinus'
  | 'SinusBrady'
  | 'AVBlock'
  | 'SVT'
  | 'AF'
  | 'VTPulse'
  | 'SinusTach'
  | 'Other';
export type ActionKind = 'clinical' | 'team';

export interface LabAction {
  id: string;
  label: string;
  critical: boolean;
  /** Expected time from stage start, or null when untimed. */
  targetSec: number | null;
  kind: ActionKind;
}

export interface LabResource {
  id: string;
  title: string;
  source: string;
  url: string;
  note: string;
}

export interface LabVitals {
  hr: string;
  bp: string;
  spo2: string;
  other: string;
}

export interface LabStage {
  id: string;
  cue: string;
  rhythm: LabRhythm | null;
  rhythmText: string;
  vitals: LabVitals;
  actions: LabAction[];
  debrief: string[];
}

export interface LabCase {
  id: string;
  version: 2;
  title: string;
  course: Course;
  stem: string;
  /** PALS only; null for BLS/ACLS and when unset. */
  weightKg: number | null;
  objectives: string[];
  prebrief: string[];
  stages: LabStage[];
  debriefQuestions: string[];
  resources: LabResource[];
  /** Which starter case this was copied from; null for instructor cases. */
  templateId: string | null;
  /** null = Not reviewed (meaningful only when templateId is set). */
  reviewedAt: number | null;
  updatedAt: number;
}

/** Hard caps from the spec: a hostile file must not be able to grow the app. */
export const LIMITS = {
  cases: 200,
  stages: 20,
  actions: 15,
  debrief: 10,
  title: 120,
  stem: 2000,
  cue: 1000,
  label: 200,
  vital: 40,
  rhythmText: 60,
  point: 500,
  idLen: 40,
  fileChars: 200_000,
  objectives: 8,
  prebrief: 10,
  debriefQuestions: 10,
  resources: 10,
  listItem: 300,
  resourceTitle: 120,
  resourceSource: 80,
  resourceUrl: 500,
  resourceNote: 300,
} as const;

export type MakeId = () => string;

/** Storage/import ids: URL- and filename-safe, capped length. */
const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
export const COURSES: readonly Course[] = ['BLS', 'ACLS', 'PALS'];
export const LAB_RHYTHMS: readonly LabRhythm[] = [
  'VF',
  'pVT',
  'PEA',
  'Asystole',
  'Sinus',
  'SinusBrady',
  'AVBlock',
  'SVT',
  'AF',
  'VTPulse',
  'SinusTach',
  'Other',
];

/** 12 hex chars; used for new cases/stages/actions when the UI does not inject a test id. */
export const randomId: MakeId = () => {
  const bytes = new Uint8Array(6);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
};

export function emptyStage(makeId: MakeId): LabStage {
  return {
    id: makeId(),
    cue: '',
    rhythm: null,
    rhythmText: '',
    vitals: { hr: '', bp: '', spo2: '', other: '' },
    actions: [],
    debrief: [],
  };
}

export function newCase(course: Course, now: number, makeId: MakeId): LabCase {
  return {
    id: makeId(),
    version: 2,
    title: '',
    course,
    stem: '',
    weightKg: null,
    objectives: [],
    prebrief: [],
    stages: [emptyStage(makeId)],
    debriefQuestions: [],
    resources: [],
    templateId: null,
    reviewedAt: null,
    updatedAt: now,
  };
}

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x);

/** Trimmed string within `max`, or null when the value is not a string or too long. */
const text = (x: unknown, max: number): string | null => {
  if (typeof x !== 'string') return null;
  const t = x.trim();
  return t.length <= max ? t : null;
};

const isId = (x: unknown): x is string => typeof x === 'string' && ID_RE.test(x);
const isActionKind = (x: unknown): x is ActionKind => x === 'clinical' || x === 'team';

function sanitizeAction(x: unknown, version: 1 | 2): LabAction | null {
  if (!isObj(x)) return null;
  const label = text(x.label, LIMITS.label);
  if (!isId(x.id) || label === null || typeof x.critical !== 'boolean') return null;
  const target = x.targetSec;
  if (target !== null && (typeof target !== 'number' || !Number.isInteger(target) || target < 1 || target > 3600)) {
    return null;
  }
  if (version === 2 && !isActionKind(x.kind)) return null;
  const kind: ActionKind = version === 1 ? 'clinical' : (x.kind as ActionKind);
  return { id: x.id, label, critical: x.critical, targetSec: target as number | null, kind };
}

function sanitizeVitals(x: unknown): LabVitals | null {
  if (!isObj(x)) return null;
  const hr = text(x.hr, LIMITS.vital);
  const bp = text(x.bp, LIMITS.vital);
  const spo2 = text(x.spo2, LIMITS.vital);
  const other = text(x.other, LIMITS.vital);
  if (hr === null || bp === null || spo2 === null || other === null) return null;
  return { hr, bp, spo2, other };
}

function sanitizeStage(x: unknown, version: 1 | 2): LabStage | null {
  if (!isObj(x)) return null;
  const cue = text(x.cue, LIMITS.cue);
  const rhythmText = text(x.rhythmText, LIMITS.rhythmText);
  const vitals = sanitizeVitals(x.vitals);
  if (!isId(x.id) || cue === null || rhythmText === null || vitals === null) return null;

  let rhythm: LabRhythm | null;
  if (x.rhythm === null) rhythm = null;
  else if (typeof x.rhythm === 'string' && (LAB_RHYTHMS as readonly string[]).includes(x.rhythm)) rhythm = x.rhythm as LabRhythm;
  else return null;

  if (!Array.isArray(x.actions) || x.actions.length > LIMITS.actions) return null;
  const actions: LabAction[] = [];
  for (const raw of x.actions) {
    const a = sanitizeAction(raw, version);
    if (!a) return null;
    actions.push(a);
  }

  if (!Array.isArray(x.debrief) || x.debrief.length > LIMITS.debrief) return null;
  const debrief: string[] = [];
  for (const raw of x.debrief) {
    const point = text(raw, LIMITS.point);
    if (point === null) return null;
    debrief.push(point);
  }

  return { id: x.id, cue, rhythm, rhythmText, vitals, actions, debrief };
}

function sanitizeList(x: unknown, maxCount: number, itemMax: number): string[] | null {
  if (!Array.isArray(x) || x.length > maxCount) return null;
  const out: string[] = [];
  for (const raw of x) {
    const item = text(raw, itemMax);
    if (item === null) return null;
    out.push(item);
  }
  return out;
}

function sanitizeResource(x: unknown): LabResource | null {
  if (!isObj(x)) return null;
  const title = text(x.title, LIMITS.resourceTitle);
  const source = text(x.source, LIMITS.resourceSource);
  const url = safeHttpsUrl(x.url);
  const note = text(x.note, LIMITS.resourceNote);
  if (!isId(x.id) || title === null || source === null || url === null || note === null) return null;
  return { id: x.id, title, source, url, note };
}

/** PALS-only weight: finite 0.5–150 kg, anything else collapses to null (never rejects). */
function sanitizeWeight(course: Course, raw: unknown): number | null {
  if (course !== 'PALS') return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0.5 || raw > 150) return null;
  return raw;
}

/**
 * Strict: returns null on any wrong type, out-of-range number or over-limit length/count.
 * Trims strings. Action ids must be unique across the whole case; resource ids unique.
 * Version 1 upgrades to version 2 with empty new fields and clinical actions.
 */
export function sanitizeCase(x: unknown): LabCase | null {
  if (!isObj(x)) return null;
  const version = x.version;
  if (version !== 1 && version !== 2) return null;
  if (x.course !== 'BLS' && x.course !== 'ACLS' && x.course !== 'PALS') return null;
  const course: Course = x.course;
  if (typeof x.updatedAt !== 'number' || !Number.isFinite(x.updatedAt)) return null;

  const title = text(x.title, LIMITS.title);
  const stem = text(x.stem, LIMITS.stem);
  if (!isId(x.id) || title === null || stem === null) return null;

  if (!Array.isArray(x.stages) || x.stages.length < 1 || x.stages.length > LIMITS.stages) return null;
  const stages: LabStage[] = [];
  const actionIds = new Set<string>();
  for (const raw of x.stages) {
    const stage = sanitizeStage(raw, version);
    if (!stage) return null;
    for (const a of stage.actions) {
      if (actionIds.has(a.id)) return null;
      actionIds.add(a.id);
    }
    stages.push(stage);
  }

  const base = {
    id: x.id,
    version: 2 as const,
    title,
    course,
    stem,
    weightKg: sanitizeWeight(course, x.weightKg),
    stages,
    updatedAt: x.updatedAt,
  };

  if (version === 1) {
    return {
      ...base,
      objectives: [],
      prebrief: [],
      debriefQuestions: [],
      resources: [],
      templateId: null,
      reviewedAt: null,
    };
  }

  const objectives = sanitizeList(x.objectives, LIMITS.objectives, LIMITS.listItem);
  const prebrief = sanitizeList(x.prebrief, LIMITS.prebrief, LIMITS.listItem);
  const debriefQuestions = sanitizeList(x.debriefQuestions, LIMITS.debriefQuestions, LIMITS.listItem);
  if (objectives === null || prebrief === null || debriefQuestions === null) return null;

  if (!Array.isArray(x.resources) || x.resources.length > LIMITS.resources) return null;
  const resources: LabResource[] = [];
  const resourceIds = new Set<string>();
  for (const raw of x.resources) {
    const r = sanitizeResource(raw);
    if (!r || resourceIds.has(r.id)) return null;
    resourceIds.add(r.id);
    resources.push(r);
  }

  let templateId: string | null;
  if (x.templateId === null) templateId = null;
  else if (isId(x.templateId)) templateId = x.templateId;
  else return null;

  let reviewedAt: number | null;
  if (x.reviewedAt === null) reviewedAt = null;
  else if (typeof x.reviewedAt === 'number' && Number.isFinite(x.reviewedAt)) reviewedAt = x.reviewedAt;
  else return null;

  return {
    ...base,
    objectives,
    prebrief,
    debriefQuestions,
    resources,
    templateId,
    reviewedAt,
  };
}
