// The club's members as a list shows them, apart from any screen: who is
// listed, the circles the list is cut by and how many members each holds,
// a member's Handicap Index as GHIN gave it, a member's bank details as
// they are shown and copied, and the write that follows a member or stops
// following.
//
// V1's page carries these rules inline (src/app.js: renderUsersList,
// showUserDetailsModal, showBankDetailsModal, MN_BANKS, bankLabel,
// communityLabel, followBtn; src/store.js: loadAllUsers, followUser,
// unfollowUser) — V1 is not rewired to this file. The V2 app runs it, and
// scripts/test-member-list.mjs keeps V1's own lines beside it.
//
// Where the rules here are not V1's:
//   1. A member's record is read as far as it can be: the names that are
//      words, each on one line and cut to sixty letters; the circles that
//      are words, forty of them at most; a GHIN number that is one. What a
//      record holds besides is not read. V1 prints whatever is there.
//   2. A member is listed under the key the record is kept at, which has
//      to be one that can stand in an address — a member is followed, and
//      their bank details are read, at that key. V1 goes by the id the
//      record names where it names one.
//   3. A record with no name at all is nobody to list (V1 lists it as «-»).
//   4. Five thousand members are listed at most: the first by key.
//   5. A circle is read as far as it can be: an id and a name that are
//      words, the name cut to forty letters (V1 takes whatever stands
//      there). In a member's own circles 'all' is no circle, as it is none
//      on a game (V1 writes «Бүх тойрог» for it).
//   6. The bank's name is a word, cut to sixty letters. An account number
//      and an IBAN are one line of sixty-four letters at most, or a whole
//      number above nought written out: anything else is none. Neither is
//      ever cut — a part of an account number is another account number.
//      Neither holds a sign that is not seen, a letter of a script written
//      from the right, or a letter written in two halves: with one of
//      those a number could read one way and be copied another. V1 prints
//      and copies whatever is there.
//   7. What is copied is what is shown. «Данс + IBAN» is put together from
//      the two as they are shown (V1: as they are kept, a space before or
//      after them with them).
//   8. Following is one write to both places, both or neither (V1: two
//      writes side by side, of which one can fail alone). Nothing is
//      written for oneself, or for an id that cannot stand in an address.
//   9. A Handicap Index is read only from a record GHIN gave for the number
//      the member has now, and only where it is a number, or a word as GHIN
//      writes one: figures with at most one after the point, a sign before
//      them and one letter after («12.3», «+1.2», «12.3M»: an index the
//      committee has set), or two letters alone («NH», «WD»). A number
//      beyond fifty-four either way is none: no Handicap Index is larger.
//      V1's list has no such column: its admin page reads the same records
//      (src/app.js: ghinRoster), and prints whatever word is there.
//
// Kept as V1 has them: everyone with a record is listed but the system's
// own (admin_uid), a member on hold too; a member is in a circle when their
// record's list names it, and only a list counts; the circles shown are the
// viewer's own where they are in any, and every circle where they are in
// none; a circle nobody is in is shown all the same; a bank V1's form knows
// is named in the viewer's language, and any other as it is kept; «Данс +
// IBAN» is the IBAN without its «MN» and the account number after it, and
// is offered only where both are there; and a follow is `true` under
// follows/{me}/{them} and under followers/{them}/{me}, an unfollow both
// places removed.
//
// Pure: nothing here reads a clock or a database by itself, and what it is
// given is not changed.
import { userCommunityIds } from './game-list.js';
import { ghinDigits, ghinFor } from './ghin.js';
import { byKey, isAddress, wordOf } from './member-coaching.js';
import { isMap, plainNumber } from './record-kinds.js';

// ---- What a record may hold ----

