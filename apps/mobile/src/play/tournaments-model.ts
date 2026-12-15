// What the «Тэмцээн» half of the «Тоглох» tab (03b) shows, worked out from
// the data alone so it can be tested without a phone. Which tournaments are
// on the course, still to come and over, who leads one and who won it, a
// cup's score and the member's own place are V1's rules, shared through
// @ubgolf/core/tournament-list; this file turns a tournament into the row
// the screen draws, and folds the ones that are over by year.
import { tnScoring } from '@ubgolf/core/strokeplay';
import {
  formatPoints, isMine, scoreText, scoreTone, tnCup, tnDayMs, tnMine, tnPlayerCount, tnResult, tnRound, tnRounds, tnShelves,
} from '@ubgolf/core/tournament-list';
import { userNameKeys } from '@ubgolf/core/tournament-sheet';
import type { Tournament } from '../data/tournaments.ts';
import { dayRange, nthDay, type Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';

/** The member looking at the list: their id, and the spellings of their name a sheet-era line is matched by. */
export type Viewer = { id: string; firstName?: string; lastName?: string; fullName?: string; name?: string } | null | undefined;

export type State = 'live' | 'upcoming' | 'final';
/** The mark at a row's corner: «ШУУД», «БҮРТГЭЛ НЭЭЛТТЭЙ», «УДАХГҮЙ», «АЛБАН ЁСНЫ ДҮН». */
export type Mark = 'live' | 'open' | 'soon' | 'final';
/** How a total reads: under par is the red one. */
export type Tone = 'under' | 'even' | 'over' | 'none';

/** Who leads a board, or who won it; in a tournament run in divisions, one line for each. */
export type BoardLine = {
  kind: 'board';
  caption: string;                              // «Тэргүүлж байна», «Ялагч»
  division: string | null;                      // «Эр», «Эм»
  names: { text: string; mine: boolean }[];     // one, or two who are level; `mine`: the member's own line, or their team's
  tied: string | null;                          // more than two level: «3 тоглогч тэнцсэн», and no names
  score: string;                                // «−6», «E», «75 оноо»
  tone: Tone;
};
/** A cup's two teams: «ALTAI 3.5 – 2.5 WELLCOM». */
export type CupLine = {
  kind: 'cup';
  caption: string;                              // «Тэргүүлж байна», «Ялагч», or «Тэнцүү» with nobody ahead
  a: { name: string; points: string; behind: boolean };
  b: { name: string; points: string; behind: boolean };
  note: string | null;                          // level on points and settled by a playoff: «WELLCOM playoff-оор ялав»
};
/** The member's own place on a board that is being played: «ТА T5 Б. Тэмүүлэн −1 THRU 12». */
export type MineLine = { pos: string; name: string; score: string; tone: Tone; thru: string | null };

export type TournamentRow = {
  id: string;
  /**
   * The row leads to the tournament's own page in the app — a board's (06) or
   * a match-play tournament's Match Center (06b). false for a record whose id
   * could lead anywhere else: there is nothing to open one by.
   */
  opens: boolean;
  name: string;
  mark: Mark;
  /** «2-р тойрог · Sky Resort Golf Club · 42 тоглогч», «6-р сарын 12–13 · Chinggis Khaan Golf Course» */
  line: string;
  results: (BoardLine | CupLine)[];
  mine: MineLine | null;
};
/**
 * A year of what is over. `year` null: the records with no day, which come
 * after the rest. `rows` null: the year is folded away — it is counted, and
 * its rows are not worked out until it is opened.
 */
export type PastYear = { year: string | null; count: number; rows: TournamentRow[] | null };
export type TournamentFeed = {
  live: TournamentRow[];
  upcoming: TournamentRow[];
  /** What is over, by the year of its last day, the latest year first. */
  past: PastYear[];
  pastCount: number;
};

type Ctx = {
  viewer: Viewer; now?: number; t: T; lang?: Lang;
  /**
   * Which years of what is over are open — asked with the year and its place
   * in the list, the latest being 0. Left out, every year is.
   */
  opened?: (year: string | null, index: number) => boolean;
};

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

// What can be a tournament's id: V1 makes 'tn_<ms>_<four letters>'. Nothing
// that could address another page of the site, and no word every object
// answers to — the check the notices make before they open one.
const SAFE_ID = /^[A-Za-z0-9_-]{1,80}$/;

/** An id a tournament can be opened by, as it stands in an address; null for anything else. */
export function tournamentId(id: unknown): string | null {
  const safe = text(id);
  return SAFE_ID.test(safe) && !(safe in Object.prototype) ? safe : null;
}

/** A tournament's page on V1's site: «/tournament/{id}». */
export function tournamentPath(id: unknown): string | null {
  const safe = tournamentId(id);
  return safe ? `/tournament/${safe}` : null;
}

// A player's, a team's, a flight's or a match's key, as it may stand in an
// address of V1's: a member's id, a guest's «p_…», a team's «a+b», a flight's
// «g_1_2», a match's «m_…». V1 cuts the address at every slash and reads the
// pieces as they come, so nothing but these letters goes into one.
const PART = /^[A-Za-z0-9_+-]{1,200}$/;

/** A key that can stand in an address of V1's, as it is; null for anything else. */
export const addressPart = (v: unknown): string | null => (typeof v === 'string' && PART.test(v) ? v : null);

const hasNumber = (v: unknown) => v !== null && v !== undefined && v !== '' && !isNaN(Number(v));

// A total as a row writes it. Against par it is golf's own writing («−6»,
// «E», «+3»); Stableford points carry their word, since a bare «75» beside a
// name reads as a round of 75 strokes.
const scoreOf = (total: unknown, points: boolean, t: T): string =>
  (points && hasNumber(total) ? t('tnPointsN', { n: Number(total) }) : scoreText(total, points));

const playersOf = (n: number, t: T) => (n > 0 ? t(n === 1 ? 'tnPlayerOne' : 'tnPlayersN', { n }) : '');

/**
 * The line under a tournament's name.
 *   being played, a board: the round (where there is more than one), the course, the field;
 *   being played, match play: the day, the matches that are out — the course when none is — and the field;
 *   to come, or over: its days, the course, the field.
 * Whatever the record does not say is left out, and the field is counted in people.
 */
export function rowLine(tn: Tournament, state: State, t: T, lang: Lang = 'mn'): string {
  const venue = text(tn.venue);
  const field = playersOf(tnPlayerCount(tn), t);
  const say = (...parts: string[]) => parts.filter(Boolean).join(' · ');
  if (state !== 'live') return say(dayRange(tn.startDate, tn.endDate, lang), venue, field);
  const cup = tnCup(tn) as { liveCount: number; session: { day?: unknown; playoff?: unknown } | null } | null;
  if (cup) {
    const day = Number(cup.session?.day);
    const when = cup.session?.playoff ? t('mpPlayoff') : day > 0 ? nthDay(day, lang) : '';
    const out = cup.liveCount > 0 ? t(cup.liveCount === 1 ? 'tnMatchLiveOne' : 'tnMatchesLive', { n: cup.liveCount }) : venue;
    return say(when, out, field);
  }
  return say(tnRounds(tn) > 1 ? t('tnRoundN', { n: tnRound(tn) }) : '', venue, field);
}

type Entry = { name?: unknown; total?: unknown; thru?: unknown; posLabel?: unknown; rank?: number; memberIds?: unknown };
type Side = { name: unknown; points: number };
/** What a tournament's row is about, as the shared rule reads it (tournament-list.js: tnResult). */
export type Result =
  | { kind: 'cup'; a: Side; b: Side; ahead: 'a' | 'b' | null }
  | { kind: 'board'; points: boolean; segments: { division: string | null; won: Entry[]; total: unknown }[] };

/**
 * Who leads, or who won: nothing for a tournament still to come, a draw of
 * singles or a field nobody has a score in.
 *
 * One or two in front are named, the member's own name marked; more than two
 * are counted («3 тоглогч тэнцсэн», teams as teams). A cup with nobody ahead
 * says «Тэнцүү» in place of «Тэргүүлж байна» or «Ялагч», and one that a
 * playoff settled says who took it, for its points stay level.
 */
export function rowResults(tn: Tournament, state: State, viewer: Viewer, t: T, keys: string[] = userNameKeys(viewer)): (BoardLine | CupLine)[] {
  return resultLines(tnResult(tn, state) as Result | null, state, viewer, t, keys);
}

/**
 * The same lines from a reading that is already made: a tournament's row
 * (rowResults), and a season's champions, which the statistics read once for
 * a whole season (src/ranking/season-model.ts). `keys`: the spellings of the
 * member's name a line with no id is matched by.
 */
export function resultLines(r: Result | null, state: State, viewer: { id: string } | null | undefined, t: T, keys: string[]): (BoardLine | CupLine)[] {
  if (!r) return [];
  const lead = t(state === 'final' ? 'tnWinner' : 'tnLeading');
  if (r.kind === 'cup') {
    const side = (k: 'a' | 'b') => ({ name: text(r[k].name), points: formatPoints(r[k].points), behind: !!r.ahead && r.ahead !== k });
    return [{
      kind: 'cup',
      caption: r.ahead ? lead : t('tnLevel'),
      a: side('a'),
      b: side('b'),
      note: r.ahead && r.a.points === r.b.points ? `${text(r[r.ahead].name)} ${t('mpPlayoffWon')}` : null,
    }];
  }
  return r.segments.map((seg) => {
    const named = seg.won.length <= 2;
    const teams = seg.won.some(e => Array.isArray(e.memberIds));
    return {
      kind: 'board',
      caption: lead,
      division: seg.division === 'female' ? t('tnDivShortFemale') : seg.division === 'male' ? t('tnDivShortMale') : null,
      names: named ? seg.won.map(e => ({ text: text(e.name), mine: isMine(e, viewer, keys) })) : [],
      tied: named ? null : t(teams ? 'tnTiedTeams' : 'tnTiedPlayers', { n: seg.won.length }),
      score: scoreOf(seg.total, r.points, t),
      tone: scoreTone(seg.total, r.points) as Tone,
    };
  });
}

/**
 * The member's own place, on a board that is being played: where they
 * stand, their total and how far round they are («THRU 12», «F» once the
 * round is in). null when they are not in the field or have nothing against
 * their name yet — and when the line above already names them in front, so
 * that nobody is shown twice (V1's home strip does the same).
 *
 * A line with no place (withdrawn, disqualified, cut) says so where the
 * place would be, and not how far round it got.
 */
export function rowMine(tn: Tournament, state: State, viewer: Viewer, results: (BoardLine | CupLine)[], t: T): MineLine | null {
  if (state !== 'live' || !viewer?.id) return null;
  if (results.some(r => r.kind === 'board' && r.names.some(n => n.mine))) return null;
  const e = tnMine(tn, viewer) as Entry | null;
  if (!e) return null;
  const pos = text(e.posLabel);
  if (!pos || pos === '–') return null;
  const points = tnScoring(tn) === 'stableford';
  const thru = String(e.thru ?? '');
  const placed = Number.isFinite(e.rank);
  return {
    pos,
    name: text(e.name),
    score: scoreOf(e.total, points, t),
    tone: scoreTone(e.total, points) as Tone,
    thru: !placed ? null : thru === 'F' ? 'F' : /^\d+$/.test(thru) ? t('tnThruN', { n: thru }) : null,
  };
}

export function tournamentRow(tn: Tournament, state: State, { viewer, t, lang = 'mn' }: Ctx, keys: string[] = userNameKeys(viewer)): TournamentRow {
  const results = rowResults(tn, state, viewer, t, keys);
  return {
    id: tn.id,
    opens: tournamentId(tn.id) !== null,
    name: text(tn.name) || '—',
    mark: state === 'live' ? 'live' : state === 'final' ? 'final' : tn.registerOpen ? 'open' : 'soon',
    line: rowLine(tn, state, t, lang),
    results,
    mine: rowMine(tn, state, viewer, results, t),
  };
}

// The year a tournament that is over is filed under: that of its last day,
// read as the list's own order reads it, so a year's rows stand together.
function yearOf(tn: Tournament): string | null {
  const ms = tnDayMs(tn.endDate || tn.startDate) as number | null;
  return ms === null ? null : String(new Date(ms).getFullYear());
}

/**
 * The list as the screen draws it: what is being played, what is to come —
 * the soonest first in both — and what is over, the latest first, folded by
 * year.
 *
 * A row is a board ranked, and the list is made again each time the
 * database tells of a stroke anywhere. So a year that is folded away is only
 * counted: what the list costs to make stays with what is on the screen, and
 * does not grow with every year the club has played.
 */
export function tournamentFeed(all: Tournament[], ctx: Ctx): TournamentFeed {
  const shelves = tnShelves(all, ctx.now ?? Date.now()) as { live: Tournament[]; upcoming: Tournament[]; past: Tournament[] };
  const keys: string[] = userNameKeys(ctx.viewer);
  // What is over stands the latest first, so a year's tournaments stand together.
  const years: { year: string | null; over: Tournament[] }[] = [];
  for (const tn of shelves.past) {
    const year = yearOf(tn);
    const last = years.at(-1);
    if (last && last.year === year) last.over.push(tn);
    else years.push({ year, over: [tn] });
  }
  return {
    live: shelves.live.map(tn => tournamentRow(tn, 'live', ctx, keys)),
    upcoming: shelves.upcoming.map(tn => tournamentRow(tn, 'upcoming', ctx, keys)),
    past: years.map(({ year, over }, i) => ({
      year,
      count: over.length,
      rows: !ctx.opened || ctx.opened(year, i) ? over.map(tn => tournamentRow(tn, 'final', ctx, keys)) : null,
    })),
    pastCount: shelves.past.length,
  };
}
