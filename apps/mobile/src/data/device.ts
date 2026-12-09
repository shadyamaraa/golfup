// This phone in the club's list of devices (mpDevices). The database takes a
// tournament's strokes from a listed device, so the app lists the phone for
// the member who is signed in, the way V1's store lists a browser (src/store.js:
// ensureDeviceAccess): it reads the entry kept under the phone's identity
// and writes one — { role, userId, name, at } — where that does not stand.
// The database checks the role against the member's own before it takes it.
//
// The entry is real: the app has no test database. The identity is the
// signed-in member's, the same on every phone of theirs, so one entry serves
// them all — and V1's, where the member signed in there the same way.
//
// The steps, and what is kept on the phone of a good answer, are in
// data/listed-device.ts; this file gives them the database and the storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { get, ref, set } from 'firebase/database';
import { soundCopy } from '@ubgolf/core/sound-copy';
import { auth, db } from './firebase';
import { listedDevice, type DeviceAccess, type DeviceRole, type Listed } from './listed-device';
import { within } from './within';

export type { DeviceAccess, DeviceRole };

const KEY = 'ubgolf_device';
// Neither the reading nor the writing is waited on for longer: with a
// connection each takes a moment, and without one the phone's own answer is
// what there is.
const WAIT_MS = 8000;

const at = (uid: string) => ref(db, `mpDevices/${uid}`);

const list = listedDevice({
  read: async (uid) => {
    const snap = await within(WAIT_MS, get(at(uid)));
    // Copied before any rule reads it, as every record the app takes in is.
    return snap.exists() ? soundCopy(snap.val()) ?? null : null;
  },
  write: (uid, entry) => within(WAIT_MS, set(at(uid), entry)),
  load: () => AsyncStorage.getItem(KEY),
  save: (text) => (text ? AsyncStorage.setItem(KEY, text) : AsyncStorage.removeItem(KEY)),
  now: () => Date.now(),
});

const uid = () => auth.currentUser?.uid ?? null;

/**
 * Whether the database has this phone listed for the member — asked, and the
 * phone written into the list where it is not there yet. `again` asks even
 * when a good answer is already held.
 */
export const listDevice = (member: Listed | null | undefined, again = false): Promise<DeviceAccess> => list.ask(uid(), member, again);

/** What the phone already knows, with nothing asked of the network: the role it is listed with, or null. */
export const knownDevice = (member: Listed | null | undefined): Promise<DeviceRole | null> => list.known(uid(), member);

/** The answer the list gave earlier in this run of the app, there and then: the role, or null where it has not been asked yet. */
export const heldDevice = (member: Listed | null | undefined): DeviceRole | null => list.held(uid(), member);

/** A stroke the database refused: what was known of the listing no longer holds. */
export const forgetDevice = (member: Listed | null | undefined): void => list.forget(uid(), member);
