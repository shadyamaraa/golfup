// Whether the club's list of devices has this phone, for a tournament's
// score entry (10): the database takes a tournament's strokes from a listed
// phone, so the steppers wait for the answer (src/data/device).
//
// A tournament's page lists the phone when it is opened, so the answer is
// usually there before the screen is. Where it is not, what the phone keeps
// from an earlier day answers first — a member listed yesterday marks a card
// today before the phone finds the network — and the list's own answer
// follows: asked when the screen opens, and again each time the connection
// comes back.
import { useCallback, useEffect, useRef, useState } from 'react';
import { forgetDevice, heldDevice, knownDevice, listDevice, type DeviceAccess, type DeviceRole } from '../data/device';
import type { Listed } from '../data/listed-device';
import { onConnected } from '../data/tournament-scores';

/** null: being asked. */
export type DeviceState = DeviceAccess['state'] | null;

/** An asking that lasts this long is said on the screen; a shorter one is not worth a line that comes and goes. */
export const ASKING_SAID_AFTER_MS = 600;

export type Device = {
  state: DeviceState;
  /** The role the list has the phone under; null unless it is listed. */
  role: DeviceRole | null;
  /** While being asked: whether to say so — at once after the member's own press, and otherwise once it has lasted. */
  said: boolean;
  /** The member's own press: asked anew, and seen to be. */
  again: () => void;
  /**
   * The database refused a stroke: whatever the phone thought of its place
   * in the list no longer holds. It is dropped and asked anew — the stroke
   * itself is not sent again.
   */
  refused: () => void;
};

type Seen = { state: DeviceState; role: DeviceRole | null };
const ASKING: Seen = { state: null, role: null };

export function useDevice(member: Listed | null | undefined): Device {
  const [seen, setSeen] = useState<Seen>(() => {
    const role = heldDevice(member);
    return role ? { state: 'ok', role } : ASKING;
  });
  const [late, setLate] = useState(false);
  // Each ask has its number, and an answer is taken only while no later ask has been made.
  const asks = useRef(0);
  // The list has answered, or the member asked for it anew: what the phone keeps from before no longer speaks.
  const told = useRef(false);

  const ask = useCallback((again = false) => {
    const mine = ++asks.current;
    listDevice(member, again).then((got) => {
      if (asks.current !== mine) return;
      told.current = true;
      setSeen(got.state === 'ok' ? got : { state: got.state, role: null });
    });
  }, [member]);

  useEffect(() => {
    let on = true;
    knownDevice(member).then((role) => { if (on && role && !told.current) setSeen({ state: 'ok', role }); });
    ask();
    // Told at once what the connection is — with one, that is the ask just made over again, and the two are one
    // question — and from then on each time it comes back. What is on the screen stays until the answer is in.
    const off = onConnected((connected) => { if (on && connected) ask(); });
    return () => { on = false; off(); };
  }, [member, ask]);

  useEffect(() => {
    const timer = setTimeout(() => setLate(true), ASKING_SAID_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  const again = useCallback(() => {
    told.current = true;
    setLate(true);
    setSeen(ASKING);
    ask(true);
  }, [ask]);

  const refused = useCallback(() => {
    forgetDevice(member);
    told.current = true;
    setLate(true);
    setSeen(ASKING);
    ask(true);
  }, [member, ask]);

  return { state: seen.state, role: seen.role, said: seen.state === null && late, again, refused };
}
