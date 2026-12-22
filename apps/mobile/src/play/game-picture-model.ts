// A casual game's result as a picture to share (12 · «Хуваалцах»): what
// stands on it, worked out from the data alone so that it can be tested
// without a phone. It is the picture a tournament's results are shared as
// (results-picture-model.ts) — the same head and foot, the same boards, the
// same measures, drawn by results-picture.tsx — with one body of its own, a
// game's matches.
//
// What is on it is V1's choice (src/game-share.js, gameResultModel: the feed
// card of a game's result board), and it is of the whole game, every flight,
// as V1's is — not of the flight the card has on the screen:
//   - stroke play: one board of everyone with a hole in, in the order score
//     entry's own line stands by (src/score/score-model.ts): net to par when
//     everyone on it plays off a handicap, else gross to par, and by strokes
//     where the app holds no card for the course. In the club's 9/9 each
//     nine is a contest of its own: who took each is said under the leader;
//   - Stableford: one board of everyone, by points;
//   - skins: a board a flight — the skins are a flight's own — two side by
//     side at the most, each under its flight's number, and a line that
//     counts the flights after them;
//   - match play, Four-Ball, scramble and foursomes: every flight's matches,
//     a row each — a team's two players one under the other — as many as fit,
//     and a line that counts the rest.
//
// What is this picture's own, beside what results-picture-model.ts says of a
// tournament's:
//   - the handicap a player plays off is ONLY the one entered for the game
//     (game.hcp): V2 works out none (docs/handicap-terms.md). V1 takes one
//     from the member's index where none was entered;
//   - a name is the one the card gives the player (src/play/names.ts); V1
//     writes a member's nickname on a board;
//   - the head says whether the figures are net or gross; V1's does not;
//   - a card still out says how far it has got, «12/18», where a finished
//     one says its strokes;
//   - a nine of the 9/9 has a winner only once somebody has finished it off
//     a handicap, as on the card's own reports; V1 names whoever stands best
//     part of the way round;
//   - a flight where nobody has taken a skin has no board, and what still
//     rides is said under a board's lines;
//   - whoever has nobody to play is not on it (V1's the same).
//
// There is nothing to share — null, and the button shares the words and the
// link, as it did before there was a picture — until something counts: a
// hole in stroke play, a hole on a course whose pars are known in
// Stableford, a skin taken, a match begun.
import { fmtToPar, gameScoreLine, groupsOf, isCompMode } from '@ubgolf/core/game-card';
import { FORMAT_LABEL_KEY, gameFormat, skinsResult, stablefordResult } from '@ubgolf/core/game-formats';
import { isGameLive, isGamePast } from '@ubgolf/core/game-time';
import { isKey } from '@ubgolf/core/matchplay';
import { strokeReports } from '@ubgolf/core/scorecard';
import { gameHoleCount } from '@ubgolf/core/strokes';
import { scoreText, scoreTone } from '@ubgolf/core/tournament-list';
import type { Game } from '../data/games.ts';
import { dayRange, shortDay, type Lang } from '../i18n/dates.ts';
import type { Key } from '../i18n/index.ts';
import { gameHcps, settlements, sidePlayers } from '../score/format-model.ts';
import type { T } from './list-model.ts';
import { columnNames, type Named } from './names.ts';
import { lettersWidth } from './picture-letters.ts';
import {
  PICTURE, bodyRoom, fit, leaderLineRoom, matchRow, matchesHeight,
  type PictureBoard, type PictureBody, type PictureChampion, type PictureFlight, type PictureMatch, type PictureSide, type ResultsPicture,
} from './results-picture-model.ts';
import { parOfHoles, scorecardPath } from './scorecard-model.ts';
import type { Cell } from './tournament-model.ts';
import type { Tone } from './tournaments-model.ts';

