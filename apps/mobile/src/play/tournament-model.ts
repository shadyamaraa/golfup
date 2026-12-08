// What a tournament's own page (06) shows, worked out from the data alone so
// it can be tested without a phone. Which tabs the page has, the board with
// its movement and its cut, the member's way to their card, the draw and the
// facts are V1's rules, shared through @ubgolf/core/tournament-page; this
// file turns them into what the screen draws: the navy head, the board's
// rows, the strip with the member's own place, the flights of a round, the
// rows of the «Мэдээлэл» tab, the sponsors and where each link leads.
//
// The page is the app's own for everything that is ranked on a board —
// stroke play, Stableford, the team formats. Match play's Match Center is
// still V1's: for a cup the page is its head and the way to the web.
import { tnIsTeam, tnPars, tnScoring } from '@ubgolf/core/strokeplay';
import { isMine, scoreText, scoreTone, tnRound, tnRounds, tnState } from '@ubgolf/core/tournament-list';
import {
  canNet, canSubscribe, cutEdge, drawnRounds, hasResults, pageBoards, scheduleRound, scoreDoor, thruText,
  tnFacts, tnGuide, tnInfo, tnLogo, tnSchedule, tnSponsors, tnTabs,
} from '@ubgolf/core/tournament-page';
import { isCut, noStanding, userNameKeys } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import type { Key } from '../i18n/index.ts';
import { clockOrDay, dayRange, type Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';
import { pageKind, tournamentId, tournamentPath, type Mark, type State, type Tone, type Viewer } from './tournaments-model.ts';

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
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const blank = (v: unknown) => v === null || v === undefined || v === '';

// ---- Where the page's links lead ----

// A player's, a team's or a flight's key, as it may stand in an address of
// V1's: a member's id, a guest's «p_…», a team's «a+b», a flight's «g_1_2».
// V1 cuts the address at every slash and reads the pieces as they come, so
// nothing but these letters goes into one — and the tournament's own id is
// held to the rule its page's address is (tournamentId).
const PART = /^[A-Za-z0-9_+-]{1,200}$/;
const part = (v: unknown) => (typeof v === 'string' && PART.test(v) ? v : null);

/** A player's card on V1's site, where a row of the board leads until the app has its own (07). null for a line with nobody's card behind it. */
export function cardPath(id: unknown, pid: unknown): string | null {
  const tn = tournamentId(id);
  const p = part(pid);
  return tn && p ? `/spcard/${tn}/${p}` : null;
}

/** A flight's card on V1's site, where its strokes are entered until the app enters them (10). */
export function flightPath(id: unknown, round: number, gid: unknown): string | null {
  const tn = tournamentId(id);
  const g = part(gid);
  return tn && g && Number.isInteger(round) && round >= 1 ? `/spgroup/${tn}/${round}/${g}` : null;
}

/**
 * A member's way to their card (V1: myCardHref): the flight's when the round
 * is drawn, otherwise their own. A flight whose key cannot stand in an
 * address leads nowhere — it is not swapped for the member's own card, which
 * is not where a drawn round is scored.
 */
export function scorePath(id: unknown, door: { pid: unknown; round: number; gid: unknown }): string | null {
  if (door.gid) return flightPath(id, door.round, door.gid);
  const tn = tournamentId(id);
  const p = part(door.pid);
  return tn && p ? `/spscore/${tn}/${p}` : null;
}

/** V1's page of a tournament's results, where one is shared as a picture until the app has its own (08). */
export function resultsPath(id: unknown): string | null {
  const tn = tournamentId(id);
  return tn ? `/tnresult/${tn}` : null;
}

// ---- Pictures ----

// A picture a phone can draw. The records may hold an SVG as well (V1's
// pages draw one); React Native's Image does not, so there it gives way to
// the name beside it.
const DRAWABLE = /^data:image\/(png|jpeg|webp|gif);base64,/;
const drawable = (v: unknown): string | null => (typeof v === 'string' && DRAWABLE.test(v) ? v : null);

// ---- The head ----

export type Tab = 'board' | 'flights' | 'schedule' | 'info';
// The page's tabs in the order they stand; which of them a tournament has is V1's rule (tnTabs).
const TABS: Tab[] = ['board', 'flights', 'schedule', 'info'];

export type PageHead = {
  state: State;
  /** 'board': the page is the app's own. 'web': match play, whose Match Center is still V1's. */
  kind: 'board' | 'web';
  mark: Mark;
  /** Beside the mark while it is played: «R2 · Явагдаж байна», the round only where there is more than one. */
  status: string | null;
  name: string;
  /** «Sky Resort Golf Club · Улаанбаатар» */
  where: string;
  /** «5-р сарын 14–15 · Stroke play · 36 нүх» */
  facts: string;
  logo: string | null;
  /** «Флайтууд» is there once a round is drawn (src/play/flights-model.ts); a page that is V1's has none. */
  tabs: Tab[];
  /** The tournament's page on V1's site. null for an id that could lead anywhere else. */
  webPath: string | null;
};

const formatText = (f: { format: string; formatKey: string | null }, t: T) => (f.formatKey ? t(f.formatKey as Key) : f.format);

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
 */
export function pageHead(tn: Tournament, { now = Date.now(), t, lang = 'mn' }: Words & { now?: number }): PageHead {
  const state = tnState(tn, now) as State;
  const kind = pageKind(tn);
  const f = tnFacts(tn) as { format: string; formatKey: string | null; teamSize: number | null; holes: number | null; rounds: number | null };
  return {
    state,
    kind,
    mark: state === 'live' ? 'live' : state === 'final' ? 'final' : tn.registerOpen ? 'open' : 'soon',
    status: state !== 'live' ? null
      : say(kind === 'board' && tnRounds(tn) > 1 && `${t('tnRoundShort')}${tnRound(tn)}`, t('liveNow')),
    name: text(tn.name) || '—',
    where: say(text(tn.venue), text(tn.city)),
    facts: say(
      dayRange(tn.startDate, tn.endDate, lang),
      formatText(f, t),
      f.teamSize ? t('tnTeamOfN', { n: f.teamSize }) : '',
      f.holes ? t('tnHolesN', { n: f.holes }) : f.rounds ? t('tnRoundsN', { n: f.rounds }) : '',
    ),
    logo: drawable(tnLogo(tn)),
    tabs: kind === 'board' ? TABS.filter(tab => (tnTabs(tn) as string[]).includes(tab)) : [],
    webPath: tournamentPath(tn.id),
  };
}

// ---- The board ----

export type Cell = { text: string; tone: Tone };
/** Places gained or lost since the round before; 'same' for a line that kept its place. */
export type Move = { dir: 'up' | 'down' | 'same'; n: number };

export type BoardRow = {
  kind: 'row';
  key: string;
  /** The player's card, V1's until 07. null for a line with nobody's card behind it. */
  cardPath: string | null;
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
/** The member's way to their card. `opens`: it waits for the flight's tee time, and says so («08:00-д нээгдэнэ»). */
export type Door = { path: string; opens: string | null };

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
const divisionLong = (d: unknown, t: T) => (d === 'female' ? t('genderFemale') : d === 'male' ? t('genderMale') : '');

function doorOf(tn: Tournament, viewer: PageViewer, now: number, t: T): Door | null {
  const d = viewer?.id ? scoreDoor(tn, viewer.id, now) as { pid: string; round: number; gid: string | null; teeTime: string | null } | null : null;
  const path = d ? scorePath(tn.id, d) : null;
  return path ? { path, opens: d!.teeTime ? t('mpScoreOpens', { time: d!.teeTime }) : null } : null;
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
      thru: thruText(me, state) as string,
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
      cardPath: cardPath(tn.id, e.pid),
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
      thru: out ? text(e.posLabel) : thruText(e, state) as string,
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
  /** The «Үр дүн» row: V1's page of results, where a result is shared as a picture. */
  results: { path: string; sub: string } | null;
  /** Whether a member can ask to be told of the tournament's news: not once it is over. */
  canSubscribe: boolean;
};

/**
 * What stands under the board: the sponsors in the organiser's order, the
 * way to the results once there is somebody to name, and whether the wish
 * to be told is still worth making.
 *
 * A sponsor's mark that a phone cannot draw (an SVG) gives way to the name;
 * one with neither is left out.
 */
export function underBoard(tn: Tournament, state: State, { t }: Words): UnderBoard {
  const sponsors = (tnSponsors(tn) as { name: string; logo: string | null; link: string | null }[])
    .map((s, i) => ({ key: `${i}:${s.name}`, name: s.name, logo: drawable(s.logo), link: s.link }))
    .filter(s => s.logo || s.name);
  const path = hasResults(tn, state) ? resultsPath(tn.id) : null;
  const results = path ? {
    path,
    sub: say(state === 'final' ? t('tnFinal') : t('tnResultsAsOf', { n: tnRound(tn) }), t('tnAsPicture')),
  } : null;
  return { sponsors, results, canSubscribe: canSubscribe(state) as boolean };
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
  /** The flight's card on V1's site, for whoever may open it: its own players and the officials. */
  cardPath: string | null;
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
      cardPath: g.canOpen ? flightPath(tn.id, round, g.gid) : null,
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
  updated: string | null;
  /** V1's page of the tournament, for what the app's does not hold yet. */
  web: { path: string; sub: string } | null;
};

/**
 * The «Мэдээлэл» tab: V1's rows (tnInfoHTML), worded this app's way — a
 * date as the app writes one, the cut as «1-р тойрог · эхний 8» — with the
 * tournament's description and its «Удирдамж» under them. A row the record
 * has nothing for is left out. A long name leads the rows, whole: the head
 * has three lines for it, and V1's head as many as it takes.
 */
export function infoTab(tn: Tournament, { now = Date.now(), t, lang = 'mn' }: Words & { now?: number }): InfoTab {
  type Tee = { label?: string; rating?: unknown; slope?: unknown; same?: boolean } | null;
  const i = tnInfo(tn) as {
    venue: string; city: string; startDate: string; endDate: string; format: string; formatKey: string | null;
    teamSize: number | null; holes: number | null; course: string; tee: Tee; womenTee: Tee; par: unknown;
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
    updated: updatedOf(tn, now, t, lang),
    web: webPath ? { path: webPath, sub: t('tnWebMore') } : null,
  };
}
