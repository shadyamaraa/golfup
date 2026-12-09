// What the Match Center of a match-play tournament's page (06b), its
// «Хуваарь» tab and the page of one match show, worked out from the data
// alone so they can be tested without a phone. Which matches there are, what
// each is doing, their order, which sessions are folded away, whose match is
// the member's own, who may go on to enter a match's holes, the session
// scores and every player's record are V1's rules, shared through
// @ubgolf/core/tournament-match — but for the four things that file says of
// itself. The scoring is @ubgolf/core/matchplay's, the one V1's scorer stands
// on.
// This file turns them into what the screens draw: the member's own line, the
// shelves with their rows, the session table, the records, the draw, and a
// match's page — its two sides, how it stands and its holes.
//
// How it looks is the design's (06b; the hole strip is 11's), and what the
// design leaves out is V1's page (src/matchplay-view.js). A cup is two teams
// playing sessions of matches for points; a draw of singles has no teams, so
// a row there points at the side that is up where a cup's names the team.
//
// The results (08: src/play/results-model.ts) set the same rows and the same
// records out their own way — a cup's matches session by session, a draw's
// standings with their places — and read a match's row (rowOf) and a
// player's record (recordLine) from here. A match's score entry (11:
// src/score/match-score-model.ts) reads its two sides and how it stands
// (scoreOf), the letters its holes are marked with (lettersOf) and the rows
// of the other matches (rowOf) from here.
import { sessionDate, teamColorOf } from '@ubgolf/core/matchplay';
import { formatPoints, teamShort } from '@ubgolf/core/tournament-list';
import {
  isFielded, mcDoor, mcHistory, mcKind, mcMatch, mcRecord, mcSchedule, mcShelves, mcStandings, mcStats, mcSummary,
} from '@ubgolf/core/tournament-match';
import type { Tournament } from '../data/tournaments.ts';
import type { Key } from '../i18n/index.ts';
import { dayRange, nthDay, type Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';
import type { PageViewer } from './tournament-model.ts';
import { tournamentId } from './tournaments-model.ts';

type Words = { t: T; lang?: Lang };

/** What a match is doing: on the course, stopped for a while, still to tee off, or decided. */
export type MatchState = 'LIVE' | 'SUSPENDED' | 'UPCOMING' | 'COMPLETED';
export type Side = 'a' | 'b';

// What the shared rules hand over.
export type Session = { id?: unknown; day?: unknown; number?: unknown; format?: unknown; playoff?: unknown; startTime?: unknown; holeList?: unknown };
export type Points = { a: number; b: number };
export type Card = {
  id: string; number: unknown; playoff: boolean; session: Session | null; format: string; state: MatchState;
  sides: Record<Side, { pid: string; name: string }[]>;
  leader: Side | null; finished: boolean; winner: Side | null; status: string; thru: number; extraHoles: number;
  teeTime: string; strokes: { side: Side; n: number } | null; mine: boolean; canScore: boolean; opens: string | null;
};
type Hole = { hole: number; no: number; extra: boolean; result: Side | 'h' | null; status: string };
type CoreShelf = {
  state: MatchState; count: number;
  chunks: { sid: string; session: Session | null; split: boolean; folded: boolean; totals: Points | null; matches: Card[] }[];
};
type CoreBlock = { session: Session | null; finished: boolean; folded: boolean; date: string; totals: Points | null; matches: Card[] };
export type CoreRecord = { pid: string; name: string; played: number; w: number; l: number; h: number; points: number };

const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const blank = (v: unknown) => v === null || v === undefined || v === '';
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const points = (n: number) => formatPoints(n) as string;

// ---- Words ----

const FORMAT_KEY: Record<string, Key> = { FOURSOMES: 'fmtFoursome', FOURSOME: 'fmtFoursome', FOURBALL: 'fmtFourball', SINGLES: 'fmtSingles' };

/**
 * A session's format in the capitals a scoreboard writes it in, named as the
 * Rules of Golf name it: «FOUR-BALL», «FOURSOMES», «SINGLES». One the app does
 * not know stands as the record wrote it.
 */
export function formatName(format: unknown, t: T): string {
  const raw = text(format);
  const known = raw.toUpperCase().replace(/[^A-Z]/g, '');
  return own(FORMAT_KEY, known) ? t(FORMAT_KEY[known]).toUpperCase() : raw;
}

/**
 * A session as a line names it (V1: sessionLabel): «1 дэх өдөр — FOUR-BALL»;
 * the playoff is «Playoff — FOURSOMES», not a day's session. '' for none.
 */
export function sessionLabel(session: Session | null | undefined, { t, lang = 'mn' }: Words): string {
  if (!session) return '';
  const day = Number(session.day);
  const lead = session.playoff ? t('mpPlayoff') : Number.isInteger(day) && day > 0 ? nthDay(day, lang) : '';
  return [lead, formatName(session.format, t)].filter(Boolean).join(' — ');
}

/**
 * «1, 8, 9-р нүх»: the holes of the course a playoff goes round, as its
 * session lists them (V1's «Хуваарь» prints the same list; the scoring reads
 * it the same way — a list, or the database's places 0, 1, 2). '' for a
 * session that is not the playoff, and for one that lists none.
 */
function playoffHoles(session: Session | null | undefined, t: T): string {
  if (!session?.playoff) return '';
  const raw = session.holeList;
  const list = (Array.isArray(raw) ? raw : raw && typeof raw === 'object' ? Object.values(raw) : [])
    .map(n => Number(n)).filter(n => Number.isFinite(n) && n > 0).slice(0, 18);
  return list.length ? t('mpPlayoffHoles', { list: list.join(', ') }) : '';
}

/** What a match is doing, in a word: «Шууд», «Түр зогссон», «Удахгүй», «Дууссан». */
export const MARK_KEY = { LIVE: 'tagLive', SUSPENDED: 'mpSuspended', UPCOMING: 'tnSoon', COMPLETED: 'tagFinished' } as const;
/** «5 матч», «1 матч» */
export const matchesN = (n: number, t: T) => t(n === 1 ? 'mpMatchOne' : 'mpMatchesN', { n });

/** The two teams' short names, as a scoreboard has room for them. */
export type Shorts = Record<Side, string>;
const shortsOf = (tn: Tournament): Shorts => ({ a: String(teamShort(tn.mp, 'a')), b: String(teamShort(tn.mp, 'b')) });
/** «ALTAI 3.5 – 2.5 WELLCOM» */
export const scoreLine = (shorts: Shorts, v: Points) => `${shorts.a} ${points(v.a)} – ${points(v.b)} ${shorts.b}`;

// ---- Where a match's pages are ----

export type MatchRoute = { pathname: '/play/match/[id]'; params: { id: string; mid: string } };

/** A match's own page in the app. null for a tournament whose id could not stand in an address. */
export function matchRoute(id: unknown, matchId: unknown): MatchRoute | null {
  const tn = tournamentId(id);
  return tn && typeof matchId === 'string' && matchId.length > 0 && matchId.length <= 200
    ? { pathname: '/play/match/[id]', params: { id: tn, mid: matchId } } : null;
}

/**
 * What a match's address asks for — its page's, and its score entry's: the
 * tournament and the match. null where it names none that could be — and
 * then nothing is asked of the database. The match's key is only ever
 * compared with the keys the tournament has (mcMatch), so any word may stand
 * there.
 */
export function matchAsk(params: { id?: unknown; mid?: unknown }): { id: string; matchId: string } | null {
  const id = tournamentId(params.id);
  const matchId = typeof params.mid === 'string' && params.mid.length > 0 && params.mid.length <= 200 ? params.mid : null;
  return id && matchId ? { id, matchId } : null;
}

export type MatchScoreRoute = { pathname: '/match-score/[id]'; params: { id: string; mid: string } };

/**
 * Where a match's holes are entered: the app's own screen (11), over the
 * tabs. null where a match's page has no address either (matchRoute).
 * Whether the reader may enter anything there is that screen's to say.
 */
export function matchScoreRoute(id: unknown, matchId: unknown): MatchScoreRoute | null {
  const page = matchRoute(id, matchId);
  return page ? { pathname: '/match-score/[id]', params: page.params } : null;
}

/** The way to a match's score entry (11). `opens`: it waits for the tee time, and says so («08:00-д нээгдэнэ»). */
export type MatchDoor = { route: MatchScoreRoute; opens: string | null };

// ---- A match as a row ----

export type RowName = { key: string; text: string; /** The member's own name. */ you: boolean };
export type RowSide = {
  names: RowName[];
  /** Once the match is decided: this side took it, or lost it. A halved match has neither. */
  won: boolean;
  lost: boolean;
  /** «+7 цох.»: the strokes this side receives, in singles played off handicap. */
  strokes: string | null;
};

export type MatchRow = {
  key: string;
  /** The match's own page in the app. */
  route: MatchRoute | null;
  state: MatchState;
  /** The member plays in it. */
  mine: boolean;
  a: RowSide;
  b: RowSide;
  /** Over the standing: «№11 · THRU 2», «№16 · Tee time», «№3»; the playoff has no number («THRU 2», «Playoff»). */
  top: string;
  /**
   * In a cup, the team that is up or took the match, by its short name: it stands before the standing — «WELLCOM 1 UP»
   * — and on a line of its own where the two do not fit on one. null where nobody is ahead, before the off, and in a
   * draw of singles.
   */
  team: string | null;
  /** How it stands: «1 UP», «AS», «08:30»; once decided «4 & 3», «ТЭНЦСЭН». It is never cut short, and never broken over two lines. */
  main: string;
  /** In a draw of singles, the side that is up or took it: the row points at it. null in a cup, where the team is named. */
  pointer: Side | null;
  /** «Sudden death»: the playoff is past its own holes. */
  note: string | null;
  /** The row as a screen reader says it. */
  spoken: string;
};

export type Ctx = Words & {
  tn: Tournament;
  cup: boolean;
  shorts: Shorts;
  /** Whether a name on a row is the reader's own: the rule a match is theirs by (isFielded), asked of one player. */
  you: (pid: string) => boolean;
};

export function ctxOf(tn: Tournament, viewer: PageViewer, words: Words): Ctx {
  const roster = tn.mp?.roster;
  const id = viewer?.id;
  return {
    ...words,
    tn,
    cup: mcKind(tn) === 'cup',
    shorts: shortsOf(tn),
    you: pid => !!id && (isFielded(id, { players: { a: [pid] } }, roster) as boolean),
  };
}

/** «11-р матч»; the playoff is «Playoff»; «Матч» for one a hand left with no number. */
export const titleOf = (card: Card, t: T) => (card.playoff ? t('mpPlayoff') : blank(card.number) ? t('mpMatchBare') : t('mpMatchN', { n: String(card.number) }));
const namesOf = (card: Card, k: Side) => card.sides[k].map(p => p.name).join(', ');

/** How a match stands, said whole — a screen reader has no pointer to follow. */
function standingSpoken(card: Card, c: Ctx): string {
  const who = (side: Side) => (c.cup ? c.shorts[side] : namesOf(card, side));
  if (card.finished) return card.winner ? `${who(card.winner)} ${card.status}` : c.t('mpHalved');
  if (card.thru > 0) return [card.leader ? `${who(card.leader)} ${card.status}` : card.status, c.t('tnThruN', { n: card.thru })].join(', ');
  return card.teeTime ? `${c.t('mpTee')} ${card.teeTime}` : '';
}

const sideOf = (card: Card, k: Side, c: Ctx): RowSide => ({
  names: card.sides[k].map(p => ({ key: p.pid, text: p.name, you: c.you(p.pid) })),
  won: card.finished && card.winner === k,
  lost: card.finished && !!card.winner && card.winner !== k,
  strokes: card.strokes && card.strokes.side === k ? c.t('mpStrokesN', { n: card.strokes.n }) : null,
});

const noteOf = (card: Card, t: T) => (card.playoff && card.extraHoles > 0 ? t('mpSuddenDeath') : null);
const strokesSpoken = (card: Card, t: T) => (card.strokes
  ? [namesOf(card, card.strokes.side), t('mpStrokesN', { n: card.strokes.n })].filter(Boolean).join(' ') : null);

/**
 * A match as a row of a shelf or of the draw: the two sides, and between
 * them how it stands. The design draws the row for a match on the course and
 * for one still to tee off; a decided one reads the way V1's card does — who
 * took it and by how much, the winners marked and the others quiet.
 */
export function rowOf(card: Card, c: Ctx): MatchRow {
  const { t } = c;
  const no = card.playoff || blank(card.number) ? '' : t('mpNoN', { n: String(card.number) });
  // Who is up, or who took it: a cup names the team, a draw of singles has the row point at the side.
  const side = card.finished ? card.winner : card.thru > 0 ? card.leader : null;
  let top: string;
  let main: string;
  if (card.finished) {
    top = card.playoff ? t('mpPlayoff') : no;
    main = card.winner ? card.status : t('mpHalved').toUpperCase();
  } else if (card.thru > 0) {
    top = say(no, t('tnThruN', { n: card.thru }));
    main = card.status;
  } else {
    // Still to tee off — or stopped before it did.
    top = say(no, card.teeTime && t('mpTee')) || (card.playoff ? t('mpPlayoff') : '');
    main = card.teeTime || '–';
  }
  const note = noteOf(card, t);
  return {
    key: card.id,
    route: matchRoute(c.tn.id, card.id),
    state: card.state,
    mine: card.mine,
    a: sideOf(card, 'a', c),
    b: sideOf(card, 'b', c),
    top,
    team: c.cup && side ? c.shorts[side] : null,
    main,
    pointer: c.cup ? null : side,
    note,
    spoken: [
      titleOf(card, t), card.mine && t('yours'), t(MARK_KEY[card.state]),
      `${namesOf(card, 'a') || '—'} – ${namesOf(card, 'b') || '—'}`,
      standingSpoken(card, c), note, strokesSpoken(card, t),
    ].filter(Boolean).join(', '),
  };
}

// ---- The Match Center ----

/** The member's own line over the matches: «Таны үзүүлэлт · ALTAI», «0.5», «оноо · W-L-H 0-0-1». */
export type MatchBanner = { caption: string; points: string; line: string; spoken: string };

export type MatchChunk = {
  key: string;
  /** The session's line over its matches — «1 дэх өдөр — FOUR-BALL · 13:00» — where the shelf's head does not say it already. */
  label: string | null;
  /** A session with every match decided stands behind its score until the member opens it: «ALTAI 3.5 – 2.5 WELLCOM». */
  fold: string | null;
  matches: MatchRow[];
};

export type MatchShelf = {
  state: MatchState;
  /** «Шууд», «Түр зогссон», «Удахгүй», «Дууссан» */
  mark: string;
  /** «5 матч» */
  count: string;
  /** The session's line, at the head's end, where the shelf holds one session's matches. */
  side: string | null;
  chunks: MatchChunk[];
  /** «Бусад 10 матч · Хуваарь»: the matches still to tee off that the shelf does not show; the «Хуваарь» tab has them all. */
  rest: string | null;
};

export type SessionTable = {
  /** The two teams' short names, over their columns. */
  columns: Shorts;
  rows: {
    key: string; label: string; a: string; b: string;
    /** The side with more of the session's points. */
    ahead: Side | null;
    /** A match of the session is decided: before that its line reads 0 – 0, and is drawn quiet. */
    played: boolean;
  }[];
  /** How the playoff stands, once one is drawn: «WELLCOM 1 UP». It pays no point, so it has no figures. */
  playoff: string | null;
};

/** A player's record over the matches that are decided: played, won-lost-halved, points. */
export type RecordLine = { key: string; name: string; you: boolean; played: string; wlh: string; points: string; spoken: string };
/** A pair's record together. */
export type PairLine = { key: string; team: Side; names: string; played: string; wlh: string; spoken: string };

export type StatsBlock = {
  teams: { key: Side; title: string; color: string; rows: RecordLine[] }[];
  pairs: (PairLine & { color: string })[];
};

export type MatchTab = {
  kind: 'cup' | 'singles';
  banner: MatchBanner | null;
  /** The member's way to their next match's holes. `opens`: it waits for the tee time, and says so. */
  door: MatchDoor | null;
  shelves: MatchShelf[];
  /** A cup's score session by session. */
  sessions: SessionTable | null;
  /** Every player's record in a cup, once a match is decided. */
  stats: StatsBlock | null;
  /** A draw of singles' standings. */
  standings: RecordLine[];
};

/** How many matches of a session still to tee off the Match Center shows, as the design draws it; the rest are the «Хуваарь» tab's. */
export const SOON_SHOWN = 2;

// The member's own match leads its group, as the design draws it. The shared rules keep the draw's order, as V1's page does.
const mineFirst = (cards: Card[]) => [...cards.filter(card => card.mine), ...cards.filter(card => !card.mine)];

const wlhSpoken = (r: { w: number; l: number; h: number }, t: T) => [t('mpWonN', { n: r.w }), t('mpLostN', { n: r.l }), t('mpHalvedN', { n: r.h })].join(', ');

export const recordLine = (r: CoreRecord, c: Ctx): RecordLine => {
  const you = c.you(r.pid);
  return {
    key: r.pid,
    name: r.name,
    you,
    played: String(r.played),
    wlh: `${r.w}-${r.l}-${r.h}`,
    points: points(r.points),
    spoken: [r.name, you && c.t('you'), matchesN(r.played, c.t), wlhSpoken(r, c.t), `${points(r.points)} ${c.t('spPoints')}`].filter(Boolean).join(', '),
  };
};

function doorOf(tn: Tournament, viewer: PageViewer, now: number, t: T): MatchDoor | null {
  const d = mcDoor(tn, viewer, now) as { matchId: string; opens: string | null } | null;
  const route = d ? matchScoreRoute(tn.id, d.matchId) : null;
  return route ? { route, opens: d!.opens ? t('mpScoreOpens', { time: d!.opens }) : null } : null;
}

/**
 * The «Match Center» tab. null for a tournament that is not match play.
 *
 * What is this screen's own, where V1's page differs (the design's doing,
 * but for the last three):
 *   - a match is a row, not a card: the two sides, and between them its
 *     number, how far it has got and how it stands;
 *   - the member's own match leads its group;
 *   - of the matches still to tee off the first two of a session are shown,
 *     and a row leads to the «Хуваарь» tab for the rest;
 *   - a session's line stands at the end of the shelf's head where the shelf
 *     is one session's, with the time the session starts;
 *   - the way to enter holes stands once, over the matches, for the member's
 *     own next match; V1 has one under every card the reader may score. The
 *     others — an official, a match's scorer — have it on the match's page;
 *   - a session with every match decided is folded away only while there is
 *     something else on the tab: alone there, it is what the tab has to show;
 *   - a draw of singles has its standings under the matches, V1 over them;
 *   - the cups that are over stand under a cup only, V1 under a draw of
 *     singles too.
 */
export function matchTab(tn: Tournament, { viewer, now = Date.now(), t, lang = 'mn' }: Words & { viewer: PageViewer; now?: number }): MatchTab | null {
  const kind = mcKind(tn) as 'cup' | 'singles' | null;
  if (!kind) return null;
  const c = ctxOf(tn, viewer, { t, lang });
  const { shorts } = c;

  const record = mcRecord(tn, viewer) as (CoreRecord & { team: Side | null }) | null;
  const caption = record ? say(t('mpYourRecord'), record.team && shorts[record.team]) : '';
  const banner = record ? {
    caption,
    points: points(record.points),
    line: say(t('spPoints'), `W-L-H ${record.w}-${record.l}-${record.h}`),
    spoken: `${caption}: ${points(record.points)} ${t('spPoints')}, ${wlhSpoken(record, t)}`,
  } : null;

  const core = mcShelves(tn, viewer, now) as CoreShelf[];
  // Every group on every shelf: one alone is all the tab has.
  const alone = core.reduce((n, shelf) => n + shelf.chunks.length, 0) === 1;
  const shelves = core.map((shelf): MatchShelf => {
    let hidden = 0;
    const chunks = shelf.chunks.map((chunk, i): MatchChunk => {
      const cards = mineFirst(chunk.matches);
      const shown = shelf.state === 'UPCOMING' ? cards.slice(0, SOON_SHOWN) : cards;
      hidden += cards.length - shown.length;
      // In a cup laid out by session, the matches that name none — or one that is no longer there — say so.
      const label = !chunk.split ? '' : chunk.session ? sessionLabel(chunk.session, c) : t('mpUngrouped');
      const fold = chunk.folded && !alone && chunk.totals ? scoreLine(shorts, chunk.totals) : null;
      return {
        key: `${shelf.state}:${i}:${chunk.sid}`,
        label: (fold ? label : say(label, text(chunk.session?.startTime))) || null,
        fold,
        matches: shown.map(card => rowOf(card, c)),
      };
    });
    // One session, standing open: the head says which, and the group has no line of its own.
    const side = chunks.length === 1 && !chunks[0].fold ? chunks[0].label : null;
    if (side !== null) chunks[0].label = null;
    return {
      state: shelf.state,
      mark: t(MARK_KEY[shelf.state]),
      count: matchesN(shelf.count, t),
      side,
      chunks,
      rest: hidden > 0 ? say(t(hidden === 1 ? 'mpMatchRestOne' : 'mpMatchesRest', { n: hidden }), t('spSchedule')) : null,
    };
  });

  const summary = mcSummary(tn) as {
    rows: { session: Session | null; a: number; b: number }[];
    playoff: { winner: Side | null; leader: Side | null; status: string } | null;
  } | null;
  const sessions = summary ? {
    columns: shorts,
    rows: summary.rows.map((row, i) => ({
      key: String(i),
      label: row.session ? sessionLabel(row.session, c) : t('mpUngrouped'),
      a: points(row.a),
      b: points(row.b),
      ahead: row.a > row.b ? 'a' as const : row.b > row.a ? 'b' as const : null,
      // Every decided match pays a point, whole or in halves.
      played: row.a + row.b > 0,
    })),
    playoff: !summary.playoff ? null
      : summary.playoff.leader ? `${shorts[summary.playoff.leader]} ${summary.playoff.status}` : summary.playoff.status,
  } : null;

  // A team's colour, as the head's scoreboard wears it: the mark beside its name over its players' records.
  const colorOf = (k: Side) => String(teamColorOf(tn.mp, k));
  const records = mcStats(tn) as {
    teams: { team: Side; rows: CoreRecord[] }[];
    pairs: { team: Side; names: string[]; played: number; w: number; l: number; h: number }[];
  } | null;
  const stats = records ? {
    // A team none of whose players has a decided match yet has no table.
    teams: records.teams.filter(team => team.rows.length > 0)
      .map(team => ({ key: team.team, title: shorts[team.team], color: colorOf(team.team), rows: team.rows.map(r => recordLine(r, c)) })),
    pairs: records.pairs.map((p, i) => {
      const names = p.names.join(' / ');
      return {
        key: `${i}:${names}`,
        team: p.team,
        color: colorOf(p.team),
        names,
        played: String(p.played),
        wlh: `${p.w}-${p.l}-${p.h}`,
        spoken: [names, shorts[p.team], matchesN(p.played, t), wlhSpoken(p, t)].filter(Boolean).join(', '),
      };
    }),
  } : null;

  return {
    kind,
    banner,
    door: doorOf(tn, viewer, now, t),
    shelves,
    sessions,
    stats,
    standings: (mcStandings(tn) as CoreRecord[]).map(r => recordLine(r, c)),
  };
}

// ---- The cups that are over ----

export type PastCup = {
  key: string;
  /** The cup's own page in the app; false for a record whose id could lead anywhere else. */
  opens: boolean;
  id: string;
  /** «M Cup 2025»; the year after a name that does not say it: «Намрын цом · 2024». */
  title: string;
  a: { short: string; points: string; won: boolean };
  b: { short: string; points: string; won: boolean };
  spoken: string;
};

/**
 * «Өмнөх тэмцээнүүд»: the cups that are over, other than the one on the
 * page, the latest first (V1: historyHTML) — each with its score, and the
 * side that took it marked. A cup that a playoff settled marks its winner on
 * level points, which V1's list does not.
 */
export function cupHistory(all: Tournament[], currentId: string, { t }: Words): PastCup[] {
  const list = mcHistory(all, currentId) as {
    id: unknown; name: string; year: string; a: { short: unknown; points: number }; b: { short: unknown; points: number }; winner: Side | null;
  }[];
  return list.map((cup, i) => {
    const side = (k: Side) => ({ short: String(cup[k].short), points: points(cup[k].points), won: cup.winner === k });
    const a = side('a');
    const b = side('b');
    const name = text(cup.name) || '—';
    const title = say(name, cup.year && !name.includes(cup.year) && cup.year);
    return {
      key: `${i}:${String(cup.id)}`,
      opens: tournamentId(cup.id) !== null,
      id: String(cup.id),
      title,
      a,
      b,
      spoken: [title, `${a.short} ${a.points} – ${b.points} ${b.short}`, cup.winner && `${t('tnWinner')} ${cup.winner === 'a' ? a.short : b.short}`]
        .filter(Boolean).join(', '),
    };
  });
}

// ---- The draw ----

export type DrawBlock = {
  key: string;
  /** «1 дэх өдөр — FOUR-BALL»; «Session-гүй» for the matches that name none; null where the draw has no sessions at all. */
  title: string | null;
  /** The session's day and the time it starts: «5-р сарын 15 · 13:00»; the playoff's holes after them: «… · 1, 8, 9-р нүх». */
  when: string | null;
  /** Every match in it is decided. */
  finished: boolean;
  /** «6 матч» */
  count: string;
  /** A session with every match decided stands behind its score until the member opens it: «ALTAI 3.5 – 2.5 WELLCOM». */
  fold: string | null;
  matches: MatchRow[];
};

export type MatchSchedule = { blocks: DrawBlock[]; door: MatchDoor | null };

/**
 * The «Хуваарь» tab of a match-play tournament (V1: mpScheduleTabHTML): the
 * sessions in the draw's order, each with its matches by tee time, the ones
 * with every match decided last. A row is the Match Center's row, in the
 * draw's own order — the member's own match is marked where it stands.
 *
 * As on the Match Center, a session that is all the tab has is not folded.
 */
export function matchSchedule(tn: Tournament, { viewer, now = Date.now(), t, lang = 'mn' }: Words & { viewer: PageViewer; now?: number }): MatchSchedule {
  const c = ctxOf(tn, viewer, { t, lang });
  const core = mcSchedule(tn, viewer, now) as CoreBlock[];
  const bySession = core.some(block => block.session);
  return {
    blocks: core.map((block, i): DrawBlock => ({
      key: `${i}:${text(block.session?.id) || 'none'}`,
      title: block.session ? sessionLabel(block.session, c) || null : bySession ? t('mpUngrouped') : null,
      when: say(dayRange(block.date || undefined, undefined, lang), text(block.session?.startTime), playoffHoles(block.session, t)) || null,
      finished: block.finished,
      count: matchesN(block.matches.length, t),
      fold: block.folded && core.length > 1 && block.totals ? scoreLine(c.shorts, block.totals) : null,
      matches: block.matches.map(card => rowOf(card, c)),
    })),
    door: doorOf(tn, viewer, now, t),
  };
}

// ---- One match's page ----

export type HoleCell = {
  key: string;
  /** The hole of the course it is played on; «+1» for one past the match's own holes. */
  no: string;
  /** The side that took it, by its letter; «–» for a halved hole; '' for one not played, or not counted. */
  mark: string;
  won: Side | 'h' | null;
  /** The hole the match is on. */
  current: boolean;
};

/** The two sides of a match and, between them, how it stands: what a match's own page draws, and its score entry (11). */
export type MatchScore = {
  /** A cup's two teams, over their players, by the name a scoreboard has room for. null in a draw of singles. */
  teams: Record<Side, string> | null;
  a: RowSide;
  b: RowSide;
  /** Over the standing: the team that is up, in a cup; «Tee time» before the off. */
  over: string | null;
  /** «2 UP», «AS», «4 & 3», «ТЭНЦСЭН»; the tee time before the off, «–» with none. */
  main: string;
  /** Under it: «THRU 11», «Sudden death». */
  under: string | null;
  /** In a draw of singles, the side that is up or took it. */
  pointer: Side | null;
  /** The two sides and the standing, as a screen reader says them. */
  spoken: string;
};

export type MatchPage = MatchScore & {
  tournamentId: string;
  /** «11-р матч», «Playoff» */
  title: string;
  /** The tournament's name. */
  name: string;
  state: MatchState;
  /** «Шууд», «Түр зогссон», «Удахгүй», «Дууссан» */
  mark: string;
  mine: boolean;
  /** «1 дэх өдөр — FOUR-BALL · 5-р сарын 15 · 13:30»; the playoff's holes after them: «… · 1, 8, 9-р нүх». */
  line: string;
  /** Where its holes are entered (11), for whoever may. `opens`: it waits for the tee time. */
  enter: MatchDoor | null;
  /** The holes in rows of nine, once one is played. */
  holes: HoleCell[][];
  /** «A = ALTAI · W = WELLCOM · – = ТЭНЦСЭН» */
  legend: string | null;
  /** The holes as a screen reader says them. */
  holesSpoken: string;
};

/**
 * The letters a hole is marked with: each team's first, as the design draws
 * them («A», «W») — and «A» and «B» where the two would be the same letter,
 * and in a draw of singles, which has no teams.
 */
export function lettersOf(c: Ctx): Record<Side, string> {
  const first = (s: string) => (Array.from(s.trim())[0] || '').toUpperCase();
  const a = first(c.shorts.a);
  const b = first(c.shorts.b);
  return c.cup && a && b && a !== b ? { a, b } : { a: 'A', b: 'B' };
}

/** A side by the name a hole's result goes by: a cup's team, by the name a scoreboard has room for; in a draw of singles its player; the side's letter where it has nobody. */
export const sideName = (card: Card, k: Side, c: Ctx): string => (c.cup ? c.shorts[k] : card.sides[k].map(p => p.name).join(' / ') || lettersOf(c)[k]);

/** «A = ALTAI · W = WELLCOM · – = ТЭНЦСЭН»: what the marks on a match's holes mean. */
export function legendOf(card: Card, c: Ctx): string {
  const letters = lettersOf(c);
  return `${letters.a} = ${sideName(card, 'a', c)} · ${letters.b} = ${sideName(card, 'b', c)} · – = ${c.t('mpHalved').toUpperCase()}`;
}

/** The two sides of a match and how it stands (MatchScore). */
export function scoreOf(card: Card, c: Ctx): MatchScore {
  const { t } = c;
  const started = card.thru > 0;
  const side = card.finished ? card.winner : card.leader;
  const note = noteOf(card, t);
  return {
    teams: c.cup ? c.shorts : null,
    a: sideOf(card, 'a', c),
    b: sideOf(card, 'b', c),
    over: card.finished || started ? (c.cup && side ? c.shorts[side] : null) : card.teeTime ? t('mpTee') : null,
    main: card.finished ? (card.winner ? card.status : t('mpHalved').toUpperCase()) : started ? card.status : card.teeTime || '–',
    under: say(started && !card.finished && t('tnThruN', { n: card.thru }), note) || null,
    pointer: !c.cup && (card.finished || started) ? side : null,
    spoken: [`${namesOf(card, 'a') || '—'} – ${namesOf(card, 'b') || '—'}`, standingSpoken(card, c), note, strokesSpoken(card, t)]
      .filter(Boolean).join(', '),
  };
}

/**
 * A match's own page: the two sides, how it stands, and its holes (V1 opens
 * the same from a card: detailHTML). null for a key the tournament has no
 * match under, and for a tournament that is not match play.
 *
 * What is this screen's own, where V1's card differs:
 *   - the holes are marked with the two teams' own letters; V1 writes «A»
 *     and «W» whatever the teams are called;
 *   - the holes stand in rows of nine, the side that took one marked by its
 *     cell as 11 draws it — the first side's dark, the second's pale, and the
 *     same two marks beside the sides' names — not by the team's colour,
 *     which an organiser is free to choose and white letters may not be read
 *     on;
 *   - a match still to tee off shows its tee time and no holes;
 *   - the playoff is headed «Playoff»; V1's card says «Match №1».
 */
export function matchPage(tn: Tournament, { viewer, matchId, now = Date.now(), t, lang = 'mn' }: Words & { viewer: PageViewer; matchId: string; now?: number }): MatchPage | null {
  const id = tournamentId(tn.id);
  const card = id ? mcMatch(tn, matchId, viewer, now) as (Card & { timeline: Hole[] }) | null : null;
  if (!id || !card) return null;
  const c = ctxOf(tn, viewer, { t, lang });
  const started = card.thru > 0;
  const day = Number(card.session?.day);
  const date = Number.isInteger(day) && day > 0 ? sessionDate(tn.startDate, day) as string : '';
  const route = card.canScore ? matchScoreRoute(id, card.id) : null;
  const letters = lettersOf(c);
  const playing = card.state === 'LIVE' || card.state === 'SUSPENDED';
  const who = (k: Side) => sideName(card, k, c);
  const cells = !started ? [] : card.timeline.map((hole): HoleCell => ({
    key: String(hole.hole),
    no: `${hole.extra ? '+' : ''}${hole.no}`,
    mark: hole.result === 'a' || hole.result === 'b' ? letters[hole.result] : hole.result === 'h' ? '–' : '',
    won: hole.result,
    current: playing && hole.hole === card.thru + 1,
  }));
  const rows: HoleCell[][] = [];
  for (let i = 0; i < cells.length; i += 9) rows.push(cells.slice(i, i + 9));
  return {
    tournamentId: id,
    title: titleOf(card, t),
    name: text(tn.name) || '—',
    state: card.state,
    mark: t(MARK_KEY[card.state]),
    mine: card.mine,
    line: say(
      sessionLabel(card.session, c) || formatName(card.format, t), dayRange(date || undefined, undefined, lang), card.teeTime,
      playoffHoles(card.session, t),
    ),
    ...scoreOf(card, c),
    enter: route ? { route, opens: card.opens ? t('mpScoreOpens', { time: card.opens }) : null } : null,
    holes: rows,
    legend: cells.some(cell => cell.won) ? legendOf(card, c) : null,
    holesSpoken: card.timeline.filter(hole => hole.result)
      .map(hole => `${hole.extra ? '+' : ''}${hole.no} ${hole.result === 'h' ? t('mpHalved') : who(hole.result as Side)}`).join(', '),
  };
}
