// A match-play tournament's Match Center, apart from any screen: the two
// teams' score and what settles a level cup, the member's own record, the
// matches sorted by what they are doing and laid out session by session, one
// match hole by hole, each session's score, every player's record, the draw
// as the «Хуваарь» tab reads it, and the cups that are over. V1's page still
// has its own lines for all of it (src/matchplay-view.js: scoreboardHTML,
// meBannerHTML, groupsHTML, cardHTML, detailHTML, standingsHTML, summaryHTML,
// statsHTML, historyHTML; src/matchplay-score.js: isFielded, canScore;
// src/app.js: mpScheduleTabHTML); the V2 mobile app's page reads it from here,
// and scripts/test-tournament-match.mjs checks this file against V1's lines as
// they stood on 2026-12-08. The scoring itself — who is up, what a match is
// worth, when a cup is over — is matchplay.js's, which V1 and this file both
// stand on. Pure: the clock and the viewer are passed in, and nothing here
// words anything — a screen does that. A tournament's results read every
// match from here too, as the Match Center's card (mcCards;
// tournament-results.js).
//
// Where it parts from V1's lines, on purpose (each is said again where it
// happens):
//   - a match is known by the key it is kept under, as a tournament is; V1
//     reads the id written inside it (keysOf);
//   - only a cup has a scoreboard: over a draw of singles with nothing drawn
//     V1 puts «Team A — Team B» (mcScoreboard);
//   - a cup that a playoff settled names its winner among the cups that are
//     over; V1 compares the points alone, and they are level (mcHistory);
//   - a side reads the same wherever it stands — the names of those who have
//     one; V1's «Хуваарь» prints the key of a player who has none
//     (mcSchedule);
//   - what a record holds that it should not is read past, as though it were
//     not there (match-record.js: soundMp, through `read` below); V1's lines
//     take a record as it is.

import {
  TEAM_KEYS, UNGROUPED, settleMatchOf, statusText, matchState, teamTotals, sessionTotals, holeTimeline,
  sortMatchesForDisplay, playerStats, pairStats, tournamentComplete, tnKind, rosterPid, matchLocked, teamColorOf,
  isPlayoff, mpOutcome, matchAllowance, mpSchedule, mpNextMatch, sessionDate,
} from './matchplay.js';
import { teamName, teamShort, currentSession } from './tournament-list.js';
import { validImageData } from './tournament-page.js';
import { soundMp } from './match-record.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const other = (k) => (k === 'a' ? 'b' : 'a');
// The matches of a record that has been read (see `read`): every one of them is a match.
const matchesOf = (mp) => Object.values(mp.matches || {});
const byDayNumber = (a, b) => (Number(a.day) || 0) - (Number(b.day) || 0) || (Number(a.number) || 0) - (Number(b.number) || 0);

/**
 * What a page of matches is: 'cup', two teams playing sessions of matches for
 * points; 'singles', a plain draw of one against one, with no teams; null for
 * a tournament that is not match play (matchplay.js: tnKind).
 */
export function mcKind(tn) {
  const kind = tnKind(tn);
  return kind === 'ryder' ? 'cup' : kind === 'match' ? 'singles' : null;
}

/**
 * What every rule here starts from: the kind of page the tournament has
 * (mcKind) and its record as far as it can be read (match-record.js) — `mp`,
 * and `tn`, the tournament with that `mp` in it, for the scoring's rules that
 * take a tournament. null for a tournament that is not match play, and for
 * one with no record.
 *
 * A match's score entry starts from it too (match-score.js), and reads its
 * match out of the same reading (mcMatchIn).
 */
export function mcRead(tn) {
  const kind = mcKind(tn);
  const mp = kind ? soundMp(tn.mp) : null;
  return mp ? { kind, mp, tn: { ...tn, mp } } : null;
}
const read = mcRead;

/**
 * The key each match is kept under. A page opens a match by it, and V1's
 * scorer looks a match up by it; V1's Match Center reads the `id` written
 * inside the match instead, which is the same word in every record V1 has
 * made, and nothing at all in one mended by hand.
 */
function keysOf(mp) {
  return new Map(Object.entries(mp.matches || {}).map(([key, match]) => [match, key]));
}

// ---- Who may enter a match's holes ----

/**
 * Whether a member plays in a match (V1: matchplay-score.js, isFielded): a
 * roster entry made from a member is kept under their id, an older one
 * carries it.
 */
