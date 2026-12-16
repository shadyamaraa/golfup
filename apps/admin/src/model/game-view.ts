// A game as an admin looks at it in «Цаг захиалга» («Харах» on a game): who
// organises it, who plays in each flight and who waits, its round, format
// and tee, who sees it, and at the club's own course its booking and the log
// of what was done with it, by whom. Read only: the page shows what the
// database holds now, and nothing here writes.
//
// The game comes as the page reads every game, soundly
// (@ubgolf/core/game-record: soundGame, through src/model/tee-times.ts:
// gameAt). That reading holds the places the rules read to their kind; the
// rest of a log line (what the club said, the error) is held here.
import { bookingState } from '@ubgolf/core/booking-sync';
import { gameFormat } from '@ubgolf/core/game-formats';
import { rosterOf } from '@ubgolf/core/game-roster';
import { teeWanted } from '@ubgolf/core/ghin-course';
import type { MemberRow } from './members.ts';
import { shown } from './schedule.ts';
import { plainName, type BookingWord } from './tee-times.ts';

/** The most letters a name is shown with; a longer one is cut with «…». */
export const NAME_SHOWN = 60;
/** The most letters a note is shown with. */
export const NOTE_SHOWN = 1000;
/** The most lines of a booking's log the view lists: the latest. */
export const LOG_SHOWN = 50;

export type ViewPlayer = {
  id: string;
  /** The member's name as the members' list has it; the name the game keeps where they are not a member (any more). */
  name: string;
  /** In the members' list. */
  member: boolean;
  organiser: boolean;
  /** They have strokes entered on their card. */
  scored: boolean;
};

export type LogLine = {
  /** When, in milliseconds; null where the line does not say. */
  at: number | null;
  /** What happened, as the log keeps it ('hold_ok', 'cancel_failed' …). */
  event: string;
  /** Who did it: a member's name, the key where they are no member, '' where the line does not say. */
  by: string;
  /** What the club handed back, or how many, where the line keeps it. */
  detail: string;
  error: string;
  /** The answer's status where the club's request failed. */
  status: number | null;
  /** Where the club's booking was checked and differs: how ('date_differs', 'not_found' …). */
  issues: string[];
};

export type Audience = 'public' | 'followers' | 'private';
export type Source = 'app' | 'console' | '';

export type GameView = {
  id: string;
  date: string;
  time: string;
  /** The course as the game names it. */
  course: string;
  holes: string;
  /** 'stroke', 'match', 'skins', 'stableford', 'scramble', 'fourball' or 'foursome'. */
  format: string;
  /** The tee the game's differentials are worked out from, as the form names one: «White · 69.4 / 127». */
  tee: { key: string; label: string } | null;
  audience: Audience;
  note: string;
  organiser: { id: string; name: string };
  /** Places in a flight. */
  size: number;
  flights: ViewPlayer[][];
  waiting: ViewPlayer[];
  /** Players in the flights. */
  players: number;
  /** At the club's own course: its booking; null at any other. */
  booking: {
    word: BookingWord; code: string | null; source: Source; reason: 'slot_lost' | 'skipped' | '';
    /** Where the club's booking was last checked and differs: how. */
    issues: string[];
  } | null;
  /** The booking's log, latest first. */
  log: LogLine[];
  deleted: boolean;
  createdAt: number | null;
};

const isMap = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : isMap(v) ? Object.values(v) : []);
/** A moment the app could have written: none before 2000 (a stand-in's or a legacy record's 0 or 1 is no moment). */
const moment = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= Date.UTC(2000, 0, 1) ? v : null);
const rating = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
/** A word or a number the log keeps, as one line of text. */
const said = (v: unknown, most: number) => (typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v))
  ? shown(String(v).replace(/\s+/g, ' '), most) : '');
/** How a checked booking differs: a list, or words parted by commas as the log keeps them; eight at most. */
const issuesOf = (v: unknown): string[] => (typeof v === 'string' ? v.split(',') : list(v))
  .map(x => said(x, 40).trim()).filter(Boolean).slice(0, 8);

/** A tee as the form names one: its colour, then its rating and slope where the game keeps them. */
function teeLabel(key: string, r: number | null, slope: number | null): string {
  const word = String((teeWanted(key) as { word?: unknown }).word || key);
  const colour = shown(word.charAt(0).toUpperCase() + word.slice(1), 30);
  return r !== null && slope !== null ? `${colour} · ${r.toFixed(1)} / ${slope}` : colour;
}

