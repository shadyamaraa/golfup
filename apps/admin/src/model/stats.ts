// «Статистик»: the numbers V1's admin page shows on its statistics tab
// (src/app.js: renderAdminStatsTab), worked out apart from any screen — how
// many games there are, who makes and joins them, where they are played.
//
// The counts are V1's, one for one:
//   - a game is every record kept under games/; one marked deleted is left
//     out of everything but the count of deleted games;
//   - a month cuts the games by their day, and the months offered are those
//     that have a game;
//   - «made» is a game that names the member as its maker; «joined» a game
//     whose flights seat them and somebody else made, so the two add up
//     with no game counted twice. The waiting list is not counted;
//   - «active» is anybody seated in a game that teed off in the last thirty
//     days, among the games shown;
//   - a booking is a game that holds the club's booking id.
// One thing is not V1's: the clock. A game's day and tee time, «this month»
// and the thirty days are Ulaanbaatar's here, wherever the browser is (V1
// goes by the browser's own clock for a tee time and by UTC for the month).
//
// Every game is read soundly (@ubgolf/core: game-record.js soundGame), and
// the members are those «Гишүүд, эрх» lists (src/model/members.ts).
import { soundGame } from '@ubgolf/core/game-record';
import { ensureArray, ensureGroups } from '@ubgolf/core/game-time';

const UB_MS = 8 * 3600_000;
/** How far back a tee time counts a player as active. */
export const ACTIVE_MS = 30 * 24 * 3600_000;
/** How many of the places games are played at are shown. */
export const MOST_PLACES = 5;
/** The choice that is no month: every game. */
export const ALL = 'all';

export type StatGame = {
  /** The key it is kept under. */
  id: string;
  /** Its day as the record writes it, «2026-05-15»; '' where it has none. */
  day: string;
  /** Its tee time as a moment, by Ulaanbaatar's clock; null where the day or the time is not one. */
  start: number | null;
  location: string;
  /** The member who made it; '' where the record does not say. */
  by: string;
  booked: boolean;
  deleted: boolean;
  /** The members its flights seat, each once. */
  players: string[];
};

/** A member as the statistics need one: «Гишүүд, эрх»'s row has all of it. */
export type StatMember = { id: string; name: string; status: 'active' | 'hold' };

export type StatRow = { id: string; name: string; held: boolean; made: number; joined: number; total: number };

export type Stats = {
  /** The months that have a game, the newest first: «2026-05». */
  months: string[];
  /** The month the numbers are of, or ALL: a month asked for that has no game is ALL. */
  month: string;
  /** Games that are not deleted. */
  games: number;
  /** Of those, the games of the month it is now. */
  thisMonth: number;
  /** Players seated in a game that teed off in the last thirty days. */
  active30: number;
  /** Games booked with the club. */
  booked: number;
  /** Games marked deleted. */
  deleted: number;
  /** Where the games are played: the places with the most games, MOST_PLACES of them. */
  places: { name: string; games: number }[];
  /** Every member with a game, the most games first. */
  rows: StatRow[];
  sums: { made: number; joined: number; total: number };
};

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^(\d{1,2}):(\d{2})$/;

/**
 * A tee time as a moment, by Ulaanbaatar's clock. A game with no time starts
 * with its day, as on V1. null where the day or the time is not one.
 */
export function teeMoment(day: string, time: string): number | null {
  const d = DAY.exec(day);
  const t = time === '' ? ['', '0', '0'] : TIME.exec(time);
  if (!d || !t) return null;
  const ms = Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(t[1]), Number(t[2])) - UB_MS;
  // What the calendar or the clock does not have (the 31st of June, 24:00, 07:60) comes back as another moment: no tee time.
  const written = `${day}T${t[1].padStart(2, '0')}:${t[2].padStart(2, '0')}`;
  return new Date(ms + UB_MS).toISOString().slice(0, 16) === written ? ms : null;
}

