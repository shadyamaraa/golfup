// A member's own details as they set them («Тохиргоо»), apart from any
// screen: what the form shows of the record, what stands in the way of a
// save, whether a username is somebody else's, what a save writes, and the
// steps of saving.
//
// V1's page carries these rules inline (src/app.js: profileFormInner,
// wireProfileForm, setPasswordFor; src/store.js: adminUpdateUser, saveUser,
// writeMember, setMemberPassword, ghinSync) — V1 is not rewired to this
// file. The V2 app runs it, and scripts/test-member-settings.mjs keeps V1's
// own lines beside it.
//
// Where the rules here are not V1's:
//   1. The record is read as far as it can be (member-session.js,
//      member-list.js: soundBank), and the form starts from that: a place
//      that holds anything but what it should is an empty field. V1 fills
//      its form with whatever is there.
//   2. A save writes the places the member changed on the form, and no
//      others: what somebody else changed meanwhile — an admin, the member
//      on another phone — stays as they left it, and so does every place
//      the form does not show. V1 writes the whole public half back, the
//      form's fields over the record as it reads it at that moment — the
//      username where the record had only a name, and the whole name, at
//      every save. A field that reads as empty and is left empty is not
//      written either, whatever the record holds there.
//   3. Both halves of the record are written at once, both or neither. V1
//      writes the private half and then the public one, of which the second
//      can fail alone.
//   4. A name is kept as it is shown: on one line, a run of spaces in it
//      one space, sixty letters at the most. A username has two letters at
//      the least (V1: two, of whatever was typed).
//   5. The member's country (users/{id}/country, a code of countries.js) is
//      the app's own: V1's form neither shows nor sets it.
//   5. A username is somebody else's where it reads the same as theirs —
//      the same words on a line, capitals aside. V1 holds what was typed
//      against what is kept, space for space. And it is held against the
//      others' only where the member changed it: V1 holds it against them
//      at every save, so that a member whose username somebody else has
//      come to share can save nothing until they take another.
//   6. A bank V1's form does not list stays the member's bank until they
//      choose another. V1's form shows no bank for it, and the next save of
//      anything clears it.
//   7. An IBAN and a club's code are kept only where the members' list and
//      the club's booking would read them back whole (member-list.js:
//      wholeOf): one line with no sign that is not seen. V1 keeps what was
//      typed.
//   8. A password is refused here where the server would refuse it for its
//      length, before anything is sent.
//   9. With a new password and other changes, the password goes first, as
//      in V1 — and where the record then cannot be written, the member is
//      told that the password did change. V1 says only that nothing was
//      saved.
//  10. Nothing is sent from a phone that does not reach the database: a
//      write made with no connection would be kept and made later, when the
//      member has long been told it failed.
//  11. The server is asked to read GHIN® after a save only where the save
//      changed the member's GHIN® number to another one. V1 asks after
//      every save of a member who has a number.
//  12. The SMS switch is on only where the record says yes. V1 takes
//      anything that is not nothing for a yes.
//
// Kept as V1 has them: the form asks for a username, a first name and a
// last name before it saves anything; the field for the username shows the
// name the member goes by where they have no username; a new username is
// the member's name as well (`name`), and the two names written together,
// first name first, their whole name (`fullName`); an account number is its
// figures; a GHIN® number is seven or eight figures, or none; the bank
// details and the club's code go to the private half, an empty field as an
// empty word; web notices are on unless the record says no; a password is
// four to a hundred and twenty-eight letters, and a new one is set by the
// server before the record is written; a username is held against every
// other record's — its username, or its name where it has none.
//
// Pure but for saveSettings, which does its work through the `io` it is
// handed: nothing here reads a clock or a database by itself, and what it
// is given is not changed.
import { isCountry } from './countries.js';
import { quietly } from './game-join.js';
import { isGender } from './gender.js';
import { GHIN_STAGE, ghinVisibleTo } from './ghin.js';
import { isAddress } from './member-coaching.js';
import { MOST_ACCOUNT, MOST_BANK, MOST_NAME, accountOf, lineOf, soundBank, wholeOf } from './member-list.js';
import { mergeMember } from './member-record.js';
import { MOST_CLUB_CODE, soundMember } from './member-session.js';
import { isMap } from './record-kinds.js';

