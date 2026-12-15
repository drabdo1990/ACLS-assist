# Simulation Lab v2 + Post-ROSC Sources — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Upgrade the Skills lab (case model v2: team actions, prebrief, debrief questions, resource links, Not-reviewed starter cases, track guides, six new rhythms) and, as a separate change, show both SHA and AHA 2025 post-ROSC targets with their sources.

**Architecture:** Everything lab-side stays in `src/features/lab` behind the existing lab isolation rules. The case model gains a `version: 2` shape that still reads v1 data. Content (guides, starter cases) is bundled data. The post-ROSC change is display-only for checklist items: logged labels never change.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind v4 tokens, zustand, vitest (node, `.test.ts` only).

**Spec:** `docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md` (the approved build plan, with the Dec 15 fixes). Read it first; this plan only adds structure, interfaces, tests and gates.

## How this plan is run (orchestration)

- **Roles.** The user runs each task's **Agent prompt** in a separate agent. The orchestrator (this session) verifies every task with the `verify` skill, then passes it or returns a numbered fix list. The orchestrator pushes and opens one PR per phase only when the user says so.
- **Branches** (one per phase, cut from `main` after the previous phase merges):
  P1 `lab/p1-case-v2` · P2 `lab/p2-screens` · P3 `clinical/p3-post-rosc-sources` · P4 `lab/p4-guides` · P5 `lab/p5-starter-cases` · P6 `lab/p6-docs`.
- **Agents commit, never push.** One commit per task. No force-push, rebase or `--no-verify`. No attribution lines in commit messages.
- **Order:** strictly in order within a phase. P3 is independent of the lab and may run while P4/P5 wait for clinical sign-off.
- **Clinical gates** (the orchestrator blocks the PR until the user says so in chat): P3 wording; P4 guide text and video list; P5 each starter case's stages and actions.

### Verify gate (orchestrator, after every task)

1. `git branch --show-current`, `git log -1 --stat`: right branch, only the files the task lists.
2. `npm run typecheck`, `npm test`, `npm run build` — report failures verbatim.
3. Golden files: `git diff main -- src/testing/goldenEvents.json src/testing/goldenSbar.txt src/features/lab/domain/debrief.golden.txt` is empty, **except** the lines P3 names.
4. The task's **Acceptance** list item by item.
5. UI tasks: dev server at 375×812, dark and light, English and Arabic; no console errors.
6. Verdict PASS or a numbered fix list.

## Global Constraints

- No new dependencies. No patient or staff identifiers anywhere.
- `src/features/lab` imports only `shared/platform`, `shared/ui` and `domain`; never a clinical feature; never the code session, history, outbox or upload. Storage keys stay `resuscode.lab.cases.v1` and `resuscode.lab.run.v1`.
- Every user-visible string has keys in both `src/domain/i18n/en.ts` and `ar.ts`; Arabic clinical strings carry `// draft — clinician review required`. Instructor text is stored as typed and rendered with `dir="auto"`.
- Tokens and kit only: no raw hex/rgba (`noRawColors.test.ts`); action targets ≥ 64 px; both themes; RTL (`rtlClasses.test.ts`).
- English event labels never change. `goldenEvents.json` and `goldenSbar.txt` stay byte-identical except where P3 says. `admin/apps-script/Code.gs` is generated; never touch it.
- Doses, energies and intervals never appear in starter case text; they come from the local protocol or the app's profiles.
- Comments explain only the why. Tests sit next to their source as `*.test.ts`.

## Review Focus

1. **Hostile v2 file:** `javascript:`, `data:`, `http:` link, credentials in a URL, a 600-char URL, 11 resources, a bad `kind` → rejected as invalid; nothing saved; existing cases untouched. (Task 1.1, 1.2)
2. **Old data after the upgrade:** a stored v1 case, a v1 `.json` file and a v1 run saved mid-way all still load and run; a v1 debrief is byte-identical to today's golden. (Tasks 1.1–1.3)
3. **Reload during the prebrief:** shows the checklist again and starts no run; reload mid-run is unchanged. (Task 2.2)
4. **Starter cases:** every copy opens Not reviewed; duplicating a template copy resets the review; no case text contains a dose. (Tasks 1.2, 5.x)
5. **Restored code after the post-ROSC change:** items ticked under today's labels are still ticked after the update; log labels unchanged. (Task 3.1)

---

## Task 0 (orchestrator): commit spec and plan

- [ ] Branch `lab/p1-case-v2` from `main`; commit `docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md` and this plan with the user's OK: `docs: simulation lab v2 spec and implementation plan`.

