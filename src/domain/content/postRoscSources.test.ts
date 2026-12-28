import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { POST_ROSC_BUNDLE } from './protocols';
import { EN, type MessageKey } from '../i18n/en';
import { AR } from '../i18n/ar';
import { isChecklistItemOn, checklistOnLabel } from '../checklist';
import { POST_ROSC_PREFIX } from '../eventQueries';

// The log label is `Post-ROSC: <text>` and ticks are found by exact label match, so the item text is
// the audit trail. It must never change when the displayed targets do. Values below are today's text.
const PINNED_TEXT: Record<string, string> = {
  airway: 'Optimise ventilation & oxygenation — ETT if not yet placed; SpO₂ 92–98%; avoid hyperventilation',
  bp: 'Hypotension (SBP < 90): IV fluid up to 2 L, then Dopamine 5–10 mcg/kg/min (or norepinephrine / epinephrine infusion); target MAP ≥ 65',
  ecg: '12-lead ECG — STEMI → Cath Lab; decides ICU vs CCU',
  neuro: 'Unresponsive: temperature control 32–37.5 °C for 12–24 h; seizure control; maintain cerebral perfusion',
  glucose: 'Correct glucose > 10 mmol/L and prevent hypoglycaemia',
  cause: 'Correct electrolytes, hypoxia and acidosis — revisit H’s & T’s',
  vitals: 'Frequent vital signs; report any deterioration immediately',
  icu: 'Transfer stable & transfer-ready to ICU / CCU; complete resuscitation record; debrief',
};

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '../../..', rel), 'utf8');

describe('adult post-ROSC bundle keeps its logged labels', () => {
  it('every item text equals the pinned label', () => {
    expect(POST_ROSC_BUNDLE).toHaveLength(8);
    for (const item of POST_ROSC_BUNDLE) expect(item.text).toBe(PINNED_TEXT[item.id]);
  });

  it('a log written under the old airway label still shows the item as ticked', () => {
    const events = [
      { t: 0, at: 0, category: 'post', label: checklistOnLabel(POST_ROSC_PREFIX, PINNED_TEXT.airway) },
    ] as Parameters<typeof isChecklistItemOn>[0];
    const airway = POST_ROSC_BUNDLE.find((i) => i.id === 'airway')!;
    expect(isChecklistItemOn(events, POST_ROSC_PREFIX, airway.text)).toBe(true);
  });
});

describe('adult post-ROSC notes show both sources', () => {
  const noted = POST_ROSC_BUNDLE.filter((i) => i.note !== undefined);

  it('only the airway and neuro items carry a note', () => {
    expect(noted.map((i) => i.id)).toEqual(['airway', 'neuro']);
  });

  it('each note names both SHA ACLS 2024 and AHA 2025 with a value', () => {
    for (const item of noted) {
      expect(item.note).toContain('SHA ACLS 2024');
      expect(item.note).toContain('AHA 2025');
    }
    expect(noted[0].note).toContain('92–98%');
    expect(noted[0].note).toContain('90–98%');
    expect(noted[1].note).toContain('12–24 h');
    expect(noted[1].note).toContain('36 h');
  });

  it('English note keys equal the note data and Arabic has a translation', () => {
    for (const item of noted) {
      const key = `postRosc.note.${item.id}` as MessageKey;
      expect(EN[key]).toBe(item.note);
      expect(AR[key]).toBeTruthy();
      expect(AR[key]).toContain('AHA 2025');
    }
  });

  it('every new Arabic string carries the clinician-review draft marker', () => {
    const lines = read('src/domain/i18n/ar.ts').split('\n');
    for (const key of ['postRosc.note.airway', 'postRosc.note.neuro', 'sbar.rec.rosc1', 'sbar.rec.rosc3', 'hud.roscBanner.sub']) {
      const i = lines.findIndex((l) => l.includes(`'${key}'`));
      expect(i, key).toBeGreaterThanOrEqual(0);
      // The value may sit on the next line; the marker ends the entry.
      const entry = `${lines[i]}\n${lines[i + 1] ?? ''}`;
      expect(entry, key).toContain('// draft — clinician review required');
    }
  });

  it('the checklist renders the note from the item key prefix', () => {
    expect(read('src/features/causes/Checklist.tsx')).toMatch(/\.note\./);
  });
});

describe('adult post-ROSC wording outside the item text', () => {
  it('the SBAR recommendation lines show both SpO₂ ranges and both temperature durations', () => {
    expect(EN['sbar.rec.rosc1']).toContain('92–98% (SHA ACLS 2024)');
    expect(EN['sbar.rec.rosc1']).toContain('90–98% (AHA 2025)');
    expect(EN['sbar.rec.rosc3']).toContain('12–24 h (SHA ACLS 2024)');
    expect(EN['sbar.rec.rosc3']).toContain('at least 36 h (AHA 2025)');
  });

  it('the banner shows both SpO₂ ranges with their sources', () => {
    expect(EN['hud.roscBanner.sub']).toContain('92–98% (SHA)');
    expect(EN['hud.roscBanner.sub']).toContain('90–98% (AHA)');
  });
});
