/**
 * Skills-lab state. The only module in the lab that touches device storage; it uses the lab's
 * own keys and never the code session, history, outbox or upload.
 */
import { create } from 'zustand';
import type { StoreApi, UseBoundStore } from 'zustand';
import { clockNow } from '../../shared/platform/clock';
import { browserKV, type KV } from '../../shared/platform/kv';
import { newCase, randomId, sanitizeCase, type Course, type LabCase, type MakeId } from './domain/case';
import { fromTemplate, importCaseJson, loadCases, saveCases, type ImportResult } from './domain/caseStore';
import { clearRun, endRun, loadRun, nextStage, prevStage, saveRun, startRun, toggleAction } from './domain/run';
import type { LabRun } from './domain/run';

export type ImportError = Extract<ImportResult, { ok: false }>['error'];

export interface LabState {
  cases: LabCase[];
  run: LabRun | null;
  saveFailed: boolean;
  importError: ImportError | null;
  /** Creates and persists an empty case; returns its id. */
  createCase(course: Course): string;
  createFromTemplate(template: LabCase): string;
  /** Sanitizes first; false (and saveFailed) when invalid or not saved. */
  updateCase(c: LabCase): boolean;
  setReviewed(id: string, on: boolean): boolean;
  duplicateCase(id: string): string | null;
  deleteCase(id: string): void;
  importFile(text: string): boolean;
  start(id: string): void;
  toggle(actionId: string): void;
  next(): void;
  back(): void;
  end(): void;
  closeRun(): void;
}

/** No storage at all (private mode): reads look empty and writes report failure. */
const emptyKV: KV = { get: () => null, set: () => false, remove: () => {} };

const clone = (c: LabCase): LabCase => JSON.parse(JSON.stringify(c)) as LabCase;

export function createLabStore(
  kv: KV,
  now: () => number,
  makeId: MakeId,
): UseBoundStore<StoreApi<LabState>> {
  return create<LabState>((set, get) => {
    const persist = (cases: LabCase[]): boolean => saveCases(kv, cases);

    return {
      cases: loadCases(kv),
      run: loadRun(kv),
      saveFailed: false,
      importError: null,

      createCase: (course) => {
        const c = newCase(course, now(), makeId);
        const next = [c, ...get().cases];
        set({ cases: next, saveFailed: !persist(next) });
        return c.id;
      },

      createFromTemplate: (template) => {
        const c = fromTemplate(template, now(), makeId);
        const next = [c, ...get().cases];
        set({ cases: next, saveFailed: !persist(next) });
        return c.id;
      },

      updateCase: (c) => {
        const clean = sanitizeCase(c);
        if (!clean) {
          set({ saveFailed: true });
          return false;
        }
        const next = get().cases.map((x) => (x.id === clean.id ? clean : x));
        const ok = persist(next);
        set({ cases: next, saveFailed: !ok });
        return ok;
      },

      setReviewed: (id, on) => {
        const current = get().cases;
        if (!current.some((x) => x.id === id)) return false;
        const t = now();
        const next = current.map((x) => (x.id === id ? { ...x, reviewedAt: on ? t : null, updatedAt: t } : x));
        const ok = persist(next);
        set({ cases: ok ? next : current, saveFailed: !ok });
        return ok;
      },

      duplicateCase: (id) => {
        const src = get().cases.find((c) => c.id === id);
        if (!src) return null;
        const copy: LabCase = {
          ...clone(src),
          id: makeId(),
          // Review never copies on template-derived cases so each copy is verified independently.
          reviewedAt: src.templateId !== null ? null : src.reviewedAt,
          updatedAt: now(),
        };
        const next = [copy, ...get().cases];
        set({ cases: next, saveFailed: !persist(next) });
        return copy.id;
      },

      deleteCase: (id) => {
        const next = get().cases.filter((c) => c.id !== id);
        set({ cases: next, saveFailed: !persist(next) });
      },

      importFile: (text) => {
        const r = importCaseJson(text, get().cases, makeId, now());
        if (!r.ok) {
          set({ importError: r.error });
          return false;
        }
        const next = [r.case, ...get().cases];
        const ok = persist(next);
        set({ cases: next, importError: null, saveFailed: !ok });
        return ok;
      },

      start: (id) => {
        const c = get().cases.find((x) => x.id === id);
        if (!c) return;
        const r = startRun(c, now());
        set({ run: r, saveFailed: !saveRun(kv, r) });
      },

      toggle: (actionId) => {
        const r = get().run;
        if (!r) return;
        const next = toggleAction(r, actionId, now());
        if (next === r) return;
        set({ run: next, saveFailed: !saveRun(kv, next) });
      },

      next: () => {
        const r = get().run;
        if (!r) return;
        const next = nextStage(r, now());
        if (next === r) return;
        set({ run: next, saveFailed: !saveRun(kv, next) });
      },

      back: () => {
        const r = get().run;
        if (!r) return;
        const next = prevStage(r);
        if (next === r) return;
        set({ run: next, saveFailed: !saveRun(kv, next) });
      },

      end: () => {
        const r = get().run;
        if (!r) return;
        const next = endRun(r, now());
        if (next === r) return;
        set({ run: next, saveFailed: !saveRun(kv, next) });
      },

      closeRun: () => {
        clearRun(kv);
        set({ run: null });
      },
    };
  });
}

export const useLabStore = createLabStore(browserKV() ?? emptyKV, clockNow, randomId);
