// The club's seasons in numbers, apart from any screen: which years the club
// has played tournaments in; one season's figures — its tournaments, the
// people in them, the rounds and the matches played, the lowest round and
// who shot it, the formats — and who won what in it; and where its eagles
// and birdies fell, course by course and hole by hole.
//
// V1 has its own model for all of it (src/club-stats.js: seasonYears,
// defaultSeasonYear, seasonStats, championsWall, holeStats, which its
// statistics page draws: src/public-home.js) — V1 is not rewired to this
// file. The V2 mobile app's «Статистик» and «Eagle · Birdie» tabs read it
// from here, and scripts/test-club-seasons.mjs runs V1's model beside this
// file. Nothing of a tournament is worked out here a second time: its
// results are tournament-results.js's, its state and its days
// tournament-list.js's, a card strokeplay.js's. This file adds up. It is
// handed tournaments that have been read soundly (tournament-record.js), as
// the app hands them over.
//
// Where it parts from V1's model, on purpose (each is said again where it
// happens):
//   1. A season is the year of a tournament's first day, read as the list
//      reads a day (tournament-list.js: tnDayMs). A first day that is no
//      day puts a tournament in no season — the list reads such a
//      tournament as still to come, whatever it holds. V1 takes the first
//      four letters, wherever they are a number over 1900.
//   2. A tournament still to come counts as a tournament of its season and
//      under its format, and the people entered in it count. Nothing else
//      of it does, whatever cards and matches were left on its record: it
//      has no results on its own page either (tournament-results.js). V1
//      counts the rounds and the birdies it finds there, and names the
//      lowest round.
//   3. Which results a tournament has is the list's choice
//      (tournament-results.js: resultsKind), so the champions name what a
//      tournament's own row names: match play with nothing drawn has the
//      board its record holds. What format it is counted under, and that no
//      round of it is counted, stay its format's. V1 goes by the format
//      alone, and names nobody for it.
//   4. A person is counted once. A team's member is counted by the line the
//      roster holds for them, as the line itself is. V1 counts a member of a
//      team by their key besides, so a guest in a team, and a member whose
//      line carries an id other than its key, are two people there.
//   5. Of rounds level on the lowest score the earliest is named: in the
//      tournament that began first — of two that began on one day, the one
//      whose id stands first —, the earlier round, the line that stands
//      first on its board. V1 names the first it meets in whatever order it
//      was handed the tournaments.
//   6. Eagles and birdies are counted in one place (seasonHoles): over every
//      card with a hole in. V1 counts them a second time for its season's
//      tiles, over the finished rounds of the lines that stand on a board,
//      and the two counts part wherever a round is unfinished or a
//      Four-Ball's members hold the cards.
//   7. A course is the registry's own record — the one whose pars the cards
//      were read against (strokeplay.js: tnPars) — under the registry's name
//      for it, and one nobody has a card on is left out. V1 names it by the
//      record's first word for it, and keeps a course with no card.
//   8. The totals over the courses and the best hole of them all are worked
//      out here. V1 leaves both to its page.
//   9. What stands level is put in order by the letters' own numbers, the
//      same on every phone. V1 asks the browser, which orders by the
//      language it is set to.
//
// Kept as V1 has them: a tournament hidden from the home screen counts, and
// a deleted one does not; the season a page opens on (seasonNow); who is one
// person — a member by their id, a guest kept under a «p_» key by their
// name, anybody else by their key; a round is counted once it is finished,
// by a line that stands on a board — a Four-Ball's pairs have no card of
// their own, so its rounds are not counted; a match is counted once it is
// decided; only a tournament that is over has a champion — a board with
// somebody in first place, a cup with a decided match, a draw of singles
// with a decided match — the latest first.
//
// Pure: the clock is passed in, nothing here reads a database, and what it
// is given is not changed.

import { SP_HOLES, isTeamEntry, spActive, spPlayerCard, teamMemberIds, tnIsTeam, tnPars, tnScoring } from './strokeplay.js';
import { resolveCourse } from './courses.js';
import { nameKey } from './tournament-sheet.js';
import { tnKind, tnRoster } from './matchplay.js';
import { tnDayMs, tnRounds, tnState } from './tournament-list.js';
import { tnResults } from './tournament-results.js';
import { tnLogo } from './tournament-page.js';

const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isRecord = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const word = (v) => (typeof v === 'string' ? v : '');
/** Two words by their letters' own numbers: the same order on every phone, whatever language it is set to. */
const byLetters = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/** What a season counts its tournaments under, in the order a page lists them (V1: its page's FORMAT_KEYS). */
export const SEASON_FORMATS = ['stroke', 'stableford', 'team', 'ryder', 'match'];

// ---- Which season ----