/** games/ as the statistics read it: every record there is, read soundly. */
export function statGames(raw: unknown): StatGame[] {
  if (!raw || typeof raw !== 'object') return [];
  const out: StatGame[] = [];
  for (const [id, record] of Object.entries(raw)) {
    const g = soundGame(record) as Record<string, any> | null;
    if (!g) continue;
    const day = typeof g.date === 'string' ? g.date : '';
    const players = new Set<string>();
    for (const flight of ensureGroups(g.groups)) {
      for (const p of ensureArray(flight)) if (p && typeof p.id === 'string' && p.id) players.add(p.id);
    }
    out.push({
      id,
      day,
      start: teeMoment(day, typeof g.time === 'string' ? g.time : ''),
      location: typeof g.location === 'string' ? g.location : '',
      by: typeof g.createdBy === 'string' ? g.createdBy : '',
      booked: !!g.bookingId,
      deleted: g.status === 'deleted',
      players: [...players],
    });
  }
  return out;
}

/** The month a day is in, «2026-05»; '' for a day that does not begin with one. */
const monthOf = (day: string) => (/^\d{4}-\d{2}$/.test(day.slice(0, 7)) ? day.slice(0, 7) : '');
const bump = (counts: Map<string, number>, key: string) => { counts.set(key, (counts.get(key) ?? 0) + 1); };

/** The statistics of every game, or of one month's, as they stand at `now`. */
export function gameStats(games: StatGame[], members: StatMember[], { month = ALL, now }: { month?: string; now: number }): Stats {
  const live = games.filter(g => !g.deleted);
  const months = [...new Set(live.map(g => monthOf(g.day)).filter(Boolean))].sort().reverse();
  const shown = month !== ALL && months.includes(month) ? month : ALL;
  const ofMonth = (g: StatGame) => shown === ALL || g.day.startsWith(shown);
  const nowMonth = new Date(now + UB_MS).toISOString().slice(0, 7);

  const made = new Map<string, number>();
  const joined = new Map<string, number>();
  const played = new Map<string, number>();
  const active = new Set<string>();
  let count = 0;
  let booked = 0;
  let thisMonth = 0;
  for (const g of live) {
    if (!ofMonth(g)) continue;
    count += 1;
    if (g.by) bump(made, g.by);
    if (g.booked) booked += 1;
    if (g.day.startsWith(nowMonth)) thisMonth += 1;
    if (g.location) bump(played, g.location);
    const teedOff = g.start !== null && g.start >= now - ACTIVE_MS && g.start <= now;
    for (const id of g.players) {
      // A game of the player's own is «made», not «joined»: the two add up with no game counted twice.
      if (id !== g.by) bump(joined, id);
      if (teedOff) active.add(id);
    }
  }

  const rows = members
    .map((m): StatRow => {
      const mine = made.get(m.id) ?? 0;
      const others = joined.get(m.id) ?? 0;
      return { id: m.id, name: m.name, held: m.status === 'hold', made: mine, joined: others, total: mine + others };
    })
    .filter(r => r.total > 0)
    .sort((a, b) => b.total - a.total || b.made - a.made);
  const places = [...played].map(([name, n]) => ({ name, games: n }))
    .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name, 'mn'))
    .slice(0, MOST_PLACES);

  return {
    months,
    month: shown,
    games: count,
    thisMonth,
    active30: active.size,
    booked,
    deleted: games.filter(g => g.deleted && ofMonth(g)).length,
    places,
    rows,
    sums: rows.reduce((s, r) => ({ made: s.made + r.made, joined: s.joined + r.joined, total: s.total + r.total }), { made: 0, joined: 0, total: 0 }),
  };
}

/** A month as the console writes one: «2026.05». */
export const monthWord = (month: string) => month.replace('-', '.');

/** The time of day at a moment, on Ulaanbaatar's clock: «17:05». */
export const clockUB = (ms: number) => new Date(ms + UB_MS).toISOString().slice(11, 16);
