// Caddies, as the console's caddie pages work with them (canvas «Вэб консол»,
// W24d–W24g), apart from any screen.
//
// Where they are kept (a new node; the database rules for it are the owner's
// to say yes to):
//   caddies/{club}/roster/{caddieId}  one caddie of the club:
//     { number, name, phone, working, days, note, createdAt, updatedAt, removedAt? }
//     `days` is seven letters, Monday first, '1' for a day they work: '1111100'.
//     A caddie taken off the list keeps their record with `removedAt`, so a
//     day already assigned still names them.
//   caddies/{club}/assign/{YYYY-MM-DD}/{gameId}  the caddies a game has:
//     { count, caddies: { caddieId: true }, by, at }
//     `count` is how many the game wants, as the caddie master sets it.
// {club} is the course's short key in @ubgolf/core's course registry
// ('sky', 'chinggis', 'horizon', 'forestclassic', 'forestlegacy'). A game belongs to the club whose course
// its location names.
//
// Every record is read for what it should be: anything else is left out,
// and nothing is made up.
import { resolveCourse } from '@ubgolf/core/courses';
import { soundGame } from '@ubgolf/core/game-record';
import { countAllPlayers } from '@ubgolf/core/game-time';

/** The most caddies a club's list is read to have. */
export const MOST_CADDIES = 500;
/** The most caddies one game may have: a flight is four players, a game two flights. */
export const MOST_PER_GAME = 8;
/** How long a caddie is out on the course with a game, from its tee time. */
export const ROUND_MS = 5 * 3600_000;
export const MOST_NAME = 60;
export const MOST_NOTE = 500;
export const ALL_DAYS = '1111111';

export type Caddie = {
  id: string;
  number: number;
  name: string;
  /** Digits only, as typed; '' when none. */
  phone: string;
  working: boolean;
  /** Seven letters, Monday first: '1' a day they work. */
  days: string;
  note: string;
  removed: boolean;
};

export type Assignment = { count: number; caddies: string[] };

const isMap = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const KEY = /^[A-Za-z0-9_-]{1,64}$/;
export const isKey = (v: unknown): v is string => typeof v === 'string' && KEY.test(v);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
export const isDay = (v: unknown): v is string => typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const word = (v: unknown, most: number) => (typeof v === 'string' ? v.trim().slice(0, most) : '');
const whole = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : null);

/** One caddie as the club's list keeps them; null for what is no caddie. */
export function soundCaddie(raw: unknown, id: string): Caddie | null {
  if (!isKey(id) || !isMap(raw)) return null;
  const number = whole(raw.number, 1, 999);
  const name = word(raw.name, MOST_NAME);
  if (number === null || !name) return null;
  const phone = typeof raw.phone === 'string' && /^\d{0,12}$/.test(raw.phone) ? raw.phone : '';
  const days = typeof raw.days === 'string' && /^[01]{7}$/.test(raw.days) ? raw.days : ALL_DAYS;
  return {
    id, number, name, phone,
    working: raw.working !== false,
    days,
    note: word(raw.note, MOST_NOTE),
    removed: typeof raw.removedAt === 'number',
  };
}

/** The club's list, read soundly, in number order; removed caddies are kept, marked. */
export function soundRoster(raw: unknown): Caddie[] {
  if (!isMap(raw)) return [];
  const out: Caddie[] = [];
  for (const [id, rec] of Object.entries(raw)) {
    const c = soundCaddie(rec, id);
    if (c) out.push(c);
    if (out.length >= MOST_CADDIES) break;
  }
  return out.sort((a, b) => a.number - b.number || a.name.localeCompare(b.name, 'mn'));
}

/** A day's assignments by game, read soundly: a caddie the list does not know is left out later, not here. */
export function soundDay(raw: unknown): Record<string, Assignment> {
  const out: Record<string, Assignment> = {};
  if (!isMap(raw)) return out;
  for (const [gameId, rec] of Object.entries(raw)) {
    if (!isKey(gameId) || !isMap(rec)) continue;
    const caddies = isMap(rec.caddies) ? Object.keys(rec.caddies).filter(k => isKey(k) && rec.caddies && (rec.caddies as Record<string, unknown>)[k] === true).slice(0, MOST_PER_GAME) : [];
    const count = whole(rec.count, 0, MOST_PER_GAME) ?? caddies.length;
    out[gameId] = { count: Math.max(count, caddies.length), caddies };
  }
  return out;
}

