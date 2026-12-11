// The tournaments list, apart from any screen: which tournaments are being
// played, which are still to come and which are over; who leads one and who
// won it; a cup's team score; the member's own line on a board; and which
// tournaments the home screen shows. V1's pages still carry their own lines
// for all of it (src/app.js: tnStatus, tnBrowseBuckets, tnBrowseEntries,
// tnBrowseBoards, tnBrowseResultHTML, tnIsMe, tnScoreText, tnScoreClass,
// tnFeaturedList; src/matchplay-view.js: stripSummary, currentSession); the
// V2 mobile app's «Тэмцээн» list and its home screen read it from here, and
// scripts/test-tournament-list.mjs checks this file against V1's lines as
// they stood on 2026-12-07 (tnFeaturedList: on 2026-12-11). Pure: the clock
// and the viewer are passed in.
//
// Where it parts from V1's lines, on purpose (each is said again where it
// happens):
//   - a member's line is told by their id, and by their name only on an
//     entry that carries no id (isMine);
//   - a cup settled by a playoff names the playoff's winner as ahead
//     (tnResult);
//   - a team event's field is counted in people, not in people and teams
//     (tnPlayerCount);
//   - what is no record in the home screen's list is passed over
//     (tnFeatured).

import { spActive, spEntries, spMetricFor, spFieldComplete, tnScoring, tnHigherWins, isTeamEntry } from './strokeplay.js';
import { rankByDivision, winners, activeRound, userNameKeys, nameKey, nameMatches } from './tournament-sheet.js';
import { tnKind, matchState, teamTotals, teamColorOf, mpOutcome, tnRoster } from './matchplay.js';
import { soundMp } from './match-record.js';

const DAY_MS = 86400000;

// ---- When ----

/**
 * A tournament's day ('YYYY-MM-DD') as the moment it begins on this phone's
 * calendar. null for anything that is not a day.
 */
export function tnDayMs(dateStr) {
  if (!dateStr) return null;
  const ms = new Date(`${dateStr}T00:00:00`).getTime();
  return isNaN(ms) ? null : ms;
}

/**
 * 'live' | 'final' | 'upcoming' (V1: tnStatus). The status an admin stored
 * wins. Without one the dates decide, the last day counting whole — and a
 * tournament scored in the app is over the moment its last card is in,
 * whatever the calendar says; a score cleared brings it back. A record with
 * no first day is still to come.
 */
export function tnState(tn, now = Date.now()) {
  if (tn?.status === 'live' || tn?.status === 'final' || tn?.status === 'upcoming') return tn.status;
  const start = tnDayMs(tn?.startDate);
  if (start === null) return 'upcoming';
  if (now < start) return 'upcoming';
  if (spActive(tn) && spFieldComplete(tn)) return 'final';
  const end = tnDayMs(tn?.endDate || tn?.startDate);
  if (end !== null && now >= end + DAY_MS) return 'final';
  return 'live';
}

/**
 * The list's three shelves: what is on the course, soonest first day first;
 * what is to come, in the same order; what is over, the latest last day
 * first. V1's own order (tnBrowseBuckets): its first list is `live` and then
 * `upcoming`, and `past` is its last seven days followed by its archive.
 * Nothing is left out for being hidden from the home screen: this list is
 * where such a tournament is still found.
 */
export function tnShelves(all, now = Date.now()) {
  const shelves = { live: [], upcoming: [], past: [] };
  (Array.isArray(all) ? all : []).forEach(tn => {
    if (!tn) return;
    const state = tnState(tn, now);
    shelves[state === 'final' ? 'past' : state].push(tn);
  });
  const startMs = (tn) => tnDayMs(tn.startDate) || 0;
  const endMs = (tn) => tnDayMs(tn.endDate || tn.startDate) || 0;
  shelves.live.sort((a, b) => startMs(a) - startMs(b));
  shelves.upcoming.sort((a, b) => startMs(a) - startMs(b));
  shelves.past.sort((a, b) => endMs(b) - endMs(a));
  return shelves;
}

