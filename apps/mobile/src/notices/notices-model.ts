// What the notices screen (02 · Мэдэгдэл) shows, worked out from the data
// alone so it can be tested without a phone: the invitations still waiting
// for the member's answer, then everything else a day at a time, one row a
// game — and which notices have had their time and are cleared away.
//
// The notices are V1's own records (notifications/{memberId}) and its rules
// (packages/core, notices.js): a notice about a game is over when the game
// starts, and several about one game fold into one row, led by what matters
// most. What the app adds is that a notice can be read and stay: `readAt` on
// the record. V1 has no such thing — it removes a notice the moment it is
// opened.
//
// Anyone can write under notifications/, so no field of a record is trusted:
// a name is plain text, an id is taken only when it can be one, and a link
// only when it is a page of the app.
import { gameSeats } from '@ubgolf/core/game-list';
import { gameStartMs, isGameFinished, isPlayerInGame } from '@ubgolf/core/game-time';
import { leadOrder, noticeExpired, noticeHasOwnWords, noticePage, noticeStartMs } from '@ubgolf/core/notices';
import { joinStep } from '../play/game-model.ts';
import { storedName } from '../play/names.ts';

/** A notice as it is kept: only what the screen reads is named, and none of it is taken on trust. */
export type AnyNotice = {
  id: string;
  type?: unknown; from?: unknown; createdAt?: unknown; readAt?: unknown;
  gameId?: unknown; gameDate?: unknown; gameTime?: unknown; gameLocation?: unknown;
  changes?: unknown; title?: unknown; body?: unknown; tnId?: unknown; link?: unknown;
  // Whatever else its sender put there (a lesson's `kind`, a tee time's `round`): not read.
  [k: string]: unknown;
};
export type AnyGame = { id: string; date?: string; time?: string; location?: string; groupSize?: number; [k: string]: any };
/**
 * The games the member is invited to, as far as they have been read: the
 * game, `null` for one that is gone, and no entry yet for one still on its way.
 */
export type GamesById = Record<string, AnyGame | null | undefined>;

const DAY_MS = 24 * 60 * 60 * 1000;
/** A read notice that names no start — a match's result, a lesson — is kept this long after it was read. */
export const KEEP_READ_MS = 7 * DAY_MS;
/**
 * A notice about a game leaves the list when the game starts (V1's rule) and
 * is removed from the database this long after: a day's room for a phone that
 * is in another time zone than the course.
 */
export const CLEAR_AFTER_START_MS = DAY_MS;

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

// What can be the id of a game or a tournament: V1 makes 'g_<ms>_<four
// letters>' and 'tn_<ms>_<four letters>'. Nothing that could address another
// place in the database or another page, and no word every object answers to.
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;
const safeId = (v: unknown): string | null => {
  const id = text(v);
  return SAFE_ID.test(id) && !(id in Object.prototype) ? id : null;
};

/** The game a notice is about. null for one that names none, or a tournament's round («tn:…»). */
export const gameIdOf = (n: AnyNotice): string | null => safeId(n.gameId);

const known = (games: GamesById, id: string) => (own(games, id) ? games[id] : undefined);

/**
 * When a notice was made. V1's own ids carry the moment ('n_<ms>_…'), which
 * serves a record that lost its date. 0: nobody can tell.
 */
function madeAt(n: AnyNotice): number {
  if (typeof n.createdAt === 'number' && Number.isFinite(n.createdAt) && n.createdAt > 0) return n.createdAt;
  const fromId = /^n_(\d{13})_/.exec(n.id)?.[1];
  return fromId ? Number(fromId) : 0;
}

const readAtOf = (n: AnyNotice): number => (typeof n.readAt === 'number' && Number.isFinite(n.readAt) && n.readAt > 0 ? n.readAt : 0);
const isRead = (n: AnyNotice) => readAtOf(n) > 0;

/**
 * V1's fold: every notice about one game — or one round of a tournament — is
 * one; a notice that names none is its own. A game's name is read as
 * `gameIdOf` reads it, so that a card's fold is the fold of its invitations.
 */
