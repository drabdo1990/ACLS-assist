import { create } from 'zustand';
import type { PersistedSession } from '../../../domain/types';
import { clockNow } from '../../../shared/platform/clock';
import { browserKV } from '../../../shared/platform/kv';
import { emptySession, isStaleSession, loadPersisted } from '../persistence';
import { readStoredPopulation } from '../population';
import { startAutosave } from './autosave';
import { createDocumentationSlice } from './documentation';
import { createInterventionsSlice } from './interventions';
import { createLifecycleSlice } from './lifecycle';
import { createPreferencesSlice } from './preferences';
import { createUndoSlice } from './undo';
import type { CodeStore } from './types';

const persisted = loadPersisted();
// No saved session: start in the device's last Adult/Pediatric choice (pediatric has no default weight).
const bootSession: PersistedSession =
  persisted ??
  (readStoredPopulation(browserKV()) === 'pediatric'
    ? { ...emptySession(), population: 'pediatric', weightKg: null }
    : emptySession());
const wasRestored = persisted != null && (persisted.status !== 'idle' || persisted.events.length > 0);
const bootStaleAgeMs =
  persisted != null && wasRestored && isStaleSession(persisted, Date.now()) ? Date.now() - persisted.savedAt : null;

export const useCodeStore = create<CodeStore>((set, get) => {
  /** Merge a mutation, bumping the persistence revision. */
  const apply = (fn: (s: CodeStore) => Partial<CodeStore>) => {
    set((s) => ({ ...fn(s), rev: s.rev + 1 }));
  };

  return {
    ...bootSession,
    now: clockNow(),
    rev: 0,
    restored: wasRestored,
    staleAgeMs: bootStaleAgeMs,
    ...createLifecycleSlice(set, get, apply),
    ...createInterventionsSlice(set, get, apply),
    ...createDocumentationSlice(set, get, apply),
    ...createUndoSlice(set, get, apply),
    ...createPreferencesSlice(set, get, apply),
  };
});

startAutosave(useCodeStore);

export { isUndoable } from './undo';
export { canResetSession, totalEpiMg } from './lifecycle';
export { canDocumentCode } from './documentation';
export type { CodeStore } from './types';