---

## Phase 1 — Case model v2 (pure code, no screens)

### Task 1.1: v2 types, link check, sanitizer

**Files:** Modify `src/features/lab/domain/case.ts`, `case.test.ts`; Create `src/features/lab/domain/links.ts`, `links.test.ts`.

**Interfaces (produces):**
```ts
// links.ts
/** Trimmed https URL, ≤ 500 chars, no credentials or whitespace; otherwise null. */
export function safeHttpsUrl(x: unknown): string | null;

// case.ts additions / changes
export type LabRhythm = 'VF' | 'pVT' | 'PEA' | 'Asystole' | 'Sinus'
  | 'SinusBrady' | 'AVBlock' | 'SVT' | 'AF' | 'VTPulse' | 'SinusTach' | 'Other';
export type ActionKind = 'clinical' | 'team';
export interface LabAction { id; label; critical; targetSec; kind: ActionKind }
export interface LabResource { id: string; title: string; source: string; url: string; note: string }
export interface LabCase {
  id; version: 2; title; course; stem; weightKg;
  objectives: string[]; prebrief: string[]; stages: LabStage[];
  debriefQuestions: string[]; resources: LabResource[];
  templateId: string | null; reviewedAt: number | null; updatedAt: number;
}
// LIMITS gains: objectives 8, prebrief 10, debriefQuestions 10, resources 10,
//   listItem 300, resourceTitle 120, resourceSource 80, resourceUrl 500, resourceNote 300
// LAB_RHYTHMS lists all twelve. newCase() returns a v2 case with empty new fields.
// sanitizeCase(x): accepts version 1 or 2, always returns version 2.
//   v1 → objectives/prebrief/debriefQuestions/resources = [], templateId = null,
//        reviewedAt = null, every action kind = 'clinical'.
//   v2 → strict: kind must be 'clinical'|'team'; every resource url passes safeHttpsUrl;
//        resource ids valid and unique; templateId is a valid id or null; reviewedAt finite or null.
```

- [ ] **Step 1: Failing tests.** `links.test.ts`: accepts `https://example.com/a?b=1` (trimmed); rejects `javascript:alert(1)`, `data:text/html,x`, `http://example.com`, `https://user:pw@example.com`, `https://example.com/` + `a`×500, `//example.com`, `not a url`, `''`, `https://exa mple.com`, a non-string. `case.test.ts`: update the `newCase` test to `version: 2`; add — v1 object upgrades with the listed defaults and `kind: 'clinical'`; valid v2 round-trips unchanged; rejects bad `kind`, a resource with `javascript:` url, 11 resources, 9 objectives, duplicate resource ids, bad `templateId` (`'../x'`), `reviewedAt: 'yes'`; accepts the six new rhythms.
- [ ] **Step 2:** `npx vitest run src/features/lab/domain` → FAIL.
- [ ] **Step 3:** Implement `links.ts` (use `new URL`, check `protocol === 'https:'`, empty `username`/`password`, length, no whitespace) and the `case.ts` changes.
- [ ] **Step 4:** run → PASS; `npm run typecheck && npm test && npm run build`. Fix other lab files' type errors minimally (a new required `kind` field: use `'clinical'` where actions are constructed, e.g. `CaseEditor.tsx`); no screen redesign here.
- [ ] **Step 5: Commit** `feat(lab): case model v2 with link validation, still reading v1`.

**Acceptance:** `sanitizeCase(v1)` upgrades without loss; hostile v2 inputs return null; all existing lab tests still pass; no UI behaviour change.

**Agent prompt — Task 1.1**
```
Implement Task 1.1 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p1-case-v2 (already checked out).
Read the plan's "Global Constraints", "Review Focus" items 1-2 and "Task 1.1", and skim
docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md ("Data model: case version 2").
Pure TypeScript, no React. Write the tests first and watch them fail, then implement exactly the listed interfaces.
The only UI edits allowed are the minimum needed to keep typecheck green (e.g. `kind: 'clinical'` where actions are built).
Run typecheck, test, build; one commit; do not push. No attribution lines in the message.
Reply with the commit hash, test summary and the files touched.
```

### Task 1.2: Storage, import/export v2, templates

**Files:** Modify `domain/caseStore.ts`, `caseStore.test.ts`, `domain/run.test.ts`, `store.ts`, `store.test.ts`.

