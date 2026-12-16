// What the pages that write share (src/pages/news.tsx, food-menu.tsx): a
// button that is held while its change is on its way, where the keyboard
// stands when the answer is in, a typed value that has stood still, and a
// small picture in a list.
import { useEffect, useState } from 'react';

/** How long the database may take to answer before a page says that it is waiting. */
export const SLOW_MS = 8000;
/** How long a typed address stands still before its picture is asked for. */
export const SETTLE_MS = 400;

/**
 * A button's state while something is on its way: every button that asks
 * for a change is disabled, but the one that asked for this (`mine`) is only
 * marked as taken, so that the keyboard stays on it; pressing it again does
 * nothing until the answer is in.
 */
export const held = (locked: boolean, mine: boolean) => ({ disabled: locked && !mine, 'aria-disabled': mine || undefined });

/**
 * Where the keyboard stands when a change is asked for. The answer can be a
 * while coming, and somebody may have gone on to type somewhere else by
 * then. What this gives back says, at the answer, whether the keyboard is
 * still where it was, or nowhere: only then does the page move it.
 */
export function keyboardAt(): () => boolean {
  const at = document.activeElement;
  return () => {
    const now = document.activeElement;
    return now === at || now === null || now === document.body;
  };
}

/** Where the keyboard stands next: named, and gone to once the page is drawn again with it there. */
export function useFocusOn(): (id: string) => void {
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    if (at === null) return;
    document.getElementById(at)?.focus();
    setAt(null);
  }, [at]);
  return setAt;
}

/** A value once it has stood still a while: a preview does not go after an address that is still being typed. */
export function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

/** A small picture at the start of a list's row, about the point `x`, `y` of it (its middle where none is given); one that does not load leaves its place empty. */
export function Thumb({ src, x = 50, y = 50 }: { src: string; x?: number; y?: number }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <span className="no-picture" />;
  return <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" style={{ objectPosition: `${x}% ${y}%` }} onError={() => setBroken(true)} />;
}
