// What the form for a coach's own words (16d · Миний танилцуулга) reads,
// and what it sends:
//   · the member's own record among the coaches, live for as long as the
//     form is looked at. Its first answer opens the form, and what the
//     coach has typed since is never read over; every later answer only
//     tells whether the member is still a coach taking bookings, and is
//     what a save is checked against;
//   · a save, by the shared step (@ubgolf/core/coach-desk: saveProfile):
//     the connection first, then the one write of the record's own places.
//
// A save is REAL: what it writes is what every member reads on the coach's
// page from then on, and the prices are those of the times the coach opens
// next. None of this is ever run against a real coach from a test or a dev
// container.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { onServerClock } from '../data/clock';
import { onCoach } from '../data/coaching';
import { save as saveWords } from '../data/desk-changes';
import { useSlow } from '../ui/use-slow';
import { isChanged, openForm, readWords, withChange, type Words, type WordsForm, type WordsWhy } from './own-words-model';

/** The record the form opened on, and the form as it stands. */
type Opened = { base: Words; form: WordsForm };

/**
 * The form of the member signed in as `memberId`.
 *
 * `state`: 'reading' until the record has answered; 'failed' where it could
 * not be read — `again` reads it once more; 'none' where the member is not
 * a coach taking bookings, or no longer is; and 'ready' from then on, with
 * `base` and `form`. `slowRead`: the reading has been waited for long.
 *
 * `change` takes what was typed, each field as it takes it
 * (own-words-model.ts: withChange); nothing is taken while a save is on
 * its way. `save` saves the form as it stands: `busy` while it does, `slow`
 * once that has lasted, then either `refused` — why it was not made — or
 * `saved`, with the form opened anew on what was saved. Both are forgotten
 * at the next change.
 */
export function useOwnWords(memberId: string): {
  state: 'reading' | 'failed' | 'none' | 'ready'; slowRead: boolean; again: () => void;
  base: Words | null; form: WordsForm | null;
  change: (part: Partial<WordsForm>) => void; save: () => void; busy: boolean; slow: boolean; refused: WordsWhy | null; saved: boolean;
} {
  // How far the database's clock is ahead of the phone's: a save is stamped by it.
  const ahead = useRef(0);
  useEffect(() => onServerClock((ms) => { ahead.current = ms; }), []);

  // Each start-over is a run: a failure belongs to the run it happened in.
  const [run, setRun] = useState(0);
  const [failedRun, setFailedRun] = useState(-1);
  // The record as the database has it now — null for none — and whether it is a coach's who takes bookings; null until it has answered.
  const [got, setGot] = useState<{ coach: unknown; is: boolean } | null>(null);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [busy, setBusy] = useState(false);
  // Each press of «Хадгалах» is a run: a wait of its own, slow or not.
  const [saveRun, setSaveRun] = useState(0);
  const [refused, setRefused] = useState<WordsWhy | null>(null);
  const [saved, setSaved] = useState(false);
  const saving = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useFocusEffect(useCallback(() => {
    if (!memberId) return undefined;
    return onCoach(
      memberId,
      (value) => {
        const coach: unknown = value ?? null;
        const base = readWords(coach, memberId, Date.now() + ahead.current);
        setGot({ coach, is: base !== null });
        // A form that is open stays as the coach has it.
        if (base) setOpened(was => was ?? { base, form: openForm(base) });
      },
      () => setFailedRun(run),
    );
  }, [memberId, run]));

  const again = useCallback(() => {
    setGot(null);
    setRun(r => r + 1);
  }, []);

  const change = useCallback((part: Partial<WordsForm>) => {
    if (saving.current) return;
    setOpened(was => (was ? { base: was.base, form: withChange(was.form, part) } : was));
    setRefused(null);
    setSaved(false);
  }, []);

  const save = useCallback(() => {
    if (saving.current || !opened || !isChanged(opened.base, opened.form)) return;
    const { form } = opened;
    saving.current = true;
    setRefused(null);
    setSaved(false);
    setSaveRun(r => r + 1);
    setBusy(true);
    saveWords({
      coach: got?.coach, coachId: memberId, now: Date.now() + ahead.current,
      input: { bio: form.bio, place: form.place, price30: form.price30, price60: form.price60 },
    })
      // Nothing the step foresees: told as a record that was not written.
      .catch((): { ok: false; why: WordsWhy } => ({ ok: false, why: 'refused' }))
      .then((out) => {
        saving.current = false;
        // Left while it was on its way: the save was made or not all the same, and there is no form to say so on.
        if (!alive.current) return;
        setBusy(false);
        if (!out.ok) { setRefused(out.why); return; }
        // The form opens anew on what was saved: nothing in it is changed.
        setOpened({ base: out.profile, form: openForm(out.profile) });
        setSaved(true);
      });
  }, [got, memberId, opened]);

  const failed = failedRun === run;
  // No coach taking bookings: said as soon as the record says so, whatever the form held.
  const state = failed ? 'failed' : got && !got.is ? 'none' : opened ? 'ready' : 'reading';
  const slowRead = useSlow(state === 'reading', run);
  const slow = useSlow(busy, saveRun);
  return {
    state, slowRead, again,
    base: opened ? opened.base : null, form: opened ? opened.form : null,
    change, save, busy, slow, refused, saved,
  };
}
