import type { CodeEvent, EventCategory, EventI18n } from '../../../domain/types';
import type { WeightSource } from '../../../domain/content/profiles';
import { keyed } from '../../../domain/i18n/enText';
import type { KeyedEvent } from '../../../domain/i18n/enText';
import type { MessageKey } from '../../../domain/i18n/en';

let idCounter = 0;
export function uid(): string {
  idCounter += 1;
  return `${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function mkEvent(
  category: EventCategory,
  label: string,
  detail: string | undefined,
  at: number,
  t: number,
  i18n?: EventI18n,
): CodeEvent {
  const e: CodeEvent = { id: uid(), at, t, category, label, detail };
  if (i18n?.key) e.key = i18n.key;
  if (i18n?.params) e.params = i18n.params;
  if (i18n?.detailKey) e.detailKey = i18n.detailKey;
  if (i18n?.detailParams) e.detailParams = i18n.detailParams;
  return e;
}

/** Age wording: months under 1 year, otherwise fractional years ("age 2.5 y"). */
export function ageEventParams(ageMonths: number): { key: 'estimatedMonths' | 'estimated'; params: Record<string, number> } {
  if (ageMonths < 12) return { key: 'estimatedMonths', params: { months: ageMonths } };
  return { key: 'estimated', params: { years: Math.round((ageMonths / 12) * 10) / 10 } };
}

/** The pediatric weight event label for a set/corrected weight (canonical English + key). */
export function weightEvent(corrected: boolean, kg: number, source: WeightSource, ageMonths: number | null): KeyedEvent {
  if (source === 'measured') {
    return keyed(corrected ? 'ev.weight.corrected.measured' : 'ev.weight.set.measured', { kg });
  }
  const age = ageEventParams(ageMonths ?? 0);
  const base = corrected ? 'ev.weight.corrected.' : 'ev.weight.set.';
  return keyed((`${base}${age.key}`) as MessageKey, { kg, ...age.params });
}

/** The population event logged as the first event of a pediatric code (null for adult). */
export function populationStartEvent(
  weightKg: number | null,
  weightSource: WeightSource,
  ageMonths: number | null,
): KeyedEvent | null {
  if (weightKg == null) return keyed('ev.pedsStart.noWeight');
  if (weightSource === 'estimated') {
    const age = ageEventParams(ageMonths ?? 0);
    return keyed((`ev.pedsStart.${age.key}`) as MessageKey, { kg: weightKg, ...age.params });
  }
  return keyed('ev.pedsStart.measured', { kg: weightKg });
}

/**
 * Length of the open CPR pause at `at`, never negative: a backward wall-clock step larger than
 * the pause would otherwise drive the accumulators below zero, which `sanitizeSession` rejects
 * (quarantining the live code at the next boot).
 */
export function pauseDelta(pausedAt: number | null, at: number): number {
  return pausedAt != null ? Math.max(0, at - pausedAt) : 0;
}

/** A repeat of the same dose/shock this soon is a gloved double-tap, not a second administration. */
export const REPEAT_TAP_MS = 1500;
export function isRepeatTap(lastAt: number | undefined, at: number): boolean {
  // A negative gap (clock stepped back) is not a repeat.
  return lastAt != null && at - lastAt >= 0 && at - lastAt < REPEAT_TAP_MS;
}