/**
 * The tournaments there are to count (V1: liveList): a record with an id
 * that is not deleted. One hidden from the home screen stays — that is
 * about the home screen, and not about what was played.
 */
const kept = (tns) => (Array.isArray(tns) ? tns : [])
  .filter(tn => isRecord(tn) && typeof tn.id === 'string' && tn.id !== '' && tn.status !== 'deleted');

/**
 * The season a tournament belongs to: the year of its first day, as this
 * phone's calendar has it (tournament-list.js: tnDayMs). null for a
 * tournament whose first day is no day.
 *
 * V1 (tnYear) reads the first four letters of whatever stands there.
 */
export function seasonOf(tn) {
  const ms = tnDayMs(tn?.startDate);
  return ms === null ? null : new Date(ms).getFullYear();
}

/** The seasons there are — every year with a tournament — the latest first (V1: seasonYears). */
export function seasons(tns) {
  return [...new Set(kept(tns).map(seasonOf).filter(year => year !== null))].sort((a, b) => b - a);
}

/**
 * The season a page opens on (V1: defaultSeasonYear): this year when it has
 * a tournament, else the latest season there is, else this year — which
 * then has nothing in it.
 */
export function seasonNow(tns, now = Date.now()) {
  const thisYear = new Date(now).getFullYear();
  const years = seasons(tns);
  return years.includes(thisYear) || !years.length ? thisYear : years[0];
}

/** The season that is asked for: `ask.year` where it is a year, else the one a page opens on. */
const yearAsked = (all, ask, now) => (Number.isInteger(ask.year) ? ask.year : seasonNow(all, now));

/**
 * A season's tournaments in the order they began; two that began on one day
 * in the order of their ids. So nothing that is told of a season hangs on
 * the order its tournaments were handed over in.
 */
function inSeason(all, year) {
  const firstDay = (tn) => tnDayMs(tn.startDate);
  return all.filter(tn => seasonOf(tn) === year)
    .sort((a, b) => firstDay(a) - firstDay(b) || byLetters(a.id, b.id));
}

// ---- The people ----

/**
 * The people in a tournament, each as a key that is the same for them in
 * every tournament of the season (V1: personKeys): a member is their id —
 * the one their line carries, else the key it is kept under; a guest, kept
 * under a «p_» key, is their name, however its words are ordered and
 * capitalised (tournament-sheet.js: nameKey), and a guest of one word that
 * word; anybody else is the key they are kept under. A team is not a
 * person: its members are counted, each by the line the roster holds for
 * them — and by their key alone where it holds none. A record from before
 * scores were kept in the app has only the lines it was saved with: those
 * that have a name are counted, by the id they carry, else by the name.
 *
 * Two guests of one name are one person here, and a member who also stands
 * on an old sheet's line by name alone is two: a name is all such a line
 * has.
 *
 * V1 counts a team's member by the key in the team alone, and so a second
 * time wherever that member's own line is counted under another: under an
 * id it carries, or — a guest — under its name.
 */
function people(tn) {
  const keys = new Set();
  const byName = (name) => `n:${nameKey(name) || name.trim().toLowerCase()}`;
  const personOf = (key, line) => word(line?.userId) || (key.startsWith('p_') && word(line?.name) ? byName(line.name) : key);
  const roster = tnRoster(tn);
  const ids = isRecord(roster) ? Object.keys(roster) : [];
  if (ids.length) {
    ids.forEach((pid) => {
      const line = roster[pid];
      if (!isRecord(line)) return;
      if (!isTeamEntry(line)) keys.add(personOf(pid, line));
      else teamMemberIds(line).forEach(id => keys.add(personOf(id, own(roster, id) && isRecord(roster[id]) ? roster[id] : null)));
    });
  } else if (Array.isArray(tn.entries)) {
    tn.entries.forEach((e) => { if (word(e?.name)) keys.add(word(e.userId) || byName(e.name)); });
  }
  return keys;
}

// ---- A season ----

/**
 * A tournament that is over, as the champions' list names it — or null
 * where there is nobody to name (V1: championsWall's row). Its id, name,
 * days, venue and mark (tournament-page.js: tnLogo), and by what its
 * results are (`kind`: tournament-results.js, resultsKind):
 *
 *   'board'   `segments`, one for the board or one for each division that
 *             has somebody in first place: { division, won, total } —
 *             everybody level there, as the board ranks them, and what they
 *             stand on — the same reading a tournament's row in the list
 *             has (tournament-list.js: tnResult); `points`, the totals are
 *             Stableford points; `team`, the lines are teams. null for a
 *             board nobody holds a place on;
 *   'cup'     `teams` { a, b }, each its name, the short one, its colour,
 *             its mark and its points; `winner`, the side that took it, null
 *             for a cup that ended level; `byPlayoff`, it was taken in the
 *             playoff, on level points. null for a cup with no match decided;
 *   'singles' `leaders`, everybody level in first place of a draw's
 *             standings: { pid, name, points, userId } — `userId` the id a
 *             roster line carries where it is kept under another key, else
 *             null. A draw has standings and no winner: what to call those
 *             in front is a page's to say. null while no match is decided.
 */