/** The weekday of a day, Monday 0 … Sunday 6. */
export const weekday = (day: string) => (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
export const worksOn = (c: Caddie, day: string) => c.days[weekday(day)] === '1';

/** A day `n` days after another: '2026-06-13' + 1 → '2026-06-14'. */
export function addDays(day: string, n: number): string {
  const d = new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400_000);
  return d.toISOString().slice(0, 10);
}
/** Today in Ulaanbaatar. */
export const todayUB = (now = Date.now()) => new Date(now + 8 * 3600_000).toISOString().slice(0, 10);

const minutesOf = (time: string) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time);
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const clock = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export type BoardGame = {
  id: string;
  time: string;
  /** Minutes after midnight, or null when the game has no time. */
  start: number | null;
  organiser: string;
  players: number;
  /** How many caddies the game wants. */
  want: number;
  /** The caddies it has, as the list knows them. */
  caddies: Caddie[];
  /** A caddie the members asked for by number, when they did. */
  asked: number | null;
  /** Wants more than it has. */
  open: boolean;
};

export type Board = {
  games: BoardGame[];
  /** Games that want more caddies than they have. */
  open: number;
  assigned: number;
  wanted: number;
  /** Caddies working that day and out with no game. */
  free: number;
  /** Caddies resting that day. */
  resting: number;
};

/** The club a game's location names, by its key; null for a course the registry does not know. */
export const clubOf = (game: { location?: unknown }): string | null => resolveCourse(game.location)?.key ?? null;

/**
 * One day of a club: its games, those that want caddies first, then by tee
 * time; and what the day's caddies are doing.
 */
export function dayBoard({ games, assign, roster, club, day }: {
  games: unknown; assign: Record<string, Assignment>; roster: Caddie[]; club: string; day: string;
}): Board {
  const known = new Map(roster.map(c => [c.id, c]));
  const list: BoardGame[] = [];
  const map = isMap(games) ? games : {};
  for (const [id, raw] of Object.entries(map)) {
    if (!isKey(id)) continue;
    const g = soundGame(raw) as Record<string, any> | null;
    if (!g || g.date !== day || g.deletedAt || g.bookingCancelled === true || clubOf(g) !== club) continue;
    const a = assign[id] ?? { count: 0, caddies: [] };
    const caddies = a.caddies.map(k => known.get(k)).filter((c): c is Caddie => !!c);
    const asked = whole(isMap(g.caddie) ? g.caddie.preferred : null, 1, 999);
    const wantRaw = whole(isMap(g.caddie) ? g.caddie.count : null, 0, MOST_PER_GAME) ?? 0;
    const want = Math.max(a.count || wantRaw, caddies.length);
    const time = typeof g.time === 'string' ? g.time : '';
    list.push({
      id, time, start: minutesOf(time),
      organiser: typeof g.creatorName === 'string' && g.creatorName ? g.creatorName : '—',
      players: countAllPlayers(g),
      want, caddies, asked, open: want > caddies.length,
    });
  }
  list.sort((a, b) => Number(b.open) - Number(a.open) || (a.start ?? 9999) - (b.start ?? 9999) || (a.id < b.id ? -1 : 1));
  const out = new Set(list.flatMap(g => g.caddies.map(c => c.id)));
  const on = roster.filter(c => !c.removed && c.working && worksOn(c, day));
  return {
    games: list,
    open: list.filter(g => g.open).length,
    assigned: list.reduce((n, g) => n + g.caddies.length, 0),
    wanted: list.reduce((n, g) => n + g.want, 0),
    free: on.filter(c => !out.has(c.id)).length,
    resting: roster.filter(c => !c.removed && (!c.working || !worksOn(c, day))).length,
  };
}

export type Pick =
  | { caddie: Caddie; state: 'free'; rounds: number }
  | { caddie: Caddie; state: 'busy'; with: string; back: string }
  | { caddie: Caddie; state: 'resting' };

/**
 * Who could go out with a game: the caddies free at its tee time, those with
 * fewest rounds that day first (and the one the members asked for before
 * them), then those out with another game, then those resting.
 * A caddie already with this game is free for it, even one since taken off
 * the list (so they can be unpicked; nobody else picks them).
 */
