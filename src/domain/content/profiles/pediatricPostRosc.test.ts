import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { PEDIATRIC_POST_ROSC_BUNDLE } from './pediatric';
import { EN, type MessageKey } from '../../i18n/en';
import { AR } from '../../i18n/ar';

// The log label is built from `text`, and ticks match it exactly, so it must never change when the
// displayed sources do. Values below are today's text.
const PINNED_TEXT: Record<string, string> = {
  spo2: 'SpO₂ 94–99% — avoid hyperoxia',
  co2: 'Normal CO₂ — check capnography / blood gas',
  bp: 'Avoid hypotension — SBP < 60 neonate, < 70 infant, < 70 + 2 × age (yr) child, < 90 adolescent — fluids or vasoactives per local protocol',
  temp: 'Treat fever; temperature control per local protocol',
  glucose: 'Check glucose and correct it',
  ecg: '12-lead ECG / echo as indicated',
  seizure: 'Monitor and treat seizures',
  picu: 'Transfer to PICU; complete the record; team debrief',
};

const read = (rel: string) => fs.readFileSync(path.resolve(__dirname, '../../../..', rel), 'utf8');
const noted = PEDIATRIC_POST_ROSC_BUNDLE.filter((i) => i.note !== undefined);

describe('pediatric post-ROSC bundle keeps its logged labels', () => {
  it('all eight item texts equal the pinned label', () => {
    expect(PEDIATRIC_POST_ROSC_BUNDLE).toHaveLength(8);
    for (const item of PEDIATRIC_POST_ROSC_BUNDLE) expect(item.text).toBe(PINNED_TEXT[item.id]);
  });
});

describe('pediatric post-ROSC notes cite AHA 2025 Part 8', () => {
  it('spo2, co2, bp, temp and seizure carry a note; glucose, ecg and picu do not', () => {
    expect(noted.map((i) => i.id)).toEqual(['spo2', 'co2', 'bp', 'temp', 'seizure']);
  });

  it('every note names AHA 2025 Part 8', () => {
    for (const item of noted) expect(item.note).toContain('AHA 2025 Part 8');
  });

  it('the blood pressure note gives no number: the SHA thresholds stay in the item text', () => {
    const bp = noted.find((i) => i.id === 'bp')!;
    expect(bp.note).toContain('10th percentile');
    // Besides the citation and the words "10th percentile", no digit, mmHg value, formula or comparison.
    expect(bp.note!.replace('AHA 2025 Part 8', '').replace('10th percentile', '')).not.toMatch(/[0-9<>≥≤×]|mm ?Hg/);
  });

  it('the temperature note carries the AHA values with their source', () => {
    const temp = noted.find((i) => i.id === 'temp')!;
    expect(temp.note).toContain('37.5 °C');
    expect(temp.note).toContain('5 days');
  });

  it('English note keys equal the note data and Arabic has a translation', () => {
    for (const item of noted) {
      const key = `pPostRosc.note.${item.id}` as MessageKey;
      expect(EN[key]).toBe(item.note);
      expect(AR[key]).toBeTruthy();
      expect(AR[key]).toContain('AHA 2025');
    }
  });

  it('every new Arabic note carries the clinician-review draft marker', () => {
    const lines = read('src/domain/i18n/ar.ts').split('\n');
    for (const item of noted) {
      const i = lines.findIndex((l) => l.includes(`'pPostRosc.note.${item.id}'`));
      expect(i, item.id).toBeGreaterThanOrEqual(0);
      const entry = `${lines[i]}\n${lines[i + 1] ?? ''}`;
      expect(entry, item.id).toContain('// draft — clinician review required');
    }
  });

  it('the pediatric banner and SBAR lines are unchanged: the SHA text gives no value that AHA contradicts', () => {
    expect(EN['peds.roscBanner.sub']).toBe('SpO₂ 94–99% · avoid low SBP for age — open checklist');
    expect(EN['sbar.peds.rec.rosc1']).toBe('- SpO₂ 94–99% — avoid hyperoxia; normal CO₂.');
  });
});