function championOf(tn, results) {
  const base = {
    id: tn.id,
    name: word(tn.name),
    startDate: word(tn.startDate),
    endDate: word(tn.endDate),
    venue: word(tn.venue),
    logo: tnLogo(tn),
    kind: results.kind,
  };
  if (results.kind === 'cup') {
    if (!results.played) return null;
    return { ...base, teams: results.teams, winner: results.winner, byPlayoff: results.byPlayoff };
  }
  if (results.kind === 'singles') {
    if (!results.leaders.length) return null;
    const roster = isRecord(tn.mp?.roster) ? tn.mp.roster : {};
    const idOf = (pid) => (own(roster, pid) ? word(roster[pid]?.userId) : '') || null;
    return { ...base, leaders: results.leaders.map(r => ({ pid: r.pid, name: r.name, points: r.points, userId: idOf(r.pid) })) };
  }
  const segments = results.boards
    .filter(board => board.leaders.length)
    .map(board => ({ division: board.division, won: board.leaders, total: board.leaders[0].total }));
  if (!segments.length) return null;
  return { ...base, points: results.points, team: results.team, segments };
}

/**
 * One season in numbers, and its champions (V1: seasonStats and, for one
 * year, championsWall).
 *
 *   year         the season: `ask.year` where it is a year, else the one a
 *                page opens on (seasonNow);
 *   tournaments  how many tournaments began in it; of them `live` are being
 *                played, `upcoming` are still to come and `finished` are
 *                over (tournament-list.js: tnState);
 *   players      how many people are in them, each counted once (people);
 *   rounds       how many rounds were finished by a line of a board, over
 *                the tournaments ranked on one (tournament-results.js:
 *                fieldStats);
 *   matches      how many matches were decided, over the cups and the draws
 *                of singles;
 *   lowRound     the lowest of those rounds: { name, gross, toPar, round,
 *                tnId, tnName, tied } — who shot it, in which round of which
 *                tournament, and how many rounds of the season are level on
 *                it, this one counted. The earliest of those level is the
 *                one named. null while no round is finished;
 *   byFormat     how many tournaments of each format (SEASON_FORMATS):
 *                match play in two teams ('ryder'), a draw of singles
 *                ('match'), and of the rest those played for Stableford
 *                points, those played by teams, and stroke play;
 *   champions    the tournaments that are over and have somebody to name
 *                (championOf), the latest last day first; two that ended on
 *                one day, the later id first.
 *
 * A tournament still to come adds itself, its format and its people, and
 * nothing else. V1 adds the rounds on its record too.
 *
 * @param {object[]} tns the tournaments, read soundly
 * @param {{ year?: number, now?: number }} [ask]
 */
export function season(tns, ask = {}) {
  const now = ask.now ?? Date.now();
  const all = kept(tns);
  const year = yearAsked(all, ask, now);
  const list = inSeason(all, year);

  const players = new Set();
  const counts = { live: 0, upcoming: 0, final: 0 };
  const byFormat = Object.fromEntries(SEASON_FORMATS.map(format => [format, 0]));
  const champions = [];
  let rounds = 0;
  let matches = 0;
  let lowRound = null;

  list.forEach((tn) => {
    const state = tnState(tn, now);
    counts[state] += 1;
    people(tn).forEach(key => players.add(key));
    const kind = tnKind(tn);
    byFormat[kind !== 'stroke' ? kind : tnScoring(tn) === 'stableford' ? 'stableford' : tnIsTeam(tn) ? 'team' : 'stroke'] += 1;
    // Still to come: whatever was left on its record is no result (tournament-results.js).
    if (state === 'upcoming') return;

    const results = tnResults(tn, state, { now });
    if (kind !== 'stroke') {
      // Match play with nothing drawn has a board for its results, and no match to count.
      if (results.kind !== 'board') matches += results.played;
    } else if (results.stats) {
      results.stats.rounds.forEach((round) => {
        rounds += round.count;
        round.low.forEach((rec) => {
          if (!lowRound || rec.gross < lowRound.gross) {
            lowRound = { name: rec.name, gross: rec.gross, toPar: rec.toPar, round: rec.round, tnId: tn.id, tnName: word(tn.name), tied: 1 };
          } else if (rec.gross === lowRound.gross) lowRound.tied += 1;
        });
      });
    }
    if (state === 'final') {
      const row = championOf(tn, results);
      if (row) champions.push(row);
    }
  });

  const lastDay = (row) => tnDayMs(row.endDate || row.startDate) || 0;
  champions.sort((x, y) => lastDay(y) - lastDay(x) || byLetters(y.id, x.id));

  return {
    year,
    tournaments: list.length,
    live: counts.live,
    upcoming: counts.upcoming,
    finished: counts.final,
    players: players.size,
    rounds,
    matches,
    lowRound,
    byFormat,
    champions,
  };
}

