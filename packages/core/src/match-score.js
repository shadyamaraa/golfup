// Entering the holes of a match — a cup's, or a draw of singles' — apart from
// any screen: who may enter them and from when, the hole the match is on and
// the holes that may be opened to correct, what a tap on one of the three
// results writes, what «undo» takes away, the changes waiting for the consent
// of whoever entered a hole and who may answer them, and stopping a match
// for a while. V1's page has its own lines for these (src/matchplay-score.js:
// renderScorerPage; src/store.js: saveTnMatchHole, proposeTnHoleChange,
// resolveTnHoleChange, setTnMatchSuspended); the V2 mobile app's screen reads
// them from here, and scripts/test-match-score.mjs runs V1's page beside this
// file and holds the two to the same answer. The scoring — who is up, when a
// match is over, who must consent to a change — is matchplay.js's, which V1
// and this file both stand on; the match as a card reads it is the Match
// Center's (tournament-match.js). Pure: the reader and the time are passed
// in, nothing is written here, and nothing here words anything — a screen
// does that.
//
// Where it parts from V1's lines, on purpose:
//   - a tap names the hole it is for — the one its screen showed — and is
//     taken only while that hole is still one to enter. V1 works the hole
//     out again when the tap lands, from the match as it then stands: a tap
//     that lands as another phone's entry arrives marks the hole after;
//   - so may the other presses name what they were made on — «undo» the
//     hole it takes away, an answer or a taking back the request as it then
//     stood, a stop or a start which of the two — and one that does is taken
//     only while that still holds. V1 reads each off the match when the
//     press lands: an «undo» that lands as another phone's arrives takes a
//     second hole away, and an approval meant for one request passes the
//     one that has just taken its place;
//   - a tap that would change nothing writes nothing: the result the hole
//     already holds, the request the reader already has waiting. V1 writes
//     it again — and on a hole somebody else entered it files a request
//     that changes no result, only whose hole it is;
//   - a hole is opened only as far as the match goes: up to the next hole to
//     play, and in a match that is over up to the last hole counted. V1
//     keeps the hole a scorer stepped back to whatever becomes of the match
//     meanwhile, and opens the hole after a finished match's last;
//   - a request is approved only where its change could be entered now: a
//     result on a hole no further than the next to play, and the taking away
//     of a hole only while it is the last one counted. V1 approves any — and
//     a hole taken out of the middle of a match leaves every hole after it
//     uncounted (matchplay.js: settleMatch stops at a gap);
//   - whoever asked for a change can take the request back. V1 has no way
//     to: a request nobody answers stands for good;
//   - a request is its member's own only where there is a member: V1 reads
//     one that names nobody as the own request of a reader who is nobody;
//   - what a record holds that it should not is read past (match-record.js):
//     a request that asks for nothing a hole can hold is no request;
//   - only a match-play tournament's match is entered. V1's page opens the
//     match of any record that has one under the key in its address;
//   - what a step writes goes in together (matchWrites): a hole with who
//     entered it, an approval with the request it answers. V1 writes each
//     place on its own, one after another, and takes no notice of a later
//     one that fails — a hole can be left there with nobody's name to it.

import {
  HALVED, canResolveHoleChange, holeChangeAction, matchAllowance, matchHoleCount, matchHoleNo, matchHoleStrokes,
  matchLocked, matchTotalHoles, settleMatchOf,
} from './matchplay.js';
import { memberName } from './member-record.js';
import { tnPars, tnSIs } from './strokeplay.js';
import { canScoreMatch, mcMatchIn, mcRead } from './tournament-match.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isResult = (v) => v === 'a' || v === 'b' || v === HALVED;

/** The result a hole holds: 'a', 'b', 'h'; null for a hole with none — or with anything else in its place. */
const resultAt = (match, hole) => (isResult(match.holes?.[hole]) ? match.holes[hole] : null);

/** The change waiting on a hole, or null. */
const requestAt = (match, hole) => (Number.isInteger(hole) && match.pending && own(match.pending, hole) ? match.pending[hole] : null);

/** The member a reader is, by their key; null for a reader who is nobody. */
const idOf = (viewer) => (typeof viewer?.id === 'string' && viewer.id !== '' ? viewer.id : null);

/** Whether a request is the reader's own: asked for by the member they are. */
const isOwn = (request, viewer) => idOf(viewer) !== null && request.by === viewer.id;