// ---- What the form may hold ----

/** The fewest letters a username has (V1: wireProfileForm). */
export const LEAST_USERNAME = 2;
/** A password's length, as the server holds it (functions/passwords.js: MIN_LENGTH, MAX_LENGTH). */
export const LEAST_PASSWORD = 4;
export const MOST_PASSWORD = 128;
/** A GHIN® number as typed: seven or eight figures (ghin.js: ghinDigits). */
const GHIN_NUMBER = /^\d{7,8}$/;

/** The places of the public half the form sets, and those of the private half. */
export const PUBLIC_PLACES = ['username', 'name', 'firstName', 'lastName', 'fullName', 'gender', 'ghinNumber', 'notifyWeb', 'notifySms', 'country'];
export const PRIVATE_PLACES = ['bankName', 'bankAccount', 'bankIban', 'mtbogdCode'];

const text = (v) => (typeof v === 'string' ? v : '');
const figures = (v) => text(v).replace(/\D/g, '');

// ---- What the form shows ----

/**
 * A member's record as their form reads it: `pub` is users/{id} and `priv`
 * userPrivate/{id}, each as the database hands it over; `id` is the key
 * they are kept at. null where there is no record to set.
 *
 *   { …the member as the app reads them (member-session.js: soundMember),
 *     bankName, bankAccount, bankIban,   each '' where there is none to show (member-list.js: soundBank)
 *     notifyWeb,     on unless the record says no
 *     notifySms,     on where the record says yes
 *     country }      a country of countries.js by its code, '' for none or any other value (V2's own, step 68)
 */
export function soundSettings(pub, priv, id) {
  if (!isMap(pub)) return null;
  const record = mergeMember(pub, isMap(priv) ? priv : null);
  const bank = soundBank(record);
  return {
    ...soundMember(record, id),
    bankName: bank.bank,
    bankAccount: bank.account,
    bankIban: bank.iban,
    notifyWeb: record.notifyWeb !== false,
    notifySms: record.notifySms === true,
    country: isCountry(record.country) ? record.country : '',
  };
}

/**
 * The form as it opens on a record (soundSettings): every field as a word,
 * the two switches as yes or no, and no new password. The username's field
 * shows the name the member goes by where they have no username (V1).
 */
export function settingsForm(settings) {
  return {
    username: settings.username || settings.name,
    firstName: settings.firstName,
    lastName: settings.lastName,
    gender: settings.gender,
    password: '',
    bankName: settings.bankName,
    bankAccount: settings.bankAccount,
    bankIban: settings.bankIban,
    mtbogdCode: settings.mtbogdCode,
    ghinNumber: settings.ghinNumber,
    notifyWeb: settings.notifyWeb,
    notifySms: settings.notifySms,
    country: settings.country ?? '',
  };
}

/**
 * What was typed, as it would be kept: a name on one line; a gender that
 * is one; an account number in its figures — unless it stands as the record
 * has it, which is then left as it is; an IBAN and a club's code without
 * the space around them; a GHIN® number in its figures; a password as it
 * was typed, space and all. `base` is the record the form opened on.
 */
export function typedSettings(form, base) {
  const f = isMap(form) ? form : {};
  const account = text(f.bankAccount).trim();
  return {
    username: lineOf(f.username, MOST_NAME),
    firstName: lineOf(f.firstName, MOST_NAME),
    lastName: lineOf(f.lastName, MOST_NAME),
    gender: isGender(f.gender) ? f.gender : '',
    password: text(f.password),
    bankName: lineOf(f.bankName, MOST_BANK),
    bankAccount: account === base.bankAccount ? account : figures(account),
    bankIban: text(f.bankIban).trim(),
    mtbogdCode: text(f.mtbogdCode).trim(),
    ghinNumber: figures(f.ghinNumber),
    notifyWeb: f.notifyWeb === true,
    notifySms: f.notifySms === true,
    country: isCountry(f.country) ? f.country : '',
  };
}

// ---- What stands in the way of a save ----