/** How many tournaments the home screen shows at most (V1: tnFeaturedList). */
export const FEATURED_MOST = 3;
/** A tournament to come is shown on the home screen from this long before its first day. */
export const FEATURED_AHEAD_MS = 14 * DAY_MS;
/** A tournament that is over stays on the home screen this long after its last day begins. */
export const FEATURED_LINGER_MS = 3 * DAY_MS;

/**
 * The tournaments the home screen shows (V1: tnFeaturedList, the strip over
 * its home page): what is being played, the soonest first day first; then
 * what begins within two weeks, in the same order; then what ended in the
 * last three days, the latest first — three at most, so the block never
 * swallows the page. Two that begin on the same day stand the newer made
 * first, so the latest announcement is on top; when a tournament was made is
 * its record's own moment, or else the moment in its id
 * ('tn_<ms>_<letters>').
 *
 * A tournament the admin keeps off the home screen (homeHidden) is left out
 * here, and only here: the list of tournaments and its own page still have
 * it.
 *
 * Where it parts from V1's lines, on purpose: what is no record in the list
 * is passed over (V1 stops on it).
 */
export function tnFeatured(all, now = Date.now()) {
  const shown = (Array.isArray(all) ? all : []).filter(tn => tn && typeof tn === 'object' && !tn.homeHidden);
  const madeMs = (tn) => Number(tn.createdAt) || parseInt(String(tn.id || '').split('_')[1], 10) || 0;
  const startMs = (tn) => tnDayMs(tn.startDate);
  const byStart = (a, b) => ((startMs(a) || 0) - (startMs(b) || 0)) || (madeMs(b) - madeMs(a));
  const endMs = (tn) => tnDayMs(tn.endDate || tn.startDate);

  const live = [], soon = [], over = [];
  shown.forEach((tn) => {
    const state = tnState(tn, now);
    if (state === 'live') live.push(tn);
    else if (state === 'upcoming') {
      const start = startMs(tn);
      if (start !== null && start - now < FEATURED_AHEAD_MS) soon.push(tn);
    } else {
      const end = endMs(tn);
      if (end !== null && now - end < FEATURED_LINGER_MS) over.push(tn);
    }
  });
  live.sort(byStart);
  soon.sort(byStart);
  over.sort((a, b) => (endMs(b) || 0) - (endMs(a) || 0));
  return [...live, ...soon, ...over].slice(0, FEATURED_MOST);
}

// ---- A board ----

/**
 * The entries a list ranks (V1: tnBrowseEntries). Gross — or Stableford
 * points where the tournament is played for them — and never the reader's
 * own gross or net switch: a list must not change because somebody left
 * that on net on another screen. A record from before scores were kept in
 * the app ranks the entries it was saved with.
 */
export function tnEntries(tn) {
  return spActive(tn) ? spEntries(tn, spMetricFor(tn, 'gross')) : tn?.entries;
}

/** One board, or one for each division, each ranked on its own (V1: tnBrowseBoards). */
export function tnBoards(tn) {
  return rankByDivision(tnEntries(tn), {
    cutAfterRound: tn?.cutAfterRound,
    cutSize: tn?.cutSize,
    higherWins: tnHigherWins(tn),
  });
}

/** The round the field is in: the highest one anybody has a score in, else the one the record names, else the first. */
export const tnRound = (tn) => activeRound(tnEntries(tn), tn?.currentRound);

/** How many rounds the tournament is played over; a record that does not say is one. */
export const tnRounds = (tn) => Math.max(1, Number(tn?.rounds) || 1);

/**
 * How many people are in the field. A team event keeps its teams in the same
 * roster as their members, and a team is not a player: the people are
 * counted. A record from the sheet days has only the entries it was saved
 * with, so those are counted.
 *
 * V1 counts every roster entry (matchplay.js: tnRosterCount), so ten teams
 * of four read as fifty players there.
 */