/**
 * Whether the request waiting on a hole is still the one a press was made
 * on — `seen`: { value, by }, as its screen showed it: it asks for the same,
 * and the same member asks. With none named, whatever waits is meant.
 */
const isSeen = (request, seen) => seen === null || (request.value === seen.value && (request.by ?? null) === (seen.by ?? null));

/**
 * A match found and settled: what every rule here starts from. null for a
 * tournament that is not match play, and for a key it has no match under.
 *
 *   last   the furthest hole that may be opened: the next one to play — in a
 *          match that is over, the last one counted;
 *   open   the reader may enter its holes now: one of those who may (V1:
 *          canScore), and not before its tee time (matchplay.js: matchLocked).
 */
function find(tn, matchId, viewer, now) {
  const r = mcRead(tn);
  const card = mcMatchIn(r, matchId, viewer, now);
  if (!card) return null;
  const match = r.mp.matches[matchId];
  const settled = settleMatchOf(match);
  const total = matchHoleCount(match, settled);
  const done = card.state === 'COMPLETED';
  const mayScore = canScoreMatch(viewer, match, r.mp.roster);
  const lock = mayScore ? matchLocked(r.tn, match, viewer, now) : null;
  return {
    r, card, match, settled, total, done, mayScore, lock,
    last: done ? settled.thru : Math.min(settled.thru + 1, total),
    open: mayScore && !lock,
  };
}

/** Whether a request's change could be entered as the match stands: a result no further than the next hole to play; a hole taken away only while it is the last one counted. */
const approvable = (f, hole, value) => (value === 'clear' ? hole === f.settled.thru : hole >= 1 && hole <= f.last);

/**
 * Whether this reader may come to enter a match's holes in the tournament at
 * all: an official, a player some match fields, a scorer some match names
 * (tournament-match.js: canScoreMatch). What a page asks before it has the
 * phone put on the club's list of devices, which the database asks of a
 * phone before it takes a hole from it.
 */
export function scoresMatches(tn, viewer) {
  const r = mcRead(tn);
  if (!r || !viewer) return false;
  if (viewer.role === 'admin' || viewer.role === 'marshal') return true;
  return Object.values(r.mp.matches || {}).some(match => canScoreMatch(viewer, match, r.mp.roster));
}

/**
 * A match's score entry, as its screen reads it (V1: renderScorerPage). null
 * for a tournament that is not match play, and for a key it has no match
 * under.
 *
 *   matchId    the key the match is kept under;
 *   kind       'cup' | 'singles' (tournament-match.js: mcKind);
 *   card       the match as the Match Center's card reads it (mcMatch): its
 *              number, session, format, state, sides, who is up and how, how
 *              far it has got, its tee time, the strokes a side receives;
 *   mayScore   the reader may enter its holes (V1: canScore) — whatever the
 *              match is doing: a finished one is still corrected;
 *   lock       while the reader has to wait for the tee time: { ms, date,
 *              time } (matchplay.js: matchLocked); null otherwise — an
 *              official never waits;
 *   holes      the holes the match is played over, by its own count;
 *   total      the holes it has to show: a playoff in sudden death grows by
 *              the next one to play (matchHoleCount);
 *   done       it is decided;
 *   dormie     the side that is up is as many up as there are holes left;
 *   follow     the hole it is on — the next to play; null once it is decided;
 *   hole       the hole on the screen: the one asked for (`hole`), where it
 *              may be opened — as far as `follow`, and in a decided match as
 *              far as the last hole counted — or else `follow`. null in a
 *              decided match with no hole asked for;
 *   stepped    the hole on the screen is one stepped back to;
 *   no         the hole of the course it is played on (a playoff goes round
 *              its own few); null with no hole on the screen;
 *   extra      for a hole past the match's own: which one of them, from 1;
 *              0 for any other;
 *   par, si    that hole's par and stroke index; null on a course whose card
 *              the app does not hold;
 *   current    the result the hole on the screen holds: 'a', 'b', 'h'; null
 *              for none;
 *   action     what a tap on it does: 'direct' writes the result, 'propose'
 *              asks the member who entered the hole (holeChangeAction); null
 *              where the reader enters nothing;
 *   allowance  in singles played off handicap: { hcp: { a, b }, side, n } —
 *              the two handicaps, and who receives how many strokes (`side`
 *              null between equal handicaps); null in a match played level;
 *   strokes    the strokes each side receives on the hole on the screen:
 *              { a, b };
 *   timeline   a row a hole (matchplay.js: holeTimeline) — { hole, no,
 *              extra, result, status } — and with it:
 *                pending  a change is waiting on it;
 *                stroke   a stroke falls on it;
 *                opens    it may be opened: to enter it, or to correct it;
 *   requests   the changes waiting, in the order of their holes:
 *                hole, no   the hole, and the hole of the course;
 *                from       the result the hole holds now, or null;
 *                to         'a', 'b', 'h', or 'clear' — the hole taken away;
 *                by, byName who asked;
 *                mine       the reader asked;
 *                canAnswer  the reader may answer it (canResolveHoleChange):
 *                           an official, or the member who entered the hole
 *                           — and never the one who asked;
 *                canApprove …and it can still be approved (see the head of
 *                           this file); where it cannot, it is only refused;
 *                canWithdraw the reader may take it back: their own;
 *   can        what the reader may do now:
 *                enter  mark the hole on the screen;
 *                undo   take the last hole counted away — or ask to;
 *                pause  'suspend' or 'resume'; null in a decided match.
 *
 * @param {object} tn  the tournament's record
 * @param {{ matchId: string, hole?: number|null, viewer?: { id?: string, role?: string }|null, now?: number }} ask
 */