export function isFielded(userId, match, roster) {
  if (!userId || !match) return false;
  return TEAM_KEYS.some((k) => {
    const side = match.players?.[k];
    return Array.isArray(side) && side.some(pid => pid === userId || roster?.[pid]?.userId === userId);
  });
}

/**
 * Whether this reader may enter a match's holes (V1: matchplay-score.js,
 * canScore — the check the scorer's own page makes): an admin and a marshal
 * any match's, a scorer the matches they were given, a player their own.
 */
export function canScoreMatch(user, match, roster) {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'marshal') return true;
  if (match?.scorerIds?.[user.id]) return true;
  return isFielded(user.id, match, roster);
}

// ---- The scoreboard ----

/** A team's mark, when the record holds a picture for it (V1: teamLogo). */
const teamLogo = (mp, k) => (validImageData(mp.teams?.[k]?.logo) ? mp.teams[k].logo : null);

/**
 * A cup's two teams and their points (V1: scoreboardHTML): each side its
 * name, the short one a scoreboard has room for, its colour, its mark, its
 * points, and whether it is ahead. `verdict`: what a reader should not have
 * to work out from two equal numbers — { kind: 'playoff', team } once a
 * playoff has settled it, { kind: 'level' } while everything is played and
 * the cup is still level; null otherwise. `session`: the session to be
 * looking at (tournament-list.js: currentSession). `drawn`: whether a match
 * is drawn yet.
 *
 * null for anything but a cup. V1 draws the board over a draw of singles as
 * well while it has no matches, where it reads «Team A — Team B».
 */
export function mcScoreboard(tn) {
  const r = read(tn);
  if (!r || r.kind !== 'cup') return null;
  const { mp } = r;
  const all = matchesOf(mp);
  const total = teamTotals(all);
  const out = mpOutcome(mp);
  const side = (k) => ({
    name: teamName(mp, k), short: teamShort(mp, k), color: teamColorOf(mp, k), logo: teamLogo(mp, k),
    points: total[k], ahead: total[k] > total[other(k)],
  });
  return {
    a: side('a'),
    b: side('b'),
    verdict: out.playoffWinner ? { kind: 'playoff', team: out.playoffWinner }
      : out.complete && !out.winner ? { kind: 'level' } : null,
    session: currentSession(mp),
    drawn: all.length > 0,
  };
}

// ---- The member's own record ----

/**
 * The member's own line over the matches (V1: meBannerHTML): who they are on
 * the roster, their team in a cup, and their record over the matches that
 * are finished — played, won, lost, halved, points (matchplay.js:
 * playerStats). null for a reader who is not on the roster, and while no
 * match is drawn.
 */
export function mcRecord(tn, viewer) {
  const r = read(tn);
  if (!r || !matchesOf(r.mp).length) return null;
  const { mp, kind } = r;
  const pid = rosterPid(mp.roster, viewer?.id);
  const entry = pid && own(mp.roster, pid) ? mp.roster[pid] : null;
  if (!entry) return null;
  const stats = playerStats(mp);
  const record = own(stats, pid) ? stats[pid] : { played: 0, w: 0, l: 0, h: 0, points: 0 };
  return { pid, name: entry.name || pid, team: kind === 'cup' && TEAM_KEYS.includes(entry.teamId) ? entry.teamId : null, ...record };
}

// ---- The matches ----

/** The names on one side of a match, as a card reads them (V1: playerNames): those on the roster who have a name. */
const sideOf = (mp, match, k) => (match.players?.[k] || [])
  .map(pid => ({ pid, name: mp.roster?.[pid]?.name || '' }))
  .filter(p => p.name);

/**
 * One match as a card reads it (V1: cardHTML, enterScoreHTML).
 *
 *   id        the key it is kept under
 *   number    its number in the draw, or null
 *   playoff   it is the playoff: it settles a level cup and pays no point
 *   session   its session, or null
 *   format    the session's format, else the match's own
 *   state     'LIVE' | 'SUSPENDED' | 'UPCOMING' | 'COMPLETED' (matchState)
 *   sides     { a, b }: who plays, each { pid, name }
 *   leader    the side that is up, or null when the match is all square
 *   finished, winner — once it is decided; a halved match has no winner
 *   status    golf's own writing of where it stands: «2 UP», «AS», and once
 *             finished «4 & 3», «1 UP», «HALVED» (statusText)
 *   thru      the holes counted so far
 *   extraHoles  the holes a playoff has played past its own: sudden death
 *   teeTime   as the draw writes it, or ''
 *   strokes   in singles played off handicap, who receives how many:
 *             { side, n }; null in a match played level (matchAllowance)
 *   mine      the reader plays in it
 *   canScore  the reader may enter its holes: never a finished match's
 *   opens     the tee time, while the reader has to wait for it; an admin
 *             and a marshal never wait (matchLocked)
 */
