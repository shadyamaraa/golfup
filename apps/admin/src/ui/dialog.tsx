// A form that adds or edits one record, in a window at the middle of the
// page: the page behind it is dimmed and cannot be pressed while it is
// open. Escape closes it where it may be closed, and Tab stays inside it.
// A press on the dimmed page does not close it: what was typed is not lost
// to a slip of the mouse. What stands inside is the page's own panel
// (`aside`), drawn as the window.
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';

const REACHED = 'a[href], button:not(:disabled), input:not(:disabled):not([hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function Dialog({ label, onClose, wide, children }: {
  label: string;
  /** Closes it; null while it may not be closed (a change is on its way). */
  onClose: (() => void) | null;
  wide?: boolean; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const openedBy = useRef<HTMLElement | null>(null);
  // The page behind does not scroll under the window.
  useEffect(() => {
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = 'hidden';
    return () => { root.style.overflow = before; };
  }, []);
  // The keyboard goes into the window when it opens, unless a field of it has taken it already, and back to
  // what opened it when it closes, unless the page has put it somewhere itself.
  useEffect(() => {
    const el = box.current;
    // What opened it is what held the keyboard before the window did (an effect may run twice while developing).
    const at = document.activeElement;
    if (at instanceof HTMLElement && !el?.contains(at)) openedBy.current = at;
    const opener = openedBy.current;
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>('input:not(:disabled):not([hidden]), select:not(:disabled), textarea:not(:disabled)') ?? el).focus();
    return () => {
      const at = document.activeElement;
      if ((at === null || at === document.body) && opener?.isConnected) opener.focus();
    };
  }, []);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      if (onClose) { e.stopPropagation(); onClose(); }
      return;
    }
    if (e.key !== 'Tab' || !box.current) return;
    const reached = [...box.current.querySelectorAll<HTMLElement>(REACHED)].filter(el => el.offsetParent !== null);
    if (reached.length === 0) return;
    const first = reached[0];
    const last = reached[reached.length - 1];
    const at = document.activeElement;
    if (e.shiftKey ? at === first || !box.current.contains(at) : at === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };
  return (
    <div ref={box} className={wide ? 'scrim wide' : 'scrim'} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={onKeyDown}>
      {children}
    </div>
  );
}
