// A field that finds somebody as their name is typed: what fits stands
// under it, the arrows go along it and Enter takes the one marked, so that a
// roster can be typed in without the mouse. Taken, the field is empty again
// for the next.
import { useId, useState, type KeyboardEvent } from 'react';

export type Offer = { key: string; name: string; note?: string };

export function Find({ label, placeholder, offers, none, other, onPick, onOther, disabled }: {
  label: string; placeholder: string;
  /** What fits the words typed, the best first. */
  offers: (query: string) => Offer[];
  /** What is said where nothing does. */
  none: string;
  /** The last line, for a name that is nobody's (a guest); none where it is not given. */
  other?: (query: string) => string;
  onPick: (key: string) => void; onOther?: (query: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const [open, setOpen] = useState(false);
  const typed = query.trim();
  const found = typed ? offers(typed) : [];
  const lines = found.length + (other && typed ? 1 : 0);
  const marked = Math.min(at, Math.max(0, lines - 1));
  const shut = () => { setQuery(''); setAt(0); setOpen(false); };
  const take = (i: number) => {
    if (i < found.length) onPick(found[i].key);
    else if (other && onOther && typed) onOther(typed);
    else return;
    shut();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!lines) return;
      e.preventDefault();
      setOpen(true);
      setAt((marked + (e.key === 'ArrowDown' ? 1 : lines - 1)) % lines);
    } else if (e.key === 'Enter') {
      // Never the form's own button: a name half typed does not send it.
      e.preventDefault();
      // A letter still being put together (Mongolian by an input method) is not a choice.
      if (lines && open && !e.nativeEvent.isComposing) take(marked);
    } else if (e.key === 'Escape' && typed) { e.stopPropagation(); shut(); }
  };
  const shown = open && typed !== '';
  return (
    <div className="find" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <input
        type="text" role="combobox" aria-label={label} aria-expanded={shown} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={shown && lines ? `${id}-${marked}` : undefined}
        autoComplete="off" spellCheck={false} maxLength={80} placeholder={placeholder} value={query} disabled={disabled}
        onChange={(e) => { setQuery(e.target.value); setAt(0); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
      />
      {shown ? (
        <ul id={`${id}-list`} role="listbox" aria-label={label}>
          {found.map((o, i) => (
            <li key={o.key} id={`${id}-${i}`} role="option" aria-selected={i === marked} onMouseDown={e => e.preventDefault()} onMouseEnter={() => setAt(i)} onClick={() => take(i)}>
              <span className="n">{o.name}</span>{o.note ? <span className="quiet">{o.note}</span> : null}
            </li>
          ))}
          {other ? (
            <li id={`${id}-${found.length}`} role="option" aria-selected={marked === found.length} className="other"
              onMouseDown={e => e.preventDefault()} onMouseEnter={() => setAt(found.length)} onClick={() => take(found.length)}>{other(typed)}</li>
          ) : null}
          {lines === 0 ? <li className="quiet none" role="presentation">{none}</li> : null}
        </ul>
      ) : null}
    </div>
  );
}
