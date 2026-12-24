// What the create wizard and a tournament's own page share: the people a
// roster is picked from, a picture kept in the record, the course with its
// tees, and small pieces of a form.
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { courseTees } from '@ubgolf/core/courses';
import { COURSES } from '@ubgolf/core/strokeplay';
import { readPeople } from '../data/tournaments';
import { t, type Key } from '../i18n';
import { MOST_HCP, MOST_TEAM_HCP } from '../model/tournament-draft';
import { offered, peopleFrom, type Person } from '../model/tournaments';
import { Find, type Offer } from '../ui/find';
import { pictureWithin, type Bounds } from '../ui/picture';

/** A match's format, as it is named. */
export const FORMAT_WORDS: Record<string, Key> = { FOURSOMES: 'tnTypeFoursome', FOURBALL: 'tnTypeFourball', SINGLES: 'tnSingles' };

// ---- The people ----

export type People = { list: Person[] | null; byId: Map<string, Person>; failed: boolean; load: () => void };
// Read once for as long as the page is open; the wizard hands it on to the editor that opens after it.
let last: Person[] | null = null;

/** The members, read when first asked for. `failed`: they could not be, and `load` tries again. */
export function usePeople(): People {
  const [list, setList] = useState<Person[] | null>(last);
  const [failed, setFailed] = useState(false);
  const open = useRef(true);
  const load = () => {
    setFailed(false);
    readPeople().then(({ users, ghin }) => { last = peopleFrom(users, ghin); if (open.current) setList(last); }, () => { if (open.current) setFailed(true); });
  };
  useEffect(() => { open.current = true; load(); return () => { open.current = false; }; }, []);
  const byId = useRef<{ of: Person[] | null; map: Map<string, Person> }>({ of: null, map: new Map() });
  if (byId.current.of !== list) byId.current = { of: list, map: new Map((list ?? []).map(p => [p.id, p])) };
  return { list, byId: byId.current.map, failed, load };
}

/** A member's Handicap Index as the page shows it beside their name: a hint, not a handicap to play off. */
export const indexWord = (p: Person | undefined): string => (!p?.index ? '' : t(p.trial ? 'tnIndexTrial' : 'tnIndex', { hi: p.index }));

/** The field a member is added to a roster with. */
export function MemberFind({ people, taken, onPick, onGuest, label, disabled }: {
  people: People; taken: (id: string) => boolean; onPick: (p: Person) => void; onGuest?: (name: string) => void; label: string; disabled?: boolean;
}) {
  const offers = (query: string): Offer[] => offered(people.list ?? [], query, taken).map(p => ({ key: p.id, name: p.name, note: indexWord(p) }));
  return (
    <>
      <Find
        label={label} placeholder={people.list ? label : t('loading')} offers={offers} none={t('tnNobody')} disabled={disabled || (!people.list && !onGuest)}
        onPick={(id) => { const p = people.byId.get(id); if (p) onPick(p); }}
        other={onGuest ? q => t('tnAddGuest', { name: q }) : undefined} onOther={onGuest}
      />
      {people.failed ? <p className="error" role="alert">{t('tnPeopleFailed')} <button type="button" className="link" onClick={people.load}>{t('tnRetry')}</button></p> : null}
    </>
  );
}

// ---- A form's pieces ----

export function Labelled({ word, className, hint, error, children }: { word: string; className?: string; hint?: ReactNode; error?: ReactNode; children: ReactNode }) {
  return (
    <div className={className ? `field ${className}` : 'field'}>
      <label>{word}{children}</label>
      {error ? <span className="error" role="alert">{error}</span> : hint ? <span className="quiet">{hint}</span> : null}
    </div>
  );
}

/** One of a few, all of them in sight. */
export function Choose<V extends string>({ word, value, options, onChange, disabled }: {
  word: string; value: V; options: readonly { value: V; label: string }[]; onChange: (v: V) => void; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="field">
      <span className="field-label" id={id}>{word}</span>
      <div className="pills" role="group" aria-labelledby={id}>
        {options.map(o => <button key={o.value} type="button" aria-pressed={o.value === value} disabled={disabled} onClick={() => onChange(o.value)}>{o.label}</button>)}
      </div>
    </div>
  );
}

/**
 * A handicap entered by hand: '' is none. The field keeps what is typed
 * («12.» on the way to «12.4») and hands over a number, or null.
 */