export function matchScoreEntry(tn, { matchId, hole = null, viewer = null, now = Date.now() } = {}) {
  const f = find(tn, matchId, viewer, now);
  if (!f) return null;
  const { r, card, match, settled, done, open } = f;
  const holes = matchTotalHoles(match.totalHoles);
  const follow = done ? null : f.last;
  const stepped = Number.isInteger(hole) && hole >= 1 && hole <= f.last && hole !== follow;
  const shown = stepped ? hole : follow;
  const no = shown === null ? null : matchHoleNo(match, shown);

  const al = matchAllowance(r.mp, match);
  const sis = tnSIs(tn);
  const pars = tnPars(tn);
  const strokesOn = (h) => matchHoleStrokes(r.mp, match, h, sis);

  const requests = Object.keys(match.pending || {}).map(Number).sort((x, y) => x - y).map((h) => {
    const q = match.pending[h];
    const mine = isOwn(q, viewer);
    const canAnswer = open && !mine && canResolveHoleChange(viewer, match, h);
    return {
      hole: h,
      no: matchHoleNo(match, h),
      from: resultAt(match, h),
      to: q.value,
      by: q.by ?? null,
      byName: q.byName ?? '',
      mine,
      canAnswer,
      canApprove: canAnswer && approvable(f, h, q.value),
      canWithdraw: open && mine,
    };
  });
  const waiting = new Set(requests.map(q => q.hole));

  return {
    matchId,
    kind: r.kind,
    card,
    mayScore: f.mayScore,
    lock: f.lock,
    holes,
    total: f.total,
    done,
    dormie: settled.dormie,
    follow,
    hole: shown,
    stepped,
    no,
    extra: shown !== null && shown > holes ? shown - holes : 0,
    par: no === null ? null : Number(pars?.[no]) || null,
    si: no === null ? null : Number(sis?.[no]) || null,
    current: shown === null ? null : resultAt(match, shown),
    action: open && shown !== null ? holeChangeAction(viewer, match, shown) : null,
    allowance: al.net ? { hcp: al.hcp, side: al.a ? 'a' : al.b ? 'b' : null, n: al.a || al.b } : null,
    strokes: shown === null ? { a: 0, b: 0 } : strokesOn(shown),
    timeline: card.timeline.map((row) => {
      const s = al.net ? strokesOn(row.hole) : null;
      return { ...row, pending: waiting.has(row.hole), stroke: !!s && (s.a > 0 || s.b > 0), opens: row.hole <= f.last };
    }),
    requests,
    can: {
      enter: open && shown !== null,
      undo: open && settled.thru > 0,
      pause: open && !done ? (card.state === 'SUSPENDED' ? 'resume' : 'suspend') : null,
    },
  };
}

/**
 * What entering `value` on a hole comes to for this reader: the result
 * written — `{ kind: 'hole', hole, value, prev, by }`, `value` null taking
 * the hole away — or, for a hole somebody else entered, a request for that
 * member's consent — `{ kind: 'request', hole, value, by, byName }`, `value`
 * 'clear' asking for the hole to be taken away (matchplay.js:
 * holeChangeAction). null where it would change nothing.
 */
