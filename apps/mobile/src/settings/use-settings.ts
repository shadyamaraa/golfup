// What the form for a member's own details (20 · Тохиргоо) reads, and what
// it sends:
//   · both halves of the member's record, afresh, once: when the form
//     opens — and again only where that failed and the member asks. What
//     they have typed is never read over;
//   · the club's circles as the app has them, to name the member's own;
//   · a save, by the shared steps (@ubgolf/core/member-settings:
//     saveSettings): the connection, the usernames where the member takes
//     another, the server for a new password, the one write of the changed
//     places, then the session's reading of the member again for every
//     screen and, where their GHIN® number is another now, the server's
//     reading of GHIN® in the background;
//   · who GHIN® has under the number in the field, when the member asks.
//
// A save is REAL, a new password is, and both askings reach the real GHIN®
// service through the real server (data/settings.ts, data/ghin.ts): none
// of this is ever run against a real member from a test or a dev container.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { saveSettings } from '@ubgolf/core/member-settings';
import { BUILTIN_CIRCLES, loadCircles, type Circle } from '../data/circles';
import { connectedWithin } from '../data/connection';
import { askGhinGolfer, askGhinIndex } from '../data/ghin';
import { forgetOwnRecord } from '../data/members';
import { loadOwnHalves, loadUsersNow, setOwnPassword, writeOwnHalves } from '../data/settings';
import { within } from '../data/within';
import { useSlow } from '../ui/use-slow';
import {
  checkAnswer, checkRefused, checkStart, openForm, readSettings, savedSettings, withChange,
  type Check, type Form, type Outcome, type Refused, type Settings,
} from './settings-model';

// How long the server is waited for: to set a password, and to look a number up at GHIN® (it signs in there first).
const ASK_WAIT_MS = 45 * 1000;
// How long a save waits for the session to have read the member again before it says it is done: the reading goes on.
const REFRESH_WAIT_MS = 4 * 1000;

const IDLE: Check = { state: 'idle' };

/** The record the form opened on, and the form as it stands. */
type Opened = { base: Settings; form: Form };

/**
 * The form of the member signed in as `memberId`. `refresh` is the
 * session's: it reads the member again for every screen.
 *
 * `state`: 'reading' until the record has answered, 'failed' where it could
 * not be read — `again` reads it once more — and 'ready' from then on, with
 * `base` and `form`. `slowRead`: the reading has been waited for long.
 *
 * `change` takes what was typed or chosen, each field as it takes it
 * (settings-model.ts: withChange); nothing is taken while a save is on its
 * way. `save` saves the form as it stands: `busy` while it does, `slow`
 * once that has lasted, then either `refused` — why it did not go ahead —
 * or `saved`, with the form opened anew on the record as it is now. Both
 * are forgotten at the next change. Where the server set the new password
 * and the record then could not be written, the password leaves the form:
 * it is the member's password already.
 *
 * `check` is where looking the GHIN® number up stands, `askCheck` the press
 * of its button.
 */
