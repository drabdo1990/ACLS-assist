# Architecture

Layers, enforced by `src/architecture.test.ts`. A file that breaks a rule fails `npm test` and the
build pipeline; the test names the file and the forbidden import. This document is the contract;
the test is the referee.

## Layers

| Prefix (src-relative) | Layer      | May import                                 | React-free |
| --------------------- | ---------- | ------------------------------------------ | ---------- |
| `testing/`            | `test`     | features, ui, domain, platform, app, admin | no         |
| `shared/platform/`    | `platform` | —                                          | **yes**    |
| `domain/`             | `domain`   | platform                                   | **yes**    |
| `shared/ui/`          | `ui`       | domain, platform                           | no         |
| `features/`           | `features` | ui, domain, platform, other features*      | no         |
| `app/`                | `app`      | features, ui, domain, platform             | no         |
| `admin/`              | `admin`    | —                                          | **yes**    |
| `vite-env.d.ts`       | `app`      | —                                          | no         |

\* through the other feature's `index.ts` only (rule 4).

Current features: `code` (store, persistence, HUD, hooks), `causes`, `log`, `records` (history,
outbox, upload, prefs, service), `settings`, `lab`. `lab` depends on `shared/platform` and
`domain/i18n` only — never on a clinical feature, the code session, history, the outbox or the
upload. Inside `features/lab`, `domain/` holds the pure case, run, link and debrief logic, and
`content/` holds the bundled data: `tracks.ts` (course guides, references and video links) and
`starterCases.ts` (the starter case templates).

## Rules

1. A file's layer is the **first matching prefix** of its src-relative path (`LAYERS` in
   `src/architecture.test.ts`). Adding a top-level source folder means adding a `LAYERS` row, or
   the test fails with "not in any layer".
2. A layer may import itself freely and any layer in `MAY_IMPORT`. Everything else is an upward
   import: `domain may not import features/code/store (features)`.
3. `platform`, `domain` and `admin` must not import `react`, `react-dom`, `react-dom/client`,
   `lucide-react` or `zustand/react/shallow`. Clinical logic and the Apps Script core stay pure and
   unit-testable in Node.
4. A feature may import another feature **only through its `index.ts`**: `../causes`, never
   `../causes/CausesGrid`. Forbidden and detected: `feature code must import feature causes through
   features/causes/index`.
5. Tests (`*.test.ts`, `*.test.tsx`) and `.d.ts` files are not scanned; they live next to their
   source and may reach any layer.
6. Bare-import assets (`.css`) are not modules; they are skipped.
7. Never work around a boundary with a new dependency. Move the type or function down a layer
   instead — that is the fix the test asks for.

The feature graph is acyclic: `causes → code`, `log → code, records`, `records → code`,
`settings → records`. Do not add an edge back up it; `features/code` must never import
`features/records` (that is why the population helpers live in `features/code/population.ts`).

## Data flow

```
useCodeStore (features/code/store.ts)
  └─ autosave (debounce + pagehide/visibilitychange flush)
        → resuscode.session.v2                 (features/code/persistence.ts)
  └─ historyCapture (store observer, never throws out of set())
        → resuscode.history.v1                 (features/records/history.ts)
        → resuscode.outbox.v1                  (features/records/outbox.ts, enrolled devices only)
        → flushOutbox → sendPayload → Apps Script web app (admin/apps-script/Code.gs)
```

The engine modules are pure over an injected `KV`, clock and `fetch`; `features/records/service.ts`
is the only place that wires them to `window`, `fetch` and the store. Upload exists only on an
enrolled device: nothing is queued, stored or sent before enrollment.

## Storage keys (`localStorage`)

| Key                              | Owner                                   | Holds                                          |
| -------------------------------- | --------------------------------------- | ---------------------------------------------- |
| `resuscode.session.v2`           | `features/code/persistence.ts`          | live/restored code session (autosave)          |
| `resuscode.session.v2.corrupt`   | `features/code/persistence.ts`          | raw copy parked when the session fails to parse |
| `codeor.session.v1` (legacy)     | `features/code/persistence.ts`          | pre-rename session; migrated once, then removed |
| `resuscode.history.v1`           | `features/records/history.ts`           | finished code records (the audit trail)        |
| `resuscode.history.v1.corrupt`   | `features/records/history.ts`           | raw copy of unreadable history entries         |
| `resuscode.outbox.v1`            | `features/records/outbox.ts`            | pending uploads with backoff state             |
| `resuscode.prefs.v1`             | `features/records/prefs.ts`             | identity, enrollment, retention, settings      |
| `resuscode.population`           | `features/code/population.ts`           | last population (adult / pediatric)            |
| `resuscode.lang`                 | `domain/i18n/lang.ts`                   | UI language (`en` / `ar`)                      |
| `resuscode.sbarLang`             | `features/log/SbarExport.tsx`           | SBAR copy language                             |
| `resuscode.notice.arrestClockV3` | `features/code/ClockChangeNotice.tsx`   | clock-change notice dismissed                  |

Also: `resuscode.theme` (`shared/platform/theme.ts`), `resuscode.lab.cases.v1` (+`.corrupt`) and
`resuscode.lab.run.v1` (`features/lab/domain`). The lab keys are the lab's only storage; the bundled
guides and starter cases are code, not stored data.

## Generated files

`admin/apps-script/Code.gs` is **generated** by `npm run build:apps-script` from
`src/admin/sheetCore.js` + `admin/apps-script/wrapper.gs`. Never edit it by hand: change the
sources and rebuild. `src/admin/build.test.ts` fails if the checked-in file is stale.

## How to add a feature

1. Create `src/features/<name>/` with `index.ts` as its only public surface; import it elsewhere as
   `../<name>`.
2. Keep decisions (doses, timers, statuses, debrief text) in pure modules under `domain/` or the
   feature's `domain/`; UI components only render them.
3. Any user-visible string goes into `domain/i18n/en.ts` and `ar.ts`; Arabic clinical strings carry
   `// draft — clinician review required`.
4. Store it under its own `resuscode.<name>.*` key. Never reuse the code session, history, outbox or
   upload keys, and never write patient identifiers.
5. Run `npm run typecheck && npm test && npm run build`. `src/architecture.test.ts` is the boundary
   check: if it names your file, move the code down a layer — do not widen `MAY_IMPORT`.
