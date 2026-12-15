// «Хуваарь»: what V1's admin page lists on its schedule tab (src/app.js:
// renderAdminScheduleTab), worked out apart from any screen — the games from
// a week ago on in the order they tee off, and the tournaments that have a
// draw to print. The sheets themselves (a game's scorecard, a tournament's
// start list) are V1's pages still: a row names the address of each.
//
// The list is V1's, one for one:
//   - a game is every record kept under games/ that is not marked deleted
//     and tees off a week back or later; nothing ends the list ahead;
//   - the order is the tee times', and of two games at one time the one
//     made later stands first; a game with no time starts with its day;
//   - «players» is the seats taken in its flights: the waiting list is not
//     counted;
//   - a tournament is listed when it is not deleted and has a draw: matches
//     drawn, or a round with flights where its scores are kept in the app.
// Four things are not V1's:
//   - the clock: a tee time and «a week ago» are Ulaanbaatar's here,
//     wherever the browser is (V1 goes by the browser's own clock). A tee
//     time is a day and a time of day as the forms write them («2026-05-15»,
//     «07:30»); V1 lists whatever else the browser can read as a date too;
//   - the tournaments stand the latest first day first (V1 lists them as
//     the database keeps them, which is the oldest made first);
//   - a game and a tournament are known by the key they are kept under,
//     the address their pages are asked for by, whatever the record says
//     of itself;
//   - a place or a name longer than any is (MOST_SHOWN letters) is listed
//     by its beginning and «…»: one record does not push the rest off the
//     page. V1's own page for the game or the tournament says the whole.
//
// Every game and every tournament is read soundly (@ubgolf/core:
// game-record.js soundGame, tournament-record.js soundTournament).
import { gameSeats } from '@ubgolf/core/game-list';
import { soundGame } from '@ubgolf/core/game-record';
import { spActive } from '@ubgolf/core/strokeplay';
import { drawnRounds } from '@ubgolf/core/tournament-page';
import { soundTournament } from '@ubgolf/core/tournament-record';
import { dayOf } from './days.ts';
import { V1_URL } from './menu.ts';
import { teeMoment } from './stats.ts';

/** How far back a tee time keeps a game on the list. */
export const WEEK_MS = 7 * 24 * 3600_000;

export type SchedGame = {
  /** The key it is kept under. */
  id: string;
  /** Its day as the record writes it: «2026-05-15». */
  day: string;
  /** Its tee time as a moment, by Ulaanbaatar's clock. */
  start: number;
  /** Whether the record says a time: a game that says none starts with its day. */
  timed: boolean;
  location: string;
  /** The seats taken in its flights. */
  players: number;
};

/** One day of the list: its games in the order they tee off. */
export type SchedDay = { day: string; games: SchedGame[] };

export type SchedTournament = {
  /** The key it is kept under. */
  id: string;
  name: string;
  /** Its first day and its last as the record writes them; '' for what is no day. */
  start: string;
  end: string;
  venue: string;
};

/** The most letters of a place or a name the list shows. */
export const MOST_SHOWN = 100;

const word = (v: unknown) => (typeof v === 'string' ? v : '');
/** A place or a name as the list shows it: whole, or its first MOST_SHOWN letters and «…». */
export function shown(v: unknown): string {
  const s = word(v).trim();
  const letters = Array.from(s.slice(0, 2 * MOST_SHOWN + 2));
  if (letters.length <= MOST_SHOWN) return s;
  return `${letters.slice(0, MOST_SHOWN).join('').trimEnd()}…`;
}
const day = (v: unknown) => (dayOf(v) ? (v as string) : '');
/** A key something is kept under: not a name every object answers to, which is nobody's key. */
const isKey = (key: string) => key !== '' && !(key in Object.prototype);

/** The games of the list, in order: every game under games/ that tees off from a week before `now` on. */
export function schedGames(raw: unknown, now: number): SchedGame[] {
  if (!raw || typeof raw !== 'object') return [];
  const rows: (SchedGame & { made: number })[] = [];
  for (const [id, record] of Object.entries(raw)) {
    if (!isKey(id)) continue;
    const g = soundGame(record) as Record<string, any> | null;
    if (!g || g.status === 'deleted') continue;
    const time = word(g.time);
    const start = teeMoment(word(g.date), time);
    if (start === null || start < now - WEEK_MS) continue;
    rows.push({
      id, day: g.date, start, timed: time !== '', location: shown(g.location), players: gameSeats(g).taken,
      made: Number(g.createdAt) || 0,
    });
  }
  // What is equal stays in the order it came in, which is the database's own.
  rows.sort((a, b) => a.start - b.start || b.made - a.made);
  return rows.map(({ made: _, ...game }) => game);
}

/** The games under their days, as the list heads them: the order kept. */
export function byDay(games: SchedGame[]): SchedDay[] {
  const days: SchedDay[] = [];
  for (const g of games) {
    const last = days[days.length - 1];
    if (last && last.day === g.day) last.games.push(g);
    else days.push({ day: g.day, games: [g] });
  }
  return days;
}

/**
 * Where the list's way past the week gone by leads: the first day from
 * `today` on that has a game. '' when no earlier day stands above it, or
 * when no such day is there: nothing to pass, or nowhere to go.
 */
export function dayAhead(days: SchedDay[], today: string): string {
  if (!days.length || !(days[0].day < today)) return '';
  return days.find((d) => d.day >= today)?.day ?? '';
}

/** Whether a tournament has a draw the sheets can lay out (V1: tnHasPrintableDraw). */
export function hasDraw(tn: Record<string, any>): boolean {
  const matches = tn.mp?.matches;
  if (matches && typeof matches === 'object' && Object.keys(matches).length > 0) return true;
  return spActive(tn) && drawnRounds(tn).length > 0;
}

/** The tournaments that have a draw to print, the latest first day first. */
export function schedTournaments(raw: unknown): SchedTournament[] {
  if (!raw || typeof raw !== 'object') return [];
  const rows: (SchedTournament & { made: number })[] = [];
  for (const [id, record] of Object.entries(raw)) {
    if (!isKey(id)) continue;
    const tn = soundTournament(record) as Record<string, any> | null;
    // A record that says no id of its own is what is left of a deleted one when a late stroke is written: V1 leaves it out too.
    if (!tn || !tn.id || tn.status === 'deleted' || !hasDraw(tn)) continue;
    rows.push({
      id, name: shown(tn.name), start: day(tn.startDate), end: day(tn.endDate), venue: shown(tn.venue),
      made: Number(tn.createdAt) || 0,
    });
  }
  // A tournament with no first day stands last; of two that begin on one day, the one made later first.
  rows.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : 0) || b.made - a.made);
  return rows.map(({ made: _, ...tn }) => tn);
}

/** V1's pages for a game: its scorecard to print, and the game's own page. */
export const gameLinks = (id: string) => ({ scorecard: `${V1_URL}/#/scorecard/${id}`, details: `${V1_URL}/#/game/${id}` });
/** V1's pages for a tournament: its start list to print, and the tournament's own page. */
export const tournamentLinks = (id: string) => ({ startList: `${V1_URL}/#/tnschedule/${id}`, details: `${V1_URL}/#/tournament/${id}` });
