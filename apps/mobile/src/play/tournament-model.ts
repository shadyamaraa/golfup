// What a tournament's own page (06) shows, worked out from the data alone so
// it can be tested without a phone. Which tabs the page has, the board with
// its movement and its cut, the member's way to their card, the draw and the
// facts are V1's rules, shared through @ubgolf/core/tournament-page; this
// file turns them into what the screen draws: the navy head, the board's
// rows, the strip with the member's own place, the flights of a round, the
// rows of the «Мэдээлэл» tab, the sponsors and where each link leads — a
// player's card (07) and the results (08) among them, the app's own pages.
//
// The page is the app's own for every kind of tournament. What is ranked on
// a board — stroke play, Stableford, the team formats — is this file's. A
// match-play tournament has its Match Center, its draw and a match's own page
// in src/play/match-model.ts; its head — a cup's two teams and their points
// with it — and the tabs it shares with a board's page are here.
import { scoresMatches } from '@ubgolf/core/match-score';
import { tnKind } from '@ubgolf/core/matchplay';
import { spActive, tnIsTeam, tnPars, tnScoring } from '@ubgolf/core/strokeplay';
import { cardKind } from '@ubgolf/core/tournament-card';
import { formatPoints, isMine, scoreText, scoreTone, tnRound, tnRounds, tnState } from '@ubgolf/core/tournament-list';
import { mcKind, mcScoreboard } from '@ubgolf/core/tournament-match';
import {
  canNet, canSubscribe, cutEdge, drawnRounds, hasResults, pageBoards, playerId, scheduleRound, scoreDoor, thruText,
  tnFacts, tnGuide, tnInfo, tnLogo, tnSchedule, tnSponsors, tnTabs,
} from '@ubgolf/core/tournament-page';
import { MOST_KEY_LETTERS } from '@ubgolf/core/tournament-record';
import { tnScoreTarget } from '@ubgolf/core/tournament-score';
import { resultsKind } from '@ubgolf/core/tournament-results';
import { isCut, noStanding, userNameKeys } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import type { Key } from '../i18n/index.ts';
import { clockOrDay, dayRange, type Lang } from '../i18n/dates.ts';
import { rulesOfTournament, type RulesDoc } from './format-rules-model.ts';
import type { T } from './list-model.ts';
import { sessionLabel } from './match-model.ts';
import { addressPart, tournamentId, tournamentPath, type Mark, type State, type Tone, type Viewer } from './tournaments-model.ts';

/** The member looking at the page. An admin and a marshal may open every flight's card. */
export type PageViewer = (NonNullable<Viewer> & { role?: string }) | null | undefined;

type Words = { t: T; lang?: Lang };
type Entry = {
  pid?: unknown; name?: unknown; hcp?: unknown; status?: unknown; division?: unknown;
  rounds?: unknown[]; total?: unknown; thru?: unknown; posLabel?: unknown; rank?: number;
  prevRank?: number | null; delta?: number;
};
type Board = { division: string | null; ranked: Entry[] };

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
/** How far round a line is, as a word: a saved line says it with a number as readily as with a word (12, «12», «F»). */
const thruWord = (e: Entry, state: unknown): string => {
  const v: unknown = thruText(e, state);
  return typeof v === 'number' ? String(v) : typeof v === 'string' ? v : '–';
};
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const blank = (v: unknown) => v === null || v === undefined || v === '';

// ---- Where the page's links lead ----

// A player's, a team's or a flight's key goes into an address of V1's only
// when it can stand there as it is (addressPart) — and the tournament's own
// id is held to the rule its page's address is (tournamentId).
const part = addressPart;

export type CardRoute = { pathname: '/play/card/[id]'; params: { id: string; pid: string; round?: string; net?: string } };

// A key as the database can hold one: nothing longer is anybody's.
const keyOf = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length <= MOST_KEY_LETTERS ? v : null);

/**
 * A card's own page in the app (07): a player's, a team's, a pair's.
 * `round`: the round it opens on, where that is not to be the card's own;
 * `net`: the board it was opened from was read net, and so is its total.
 * null where there is nothing to open one by. Whether the key is anybody's
 * card is the page's to say (@ubgolf/core/tournament-card: cardKind).
 */
export function cardRoute(id: unknown, pid: unknown, { round = null, net = false }: { round?: number | null; net?: boolean } = {}): CardRoute | null {
  const tn = tournamentId(id);
  const key = keyOf(pid);
  if (!tn || !key) return null;
  const asked = typeof round === 'number' && Number.isInteger(round) && round >= 1 && round <= 99;
  return { pathname: '/play/card/[id]', params: { id: tn, pid: key, ...(asked ? { round: String(round) } : null), ...(net ? { net: '1' } : null) } };
}

/**
 * The same page over the tabs, with no bottom bar: where score entry (10),
 * and a flight's card opened from it, lead — so that «back» returns there.
 */
export type CardOverRoute = { pathname: '/tournament-card/[id]'; params: CardRoute['params'] };
export const cardOver = (route: CardRoute): CardOverRoute => ({ pathname: '/tournament-card/[id]', params: route.params });

/**
 * What a card's address asks for: the tournament and whose card, and with
 * them the round and the reading it was opened in. null where it names no
 * tournament or nobody — and then nothing is asked of the database. The key
 * is only ever compared with the keys the roster has, so any word may stand
 * there; a round that is none is not asked for.
 */