export function HcpField({ value, team, label, onChange, disabled }: { value: number | null | undefined; team?: boolean; label: string; onChange: (hcp: number | null) => void; disabled?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = typed ?? (value === null || value === undefined ? '' : String(value));
  const wrong = value !== null && value !== undefined && !(value >= 0 && value <= (team ? MOST_TEAM_HCP : MOST_HCP));
  return (
    <input
      className="hcp" inputMode="decimal" aria-label={label} aria-invalid={wrong || undefined} maxLength={5} value={shown} disabled={disabled} placeholder="–"
      onChange={(e) => {
        const next = e.target.value.replace(',', '.');
        if (!/^\d{0,3}(\.\d?)?$/.test(next)) return;
        setTyped(next);
        onChange(next === '' || next === '.' ? null : Number(next));
      }}
      onBlur={() => setTyped(null)}
    />
  );
}

/** A whole number typed: null for none. */
export function NumberField({ value, label, onChange, most = 3, disabled, invalid }: { value: number | null; label?: string; onChange: (n: number | null) => void; most?: number; disabled?: boolean; invalid?: boolean }) {
  return (
    <input
      inputMode="numeric" aria-label={label} aria-invalid={invalid || undefined} maxLength={most} value={value ?? ''} disabled={disabled}
      onChange={(e) => { const next = e.target.value.replace(/\D/g, ''); onChange(next === '' ? null : Number(next)); }}
    />
  );
}

// ---- The pictures a tournament keeps (V1: tournament-media.js, matchplay-admin.js) ----

export const LOGO: Bounds = { side: 192, most: 80_000, as: 'image/webp', quality: 0.85 };
export const TEAM_LOGO: Bounds = { side: 96, most: 80_000, as: 'image/webp', quality: 0.85 };
export const SPONSOR_LOGO: Bounds = { side: 640, most: 160_000, as: 'image/webp', quality: 0.85 };
export const COVER: Bounds = { side: 960, most: 240_000, as: 'image/jpeg', quality: 0.72 };
export const GUIDE: Bounds = { side: 1000, most: 260_000, as: 'image/jpeg', quality: 0.8 };

/** A picture of the record: the one it has, and the ways to choose another and to take it out. */
export function PictureField({ word, value, bounds, onChange, hint, wide, small, disabled }: {
  word: string; value: string | null | undefined; bounds: Bounds; onChange: (v: string | null) => void; hint?: string; wide?: boolean; small?: boolean; disabled?: boolean;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [wrong, setWrong] = useState<Key | null>(null);
  const take = async (picked: File | undefined) => {
    if (!picked) return;
    setWrong(null);
    try { onChange(await pictureWithin(picked, bounds)); } catch (e) { setWrong(e instanceof Error && e.message === 'too-big' ? 'tnPictureBig' : 'tnPictureBad'); }
  };
  return (
    <div className={`field tn-picture${wide ? ' wide' : ''}${small ? ' small' : ''}`}>
      {small ? null : <span className="field-label">{word}</span>}
      <div className="tn-picture-row">
        <span className="tn-frame">{value ? <img src={value} alt="" /> : null}</span>
        <button type="button" className="secondary" disabled={disabled} aria-label={`${word}: ${t(value ? 'tnPictureChange' : 'tnPictureChoose')}`} onClick={() => file.current?.click()}>{t(value ? 'tnPictureChange' : 'tnPictureChoose')}</button>
        {value ? <button type="button" className="secondary" disabled={disabled} aria-label={`${word}: ${t('tnPictureOut')}`} onClick={() => onChange(null)}>{t('tnPictureOut')}</button> : null}
        <input ref={file} type="file" accept="image/*" hidden aria-hidden="true" tabIndex={-1} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {wrong ? <span className="error" role="alert">{t(wrong)}</span> : hint ? <span className="quiet">{hint}</span> : null}
    </div>
  );
}

// ---- The course and its tees ----

type Tee = { key: string; label: string; rating: number | null; slope: number | null };
export const teesOf = (course: string) => courseTees(course) as Tee[];
export const teeWord = (tee: Tee) => (tee.rating && tee.slope ? `${tee.label} (${tee.rating}/${tee.slope})` : tee.label);

export function CourseSelect({ value, onChange, disabled }: { value: string; onChange: (key: string) => void; disabled?: boolean }) {
  const list = COURSES as { key: string; name: string; par: number }[];
  return (
    <select value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
      <option value="">{t('tnCourseOther')}</option>
      {list.map(c => <option key={c.key} value={c.key}>{c.name} · PAR {c.par}</option>)}
      {value && !list.some(c => c.key === value) ? <option value={value}>{value}</option> : null}
    </select>
  );
}
/** `none`: what choosing no tee is called. */
export function TeeSelect({ course, value, none, onChange, disabled }: { course: string; value: string; none: string; onChange: (key: string) => void; disabled?: boolean }) {
  const tees = teesOf(course);
  return (
    <select value={value} disabled={disabled} onChange={e => onChange(e.target.value)}>
      <option value="">{none}</option>
      {tees.map(x => <option key={x.key} value={x.key}>{teeWord(x)}</option>)}
      {value && !tees.some(x => x.key === value) ? <option value={value}>{value}</option> : null}
    </select>
  );
}
