import type { StoreApi } from 'zustand';
import type {
  AirwayType,
  Antiarrhythmic,
  CauseId,
  EventCategory,
  EventI18n,
  MetronomeState,
  PersistedSession,
  PocusId,
  RhythmBranch,
  RhythmLoop,
  Settings,
  WaveformType,
} from '../../../domain/types';
import type { Population, WeightSource } from '../../../domain/content/profiles';

export interface CodeStore extends PersistedSession {
  /** ticker-driven clock value; excluded from persistence */
  now: number;
  /** increments only on meaningful mutations (not on tick) — drives debounced saves */
  rev: number;
  /** true when a previous in-progress session was reloaded from disk */
  restored: boolean;
  /** age (ms) of a restored session that looks like a previous code; null when not stale */
  staleAgeMs: number | null;

  tick: (now: number) => void;
  dismissRestored: () => void;

  startCode: () => void;
  /** Idle only: start already marked as training, so a simulation cannot leak into clinical stats. */
  startSimulation: () => void;
  pauseCode: () => void;
  resumeCode: () => void;
  resetCycle: (rhythm?: RhythmLoop) => void;
  declareRosc: () => void;
  terminateCode: () => void;
  reArrest: () => void;

  logEvent: (category: EventCategory, label: string, detail?: string, i18n?: EventI18n) => void;
  /** Idle only: the Adult / Pediatric toggle. Locked by startCode. */
  setPopulation: (p: Population) => void;
  /** Pediatric weight entry — before the code (no event) or during one (logged). */
  setPediatricWeight: (kg: number, source: WeightSource, ageMonths?: number | null) => void;
  setRhythmBranch: (branch: RhythmBranch) => void;
  administerEpi: () => void;
  deliverShock: (joules: number, perKg?: number | null, waveform?: WaveformType) => void;
  setAntiarrhythmic: (drug: Antiarrhythmic) => void;
  administerAntiarrhythmic: () => void;
  administerAmiodarone: () => void;
  administerLidocaine: () => void;
  administerMagnesium: () => void;
  markAirwayPlaced: (type?: AirwayType) => void;
  toggleCause: (id: CauseId) => void;
  togglePocus: (id: PocusId) => void;
  setWeight: (kg: number) => void;
  setMetronome: (patch: Partial<MetronomeState>) => void;
  setSetting: (patch: Partial<Settings>) => void;
  setTraining: (on: boolean) => void;
  setVoided: (on: boolean) => void;
  undoLastEvent: () => void;
  reset: () => void;
}

export type Slice<T> = (
  set: StoreApi<CodeStore>['setState'],
  get: () => CodeStore,
  apply: (fn: (s: CodeStore) => Partial<CodeStore>) => void,
) => T;
