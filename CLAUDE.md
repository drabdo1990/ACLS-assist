# ResusCode — agent notes

ACLS/PALS code HUD, offline-first PWA: React 19, TypeScript, Vite, Tailwind v4, zustand.
Clinical values are safety-critical; doses, timers, event labels, stats and SBAR are pinned by
tests and must not drift.

## Done

`npm run typecheck && npm test && npm run build` green, and golden files unchanged. That is the
one check; report failures verbatim instead of re-reading passing output.

| Command | Use |
| --- | --- |
| `npm run typecheck` | tsc --noEmit |
| `npm test` | vitest run (node) |
| `npm run build` | production build |
| `npm run build:apps-script` | regenerate `admin/apps-script/Code.gs` |
| `python -m pytest analytics -q` | Python analytics tests in `analytics/` |
| `npm run e2e` | Playwright browser tests in `e2e/` against the production build (375×812); run for UI changes, not part of "Done" |

Commit on the task branch; don't push unless asked.

## Where the rules live

- `docs/ARCHITECTURE.md` — layers (`shared/platform` < `domain` < `shared/ui` < `features/*` <
  `app`), the feature-index rule, and every `resuscode.*` storage key. `src/architecture.test.ts`
  enforces it; change `MAY_IMPORT` only as a deliberate decision.
- `docs/design-system.md` — palette and contrast per theme, type, spacing, radius, motion, RTL.
  `src/shared/ui` is the kit: use its components and token classes, never raw hex or rgba.

## Things agents get wrong here

- `src/testing/goldenEvents.json` and `src/testing/goldenSbar.txt` stay byte-identical. A diff
  means clinical behaviour changed: stop and report, never regenerate them to pass a test.
- English event labels in the log are the audit trail and statistics parse them. Never translate
  or reword them.
- Any user-visible string needs keys in both `src/domain/i18n/en.ts` and `ar.ts`. Arabic clinical
  strings carry `// draft — clinician review required`. Lab instructor text is stored as typed
  and rendered with `dir="auto"`.
- `admin/apps-script/Code.gs` is generated from `src/admin/sheetCore.js` + `wrapper.gs`; edit the
  sources and rebuild — `src/admin/build.test.ts` fails when it is stale.
- `src/features/lab` may not import a clinical feature and may not touch the code session,
  history, outbox or upload; it has its own `resuscode.lab.*` keys.
- No patient identifiers in code, fixtures, logs or commits. The app is PHI-free by design.
- No new dependency unless the task names one.

## Boundaries

- Never weaken authentication or security checks, force-push, rewrite published history, or
  commit secrets. Ask before anything destructive or irreversible.
- Clinical behaviour changes (doses, timers, labels, stats, SBAR) need an explicit instruction;
  without one, treat them as frozen.