export function foldOf(n: AnyNotice): string {
  const about = typeof n.gameId === 'number' ? String(n.gameId) : text(n.gameId);
  return about ? `g:${about}` : `n:${n.id}`;
}

const p2 = (n: number) => String(n).padStart(2, '0');
/** The phone's own calendar day, 'YYYY-MM-DD'. */
export const dayOf = (ms: number) => { const d = new Date(ms); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
const clockOf = (ms: number) => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };

// ---- What a notice says, and where it leads ----

/**
 * `words`: a notice that carries its own title and line (a tournament's, a
 * lesson's). `other`: a kind the app does not know and that says nothing of
 * itself — shown as a notice about its game, never guessed at.
 */
export type NoticeKind = 'invite' | 'new_game' | 'joined' | 'left' | 'changed' | 'cancelled' | 'words' | 'other';

const GAME_KINDS: Record<string, NoticeKind> = {
  invite: 'invite', new_game: 'new_game', player_joined: 'joined', player_left: 'left', game_updated: 'changed', game_deleted: 'cancelled',
};

function kindOf(n: AnyNotice): NoticeKind {
  const type = typeof n.type === 'string' ? n.type : '';
  if (own(GAME_KINDS, type)) return GAME_KINDS[type];
  return noticeHasOwnWords(n) || text(n.title) ? 'words' : 'other';
}

/**
 * Where a row leads: a game's page, a tournament's, coaching's or a coach's
 * own desk in the app, or a page that is still V1's. A notice does not say
 * what kind of tournament its own is, and need not: the app has a page for
 * every kind — a board's (06), a match-play tournament's Match Center
 * (06b).
 */
export type NoticeTarget =
  | { to: 'game'; id: string } | { to: 'tournament'; id: string } | { to: 'coaching' } | { to: 'desk' } | { to: 'web'; path: string } | null;

/**
 * The two pages V1's coaching notices name: coaching's first page, which a
 * member is sent to — the app's own since 16 — and a coach's own desk,
 * which a coach is sent to — the app's own since 16d.
 */
const COACHING_PAGE = '#/coaching';
const DESK_PAGE = '#/coaching/me';

function targetOf(n: AnyNotice, kind: NoticeKind): NoticeTarget {
  if (kind === 'words') {
    const tournament = safeId(n.tnId);
    if (tournament) return { to: 'tournament', id: tournament };
    const page = noticePage(n);
    // Those two pages alone, to the letter: whatever else lies under coaching is opened as V1's.
    if (page === COACHING_PAGE) return { to: 'coaching' };
    if (page === DESK_PAGE) return { to: 'desk' };
    return page ? { to: 'web', path: page.slice(1) } : null;
  }
  // A cancelled game has no page left to open.
  if (kind === 'cancelled') return null;
  const game = gameIdOf(n);
  return game ? { to: 'game', id: game } : null;
}

export type NoticeRow = {
  key: string;
  /** Reading a row reads every notice of its fold: the member has then seen the game as it stands. */
  fold: string;
  /** The notices of this row, the leader first. */
  ids: string[];
  kind: NoticeKind;
  /** Who it is about — who invited, who made the game, who joined or left. '' when the notice names no one. */
  name: string;
  /** A worded notice's own title and line, as its sender wrote them. */
  title: string;
  body: string;
  /** What was changed, as the organiser's page wrote it. */
  changes: string;
  /** The game as the notice carries it. */
  date: string;
  time: string;
  place: string;
  /** When the leading notice was made. 0: nobody can tell. */
  at: number;
  /** «09:12» on the phone's clock, '' when nobody can tell. */
  clock: string;
  unread: boolean;
  /** How many more notices are folded under the leader. */
  more: number;
  target: NoticeTarget;
};

function rowOf(key: string, fold: string, group: AnyNotice[]): NoticeRow {
  const inOrder = group.slice().sort(leadOrder);
  const lead = inOrder[0];
  const kind = kindOf(lead);
  const at = madeAt(lead);
  return {
    key,
    fold,
    ids: inOrder.map(n => n.id),
    kind,
    name: storedName(lead.from),
    title: kind === 'words' ? text(lead.title) : '',
    body: kind === 'words' ? text(lead.body) : '',
    changes: kind === 'changed' ? text(lead.changes) : '',
    date: text(lead.gameDate),
    time: text(lead.gameTime),
    place: text(lead.gameLocation),
    at,
    clock: at ? clockOf(at) : '',
    unread: inOrder.some(n => !isRead(n)),
    more: inOrder.length - 1,
    target: targetOf(lead, kind),
  };
}