function cardOf(tn, key, match, state, viewer, now) {
  const mp = tn.mp;
  const settled = settleMatchOf(match);
  const session = (match.sessionId && mp.sessions?.[match.sessionId]) || null;
  const allowance = matchAllowance(mp, match);
  const canScore = state !== 'COMPLETED' && canScoreMatch(viewer, match, mp.roster);
  const lock = canScore ? matchLocked(tn, match, viewer, now) : null;
  return {
    id: key,
    number: match.number ?? null,
    playoff: isPlayoff(match),
    session,
    format: session?.format || match.format || '',
    state,
    sides: { a: sideOf(mp, match, 'a'), b: sideOf(mp, match, 'b') },
    leader: settled.leader,
    finished: settled.finished,
    winner: settled.winner,
    status: statusText(settled),
    thru: settled.thru,
    extraHoles: settled.extraHoles,
    teeTime: match.teeTime || '',
    strokes: allowance.net && (allowance.a || allowance.b)
      ? { side: allowance.a ? 'a' : 'b', n: allowance.a || allowance.b } : null,
    mine: isFielded(viewer?.id, match, mp.roster),
    canScore,
    opens: lock ? lock.time : null,
  };
}

/** The shelves a page of matches has, in the order they stand (V1: groupsHTML). */
export const MATCH_STATES = ['LIVE', 'SUSPENDED', 'UPCOMING', 'COMPLETED'];

/**
 * The matches as the Match Center lays them out (V1: groupsHTML): what is on
 * the course, what was stopped for a while — under a heading of its own, so
 * that the first does not count more play than there is — what is to come,
 * and what is finished, last. A shelf with no match is left out.
 *
 * Within a shelf the matches keep the order of the draw (matchplay.js:
 * sortMatchesForDisplay), and in a cup with sessions the matches of one
 * session that follow each other stand together, under that session:
 *
 *   { state, count, chunks: [{ sid, session, split, folded, totals, matches }] }
 *
 * `sid`: the session the chunk's matches name, '' where they name none.
 * `split`: the shelf is laid out by session — then a chunk with no `session`
 * holds matches that name none, or one that is no longer there. `folded`: a
 * session with every match decided stands behind its score on the finished
 * shelf until it is opened, `totals` being that score; the playoff never
 * folds — it is the result everybody opened the page for.
 *
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 */
export function mcShelves(tn, viewer, now = Date.now()) {
  const r = read(tn);
  if (!r) return [];
  const { mp, kind } = r;
  const all = matchesOf(mp);
  const keys = keysOf(mp);
  const sorted = sortMatchesForDisplay(all, mp.sessions);
  const split = kind === 'cup' && Object.keys(mp.sessions || {}).length > 0;
  const totals = split ? sessionTotals(all) : {};
  const sessionDone = (sid) => sorted.some(x => (x.match.sessionId || '') === sid)
    && sorted.every(x => (x.match.sessionId || '') !== sid || x.state === 'COMPLETED');
  return MATCH_STATES.map((state) => {
    const items = sorted.filter(x => x.state === state);
    const chunks = [];
    items.forEach((x) => {
      const sid = split ? (x.match.sessionId || '') : '';
      const last = chunks[chunks.length - 1];
      if (last && last.sid === sid) last.items.push(x);
      else chunks.push({ sid, items: [x] });
    });
    return {
      state,
      count: items.length,
      chunks: chunks.map((c) => {
        const session = (split && c.sid && mp.sessions?.[c.sid]) || null;
        const folded = state === 'COMPLETED' && !!session && !session.playoff && sessionDone(c.sid);
        return {
          sid: c.sid,
          session,
          split,
          folded,
          totals: folded ? (totals[c.sid] || { a: 0, b: 0 }) : null,
          matches: c.items.map(x => cardOf(r.tn, keys.get(x.match), x.match, x.state, viewer, now)),
        };
      }),
    };
  }).filter(shelf => shelf.count > 0);
}