function change(f, viewer, hole, value) {
  const prev = resultAt(f.match, hole);
  if (value === prev) return null;
  const by = idOf(viewer);
  if (holeChangeAction(viewer, f.match, hole) === 'direct') return { kind: 'hole', hole, value, prev, by };
  const asked = value === null ? 'clear' : value;
  const waiting = requestAt(f.match, hole);
  if (waiting && isOwn(waiting, viewer) && waiting.value === asked) return null;
  return { kind: 'request', hole, value: asked, by, byName: memberName(viewer) };
}

/**
 * What a tap on one of the three results writes (V1: the page's `write`,
 * over store.saveTnMatchHole and proposeTnHoleChange): see `change`. `hole`
 * is the hole the tap was made on, `value` the side that took it — 'a', 'b'
 * — or 'h' for a halved one.
 *
 * null where the tap changes nothing; where the reader enters nothing — not
 * one of those who may, or still waiting for the tee time; and for a hole
 * that is not one to enter: none of the match's, or past the next to play.
 *
 * @param {object} tn  the tournament's record
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 * @param {{ matchId: string, hole: number, value: 'a'|'b'|'h', now?: number }} tap
 */
export function tapHole(tn, viewer, { matchId, hole, value, now = Date.now() } = {}) {
  if (!isResult(value)) return null;
  const f = find(tn, matchId, viewer, now);
  if (!f || !f.open) return null;
  if (!Number.isInteger(hole) || hole < 1 || hole > f.last) return null;
  return change(f, viewer, hole, value);
}

/**
 * What «undo» writes (V1: the page's undo): the last hole counted taken away
 * — only ever that one, since any earlier would leave the holes after it
 * uncounted — or, where somebody else entered it, the request to (`change`).
 * `hole`: the hole the press was made on — the last one counted, as its
 * screen showed it; named, the hole is taken away only while it still is
 * the last.
 *
 * null with no hole counted, where the reader enters nothing, and for a hole
 * named that is the last one no longer.
 *
 * @param {object} tn  the tournament's record
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 * @param {{ matchId: string, hole?: number|null, now?: number }} ask
 */
export function undoHole(tn, viewer, { matchId, hole = null, now = Date.now() } = {}) {
  const f = find(tn, matchId, viewer, now);
  if (!f || !f.open || !f.settled.thru) return null;
  if (hole !== null && hole !== f.settled.thru) return null;
  return change(f, viewer, f.settled.thru, null);
}

/**
 * What an answer to the change waiting on a hole writes (V1:
 * store.resolveTnHoleChange): `{ kind: 'answer', hole, approve, value,
 * proposedBy }` — approved, the hole takes the result asked for and becomes
 * the hole of the member who asked, or is taken away; refused, the request
 * alone goes. `seen`: the request the answer was made on — { value, by }, as
 * its screen showed it (`isSeen`); named, it is the one answered, and no
 * other that has taken its place since.
 *
 * null with no request on the hole — or another than the one named; for a
 * reader who may not answer it — an official may, and the member who entered
 * the hole, never the one who asked (matchplay.js: canResolveHoleChange);
 * and for an approval of a change that can no longer be entered
 * (`approvable`).
 *
 * @param {object} tn  the tournament's record
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 * @param {{ matchId: string, hole: number, approve: boolean, seen?: { value: string, by: string|null }|null, now?: number }} ask
 */
export function answerRequest(tn, viewer, { matchId, hole, approve, seen = null, now = Date.now() } = {}) {
  const f = find(tn, matchId, viewer, now);
  if (!f || !f.open) return null;
  const q = requestAt(f.match, hole);
  if (!q || !isSeen(q, seen) || isOwn(q, viewer) || !canResolveHoleChange(viewer, f.match, hole)) return null;
  if (approve && !approvable(f, hole, q.value)) return null;
  return { kind: 'answer', hole, approve: !!approve, value: q.value, proposedBy: q.by ?? null, by: idOf(viewer) };
}

/**
 * The reader's own request on a hole, taken back: `{ kind: 'withdraw', hole,
 * value }`. `seen`: the request the press was made on, as for an answer
 * (answerRequest). null where the hole has none of theirs — or another than
 * the one named. V1 has no such thing.
 *
 * @param {object} tn  the tournament's record
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 * @param {{ matchId: string, hole: number, seen?: { value: string, by: string|null }|null, now?: number }} ask
 */
