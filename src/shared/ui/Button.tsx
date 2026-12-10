import type { LucideIcon } from 'lucide-react';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonStyles';

export interface ButtonProps {
  label: string;
  sub?: string;
  icon?: LucideIcon;
  variant?: ButtonVariant;
  size?: ButtonSize;
  onClick?: () => void;
  disabled?: boolean;
  pressed?: boolean;
  type?: 'button' | 'submit';
  /** Layout only (margins, grid spans) — never colours. */
  className?: string;
}

/**
 * The one action button. Gloved-hand target sizes come from buttonStyles (`action` = 64 px);
 * colours are tokens only, and every state — including keyboard focus — is visible.
 */
export function Button({
  label,
  sub,
  icon: Icon,
  variant = 'neutral',
  size = 'action',
  onClick,
  disabled,
  pressed,
  type = 'button',
  className = '',
}: ButtonProps) {
  return (
    <button
      type={type}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={[buttonClass(variant, size, { pressed, disabled }), className].join(' ').trim()}
    >
      {Icon ? <Icon className="h-7 w-7 shrink-0" strokeWidth={2.4} aria-hidden /> : null}
      <span className="flex min-w-0 flex-col">
        <span className="text-lg font-bold leading-tight">{label}</span>
        {sub ? <span className="text-xs font-medium leading-tight opacity-80">{sub}</span> : null}
      </span>
    </button>
  );
}
