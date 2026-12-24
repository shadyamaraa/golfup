// functions/sign-up.js
// A new person signs up from the app, and a member deletes their own
// account — the logic, kept apart from Firebase so it can be tested
// (scripts/test-sign-up.mjs) with stand-ins.
//
// Sign-up (the owner's choice of 2026-12-20: anyone may, and may use the
// app at once, with no admin to approve) proves the phone the same way
// sign-in does (./phone-verify.js): the person sends one SMS to verify.mn.
//
//   start — the phone must be Mongolian and NOT a member's yet; the name is
//           read; a session is opened at verify.mn and the app gets what to
//           show, plus a ticket that signs the session, the new member's
//           id, the phone and the name.
//   check — the app polls with the ticket. Once verify.mn says that phone
//           sent that text, the member record is written (users/{id} and
//           userPrivate/{id}, as an admin's «add member» writes them) and a
//           Firebase custom token is minted. Asked again for the same
//           ticket, it answers the same member: a second poll makes no
//           second account.
//
// Deleting an account: the member proves who they are with a Firebase ID
// token carrying `memberId`. A member still in a game that is to come is
// told to leave it first; staff (any role but a member's) ask an admin.
// What goes: the member's record, both halves, their password, GHIN link,
// follows, followers and notices, and their sign-in identity. Games and
// tournaments already played keep the name they were played under.

const crypto = require('crypto');
const { VERIFY_MN_BASE, REPLY_SMS, mnLocal, newCode } = require('./phone-verify');

const TICKET_GRACE_MS = 10 * 60 * 1000;
const SESSION_TTL_MS = 5 * 60 * 1000;
const NAME_MAX = 40;

const fail = (status, code, message) => ({ status, body: { error: { code, message: message || code } } });

async function readJson(res) {
  try { return (await res.json()) || {}; } catch (_) { return {}; }
}

/**
 * A name as typed, tidied, or null: 1 to 40 characters of letters, marks,
 * spaces, hyphens, apostrophes and dots, with at least one letter.
 */
function cleanName(raw) {
  const s = String(raw == null ? '' : raw).normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!s || s.length > NAME_MAX) return null;
  if (!/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u.test(s)) return null;
  return s;
}

/** A new member's id, as V1's «add member» makes them (src/store.js adminCreateUser). */
function newMemberId(now = Date.now(), rand = () => crypto.randomBytes(4).toString('hex').slice(0, 6)) {
  return `u_${now}_${rand()}`;
}

// The ticket's own key, derived from the API key: a sign-in ticket
// (./phone-verify.js) is never one of these, nor the other way round.
function ticketKey(apiKey) {
  return crypto.createHmac('sha256', String(apiKey)).update('ubgolf/sign-up/ticket/v1').digest();
}

function signTicket(apiKey, s) {
  return crypto.createHmac('sha256', ticketKey(apiKey))
    .update(JSON.stringify([s.sessionId, s.memberId, s.phone, s.expiresAt, s.firstName, s.lastName]))
    .digest('hex');
}

function ticketOk(apiKey, s, ticket) {
  const want = Buffer.from(signTicket(apiKey, s));
  const got = Buffer.from(String(ticket == null ? '' : ticket));
  return want.length === got.length && crypto.timingSafeEqual(want, got);
}

/** The key of the member whose phone this is, or null. */
function memberWithPhone(users, phone) {
  const hit = Object.entries(users || {}).find(([, u]) => u && typeof u === 'object' && mnLocal(u.phone) === phone);
  return hit ? String(hit[0]) : null;
}

/**
 * Open a sign-up.
 * deps: { apiKey, fetch, loadUsers(): {id: user}, now?(): ms, code?(): string, newId?(): string }
 * body: { phone, firstName, lastName }
 * → { status, body }
 */