// ---- Where the eagles and birdies fell ----

/**
 * The course a tournament's cards are read against (strokeplay.js: tnPars):
 * the registry's record that the tournament's course names, else the one
 * its venue names. null where neither names a course the registry holds —
 * a card there has no par to be set against.
 */
function courseOf(tn) {
  const pars = tnPars(tn);
  if (!pars) return null;
  return [tn.course, tn.venue].map(resolveCourse).find(course => course && course.pars === pars) || null;
}

/** The hole of a course with the most birdies and eagles together, the lowest number of those level; null where there is none. */
const bestHole = (holes) => holes.reduce((best, hole) => (hole.birdies + hole.eagles > (best ? best.birdies + best.eagles : 0) ? hole : best), null);

/**
 * Where a season's eagles and birdies fell (V1: holeStats, and what its
 * page adds up from it).
 *
 *   year      the season, as season() reads it;
 *   courses   the courses a card was kept on, the one with the most cards
 *             first, those level by name: { course, name, cards, eagles,
 *             birdies, holes, best } — the registry's key and name for it,
 *             how many cards, and for each hole 1 … 18 its par and how many
 *             eagles and birdies were made there: { hole, par, eagles,
 *             birdies }; `best`, its hole with the most of the two
 *             together, the lowest number of those level, or null where
 *             nobody made one;
 *   cards, eagles, birdies   the same over all the courses;
 *   best      the best hole of them all: { course, name, hole, par, eagles,
 *             birdies } — of holes level, the one on the course that stands
 *             first; null where nobody made a birdie.
 *
 * A card is one player's round with a hole in, finished or not
 * (strokeplay.js: spPlayerCard), in a tournament whose scores are kept in
 * the app hole by hole on a course the registry holds the pars of, and that
 * is being played or is over. The cards of a Four-Ball's members are
 * theirs, and counted; a Scramble's and a Foursome's card is the team's.
 * A hole is an eagle at two under its par or better, a birdie at one under
 * (strokeplay.js: holeDiffClass). Match play keeps no strokes, and a record
 * from before scores were kept in the app holds totals alone: neither has a
 * card here.
 *
 * V1 makes an entry for a course as soon as a tournament was held on it,
 * cards or none, and counts the cards left on a tournament still to come.
 *
 * @param {object[]} tns the tournaments, read soundly
 * @param {{ year?: number, now?: number }} [ask]
 */
export function seasonHoles(tns, ask = {}) {
  const now = ask.now ?? Date.now();
  const all = kept(tns);
  const year = yearAsked(all, ask, now);
  const byCourse = new Map();

  inSeason(all, year).forEach((tn) => {
    if (tnKind(tn) !== 'stroke' || !spActive(tn) || tnState(tn, now) === 'upcoming') return;
    const course = courseOf(tn);
    if (!course) return;
    const rounds = tnRounds(tn);
    Object.keys(tn.sp.players).forEach((pid) => {
      for (let round = 1; round <= rounds; round++) {
        const card = spPlayerCard(tn, pid, round);
        if (!card || !card.total.holesIn) continue;
        if (!byCourse.has(course.key)) {
          byCourse.set(course.key, {
            course: course.key,
            name: course.name,
            cards: 0,
            eagles: 0,
            birdies: 0,
            holes: Array.from({ length: SP_HOLES }, (_, i) => ({ hole: i + 1, par: Number(course.pars[i + 1]) || null, eagles: 0, birdies: 0 })),
          });
        }
        const at = byCourse.get(course.key);
        at.cards += 1;
        card.holes.forEach((hole) => {
          if (hole.cls === 'eagle') { at.holes[hole.hole - 1].eagles += 1; at.eagles += 1; }
          else if (hole.cls === 'birdie') { at.holes[hole.hole - 1].birdies += 1; at.birdies += 1; }
        });
      }
    });
  });

  const courses = [...byCourse.values()]
    .sort((a, b) => b.cards - a.cards || byLetters(a.name, b.name))
    .map(course => ({ ...course, best: bestHole(course.holes) }));
  let best = null;
  courses.forEach((course) => {
    if (course.best && (!best || course.best.birdies + course.best.eagles > best.birdies + best.eagles)) {
      best = { course: course.course, name: course.name, ...course.best };
    }
  });
  const sum = (key) => courses.reduce((n, course) => n + course[key], 0);
  return { year, cards: sum('cards'), eagles: sum('eagles'), birdies: sum('birdies'), best, courses };
}
