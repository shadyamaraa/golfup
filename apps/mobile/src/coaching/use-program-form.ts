// What the form a coach adds a program with, or changes one of their own
// (16d · Сургалт нэмэх, Засах), reads, and what it sends:
//   · the member's own record among the coaches, and what is kept at the
//     program's place, both live for as long as the form is looked at.
//     Their first answers open the form, and what the coach has typed
//     since is never read over; every later answer is what a save is
//     checked against — whether the member is still a coach taking
//     bookings, and what there is at the place by then;
//   · the program's poster, once, where the program the form opened on has
//     one: the first step shows it, the small picture in its place until
//     it has come;
//   · a picture chosen from those on the phone, made into the poster and
//     its small picture (poster-pick.ts). Nothing of it is sent before the
//     form is saved;
//   · a save, by the shared step (@ubgolf/core/program-form: saveProgram):
//     the connection first, then the program whole and, where the poster
//     changes, the poster, in one write.
//
// A new program is given its key as the form opens, not at the press: a
// second press, after one that was not let through, writes the same place
// and not a second program (V1 makes a key at every press).
//
// A save is REAL: what it writes is what every member reads of the program
// from then on, where it is shown. None of this is ever run against a real
// coach's programs from a test or a dev container.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { programId as newProgramKey } from '@ubgolf/core/coaching-programs';
import { isAddress } from '@ubgolf/core/member-coaching';
import { onServerClock } from '../data/clock';
import { loadPoster, onCoach, onProgram } from '../data/coaching';
import { saveProgram } from '../data/desk-changes';
import { useSlow } from '../ui/use-slow';
import { MAY_NOT_ANSWER, pickPoster } from './poster-pick';
import {
  formOpening, inputOf, isCoachNow, posterOf, withPicked, withoutPoster, type Draft, type FormWhy, type Stored,
} from './program-form-model';

/** The program the form opened on — null for a new one — and the form as it stands. */
type Opened = { stored: Stored | null; draft: Draft };
/** What has answered so far, each as the database handed it over (null for nothing there), and the form once it is open. */
type Read = { coach?: unknown; program?: unknown; opened: Opened | null };

/**
 * The form of the member signed in as `memberId`: for a new program where
 * `editId` is null, else for the program of theirs kept under it.
 *
 * `state`: 'reading' until the record and the program's place have
 * answered; 'failed' where one could not be read — `again` reads once
 * more; 'none' where the member is not a coach taking bookings, or no
 * longer is; 'missing' where the program to change is not there when the
 * form would open; and 'ready' from then on, with `stored` and `draft`.
 * A program removed while its form is open leaves the form as it is: the
 * save says that it is gone. `slowRead`: the reading has been waited for
 * long. `kept` is the program's own poster as it was read for the form:
 * undefined while it is on its way, null for none and for one that could
 * not be read.
 *
 * `change` takes a change to the form (program-form-model.ts); nothing is
 * taken while a save is on its way. `pick` lets the coach choose a
 * picture: `making` from the moment one is chosen until the poster is
 * made of it, then the form has it, or `pickRefused` says why not.
 * `unpick` takes the poster away. `save` saves the form as it stands, for
 * the members to see (`show`) or hidden: `busy` says which while it does,
 * `slow` once that has lasted, then either `refused` — why it was not
 * made — or `done`, what was saved; after `done` nothing more is taken.
 */