/**
 * The first thing that stands in the way of saving the form, or null — in
 * the order the form has its fields:
 *
 *   'names'     no username of two letters, no first name or no last name
 *   'password'  a new password of a length the server would refuse
 *   'account'   an account number longer than any is
 *   'iban'      an IBAN that would not be read back whole
 *   'code'      a club's code that would not be read back whole
 *   'ghin'      a GHIN® number that is not seven or eight figures
 */
export function settingsProblem(form, base) {
  const typed = typedSettings(form, base);
  if (Array.from(typed.username).length < LEAST_USERNAME || !typed.firstName || !typed.lastName) return 'names';
  if (typed.password && (typed.password.length < LEAST_PASSWORD || typed.password.length > MOST_PASSWORD)) return 'password';
  if (typed.bankAccount.length > MOST_ACCOUNT) return 'account';
  if (accountOf(typed.bankIban) !== typed.bankIban) return 'iban';
  if (wholeOf(typed.mtbogdCode, MOST_CLUB_CODE) !== typed.mtbogdCode) return 'code';
  if (typed.ghinNumber && !GHIN_NUMBER.test(typed.ghinNumber)) return 'ghin';
  return null;
}

// ---- What a save changes ----

/**
 * What the form changes of the record it opened on:
 *
 *   { pub, priv, password }
 *
 * `pub` holds the places of the public half that are to be written and
 * `priv` those of the private half, each with what it is to hold; a place
 * the member did not change is in neither. A new username is written as
 * the member's name too, and a changed first or last name brings the whole
 * name with it (V1). `password` is the new password, '' for none.
 */
export function settingsChanges(base, form) {
  const was = settingsForm(base);
  const now = typedSettings(form, base);
  const pub = {};
  const priv = {};
  if (now.username !== was.username) {
    pub.username = now.username;
    pub.name = now.username;
  }
  if (now.firstName !== was.firstName) pub.firstName = now.firstName;
  if (now.lastName !== was.lastName) pub.lastName = now.lastName;
  if ('firstName' in pub || 'lastName' in pub) pub.fullName = [now.firstName, now.lastName].filter(Boolean).join(' ');
  for (const place of ['gender', 'ghinNumber', 'notifyWeb', 'notifySms', 'country']) if (now[place] !== was[place]) pub[place] = now[place];
  for (const place of PRIVATE_PLACES) if (now[place] !== was[place]) priv[place] = now[place];
  return { pub, priv, password: now.password };
}

/** Whether the form changes anything at all: a place of the record, or the password. */
export function settingsChanged(base, form) {
  const { pub, priv, password } = settingsChanges(base, form);
  return Object.keys(pub).length > 0 || Object.keys(priv).length > 0 || password !== '';
}

/**
 * The one write that makes those changes, both halves at once: each place
 * under users/{id} or userPrivate/{id} with what it is to hold. null where
 * nothing of the record changes, and for an id that cannot stand in an
 * address.
 */
export function settingsWrites(id, changes) {
  if (!isAddress(id)) return null;
  const writes = {};
  for (const place of PUBLIC_PLACES) if (Object.hasOwn(changes.pub, place)) writes[`users/${id}/${place}`] = changes.pub[place];
  for (const place of PRIVATE_PLACES) if (Object.hasOwn(changes.priv, place)) writes[`userPrivate/${id}/${place}`] = changes.priv[place];
  return Object.keys(writes).length ? writes : null;
}

// ---- Whose a username is ----

/**
 * Whether a username is somebody else's already. `raw` is users/* as the
 * database hands it over, `id` the member's own key: every other record's
 * username — or its name, where it has no username — is held against the
 * one wanted, each as it is shown and capitals aside (V1: wireProfileForm).
 */
export function usernameTaken(raw, id, username) {
  const wanted = lineOf(username, MOST_NAME).toLowerCase();
  if (!wanted || !isMap(raw)) return false;
  for (const key of Object.keys(raw)) {
    if (key === id) continue;
    const other = raw[key];
    if (!isMap(other)) continue;
    const theirs = lineOf(other.username, MOST_NAME) || lineOf(other.name, MOST_NAME);
    if (theirs && theirs.toLowerCase() === wanted) return true;
  }
  return false;
}

// ---- GHIN®, after a save ----

