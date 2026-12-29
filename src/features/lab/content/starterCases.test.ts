import { describe, it, expect } from 'vitest';
import { STARTER_CASES } from './starterCases';
import { TRACK_GUIDES } from './tracks';
import { sanitizeCase, LIMITS, type LabCase } from '../domain/case';
import { fromTemplate } from '../domain/caseStore';
import { isUnreviewed } from '../domain/caseView';

/** Every text field of a case, so one guard covers all of them. */
function allText(c: LabCase): string[] {
  return [
    c.title,
    c.stem,
    ...c.objectives,
    ...c.prebrief,
    ...c.debriefQuestions,
    ...c.resources.flatMap((r) => [r.title, r.source, r.note]),
    ...c.stages.flatMap((s) => [
      s.cue,
      s.rhythmText,
      s.vitals.hr,
      s.vitals.bp,
      s.vitals.spo2,
      s.vitals.other,
      ...s.debrief,
      ...s.actions.map((a) => a.label),
    ]),
  ];
}

// Doses, energies, intervals, pressures and saturations come from the instructor's protocol, never from case text.
const DOSE = /\b\d+(\.\d+)?\s?(mg|mcg|µg|ug|mL|ml|J|joules?|units?|mEq)\b|\/kg|mm ?Hg|\d\s?%/i;

