# Architecture

Layers, enforced by `src/architecture.test.ts`. A file that breaks a rule fails `npm test` and the
build pipeline; the test names the file and the forbidden import. This document is the contract;
the test is the referee.

Phase 1 keeps today's folders and calls them by layer. Phase 2 moves the files into
`shared/platform`, `domain`, `shared/ui`, `features/*` and `app`, with the same rules.

## Layers now (Phase 1)

| Prefix (src-relative) | Layer     | May import            | React-free |
| --------------------- | --------- | --------------------- | ---------- |
| `engine/testing/`     | `test`    | core, view, app, admin | no         |
| `i18n/useT.ts`        | `view`    | core                  | no         |
| `engine/`             | `core`    | —                     | **yes**    |
| `content/`            | `core`    | —                     | **yes**    |
| `i18n/`               | `core`    | —                     | **yes**    |
| `admin/`              | `admin`   | —                     | **yes**    |
| `hooks/`              | `view`    | core                  | no         |
| `components/`         | `view`    | core                  | no         |
| `screens/`            | `view`    | core                  | no         |
| `App.tsx`, `main.tsx`, `vite-env.d.ts` | `app` | core, view | no |

## Layers after Phase 2 (target)

| Prefix              | Layer      | May import                     | React-free |
| ------------------- | ---------- | ------------------------------ | ---------- |
| `testing/`          | `test`     | features, ui, domain, platform, app, admin | no |
| `shared/platform/`  | `platform` | —                              | **yes**    |
| `domain/`           | `domain`   | platform                       | **yes**    |
| `shared/ui/`        | `ui`       | domain, platform               | no         |
| `features/`         | `features` | ui, domain, platform           | no         |
| `app/`              | `app`      | features, ui, domain, platform | no         |
| `admin/`            | `admin`    | —                              | **yes**    |

Planned folders: `features/{code,causes,log,records,settings,lab}`; the lab depends on
`shared/platform` and `domain/i18n` only — never on a clinical feature, the code session, history,
the outbox or the upload.

## Rules

1. A file's layer is the **first matching prefix** of its src-relative path (`LAYERS` in
   `src/architecture.test.ts`). Adding a top-level source folder means adding a `LAYERS` row, or
   the test fails with "not in any layer".
2. A layer may import itself freely and any layer in `MAY_IMPORT`. Everything else is an upward
   import: `core may not import components/B (view)`.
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

## Data flow

```
useCodeStore (engine/store.ts)
  └─ autosave (debounce + pagehide/visibilitychange flush)
        → resuscode.session.v2            (engine/persistence.ts)
  └─ historyCapture (store observer, never throws out of set())
        → resuscode.history.v1            (engine/history.ts)
        → resuscode.outbox.v1             (engine/outbox.ts, enrolled devices only)
        → flushOutbox → sendPayload → Apps Script web app (admin/apps-script/Code.gs)
```

The engine modules are pure over an injected `KV`, clock and `fetch`; `engine/service.ts` is the
only place that wires them to `window`, `fetch` and the store. Upload exists only on an enrolled
device: nothing is queued, stored or sent before enrollment.

## Storage keys (`localStorage`)

| Key                              | Owner                          | Holds                                          |
| -------------------------------- | ------------------------------ | ---------------------------------------------- |
| `resuscode.session.v2`           | `engine/persistence.ts`        | live/restored code session (autosave)          |
| `resuscode.session.v2.corrupt`   | `engine/persistence.ts`        | raw copy parked when the session fails to parse |
| `codeor.session.v1` (legacy)     | `engine/persistence.ts`        | pre-rename session; migrated once, then removed |
| `resuscode.history.v1`           | `engine/history.ts`            | finished code records (the audit trail)        |
| `resuscode.history.v1.corrupt`   | `engine/history.ts`            | raw copy of unreadable history entries         |
| `resuscode.outbox.v1`            | `engine/outbox.ts`             | pending uploads with backoff state             |
| `resuscode.prefs.v1`             | `engine/prefs.ts`              | identity, enrollment, retention, settings      |
| `resuscode.population`           | `engine/prefs.ts`              | last population (adult / pediatric)            |
| `resuscode.lang`                 | `i18n/lang.ts`                 | UI language (`en` / `ar`)                      |
| `resuscode.sbarLang`             | `components/log/SbarExport.tsx`| SBAR copy language                              |
| `resuscode.notice.arrestClockV3` | `components/ui/ClockChangeNotice.tsx` | clock-change notice dismissed            |

Planned: `resuscode.theme` (`shared/platform/theme.ts`), `resuscode.lab.cases.v1` (+`.corrupt`) and
`resuscode.lab.run.v1` (`features/lab/domain`). The lab keys are the lab's only storage.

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
