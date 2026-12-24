// The member a phone is signed in as, as far as the app reads them.
//
// Every screen of the V2 app is handed the signed-in member: to name them,
// to tell what they may do, to find their line on a board, to seat them in
// a game and to give the club's booking their phone number and their club's
// code. The app takes the member in at one place (its session), and there
// the record is read by this file: each place the app reads is held to the
// kind of thing it should hold — a name is words on one line, a role a
// word, a phone number a number that is whole — a place that holds anything
// else is as though it were empty, and a place no screen reads is not
// carried at all. So what a screen is handed is the same kind of thing
// whatever the record holds.
//
// V1 keeps the record as it stands for its session (src/store.js: getUser,
// saveUser) and is not rewired to this file.
//
// Where the rules here are not V1's:
//   1. The member's id is the key the record is kept at — the member the
//      phone is signed in as — and never what the record says of itself.
//   2. The names, the gender, the GHIN number, the role and the circles are
//      read as the member's own page reads them (member-profile.js); the
//      circles as the record lists them, 'all' among them where it does.
//   3. A phone number and a club's code are the whole of what is kept, or
//      nothing: one line, thirty-two letters at the most for a phone number
//      and sixty-four for a code, with no sign that is not seen. A whole
//      number above nought is written out. V1 sends whatever is there.
//   4. Whether the member is on hold is a word; anything else is no word.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { avatarOf } from './avatar.js';
import { isAddress } from './member-coaching.js';
import { circleIdsOf, wholeOf } from './member-list.js';
import { soundViewer } from './member-profile.js';
import { mergeMember } from './member-record.js';
import { isMap } from './record-kinds.js';

/** The longest a phone number is: no number a phone dials is longer, written with its spaces and its plus. */
export const MOST_PHONE = 32;
/** The longest a club's code for its member is. */
export const MOST_CLUB_CODE = 64;
// A word that says how a member stands — 'active', 'hold' — is no longer than a key.
const MOST_KEY = 64;

/**
 * A member's record — both halves put together (member-record.js:
 * mergeMember) — as far as the app reads it. `id` is the key the record is
 * kept at, and never what the record says of itself:
 *
 *   { id, firstName, lastName, username, name, fullName,   each '' where the record has none
 *     gender,        'male', 'female' or ''
 *     ghinNumber,    its digits, or ''
 *     role, status,  the word the record has, or ''
 *     createdAt,     a number, or null
 *     communities,   the circles the record names, each once
 *     phone,         the number as it is kept, whole, or ''
 *     mtbogdCode }   the club's code as it is kept, whole, or ''
 *
 * A record that is no record reads as a member with nothing to their name.
 */
export function soundMember(record, id) {
  const u = isMap(record) ? record : {};
  return {
    ...soundViewer(u, id),
    communities: circleIdsOf(u),
    status: typeof u.status === 'string' && u.status.length <= MOST_KEY ? u.status : '',
    phone: wholeOf(u.phone, MOST_PHONE),
    mtbogdCode: wholeOf(u.mtbogdCode, MOST_CLUB_CODE),
    // Their picture (avatar.js), or ''.
    avatar: avatarOf(u.avatar),
  };
}

/**
 * The member the app's session holds, of the two halves of their record as
 * the database hands them over — `pub` is users/{id}, `priv`
 * userPrivate/{id}, nothing where it could not be read. null where there is
 * no record, or where `id` is no key a member is kept at: nobody is signed
 * in then.
 */
export function sessionMember(pub, priv, id) {
  if (!isAddress(id) || !isMap(pub)) return null;
  return soundMember(mergeMember(pub, isMap(priv) ? priv : null), id);
}

/**
 * Whether two readings of a member are the same in every place: the app
 * keeps the one it has then, and no screen is drawn again for nothing.
 */
export function sameMember(a, b) {
  if (!a || !b) return a === b;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (key === 'communities') continue;
    if (a[key] !== b[key]) return false;
  }
  const [x, y] = [a.communities, b.communities];
  return Array.isArray(x) && Array.isArray(y) && x.length === y.length && x.every((circle, i) => circle === y[i]);
}