async function signUpStart(deps, body) {
  const { apiKey, fetch, loadUsers } = deps;
  const now = deps.now || Date.now;
  const code = deps.code || newCode;
  if (!apiKey) return fail(500, 'NOT_CONFIGURED', 'VERIFY_MN_API_KEY is not set');
  const b = body || {};
  const phone = mnLocal(b.phone);
  if (!phone) return fail(400, 'UNSUPPORTED_PHONE', 'Only a Mongolian mobile number can sign up by SMS');
  const firstName = cleanName(b.firstName);
  const lastName = cleanName(b.lastName);
  if (!firstName || !lastName) return fail(400, 'BAD_NAME', 'A first and a last name are needed');
  if (memberWithPhone(await loadUsers(), phone)) return fail(409, 'ALREADY_MEMBER', 'This phone is already a member\'s: sign in');

  let res; let data; let text;
  for (let attempt = 0; attempt < 2; attempt++) {
    text = code();
    try {
      res = await fetch(`${VERIFY_MN_BASE}/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ phone, text, responseSms: REPLY_SMS }),
      });
    } catch (e) {
      return fail(502, 'PROVIDER_UNREACHABLE', String((e && e.message) || e));
    }
    data = await readJson(res);
    if (res.status !== 409) break;
  }
  if (res.status === 401) return fail(500, 'NOT_CONFIGURED', 'verify.mn refused the API key');
  if (!res.ok || !data.sessionId) return fail(502, 'PROVIDER_ERROR', String(data.message || res.status));

  const session = {
    sessionId: String(data.sessionId),
    memberId: (deps.newId || (() => newMemberId(now())))(),
    phone,
    expiresAt: String(data.expiresAt || new Date(now() + SESSION_TTL_MS).toISOString()),
    firstName,
    lastName,
  };
  const sentText = String(data.text || text);
  const shortcode = String(data.shortcode || '144773');
  return {
    status: 200,
    body: {
      ...session,
      text: sentText,
      shortcode,
      smsUri: String(data.smsUri || `sms:${shortcode}?body=${encodeURIComponent(sentText)}`),
      displayInstruction: String(data.displayInstruction || ''),
      ticket: signTicket(apiKey, session),
    },
  };
}

/** The new member's record as V1's «add member» writes it, both halves. */
function newMemberRecord(s, now) {
  return {
    pub: {
      id: s.memberId, name: `${s.firstName} ${s.lastName}`, username: '', firstName: s.firstName, lastName: s.lastName,
      fullName: '', gender: '', communities: [], role: 'user', status: 'active', avatar: '',
      createdAt: now, signedUpFrom: 'app',
    },
    priv: { phone: s.phone },
  };
}

/**
 * Ask whether the SMS has arrived; once it has, make the member.
 * deps: { apiKey, fetch, loadUsers(), claimPhone(phone, memberId, now): winner's memberId,
 *         createMember(memberId, {pub, priv}), mintToken(e164, memberId): {token, uid}, now?() }
 * → { status, body: { status: 'PENDING' | 'VERIFIED' | 'EXPIRED', ... } }
 */
async function signUpCheck(deps, body) {
  const { apiKey, fetch, loadUsers, createMember, mintToken } = deps;
  const now = deps.now || Date.now;
  if (!apiKey) return fail(500, 'NOT_CONFIGURED', 'VERIFY_MN_API_KEY is not set');
  const b = body || {};
  const s = {
    sessionId: String(b.sessionId || ''),
    memberId: String(b.memberId || ''),
    phone: mnLocal(b.phone),
    expiresAt: String(b.expiresAt || ''),
    firstName: cleanName(b.firstName),
    lastName: cleanName(b.lastName),
  };
  if (!s.sessionId || !/^u_\d+_[0-9a-f]{6}$/.test(s.memberId) || !s.phone || !s.firstName || !s.lastName
      || !ticketOk(apiKey, s, b.ticket)) {
    return fail(400, 'BAD_TICKET', 'This sign-up was not opened here');
  }
  const exp = Date.parse(s.expiresAt);
  if (!Number.isFinite(exp) || now() > exp + TICKET_GRACE_MS) return { status: 200, body: { status: 'EXPIRED' } };

  let res;
  try {
    res = await fetch(`${VERIFY_MN_BASE}/sessions/${encodeURIComponent(s.sessionId)}`);
  } catch (e) {
    return fail(502, 'PROVIDER_UNREACHABLE', String((e && e.message) || e));
  }
  const data = await readJson(res);
  if (res.status === 404) return { status: 200, body: { status: 'EXPIRED' } };
  if (!res.ok) return fail(502, 'PROVIDER_ERROR', String(data.message || res.status));
  const state = String(data.sessionStatus || '').toUpperCase();
  if (state !== 'VERIFIED') return { status: 200, body: { status: state === 'EXPIRED' ? 'EXPIRED' : 'PENDING' } };

  // The phone is someone else's by now (an admin added them meanwhile, or a
  // second sign-up got there first): theirs stands, and this one signs in.
  const owner = memberWithPhone(await loadUsers(), s.phone);
  if (owner && owner !== s.memberId) return fail(409, 'ALREADY_MEMBER', 'This phone is already a member\'s: sign in');
  if (!owner) {
    // Two sign-ups for one phone verified at once both find no owner: the
    // phone is claimed in one transaction first, and the one that loses
    // signs in to the winner's account instead of making a second member.
    const winner = await deps.claimPhone(s.phone, s.memberId, now());
    if (winner !== s.memberId) return fail(409, 'ALREADY_MEMBER', 'This phone is already a member\'s: sign in');
    await createMember(s.memberId, newMemberRecord(s, now()));
  }

  const e164 = '+976' + s.phone;
  let token = null; let uid = null; let tokenError = null;
  try {
    const minted = await mintToken(e164, s.memberId);
    token = minted.token; uid = minted.uid;
  } catch (e) {
    tokenError = String((e && (e.code || e.message)) || e);
  }
  return {
    status: 200,
    body: { status: 'VERIFIED', phone: e164, memberId: s.memberId, created: !owner, token, uid, ...(tokenError && { tokenError }) },
  };
}

/** A claim on a phone that made no member this long ago (it was deleted, or its number changed) gives way. */
const CLAIM_STALE_MS = 10 * 60 * 1000;

/**
 * The transaction's step on signUpPhones/{phone}: take the phone, keep it,
 * or leave it to the sign-up that holds it (undefined: no change).
 */
function claimStep(cur, memberId, now) {
  if (!cur || typeof cur !== 'object' || cur.memberId === memberId) return { memberId, at: now };
  if (!(Number(cur.at) > now - CLAIM_STALE_MS)) return { memberId, at: now };
  return undefined;
}

/** Whether the member has a lesson still to come, or a request to join a program. */
function inLessonToCome(lessons, programs, now) {
  if (Object.values(lessons || {}).some(l => l && Number(l.start) + (Number(l.minutes) || 0) * 60000 > now)) return true;
  return Object.keys(programs || {}).length > 0;
}

/** A day as YYYY-MM-DD in Ulaanbaatar (UTC+8, no summer time). */
const ubDay = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(0, 10);

const asList = (v) => (Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : []);

/** Whether a game that is still to come has the member in it, or is theirs. */
function inGameToCome(games, memberId, now) {
  const today = ubDay(now);
  return Object.values(games || {}).some((g) => {
    if (!g || typeof g !== 'object' || g.status === 'deleted' || String(g.date || '') < today) return false;
    if (String(g.createdBy || '') === memberId) return true;
    const seated = asList(g.groups).flatMap(asList);
    return [...seated, ...asList(g.waitingList)].some(p => p && (p.id === memberId || p === memberId));
  });
}

/**
 * A member deletes their own account.
 * deps: { verifyIdToken(idToken): {uid, memberId}, loadUser(id), loadGamesFrom(day): {id: game},
 *         loadLessons(id): playerLessons/{id}, loadPrograms(id): playerPrograms/{id},
 *         removeMember(memberId), deleteIdentity(uid), now?() }
 * body: { idToken }
 */
async function deleteAccount(deps, body) {
  const now = deps.now || Date.now;
  let claims;
  try {
    claims = await deps.verifyIdToken(String((body && body.idToken) || ''));
  } catch (_) {
    return fail(401, 'BAD_TOKEN', 'Sign in again');
  }
  const memberId = claims && claims.memberId ? String(claims.memberId) : '';
  if (!memberId || memberId === 'admin_uid') return fail(401, 'BAD_TOKEN', 'Sign in again');
  const user = await deps.loadUser(memberId);
  if (!user) return fail(404, 'USER_NOT_FOUND', 'No such member');
  const role = String(user.role || 'user');
  if (role !== 'user' && role !== 'member') return fail(403, 'STAFF', 'Staff accounts are removed by an admin');
  if (inGameToCome(await deps.loadGamesFrom(ubDay(now())), memberId, now())) {
    return fail(409, 'IN_GAME', 'Leave the games to come first');
  }
  // A booked lesson keeps the coach's slot and its reminders, and a request
  // to join keeps a place on the coach's list: both are undone first.
  if (inLessonToCome(await deps.loadLessons(memberId), await deps.loadPrograms(memberId), now())) {
    return fail(409, 'IN_LESSON', 'Cancel the lessons and program requests to come first');
  }
  await deps.removeMember(memberId);
  try { await deps.deleteIdentity(claims.uid); } catch (_) { /* the record is gone; a stray identity names no one */ }
  return { status: 200, body: { ok: true, memberId } };
}

/** What deleting a member removes, by path. */
const MEMBER_PATHS = (id) => [
  `users/${id}`, `userPrivate/${id}`, `userSecrets/${id}`, `ghin/${id}`, `ghinScores/${id}`,
  `follows/${id}`, `followers/${id}`, `notifications/${id}`,
];

module.exports = {
  NAME_MAX, cleanName, newMemberId, signTicket, ticketOk, signUpStart, signUpCheck, newMemberRecord,
  inGameToCome, deleteAccount, MEMBER_PATHS, ubDay, claimStep, inLessonToCome, CLAIM_STALE_MS,
};
