/**
 * Population device preference — remembers the last Adult / Pediatric choice for the idle toggle.
 * Lives outside the session (and outside the prefs blob) under its own key.
 *
 * Kept in features/code so the code store never has to import the records feature.
 */

import type { KV } from '../../shared/platform/kv';

export const POPULATION_KEY = 'resuscode.population';
export type StoredPopulation = 'adult' | 'pediatric';

export function readStoredPopulation(kv: KV | null): StoredPopulation {
  try {
    return kv?.get(POPULATION_KEY) === 'pediatric' ? 'pediatric' : 'adult';
  } catch {
    return 'adult';
  }
}

export function savePopulation(kv: KV | null, population: StoredPopulation): boolean {
  try {
    return kv?.set(POPULATION_KEY, population) === true;
  } catch {
    return false;
  }
}
