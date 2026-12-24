// The session's work, apart from React and from Firebase so that it can be
// tested with neither: which member the phone is signed in as, kept as the
// phone's identity changes, and read again when a screen asks.
//
// The member is read at this one place, and soundly (@ubgolf/core:
// member-session.js): whatever the record holds, every screen is handed the
// same kind of thing — and nothing the app does not read.
import { sameMember } from '@ubgolf/core/member-session';

/** The signed-in member as every screen reads them (member-session.js: soundMember). */
export type Member = {
  /** The key the member's record is kept at: who the phone is signed in as. */
  id: string;
  firstName: string;
  lastName: string;
  username: string;
  name: string;
  fullName: string;
  gender: '' | 'male' | 'female';
  /** Its digits, or ''. */
  ghinNumber: string;
  role: string;
  status: string;
  createdAt: number | null;
  /** The circles the record names, 'all' among them where it does. */
  communities: string[];
  /** Whole, or ''. */
  phone: string;
  mtbogdCode: string;
  /** Their picture to draw (@ubgolf/core/avatar), or ''. */
  avatar: string;
};

export type Session =
  | { state: 'loading'; member: null }
  | { state: 'signed-out'; member: null }
  | { state: 'signed-in'; member: Member };

/**
 * What came of reading the member again:
 *   'same'        every place reads as it did — the screens keep the member they have
 *   'changed'     the screens are handed the member as they read now
 *   'signed-out'  the member is gone or on hold, and the phone is signed out
 *   'unread'      it could not be read, or nobody is signed in: nothing changes
 */
export type Refreshed = 'same' | 'changed' | 'signed-out' | 'unread';

/** Everything the session does its work through; `U` is the phone's identity as Firebase hands it over. */
export type SessionIo<U> = {
  /** Tells of the phone's identity, at once and at every change; hands back the way to stop. */
  onIdentity: (cb: (user: U | null) => void) => () => void;
  /** The member an identity speaks for, or null. */
  memberIdOf: (user: U | null) => Promise<string | null>;
  /** The member's record as the app reads it, null where there is none; rejects where it cannot be read. */
  loadMember: (id: string) => Promise<Member | null>;
  signOut: () => Promise<unknown>;
  later: (work: () => void, ms: number) => unknown;
  cancel: (timer: unknown) => void;
  warn: (why: unknown) => void;
};

/** How long after a reading failed the member is read again. */
export const READ_AGAIN_MS = 5000;
/** How long after the private half was refused it is asked for once more. */
export const PRIVATE_AGAIN_MS = 500;

/** What a refusal says of itself, as far as it says anything. */
function wordsOf(e: unknown): string {
  try {
    const refusal = e as { code?: unknown; message?: unknown } | null;
    return `${typeof refusal?.code === 'string' ? refusal.code : ''} ${typeof refusal?.message === 'string' ? refusal.message : ''}`;
  } catch {
    return '';
  }
}

/**
 * The private half of the member's own record: what `read` hands over, or
 * null where it cannot be read — the member then has no phone number and no
 * club's code until they are read again. Where the database refuses it, it
 * is asked for once more a moment later: right after a sign-in the
 * connection may still be presenting the identity it had before (V1:
 * readPrivate).
 */
export async function privateHalf(read: () => Promise<unknown>, wait: (ms: number) => Promise<unknown>): Promise<unknown> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      return await read();
    } catch (e) {
      if (attempt > 0 || !/permission/i.test(wordsOf(e))) return null;
      await wait(PRIVATE_AGAIN_MS);
    }
  }
  return null;
}

/**
 * Keep `tell` told of who is signed in, from the first word of the phone's
 * identity on. Hands back the way to stop, and `refresh`: read the member
 * again — after a save of their own details — without a new sign-in.
 */
export function watchSession<U>(io: SessionIo<U>, tell: (session: Session) => void) {
  let alive = true;
  let current: U | null = null;
  let again: unknown;
  // The member the screens have now.
  let held: Member | null = null;
  let reading: Promise<Refreshed> | null = null;

  const set = (session: Session) => {
    held = session.member;
    tell(session);
  };

  /** What a reading comes to: the member let in — or nobody, and then the identity does not stay on the phone. */
  const settle = async (user: U | null, member: Member | null): Promise<Refreshed> => {
    // A member on hold is not let in, as in V1.
    if (member && member.status !== 'hold') {
      if (held && sameMember(held, member)) return 'same';
      set({ state: 'signed-in', member });
      return 'changed';
    }
    set({ state: 'signed-out', member: null });
    // An identity whose member is gone or on hold does not stay on the phone.
    if (user) await io.signOut().catch(() => {});
    return 'signed-out';
  };

  const read = async (user: U | null) => {
    try {
      const id = await io.memberIdOf(user);
      const member = id ? await io.loadMember(id) : null;
      if (!alive || current !== user) return;   // another identity took over while this was read
      await settle(user, member);
    } catch (e) {
      if (!alive || current !== user) return;
      io.warn(e);
      set({ state: 'signed-out', member: null });
      // The record could not be read just now (no network, most likely): the
      // identity is kept, and read again until it can be — with no new sign-in.
      if (user) again = io.later(() => { void read(user); }, READ_AGAIN_MS);
    }
  };

  const stopWatching = io.onIdentity((user) => {
    current = user;
    io.cancel(again);
    void read(user);
  });

  /**
   * Read the signed-in member again. Never rejects: a reading that fails
   * leaves the screens the member they have. Asked again while a reading is
   * under way, it answers with that reading.
   */
  const refresh = (): Promise<Refreshed> => {
    if (reading) return reading;
    const user = current;
    // Nobody is let in just now: there is nobody to read again.
    if (!alive || !user || !held) return Promise.resolve('unread');
    const mine = (async (): Promise<Refreshed> => {
      try {
        const id = await io.memberIdOf(user);
        const member = id ? await io.loadMember(id) : null;
        if (!alive || current !== user) return 'unread';   // signed out, or signed in as another, meanwhile
        return await settle(user, member);
      } catch (e) {
        io.warn(e);
        return 'unread';
      } finally {
        reading = null;
      }
    })();
    reading = mine;
    return mine;
  };

  return {
    refresh,
    stop: () => {
      alive = false;
      io.cancel(again);
      stopWatching();
    },
  };
}