/** More members than this are not listed: the first of them by key. */
export const MOST_MEMBERS = 5000;
/** The longest a member's name is shown. */
export const MOST_NAME = 60;
/** More circles of one member than this are not read. */
export const MOST_CIRCLES = 40;
/** The longest a circle's id is, and the longest its name is shown. */
export const MOST_CIRCLE_ID = 64;
export const MOST_CIRCLE_NAME = 40;
/** More circles than this are not listed. */
export const MOST_CIRCLE_LIST = 200;
/** The longest a bank's name is shown. */
export const MOST_BANK = 60;
/** The longest an account number or an IBAN is: an IBAN has thirty-four letters at most, written in fours forty-two. */
export const MOST_ACCOUNT = 64;
/**
 * A Handicap Index as GHIN writes one: figures with at most one after the
 * point, a sign before them and one letter after («12.3», «+1.2», «12.3M»:
 * modified by the committee), or two letters alone («NH»: none yet; «WD»:
 * withdrawn). Nothing a number can be spelled as besides («1e1», «0x10»,
 * «.5») is one.
 */
const INDEX_WORD = /^(?:[+-]?(\d{1,2}(?:\.\d)?)[A-Za-z]?|[A-Za-z]{2})$/;
/** The largest a Handicap Index is (Rules of Handicapping, 5.3). */
export const LARGEST_INDEX = 54;
// A word longer than this is no index, and is not read to find that out.
const MOST_INDEX_LETTERS = 16;

/**
 * A Handicap Index as GHIN gave it, where it is one: the number, or the word
 * without the space around it. undefined for anything else, and for one
 * beyond the largest there is either way.
 */
export function handicapIndexOf(v) {
  if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) <= LARGEST_INDEX ? plainNumber(v) : undefined;
  if (typeof v !== 'string' || v.length > MOST_INDEX_LETTERS) return undefined;
  const hi = v.trim();
  const written = INDEX_WORD.exec(hi);
  // The figures of it, to hold against the largest there is; a word of letters alone («NH») has none.
  if (!written || (written[1] !== undefined && Number(written[1]) > LARGEST_INDEX)) return undefined;
  return hi;
}

/** The system's own record, which is nobody (V1: renderUsersList). */
export const SYSTEM_MEMBER = 'admin_uid';

// A list's places are read no further than this, however long the list says it is.
const MOST_PLACES = 1000;

/** The circles a record names: the words of its list, each once (V1: userCommunityIds — only a list counts). */
export function circleIdsOf(record) {
  const list = userCommunityIds(record);
  const out = [];
  for (let i = 0; i < list.length && i < MOST_PLACES && out.length < MOST_CIRCLES; i += 1) {
    const id = list[i];
    if (typeof id === 'string' && id && id.length <= MOST_CIRCLE_ID && !out.includes(id)) out.push(id);
  }
  return out;
}

// A word longer than this is no GHIN number, and is not read to find that out.
const MOST_NUMBER_LETTERS = 64;

/** A GHIN number as a record keeps it — a word or a number — in its digits; '' for anything else. */
export const ghinNumberOf = (v) => ((typeof v === 'string' && v.length <= MOST_NUMBER_LETTERS) || (typeof v === 'number' && Number.isFinite(v)) ? ghinDigits(v) : '');

/**
 * Words as a row shows them: on one line — a line break, a tab or a run of
 * spaces in them is one space, as a web page shows it — and no longer than
 * `most` letters. What is not a word is none.
 */
export const lineOf = (v, most) => {
  if (typeof v !== 'string') return '';
  // No more is read than eight times what is shown — room for words that stand several spaces apart — and a letter
  // written in two halves is not left as one half where the reading stops. Only there: half a letter the words
  // themselves end with stands as any half among them does, so that a line read again is the same line.
  const whole = v.trimStart();
  const read = whole.length > most * 8 ? whole.slice(0, most * 8).replace(/[\ud800-\udbff]$/, '') : whole;
  return wordOf(read.replace(/\s+/g, ' '), most);
};

// ---- The members ----

/**
 * users/* as far as it can be read: one entry for each member there is to
 * list, by key — the names the record has (each '' where it has none), the
 * circles it names and its GHIN number in digits ('' for none). Not the
 * system's own record, nothing kept under a key that cannot stand in an
 * address, and no record without a name.
 */
