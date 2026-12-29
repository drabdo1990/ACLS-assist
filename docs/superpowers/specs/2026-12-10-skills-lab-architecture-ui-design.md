# Skills lab, architecture and new UI — design spec

**Context.** Add an instructor-led clinical skills lab (BLS, ACLS, PALS megacodes), restructure the repo into enforced layers and feature folders, give the app a new visual language with a Dark / Light / System theme, and add lean agent instructions.

**Agreed requirements.** Instructor-led: the instructor runs a case on their own device; learners use the normal HUD; no device link. BLS, ACLS and PALS from v1 (BLS on the console only). Instructors write their own cases; the app ships none. *(Superseded on 11 Dec 2026: the app now bundles starter cases as templates that open as editable copies marked Not reviewed. See `2026-12-11-simulation-lab-v2-design.md`.)* After a run: on-screen debrief, copy / download `.txt`, nothing kept after the next run. Entry: full-screen sheet from the idle HUD. Architecture: feature folders, enforced boundaries + docs, store split, shared UI kit + tokens. UI: new visual language, clinical colour meanings kept. Theme: Dark / Light / System.

**Case format.** Case: id, title, course, stem, weightKg (PALS), stages. Stage: cue, rhythm (VF, pVT, PEA, Asystole, Sinus, Other + text), vitals (HR, BP, SpO₂, other), expected actions (label, critical, target seconds), debrief points. The instructor's text is the standard; the app judges nothing clinically. Limits: ≤ 20 stages, ≤ 15 actions per stage, capped lengths. Stored on the device (`resuscode.lab.cases.v1`), validated, invalid entries parked not lost; shared as `.json` files.

**Screens.** Idle-only Skills lab button → sheet: case list (Run, Edit, Duplicate, Export, Delete-hold; New, Import); editor (stage cards, actions, debrief points, "no patient identifiers" warning); runner (timer, stage n of N, large cue/rhythm/vitals card, tap rows for actions, Back / Next / End-hold, wake lock, survives reload); debrief (done / late / missed with seconds from stage start, missed critical first, debrief points, Copy / Download `.txt`).

**Logic.** Pure lab engine + small zustand store with its own storage keys; never touches `useCodeStore`, history, outbox or upload. All UI text in en + ar; instructor text `dir="auto"`.

**Architecture.** Layers `shared/platform` < `domain` (incl. the i18n catalogue) < `shared/ui` < `features/{code,causes,log,records,settings,lab}` < `app`; features import each other only via `index.ts`; lab imports no clinical feature; checked by `src/architecture.test.ts`; documented in `docs/ARCHITECTURE.md`. The code store is split into slices behind the same `useCodeStore`.

**UI.** New visual language from `ui-ux-pro-max` as Tailwind v4 tokens with dark and light values; clinical colour meanings, ≥ 64 px targets, AA contrast, monospace clocks, RTL, reduced motion, system fonts. Kit: Button, HoldButton, Panel, Chip, Banner, Sheet, TextField. Theme preference `dark | light | system` (default system) in `resuscode.theme`, applied before first render, System follows the OS live.

**Testing.** Every phase: typecheck, tests, build green; golden files unchanged; UI phases checked in the browser at phone size in both themes and both languages; a clinician reviews the restyled HUD before Phase 5 merges.