/**
 * Every match as a card (cardOf), in the order the record keeps them: for a
 * reader that lays them out its own way — the results set them out session by
 * session, whatever they are doing (tournament-results.js). [] for a
 * tournament that is not match play.
 *
 * @param {{ id?: string, role?: string }|null|undefined} viewer
 */
export function mcCards(tn, viewer, now = Date.now()) {
  const r = read(tn);
  if (!r) return [];
  const keys = keysOf(r.mp);
  return matchesOf(r.mp).map(match => cardOf(r.tn, keys.get(match), match, matchState(match), viewer, now));
}

/**
 * One match to read hole by hole (V1: detailHTML): its card, and a row for
 * each hole — { hole, no, extra, result, status }: the place the result is
 * kept under, the hole of the course it is played on (a playoff goes round
 * its own few), whether it is past the match's own holes, who won it ('a',
 * 'b', 'h' for a halved one, null for one not played or not counted), and
 * how the match stood after it (matchplay.js: holeTimeline).
 *
 * null for a key the tournament has no match under.
 */
export function mcMatch(tn, matchId, viewer, now = Date.now()) {
  return mcMatchIn(read(tn), matchId, viewer, now);
}

/** The same, of a tournament that is already read (mcRead): for a rule that goes on to read the match itself. */
export function mcMatchIn(r, matchId, viewer, now = Date.now()) {
  if (!r || typeof matchId !== 'string') return null;
  const match = own(r.mp.matches || {}, matchId) ? r.mp.matches[matchId] : null;
  if (!match) return null;
  return { ...cardOf(r.tn, matchId, match, matchState(match), viewer, now), timeline: holeTimeline(match) };
}

/**
 * The member's way to their own match's holes: the earliest match they play
 * in that is not finished (matchplay.js: mpNextMatch) — { matchId, opens },
 * `opens` being its tee time while that is still ahead. null for a reader
 * with no match left to play.
 *
 * V1's Match Center has the way on each card; its home page has this one, for
 * the member's next match.
 */
export function mcDoor(tn, viewer, now = Date.now()) {
  const r = read(tn);
  if (!r || !viewer?.id) return null;
  const next = mpNextMatch(r.mp, viewer.id, { startDate: tn.startDate });
  if (!next) return null;
  const matchId = keysOf(r.mp).get(next.match);
  if (!matchId) return null;
  const lock = matchLocked(r.tn, next.match, viewer, now);
  return { matchId, opens: lock ? lock.time : null };
}

// ---- The scores under the matches ----

const recordRows = (mp, stats, keep) => Object.entries(stats)
  .filter(([pid]) => keep(pid))
  .map(([pid, s]) => ({ pid, name: String(mp.roster?.[pid]?.name || pid), ...s }))
  .sort((x, y) => y.points - x.points || y.w - x.w || x.name.localeCompare(y.name));

/**
 * A draw of singles' standings (V1: standingsHTML): a row for everybody with
 * a finished match — played, won, lost, halved, points — the most points
 * first, then the most wins, then by name. Nothing for a cup, whose headline
 * is the two teams' score.
 */
export function mcStandings(tn) {
  const r = read(tn);
  if (!r || r.kind !== 'singles') return [];
  return recordRows(r.mp, playerStats(r.mp), () => true);
}

/**
 * A cup's score session by session (V1: summaryHTML): `overall`, the two
 * teams' points; `rows`, a line for each session in the draw's order — the
 * playoff has none, it pays no point — and one more with no session for the
 * matches that name none; `playoff`, once one is drawn: who took it, or who
 * is up in it and how (`leader`, `status`).
 *
 * A match that names a session which is no longer there is counted in the
 * score and in no line, as on V1's page (matchplay.js: sessionTotals).
 *
 * null for anything but a cup, for a cup with no sessions, and while no
 * match is drawn.
 */
export function mcSummary(tn) {
  const r = read(tn);
  if (!r || r.kind !== 'cup') return null;
  const { mp } = r;
  const all = matchesOf(mp);
  if (!all.length) return null;
  const sessions = Object.values(mp.sessions || {}).filter(s => !s.playoff).sort(byDayNumber);
  if (!sessions.length) return null;
  const totals = sessionTotals(all);
  const out = mpOutcome(mp);
  const line = (session, v) => ({ session, a: v?.a || 0, b: v?.b || 0 });
  return {
    overall: teamTotals(all),
    rows: [
      ...sessions.map(s => line(s, totals[s.id])),
      ...(totals[UNGROUPED] ? [line(null, totals[UNGROUPED])] : []),
    ],
    playoff: out.playoff
      ? { winner: out.playoffWinner, leader: out.playoffSettled.leader, status: statusText(out.playoffSettled) } : null,
  };
}

