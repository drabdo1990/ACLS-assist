# Design system

New visual language for ResusCode, applied as tokens in `src/shared/ui/tokens.ts` and
`src/index.css`. Hand-authored against the `ui-ux-pro-max` rules (its search generator is not available in this install) for a clinical emergency PWA
(high-stress, gloved hands, offline): semantic tokens per theme, AA contrast in both, 4/8
spacing rhythm, 150–300 ms motion, tabular numerals, lucide-only icons.

Clinical colour meanings are fixed in both themes: **crit = arrest/shock/danger**,
**warn = warning**, **cyber = CPR/info**, **good = ROSC/OK**, **peds = pediatric badge**.
They are never used decoratively. `tokens.test.ts` enforces AA; this table is the record.

## Palette — dark (default)

| Token | Hex | vs bg | vs panel | Use |
| --- | --- | --- | --- | --- |
| `bg` | `#070b14` | — | 1.08 | app background (also `<meta name="theme-color">`) |
| `panel` | `#0d1524` | 1.08 | — | base card / sheet |
| `panel2` | `#131f33` | 1.19 | 1.11 | raised card, table rows |
| `panel3` | `#1a2942` | 1.35 | 1.25 | pressed / selected surface |
| `line` | `#24374f` | 1.63 | 1.51 | hairline borders, dividers |
| `line-bright` | `#38547a` | 2.55 | 2.36 | focus ring, active border |
| `ink` | `#eff4fd` | 17.83 | 16.55 | body text (AAA) |
| `mute` | `#9aabc5` | 8.44 | 7.83 | secondary text (AAA) |
| `crit` | `#f05252` | 5.65 | 5.25 | arrest, shock, danger |
| `critdeep` | `#7f1d1d` | 1.96 | 1.82 | flash alternate, deep red fill |
| `warn` | `#fbbf24` | 11.79 | 10.94 | warning, paused |
| `cyber` | `#22d3ee` | 10.89 | 10.11 | CPR, info, cycle |
| `good` | `#34d399` | 10.24 | 9.50 | ROSC, OK, checked |
| `peds` | `#a78bfa` | 7.23 | 6.71 | pediatric badge/toggle only |

## Palette — light

| Token | Hex | vs bg | vs panel | Use |
| --- | --- | --- | --- | --- |
| `bg` | `#f6f8fc` | — | 1.06 | app background (also theme-color) |
| `panel` | `#ffffff` | 1.06 | — | base card / sheet |
| `panel2` | `#edf1f7` | 1.07 | 1.13 | raised card, table rows |
| `panel3` | `#e2e8f1` | 1.16 | 1.23 | pressed / selected surface |
| `line` | `#cdd7e5` | 1.37 | 1.45 | hairline borders, dividers |
| `line-bright` | `#93a6bf` | 2.34 | 2.49 | focus ring, active border |
| `ink` | `#0e1729` | 16.83 | 17.90 | body text (AAA) |
| `mute` | `#4a5a72` | 6.59 | 7.01 | secondary text |
| `crit` | `#c0272d` | 5.53 | 5.88 | arrest, shock, danger |
| `critdeep` | `#7f1d1d` | 9.42 | 10.02 | flash alternate, deep red fill |
| `warn` | `#9a5b00` | 5.10 | 5.43 | warning, paused |
| `cyber` | `#0b6f88` | 5.42 | 5.76 | CPR, info, cycle |
| `good` | `#067a5b` | 5.01 | 5.33 | ROSC, OK, checked |
| `peds` | `#6b21a8` | 8.20 | 8.72 | pediatric badge/toggle only |

Text ink is ≥ 7:1 and muted text ≥ 4.5:1 on `bg`, `panel` and `panel2` in both themes; every
clinical colour is ≥ 4.5:1 on `bg` and `panel`. Solid clinical fills (chips) pair with `text-bg`
(≥ 5:1 both themes). White on a solid `crit` fill is 3.48:1 dark / 5.88:1 light, so it is only
allowed on large bold text (the ≥ 18 px flashing cycle banner), never body copy.