type Ctx = {
  /** The members whose names the card writes, by id: a player with none goes by the name the game carries. */
  members?: Record<string, Named>;
  now?: number;
  t: T;
  lang?: Lang;
};
type Player = { id: string; name?: string };
type Flight = { n: number; players: Player[] };
type NameOf = (id: string) => string;
/** A player's line as @ubgolf/core/game-card reads it. */
type ScoreLine = { total: number; thru: number; toPar: number | null; net: number | null; netToPar: number | null };
/** A player's line in a nine's contest, as @ubgolf/core/scorecard ranks it. */
type NineEntry = { player: { id: string }; thru: number; len: number; hcp: number | null; toPar: number | null; net: number | null };
/** What a format puts between the head and the foot, and the word the head says of its figures: «Нет», «Гросс», or none. */
type Made = { body: PictureBody; by: string | null };

const DASH = '—';
const HASHTAG = '#UBGolf';
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
/** A figure worked out off a handicap that is no whole number, to a tenth: what a line shows is what it is ranked by. */
const tidy = (v: number) => Math.round(v * 10) / 10;
const toParCell = (v: number): Cell => ({ text: scoreText(v) as string, tone: scoreTone(v) as Tone });
const countCell = (v: number): Cell => ({ text: scoreText(v, true) as string, tone: scoreTone(v, true) as Tone });
/** The handicap entered for the game: the only one V2 plays off. */
const hcpOf = (game: Game, id: string): number | null => {
  const h = game.hcp?.[id];
  return typeof h === 'number' && Number.isFinite(h) ? h : null;
};

// ---- A board ----

/** A line of a board before it has its place: what it is ranked by — the lower the better — and what it shows. */
type Entry = { id: string; name: string; by: number; total: Cell; strokes: string | null; under: string | null };
type Measures = { champion: number; line: number; more: number };
const WIDE: Measures = { champion: PICTURE.champion, line: PICTURE.line, more: PICTURE.more };
const NARROW: Measures = { champion: PICTURE.championNarrow, line: PICTURE.lineNarrow, more: PICTURE.moreNarrow };

/**
 * A board of the picture from its lines: who leads — one, or two who are
 * level, named in the panel; more than two, counted in it — then the lines
 * after those the panel names, as many as the room has, and under them how
 * many it has not, with the board's note. Level lines share the better place
 * and say so, «T2»; among them the game's own order stands.
 */
function boardOf(key: string, entries: Entry[], { caption, sub, note, room, m, t }: {
  caption: string; sub: string | null; note: string | null; room: number; m: Measures; t: T;
}): PictureBoard {
  const ranked = entries.map((e, i) => ({ e, i })).sort((x, y) => x.e.by - y.e.by || x.i - y.i).map(x => x.e);
  const place: number[] = [];
  ranked.forEach((e, i) => { place.push(i > 0 && e.by === ranked[i - 1].by ? place[i - 1] : i + 1); });
  const level = new Map<number, number>();
  for (const p of place) level.set(p, (level.get(p) ?? 0) + 1);
  const lead = ranked.filter((_, i) => place[i] === 1);
  const first = lead[0];
  const named = lead.length <= 2;
  const champion: PictureChampion = {
    caption,
    names: named ? lead.map(e => e.name) : [],
    tied: named ? null : t('tnTiedPlayers', { n: lead.length }),
    members: null,
    rounds: sub,
    total: first.total,
    // What stands under the figure is true of everyone the panel is of, or is not said.
    under: lead.every(e => e.under === first.under) ? first.under : null,
  };
  // Those the panel names are not said again under it.
  const from = named ? lead.length : 0;
  const after = ranked.slice(from);
  const n = fit(after.length, note ? 1 : 0, room - m.champion - PICTURE.gap, m.line, m.more);
  const rest = after.length - n;
  return {
    key,
    champion,
    lines: after.slice(0, n).map((e, i) => {
      const p = place[from + i];
      return { key: e.id, pos: `${(level.get(p) ?? 0) > 1 ? 'T' : ''}${p}`, name: e.name, total: e.total, strokes: e.strokes };
    }),
    more: say(rest > 0 && `+${t(rest === 1 ? 'tnPlayerOne' : 'tnPlayersN', { n: rest })}`, note) || null,
  };
}