export function picksFor(board: Board, gameId: string, roster: Caddie[], day: string): Pick[] {
  const game = board.games.find(g => g.id === gameId);
  if (!game) return [];
  const rounds = new Map<string, number>();
  const clash = new Map<string, BoardGame>();
  for (const g of board.games) {
    for (const c of g.caddies) {
      rounds.set(c.id, (rounds.get(c.id) ?? 0) + 1);
      if (g.id === gameId) continue;
      const near = game.start === null || g.start === null || Math.abs(g.start - game.start) * 60_000 < ROUND_MS;
      if (near) clash.set(c.id, g);
    }
  }
  const free: Pick[] = [];
  const busy: Pick[] = [];
  const resting: Pick[] = [];
  for (const c of roster) {
    const mine = game.caddies.some(x => x.id === c.id);
    // A caddie off the list is offered only where the game already has them, so they can be taken off it.
    if (c.removed && !mine) continue;
    if (!mine && (!c.working || !worksOn(c, day))) { resting.push({ caddie: c, state: 'resting' }); continue; }
    const other = clash.get(c.id);
    if (!mine && other) {
      const back = other.start === null ? '' : clock(other.start + ROUND_MS / 60_000);
      busy.push({ caddie: c, state: 'busy', with: other.time, back });
      continue;
    }
    free.push({ caddie: c, state: 'free', rounds: rounds.get(c.id) ?? 0 });
  }
  const r = (p: Pick) => (p.state === 'free' ? p.rounds : 0);
  free.sort((a, b) => Number(b.caddie.number === game.asked) - Number(a.caddie.number === game.asked) || r(a) - r(b) || a.caddie.number - b.caddie.number);
  return [...free, ...busy, ...resting];
}

/** What the assign panel may save: the count and the caddies picked, all free for the game. */
export function assignmentDraft(picks: Pick[], chosen: string[], count: number):
  { ok: true; value: { count: number; caddies: Record<string, true> } } | { ok: false; why: 'count' | 'too-many' | 'not-free' } {
  if (!Number.isInteger(count) || count < 0 || count > MOST_PER_GAME) return { ok: false, why: 'count' };
  const unique = [...new Set(chosen)];
  if (unique.length > count) return { ok: false, why: 'too-many' };
  const free = new Set(picks.filter(p => p.state === 'free').map(p => p.caddie.id));
  if (!unique.every(id => free.has(id))) return { ok: false, why: 'not-free' };
  return { ok: true, value: { count, caddies: Object.fromEntries(unique.map(id => [id, true as const])) } };
}

export type CaddieForm = { number: string; name: string; phone: string; working: boolean; days: string; note: string };
export type FormError = 'number' | 'number-taken' | 'name' | 'phone' | 'days' | 'note';

/** A caddie as typed in the form, checked against the list: the record to save, or what is wrong. */
export function caddieDraft(form: CaddieForm, roster: Caddie[], id: string | null):
  { ok: true; value: { number: number; name: string; phone: string; working: boolean; days: string; note: string } } | { ok: false; errors: FormError[] } {
  const errors: FormError[] = [];
  const n = /^\d{1,3}$/.test(form.number.trim()) ? Number(form.number.trim()) : NaN;
  if (!(n >= 1 && n <= 999)) errors.push('number');
  else if (roster.some(c => !c.removed && c.id !== id && c.number === n)) errors.push('number-taken');
  const name = form.name.trim().replace(/\s+/g, ' ');
  if (!name || name.length > MOST_NAME) errors.push('name');
  const phone = form.phone.replace(/[\s-]/g, '');
  if (!/^\d{0,12}$/.test(phone) || (phone && phone.length < 8)) errors.push('phone');
  if (!/^[01]{7}$/.test(form.days)) errors.push('days');
  const note = form.note.trim();
  if (note.length > MOST_NOTE) errors.push('note');
  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { number: n, name, phone, working: form.working, days: form.days, note } };
}

export type RosterFilter = 'all' | 'working' | 'off';

/** The list as the roster page shows it: searched by name or number, cut by status. Removed caddies are not shown. */
export function rosterTable(roster: Caddie[], { query = '', filter = 'all' }: { query?: string; filter?: RosterFilter }) {
  const live = roster.filter(c => !c.removed);
  const counts = { all: live.length, working: live.filter(c => c.working).length, off: live.filter(c => !c.working).length };
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const rows = live.filter(c => (filter === 'all' || (filter === 'working') === c.working)
    && words.every(w => c.name.toLowerCase().includes(w) || String(c.number) === w.replace(/^0+/, '')));
  return { rows, counts };
}

/** A caddie's number as the club writes it: two figures at least, «07». */
export const numberWord = (n: number) => String(n).padStart(2, '0');
/** A phone with its last four hidden, as the list shows it to anyone looking over a shoulder: «9909 ••••». */
export const phoneShown = (p: string) => (p.length >= 8 ? `${p.slice(0, p.length - 4)} ••••` : p);
