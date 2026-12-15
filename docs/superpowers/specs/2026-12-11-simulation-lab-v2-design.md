# ResusCode simulation lab: build plan

Dec 11, 2026 · @Mohamed Abdelwahab mansour

Planning only. No code was changed, and nothing was pushed. Read from `drabdo1990/ACLS-assist` at commit 4a11422 (main, Dec 10).

## Where things stand

The repo is now **ResusCode**, and it already has most of the engine this feature needs:

- **Skills lab** (PR #23, merged Dec 10): an instructor console in `src/features/lab`. A case has a course (BLS / ACLS / PALS), a stem, an optional PALS weight and up to 20 stages. Each stage has a cue, a rhythm, vitals, expected actions (critical flag, optional target seconds) and debrief points. The runner times each stage, the debrief lists done, late and missed actions, and cases move between devices as `.json` files.
- **Start simulation** on the idle HUD: learners run the real HUD with the training flag and the SIMULATION banner, so their log never enters statistics.
- **Isolation rules**: the lab may not import a clinical feature or touch the code session, history, outbox or upload. It owns `resuscode.lab.cases.v1` and `resuscode.lab.run.v1`, and `src/architecture.test.ts` enforces this.

So the Instinct page fits as an upgrade to the Skills lab, not as a new feature. The plan below keeps every one of those rules.

## What the Instinct page adds

| Idea from the page | Skills lab today | Plan |
| --- | --- | --- |
| "What to assess" for each track | Nothing | Track guides for BLS, ACLS and PALS inside the lab |
| Running the lab: brief the team on equipment and roles, an observer, three debrief questions | Debrief points per stage only | A prebrief checklist before the clock starts, and debrief questions at the end |
| Teaching videos and guideline links | Nothing | Resource links per track and per case, as text links only |
| Team behaviours: roles, closed-loop communication, CPR pauses | Actions are all one kind | Mark each action as clinical or team, and count them separately |
| Contrasting cases (VF/pVT vs PEA/asystole; respiratory distress then arrest) | The app ships no cases, by your Dec 10 decision | Starter cases, if you agree (question 1 below) |
| Gaps found in the review: bradycardia, tachycardia, post-arrest care, pediatric shock | The rhythm list stops at VF, pVT, PEA, asystole, sinus and other | Add rhythms, and write those four cases |

## Rules the design keeps

- **The instructor's text is the standard.** The app still judges nothing clinically. Any case the app supplies opens as a copy marked **Not reviewed** until the instructor ticks "Reviewed against local protocol". Running an unreviewed case shows a warning, and the debrief says so. This applies only to cases copied from a starter case (`templateId` set and `reviewedAt` null). Instructor-written cases, including upgraded v1 cases, show no chip, warning or debrief note, so v1 output stays byte-identical.
- **Offline first.** Guides and cases are bundled and precached by Workbox. Videos are external pages, so their links open in a new tab and carry a "Needs internet" label.
- **Links, not embeds.** The page itself warns that embedding needs the publisher's permission and never allows download or re-upload. ResusCode's CSP (`public/_headers`, `default-src 'self'`, no `frame-src`) also blocks any embedded player today. Text links with the publisher's name need no CSP change. Embedding is left out of this plan.
- **PHI-free.** No patient or staff names anywhere. "Reviewed" stores a date, not a reviewer's name, in line with `docs/clinical-simulation-protocol.md`.
- **Lab isolation.** Same storage keys, no new imports from clinical features, and no new dependencies.

## Data model: case version 2

In `src/features/lab/domain/case.ts`. Version 1 cases and files still load: `sanitizeCase` accepts both versions and fills the new fields with defaults, so nothing on a device is lost.

```ts
export type LabRhythm =
  | 'VF' | 'pVT' | 'PEA' | 'Asystole' | 'Sinus'
  | 'SinusBrady' | 'AVBlock' | 'SVT' | 'AF' | 'VTPulse' | 'SinusTach'   // new
  | 'Other';

export type ActionKind = 'clinical' | 'team';

export interface LabAction {
  id: string; label: string; critical: boolean; targetSec: number | null;
  kind: ActionKind;            // new; v1 actions become 'clinical'
}

export interface LabResource {
  id: string;
  title: string;               // ≤ 120
  source: string;              // publisher, shown as attribution, ≤ 80
  url: string;                 // https only, ≤ 500, no user:pass
  note: string;                // how to use it, ≤ 300
}

export interface LabCase {
  id: string;
  version: 2;
  title: string; course: Course; stem: string; weightKg: number | null;
  objectives: string[];        // new, ≤ 8
  prebrief: string[];          // new, ≤ 10: equipment, roles, what is simulated
  stages: LabStage[];
  debriefQuestions: string[];  // new, ≤ 10
  resources: LabResource[];    // new, ≤ 10
  templateId: string | null;   // new: which starter case it came from
  reviewedAt: number | null;   // new: null = Not reviewed (only meaningful when templateId is set)
  updatedAt: number;
}
```

URL check (new `domain/links.ts`): parse with `URL`, accept only `https:`, reject usernames, passwords and anything over 500 characters. An imported file with a `javascript:`, `data:` or `http:` link is rejected as invalid. Links render as `<a target="_blank" rel="noopener noreferrer">`.

Export writes the wrapper as `{ format: 'resuscode-lab-case', version: 2 }`. One trade-off: an older copy of the app rejects a v2 file as "wrong format". That seems acceptable for an instructor tool, but the release notes should say so.

The run record does not change. A run saved before the upgrade holds a v1 `caseSnapshot` and must still load through `loadRun` (a test below covers it). The prebrief is a screen shown before `startRun`, so a reload during the prebrief simply shows the checklist again.

## Screens

- **Case list**: course filter (BLS / ACLS / PALS), a "Track guide" button per course, "New from starter case", and a Not reviewed chip on unreviewed cases.
- **Track guide** (new): what to assess, how to run the lab, guideline references and video links for that course. Read-only.
- **Case editor**: new sections for objectives, prebrief items, debrief questions and resources; a clinical/team switch on each action; and the "Reviewed against local protocol" tick.
- **Prebrief** (new): the case's prebrief items as a checklist, with Begin scenario. The run clock starts on Begin.
- **Runner**: unchanged layout. Team actions sit under their own small heading below the clinical ones.
- **Debrief**: counts split into clinical and team, then the existing per-stage list, then the debrief questions, then the case's resource links. A v1 case with no new fields must produce text that is byte-identical to today's `debrief.golden.txt`.

## Track guide content

Rewritten in plain words from the Instinct page. All of it needs your sign-off before it ships.

- **BLS.** On a feedback manikin, record compression quality, pauses and use of the training AED. Assess infant technique separately from child and adult. The 2025 pediatric BLS guideline removed two-finger infant compressions; the two-thumb encircling technique and the heel of one hand are the options.
- **ACLS.** Run two contrasting cases, VF/pVT and PEA/asystole. In the debrief, review the decision to shock or not, pauses in compressions, role assignment and closed-loop communication.
- **PALS.** Start with worsening respiratory distress, then run a separate arrest. Review recognition of deterioration, calling for help, and saying the child's weight and dose units out loud.
- **Running the lab.** Before: orient the team to equipment and roles. During: an observer records specific behaviours. After: ask what the team noticed, why they made each decision, and what they would change next time.

Every guide and starter case cites both the 2025 AHA Guidelines and the Saudi Heart Association (SHA) course. AHA: [Part 6, pediatric BLS](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-basic-life-support), [Part 7, adult BLS](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-basic-life-support-), [Part 8, PALS](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-advanced-life-support), [Part 9, adult ALS](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/adult-advanced-life-support) and [Part 11, post-cardiac arrest care](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/post-cardiac-arrest-care). SHA: the [SHA life support courses page](https://shacpr.org.sa/Course/Index), which lists the SHA BLS, ACLS and PALS provider courses but names no guideline edition. The Instinct page also cites the INACSL Healthcare Simulation Standards (2025); that citation is still unchecked.

### Video links

The in-app list holds the links below, each with its publisher's name. All are free to watch on the publisher's own site, and none is embedded or copied.

| Track | Video | Publisher | Use it for |
| --- | --- | --- | --- |
| BLS | [Adult CPR](https://www.protrainings.com/courses/cpr/adults/videos/adult-cpr-profa) | ProTrainings | Rescuer position and compression quality before the adult station |
| BLS | [Adult AED](https://www.protrainings.com/courses/cpr/adults/videos/adult-aed-profa) | ProTrainings | AED steps and calling "clear" |
| BLS | [Child CPR](https://www.protrainings.com/courses/cpr-first-aid/all-ages/videos/child-cpr-profa) | ProTrainings | One-hand vs two-hand compressions by child size |
| BLS | [Infant CPR](https://app.protrainings.com/training_video/infant-cpr) | ProTrainings | Two-thumb encircling, with the heel of one hand as the alternative |
| ACLS | [Team roles and responsibilities](https://www.protrainings.com/courses/acls/certification/videos/overview-and-team-roles-and-responsibilities) | ProTrainings | Role assignment in the prebrief |
| ACLS | [Effective communication](https://www.protrainings.com/courses/acls/certification/videos/effective-communication) | ProTrainings | Closed-loop communication |
| ACLS | [High-performance CPR](https://www.protrainings.com/courses/acls/certification/videos/high-performance-cpr-2025) | ProTrainings | CPR pauses and compressor switches |
| ACLS | [VF arrest teaching case](https://www.protrainings.com/courses/acls/certification/videos/pulseless-arrest-v-fib-teaching-2025) | ProTrainings | VF/pVT starter case |
| ACLS | [PEA teaching case](https://www.protrainings.com/courses/acls/certification/videos/pulseless-electrical-activity-teaching-2025) | ProTrainings | PEA starter case |
| ACLS | [Bradycardia teaching case](https://www.protrainings.com/courses/acls/certification/videos/bradycardia-teaching-2025) | ProTrainings | Bradycardia starter case |
| ACLS | [Tachycardia teaching case](https://www.protrainings.com/courses/acls/certification/videos/tachycardia-teaching-2025) | ProTrainings | Tachycardia starter case |
| ACLS | [Post-cardiac arrest care](https://www.protrainings.com/courses/acls/certification/videos/post-cardiac-arrest-care) | ProTrainings | First hour after ROSC |
| ACLS | [Megacode teaching](https://www.protrainings.com/courses/acls/certification/videos/megacode-teaching-2025) | ProTrainings | Whole-team run-through |
| ACLS | [Code Blue in the OR](https://www.uab.edu/simulation/news/code-blue-in-the-or-video) | UAB Office of Interprofessional Simulation | Who leads and where people stand in an OR arrest; not for drug timing |
| PALS | [Ill or injured child, systematic approach](https://www.protrainings.com/courses/pals/certification/videos/ill-or-injured-child-systematic-approach) | ProTrainings | Before the respiratory distress case |
| PALS | [Respiratory distress, upper airway](https://www.protrainings.com/courses/pals/certification/videos/what-is-respiratory-distress-upper-airway-pals) | ProTrainings | Respiratory distress case |
| PALS | [Respiratory distress, lower airway](https://www.protrainings.com/courses/pals/certification/videos/what-is-respiratory-distress-lower-airway) | ProTrainings | Respiratory distress case |
| PALS | [What is shock?](https://www.protrainings.com/courses/pals/certification/videos/what-is-shock-pals) | ProTrainings | Hypovolaemic shock case |
| PALS | [Pediatric bradycardia](https://www.protrainings.com/courses/pals/certification/videos/bradycardia-pals) | ProTrainings | Bradycardia before arrest |
| PALS | [Pediatric SVT](https://www.protrainings.com/courses/pals/certification/videos/supraventricular-tachycardia-pals) | ProTrainings | Pediatric tachycardia |
| PALS | [ROSC and post-arrest care](https://www.protrainings.com/courses/pals/certification/videos/rosc-and-post-cardiac-arrest-care) | ProTrainings | After the pediatric arrest case |
| PALS | [PALS Megacode Scenario 1](https://vimeo.com/1099841475) | ACLS Certification Association | A video case to pause and discuss; not a full-team demonstration |

How I checked them, on Dec 11: I opened the Infant CPR, Child CPR, Bradycardia teaching, Megacode teaching, UAB and Vimeo pages one by one. The rest come from the publisher's own ACLS, PALS and CPR course lists, which I opened. ProTrainings is a commercial publisher; most of its pages don't state a guideline year, though many addresses end in 2025. So the instructor reviews each video before it goes into a template.

Left out: ProTrainings' PALS-course "Infant CPR" video, because it teaches two-finger compressions, which the 2025 guidelines removed. The Instinct page's "PALS Megacode Scenario 3" didn't turn up; Scenario 1 from the same publisher is listed instead. The ACLS Certification Association is a commercial online course company, not a guideline body.

## Starter cases

Written at the level of algorithm steps. Doses, energies and intervals come from your local protocol or the app's existing adult and pediatric profiles, never from the case text. The cases ship inside the app as templates, as you decided on Dec 11. Each one opens as an editable copy marked Not reviewed.

| Case | Course | Stages, in short | Team actions to watch |
| --- | --- | --- | --- |
| VF/pVT to ROSC | ACLS | VF → shock → VF → shock + epinephrine → VF → shock + antiarrhythmic, causes → ROSC | Leader named, shock decision said aloud, CPR pause under 10 s |
| PEA to ROSC | ACLS | PEA → epinephrine, no shock, causes → PEA → repeat epinephrine when due → ROSC | Causes reviewed out loud, no shock on PEA |
| Unstable bradycardia | ACLS | Symptomatic bradycardia → atropine → no response → pacing or infusion → expert help | Signs of instability named, pacing pads placed early |
| Tachycardia | ACLS | Narrow regular, stable → vagal then adenosine; then unstable → synchronized cardioversion | Stable vs unstable said aloud, sync mode confirmed before shock |
| First hour after ROSC | ACLS | ROSC → airway and ventilation → MAP and SpO₂ targets → 12-lead ECG → temperature control | Handover with closed-loop checks |
| Hypovolaemic shock | PALS | Tachycardic, cool child → fluid bolus → reassess → second bolus → improving | Weight and dose units said aloud, reassessment after each bolus |
| Respiratory distress to arrest | PALS | Distress → failure → bradycardia → arrest → CPR | Deterioration recognised, help called early |
| Adult and infant BLS | BLS | Unresponsive adult with AED; separate infant station | Compression quality, AED "clear", rescuer switch |

For the post-ROSC case I checked the 2025 AHA Part 11 page today: keep MAP at 65 mm Hg or more, titrate oxygen to SpO₂ 90 to 98%, keep PaCO₂ in the normal range, and for patients who stay unresponsive, keep temperature between 32 and 37.5 °C for at least 36 hours.

The review also noted the page has no anaesthesia crises. A perioperative arrest case (for example, in the OR under general anaesthesia) would suit your work and the app's CodeOR roots; I left it as a later idea.

## Files to add or change

| File | Change |
| --- | --- |
| `src/features/lab/domain/case.ts` | v2 types, v1 upgrade, new limits, rhythms, action kind, resources |
| `src/features/lab/domain/links.ts` (new) | https-only URL check |
| `src/features/lab/domain/caseStore.ts` | Export v2; import v1 and v2; `fromTemplate()` makes a Not reviewed copy |
| `src/features/lab/domain/debrief.ts` | Clinical and team counts, debrief questions, resources, unreviewed note |
| `src/features/lab/content/tracks.ts` (new) | Track guides and reference links as data; strings via i18n keys |
| `src/features/lab/content/starterCases.ts` (new) | Starter cases as `LabCase` data |
| `src/features/lab/TrackGuide.tsx` (new) | Guide screen for one course |
| `src/features/lab/ResourceLinks.tsx` (new) | Link list with publisher and Needs internet label |
| `src/features/lab/Prebrief.tsx` (new) | Checklist before Begin scenario |
| `CaseList.tsx`, `CaseEditor.tsx`, `Runner.tsx`, `DebriefView.tsx`, `LabSheet.tsx` | The screen changes above |
| `src/domain/i18n/en.ts`, `ar.ts` | New keys; Arabic marked `// draft — clinician review required` |
| `README.md`, `DISCLAIMER.md`, `docs/clinical-simulation-protocol.md` | Describe guides, starter cases and the review tick; replace README.md line 88 ("The app ships no scenarios"), and note the change in `docs/superpowers/specs/2026-12-10-skills-lab-architecture-ui-design.md` ("the app ships none") |

No change to `public/_headers`, storage keys, the code store, `goldenEvents.json` or `goldenSbar.txt` in the lab phases. The separate post-ROSC change below edits `goldenSbar.txt` (two adult lines plus the pediatric lines it names).

Tests to add: v1 case and file upgrade; v2 round trip; rejected links (`javascript:`, `data:`, `http:`, credentials, too long); every starter case passes `sanitizeCase` and the limits; v1 debrief text byte-identical to the existing golden; a new v2 debrief golden; `fromTemplate()` always returns `reviewedAt: null`; an upgraded v1 case shows no Not reviewed note; a run saved with a v1 `caseSnapshot` still loads; every new Arabic `lab.*` key carries `// draft — clinician review required`. The architecture and hard-coded-text tests must stay green.

## Phases

One pull request per phase; each ends with `npm run typecheck && npm test && npm run build` green and the clinical golden files unchanged.

1. **Data model v2 and debrief.** Pure code and tests only.
2. **Editor, prebrief and debrief screens.** Checked in the browser at phone size, both themes, English and Arabic.
3. **Track guides and resource links.** Needs your sign-off on the guide text and the video list.
4. **Starter cases.** Only after you approve each case's stages and expected actions.
5. **Docs** and a final browser pass.

## Decisions

Settled on Dec 11:

1. **Starter cases** ship inside the app as templates, each marked Not reviewed until the instructor ticks it.
2. **Rhythms:** add all six: sinus bradycardia, AV block, SVT, AF, VT with a pulse and sinus tachycardia.
3. **Standard:** cite both AHA 2025 and SHA.
4. **Videos:** the list above, chosen from the publishers' own sites, links only.

Still to do before phases 3 and 4: your clinical sign-off on the guide text, the video list and each starter case.

## Adult post-ROSC targets: show both sources

This is a separate change from the lab, and it can ship on its own. On Dec 11 you decided to keep both sets of adult post-ROSC values, each labelled with its own reference.

**Where the current values come from.** The repo's benchmark map (`docs/clinical-benchmark.md`, "Care following resuscitation") gives the source as the SHA ACLS Provider Manual 2024, Chapter 11. SpO₂ 92–98% is Ch. 11 §1, and temperature control 32–37.5 °C for 12–24 h is Ch. 11 §3. The comment in `protocols.ts` cites the same chapter (Algorithm 11.1). I couldn't read the manual itself, so this rests on the repo's own mapping.

| Target | SHA ACLS 2024 (current app) | AHA 2025, Part 11 |
| --- | --- | --- |
| Temperature control if unresponsive | 32–37.5 °C for 12–24 h (Ch. 11 §3) | 32–37.5 °C for at least 36 h (COR 2a) |
| SpO₂ | 92–98% (Ch. 11 §1) | 90–98% |
| MAP | ≥ 65 mm Hg (kept from AHA; the repo notes SHA doesn't state it) | ≥ 65 mm Hg |
| PaCO₂ | 35–45 mm Hg (kept from AHA; the repo notes SHA doesn't state it) | 35–45 mm Hg |

Only the first two rows differ, so only those lines change. Each shows both values with their source in a display-only note under the item, for example: "Temperature control 32–37.5 °C, 12–24 h (SHA ACLS 2024) or at least 36 h (AHA 2025)". The item `text` itself does not change: the log label is built from it (`Post-ROSC: <text>`, `src/domain/checklist.ts`) and ticks are found by exact label match, so rewording it would untick items in a restored session and change the audit trail.

**Files to change**

| File | Change |
| --- | --- |
| `src/domain/content/protocols.ts` | Add an optional display-only `note?: string` to `ChecklistItem`, shown under the item and never logged. The `airway` and `neuro` notes carry the AHA 2025 values with their source; their `text` stays exactly as today. The header comment cites AHA 2025 Part 11 beside SHA. A test pins every bundle `text` to its current value |
| `src/domain/i18n/en.ts` | `sbar.rec.rosc1`, `sbar.rec.rosc3` and `hud.roscBanner.sub` show both values |
| `src/domain/i18n/ar.ts` | The same keys, plus the Arabic bundle items, marked for clinician review |
| `src/testing/goldenSbar.txt` | Lines 61 and 63 only (`sbar.rec.rosc1`, `sbar.rec.rosc3`). Lines 50, 54 and 75 come from the item `text` and stay identical |
| `src/domain/content/adult.golden.test.ts`, `src/domain/sbar.test.ts`, `src/features/code/populationText.test.ts` | Update the expected strings and add a check that each value carries its source |
| `docs/clinical-benchmark.md` | Add an AHA 2025 column to the post-ROSC table |
| `README.md`, `DISCLAIMER.md` | Name AHA 2025 beside SHA ACLS 2024 for post-ROSC care |

The golden SBAR file is frozen, and the repo's rules change it only on your instruction. `CLAUDE.md` tells agents to stop and report if a golden file differs, so the build prompt must quote your Dec 11 decision verbatim as the explicit instruction and name the exact lines that may change (adult 61 and 63, plus the pediatric SBAR lines listed below); the build PR quotes it too.

The ROSC banner is short. Both SpO₂ ranges with sources may not fit on a phone, so the build checks it at 360 px wide and, if needed, the banner says "SpO₂ 90–98% (AHA) / 92–98% (SHA)".

## Pediatric post-ROSC targets: show both sources

You asked on Dec 11 to compare the pediatric bundle the same way. The app's pediatric values trace to the SHA PALS Provider Course, Module 4, Ch. 6 (Tables 4.6.1 and 4.6.3) and Module 1, Table 1.1, as mapped in `docs/clinical-benchmark.md`. As with the adult manual, I couldn't read the course text itself.

| Target | SHA PALS course (current app) | AHA 2025, Part 8 (section, COR) |
| --- | --- | --- |
| SpO₂ | 94–99%, avoid hyperoxia | Wean oxygen to 94–99%; target normoxemia suited to the child (§11.3, COR 2b) |
| CO₂ | Normal CO₂; avoid hypocarbia and hyperventilation | PaCO₂ suited to the child; limit hypercapnia and hypocapnia (§11.3, COR 2b) |
| Blood pressure | Avoid SBP below the 5th centile: < 60 neonate, < 70 infant, < 70 + 2 × age (y) child, < 90 from 10 y | Keep systolic and mean pressure above the 10th percentile for age (§11.2, COR 1); continuous arterial pressure monitoring (COR 1) |
| Temperature | Prevent and treat fever; a hypothermia range may be considered | Continuous central temperature monitoring (COR 1); avoid central temperature above 37.5 °C (COR 1); a 5-day course of TTM is reasonable, either 32–34 °C then 36–37.5 °C, or 36–37.5 °C only (§11.1, COR 2a) |
| Seizures | EEG monitoring and anticonvulsants | Continuous EEG if encephalopathy persists, where available (COR 1); treat clinical seizures (COR 1); treating nonconvulsive status epilepticus with experts is reasonable (COR 2a) (§11.4) |
| Glucose | Treat hypoglycaemia (< 45 mg/dL neonate, < 60 mg/dL child); avoid hyperglycaemia | No post-arrest glucose recommendation in the part I read |
| 12-lead ECG / echo | As indicated (Table 4.6.3) | No post-arrest recommendation in the part I read |

**What differs:** blood pressure and temperature. SpO₂, CO₂ and seizures say the same thing in both, so those lines only gain the AHA 2025 citation.

- **Blood pressure:** AHA 2025 sets the floor higher (10th percentile, for both systolic and mean pressure). The page gives no table or formula for the 10th percentile, so the app can't compute an AHA number yet. The plan shows the SHA thresholds as they are, adds "AHA 2025: keep systolic and mean pressure above the 10th percentile for age" as text, and needs your choice of a 10th-percentile reference before any number goes in.
- **Temperature:** the app's line becomes "Treat fever (SHA PALS); AHA 2025: continuous central temperature, avoid > 37.5 °C, TTM 36–37.5 °C for 5 days (or 32–34 °C first)".

**Files to change:** `src/domain/content/profiles/pediatric.ts` (`PEDIATRIC_POST_ROSC_BUNDLE`: AHA wording goes in the display-only `note`, item `text` unchanged, same reason as the adult bundle; and its header comment), the `pPostRosc.*` and `peds.roscBanner.sub` keys in `en.ts` and `ar.ts`, the pediatric SBAR lines and their tests, and an AHA 2025 column in the pediatric post-arrest table of `docs/clinical-benchmark.md`. The pediatric clinical-review flag stays as it is until you sign off the new wording.

**What I couldn't check:** the AHA Part 8 page is long, and my reader stopped about five-sixths of the way through, in the section after prognostication. The post-arrest sections (§11 and §12) were in the part I read, but a glucose or ECG line further down would not have been.

Sources: [AHA 2025 Part 8, Pediatric Advanced Life Support](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/pediatric-advanced-life-support) (read Dec 11); [AHA 2025 Part 11, Post-Cardiac Arrest Care](https://cpr.heart.org/en/resuscitation-science/cpr-and-ecc-guidelines/post-cardiac-arrest-care) (read Dec 11); SHA ACLS Provider Manual 2024, Ch. 11, as mapped in the repo.