export function cardAsk(params: { id?: unknown; pid?: unknown; round?: unknown; net?: unknown }): { id: string; pid: string; round: number | null; net: boolean } | null {
  const id = tournamentId(params.id);
  const pid = keyOf(params.pid);
  const round = typeof params.round === 'string' && /^[1-9]\d?$/.test(params.round) ? Number(params.round) : null;
  return id && pid ? { id, pid, round, net: params.net === '1' } : null;
}

export type ScoreRoute = { pathname: '/tournament-score/[id]'; params: { id: string; round: string; gid?: string; pid?: string } };

// A flight's key as an address carries one (flights-model.ts: flightAsk), and a round one.
const flightKey = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 && v.length <= 200 ? v : null);
const roundAsked = (v: unknown): number | null => (typeof v === 'string' && /^[1-9]\d?$/.test(v) ? Number(v) : null);

/**
 * Score entry in the app (10): a round's strokes, asked for by a flight
 * (`gid`), by a card (`pid`) or by both. A card leads to the flight it
 * stands in that round, and is entered on its own where the round is not
 * drawn for it; asked for by both it is the flight, and the card where that
 * flight is no longer there (@ubgolf/core/tournament-score). null where
 * there is nothing to open it by. Whether there is anything to enter, and
 * by whom, is the page's to say.
 */
export function scoreRoute(id: unknown, to: { round: unknown; gid?: unknown; pid?: unknown }): ScoreRoute | null {
  const tn = tournamentId(id);
  const round = typeof to.round === 'number' && Number.isInteger(to.round) && to.round >= 1 && to.round <= 99 ? to.round : null;
  const gid = flightKey(to.gid);
  const pid = keyOf(to.pid);
  if (!tn || round === null || (!gid && !pid)) return null;
  return { pathname: '/tournament-score/[id]', params: { id: tn, round: String(round), ...(gid ? { gid } : null), ...(pid ? { pid } : null) } };
}

/**
 * What score entry's address asks for: the tournament, the round, and a
 * flight, a card or both. null where it names no tournament, no round or
 * neither of the two — and then nothing is asked of the database. The keys
 * are only ever compared with the ones the record has, so any word may
 * stand there.
 */
export function scoreAsk(params: { id?: unknown; round?: unknown; gid?: unknown; pid?: unknown }): { id: string; round: number; gid: string | null; pid: string | null } | null {
  const id = tournamentId(params.id);
  const round = roundAsked(params.round);
  const gid = flightKey(params.gid);
  const pid = keyOf(params.pid);
  return id && round && (gid || pid) ? { id, round, gid, pid } : null;
}

/** A player's card on V1's site, which anyone can open: where a shared card's link leads. null for a key that cannot stand in an address of V1's. */
export function cardPath(id: unknown, pid: unknown): string | null {
  const tn = tournamentId(id);
  const p = part(pid);
  return tn && p ? `/spcard/${tn}/${p}` : null;
}

/** A flight's card on V1's site as a sheet to print, which anyone can open. */
export function sheetPath(id: unknown, round: number, gid: unknown): string | null {
  const tn = tournamentId(id);
  const g = part(gid);
  return tn && g && Number.isInteger(round) && round >= 1 ? `/spsheet/${tn}/${round}/${g}` : null;
}

export type ResultsRoute = { pathname: '/play/results/[id]'; params: { id: string } };

/** A tournament's results in the app (08). null for an id that could not stand in an address. */
export function resultsRoute(id: unknown): ResultsRoute | null {
  const tn = tournamentId(id);
  return tn ? { pathname: '/play/results/[id]', params: { id: tn } } : null;
}

/**
 * V1's page of a tournament's results, which anyone can open: where a shared
 * result's link leads, and where the results are printed, carry their QR code
 * and are shared as a picture.
 */
export function resultsPath(id: unknown): string | null {
  const tn = tournamentId(id);
  return tn ? `/tnresult/${tn}` : null;
}

// ---- Pictures ----

// A picture a phone can draw. The records may hold an SVG as well (V1's
// pages draw one); React Native's Image does not, so there it gives way to
// the name beside it.
const DRAWABLE = /^data:image\/(png|jpeg|webp|gif);base64,/;
export const drawable = (v: unknown): string | null => (typeof v === 'string' && DRAWABLE.test(v) ? v : null);

// ---- The head ----

export type Tab = 'match' | 'board' | 'flights' | 'schedule' | 'info';
// The page's tabs in the order they stand; which of them a tournament has is V1's rule (tnTabs).
const TABS: Tab[] = ['match', 'board', 'flights', 'schedule', 'info'];

/** One of a cup's two teams, on the scoreboard. */
export type TeamSide = {
  /** «ALTAI»: the name a scoreboard has room for. */
  short: string;
  /** The team's whole name under it, where that says more: «Altai Eagles». */
  name: string | null;
  color: string;
  /** The team's mark, where the record holds one a phone can draw. */
  logo: string | null;
  /** «3.5» */
  points: string;
  /** Behind on points: drawn quieter. Level, neither side is. */
  behind: boolean;
};
export type Scoreboard = { a: TeamSide; b: TeamSide; /** «ALTAI 3.5, WELLCOM 2.5» */ spoken: string };