**Interfaces (produces):**
```ts
// caseStore.ts
export const FILE_VERSION = 2;
export function exportCaseJson(c: LabCase): string;   // { format: FILE_FORMAT, version: 2, case }
// importCaseJson accepts wrap.version 1 or 2 (anything else → wrong_format); sanitizeCase does the upgrade.
export function fromTemplate(t: LabCase, now: number, makeId: MakeId): LabCase;
//   new case id; templateId = t.id; reviewedAt = null; updatedAt = now; everything else copied deeply.
// store.ts (LabState additions)
createFromTemplate(template: LabCase): string;         // persists, returns new id
setReviewed(id: string, on: boolean): boolean;         // reviewedAt = on ? now : null; false on save failure
// duplicateCase: when src.templateId !== null the copy gets reviewedAt = null (review never copies)
```

- [ ] **Step 1: Failing tests.** `caseStore.test.ts`: export writes `version: 2`; a v1 file imports as v2 with defaults; a v2 round trip; `version: 3` → `wrong_format`; a v2 file with an `http:` resource link → `invalid` and nothing returned; `fromTemplate` always returns `reviewedAt: null`, `templateId` set, a new id, and does not mutate the template; stored v1 array loads via `loadCases`. `run.test.ts`: a run saved with a v1 `caseSnapshot` (write the raw v1 JSON under `RUN_KEY`) loads via `loadRun` and `toggleAction` works. `store.test.ts`: `createFromTemplate`, `setReviewed` round trip and failure path, duplicating a template copy resets `reviewedAt`, duplicating an instructor case does not touch it.
- [ ] **Step 2–4:** run → FAIL; implement; run → PASS; `npm run typecheck && npm test && npm run build`.
- [ ] **Step 5: Commit** `feat(lab): export v2, import v1 and v2, starter-case copies`.

**Acceptance:** a v1 `.json` from today's app imports; an export is v2; hostile links never reach storage.

**Agent prompt — Task 1.2**
```
Implement Task 1.2 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p1-case-v2 (Task 1.1 committed).
Read "Global Constraints", "Review Focus" items 1, 2 and 4, and "Task 1.2". Tests first (watch them fail), then implement
exactly the listed interfaces. No screens. Run typecheck, test, build; one commit; do not push; no attribution lines.
Reply with commit hash and test summary.
```

### Task 1.3: Debrief v2

**Files:** Modify `domain/debrief.ts`, `debrief.test.ts`; Create `domain/debrief.v2.golden.txt`; Modify `src/domain/i18n/en.ts`, `ar.ts`.

**Interfaces (produces):**
```ts
export interface DebriefCounts { done: number; late: number; missed: number }
export interface DebriefAction { …existing; kind: ActionKind }
export interface Debrief {
  …existing;                       // `counts` stays the all-actions total
  kinds: { clinical: DebriefCounts; team: DebriefCounts };
  hasTeam: boolean;                // any team action in the case
  questions: string[];             // case.debriefQuestions
  resources: LabResource[];        // case.resources
  unreviewed: boolean;             // templateId !== null && reviewedAt === null
}
```
`debriefText` output rules: with `hasTeam === false`, `questions` and `resources` empty and `unreviewed === false` the text is **byte-identical** to today's. Otherwise, in order: a `lab.debrief.unreviewed` line right after the summary line when unreviewed; the existing counts line, then (only when `hasTeam`) a `lab.debrief.split` line with the clinical and team counts; the existing missed-critical and per-stage blocks; then `lab.debrief.questions` heading and `- ` lines; then `lab.debrief.resources` heading and `- {title} ({source}) {url}` lines. Instructor text as typed.

- [ ] **Step 1: Failing tests.** v1 JSON through `sanitizeCase` → `startRun` → `buildDebrief` → `debriefText('en')` equals the existing `debrief.golden.txt` byte for byte; an upgraded v1 case shows no unreviewed line; a template copy (`templateId` set, `reviewedAt` null) shows it, and ticking reviewed removes it; a case with team actions yields split counts; a new v2 case with questions, resources and team actions matches `debrief.v2.golden.txt` (create it from your first correct output after checking it line by line); Arabic renders and keeps instructor text.
- [ ] **Step 2–4:** run → FAIL; implement; PASS; `npm run typecheck && npm test && npm run build`. Add `lab.debrief.*` keys in both languages (Arabic draft marker). `.gitattributes` already treats `*.golden.txt` as `-text`; keep the new file covered.
- [ ] **Step 5: Commit** `feat(lab): debrief splits clinical and team actions and lists questions and resources`.

**Acceptance:** `git diff main -- src/features/lab/domain/debrief.golden.txt` empty; new golden present; counts/ordering as above.

