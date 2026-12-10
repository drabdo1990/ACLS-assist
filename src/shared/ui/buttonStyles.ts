export type ButtonVariant = 'primary' | 'crit' | 'warn' | 'good' | 'cyber' | 'neutral' | 'ghost';
/** action ≥ 64 px (clinical), regular ≥ 48 px, compact ≥ 44 px (non-clinical only). */
export type ButtonSize = 'action' | 'regular' | 'compact';

/** Tokens only: no raw hex or rgba. Every variant carries the keyboard focus ring. */
const BASE =
  'touch-hit select-none relative flex w-full items-center gap-3 rounded-2xl border px-4 text-start transition-[transform,background-color,border-color,opacity] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-bright focus-visible:ring-offset-2 focus-visible:ring-offset-bg';

const SIZE: Record<ButtonSize, string> = {
  action: 'min-h-[64px]',
  regular: 'min-h-[48px]',
  compact: 'min-h-[44px]',
};

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'border-cyber bg-cyber/20 text-cyber hover:bg-cyber/30',
  crit: 'border-crit/80 bg-crit/15 text-crit hover:bg-crit/25',
  warn: 'border-warn/75 bg-warn/15 text-warn hover:bg-warn/25',
  good: 'border-good/75 bg-good/15 text-good hover:bg-good/25',
  cyber: 'border-cyber/70 bg-cyber/15 text-cyber hover:bg-cyber/25',
  neutral: 'border-line bg-panel2 text-ink hover:border-line-bright hover:bg-panel3',
  ghost: 'border-line/90 bg-panel/60 text-ink hover:border-line-bright hover:bg-panel2/60',
};

export function buttonClass(
  v: ButtonVariant,
  s: ButtonSize,
  opts: { pressed?: boolean; disabled?: boolean } = {},
): string {
  return [
    BASE,
    SIZE[s],
    VARIANT[v],
    opts.pressed ? 'border-line-bright bg-panel3 ring-1 ring-line-bright' : '',
    opts.disabled ? 'pointer-events-none opacity-40' : '',
  ]
    .filter(Boolean)
    .join(' ');
}