export type PageHead = {
  state: State;
  /**
   * What the page is of. 'board': a tournament ranked on a board. 'cup': two
   * teams playing sessions of matches for points. 'singles': a draw of one
   * against one. The last two have the Match Center (src/play/match-model.ts).
   */
  kind: 'board' | 'cup' | 'singles';
  mark: Mark;
  /**
   * Beside the mark. A board, while it is played: «R2 · Явагдаж байна», the
   * round only where there is more than one. A cup, while it is played: the
   * session to be looking at, «1 дэх өдөр — FOUR-BALL» — or, once every match
   * is decided on level points, that a playoff decides it; and whenever a
   * playoff has settled it, who took it.
   */
  status: string | null;
  name: string;
  /** «Sky Resort Golf Club · Улаанбаатар»; a cup's one line says where and when: «Sky Resort Golf Club · 5-р сарын 15–16». */
  where: string;
  /** «5-р сарын 14–15 · Stroke play · 36 нүх»; '' for a cup, whose scoreboard stands there. */
  facts: string;
  logo: string | null;
  /** A cup's two teams and their points: under the name, whichever tab is open. */
  scoreboard: Scoreboard | null;
  /** «Флайтууд» is there once a round is drawn (src/play/flights-model.ts); «Match Center» leads a match-play tournament's. */
  tabs: Tab[];
};

/** A format by the word the app has for it, or as the record wrote it. */
export const formatText = (f: { format: string; formatKey: string | null }, t: T) => (f.formatKey ? t(f.formatKey as Key) : f.format);

type CoreSide = { name: unknown; short: unknown; color: unknown; logo: unknown; points: number; ahead: boolean };
type CoreBoard = {
  a: CoreSide; b: CoreSide;
  verdict: { kind: 'playoff'; team: 'a' | 'b' } | { kind: 'level' } | null;
  session: Parameters<typeof sessionLabel>[0];
  drawn: boolean;
};

function scoreboardOf(board: CoreBoard): Scoreboard {
  const side = (k: 'a' | 'b'): TeamSide => {
    const short = String(board[k].short ?? '');
    const name = String(board[k].name ?? '');
    return {
      short,
      name: name && name.toLowerCase() !== short.toLowerCase() ? name : null,
      color: String(board[k].color),
      logo: drawable(board[k].logo),
      points: formatPoints(board[k].points) as string,
      behind: board[k === 'a' ? 'b' : 'a'].ahead,
    };
  };
  const a = side('a');
  const b = side('b');
  return { a, b, spoken: `${a.short} ${a.points}, ${b.short} ${b.points}` };
}

// ---- The scoreboard's type ----

/**
 * The scoreboard's own measures: the screen draws it by them, and its type is
 * sized by them. `inset`: from the screen's edge to the board's; `pad`: inside
 * each half, at both ends; `gap`: between a team's mark, its name and its
 * points; `mark`: the square of a team's colour, `logo`: a team's own mark.
 */
export const BOARD = { inset: 16, pad: 10, gap: 6, split: 1, mark: 12, logo: 20 } as const;
/** A team's short name is spaced out by this much of its size, as the design draws it. */
export const BOARD_SPACING = 0.04;
/** The sizes of a scoreboard's type: the points, and a team's short name. */
export type BoardType = { points: number; short: number };

// The sizes the type comes down by, the design's own first (06b: the points 40, a name 18).
const BOARD_STEPS: [number, number][] = [[40, 18], [36, 17], [34, 16], [32, 15], [30, 15], [28, 14], [26, 13], [24, 12], [22, 12]];

// How wide the scoreboard's type runs (Roboto Condensed Bold), in thousandths
// of its size, read from the font itself. Its figures are all one width, and
// the capitals a short name is mostly written in each have their own. Any
// other letter is taken by its kind, a little on the wide side: a name
// thought narrower than it is would be cut short.
const FIGURE = 505;
const POINT = 291;
const BLANK = 230;
const CAPITALS = [597, 561, 570, 565, 491, 476, 585, 614, 270, 490, 553, 479, 758, 612, 604, 568, 604, 553, 540, 542, 571, 578, 750, 560, 542, 530]; // A … Z
const WIDE_CAPITAL = /[ЖШЩЫЮФМ]/;
const WIDE_SMALL = /[mwжшщыюфм]/;
const SLIM = /[ijlfrt,:;'’!|()-]/;

function typeWidth(text: string): number {
  let w = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (ch >= '0' && ch <= '9') w += FIGURE;
    else if (ch === '.') w += POINT;
    else if (ch === ' ' || ch === '\u00a0') w += BLANK;
    else if (ch >= 'A' && ch <= 'Z') w += CAPITALS[code - 65];
    else if (WIDE_CAPITAL.test(ch)) w += 880;
    else if (WIDE_SMALL.test(ch)) w += 760;
    else if (SLIM.test(ch)) w += 330;
    else w += ch !== ch.toLowerCase() ? 640 : 530;
  }
  return w;
}

/**
 * How many lines a team's short name may take on the scoreboard: one over the
 * whole name, and two where no whole name stands under it — a team that was
 * given no short name goes by its whole one.
 */
export const shortLines = (side: TeamSide): 1 | 2 => (side.name ? 1 : 2);