**Agent prompt — Task 1.3**
```
Implement Task 1.3 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p1-case-v2 (Tasks 1.1-1.2 committed).
Read "Global Constraints", "Review Focus" item 2 and "Task 1.3". The v1 debrief text must stay byte-identical to
debrief.golden.txt: never edit that file. Tests first, then implement; create debrief.v2.golden.txt only after checking
your output line by line. Run typecheck, test, build; one commit; do not push; no attribution lines.
Reply with commit hash, test summary and the v2 golden contents.
```

---

## Phase 2 — Screens

### Task 2.1: Editor, case list, lab store wiring

**Files:** Modify `CaseEditor.tsx`, `CaseList.tsx`, `LabSheet.tsx`, `store.ts` (if needed), `en.ts`, `ar.ts`.

Behaviour: `CaseEditor` gains sections — Objectives, Prebrief items, Debrief questions (each an add/remove list with `listItem` length and count limits), Resources (title, publisher, https URL, note; invalid URL shows an inline error and blocks Save), a clinical/team switch on each action, rhythm picker with the six new rhythms, and — only when `templateId !== null` — the "Reviewed against local protocol" tick (calls `setReviewed`). `CaseList` gains a course filter (All / BLS / ACLS / PALS) and a **Not reviewed** chip on unreviewed template copies. All instructor text uses `dir="auto"`. No new screens yet.

- [ ] **Step 1:** Pure helper test for any logic you extract (e.g. `filterCases(cases, course)` and `isUnreviewed(c)` in `domain/caseView.ts`): filter by course, unreviewed predicate, both for v1-upgraded cases (`false`) and template copies.
- [ ] **Step 2:** Build the UI with the kit only; i18n keys `lab.editor.*`, `lab.list.*` in en + ar (draft).
- [ ] **Step 3:** `npm run typecheck && npm test && npm run build`. **Step 4: Commit** `feat(lab): editor sections for objectives, prebrief, questions, resources and team actions`.

**Acceptance (browser, 375×812, both themes, en + ar):** create a case, add each new section, save, reload → persisted; a `javascript:` link is refused inline; team switch persists; a v1 case from before the upgrade opens in the editor unchanged.

**Agent prompt — Task 2.1**
```
Implement Task 2.1 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p2-screens (Phase 1 merged).
Read "Global Constraints", docs/design-system.md and "Task 2.1". Use the shared UI kit and tokens only; instructor text
dir="auto"; every string via lab.* i18n keys in en and ar (Arabic marked draft). The lab must not import a clinical feature.
Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash, test summary and new i18n keys.
```

### Task 2.2: Prebrief and runner

**Files:** Create `Prebrief.tsx`; Modify `LabSheet.tsx`, `Runner.tsx`, `runView.ts`, `runView.test.ts`, `CaseList.tsx`, `en.ts`, `ar.ts`.