describe('starter cases', () => {
  it('ship the VF/pVT and PEA cases', () => {
    expect(STARTER_CASES.map((c) => c.title)).toEqual(expect.arrayContaining(['VF/pVT to ROSC', 'PEA to ROSC']));
  });

  it('ship the ACLS rhythm and post-ROSC cases with the rhythms the spec names', () => {
    const by = (title: string) => STARTER_CASES.find((c) => c.title === title);
    const rhythms = (title: string) => new Set(by(title)?.stages.map((s) => s.rhythm));
    expect(by('Unstable bradycardia')?.course).toBe('ACLS');
    expect(by('Tachycardia')?.course).toBe('ACLS');
    expect(by('First hour after ROSC')?.course).toBe('ACLS');
    expect(rhythms('Unstable bradycardia')).toContain('SinusBrady');
    expect(rhythms('Tachycardia').has('SVT') && rhythms('Tachycardia').has('VTPulse')).toBe(true);
    expect(rhythms('First hour after ROSC')).toContain('Sinus');
  });

  it('the post-ROSC case points to the local protocol or the app checklist, with no targets', () => {
    const c = STARTER_CASES.find((x) => x.title === 'First hour after ROSC')!;
    expect(allText(c).join(' ')).toMatch(/local protocol/i);
    expect(allText(c).join(' ')).toMatch(/post-ROSC checklist/i);
  });

  it('the team actions the spec names are present', () => {
    const text = (title: string) => allText(STARTER_CASES.find((c) => c.title === title)!).join(' | ');
    expect(text('Unstable bradycardia')).toMatch(/signs of instability/i);
    expect(text('Unstable bradycardia')).toMatch(/pacing pads/i);
    expect(text('Tachycardia')).toMatch(/stable or unstable/i);
    expect(text('Tachycardia')).toMatch(/sync mode confirmed/i);
    expect(text('First hour after ROSC')).toMatch(/closed-loop/i);
  });

  it('ship the PALS cases, each with a round example weight', () => {
    const pals = STARTER_CASES.filter((c) => c.course === 'PALS');
    expect(pals.map((c) => c.title)).toEqual(
      expect.arrayContaining(['Hypovolaemic shock', 'Respiratory distress to arrest']),
    );
    for (const c of pals) {
      expect(c.weightKg, c.id).not.toBeNull();
      expect(Number.isInteger(c.weightKg), c.id).toBe(true);
    }
    for (const c of STARTER_CASES.filter((x) => x.course !== 'PALS')) expect(c.weightKg, c.id).toBeNull();
  });

  it('the shock case has weight and dose units said aloud, and a reassessment after each bolus', () => {
    const c = STARTER_CASES.find((x) => x.title === 'Hypovolaemic shock')!;
    const text = allText(c).join(' | ');
    expect(text).toMatch(/weight and dose units said aloud/i);
    expect(text).toMatch(/reassess/i);
    expect(c.stages.flatMap((s) => s.actions).filter((a) => a.kind === 'team' && /reassess/i.test(a.label)).length).toBeGreaterThan(1);
  });

  it('the respiratory case goes from distress through bradycardia to arrest and names early help', () => {
    const c = STARTER_CASES.find((x) => x.title === 'Respiratory distress to arrest')!;
    const rhythms = c.stages.map((s) => s.rhythm);
    expect(rhythms).toContain('SinusBrady');
    expect(rhythms.some((r) => r === 'PEA' || r === 'Asystole')).toBe(true);
    expect(allText(c).join(' | ')).toMatch(/deterioration recognised/i);
    expect(allText(c).join(' | ')).toMatch(/help called early/i);
  });

  it('ship the BLS case with an adult station and a separate infant station', () => {
    const c = STARTER_CASES.find((x) => x.title === 'Adult and infant BLS')!;
    expect(c.course).toBe('BLS');
    expect(c.stages).toHaveLength(2);
    const text = (i: number) => [c.stages[i].cue, ...c.stages[i].actions.map((a) => a.label)].join(' | ');
    expect(text(0)).toMatch(/AED/);
    expect(text(1)).toMatch(/infant/i);
    // 2025 pediatric BLS: two-thumb encircling or the heel of one hand.
    expect(text(1)).toMatch(/two-thumb encircling/i);
    expect(text(1)).toMatch(/heel of one hand/i);
  });

  it('the BLS team actions are compression quality called out, AED clear and rescuer switch', () => {
    const c = STARTER_CASES.find((x) => x.title === 'Adult and infant BLS')!;
    const team = c.stages.flatMap((s) => s.actions).filter((a) => a.kind === 'team').map((a) => a.label).join(' | ');
    expect(team).toMatch(/compression quality called out/i);
    expect(team).toMatch(/"clear"/);
    expect(team).toMatch(/rescuer switch/i);
  });

  it('every case passes sanitizeCase unchanged', () => {
    for (const c of STARTER_CASES) expect(sanitizeCase(c), c.id).toEqual(c);
  });

  it('ids are unique and look like tpl-<slug>', () => {
    const ids = STARTER_CASES.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^tpl-[a-z0-9-]+$/);
  });

  it('a template itself is a v2 case with no review and no template of its own', () => {
    for (const c of STARTER_CASES) {
      expect(c.version, c.id).toBe(2);
      expect(c.reviewedAt, c.id).toBeNull();
      expect(c.templateId, c.id).toBeNull();
    }
  });

  it('a copy is marked Not reviewed and keeps its source id', () => {
    for (const c of STARTER_CASES) {
      const copy = fromTemplate(c, 1, () => 'copy1');
      expect(copy.templateId).toBe(c.id);
      expect(isUnreviewed(copy)).toBe(true);
    }
  });

  it('dose guard: no dose, energy, interval, pressure or saturation in any text field', () => {
    for (const c of STARTER_CASES) for (const t of allText(c)) expect(t, `${c.id}: ${t}`).not.toMatch(DOSE);
  });

  it('the guard itself catches the shapes it is meant to', () => {
    for (const bad of ['1 mg', '0.01 mg/kg', '200 J', '10 mL', '65 mm Hg', '92%', '2 units']) expect(bad).toMatch(DOSE);
    for (const ok of ['Give epinephrine per local protocol', 'Shock', 'Cycle 2']) expect(ok).not.toMatch(DOSE);
  });

  it('every stage has an action, and every case has at least one team action and one critical action', () => {
    for (const c of STARTER_CASES) {
      for (const s of c.stages) expect(s.actions.length, `${c.id}/${s.id}`).toBeGreaterThan(0);
      const actions = c.stages.flatMap((s) => s.actions);
      expect(actions.some((a) => a.kind === 'team'), `${c.id} team`).toBe(true);
      expect(actions.some((a) => a.critical), `${c.id} critical`).toBe(true);
    }
  });

  it('every stage has a cue and at least one debrief point; every case has objectives, prebrief and questions', () => {
    for (const c of STARTER_CASES) {
      for (const s of c.stages) {
        expect(s.cue.trim(), `${c.id}/${s.id} cue`).not.toBe('');
        expect(s.debrief.length, `${c.id}/${s.id} debrief`).toBeGreaterThan(0);
      }
      expect(c.objectives.length, c.id).toBeGreaterThan(0);
      expect(c.prebrief.length, c.id).toBeGreaterThan(0);
      expect(c.debriefQuestions.length, c.id).toBeGreaterThan(0);
    }
  });

  it('resources are the matching track entries, unchanged', () => {
    for (const c of STARTER_CASES) {
      const track = [...TRACK_GUIDES[c.course].references, ...TRACK_GUIDES[c.course].videos];
      expect(c.resources.length, c.id).toBeGreaterThan(0);
      expect(c.resources.length, c.id).toBeLessThanOrEqual(LIMITS.resources);
      for (const r of c.resources) {
        const t = track.find((x) => x.id === r.id);
        expect(t, `${c.id}/${r.id}`).toBeDefined();
        expect({ title: r.title, source: r.source, url: r.url, note: r.note }).toEqual({
          title: t!.title,
          source: t!.source,
          url: t!.url,
          note: t!.note,
        });
      }
    }
  });

  it('PEA says no shock, and no case teaches two-finger infant compressions', () => {
    const pea = STARTER_CASES.find((c) => c.title === 'PEA to ROSC')!;
    expect(allText(pea).join(' ')).toMatch(/no shock/i);
    for (const c of STARTER_CASES) expect(allText(c).join(' '), c.id).not.toMatch(/two[- ]finger/i);
  });
});