// ---- Stroke play ----

/**
 * Who took each nine of the club's 9/9: the lowest net among those who have
 * finished the nine off a handicap, «F9: Бат −2 · B9: Дорж −1» — against the
 * nine's par where the course's card is known, the net strokes where it is
 * not. More than two who are level are counted. Two are named, while the
 * line has room for it: cut short it would lose its end, the back nine's
 * figure, so where it would not fit, two who are level are counted too — the
 * two whose names take the more room first, and both only if it must be.
 * (Where even that is too long — two names of great length — the line is
 * the shortest it can be, and is cut as any line is.) null until a nine is
 * finished.
 */
function nines(game: Game, everyone: Player[], nameOf: NameOf, room: number, t: T): string | null {
  const contests = strokeReports(game, everyone, (p: Player) => hcpOf(game, p.id)) as { key: string; rows: NineEntry[] }[];
  type Nine = { label: string; who: string; counted: string | null; figure: string };
  const nine = (key: 'front' | 'back', label: string): Nine | null => {
    const done = (contests.find(c => c.key === key)?.rows ?? []).filter(e => e.thru === e.len && e.net !== null);
    if (!done.length) return null;
    const best = done.reduce((low, e) => Math.min(low, e.net as number), Infinity);
    const lead = done.filter(e => e.net === best);
    const count = t('tnTiedPlayers', { n: lead.length });
    const { toPar, hcp } = lead[0];
    return {
      label,
      who: lead.length > 2 ? count : lead.map(e => nameOf(String(e.player.id))).join(', '),
      counted: lead.length === 2 ? count : null,
      figure: toPar !== null && hcp !== null ? fmtToPar(tidy(toPar - hcp)) as string : String(tidy(best)),
    };
  };
  const taken = [nine('front', 'F9'), nine('back', 'B9')].filter((n): n is Nine => n !== null);
  if (!taken.length) return null;
  const wide = (text: string) => lettersWidth(text, PICTURE.subSize);
  const line = (brief: Nine[]) => say(...taken.map(n => `${n.label}: ${brief.includes(n) && n.counted !== null ? n.counted : n.who} ${n.figure}`));
  // What counting two who are level would save, where it saves anything: the more first.
  const saved = (n: Nine) => (n.counted === null ? 0 : wide(n.who) - wide(n.counted));
  const pairs = taken.filter(n => saved(n) > 0).sort((a, b) => saved(b) - saved(a));
  const ways = [line([]), ...pairs.map((_, i) => line(pairs.slice(0, i + 1)))];
  return ways.find(way => wide(way) <= room) ?? ways[ways.length - 1];
}

function strokeBody(game: Game, everyone: Player[], nameOf: NameOf, room: number, caption: string, t: T): Made | null {
  const holeCount = gameHoleCount(game) as number;
  const rows = everyone
    .map(p => ({ id: p.id, line: gameScoreLine(game, p.id, hcpOf(game, p.id)) as ScoreLine }))
    .filter(r => r.line.thru > 0);
  if (!rows.length) return null;
  const byNet = rows.every(r => r.line.net !== null);
  // What a line is ranked by, and shows: how it stands against par where the course's card is known, the strokes
  // themselves where it is not — one way for the whole board.
  const kind = byNet ? (rows.every(r => r.line.netToPar !== null) ? 'netToPar' : 'net')
    : rows.every(r => r.line.toPar !== null) ? 'toPar' : 'strokes';
  const allIn = rows.every(r => r.line.thru === holeCount);
  const entries = rows.map(({ id, line }): Entry => {
    const done = line.thru === holeCount;
    const far = `${line.thru}/${holeCount}`;
    const by = kind === 'netToPar' ? tidy(line.netToPar as number) : kind === 'net' ? tidy(line.net as number)
      : kind === 'toPar' ? line.toPar as number : line.total;
    return {
      id,
      name: nameOf(id),
      by,
      total: kind === 'netToPar' || kind === 'toPar' ? toParCell(by) : countCell(by),
      // Beside the figure, the strokes it stands on, or how far a card still out has got. Where the figure is the
      // strokes themselves the column says only how far, and is not there once every card is in.
      strokes: kind === 'strokes' ? (allIn ? null : far) : done ? String(line.total) : far,
      under: !done ? t('tnHolesN', { n: far }) : kind === 'strokes' ? t('tnStrokes').toLowerCase() : t('tnStrokesN', { n: line.total }),
    };
  });
  // The leader's total stands beside the line, and its width is the line's room.
  const top = entries.reduce((low, e) => (e.by < low.by ? e : low));
  const sub = byNet && isCompMode(game) ? nines(game, everyone, nameOf, leaderLineRoom(top.total.text), t) : null;
  return {
    body: { kind: 'board', boards: [boardOf('board', entries, { caption, sub, note: null, room, m: WIDE, t })] },
    by: t(byNet ? 'gsNet' : 'gsGrossPlay'),
  };
}