/**
 * Whether the server is asked to read GHIN® once a save is made: where the
 * save gave the member another GHIN® number, and the member is shown what
 * GHIN® says (ghin.js: ghinVisibleTo). `role` is the member's as their
 * record has it.
 */
export function ghinAskedAfter(stage, role, changes) {
  return Object.hasOwn(changes.pub, 'ghinNumber') && changes.pub.ghinNumber !== '' && ghinVisibleTo(stage, { role });
}

// ---- Saving ----

/**
 * @typedef {object} SettingsIo
 * @property {() => Promise<boolean>} connected whether the phone reaches the database, now or in a moment
 * @property {() => Promise<unknown>} loadUsers users/* as it is now; rejects where it cannot be read
 * @property {(password: string) => Promise<unknown>} setPassword the server sets the member's own password; rejects with its refusal
 * @property {(writes: Record<string, unknown>) => Promise<unknown>} write the one write, both halves at once; rejects where it is refused
 * @property {() => Promise<unknown>} refresh the app reads the member again, for every screen
 * @property {() => Promise<unknown>} askGhin the server reads GHIN® for the member
 */

/**
 * Save the form, by V1's steps:
 *
 *   1. what stands in the way is said, and nothing is sent;
 *   2. with nothing changed there is nothing to do;
 *   3. a phone that does not reach the database sends nothing;
 *   4. a new username is held against everybody else's, read now;
 *   5. a new password is set by the server — the last thing that can be
 *      refused before the record changes;
 *   6. the record's changed places are written, both halves at once;
 *   7. the app reads the member again, and the server is asked to read
 *      GHIN® where the member's number is another one now — neither is
 *      anything a save fails by.
 *
 * Answers what came of it:
 *
 *   { ok: true, nothing, passwordSet, wrote, askedGhin }
 *   { ok: false, why: 'problem', problem }        settingsProblem()
 *   { ok: false, why: 'offline' }
 *   { ok: false, why: 'names' }                   the usernames could not be read
 *   { ok: false, why: 'taken' }                   the username is somebody else's
 *   { ok: false, why: 'password', error }         the server's refusal
 *   { ok: false, why: 'write', passwordSet, error }   the record was not written; the password may have been set
 *
 * @param {{ io: SettingsIo, id: string, base: any, form: any, stage?: string }} input
 */
export async function saveSettings({ io, id, base, form, stage = GHIN_STAGE }) {
  const problem = settingsProblem(form, base);
  if (problem) return { ok: false, why: 'problem', problem };
  const changes = settingsChanges(base, form);
  const places = Object.keys(changes.pub).length + Object.keys(changes.priv).length;
  if (!places && !changes.password) return { ok: true, nothing: true, passwordSet: false, wrote: false, askedGhin: false };
  const writes = settingsWrites(id, changes);
  // A record that cannot be named cannot be written: said before the password is touched.
  if (places && !writes) return { ok: false, why: 'write', passwordSet: false, error: null };

  // (Whoever cannot say whether the phone reaches the database has not said that it does.)
  let connected = false;
  try { connected = (await io.connected()) === true; } catch { /* not known: not sent */ }
  if (!connected) return { ok: false, why: 'offline' };

  if (Object.hasOwn(changes.pub, 'username')) {
    let raw;
    try { raw = await io.loadUsers(); } catch { return { ok: false, why: 'names' }; }
    if (usernameTaken(raw, id, changes.pub.username)) return { ok: false, why: 'taken' };
  }

  let passwordSet = false;
  if (changes.password) {
    try { await io.setPassword(changes.password); } catch (error) { return { ok: false, why: 'password', error }; }
    passwordSet = true;
  }

  if (writes) {
    try { await io.write(writes); } catch (error) { return { ok: false, why: 'write', passwordSet, error }; }
  }

  // The record is saved from here on: nothing below undoes that.
  const askedGhin = !!writes && ghinAskedAfter(stage, base.role, changes);
  if (writes) {
    try { await io.refresh(); } catch { /* the screens keep the member as they had them, until they are read again */ }
  }
  if (askedGhin) quietly(() => io.askGhin());
  return { ok: true, nothing: false, passwordSet, wrote: !!writes, askedGhin };
}
