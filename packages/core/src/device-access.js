// A phone or a browser in the club's list of devices (mpDevices), apart from
// any database: the role a member's device is listed with, whether the entry
// that is there stands or is to be written again, and how a write the
// database refused is told from one that only failed. A tournament's scores
// are taken from a listed device, so an app that enters them lists itself
// first. V1's store has its own lines for these (src/store.js: deviceRoleFor,
// ensureDeviceAccess, isPermissionDenied); the V2 mobile app reads them from
// here, and scripts/test-device-register.mjs holds this file to V1's lines.
// Pure: the entry that is there, the member and the time are passed in.
//
// Where it parts from V1's lines, on purpose: a role the ladder does not
// have ranks under every one it has, whatever it is called. V1 looks a role
// up among everything an object answers to, so an entry whose role is such a
// name is never written again there.

/** The ladder, lowest first: a member plays, a marshal scores, an admin runs the tournament. */
export const DEVICE_ROLES = ['player', 'scorer', 'admin'];

const rankOf = (role) => DEVICE_ROLES.indexOf(role) + 1;

/** The device role a member's role in the app maps to (V1: deviceRoleFor); null for nobody. */
export function deviceRoleFor(user) {
  if (!user) return null;
  return user.role === 'admin' ? 'admin' : user.role === 'marshal' ? 'scorer' : 'player';
}

/** A member an entry can list: one with an id. */
const listable = (user) => !!user && typeof user.id === 'string' && user.id !== '';

/**
 * What to write into the list for this member's device (V1:
 * ensureDeviceAccess): `{ role, userId, name, at }` — or null where the entry
 * that is there stands. It stands when it lists this member with the role
 * their own maps to, and when it ranks higher than that: a device an admin
 * approved by hand is never brought down. Anything else — no entry, another
 * member's, a lower role, something that is no entry at all — is written
 * anew.
 *
 * null as well for nobody: no member, or one with no id.
 *
 * @param {unknown} cur  the entry the list holds for the device, or null
 * @param {{ id?: string, role?: string, name?: string }|null} user
 * @param {number} now
 */
export function deviceRegistration(cur, user, now) {
  if (!listable(user)) return null;
  const want = deviceRoleFor(user);
  const stands = !!cur && (rankOf(cur.role) > rankOf(want) || (cur.role === want && cur.userId === user.id));
  return stands ? null : { role: want, userId: user.id, name: typeof user.name === 'string' ? user.name : '', at: now };
}

/**
 * The role a member's device is listed with once `deviceRegistration` has
 * been followed: the one written, or the one that stood — which is a role of
 * the ladder, or it would not have stood. null for nobody.
 */
export function deviceRoleAfter(cur, user, now) {
  if (!listable(user)) return null;
  const written = deviceRegistration(cur, user, now);
  return written ? written.role : cur.role;
}

/**
 * Whether the database refused something — as against a write that failed
 * for want of a connection, or for any other reason (V1: isPermissionDenied):
 * the database says so in a refused write's `code`, and in the words of a
 * refused read.
 */
export function isRefusal(err) {
  return String(err?.code || '').toUpperCase() === 'PERMISSION_DENIED'
    || /permission[_ ]denied/i.test(String(err?.message || (typeof err === 'string' ? err : '')));
}