// ---- Stableford ----

function stablefordBody(game: Game, flights: Flight[], nameOf: NameOf, room: number, caption: string, t: T): Made | null {
  const holeCount = gameHoleCount(game) as number;
  const seen = new Set<string>();
  const entries: Entry[] = [];
  let net = 0;
  for (const f of flights) {
    const r = stablefordResult(game, f.players, gameHcps(game, f.players)) as null | {
      parsKnown: boolean; perPlayer: Record<string, { points: number; thru: number; hcp: number | null }>;
    };
    // A course whose pars the app does not hold has no points to give.
    if (!r || !r.parsKnown) continue;
    for (const p of f.players) {
      const e = r.perPlayer[p.id];
      if (!e || !e.thru || seen.has(p.id)) continue;
      seen.add(p.id);
      if (e.hcp !== null) net += 1;
      entries.push({
        id: p.id,
        name: nameOf(p.id),
        by: -e.points,
        total: countCell(e.points),
        strokes: e.thru === holeCount ? String((gameScoreLine(game, p.id, null) as ScoreLine).total) : `${e.thru}/${holeCount}`,
        under: t('spPoints'),
      });
    }
  }
  if (!entries.length) return null;
  return {
    body: { kind: 'board', boards: [boardOf('board', entries, { caption, sub: null, note: null, room, m: WIDE, t })] },
    // A player with no handicap plays for gross points among those who have one: then the head says neither.
    by: net === entries.length ? t('gsNet') : net === 0 ? t('gsGrossPlay') : null,
  };
}

// ---- Skins ----

function skinsBody(game: Game, flights: Flight[], nameOf: NameOf, room: number, caption: string, several: boolean, t: T): Made | null {
  const made: { n: number; net: boolean; note: string | null; entries: Entry[] }[] = [];
  for (const f of flights) {
    const r = skinsResult(game, f.players, gameHcps(game, f.players)) as null | { totals: Record<string, number>; carry: number; net: boolean };
    // A flight where nobody has taken a skin yet has nobody to put first.
    if (!r || !f.players.some(p => r.totals[p.id] > 0)) continue;
    made.push({
      n: f.n,
      net: r.net,
      note: r.carry > 0 ? `${t('gsSkinsCarry')} ${r.carry}` : null,
      entries: f.players.map(p => ({
        id: p.id, name: nameOf(p.id), by: -r.totals[p.id], total: countCell(r.totals[p.id]), strokes: null, under: t('fmtSkins').toLowerCase(),
      })),
    });
  }
  if (!made.length) return null;
  // Two boards stand side by side; a third flight's has no room, and is counted.
  const shown = made.slice(0, 2);
  const left = made.length - shown.length;
  const rest = left > 0 ? `+${t(left === 1 ? 'tnFlightOne' : 'tnFlightsN', { n: left })}` : null;
  const narrow = shown.length > 1;
  return {
    body: {
      kind: 'board',
      boards: shown.map(b => boardOf(`f${b.n}`, b.entries, {
        // Half the picture's width has room for the flight's number alone: the head says whether the game is over.
        caption: narrow ? t('flightN', { n: b.n }) : say(caption, several && t('flightN', { n: b.n })),
        sub: null, note: b.note, room: room - (rest ? PICTURE.rest : 0), m: narrow ? NARROW : WIDE, t,
      })),
      rest,
    },
    by: shown.every(b => b.net) ? t('gsNet') : shown.every(b => !b.net) ? t('gsGrossPlay') : null,
  };
}