export function tnPlayerCount(tn) {
  const n = Object.values(tnRoster(tn)).filter(p => p && !isTeamEntry(p)).length;
  return n || (Array.isArray(tn?.entries) ? tn.entries.length : 0);
}

// ---- A cup (match play in two teams) ----

// The matches of a record that has been read through match-record.js (soundMp).
const matchesOf = (mp) => Object.values(mp?.matches || {});
const word = (v) => (typeof v === 'string' ? v : '');

/**
 * A team's name, and the short one a scoreboard has room for (V1:
 * matchplay-view.js). A name that is no word is no name: the team goes by
 * «Team A» or «Team B», as one that was never named does.
 */
export const teamName = (mp, k) => word(mp?.teams?.[k]?.name) || (k === 'a' ? 'Team A' : 'Team B');
export const teamShort = (mp, k) => word(mp?.teams?.[k]?.short) || teamName(mp, k);

/** Points as a scoreboard prints them: 8.5 and 8, never 8.50. */
export const formatPoints = (n) => (Number(n) % 1 ? Number(n).toFixed(1) : String(Number(n)));

/**
 * The session a reader should be looking at (V1: matchplay-view.js,
 * currentSession): the one with a match under way or stopped for a while,
 * else the earliest with a match still to finish, else the last. null for a
 * cup with no sessions.
 */
export function currentSession(record) {
  const mp = soundMp(record);
  const sessions = Object.values(mp?.sessions || {})
    .sort((a, b) => (Number(a.day) || 0) - (Number(b.day) || 0)
      || (Number(a.number) || 0) - (Number(b.number) || 0));
  if (!sessions.length) return null;
  const stateOf = (s) => matchesOf(mp).filter(m => m.sessionId === s.id).map(matchState);
  const live = sessions.find(s => stateOf(s).some(x => x === 'LIVE' || x === 'SUSPENDED'));
  if (live) return live;
  const pending = sessions.find(s => {
    const states = stateOf(s);
    return states.length && states.some(x => x !== 'COMPLETED');
  });
  return pending || sessions.at(-1);
}

/**
 * A match play tournament in one reading (V1: matchplay-view.js,
 * stripSummary): how many matches are under way and, for a cup, the two
 * teams' points and the session being played. A plain draw of singles has no
 * team score — nobody «wins» a draw — so it carries `singles` and no teams.
 * null for a record with no matches drawn.
 *
 * V1 hands the session back as its label («Day 1 — FOURSOMES»); here it is
 * the session itself, for the screen to word.
 */
export function cupSummary(tn) {
  // The record as far as it can be read: a place in it that is not what it should be is read past (match-record.js).
  const mp = soundMp(tn?.mp);
  if (!mp) return null;
  const matches = matchesOf(mp);
  if (!matches.length) return null;
  const liveCount = matches.filter(m => matchState(m) === 'LIVE').length;
  if (tnKind(tn) === 'match') return { singles: true, liveCount, session: null };
  const total = teamTotals(matches);
  return {
    singles: false,
    a: { name: teamShort(mp, 'a'), points: total.a, color: teamColorOf(mp, 'a') },
    b: { name: teamShort(mp, 'b'), points: total.b, color: teamColorOf(mp, 'b') },
    liveCount,
    session: currentSession(mp),
  };
}

// ---- Who leads, who won ----

/**
 * What a tournament's row reads: its matches (cupSummary), when it is match
 * play and has some drawn; null when the row reads a board. Match play with
 * nothing drawn yet falls back on whatever board the record holds, as V1's
 * row does (tnBrowseResultHTML), and a stroke play record is never read as a
 * cup for a draw somebody left on it.
 */
export const tnCup = (tn) => (tnKind(tn) !== 'stroke' ? cupSummary(tn) : null);