export function soundMembers(raw) {
  const out = [];
  if (!isMap(raw)) return out;
  const ids = Object.keys(raw).filter(id => isAddress(id) && id !== SYSTEM_MEMBER && isMap(raw[id])).sort(byKey);
  for (const id of ids) {
    if (out.length >= MOST_MEMBERS) break;
    const u = raw[id];
    const member = {
      id,
      firstName: lineOf(u.firstName, MOST_NAME),
      lastName: lineOf(u.lastName, MOST_NAME),
      username: lineOf(u.username, MOST_NAME),
      name: lineOf(u.name, MOST_NAME),
      fullName: lineOf(u.fullName, MOST_NAME),
      communities: circleIdsOf(u),
      ghinNumber: ghinNumberOf(u.ghinNumber),
    };
    if (member.firstName || member.lastName || member.username || member.name || member.fullName) out.push(member);
  }
  return out;
}

// ---- The circles ----

/**
 * The circles as far as they can be read, in the order they are given
 * (game-list.js: communityOptions — the built-in ones, then an admin's):
 * each with an id and a name that are words, the first of each id.
 */
export function soundCircles(options) {
  const out = [];
  if (!Array.isArray(options)) return out;
  const seen = new Set();
  for (let i = 0; i < options.length && i < MOST_PLACES && out.length < MOST_CIRCLE_LIST; i += 1) {
    const c = options[i];
    if (!isMap(c) || typeof c.id !== 'string' || !c.id || c.id.length > MOST_CIRCLE_ID || seen.has(c.id)) continue;
    const label = lineOf(c.label, MOST_CIRCLE_NAME);
    if (!label) continue;
    seen.add(c.id);
    out.push({ id: c.id, label });
  }
  return out;
}

/**
 * What the list is cut by: every member first (`id` null), then the circles
 * the viewer is shown — their own where they are in any, every circle where
 * they are in none (V1: renderUsersList) — each with how many of the listed
 * members it holds. `members` is soundMembers(), `circles` soundCircles();
 * `viewer` is the viewer's record as they signed in with it, read where the
 * list does not hold them.
 */
export function circleTabs({ members, viewerId, viewer, circles }) {
  const own = members.find(m => m.id === viewerId);
  const mine = own ? own.communities : circleIdsOf(viewer);
  const shown = mine.length ? circles.filter(c => mine.includes(c.id)) : circles;
  return [
    { id: null, label: '', count: members.length },
    ...shown.map(c => ({ id: c.id, label: c.label, count: membersIn(members, c.id).length })),
  ];
}

/** The listed members of one circle; all of them for null. */
export function membersIn(members, circleId) {
  return circleId === null ? members : members.filter(m => m.communities.includes(circleId));
}

/**
 * The names of a member's own circles, in the order their record names
 * them: a circle nobody knows reads as its id (V1: communityLabel).
 */
export function circleNames(member, circles) {
  return member.communities
    .filter(id => id !== 'all')
    .map(id => circles.find(c => c.id === id)?.label || lineOf(id, MOST_CIRCLE_NAME))
    .filter(Boolean);
}

// ---- A Handicap Index, as GHIN gave it ----

/**
 * ghin/* as far as it says a listed member's Handicap Index: for each
 * member with a GHIN number whose record is about that number and was
 * found, the index as GHIN writes it («12.3», «+1.2», «NH», or the number
 * behind it) and whether it comes from GHIN's trial copy, which is not
 * today's. A member with no such record is not in the answer.
 */
export function memberIndexes(members, raw) {
  const out = {};
  if (!isMap(raw)) return out;
  for (const m of members) {
    if (!m.ghinNumber || !Object.hasOwn(raw, m.id)) continue;
    const kept = raw[m.id];
    if (!isMap(kept) || (typeof kept.number !== 'string' && typeof kept.number !== 'number')) continue;
    const record = ghinFor(m, kept);
    if (!record || record.found === false) continue;
    const hi = handicapIndexOf(record.hi);
    if (hi === undefined) continue;
    out[m.id] = { hi, trial: record.env === 'staging' };
  }
  return out;
}

// ---- A member's bank details ----

