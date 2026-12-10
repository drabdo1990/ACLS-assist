import type { StoreApi } from 'zustand';
import type { PersistedSession } from '../../../domain/types';
import { canWriteSession } from '../../../shared/platform/tabLock';
import { createDebouncedWriter } from '../persistence';
import type { CodeStore } from './types';

function toPersisted(s: CodeStore): PersistedSession {
  return {
    version: 4,
    population: s.population,
    status: s.status,
    startedAt: s.startedAt,
    pausedAt: s.pausedAt,
    pausedAccumMs: s.pausedAccumMs,
    endedAt: s.endedAt,
    roscAccumMs: s.roscAccumMs,
    training: s.training,
    voided: s.voided,
    cycleStartedAt: s.cycleStartedAt,
    cyclePausedAccumMs: s.cyclePausedAccumMs,
    cycleIndex: s.cycleIndex,
    events: s.events,
    shocks: s.shocks,
    epi: s.epi,
    amio: s.amio,
    lido: s.lido,
    rhythmBranch: s.rhythmBranch,
    antiarrhythmic: s.antiarrhythmic,
    airwayPlaced: s.airwayPlaced,
    airwayType: s.airwayType,
    causes: s.causes,
    pocus: s.pocus,
    metronome: s.metronome,
    weightKg: s.weightKg,
    weightSource: s.weightSource,
    ageMonths: s.ageMonths,
    settings: s.settings,
    savedAt: Date.now(),
  };
}

/**
 * Auto-save wiring: persist only when the revision changes (i.e. a real mutation), never on tick,
 * and flush on pagehide / hidden so a killed tab keeps the session.
 */
export function startAutosave(store: Pick<StoreApi<CodeStore>, 'getState' | 'subscribe'>): void {
  const writer = createDebouncedWriter(400);
  let lastRev = store.getState().rev;

  store.subscribe((state) => {
    if (state.rev === lastRev) return;
    lastRev = state.rev;
    if (!canWriteSession()) return;
    writer.save(toPersisted(state));
  });

  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', () => writer.flush());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') writer.flush();
    });
  }
}