export function useProgramForm(memberId: string, editId: string | null): {
  state: 'reading' | 'failed' | 'none' | 'missing' | 'ready'; slowRead: boolean; again: () => void;
  stored: Stored | null; draft: Draft | null; kept: unknown;
  change: (fn: (draft: Draft) => Draft) => void;
  pick: () => void; unpick: () => void; making: boolean; pickRefused: 'big' | 'bad' | null;
  save: (show: boolean) => void; busy: 'show' | 'hide' | null; slow: boolean; refused: FormWhy | null;
  done: { active: boolean; title: string } | null;
} {
  const fresh = editId === null;
  // The key the program is kept under: its own, or one made for a new program as its form opens.
  const [key] = useState(() => editId ?? newProgramKey());
  // A key taken from an address may be none: nothing is asked about such a one, and there is no such program.
  const sound = !!memberId && isAddress(key);

  // How far the database's clock is ahead of the phone's: a save is stamped by it.
  const ahead = useRef(0);
  useEffect(() => onServerClock((ms) => { ahead.current = ms; }), []);

  // Each start-over is a run: a failure belongs to the run it happened in.
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);
  const [read, setRead] = useState<Read>({ opened: null });
  const [kept, setKept] = useState<unknown>(undefined);
  const [making, setMaking] = useState(false);
  const [pickRefused, setPickRefused] = useState<'big' | 'bad' | null>(null);
  const [busy, setBusy] = useState<'show' | 'hide' | null>(null);
  // Each press of a button that saves is a run: a wait of its own, slow or not.
  const [saveRun, setSaveRun] = useState(0);
  const [refused, setRefused] = useState<FormWhy | null>(null);
  const [done, setDone] = useState<{ active: boolean; title: string } | null>(null);
  const saving = useRef(false);
  // The phone's list of pictures is open, or about to be; and a picture chosen from it is being made into the poster.
  const choosing = useRef(false);
  const makingNow = useRef(false);
  // Each opening of the list is a launch: only the last one's answer is taken.
  const launch = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useFocusEffect(useCallback(() => {
    if (!sound) return undefined;
    // An answer is kept; and once both have answered for a coach taking bookings, the form opens — once: a form
    // that is open stays as the coach has it.
    const take = (part: { coach?: unknown; program?: unknown }) => setRead((was) => {
      const next: Read = { ...was, ...part };
      if (next.opened || next.coach === undefined || next.program === undefined) return next;
      const opening = formOpening({ coach: next.coach, program: next.program }, memberId, key, fresh);
      return opening.kind === 'open' ? { ...next, opened: { stored: opening.stored, draft: opening.draft } } : next;
    });
    const failed = () => setFailedRun(run);
    const offs = [
      onCoach(memberId, value => take({ coach: value ?? null }), failed),
      onProgram(memberId, key, value => take({ program: value ?? null }), failed),
    ];
    return () => { for (const off of offs) off(); };
  }, [sound, memberId, key, fresh, run]));

  // The poster of the program the form opened on. One that cannot be read is none: the small picture stands in its place.
  const hasPoster = !!read.opened?.stored?.hasPoster;
  useEffect(() => {
    if (!hasPoster) return undefined;
    let on = true;
    const put = (poster: unknown) => { if (on) setKept(poster ?? null); };
    loadPoster(memberId, key).then(put, () => put(null));
    return () => { on = false; };
  }, [hasPoster, memberId, key]);

  const again = useCallback(() => setRun(r => r + 1), []);

  const change = useCallback((fn: (draft: Draft) => Draft) => {
    if (saving.current) return;
    setRead(was => (was.opened ? { ...was, opened: { stored: was.opened.stored, draft: fn(was.opened.draft) } } : was));
    setRefused(null);
    setPickRefused(null);
  }, []);

  const pick = useCallback(() => {
    if (saving.current || makingNow.current) return;
    // A phone's list always answers: it is not opened twice. A browser's may never say that it was closed.
    if (choosing.current && !MAY_NOT_ANSWER) return;
    launch.current += 1;
    const mine = launch.current;
    choosing.current = true;
    setPickRefused(null);
    pickPoster(() => {
      if (launch.current !== mine || !alive.current) return;
      makingNow.current = true;
      setMaking(true);
    }).then((out) => {
      if (launch.current !== mine) return;
      choosing.current = false;
      makingNow.current = false;
      if (!alive.current) return;
      setMaking(false);
      if (out.kind === 'failed') { setPickRefused(out.why); return; }
      if (out.kind !== 'picked' || saving.current) return;
      setRead(was => (was.opened ? { ...was, opened: { stored: was.opened.stored, draft: withPicked(was.opened.draft, out) } } : was));
      setRefused(null);
    });
  }, []);

  const unpick = useCallback(() => {
    if (saving.current || makingNow.current) return;
    setRead(was => (was.opened ? { ...was, opened: { stored: was.opened.stored, draft: withoutPoster(was.opened.draft, was.opened.stored) } } : was));
    setRefused(null);
    setPickRefused(null);
  }, []);

  const save = useCallback((show: boolean) => {
    const { opened } = read;
    if (saving.current || makingNow.current || !opened) return;
    saving.current = true;
    setRefused(null);
    setSaveRun(r => r + 1);
    setBusy(show ? 'show' : 'hide');
    saveProgram({
      coach: read.coach, coachId: memberId, now: Date.now() + ahead.current,
      program: read.program, programId: key, fresh, input: inputOf(opened.draft), poster: posterOf(opened.draft), show,
    })
      // Nothing the step foresees: told as a program that was not written.
      .catch((): { ok: false; why: FormWhy } => ({ ok: false, why: 'refused' }))
      .then((out) => {
        if (out.ok) {
          // Saved. Nothing more is taken, and the button stays as it is until the form has gone. Left while it was
          // on its way, there is no form to say so on: the desk shows the program as it is kept.
          if (alive.current) setDone({ active: out.active, title: out.title });
          return;
        }
        saving.current = false;
        if (!alive.current) return;
        setBusy(null);
        setRefused(out.why);
      });
  }, [read, memberId, key, fresh]);

  const failed = failedRun === run;
  const answered = read.coach !== undefined && read.program !== undefined;
  // No coach taking bookings: said as soon as the record says so, whatever the form held.
  const state = !sound ? 'missing'
    : failed ? 'failed'
      : read.coach !== undefined && !isCoachNow(read.coach, memberId) ? 'none'
        : read.opened ? 'ready'
          : answered ? 'missing' : 'reading';
  const slowRead = useSlow(state === 'reading', run);
  const slow = useSlow(busy !== null, saveRun);
  return {
    state, slowRead, again,
    stored: read.opened ? read.opened.stored : null, draft: read.opened ? read.opened.draft : null, kept,
    change, pick, unpick, making, pickRefused,
    save, busy, slow, refused, done,
  };
}
