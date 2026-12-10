import type { ReactNode } from 'react';

export interface BannerProps {
  tone: 'crit' | 'warn' | 'cyber' | 'good';
  children: ReactNode;
  role?: 'status' | 'alert' | 'note';
}

const TONE: Record<BannerProps['tone'], string> = {
  crit: 'border-crit/60 bg-crit/10 text-crit',
  warn: 'border-warn/60 bg-warn/10 text-warn',
  cyber: 'border-cyber/60 bg-cyber/10 text-cyber',
  good: 'border-good/60 bg-good/10 text-good',
};

/** Inline status strip for one short message; the tone never carries the meaning alone. */
export function Banner({ tone, children, role = 'status' }: BannerProps) {
  return (
    <div role={role} className={`rounded-xl border px-3 py-2 text-sm font-semibold ${TONE[tone]}`}>
      {children}
    </div>
  );
}