export function withdrawRequest(tn, viewer, { matchId, hole, seen = null, now = Date.now() } = {}) {
  const f = find(tn, matchId, viewer, now);
  if (!f || !f.open) return null;
  const q = requestAt(f.match, hole);
  return q && isSeen(q, seen) && isOwn(q, viewer) ? { kind: 'withdraw', hole, value: q.value, by: idOf(viewer) } : null;
}

/**
 * A match stopped for a while, or taken up again (V1: store.
 * setTnMatchSuspended): `{ kind: 'pause', suspended }` — the other of what
 * it is now. `suspend`: what the press asked for, as its screen worded it —
 * true to stop the match, false to take it up again; named, the press is
 * taken only where that is the change there is to make.
 *
 * null in a decided match, which is over whatever was set; where the reader
 * enters nothing; and for a press that asks for what the match already is.
 *
 * @param {object} tn  the tournament's record
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 * @param {{ matchId: string, suspend?: boolean|null, now?: number }} ask
 */
export function pauseMatch(tn, viewer, { matchId, suspend = null, now = Date.now() } = {}) {
  const f = find(tn, matchId, viewer, now);
  if (!f || !f.open || f.done) return null;
  const suspended = f.card.state !== 'SUSPENDED';
  if (suspend !== null && !!suspend !== suspended) return null;
  return { kind: 'pause', suspended, by: idOf(viewer) };
}

/**
 * What a step of this file's comes to in the database, as V1's store writes
 * it (src/store.js: saveTnMatchHole, proposeTnHoleChange, resolveTnHoleChange,
 * setTnMatchSuspended):
 *
 *   paths  the places under the match's own — tournaments/{id}/mp/matches/
 *          {match} — each with what it takes, null taking the place away.
 *          They go in together, or not at all;
 *   line   the line for the tournament's log of who entered what
 *          (tournaments/{id}/mp/audit), in V1's shape. A request taken back
 *          is «withdraw» there, which V1 has no line for.
 *
 * A hole entered names who entered it (holeMeta), which is what a later
 * change asks consent of; taken away, it takes that name with it. A request
 * approved makes the hole the hole of the member who asked.
 *
 * @param {{ kind: string }} write  a step: what tapHole, undoHole, answerRequest, withdrawRequest or pauseMatch handed back
 * @param {{ matchId: string, now?: number }} at
 * @returns {{ paths: Record<string, unknown>, line: Record<string, unknown> }}
 */
export function matchWrites(write, { matchId, now = Date.now() }) {
  const { hole, by } = write;
  const paths = {};
  const said = { at: now, by, matchId };
  if (write.kind === 'hole') {
    paths[`holes/${hole}`] = write.value;
    if (write.value === null) paths[`holeMeta/${hole}`] = null;
    else if (by) paths[`holeMeta/${hole}`] = { by };
    return { paths, line: { ...said, hole, value: write.value, prev: write.prev } };
  }
  if (write.kind === 'request') {
    paths[`pending/${hole}`] = { value: write.value, by, byName: write.byName, at: now };
    return { paths, line: { ...said, hole, action: 'propose', value: write.value } };
  }
  if (write.kind === 'answer') {
    if (write.approve && write.value === 'clear') {
      paths[`holes/${hole}`] = null;
      paths[`holeMeta/${hole}`] = null;
    } else if (write.approve) {
      paths[`holes/${hole}`] = write.value;
      if (write.proposedBy) paths[`holeMeta/${hole}`] = { by: write.proposedBy };
    }
    paths[`pending/${hole}`] = null;
    return { paths, line: { ...said, hole, action: write.approve ? 'approve' : 'reject', value: write.value, proposedBy: write.proposedBy } };
  }
  if (write.kind === 'withdraw') {
    paths[`pending/${hole}`] = null;
    return { paths, line: { ...said, hole, action: 'withdraw', value: write.value } };
  }
  if (write.kind === 'pause') {
    paths.stateOverride = write.suspended ? 'SUSPENDED' : null;
    return { paths, line: { ...said, action: write.suspended ? 'suspend' : 'resume' } };
  }
  throw new Error(`no such step: ${String(write.kind)}`);
}