export function useSettings(memberId: string, refresh: () => Promise<unknown>): {
  state: 'reading' | 'failed' | 'ready'; slowRead: boolean; again: () => void;
  base: Settings | null; form: Form | null; circles: Circle[];
  change: (part: Partial<Form>) => void; save: () => void; busy: boolean; slow: boolean; refused: Refused | null; saved: boolean;
  check: Check; askCheck: () => void;
} {
  const [run, setRun] = useState(0);
  const [opened, setOpened] = useState<Opened | null>(null);
  const [failedRun, setFailedRun] = useState(-1);
  const [circles, setCircles] = useState<Circle[]>(BUILTIN_CIRCLES);
  const [busy, setBusy] = useState(false);
  // Each press of «Хадгалах» is a run: a wait of its own, slow or not.
  const [saveRun, setSaveRun] = useState(0);
  const [refused, setRefused] = useState<Refused | null>(null);
  const [saved, setSaved] = useState(false);
  const [check, setCheck] = useState<Check>(IDLE);
  const saving = useRef(false);
  const checkRun = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => {
    let on = true;
    loadOwnHalves(memberId).then(
      ({ pub, priv }) => {
        if (!on) return;
        const base = readSettings(pub, priv, memberId);
        // No record: there is nothing to set (the session will have the member out at its next reading).
        if (!base) { setFailedRun(run); return; }
        // A form that is open stays as the member has it.
        setOpened(was => was ?? { base, form: openForm(base) });
      },
      () => { if (on) setFailedRun(run); },
    );
    // The circles are named where they can be read; where they cannot, a circle is named by its id.
    loadCircles().then((list) => { if (on) setCircles(list); }, () => {});
    return () => { on = false; };
  }, [memberId, run]);

  const again = useCallback(() => setRun(r => r + 1), []);

  const change = useCallback((part: Partial<Form>) => {
    if (saving.current) return;
    setOpened(was => (was ? { base: was.base, form: withChange(was.form, part) } : was));
    setRefused(null);
    setSaved(false);
  }, []);

  const io = useMemo(() => ({
    connected: () => connectedWithin(),
    loadUsers: () => loadUsersNow(),
    // The wait is given up after a while; the server may set the password all the same (settings-model.ts says so).
    setPassword: (password: string) => within(ASK_WAIT_MS, setOwnPassword(password)),
    write: (writes: Record<string, unknown>) => writeOwnHalves(memberId, writes),
    refresh: () => {
      // What the app keeps of the member's own record elsewhere is read anew by whoever needs it next.
      forgetOwnRecord(memberId);
      return within(REFRESH_WAIT_MS, refresh());
    },
    askGhin: () => askGhinIndex(),
  }), [memberId, refresh]);

  const save = useCallback(() => {
    if (saving.current || !opened) return;
    const { base, form } = opened;
    saving.current = true;
    setRefused(null);
    setSaved(false);
    setSaveRun(r => r + 1);
    setBusy(true);
    (saveSettings({ io, id: memberId, base, form }) as Promise<Outcome>)
      // Nothing the steps foresee: told as a record that was not written.
      .catch((error: unknown): Outcome => ({ ok: false, why: 'write', passwordSet: false, error }))
      .then((out) => {
        saving.current = false;
        // Left while it was on its way: the save was made or not all the same, and there is no page to say so on.
        if (!alive.current) return;
        setBusy(false);
        if (!out.ok) {
          if (out.why === 'password' || out.why === 'write') {
            const why = out.error as { code?: unknown; message?: unknown } | null | undefined;
            console.warn(`settings, ${out.why}:`, why?.code || why?.message || why);
          }
          // The password did change: it is not sent again with the next try, which has only the record left to write.
          if (out.why === 'write' && out.passwordSet) setOpened(was => (was ? { base: was.base, form: withChange(was.form, { password: '' }) } : was));
          setRefused(out);
          return;
        }
        if (out.nothing) return;
        // The form opens anew on the record as it is now: nothing in it is changed, and no password stands in it.
        const next = savedSettings(base, form);
        setOpened({ base: next, form: openForm(next) });
        setSaved(true);
      });
  }, [io, memberId, opened]);

  const askCheck = useCallback(() => {
    if (!opened) return;
    const start = checkStart(check, opened.form.ghinNumber);
    if (!start) return;
    if ('check' in start) { setCheck(start.check); return; }
    const number = start.ask;
    checkRun.current += 1;
    const mine = checkRun.current;
    setCheck({ state: 'asking', of: number });
    within(ASK_WAIT_MS, askGhinGolfer(number)).then(
      (answer) => { if (alive.current && checkRun.current === mine) setCheck(checkAnswer(number, answer)); },
      (why) => {
        console.warn('GHIN check:', (why as { code?: string })?.code || (why as Error)?.message || why);
        if (alive.current && checkRun.current === mine) setCheck(checkRefused(number, why));
      },
    );
  }, [check, opened]);

  const state = opened ? 'ready' : failedRun === run ? 'failed' : 'reading';
  const slowRead = useSlow(state === 'reading', run);
  const slow = useSlow(busy, saveRun);
  return {
    state, slowRead, again,
    base: opened ? opened.base : null, form: opened ? opened.form : null, circles,
    change, save, busy, slow, refused, saved, check, askCheck,
  };
}