/**
 * Every player's record in a cup, team by team, and how each pair has done
 * together (V1: statsHTML): `teams`, for each side its rows in the standings'
 * order; `pairs`, the pairs with the best balance of wins first, then those
 * who played the most. Only finished matches count (matchplay.js:
 * playerStats, pairStats). A player the roster gives no team stands in
 * neither table, as on V1's page.
 *
 * null for anything but a cup, and until a match is finished.
 */
export function mcStats(tn) {
  const r = read(tn);
  if (!r || r.kind !== 'cup') return null;
  const { mp } = r;
  const stats = playerStats(mp);
  if (!Object.keys(stats).length) return null;
  return {
    teams: TEAM_KEYS.map(k => ({ team: k, rows: recordRows(mp, stats, pid => mp.roster?.[pid]?.teamId === k) })),
    pairs: Object.values(pairStats(mp))
      .sort((x, y) => (y.w - y.l) - (x.w - x.l) || y.played - x.played)
      .map(p => ({
        team: p.teamId, names: p.players.map(pid => String(mp.roster?.[pid]?.name || pid)),
        played: p.played, w: p.w, l: p.l, h: p.h,
      })),
  };
}

// ---- The draw ----

/**
 * The draw as the «Хуваарь» tab reads it (V1: src/app.js, mpScheduleTabHTML,
 * over matchplay.js: mpSchedule): the sessions in the draw's order, each
 * with its matches by tee time — the ones with every match decided moved to
 * the end, and standing folded there but for the playoff. A session with no
 * match is left out; the matches that name no session come in one block of
 * their own, `session` null. A match that names a session which is no longer
 * there stands in no block, as on V1's tab.
 *
 *   { session, finished, folded, date, totals, matches }
 *
 * `date`: the session's day on the calendar, the tournament's first day
 * being day one; '' where either is missing. `totals`: the session's score
 * in a cup; null with no session.
 *
 * A side is named as a card names it. V1's tab prints the key of a player
 * the roster has no name for.
 */
export function mcSchedule(tn, viewer, now = Date.now()) {
  const r = read(tn);
  if (!r) return [];
  const { mp, kind } = r;
  const keys = keysOf(mp);
  const totals = kind === 'cup' ? sessionTotals(matchesOf(mp)) : {};
  return mpSchedule(mp, { doneLast: true }).filter(block => block.matches.length).map(({ session, matches, finished }) => ({
    session,
    finished,
    folded: finished && !!session && !session.playoff,
    date: session ? sessionDate(tn.startDate, session.day) : '',
    totals: kind === 'cup' && session ? (totals[session.id] || { a: 0, b: 0 }) : null,
    matches: matches.map(m => cardOf(r.tn, keys.get(m), m, matchState(m), viewer, now)),
  }));
}

// ---- The cups that are over ----

/**
 * The cups that are over, other than the one on the page, the latest first
 * (V1: historyHTML): each its id, name, the year it began, the two teams'
 * short names and points, and who took it.
 *
 * `winner` is the cup's (matchplay.js: mpOutcome): the side with more points,
 * else the one that won the playoff. V1's list compares the points alone, so
 * a cup settled by a playoff names nobody there.
 */
export function mcHistory(list, currentId) {
  const day = (tn) => (typeof tn.startDate === 'string' ? tn.startDate : '');
  return (Array.isArray(list) ? list : [])
    .map(tn => ({ tn, mp: tn && tnKind(tn) === 'ryder' && tn.id !== currentId ? soundMp(tn.mp) : null }))
    .filter(({ mp }) => mp && tournamentComplete(mp))
    .sort((x, y) => day(y.tn).localeCompare(day(x.tn)))
    .map(({ tn, mp }) => {
      const out = mpOutcome(mp);
      return {
        id: tn.id,
        name: typeof tn.name === 'string' ? tn.name : '',
        year: day(tn).slice(0, 4),
        a: { short: teamShort(mp, 'a'), points: out.totals.a },
        b: { short: teamShort(mp, 'b'), points: out.totals.b },
        winner: out.winner,
      };
    });
}