/** Whose name the view shows for a member's key. */
function nameOf(id: string, kept: unknown, members: ReadonlyMap<string, MemberRow>): { name: string; member: boolean } {
  const m = members.get(id);
  if (m) return { name: shown(m.name, NAME_SHOWN) || id, member: true };
  return { name: shown(plainName(kept), NAME_SHOWN) || id, member: false };
}

/**
 * The view of one game; null for no game. `members` is the members' list
 * (src/model/members.ts: memberRows), which names the players and who did
 * what.
 */
export function gameView(game: Record<string, any> | null | undefined, members: readonly MemberRow[]): GameView | null {
  if (!isMap(game) || typeof game.id !== 'string') return null;
  const byId = new Map(members.map(m => [m.id, m] as const));
  const organiserId = typeof game.createdBy === 'string' ? game.createdBy : '';
  const scores = isMap(game.scores) ? game.scores : {};
  // A card's holes come as a list where the database makes one of them (keys 1 to 18).
  const hasStrokes = (id: string) => isMap(scores[id]) && list(scores[id].holes).some(n => typeof n === 'number' && n > 0);
  const playerOf = (p: unknown): ViewPlayer | null => {
    if (!isMap(p) || typeof p.id !== 'string' || !p.id) return null;
    return { id: p.id, ...nameOf(p.id, p.name, byId), organiser: p.id === organiserId, scored: hasStrokes(p.id) };
  };
  const { groups, waitingList } = rosterOf(game) as { groups: unknown[][]; waitingList: unknown[] };
  const flights = groups.map(g => g.map(playerOf).filter((p): p is ViewPlayer => !!p));
  const waiting = waitingList.map(playerOf).filter((p): p is ViewPlayer => !!p);

  const word = bookingState(game) as BookingWord;
  const b = isMap(game.booking) ? game.booking : {};
  const booking = word === 'na' ? null : {
    word,
    code: game.bookingCode != null && game.bookingCode !== '' ? shown(String(game.bookingCode), 40) : null,
    source: (b.source === 'app' || b.source === 'console' ? b.source : '') as Source,
    reason: (b.reason === 'slot_lost' || b.reason === 'skipped' ? b.reason : '') as 'slot_lost' | 'skipped' | '',
    issues: word === 'mismatch' ? issuesOf(b.issues) : [],
  };

  // The log's lines come oldest first (the database's own keys are in time order); lines of one moment
  // (a hold and its confirmation) stay in the order they were written, the later first.
  const log: LogLine[] = list(game.bookingLog).filter(isMap).reverse().map((e) => {
    const by = typeof e.by === 'string' && e.by ? nameOf(e.by, '', byId).name : '';
    const status = Number.isInteger(e.httpStatus) && e.httpStatus >= 100 && e.httpStatus <= 599 ? e.httpStatus as number : null;
    return {
      at: moment(e.at), event: typeof e.event === 'string' ? shown(e.event, 40) : '', by,
      detail: said(e.detail, 60), error: said(e.error, 160), status, issues: issuesOf(e.issues),
    };
  }).sort((x, y) => (y.at ?? 0) - (x.at ?? 0)).slice(0, LOG_SHOWN);

  const c = isMap(game.course) ? game.course : null;
  const tee = c && typeof c.tee === 'string' && c.tee ? { key: c.tee, label: teeLabel(c.tee, rating(c.rating), rating(c.slope)) } : null;

  return {
    id: game.id,
    date: typeof game.date === 'string' ? game.date : '',
    time: typeof game.time === 'string' ? game.time : '',
    course: shown(plainName(game.location), 100),
    holes: typeof game.holes === 'string' ? game.holes : '',
    format: gameFormat(game) as string,
    tee,
    audience: game.isPrivate === true ? 'private' : game.audience === 'followers' ? 'followers' : 'public',
    note: shown(plainName(game.description), NOTE_SHOWN),
    organiser: { id: organiserId, ...(organiserId ? { name: nameOf(organiserId, game.creatorName, byId).name } : { name: shown(plainName(game.creatorName), NAME_SHOWN) || '—' }) },
    size: Number(game.groupSize) || 0,
    flights,
    waiting,
    players: flights.reduce((n, f) => n + f.length, 0),
    booking,
    log,
    deleted: game.status === 'deleted',
    createdAt: moment(game.createdAt),
  };
}

/** A moment as the view writes one, by Ulaanbaatar's clock: «2026.12.16 14:05». */
export function momentWords(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  const s = new Date(ms + 8 * 3600_000).toISOString();
  return `${s.slice(0, 4)}.${s.slice(5, 7)}.${s.slice(8, 10)} ${s.slice(11, 16)}`;
}