// The room a short name needs, spaced out as it is drawn, in thousandths of its size: over two lines, the wider of
// the two it breaks into best.
function shortWidth(side: TeamSide): number {
  const spaced = (text: string) => typeWidth(text) + 1000 * BOARD_SPACING * Array.from(text).length;
  const words = side.short.trim().split(/\s+/).filter(Boolean);
  if (shortLines(side) === 1 || words.length < 2) return spaced(side.short.trim());
  let best = Infinity;
  for (let i = 1; i < words.length; i++) {
    best = Math.min(best, Math.max(spaced(words.slice(0, i).join(' ')), spaced(words.slice(i).join(' '))));
  }
  return best;
}

/**
 * The sizes a scoreboard's type is set in on a screen this wide: the design's
 * own where each half has room for its team's mark, its short name and its
 * points — «ALTAI 3.5» — and the next sizes down where it has not: a narrower
 * phone, a longer name, or points that have grown to «12.5». The points are
 * never cut short; a name that does not fit even at the smallest size is.
 * Both halves are set alike.
 */
export function boardType(board: Scoreboard, width: number): BoardType {
  const room = (width - 2 * BOARD.inset - BOARD.split) / 2 - 2 * BOARD.pad - BOARD.gap;
  const fits = (side: TeamSide, points: number, short: number) => (
    (typeWidth(side.points) * points + shortWidth(side) * short) / 1000 + (side.logo ? BOARD.logo : BOARD.mark) + BOARD.gap + 1 <= room
  );
  const [points, short] = BOARD_STEPS.find(step => fits(board.a, ...step) && fits(board.b, ...step)) ?? BOARD_STEPS[BOARD_STEPS.length - 1];
  return { points, short };
}

// What stands beside the head's mark (PageHead.status).
function statusOf(tn: Tournament, state: State, board: CoreBoard | null, { t, lang }: Words): string | null {
  if (board) {
    if (board.verdict?.kind === 'playoff') return `${String(board[board.verdict.team].short)} ${t('mpPlayoffWon')}`;
    if (state !== 'live') return null;
    if (board.verdict?.kind === 'level') return t('mpPlayoffTied');
    // A session is the one to be looking at once a match is drawn. V1's board names the draw's last session before that.
    return (board.drawn && sessionLabel(board.session, { t, lang })) || t('liveNow');
  }
  if (state !== 'live') return null;
  return say(!mcKind(tn) && tnRounds(tn) > 1 && `${t('tnRoundShort')}${tnRound(tn)}`, t('liveNow'));
}

/**
 * A name longer than this many letters is a long one: the head sets it
 * smaller and may still have to cut it, so the facts give it whole.
 */
export const LONG_NAME = 26;

/**
 * The navy head and what the page is made of. The line under the name is
 * V1's (paintTournamentPage): the days, the format — a team event's team
 * size with it — and how long it is, stroke play in holes («36 нүх») and
 * anything else in rounds.
 *
 * A cup's head is the design's (06b): one line of where and when, and under
 * it the two teams' score, which V1's page has on its Match Center tab alone.
 * Its format and its city are on the «Мэдээлэл» tab.
 */
export function pageHead(tn: Tournament, { now = Date.now(), t, lang = 'mn' }: Words & { now?: number }): PageHead {
  const state = tnState(tn, now) as State;
  const kind = (mcKind(tn) as 'cup' | 'singles' | null) ?? 'board';
  const board = kind === 'cup' ? mcScoreboard(tn) as CoreBoard | null : null;
  const f = tnFacts(tn) as { format: string; formatKey: string | null; teamSize: number | null; holes: number | null; rounds: number | null };
  const days = dayRange(tn.startDate, tn.endDate, lang);
  const tabs = tnTabs(tn) as string[];
  return {
    state,
    kind,
    mark: state === 'live' ? 'live' : state === 'final' ? 'final' : tn.registerOpen ? 'open' : 'soon',
    status: statusOf(tn, state, board, { t, lang }),
    name: text(tn.name) || '—',
    where: kind === 'cup' ? say(text(tn.venue), days) : say(text(tn.venue), text(tn.city)),
    facts: kind === 'cup' ? '' : say(
      days,
      formatText(f, t),
      f.teamSize ? t('tnTeamOfN', { n: f.teamSize }) : '',
      f.holes ? t('tnHolesN', { n: f.holes }) : f.rounds ? t('tnRoundsN', { n: f.rounds }) : '',
    ),
    logo: drawable(tnLogo(tn)),
    scoreboard: board ? scoreboardOf(board) : null,
    tabs: TABS.filter(tab => tabs.includes(tab)),
  };
}

// ---- The board ----

export type Cell = { text: string; tone: Tone };
/** Places gained or lost since the round before; 'same' for a line that kept its place. */
export type Move = { dir: 'up' | 'down' | 'same'; n: number };

export type BoardRow = {
  kind: 'row';
  key: string;
  /** The card behind the line (07), read as the board is. null for a line with nobody's card behind it: a saved line of a record from before scores were kept in the app. */
  card: CardRoute | null;
  /** «1», «T3»; «–» for a line with no place. */
  pos: string;
  move: Move | null;
  name: string;
  /** The member's own line, or their team's. */
  mine: boolean;
  /** In first place. */
  first: boolean;
  /** Out of it — cut, withdrawn, disqualified: drawn quiet, and saying which where the holes would be. */
  out: boolean;
  /** Under the name: the handicap a net total or a points total was worked out with, and the rounds where the row has no room for them. */
  sub: string | null;
  /** A score for each round column the table has; none when it has none. */
  rounds: Cell[];
  total: Cell;
  /** «12», «F», «–»; «CUT», «WD» */
  thru: string;
};
/** A line across the table: where the cut falls while it is ahead, and where the lines that missed it begin once it is made. */
export type CutRow = { kind: 'cut'; key: string; left: string; right: string };

