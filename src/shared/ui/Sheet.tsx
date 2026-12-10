import { useEffect, useId, useRef, type ReactElement, type ReactNode } from 'react';
import { X } from 'lucide-react';

export interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  closeLabel: string;
}

/**
 * Full-screen sheet: aria-modal dialog, Escape closes, focus moves to the title on open and
 * returns to the element that opened it on close. Children are the sheet body.
 */
export function Sheet({ open, title, onClose, children, closeLabel }: SheetProps): ReactElement | null {
  const titleId = useId();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    titleRef.current?.focus();
    // Keep keyboard focus inside the modal: a sheet blocks the HUD, including Start code.
    const focusables = () =>
      Array.from(
        containerRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === titleRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      } else if (!(active instanceof Node) || !containerRef.current?.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div ref={containerRef} role="dialog" aria-modal="true" aria-labelledby={titleId} className="fixed inset-0 z-40 overflow-y-auto bg-bg">
      <div className="safe-top sticky top-0 z-10 border-b border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2">
          <h2 id={titleId} ref={titleRef} tabIndex={-1} className="text-base font-bold text-ink focus:outline-none">
            {title}
          </h2>
          <button
            type="button"
            aria-label={closeLabel}
            onClick={onClose}
            className="touch-hit ms-auto flex h-12 w-12 items-center justify-center rounded-full border border-line text-mute hover:border-line-bright hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-line-bright focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>
      {children}
    </div>
  );
}