// ---- Invitations ----

/**
 * What has become of an invitation.
 * `open`: still to be answered. `wait`: its game has not been read yet.
 * `done`: nothing is left to answer — the member is in the game, or the game
 * is gone. `late`: the game has started (the list's own rule: «арилна»), or
 * it is an invitation to nothing the app can open — shown as a plain row.
 */
type InviteState = 'open' | 'wait' | 'done' | 'late';

function inviteState(n: AnyNotice, games: GamesById, memberId: string, now: number): InviteState {
  const id = gameIdOf(n);
  if (!id) return 'late';
  const game = known(games, id);
  if (game === undefined) return 'wait';
  if (game === null || isPlayerInGame(game, memberId)) return 'done';
  const start = gameStartMs(game);
  return isGameFinished(game) || Number.isNaN(start) || start <= now ? 'late' : 'open';
}

/** An invitation waiting for the member's answer: one a game, however many times they were asked. */
export type InviteCard = {
  gameId: string;
  fold: string;
  /** The invitations themselves: what turning it down removes. */
  ids: string[];
  /** Who invited — the latest to ask. */
  name: string;
  /** When they asked: the moment, its day on the phone's calendar, and «10:05». */
  at: number;
  day: string;
  clock: string;
  unread: boolean;
  /** The game as it stands now, not as the invitation remembered it. */
  date: string;
  time: string;
  place: string;
  taken: number;
  slots: number;
  /**
   * Where «Нэгдэх» leads: the step that shows what a seat on the booked tee
   * time costs (04b), or the game's own page, where it is joined at a press.
   * The card itself writes nothing.
   */
  joinStep: 'pay' | 'press';
};

function cardOf(gameId: string, game: AnyGame, group: AnyNotice[]): InviteCard & { start: number } {
  const newestFirst = group.slice().sort((a, b) => madeAt(b) - madeAt(a));
  const at = madeAt(newestFirst[0]);
  const seats = gameSeats(game);
  return {
    gameId,
    fold: `g:${gameId}`,
    ids: newestFirst.map(n => n.id),
    name: storedName(newestFirst[0].from),
    at,
    day: at ? dayOf(at) : '',
    clock: at ? clockOf(at) : '',
    unread: newestFirst.some(n => !isRead(n)),
    date: text(game.date),
    time: text(game.time),
    place: text(game.location),
    taken: seats.taken,
    slots: seats.slots,
    joinStep: joinStep({ ...game, id: gameId }),
    start: gameStartMs(game),
  };
}

// ---- The list ----

/** One day of the list. `day` is 'YYYY-MM-DD' on the phone's calendar, '' for notices nobody can date. */
export type NoticeDay = { day: string; rows: NoticeRow[] };

export type NoticeList = {
  /** Waiting for an answer: the soonest game first. */
  invites: InviteCard[];
  /** Everything else, the newest day first, and within a day the newest row first. */
  days: NoticeDay[];
  /** How many cards and rows are unread: the number on the Account tab. */
  unread: number;
  /** Every unread notice on the screen: what «Бүгдийг уншсан» marks. */
  unreadIds: string[];
};

export const NO_NOTICES: NoticeList = { invites: [], days: [], unread: 0, unreadIds: [] };

const whole = (n: AnyNotice | null | undefined): n is AnyNotice => !!n && typeof n === 'object' && typeof n.id === 'string' && n.id !== '';

/**
 * The screen, from the member's notices and the games they are invited to.
 * A notice whose game has started is left out (V1's rule), and so is an
 * invitation with nothing left to answer, or whose game is not read yet.
 */
