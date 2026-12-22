// «Захиалгын тайлан»: who plays on which day, over a range of days the
// admin chooses — a line per person, a column per day, in each cell how many
// games that person has a seat in that day, with a total per person and per
// day (the owner's sheet of 2026-12-22). Worked out apart from any screen and
// from any file format: `bookingGrid` is the table, `gridCells` the same
// table as plain cells (words and numbers) that a spreadsheet file, the
// clipboard or, later, a sheet kept elsewhere can take as they are.
//
// What is counted:
//   - a game is every record under games/ that is not marked deleted, whose
//     day is a day of the range (the day as the record writes it), at the
//     course asked for or at any;
//   - a person has a booking in a game when they sit in one of its flights.
//     The waiting list is not a seat and is not counted;
//   - a person is known by their key. Their name is the members' list's;
//     where the list does not have them (a guest), the name the game keeps.
// Every game is read soundly (@ubgolf/core/game-record: soundGame).
import { rosterOf } from '@ubgolf/core/game-roster';
import { soundGame } from '@ubgolf/core/game-record';
import { dayOf, nextDay } from './days.ts';
import type { MemberRow } from './members.ts';
import { shown } from './schedule.ts';
import { plainName } from './tee-times.ts';

/** The most days one table runs over. */
export const MOST_DAYS = 92;
/** The most letters of a name or a place the table shows. */
const NAME_SHOWN = 60;

export type GridDay = {
  /** The day as a record writes it: «2026-12-24». */
  day: string;
  /** A Saturday or a Sunday. */
  weekend: boolean;
  /** Monday 0 … Sunday 6. */
  weekday: number;
};

/** One game a person has a seat in. */
export type PersonGame = {
  /** The key the game is kept under. */
  id: string;
  day: string;
  /** Its tee time as the record writes it; '' where it says none. */
  time: string;
  course: string;
  /** The club's booking code, where the game has one. */
  code: string;
  /** The seats taken in its flights. */
  players: number;
  organiser: boolean;
};

export type GridRow = {
  id: string;
  name: string;
  /** In the members' list. */
  member: boolean;
  /** Games per day, in the order of the table's days. */
  cells: number[];
  total: number;
  /** Their games of the range, in the order they tee off. */
  games: PersonGame[];
};

export type BookingGrid = {
  from: string;
  to: string;
  days: GridDay[];
  /** In name order (Mongolian's). */
  rows: GridRow[];
  /** Seats per day, in the order of the days. */
  dayTotals: number[];
  total: number;
  /** How many games of the range are counted. */
  games: number;
  /** Every course that has a game in the range, whatever course was asked for. */
  courses: string[];
};

export type Ask = { from: string; to: string; course?: string };
export type RangeFault = 'day' | 'order' | 'long';

const count = (written: string) => { const d = dayOf(written)!; return Date.UTC(d.y, d.m - 1, d.d); };

/** What is wrong with a range, or null: both ends days, the last not before the first, MOST_DAYS at most. */
export function rangeFault(from: string, to: string): RangeFault | null {
  if (!dayOf(from) || !dayOf(to)) return 'day';
  if (to < from) return 'order';
  return (count(to) - count(from)) / 86400_000 + 1 > MOST_DAYS ? 'long' : null;
}

/** The days of a range, both ends in it; none for a range that has a fault. */
export function daysOf(from: string, to: string): GridDay[] {
  if (rangeFault(from, to)) return [];
  const days: GridDay[] = [];
  for (let day = from; day <= to; day = nextDay(day)) {
    const weekday = (new Date(count(day)).getUTCDay() + 6) % 7;
    days.push({ day, weekday, weekend: weekday >= 5 });
  }
  return days;
}

const isMap = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const isKey = (key: string) => key !== '' && !(key in Object.prototype);