export type BoardTable = {
  key: string;
  /** Over the table of a tournament run in divisions: «Эрэгтэй», «Эмэгтэй». */
  heading: string | null;
  /** «Тоглогч · 24», «Баг · 12»: the lines in it, as the search left them. */
  who: string;
  rows: (BoardRow | CutRow)[];
  /** How many more lines «Цааш үзэх» would bring. */
  rest: number;
};

/** The member's own place, over the board: «Таны байр T5 · НИЙТ −1 · НҮХ 12». */
export type MyPlace = { caption: string; pos: string; totalLabel: string; total: Cell; thruLabel: string; thru: string };
/** The member's way to score entry (10). `opens`: it waits for the flight's tee time, and says so («08:00-д нээгдэнэ»). */
export type Door = { route: ScoreRoute; opens: string | null };

export type BoardTab = {
  /** 'empty': nobody is on the board at all. 'none': the search found nobody. */
  state: 'ok' | 'empty' | 'none';
  mine: MyPlace | null;
  door: Door | null;
  /** Stableford on a course with no par for each hole: no points can be counted. */
  warn: string | null;
  /** Gross or net, where the board can be read both ways. */
  net: boolean | null;
  /** Said in place of that choice where there is none to make: «Stableford · Net». */
  label: string | null;
  /** «Бүгд», «Эр», «Эм» — only in a tournament run in divisions. */
  divisions: { id: string; label: string; on: boolean }[];
  columns: { total: string; thru: string; rounds: string[] };
  tables: BoardTable[];
  /** «Сүүлд шинэчилсэн: 16:05» */
  updated: string | null;
};

export type BoardAsk = Words & {
  viewer: PageViewer;
  now?: number;
  /** Read net: it counts only where the board can be (canNet). */
  net?: boolean;
  /** The division chosen, or 'all'. One the tournament does not have is 'all'. */
  division?: string;
  /** What is typed in the search field. */
  query?: string;
  /** How many lines of each table are shown. */
  limit: number;
  /** The phone is wide enough for two round columns beside the name (360 points and over). */
  wide?: boolean;
};

const divisionShort = (d: unknown, t: T) => (d === 'female' ? t('tnDivShortFemale') : d === 'male' ? t('tnDivShortMale') : '');
export const divisionLong = (d: unknown, t: T) => (d === 'female' ? t('genderFemale') : d === 'male' ? t('genderMale') : '');

/**
 * The member's way to score entry (V1: myCardHref and myTeeWait). Which round
 * it is, the member's flight in it and how long the way waits are V1's
 * (@ubgolf/core/tournament-page: scoreDoor); where it leads is score
 * entry's own to say (@ubgolf/core/tournament-score: tnScoreTarget) — their
 * flight, their card on its own in a round not drawn for it, or nowhere: a
 * member of a team that plays one ball has no card of their own, and till
 * the round is drawn nobody but an official marks the team's. V1 opens that
 * member a card of their own there, which no board reads.
 */
function doorOf(tn: Tournament, viewer: PageViewer, now: number, t: T): Door | null {
  const d = viewer?.id ? scoreDoor(tn, viewer.id, now) as { pid: string; round: number; gid: string | null; teeTime: string | null } | null : null;
  const to = d ? tnScoreTarget(tn, { round: d.round, gid: d.gid, pid: d.pid, viewer }) as { gid: string | null } | null : null;
  // Both go into the address: should the flight be drawn anew while the page is open, the card still leads to where it stands.
  const route = d && to ? scoreRoute(tn.id, { round: d.round, gid: to.gid, pid: d.pid }) : null;
  return route ? { route, opens: d!.teeTime ? t('mpScoreOpens', { time: d!.teeTime }) : null } : null;
}

/**
 * Whether this reader may come to enter scores in the tournament. In one
 * scored in the app in stroke play: an official, or a member who plays in
 * it. In match play: an official, a player some match fields, a scorer some
 * match names (@ubgolf/core/match-score: scoresMatches). For them the page
 * has the phone put on the club's list of devices (src/data/device.ts),
 * which the database asks of a phone before it takes a stroke or a hole from
 * it.
 */
export function mayScore(tn: Tournament, viewer: PageViewer): boolean {
  if (!viewer) return false;
  if (scoresMatches(tn, viewer)) return true;
  if (!spActive(tn) || tnKind(tn) !== 'stroke') return false;
  return viewer.role === 'admin' || viewer.role === 'marshal' || playerId(tn, viewer.id) !== null;
}

const updatedOf = (tn: Tournament, now: number, t: T, lang: Lang) => {
  const when = clockOrDay(tn.updatedAt, new Date(now), lang);
  return when ? `${t('tnUpdated')}: ${when}` : null;
};

/**
 * The «Тэргүүлэгчид» tab. The ranking, the movement and the cut are V1's
 * (@ubgolf/core/tournament-page); here they become rows.
 *
 * What is this screen's own, where V1's page differs:
 *   - a line with no place shows «–» where the place would be and its status
 *     («CUT», «WD») where the holes would be, as the design draws it; V1
 *     writes the status in the place;
 *   - the rounds stand in columns of their own while there are two of them
 *     and the phone is wide enough, and under the name otherwise; a board
 *     still in its first round has no round column, which would only say
 *     the total again;
 *   - the handicap stands under a name only where the total was worked out
 *     with it — a net reading, a Stableford board;
 *   - once the cut is made a line is drawn over those who missed it.
 */