// ---- Match play and the team formats ----

function matchesBody(game: Game, flights: Flight[], nameOf: NameOf, room: number, several: boolean, t: T): Made | null {
  const all: PictureFlight[] = [];
  for (const f of flights) {
    const rows = settlements(game, f.players, f.n).matches.filter(m => m.thru > 0).map((m): PictureMatch => {
      const s = m.settled;
      const up = s.finished ? s.winner : s.leader;
      const side = (which: 'a' | 'b'): PictureSide => {
        const ball = m.lines?.[which];
        return {
          names: sidePlayers(m.pair[which]).map(p => nameOf(p.id)),
          up: up === which,
          ball: ball && ball.thru ? `${ball.total}${ball.toPar !== null ? ` (${fmtToPar(ball.toPar)})` : ''}` : null,
        };
      };
      return {
        key: `${f.n}:${m.pair.key}`,
        a: side('a'),
        b: side('b'),
        // The core's own notation, which is not translated («2 UP», «AS», «4 & 3») — but for a match that ended level.
        result: s.finished && !s.winner ? t('mpHalved') : m.status,
        sub: s.finished ? t('mpFinal') : `${t('mpThru')} ${m.thru}${s.dormie ? ` · ${t('mpDormie')}` : ''}`,
        decided: s.finished,
      };
    });
    if (rows.length) all.push({ key: `f${f.n}`, label: several ? t('flightN', { n: f.n }) : null, matches: rows });
  }
  if (!all.length) return null;
  // A team's two players stand one under the other, and their match is taller for it.
  const pairs = all.some(f => f.matches.some(m => m.a.names.length > 1 || m.b.names.length > 1));
  if (matchesHeight(all, true, pairs) <= room) return { body: { kind: 'matches', flights: all, tall: true, pairs, more: null }, by: null };
  if (matchesHeight(all, false, pairs) <= room) return { body: { kind: 'matches', flights: all, tall: false, pairs, more: null }, by: null };
  // Flight after flight while there is room, with room kept for the line that counts the rest. A flight's number
  // does not stand over no match.
  const row = matchRow(false, pairs);
  const shown: PictureFlight[] = [];
  let used = 0;
  for (const f of all) {
    const head = (shown.length ? PICTURE.flightGap : 0) + (f.label ? PICTURE.flight : 0);
    const n = Math.min(f.matches.length, Math.floor((room - PICTURE.more - used - head) / row));
    if (n <= 0) break;
    shown.push({ ...f, matches: f.matches.slice(0, n) });
    used += head + n * row;
    if (n < f.matches.length) break;
  }
  const count = (list: PictureFlight[]) => list.reduce((sum, f) => sum + f.matches.length, 0);
  const rest = count(all) - count(shown);
  return {
    body: { kind: 'matches', flights: shown, tall: false, pairs, more: `+${t(rest === 1 ? 'mpMatchOne' : 'mpMatchesN', { n: rest })}` },
    by: null,
  };
}

// ---- The picture ----

