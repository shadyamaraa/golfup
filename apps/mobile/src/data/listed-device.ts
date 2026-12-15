// Getting a phone into the club's list of devices, step by step — apart from
// the database and from the phone's own storage, so that it can be tested
// without either: reading the list, writing it and what the phone keeps are
// passed in (data/device.ts passes the real ones).
//
// Whether an entry stands or is written anew, and with which role, are the
// shared rules (@ubgolf/core/device-access), the ones V1's store follows.
// This file adds what a phone needs on a course: an answer is asked for once
// while the app is open, a good one is kept on the phone, and with no
// connection the kept one answers — a member who was listed yesterday can
// mark a card today before the phone finds the network.
import { DEVICE_ROLES, deviceRegistration, deviceRoleAfter, deviceRoleFor, isRefusal } from '@ubgolf/core/device-access';

export type DeviceRole = 'player' | 'scorer' | 'admin';

/**
 * Whether the database has this phone in its list for the member:
 *   ok       it has, with `role` — now, or when it was last asked and no
 *            connection lets it be asked again;
 *   refused  the database would not take the entry;
 *   unknown  it could not be asked, and the phone keeps no earlier answer.
 */
export type DeviceAccess =
  | { state: 'ok'; role: DeviceRole }
  | { state: 'refused' }
  | { state: 'unknown' };

/** The member a phone is listed for: who they are, and the role the app knows them by. */
export type Listed = { id: string; role?: string; name?: string };

export type DeviceEntry = { role: string; userId: string; name: string; at: number };

export type DeviceIo = {
  /** The entry the list holds for an identity; null for none. Refuses when it cannot be read. */
  read(uid: string): Promise<unknown>;
  /** Writes the entry. Refuses when the database will not take it, and when it cannot be reached. */
  write(uid: string, entry: DeviceEntry): Promise<void>;
  /** What the phone keeps of a good answer; null for nothing. */
  load(): Promise<string | null>;
  /** Keeps it; an empty text forgets it. */
  save(text: string): Promise<void>;
  now(): number;
};

const isRole = (v: unknown): v is DeviceRole => (DEVICE_ROLES as unknown[]).includes(v);

/** An answer is for one identity, one member and the role theirs maps to: any of them changed, and it is asked again. */
export const deviceKey = (uid: string, member: Listed): string => `${uid}:${member.id}:${deviceRoleFor(member)}`;

/** What the phone keeps of a good answer. */
export const keepText = (key: string, role: DeviceRole): string => JSON.stringify({ key, role });

/** The role a kept answer gives for `key`; null where it is another's, or no answer at all. */
export function keptRole(text: string | null | undefined, key: string): DeviceRole | null {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    if (!v || typeof v !== 'object') return null;
    const { key: k, role } = v as { key?: unknown; role?: unknown };
    return k === key && isRole(role) ? role : null;
  } catch {
    return null;
  }
}

export type ListedDevice = {
  /**
   * Asks the list, and writes the phone into it where its entry does not
   * stand. A good answer is given again without asking for as long as the
   * app is open; `again` asks all the same. Two asks at once are one.
   */
  ask(uid: string | null | undefined, member: Listed | null | undefined, again?: boolean): Promise<DeviceAccess>;
  /** What is already known with nothing asked of the network: the role, or null. */
  known(uid: string | null | undefined, member: Listed | null | undefined): Promise<DeviceRole | null>;
  /** The good answer of this run of the app, there and then — nothing is read, not the phone's storage either: the role, or null. */
  held(uid: string | null | undefined, member: Listed | null | undefined): DeviceRole | null;
  /** A stroke the database refused says the answer no longer holds: it is dropped, here and on the phone. */
  forget(uid: string | null | undefined, member: Listed | null | undefined): void;
};

export function listedDevice(io: DeviceIo): ListedDevice {
  // The good answer of this run of the app, and the question that is out.
  let good: { key: string; role: DeviceRole } | null = null;
  let out: { key: string; answer: Promise<DeviceAccess> } | null = null;

  const keyFor = (uid: string | null | undefined, member: Listed | null | undefined): string | null =>
    uid && member && typeof member.id === 'string' && member.id !== '' ? deviceKey(uid, member) : null;

  // What the phone keeps is read and written a step at a time, in the order
  // the steps were asked for: an answer dropped and asked for anew at once
  // must not have the dropping land on the new answer.
  let stored: Promise<void> = Promise.resolve();
  const inTurn = <R>(step: () => Promise<R>): Promise<R> => {
    const mine = stored.then(step);
    stored = mine.then(() => {}, () => {});
    return mine;
  };

  const kept = async (key: string): Promise<DeviceRole | null> => {
    if (good && good.key === key) return good.role;
    try {
      return keptRole(await inTurn(() => io.load()), key);
    } catch {
      return null;
    }
  };

  const drop = (key: string) => {
    if (good && good.key === key) good = null;
    // Only this answer is taken off the phone: what it keeps may be another member's.
    inTurn(() => io.load().then(text => (keptRole(text, key) ? io.save('') : undefined))).catch(() => {});
  };

  async function list(uid: string, member: Listed, key: string): Promise<DeviceAccess> {
    try {
      const cur = await io.read(uid);
      const now = io.now();
      const entry = deviceRegistration(cur, member, now) as DeviceEntry | null;
      if (entry) await io.write(uid, entry);
      // The role written, or the one that stood: a role of the ladder either way (the shared rule's own test holds it to that).
      const role = deviceRoleAfter(cur, member, now) as DeviceRole;
      good = { key, role };
      inTurn(() => io.save(keepText(key, role))).catch(() => {});
      return { state: 'ok', role };
    } catch (err) {
      if (isRefusal(err)) {
        drop(key);
        return { state: 'refused' };
      }
      const role = await kept(key);
      return role ? { state: 'ok', role } : { state: 'unknown' };
    }
  }

  return {
    ask(uid, member, again = false) {
      const key = keyFor(uid, member);
      if (!key) return Promise.resolve({ state: 'unknown' });
      if (!again && good && good.key === key) return Promise.resolve({ state: 'ok', role: good.role });
      if (out && out.key === key) return out.answer;
      const mine = { key, answer: list(uid as string, member as Listed, key) };
      out = mine;
      const done = () => { if (out === mine) out = null; };
      mine.answer.then(done, done);
      return mine.answer;
    },
    known(uid, member) {
      const key = keyFor(uid, member);
      return key ? kept(key) : Promise.resolve(null);
    },
    held(uid, member) {
      const key = keyFor(uid, member);
      return key && good && good.key === key ? good.role : null;
    },
    forget(uid, member) {
      const key = keyFor(uid, member);
      if (key) drop(key);
    },
  };
}