/** The banks V1's form offers, each as it is kept (Mongolian) and in English (V1: MN_BANKS). */
export const BANKS = [
  { mn: 'Ариг банк', en: 'Arig Bank' },
  { mn: 'Богд банк', en: 'Bogd Bank' },
  { mn: 'Голомт банк', en: 'Golomt Bank' },
  { mn: 'Инвэскор банк', en: 'Invescore Bank' },
  { mn: 'Капитрон банк', en: 'Capitron Bank' },
  { mn: 'М банк', en: 'M Bank' },
  { mn: 'Төрийн банк', en: 'State Bank' },
  { mn: 'Тээвэр хөгжлийн банк', en: 'Transport & Development Bank' },
  { mn: 'Хаан банк', en: 'Khan Bank' },
  { mn: 'Хас банк', en: 'XacBank' },
  { mn: 'Худалдаа хөгжлийн банк', en: 'Trade & Development Bank (TDB)' },
  { mn: 'Үндэсний хөрөнгө оруулалтын банк', en: 'National Investment Bank' },
  { mn: 'Чингис хаан банк', en: 'Chinggis Khaan Bank' },
];

/** A bank's name in the viewer's language: one V1's form knows by its English name, any other as it is kept (V1: bankLabel). */
export function bankLabel(name, lang) {
  if (!name) return '';
  const bank = BANKS.find(b => b.mn === name);
  return bank && lang === 'en' ? bank.en : name;
}

// What no account number is written with. A sign that begins a new line, is no letter at all, or is not seen —
// among those, the signs that turn the letters beside them around; a letter of a script written from the right
// (Hebrew, Arabic and their like), which does the same to the figures beside it; and a half of a letter written in
// two, among which are more of both. With one of them a number would read one way and be copied another.
const NEVER_IN_ACCOUNT = /[\u0000-\u001f\u007f-\u009f\u00ad\u034f\u0590-\u08ff\u115f-\u1160\u17b4-\u17b5\u180b-\u180f\u200b-\u200f\u2028-\u202e\u2060-\u206f\u3164\ud800-\udfff\ufb1d-\ufe0f\ufe70-\ufeff\uffa0\ufff0-\ufffb]/;

/**
 * A number or a code that is shown, copied or sent as it stands — an
 * account number, a phone number, a club's code: the whole of it, or '' —
 * never a part. One line of `most` letters at the most, with the space
 * around it gone and none of the signs no such number is written with; or
 * a whole number above nought, written out.
 */
export function wholeOf(v, most) {
  // Nought is none, as it is to V1: nobody's account number.
  const s = typeof v === 'number' ? (Number.isSafeInteger(v) && v > 0 ? String(v) : '') : typeof v === 'string' ? v.trim() : '';
  return s.length <= most && !NEVER_IN_ACCOUNT.test(s) ? s : '';
}

/** An account number or an IBAN as it is shown: the whole of it, or '' — never a part. */
export const accountOf = (v) => wholeOf(v, MOST_ACCOUNT);

/**
 * A member's bank details as far as they can be read, from the record's
 * three places: the bank's name as it is kept, the account number and the
 * IBAN — each '' where there is none to show. `record` is the member's
 * record with both halves put together (member-record.js: mergeMember).
 */
export function soundBank(record) {
  const r = isMap(record) ? record : {};
  return { bank: lineOf(r.bankName, MOST_BANK), account: accountOf(r.bankAccount), iban: accountOf(r.bankIban) };
}

/** Whether there is nothing of a member's bank to show. */
export const noBank = (bank) => !bank.bank && !bank.account && !bank.iban;

/**
 * What «Данс + IBAN хуулах» copies: the IBAN without its «MN», and the
 * account number after it (V1: showBankDetailsModal). '' where either is
 * missing: the button is offered only where both are there.
 */
export const bothText = (bank) => (bank.account && bank.iban ? `${bank.iban.replace(/^MN/i, '')}${bank.account}` : '');

// ---- Following ----

/**
 * The write that makes `memberId` follow `otherId` (`on`) or stop following
 * them: both places at once. null where there is nothing to write — for
 * oneself, or for an id that cannot stand in an address.
 */
export function followWrites(memberId, otherId, on) {
  if (!isAddress(memberId) || !isAddress(otherId) || memberId === otherId) return null;
  const value = on ? true : null;
  return { [`follows/${memberId}/${otherId}`]: value, [`followers/${otherId}/${memberId}`]: value };
}