/** The table for a range of days; with a faulty range, a table of no days. */
export function bookingGrid(rawGames: unknown, members: readonly MemberRow[], ask: Ask): BookingGrid {
  const days = daysOf(ask.from, ask.to);
  const at = new Map(days.map((d, i) => [d.day, i] as const));
  const byId = new Map(members.map(m => [m.id, m] as const));
  const want = ask.course ?? '';
  const rows = new Map<string, GridRow>();
  const courses = new Set<string>();
  let games = 0;

  for (const [key, record] of Object.entries(isMap(rawGames) ? rawGames : {})) {
    if (!isKey(key)) continue;
    const g = soundGame(record) as Record<string, any> | null;
    if (!g || g.status === 'deleted' || typeof g.date !== 'string') continue;
    const col = at.get(g.date);
    if (col === undefined) continue;
    const course = shown(plainName(g.location), NAME_SHOWN);
    if (course) courses.add(course);
    if (want && course !== want) continue;
    const { groups } = rosterOf(g) as { groups: unknown[][] };
    // A person sits in a game once, whatever the record says.
    const seated = new Map<string, unknown>();
    for (const p of groups.flat()) if (isMap(p) && typeof p.id === 'string' && isKey(p.id) && !seated.has(p.id)) seated.set(p.id, p.name);
    if (!seated.size) continue;
    games += 1;
    const game = {
      id: key, day: g.date as string, time: typeof g.time === 'string' ? g.time : '', course,
      code: g.bookingCode != null && g.bookingCode !== '' ? shown(String(g.bookingCode), 40) : '',
      players: seated.size,
    };
    for (const [id, kept] of seated) {
      let row = rows.get(id);
      if (!row) {
        const m = byId.get(id);
        row = {
          id, member: !!m, name: (m ? shown(m.name, NAME_SHOWN) : shown(plainName(kept), NAME_SHOWN)) || id,
          cells: days.map(() => 0), total: 0, games: [],
        };
        rows.set(id, row);
      }
      row.cells[col] += 1;
      row.total += 1;
      row.games.push({ ...game, organiser: g.createdBy === id });
    }
  }

  const list = [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'mn') || (a.id < b.id ? -1 : 1));
  // A time written «9:05» stands before «10:00».
  const order = (g: PersonGame) => `${g.day} ${g.time.padStart(5, '0')}`;
  for (const r of list) r.games.sort((a, b) => (order(a) < order(b) ? -1 : order(a) > order(b) ? 1 : a.id < b.id ? -1 : 1));
  const dayTotals = days.map((_, i) => list.reduce((n, r) => n + r.cells[i], 0));
  return {
    from: ask.from, to: ask.to, days, rows: list, dayTotals, total: dayTotals.reduce((n, x) => n + x, 0), games,
    courses: [...courses].sort((a, b) => a.localeCompare(b, 'mn')),
  };
}

export type Sort = 'name' | 'total';
/** The rows a search leaves (every word somewhere in the name), in the order asked: by name, or the most games first. */
export function shownRows(rows: readonly GridRow[], query: string, sort: Sort): GridRow[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const left = rows.filter(r => words.every(w => r.name.toLowerCase().includes(w)));
  // The sort keeps the name order among equals.
  return sort === 'total' ? [...left].sort((a, b) => b.total - a.total) : left;
}

export type Cell = string | number;
/**
 * The table as plain cells, the way the owner's sheet lays it out: a heading
 * line («No.», the name, a day a column as «2026-12-24», the total), a line
 * per person with their games of each day (an empty cell for none), and the
 * line of the days' totals. The totals are those of the rows given.
 */
export function gridCells(grid: BookingGrid, rows: readonly GridRow[], words: { no: string; name: string; total: string; dayTotal: string }): Cell[][] {
  const head: Cell[] = [words.no, words.name, ...grid.days.map(d => d.day), words.total];
  const body = rows.map((r, i): Cell[] => [i + 1, r.name, ...r.cells.map(n => n || ''), r.total]);
  const totals = grid.days.map((_, i) => rows.reduce((n, r) => n + r.cells[i], 0));
  return [head, ...body, ['', words.dayTotal, ...totals, totals.reduce((n, x) => n + x, 0)]];
}

/** One person's games of the range as plain cells: a heading line, then a line a game (day, time, course, players, the club's code). */
export function personCells(row: GridRow, words: { day: string; time: string; course: string; players: string; code: string }): Cell[][] {
  return [[words.day, words.time, words.course, words.players, words.code], ...row.games.map((g): Cell[] => [g.day, g.time, g.course, g.players, g.code])];
}

/** Every game of the rows given, a line a seat, as plain cells: the name first, then as `personCells`. */
export function listCells(rows: readonly GridRow[], words: { name: string; day: string; time: string; course: string; players: string; code: string }): Cell[][] {
  return [[words.name, words.day, words.time, words.course, words.players, words.code],
    ...rows.flatMap(r => r.games.map((g): Cell[] => [r.name, g.day, g.time, g.course, g.players, g.code]))];
}

/** A name as a file's name or a sheet's name can hold it: no \ / ? * [ ] : and the like, 31 letters at most; '' for none left. */
export const fileWord = (name: string) => Array.from(name.replace(/[\\/?*[\]:<>|"']+/g, ' ').replace(/\s+/g, ' ').trim()).slice(0, 31).join('');

/** Cells as text a spreadsheet takes when it is pasted: a tab between cells, a line a row; no tab or line break inside a cell. */
export const cellsText = (cells: Cell[][]) => cells.map(row => row.map(c => String(c).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');

/** The day `n` days after one. */
export function dayAfter(written: string, n: number): string {
  return dayOf(written) ? new Date(count(written) + n * 86400_000).toISOString().slice(0, 10) : '';
}