/**
 * The one line a tournament's row is about: who is leading while it is
 * played, who won once it is over (V1: tnBrowseResultHTML). null when there
 * is nothing to name: a tournament still to come, a draw of singles, a field
 * nobody has a score in.
 *
 *   { kind: 'cup', a, b, ahead }   — the two teams, each { name, points,
 *     color }, and which is ahead: 'a', 'b' or null when they are level.
 *   { kind: 'board', points, segments } — one segment for the board, or one
 *     for each division: { division, won, total } with everybody level in
 *     first place and what they stand on. `points`: the totals are Stableford
 *     points, not strokes against par.
 *
 * A cup that ended level and was settled by a playoff names the playoff's
 * winner as ahead; the points stay as they are, for a playoff pays none
 * (matchplay.js: mpOutcome). V1's row compares the points alone, so such a
 * cup reads as level there.
 */
export function tnResult(tn, state) {
  if (state === 'upcoming') return null;
  const s = tnCup(tn);
  if (s) {
    if (s.singles) return null;
    return { kind: 'cup', a: s.a, b: s.b, ahead: mpOutcome(soundMp(tn.mp)).winner };
  }
  const segments = tnBoards(tn)
    .map(b => ({ division: b.division, won: winners(b.entries) }))
    .filter(x => x.won.length)
    .map(x => ({ ...x, total: x.won[0].total }));
  if (!segments.length) return null;
  return { kind: 'board', points: tnScoring(tn) === 'stableford', segments };
}

// ---- The member's own line ----

/**
 * Whether an entry on a board is this member's. An entry made from a member
 * carries their id, and a team its members' ids: those decide. Only an entry
 * with neither — a name typed in by hand, a line from the sheet days — is
 * matched by name, in any of the spellings the app holds for the member.
 *
 * V1 (tnIsMe) goes on to the name whenever the ids did not match, so a
 * member is shown another member's line as their own when the two names are
 * made of the same words.
 *
 * @param {object} entry
 * @param {{ id: string }|null|undefined} viewer
 * @param {string[]} [keys] the member's spellings, when they were worked out already: userNameKeys(viewer)
 */
export function isMine(entry, viewer, keys = userNameKeys(viewer)) {
  if (!viewer?.id || !entry) return false;
  if (entry.userId) return entry.userId === viewer.id;
  if (Array.isArray(entry.memberIds)) return entry.memberIds.includes(viewer.id);
  return nameMatches(nameKey(entry.name), keys);
}

/**
 * The member's own line on a tournament's board, ranked as the list ranks it:
 * the entry with its `rank` and `posLabel`, and the division it stands in.
 * null when they are not on it — and wherever the row reads a cup or a draw,
 * for match play has no board (tnResult makes the same choice).
 */
export function tnMine(tn, viewer) {
  if (!viewer?.id || tnCup(tn)) return null;
  const keys = userNameKeys(viewer);
  for (const board of tnBoards(tn)) {
    const mine = board.entries.find(e => isMine(e, viewer, keys));
    if (mine) return { ...mine, division: board.division };
  }
  return null;
}

// ---- Writing a score ----

/**
 * A total as a board writes it (V1: tnScoreText). Against par: «E», «+3»,
 * «−2». In Stableford points: the number as it is, for a bigger one is the
 * better one and none of them is «under». «–» for no score; anything that is
 * not a number is written as it came (a sheet's «WD»).
 */
export function scoreText(v, points = false) {
  if (v === undefined || v === null || v === '') return '–';
  const n = Number(v);
  if (isNaN(n)) return String(v);
  if (points) return String(n);
  if (n === 0) return 'E';
  return n < 0 ? `−${Math.abs(n)}` : `+${n}`;
}

/**
 * How a total reads, the way golf reads it (V1: tnScoreClass): 'under' par
 * is the red one, 'even' is quiet, 'over' is plain ink; points are plain ink
 * too. 'none' for no score.
 */
export function scoreTone(v, points = false) {
  const n = Number(v);
  if (v === undefined || v === null || v === '' || isNaN(n)) return 'none';
  if (points) return 'over';
  if (n < 0) return 'under';
  if (n > 0) return 'over';
  return 'even';
}