/** The body in words, for one who cannot see it: who leads each board, how each match stands. */
function spokenOf(body: PictureBody): string[] {
  if (body.kind === 'matches') {
    const who = (s: PictureSide) => s.names.join(' + ');
    return body.flights.flatMap(f => [
      f.label,
      ...f.matches.map((m) => {
        const up = m.a.up ? m.a : m.b.up ? m.b : null;
        return `${who(m.a)} – ${who(m.b)}: ${up ? `${who(up)} ${m.result}` : m.result}`;
      }),
    ]).filter((x): x is string => !!x);
  }
  if (body.kind !== 'board') return [];
  return body.boards.flatMap(b => (b.champion
    ? [[b.champion.caption, b.champion.tied, ...b.champion.names, b.champion.total.text, b.champion.under].filter(Boolean).join(', ')]
    : []));
}

/**
 * A casual game's result as the picture draws it, the same whoever shares it
 * and whichever flight the card has on the screen. null where there is
 * nothing to share yet.
 */
export function gamePicture(game: Game, webUrl: string, { members = {}, now = Date.now(), t, lang = 'mn' }: Ctx): ResultsPicture | null {
  // A flight keeps its number in the game even when the one before it is empty. A player is one whose id can be a
  // key, and stands in a flight once.
  const flights: Flight[] = (groupsOf(game) as ({ id?: unknown; name?: string } | null | undefined)[][])
    .map((players, i) => {
      const seen = new Set<string>();
      const list: Player[] = [];
      for (const p of players) {
        if (!isKey(p?.id) || seen.has(p!.id as string)) continue;
        seen.add(p!.id as string);
        list.push({ id: p!.id as string, name: p!.name });
      }
      return { n: i + 1, players: list };
    })
    .filter(f => f.players.length > 0);
  const several = flights.length > 1;
  // Everyone in the game, once: a board of the whole game has one line a player.
  const known = new Set<string>();
  const everyone = flights.flatMap(f => f.players).filter(p => !known.has(p.id) && !!known.add(p.id));
  // One name for a player on the whole picture, told apart across the game — the name the card writes.
  const names = columnNames(everyone.map(p => ({ id: p.id, member: members[p.id], fallback: p.name })));
  const nameOf: NameOf = id => names.get(id) ?? DASH;

  // «Дууссан» as the card and the games list say it: finished by its scorer, or a day past its tee time.
  const past = isGamePast(game, now) as boolean;
  const caption = t(past ? 'tnWinner' : 'tnLeading');
  const room = bodyRoom(false);
  const format = gameFormat(game) as keyof typeof FORMAT_LABEL_KEY;
  const made = format === 'stroke' ? strokeBody(game, everyone, nameOf, room, caption, t)
    : format === 'stableford' ? stablefordBody(game, flights, nameOf, room, caption, t)
      : format === 'skins' ? skinsBody(game, flights, nameOf, room, caption, several, t)
        : matchesBody(game, flights, nameOf, room, several, t);
  if (!made) return null;

  const holeCount = gameHoleCount(game) as number;
  // The par the figures stand against: of the holes played. A course the app holds no card for has the one typed with
  // its rating, which is a whole round's.
  const par = parOfHoles(game) ?? (holeCount === 18 ? Number(game.course?.par) || null : null);
  const name = String(game.location || DASH);
  const bar = say(t('tnResults'), past ? t('tagFinished') : (isGameLive(game, now) as boolean) && t('tagLive'));
  const day = shortDay(game.date, lang);
  return {
    brand: t('appName'),
    bar,
    name,
    where: say(dayRange(game.date, undefined, lang) || day.day, day.weekday, game.time),
    facts: say(t(FORMAT_LABEL_KEY[format] as Key), t('tnHolesN', { n: holeCount }), par ? t('tnParN', { n: par }) : null, made.by),
    logo: null,
    final: past,
    body: made.body,
    sponsorsTitle: '',
    sponsors: [],
    link: `${webUrl}/#${scorecardPath(game.id)}`,
    site: webUrl.replace(/^https?:\/\//, ''),
    hashtags: HASHTAG,
    scan: t('tnPicScan'),
    spoken: [name, bar, ...spokenOf(made.body)].filter(Boolean).join(', '),
  };
}
