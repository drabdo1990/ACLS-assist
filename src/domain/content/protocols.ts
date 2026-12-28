/**
 * Post-ROSC care bundle. Kept as data (not JSX) so clinical content is reviewable in
 * isolation and can evolve without touching the UI layer.
 *
 * Benchmark: SHA ACLS Provider Manual 2024, Chapter 11 "Care Following Resuscitation"
 * (Algorithm 11.1). Where the 2025 AHA Guidelines Part 11 (post-cardiac arrest care) differ, the
 * difference is shown in `note`, with both sources named.
 *
 * `text` is the logged label (`Post-ROSC: <text>`): ticks are found by exact match, so never reword it.
 * `note` is display-only and is never logged.
 */

export type PostRoscId = 'airway' | 'bp' | 'ecg' | 'neuro' | 'glucose' | 'cause' | 'vitals' | 'icu';

export interface ChecklistItem<Id extends string = string> {
  id: Id;
  text: string;
  /** emphasis renders in bold / brighter ink — reserved for time-critical acts */
  critical?: boolean;
  /** display-only second source shown under the item; never part of the logged label */
  note?: string;
}

export const POST_ROSC_BUNDLE: ChecklistItem<PostRoscId>[] = [
  {
    id: 'airway',
    text: 'Optimise ventilation & oxygenation — ETT if not yet placed; SpO₂ 92–98%; avoid hyperventilation',
    critical: true,
    note: 'SpO₂ 92–98% (SHA ACLS 2024) · 90–98% (AHA 2025)',
  },
  {
    id: 'bp',
    text: 'Hypotension (SBP < 90): IV fluid up to 2 L, then Dopamine 5–10 mcg/kg/min (or norepinephrine / epinephrine infusion); target MAP ≥ 65',
    critical: true,
  },
  { id: 'ecg', text: '12-lead ECG — STEMI → Cath Lab; decides ICU vs CCU', critical: true },
  {
    id: 'neuro',
    text: 'Unresponsive: temperature control 32–37.5 °C for 12–24 h; seizure control; maintain cerebral perfusion',
    note: 'Temperature control 32–37.5 °C for 12–24 h (SHA ACLS 2024) · at least 36 h (AHA 2025)',
  },
  { id: 'glucose', text: 'Correct glucose > 10 mmol/L and prevent hypoglycaemia' },
  { id: 'cause', text: 'Correct electrolytes, hypoxia and acidosis — revisit H’s & T’s' },
  { id: 'vitals', text: 'Frequent vital signs; report any deterioration immediately' },
  { id: 'icu', text: 'Transfer stable & transfer-ready to ICU / CCU; complete resuscitation record; debrief' },
];