export function boardTab(tn: Tournament, ask: BoardAsk): BoardTab {
  const { viewer, t, lang = 'mn', limit, wide = true } = ask;
  const now = ask.now ?? Date.now();
  const state = tnState(tn, now) as State;
  const points = tnScoring(tn) === 'stableford';
  const netChoice = canNet(tn) as boolean;
  const net = netChoice && !!ask.net;
  const boards = pageBoards(tn, net) as Board[];
  const all = boards.flatMap(b => b.ranked);
  const keys: string[] = userNameKeys(viewer);
  const mineOf = (e: Entry) => isMine(e, viewer, keys) as boolean;
  const cell = (v: unknown): Cell => ({ text: scoreText(v, points), tone: scoreTone(v, points) as Tone });

  const me = all.find(mineOf) || null;
  const shared = {
    mine: me ? {
      caption: say(t('tnYourPos'), divisionShort(me.division, t)),
      // A line with no place carries what it is in the place's stead: «CUT», «WD».
      pos: text(me.posLabel),
      totalLabel: t(points ? 'spPoints' : 'tnTotal'),
      total: cell(me.total),
      thruLabel: t('tnThru'),
      thru: thruWord(me, state),
    } : null,
    door: doorOf(tn, viewer, now, t),
    warn: points && !tnPars(tn) ? t('tnNoParsStableford') : null,
    net: netChoice ? net : null,
    label: points ? say(t('spScoringStableford'), t('spNet')) : null,
    updated: updatedOf(tn, now, t, lang),
  };

  // The rounds played so far. One is the total said twice; two fit beside a
  // name on a phone of ordinary width; more, or a narrow phone, go under it.
  const played = tnRound(tn) as number;
  const roundNos = played > 1 ? Array.from({ length: played }, (_, i) => i + 1) : [];
  const inColumns = roundNos.length === 2 && wide;
  const roundName = (n: number) => `${t('tnRoundShort')}${n}`;
  const columns = {
    total: t(points ? 'spPoints' : 'tnTotal'),
    thru: t('tnThru'),
    rounds: inColumns ? roundNos.map(roundName) : [],
  };
  if (!all.length) return { ...shared, state: 'empty', divisions: [], columns, tables: [] };

  const want = boards.some(b => b.division === ask.division) ? ask.division! : 'all';
  const divisions = boards.length > 1 ? [
    { id: 'all', label: t('tnDivAll'), on: want === 'all' },
    ...boards.map(b => ({ id: String(b.division), label: divisionShort(b.division, t), on: want === b.division })),
  ] : [];

  const q = (ask.query || '').trim().toLowerCase();
  const showHcp = net || points;
  const size = Math.floor(Number(tn.cutSize)) || 0;
  const cutRight = size > 0 ? `${t('tnCutTop')} ${size}` : '';
  const roundOf = (e: Entry, n: number) => (Array.isArray(e.rounds) ? e.rounds[n - 1] : null);

  const rowOf = (e: Entry, key: string): BoardRow => {
    // Out of it — cut, withdrawn, disqualified. Such a line carries what it is in its place's stead: «CUT», «WD».
    const out = noStanding(e.status) as boolean;
    const started = roundNos.some(n => !blank(roundOf(e, n)));
    const under = !inColumns && started ? roundNos.map(n => `${roundName(n)} ${scoreText(roundOf(e, n), points)}`).join(' · ') : '';
    const delta = Number(e.delta) || 0;
    return {
      kind: 'row',
      key,
      card: cardKind(tn, e.pid) ? cardRoute(tn.id, e.pid, { net }) : null,
      pos: out ? '–' : text(e.posLabel),
      // Only a line that held a place then and holds one now has moved (withMoves).
      move: e.prevRank === null || e.prevRank === undefined ? null
        : { dir: delta > 0 ? 'up' : delta < 0 ? 'down' : 'same', n: Math.abs(delta) },
      name: text(e.name),
      mine: mineOf(e),
      first: e.rank === 1,
      out,
      sub: say(showHcp && typeof e.hcp === 'number' && t('hcpN', { n: e.hcp }), under) || null,
      // A line with no round to its name (a withdrawal before the first tee) has nothing in the round columns.
      rounds: inColumns ? roundNos.map(n => (started ? cell(roundOf(e, n)) : { text: '', tone: 'none' })) : [],
      total: cell(e.total),
      thru: out ? text(e.posLabel) : thruWord(e, state),
    };
  };

  const tables: BoardTable[] = [];
  for (const board of boards) {
    if (want !== 'all' && board.division !== want) continue;
    const shown = q ? board.ranked.filter(e => String(e.name || '').toLowerCase().includes(q)) : board.ranked;
    if (!shown.length) continue;
    const page = shown.slice(0, limit);
    const tableKey = String(board.division ?? 'board');
    // Where the cut falls is marked on the whole board only: in a search the line would stand in a place that means nothing.
    const edge = q ? null : cutEdge(board, tn) as Entry | null;
    const firstCut = q ? null : page.find(e => isCut(e.status)) || null;
    const rows: (BoardRow | CutRow)[] = [];
    page.forEach((e, i) => {
      if (e === firstCut) rows.push({ kind: 'cut', key: `${tableKey}:missed`, left: t('tnMissedCut'), right: cutRight });
      rows.push(rowOf(e, `${tableKey}:${part(e.pid) || `#${i}`}`));
      if (e === edge) rows.push({ kind: 'cut', key: `${tableKey}:line`, left: t('tnCutLine'), right: cutRight });
    });
    tables.push({
      key: tableKey,
      heading: divisionLong(board.division, t) || null,
      who: `${t(tnIsTeam(tn) ? 'tnTeam' : 'tnPlayer')} · ${shown.length}`,
      rows,
      rest: shown.length - page.length,
    });
  }
  return { ...shared, state: tables.length ? 'ok' : 'none', divisions, columns, tables };
}

// ---- Under the board ----

export type Sponsor = { key: string; name: string; logo: string | null; link: string | null };

export type UnderBoard = {
  sponsors: Sponsor[];
  /** The «Үр дүн» row: the results' own page (08), and how far they have got. */
  results: { route: ResultsRoute; sub: string } | null;
  /** Whether a member can ask to be told of the tournament's news: not once it is over. */
  canSubscribe: boolean;
  /** What that wish brings (V1: spSubOn, mpSubOn): a round's draw when it is published, and in match play each match as it finishes. */
  subscribeSub: string;
};

/**
 * How far a tournament's results have got, in a word: «Албан ёсны дүн» once
 * it is over and «Удахгүй» before it; while it is played, the round a board
 * has got to — «2-р тойргийн байдлаар» — and «Явагдаж байна» where there is
 * no round to count: a tournament of one round, and matches.
 */
export function resultsStage(tn: Tournament, state: State, board: boolean, t: T): string {
  if (state !== 'live') return t(state === 'final' ? 'tnFinal' : 'tnSoon');
  return board && tnRounds(tn) > 1 ? t('tnResultsAsOf', { n: tnRound(tn) }) : t('liveNow');
}

/**
 * The sponsors, in the organiser's order. A sponsor's mark that a phone
 * cannot draw (an SVG) gives way to the name; one with neither is left out.
 */
export function sponsorsOf(tn: Tournament): Sponsor[] {
  return (tnSponsors(tn) as { name: string; logo: string | null; link: string | null }[])
    .map((s, i) => ({ key: `${i}:${s.name}`, name: s.name, logo: drawable(s.logo), link: s.link }))
    .filter(s => s.logo || s.name);
}

/**
 * What stands under the board — and under a match-play tournament's matches:
 * the sponsors, the way to the results once there is somebody to name, and
 * whether the wish to be told is still worth making.
 */
export function underBoard(tn: Tournament, state: State, { t }: Words): UnderBoard {
  const kind = mcKind(tn) as 'cup' | 'singles' | null;
  const route = hasResults(tn, state) ? resultsRoute(tn.id) : null;
  // What the results are of is the results' own to say: a cup with no match drawn has the board its record holds.
  const of = resultsKind(tn) as 'board' | 'cup' | 'singles';
  const results = route ? {
    route,
    // A cup's results are its two teams and each session's matches, as the design says; anything else is ranked.
    sub: of === 'cup' ? t('mpResultsSub') : say(resultsStage(tn, state, of === 'board', t), t('tnShareSub')),
  } : null;
  return { sponsors: sponsorsOf(tn), results, canSubscribe: canSubscribe(state) as boolean, subscribeSub: t(kind ? 'mpSubOn' : 'spSubOn') };
}

// ---- The draw ----

export type FlightCard = {
  gid: string;
  /** «1-р флайт»; «Флайт» for one a hand left with no number. */
  title: string;
  /** «08:10»; '' for a flight with no time yet. */
  teeTime: string;
  /** «10-р нүхнээс»: the hole it starts from, where the draw names one for it (a round off more tees than one). */
  from: string | null;
  /** The member's own flight. */
  mine: boolean;
  /** Score entry for the flight (10), for whoever may open it: its own players and the officials. */
  enter: ScoreRoute | null;
  /** «Эрэгтэй», «Эмэгтэй» for a flight of one division. */
  division: string | null;
  players: { key: string; name: string; hcp: string | null; division: string | null }[];
};

export type ScheduleTab = {
  /** The rounds that are drawn, as chips — when there is more than one. */
  rounds: { n: number; label: string; on: boolean }[];
  round: number;
  /** «Хуваарь · R2»; «Хуваарь» alone where the tournament is one round, as the head leaves the round out there. */
  title: string;
  flights: FlightCard[];
  door: Door | null;
};

/**
 * The «Хуваарь» tab: the round shown, and its flights (V1: renderTnBoard).
 * `chosen`: the round the member picked, if any.
 *
 * V1 lays a round out as a table — number, tee time, start hole, players.
 * Here each flight is a card, as a game's flights are on its page (04), so
 * a flight says only what the draw says of it: no column of dashes for a
 * tee time or a start hole it was not given.
 */
export function scheduleTab(tn: Tournament, { viewer, now = Date.now(), chosen = null, t }: Words & { viewer: PageViewer; now?: number; chosen?: number | null }): ScheduleTab {
  const round = scheduleRound(tn, chosen, now) as number;
  const drawn = drawnRounds(tn) as number[];
  const s = tnSchedule(tn, round, viewer) as {
    groups: {
      gid: string; number: unknown; teeTime: string; startHole: unknown; mine: boolean; canOpen: boolean; division: string | null;
      players: { pid: string; name: string; hcp: number | null; division: string | null }[];
    }[];
  };
  const roundName = (n: number) => `${t('tnRoundShort')}${n}`;
  return {
    rounds: drawn.length > 1 ? drawn.map(n => ({ n, label: roundName(n), on: n === round })) : [],
    round,
    title: say(t('spSchedule'), tnRounds(tn) > 1 && roundName(round)),
    flights: s.groups.map(g => ({
      gid: g.gid,
      title: blank(g.number) ? t('tnFlightBare') : t('flightN', { n: String(g.number) }),
      teeTime: g.teeTime,
      from: g.startHole ? t('tnFromHole', { n: String(g.startHole) }) : null,
      mine: g.mine,
      enter: g.canOpen && tnScoreTarget(tn, { round, gid: g.gid, viewer }) ? scoreRoute(tn.id, { round, gid: g.gid }) : null,
      division: divisionLong(g.division, t) || null,
      players: g.players.map(p => ({
        key: p.pid,
        name: p.name,
        hcp: p.hcp !== null ? t('hcpN', { n: p.hcp }) : null,
        division: divisionShort(p.division, t) || null,
      })),
    })),
    door: doorOf(tn, viewer, now, t),
  };
}

// ---- The facts ----

export type InfoTab = {
  rows: { label: string; value: string }[];
  description: string;
  /** The tournament's «Удирдамж»: its text, a picture of it, or both. */
  guide: { text: string; image: string | null } | null;
  /** «Форматын дүрэм»: the format's rulebook, for a cup, a draw and a team event. null for players each on their own ball. */
  rules: RulesDoc | null;
  updated: string | null;
  /** V1's page of the tournament. null for a tournament whose id cannot be written into an address. */
  web: { path: string } | null;
};

/**
 * The «Мэдээлэл» tab: V1's rows (tnInfoHTML), worded this app's way — a
 * date as the app writes one, the cut as «1-р тойрог · эхний 8» — with the
 * tournament's description, its «Удирдамж» and its format's rulebook under
 * them (V1: tnInfoHTML's «Форматын дүрэм»; ./format-rules-model). A row the
 * record has nothing for is left out. A long name leads the rows, whole: the
 * head has three lines for it, and V1's head as many as it takes.
 */
export function infoTab(tn: Tournament, { now = Date.now(), t, lang = 'mn' }: Words & { now?: number }): InfoTab {
  type Tee = { label?: string; rating?: unknown; slope?: unknown; same?: boolean } | null;
  const i = tnInfo(tn) as {
    venue: string; city: string; startDate: string; endDate: string; format: string; formatKey: string | null;
    teamSize: number | null; holes: number | null; rounds: number | null; course: string; tee: Tee; womenTee: Tee; par: unknown;
    scoring: string | null; cut: { round: unknown; size: unknown } | null; divided: boolean; players: number | null;
    description: string;
  };
  const teeText = (x: NonNullable<Tee>) => say(x.label, x.rating && x.slope ? `${x.rating}/${x.slope}` : '');
  const name = text(tn.name);
  const rows: [string, unknown][] = [
    [t('tnFName'), name.length > LONG_NAME ? name : ''],
    [t('location'), say(text(i.venue), text(i.city))],
    [t('date'), dayRange(i.startDate, i.endDate, lang)],
    [t('gameFormat'), formatText(i, t)],
    [t('spCourse'), i.course],
    [t('tee'), i.tee ? teeText(i.tee) : ''],
    [t('tnWomenTee'), i.womenTee ? (i.womenTee.same ? t('tnWomenTeeSame') : teeText(i.womenTee)) : ''],
    [t('par'), i.par],
    [t('tnHoles'), i.holes],
    [t('tnRounds'), i.rounds],
    [t('spScoring'), i.scoring === 'stableford' ? t('spScoringStableford') : i.scoring ? t('spScoringStrokes') : ''],
    [t('tnFCutAfter'), i.cut && Number(i.cut.round) > 0
      ? say(t('tnRoundN', { n: Number(i.cut.round) }), Number(i.cut.size) > 0 && `${t('tnCutTop')} ${Number(i.cut.size)}`) : ''],
    [t('spDivisions'), i.divided ? t('spDivisionsGender') : ''],
    [t('spTeamSize'), i.teamSize ? t(i.teamSize === 2 ? 'spTeamSize2' : 'spTeamSize4') : ''],
    [t('tnField'), i.players],
  ];
  const g = tnGuide(tn) as { text: string; image: string | null } | null;
  const guide = g ? { text: g.text, image: drawable(g.image) } : null;
  const webPath = tournamentPath(tn.id);
  return {
    rows: rows.filter(([, v]) => !blank(v)).map(([label, v]) => ({ label, value: String(v) })),
    description: i.description.trim(),
    guide: guide && (guide.text || guide.image) ? guide : null,
    rules: rulesOfTournament(tn),
    updated: updatedOf(tn, now, t, lang),
    // The way to V1's page of the tournament. It names nothing: what that page's «Мэдээлэл» holds, this tab holds.
    web: webPath ? { path: webPath } : null,
  };
}