**Interfaces:** `RunViewAction` gains `kind: ActionKind`; `runView` unchanged otherwise. `LabSheet` holds `preparing: string | null` (case id) in local state; **Run** sets it instead of calling `start` when `case.prebrief.length > 0 || isUnreviewed(case)`, otherwise it starts the run directly (today's flow). `Prebrief` shows: title, stem, objectives, an unticked checklist of the prebrief items (local state, never persisted), the Not-reviewed warning when unreviewed, **Begin scenario** (calls `start(id)`; run clock starts here) and Back. `Runner` shows clinical actions, then a small "Team" heading and the team actions.

- [ ] **Step 1: Failing test** in `runView.test.ts`: `kind` is carried through for clinical and team actions.
- [ ] **Step 2–3:** implement; build screens. **Step 4:** `npm run typecheck && npm test && npm run build`. **Step 5: Commit** `feat(lab): prebrief checklist and team actions in the runner`.

**Acceptance (browser):** a case with prebrief items shows the checklist first; reloading on it shows it again and `resuscode.lab.run.v1` is still absent; Begin starts the run; reload mid-run resumes (unchanged); an unreviewed template copy shows the warning; a case with no prebrief items and no template starts immediately as today.

**Agent prompt — Task 2.2**
```
Implement Task 2.2 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p2-screens (Task 2.1 committed).
Read "Global Constraints", "Review Focus" item 3 and "Task 2.2". TDD the runView change, then build Prebrief and the
runner grouping with the kit only; the prebrief checklist is local state and must never write to storage.
Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash and test summary.
```

### Task 2.3: Debrief screen

**Files:** Modify `DebriefView.tsx`, `ResourceLinks.tsx` (Create), `en.ts`, `ar.ts`.

`ResourceLinks` renders a list of `LabResource` as `<a href target="_blank" rel="noopener noreferrer">` with title, publisher and a "Needs internet" label, each link ≥ 48 px tall, text `dir="auto"`. `DebriefView` shows the unreviewed note, the clinical/team split when `hasTeam`, the existing stage list, the debrief questions, then `ResourceLinks`. Copy and Download use `debriefText` unchanged.

- [ ] **Step 1:** `npm run typecheck && npm test && npm run build`. **Step 2: Commit** `feat(lab): debrief screen shows team split, questions and resource links`.

**Acceptance (browser):** end a run on a v2 case: split counts, questions and links appear and open in a new tab; the copied text equals the on-screen content; a plain v1-style case looks and copies exactly as before; Arabic UI with English titles stays right-to-left.

**Agent prompt — Task 2.3**
```
Implement Task 2.3 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p2-screens (Tasks 2.1-2.2 committed).
Read "Global Constraints" and "Task 2.3". Kit and tokens only; links open with rel="noopener noreferrer" in a new tab.
Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash and test summary.
```

---

## Phase 3 — Post-ROSC: show both sources (independent of the lab)

**Instruction authority.** This phase changes frozen golden lines. It runs only after the user repeats the Dec 11 decision in chat ("keep both sets of adult post-ROSC values, each labelled with its own reference; same for pediatric"). The orchestrator pastes that message into the agent prompt. Clinical wording needs the user's sign-off before the PR merges.

### Task 3.1: Adult

**Files:** Modify `src/domain/content/protocols.ts` (+ `ChecklistItem`), `src/features/causes/Checklist.tsx`, `src/domain/i18n/en.ts`, `ar.ts`, `src/testing/goldenSbar.txt` (lines 61 and 63 **only**), `src/domain/content/adult.golden.test.ts`, `src/domain/sbar.test.ts`, `src/features/code/populationText.test.ts`, `docs/clinical-benchmark.md`, `README.md`, `DISCLAIMER.md`.

**Rules:** the `text` of every `POST_ROSC_BUNDLE` item stays exactly as today (the log label is `Post-ROSC: <text>` and ticks match it exactly). `ChecklistItem` gains `note?: string`, display-only, never logged. `Checklist` renders `t(`${itemKeyPrefix}.note.${item.id}`)` under the item when `item.note` is set (new keys `postRosc.note.airway`, `postRosc.note.neuro`; en text equals `note`). Notes: airway → `SpO₂ 92–98% (SHA ACLS 2024) · 90–98% (AHA 2025)`; neuro → `Temperature control 32–37.5 °C for 12–24 h (SHA ACLS 2024) · at least 36 h (AHA 2025)`. `sbar.rec.rosc1` and `sbar.rec.rosc3` and `hud.roscBanner.sub` show both values with sources (banner: if it does not fit at 360 px, use `SpO₂ 90–98% (AHA) / 92–98% (SHA)`). Header comment cites AHA 2025 Part 11 beside SHA.

- [ ] **Step 1: Failing tests:** every bundle `text` equals today's string (pin all eight); en note keys equal the `note` data; a log containing `Post-ROSC: <old airway text>` still reports the item ticked (`isChecklistItemOn`); each note carries a source name; `goldenSbar.txt` expectations updated for lines 61 and 63 only.
- [ ] **Step 2–4:** run → FAIL; implement; regenerate **only** the two golden lines by hand (not by script over the whole file); `git diff` shows exactly lines 61 and 63 changed; `npm run typecheck && npm test && npm run build`.
- [ ] **Step 5: Commit** `feat(content): show SHA and AHA 2025 adult post-ROSC targets with sources`.

**Acceptance:** `git diff main -- src/testing/goldenSbar.txt` is exactly lines 61 and 63; `goldenEvents.json` untouched; lines 50, 54, 75 unchanged; browser: post-ROSC checklist shows the notes, ROSC banner fits at 360 px.

**Agent prompt — Task 3.1**
```
Implement Task 3.1 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch clinical/p3-post-rosc-sources (cut from main).
The user's explicit instruction for this clinical change is: <ORCHESTRATOR PASTES THE USER'S MESSAGE HERE>.
Read "Global Constraints", "Review Focus" item 5 and "Task 3.1", and the adult section of
docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md. NEVER change the `text` of a bundle item (it is the logged
label). Only goldenSbar.txt lines 61 and 63 may change, edited by hand; stop and report if any other golden line differs.
Tests first. Run typecheck, test, build; one commit; do not push; no attribution lines.
Reply with commit hash, test summary and the exact golden diff.
```

### Task 3.2: Pediatric

**Files:** Modify `src/domain/content/profiles/pediatric.ts`, `Checklist.tsx` (reuse), `en.ts`, `ar.ts`, pediatric tests (`populationText.test.ts`, `sbar.test.ts`, any `peds` golden test), `docs/clinical-benchmark.md`.

Same rule: item `text` unchanged; `note` + keys `pPostRosc.note.<id>`. Notes: `spo2`, `co2`, `seizure` add the AHA 2025 Part 8 citation (values agree); `bp` note: `AHA 2025 Part 8: keep systolic and mean pressure above the 10th percentile for age` — **no number**, the SHA thresholds stay in the item; `temp` note: `AHA 2025 Part 8: continuous central temperature; avoid above 37.5 °C; TTM 36–37.5 °C for 5 days, or 32–34 °C first`. `peds.roscBanner.sub` and the pediatric SBAR lines gain sources only where the values differ. The pediatric clinical-review flag is not touched. If any pediatric line appears in `goldenSbar.txt`, stop and report instead of editing it.

- [ ] **Step 1–4:** tests first (pin the eight pediatric `text` values; en note keys equal data; no 10th-percentile number appears anywhere); implement; `npm run typecheck && npm test && npm run build`. **Step 5: Commit** `feat(content): show SHA and AHA 2025 pediatric post-ROSC targets with sources`.

**Acceptance:** golden files unchanged; the BP note contains no number; benchmark doc has the AHA 2025 column.

**Agent prompt — Task 3.2**
```
Implement Task 3.2 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch clinical/p3-post-rosc-sources (Task 3.1 committed).
Read "Global Constraints" and "Task 3.2", and the pediatric section of the spec. Item `text` never changes. Do not add any
10th-percentile blood-pressure number. Do not touch the pediatric clinical-review flag. Tests first.
Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash and test summary.
```

---

## Phase 4 — Track guides and resource links (needs user sign-off before merge)

### Task 4.1: Guide data

**Files:** Create `src/features/lab/content/tracks.ts`, `tracks.test.ts`; Modify `en.ts`, `ar.ts`.

**Interfaces (produces):**
```ts
export interface TrackLink { id: string; titleKey: MessageKey | null; title: string; source: string; url: string; note: string; needsInternet: true }
export interface TrackGuide {
  course: Course;
  assessKeys: MessageKey[];     // "what to assess"
  runKeys: MessageKey[];        // how to run the lab (before / during / after)
  references: TrackLink[];      // AHA 2025 parts and the SHA courses page
  videos: TrackLink[];          // the 22-row table in the spec, publisher named
}
export const TRACK_GUIDES: Record<Course, TrackGuide>;
export const TRACK_LAST_CHECKED = '2026-12-11';   // shown on the guide screen
```
Guide prose is in i18n (`lab.guide.*`, Arabic draft); link titles, publishers and URLs are data copied exactly from the spec tables.

- [ ] **Step 1: Failing tests:** every link passes `safeHttpsUrl`; ids unique; every video has a non-empty `source`; every `*Keys` entry exists in en and ar; the ProTrainings PALS "Infant CPR" video is absent; each course has ≥ 1 reference naming both AHA and SHA.
- [ ] **Step 2–4:** implement; PASS; `npm run typecheck && npm test && npm run build`. **Step 5: Commit** `feat(lab): track guide and video link data`.

**Agent prompt — Task 4.1**
```
Implement Task 4.1 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p4-guides (Phase 2 merged).
Read "Global Constraints" and "Task 4.1", and "Track guide content" and "Video links" in
docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md. Copy titles, publishers and URLs exactly from the spec
tables; write guide prose in plain words from the spec; Arabic strings marked draft. Do not add or drop any video.
Tests first. Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash and test summary.
```

### Task 4.2: Guide screen

**Files:** Create `TrackGuide.tsx`; Modify `LabSheet.tsx`, `CaseList.tsx`, `ResourceLinks.tsx` (reuse), `en.ts`, `ar.ts`.

A **Track guide** button per course in the case list opens a read-only screen: what to assess, how to run the lab, references, videos (via `ResourceLinks`, each with publisher and Needs internet), and "Links checked 11 Dec 2026". Back returns to the list.

- [ ] **Step 1:** `npm run typecheck && npm test && npm run build`. **Step 2: Commit** `feat(lab): track guides with reference and video links`.

**Acceptance (browser):** three guides open and close; links open in a new tab; works offline except the links (labelled); Arabic/RTL and both themes fine; **PR held until the user signs off the text and video list.**

**Agent prompt — Task 4.2**
```
Implement Task 4.2 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p4-guides (Task 4.1 committed).
Read "Global Constraints" and "Task 4.2". Kit and tokens only; no embeds; links via ResourceLinks.
Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash and test summary.
```

---

## Phase 5 — Starter cases (each case needs the user's approval before merge)

### Task 5.1: Template plumbing and the two ACLS arrest cases

**Files:** Create `src/features/lab/content/starterCases.ts`, `starterCases.test.ts`; Modify `CaseList.tsx`, `LabSheet.tsx`, `en.ts`, `ar.ts`.

**Interfaces (produces):** `export const STARTER_CASES: readonly LabCase[]` — full v2 cases with ids `tpl-<slug>`, `templateId: null`, `reviewedAt: null`, written in English. A **New from starter case** picker (filtered by the course filter) calls `createFromTemplate(t)` and opens the editor. Cases here: **VF/pVT to ROSC** and **PEA to ROSC**, stages and team actions exactly as in the spec's starter table.

Authoring rules: algorithm steps only; **no doses, energies or intervals** in any text field; each stage has a cue, rhythm, vitals, actions with `kind`, a few critical flags, and debrief points; objectives, prebrief items, debrief questions and the resource links from the matching track (reuse `TRACK_GUIDES` entries by id or copy their data).

- [ ] **Step 1: Failing tests** (`starterCases.test.ts`, applies to every case now and later): each case passes `sanitizeCase` unchanged; ids unique; `reviewedAt === null`; limits respected; **dose guard** — no text field matches `/\b\d+(\.\d+)?\s?(mg|mcg|µg|ug|mL|ml|J|joules?|units?|mEq)\b|\/kg/i`; every stage has at least one action; at least one team action per case.
- [ ] **Step 2–4:** implement; PASS; `npm run typecheck && npm test && npm run build`. **Step 5: Commit** `feat(lab): starter case picker with VF/pVT and PEA cases`.

**Acceptance (browser):** New from starter case → editor opens with the copy, chip says Not reviewed; Run shows the warning; tick Reviewed → chip and warning go; the template itself is unchanged. **User approves both cases before merge.**

**Agent prompt — Task 5.1**
```
Implement Task 5.1 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p5-starter-cases (Phase 4 merged).
Read "Global Constraints", "Review Focus" item 4, "Task 5.1" and "Starter cases" in
docs/superpowers/specs/2026-12-11-simulation-lab-v2-design.md. Write VF/pVT to ROSC and PEA to ROSC at algorithm-step level.
No doses, energies or intervals in any text; the dose-guard test must pass. Build the starter-case picker. Tests first.
Run typecheck, test, build; one commit; do not push; no attribution lines. Reply with commit hash and the full text of both cases.
```

### Task 5.2: Bradycardia, tachycardia, first hour after ROSC (ACLS)

**Files:** Modify `starterCases.ts`. **Cases:** Unstable bradycardia, Tachycardia (stable then unstable), First hour after ROSC — stages and team actions per the spec table; rhythms `SinusBrady`/`AVBlock`, `SVT`/`VTPulse`/`SinusTach`, `Sinus`. The post-ROSC case states targets as "per local protocol or the app's post-ROSC checklist", never numbers (the dose guard also blocks `mm Hg` and `%` values: extend the regex with `mm ?Hg` and `\d%`).

- [ ] **Step 1:** extend the guard test, add the three cases; **Step 2:** `npm run typecheck && npm test && npm run build`; **Step 3: Commit** `feat(lab): ACLS rhythm and post-ROSC starter cases`.

**Agent prompt — Task 5.2**
```
Implement Task 5.2 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p5-starter-cases (Task 5.1 committed).
Read "Task 5.2" and the spec's starter table. Algorithm-step level only: no doses, energies, intervals, pressures or
saturation numbers in any text. Extend the guard test first. Run typecheck, test, build; one commit; do not push;
no attribution lines. Reply with commit hash and the full text of the three cases.
```

### Task 5.3: Pediatric cases (PALS)

**Files:** Modify `starterCases.ts`. **Cases:** Hypovolaemic shock (weight and dose units said aloud as a team action), Respiratory distress to arrest. Set `weightKg` to a round example weight (the only number allowed besides stage order); PALS cases use course `PALS`.

- [ ] **Step 1–2:** tests extended to require `weightKg` non-null for PALS templates; add cases; `npm run typecheck && npm test && npm run build`. **Step 3: Commit** `feat(lab): PALS starter cases`.

**Agent prompt — Task 5.3**
```
Implement Task 5.3 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p5-starter-cases (Tasks 5.1-5.2 committed).
Read "Task 5.3" and the spec's starter table. Algorithm-step level only; the dose guard must pass; PALS templates carry a
round example weightKg. Tests first. Run typecheck, test, build; one commit; do not push; no attribution lines.
Reply with commit hash and the full text of both cases.
```

### Task 5.4: BLS case

**Files:** Modify `starterCases.ts`. **Case:** Adult and infant BLS (two stations as two stages); team actions: compression quality called out, AED "clear", rescuer switch; infant technique is two-thumb encircling or heel of one hand (no two-finger compressions anywhere).

- [ ] **Step 1–2:** add a test that no text contains "two-finger" or "two finger"; add the case; `npm run typecheck && npm test && npm run build`. **Step 3: Commit** `feat(lab): BLS starter case`.

**Agent prompt — Task 5.4**
```
Implement Task 5.4 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p5-starter-cases (Tasks 5.1-5.3 committed).
Read "Task 5.4" and the spec's starter table and BLS guide text. Algorithm-step level only; no numbers; no two-finger
infant compressions. Tests first. Run typecheck, test, build; one commit; do not push; no attribution lines.
Reply with commit hash and the full text of the case.
```

---

## Phase 6 — Docs and final pass

### Task 6.1: Docs

**Files:** Modify `README.md` (replace line 88 "The app ships no scenarios"; describe guides, starter cases, the review tick, links needing internet), `DISCLAIMER.md` (starter cases are examples, Not reviewed until the instructor ticks), `docs/clinical-simulation-protocol.md` (prebrief, observer, three debrief questions), `docs/superpowers/specs/2026-12-10-skills-lab-architecture-ui-design.md` (note: "ships none" superseded on 11 Dec by starter templates), `docs/ARCHITECTURE.md` (lab `content/` folder). Release note: v2 case files do not open in older copies of the app.

- [ ] **Step 1:** edit; **Step 2:** `npm run typecheck && npm test && npm run build`; **Step 3: Commit** `docs: simulation lab v2`.

**Acceptance:** short plain sentences; no claim the app judges clinically; every path named exists.

**Agent prompt — Task 6.1**
```
Implement Task 6.1 of docs/superpowers/plans/2026-12-15-simulation-lab-v2.md in
E:\coding-agents-files\opencode\OR-CODE-TRACKER on branch lab/p6-docs (Phases 1-5 merged).
Docs only, as listed in the task. Plain, short sentences; no marketing language. One commit; do not push;
no attribution lines. Reply with commit hash and the list of files changed.
```

### Task 6.2 (orchestrator): final browser pass

Orchestrator only: phone and tablet size, dark and light, English and Arabic, online and offline (installed-app update path: new build downloads, second launch shows the new lab); full run of a starter case end to end; copy the debrief; export and re-import a case.

---

## Self-review

- **Spec coverage:** v2 model, links, rhythms (1.1); storage/import/export/templates (1.2); debrief (1.3); editor, list, prebrief, runner, debrief screens (2.x); post-ROSC both sources adult and pediatric (3.x); track guides and videos (4.x); eight starter cases in four tasks (5.x); docs (6.1). The spec's "Decisions" 1–4 are all present.
- **Fixes from the Dec 15 review:** labels never change (3.1/3.2 rules and tests); v1 debrief byte-identical and Not reviewed limited to template copies (1.3); golden lines named (3.1); v1 run still loads (1.2); README line 88 and the Dec 10 spec updated (6.1); Arabic draft marker in every i18n step.
- **Choices I made where the spec was silent** (veto any): duplicating a template copy resets its review; starter case text is English only (instructor text is "as typed"); the prebrief screen shows only when the case has prebrief items or is an unreviewed template; the post-ROSC note is rendered through i18n keys because checklist labels already are; P3 runs before P4/P5 so the clinical sign-offs can happen in parallel.
- **Names checked across tasks:** `safeHttpsUrl`, `ActionKind`, `LabResource`, `fromTemplate`, `createFromTemplate`, `setReviewed`, `isUnreviewed`, `filterCases`, `TRACK_GUIDES`, `STARTER_CASES`, `ResourceLinks`.