## Type scale

System fonts only (`--font-sans`, Arabic system faces, `--font-mono` for clocks/stats);
nothing is fetched, CSP-safe. Base 16 px, line-height 1.5 (Arabic 1.6).

| Step | Size / line-height | Use |
| --- | --- | --- |
| `text-xs` | 12 / 16 | chips, timestamps, units |
| `text-sm` | 14 / 20 | labels, secondary rows |
| `text-base` | 16 / 24 | body, inputs |
| `text-lg` | 18 / 28 | list titles, card headings |
| `text-xl` | 20 / 28 | section headings |
| `text-2xl` | 24 / 32 | screen titles |
| `text-3xl` | 32 / 36 | intervention buttons |
| `text-5xl` | 44 / 48 | master clock, cycle clock (mono tabular) |

Clocks, epi totals and stats always use `font-mono tnum` so digits do not jump.

## Spacing

4/8 rhythm: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 px. Screen gutter 16 px. Section gap 24 px,
card padding 16 px, intra-card gap 12 px. Clinical action targets are ≥ 64 px tall; other
interactive targets ≥ 48 px with ≥ 8 px between them (44 px is the absolute floor and is not
used in this app).

## Radius

`rounded-lg` 16 px cards/panels, `rounded-xl` 20 px buttons, `rounded-2xl` 24 px sheets/banners,
`rounded-full` chips and status dots. No mixed radii within one component.

## Elevation

- **Flat** — `panel` on `bg`, no shadow (lists, tables).
- **Card** — `surface-card`: panel2→panel gradient + 6 % ink inset hairline + 16 px soft shadow.
- **Elevated / sheet** — `surface-elevated`: panel3→panel2 gradient + 20 px shadow; sheets use a
  50 % black scrim behind.
Shadows are tokens-free (neutral black at 30–38 %); borders do the theming.

## Motion

| Token | Duration | Use |
| --- | --- | --- |
| fast | 120 ms | press feedback (`active:scale-[0.96]`), toggle |
| base | 180 ms | state change, chip select |
| enter | 220 ms | sheet / panel in (ease-out) |
| exit | 140 ms | dismissal (~60–70 % of enter) |
| emphasis | 300 ms | one-off attention, never looping |

Easing `cubic-bezier(0.2, 0, 0, 1)`; animate transform/opacity only. Loop only for clinical
signals: metronome beat (0.545 s), cycle flash (0.6 s), arrest ping (1.4 s). Under
`prefers-reduced-motion` beat and ping stop; the flash slows to 1.2 s instead of disappearing —
losing it would hide a safety signal.

## Components — do / don't

- **Do** use the tokens (`bg-panel`, `text-ink`, `border-line`, `text-crit`); never raw hex or `rgba()` in components.
- **Do** keep one primary action per screen; make it the largest and use `crit` only for danger.
- **Do** pair colour with an icon or text (checked = colour + check, not colour alone).
- **Don't** use `crit` for decoration or `peds` outside the pediatric badge/toggle.
- **Don't** put white text on `panel`-coloured surfaces in light mode; use `ink`/`mute`.
- **Don't** animate width/height, disable focus rings, or use hover-only affordances.
- **Don't** use emoji as icons; lucide-react only, one stroke width per layer.

## RTL

Logical utilities only: `ms/me`, `ps/pe`, `start/end`, `text-start/text-end`, `border-s/border-e`.
No physical `ml/mr/left/right` (`rtlClasses.test.ts` enforces this). Instructor-entered text
(cases, identity) renders with `dir="auto"`; Arabic UI keeps RTL layout even when the content is
English. Numbers and clocks stay LTR (`dir="ltr"` on the clock) so digits and separators do not
mirror. Arabic body text gets line-height 1.6 and the system Arabic font stack.