export function noticeList(notices: (AnyNotice | null | undefined)[] | null | undefined, { games, memberId, now }: {
  games: GamesById; memberId: string; now: number;
}): NoticeList {
  const open = new Map<string, AnyNotice[]>();
  const rows = new Map<string, { day: string; fold: string; group: AnyNotice[] }>();
  for (const n of notices || []) {
    if (!whole(n) || noticeExpired(n, now)) continue;
    const state = n.type === 'invite' ? inviteState(n, games, memberId, now) : null;
    if (state === 'wait' || state === 'done') continue;
    if (state === 'open') {
      const id = gameIdOf(n)!;
      if (!open.has(id)) open.set(id, []);
      open.get(id)!.push(n);
      continue;
    }
    const at = madeAt(n);
    const day = at ? dayOf(at) : '';
    const fold = foldOf(n);
    const key = `${day}|${fold}`;
    if (!rows.has(key)) rows.set(key, { day, fold, group: [] });
    rows.get(key)!.group.push(n);
  }

  const invites = [...open.entries()]
    .map(([gameId, group]) => cardOf(gameId, known(games, gameId)!, group))
    .sort((a, b) => (a.start - b.start) || (b.at - a.at) || (a.gameId < b.gameId ? -1 : 1))
    .map(({ start: _start, ...card }) => card);

  const byDay = new Map<string, NoticeRow[]>();
  for (const [key, { day, fold, group }] of rows) {
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(rowOf(key, fold, group));
  }
  const days = [...byDay.entries()]
    // The newest day first; what nobody can date, last.
    .sort(([a], [b]) => (a === b ? 0 : a === '' ? 1 : b === '' ? -1 : a < b ? 1 : -1))
    .map(([day, list]) => ({ day, rows: list.sort((a, b) => (b.at - a.at) || (a.key < b.key ? -1 : 1)) }));

  const shown = [...open.values(), ...[...rows.values()].map(r => r.group)].flat();
  return {
    invites,
    days,
    unread: invites.filter(card => card.unread).length + days.reduce((sum, d) => sum + d.rows.filter(row => row.unread).length, 0),
    unreadIds: shown.filter(n => !isRead(n)).map(n => n.id),
  };
}

/** The unread notices of one fold, on whatever day they came: what reading a row or a card marks. */
export function unreadOfFold(notices: (AnyNotice | null | undefined)[] | null | undefined, fold: string): string[] {
  return (notices || []).filter(whole).filter(n => foldOf(n) === fold && !isRead(n)).map(n => n.id);
}

/**
 * The games to read for the screen: those the member holds an invitation to
 * that has not had its time. Sorted, so that the same games give the same list.
 */
export function invitedGameIds(notices: (AnyNotice | null | undefined)[] | null | undefined, now: number): string[] {
  const ids = new Set<string>();
  for (const n of notices || []) {
    if (!whole(n) || n.type !== 'invite' || noticeExpired(n, now)) continue;
    const id = gameIdOf(n);
    if (id) ids.add(id);
  }
  return [...ids].sort();
}

/**
 * The notices that have had their time and are removed from the database:
 * - one about a game that started more than a day ago (V1 removes these the
 *   moment the game starts, whenever its home page is opened);
 * - a read one that names no start, a week after it was read (V1 removes it
 *   the moment it is opened);
 * - an invitation with nothing left to answer: the member is in the game, or
 *   the game is gone (V1 removes it when «Нэгдэх» is pressed).
 * Nothing unread is removed before its game has started. `now` is the
 * database's clock, not the phone's: a phone set to next week removes nothing
 * early.
 */
export function noticesToClear(notices: (AnyNotice | null | undefined)[] | null | undefined, { games, memberId, now }: {
  games: GamesById; memberId: string; now: number;
}): string[] {
  const out: string[] = [];
  for (const n of notices || []) {
    if (!whole(n)) continue;
    const start = noticeStartMs(n);
    if (start !== null ? now - start > CLEAR_AFTER_START_MS : isRead(n) && now - readAtOf(n) > KEEP_READ_MS) {
      out.push(n.id);
      continue;
    }
    if (n.type !== 'invite') continue;
    const id = gameIdOf(n);
    const game = id ? known(games, id) : undefined;
    if (game === null || (!!game && !!memberId && isPlayerInGame(game, memberId))) out.push(n.id);
  }
  return out;
}
