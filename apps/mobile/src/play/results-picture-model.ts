// A tournament's results as a picture to share (08 · «Хуваалцах»): what
// stands on it, worked out from the data alone so that it can be tested
// without a phone. The screen's own model (results-model.ts) says who won,
// how every table stands and what a cup's score is; this file chooses what a
// picture of 1080 by 1350 has room for, by the measures the picture is drawn
// by (results-picture.tsx).
//
// On it, from the top: the app's name and how far the results have got; the
// tournament's mark, its name, its days and course, what is played; who won
// each board or leads it, and the lines after them — as many as fit, and a
// line that counts the rest; a cup's two teams and each session's points; a
// draw of singles' leader and its standings; the first sponsors; the QR code
// of the results' page on the web, the hashtags and the site's name.
//
// V1 draws the same on a canvas (src/results-image.js: the feed card). What
// is this picture's own:
//   - nobody's line is marked as the member's own: a picture is for others;
//   - the lines go on after those the panel over them names — the one who
//     leads alone, or the two who are level. More than two level are counted
//     in the panel, and the lines start from the top. V1's lines always start
//     from the top, and say the first again;
//   - a line counts those the picture has no room for, «+12 тоглогч»; V1
//     stops without a word;
//   - two boards side by side leave the strokes out: a name needs the room;
//   - a cup's sessions stand closer together where they would not all fit,
//     and the playoff has no row: what it settled is said under the teams;
//   - four sponsors at the most, one with no mark a phone can draw by name.
// Each is shared as it is, or as a story (STORY): the same picture on a
// phone's whole screen. V1's story is drawn anew, in larger letters and with
// fewer lines; here it is this picture, line for line. V1's other pictures —
// the carousel, a cover photo behind — are not drawn here; they are on V1's
// page.
//
// A casual game's result is the same picture (12 · «Хуваалцах»): what stands
// on it is chosen in game-picture-model.ts, from the parts and by the
// measures here. A game played as matches has a body of its own — its
// matches, a row each — and a game of skins in more flights than the picture
// has boards for says how many it leaves out.
//
// A card of a tournament is the same picture too (07 · «Миний үр дүн»,
// «Хуваалцах»): what stands on it is chosen in card-picture-model.ts. Its
// body is the card's own: whose it is, as a board's leader is named; how its
// holes read against par, counted; a round hole by hole; and a line of what
// stood out.
import { tnIsTeam } from '@ubgolf/core/strokeplay';
import { tnHashtags } from '@ubgolf/core/tournament-page';
import type { Tournament } from '../data/tournaments.ts';
import type { Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';
import { resultsPage, type Champion, type CupTeam, type ResultsCut, type ResultsRow } from './results-model.ts';
import type { Mark } from './scorecard-model.ts';
import type { Cell, Sponsor } from './tournament-model.ts';

/**
 * The picture's measures. It is 1080 pixels by 1350 — four to five, the
 * tallest shape a feed shows whole — and is laid out on a grid of 360 units
 * by 450, a unit three pixels, so that a measure in whole units falls on
 * whole pixels on every phone.
 *
 * `head`: the strip, the app's name and the title; `foot`: the QR code and
 * what stands beside it; `sponsors`: their strip, where the tournament has
 * any, and `sponsorsMost` how many it has room for; `bodyPad`: over and under
 * what stands between the head and the foot; `gap`: between a panel and the
 * lines under it.
 *
 * One board, or a draw of singles: `champion`, the panel of who won or
 * leads; `line`, a line under it; `more`, the line that counts the rest.
 * Two boards stand side by side, `columnGap` between them, and are drawn
 * smaller: `championNarrow`, `lineNarrow`, `moreNarrow`.
 *
 * A cup: `teams`, the two teams' panels — taller by `teamName` where a team
 * has a whole name to say under its short one; `note`, the line under them;
 * `session`, a session's row, and `sessionLeast` the closest the rows stand
 * where they would not all fit.
 *
 * `longName`, `longNameNarrow`: a name of more letters than this in a
 * champion's panel is set smaller; `longShort`: so is a team's short name,
 * on two lines.
 *
 * A casual game's matches: `matchTall`, a match where they are few enough to
 * stand tall, each in its frame with `matchGap` between two of them; `match`,
 * a match where they are not, one under another. Where a side is a team's two
 * players, a name a line with the team's ball under them, a match is taller:
 * `matchTallPairs`, `matchPairs`. `flight`: the line that names a flight over
 * its matches, with `flightGap` between two flights. A lone player's name of
 * more letters than `sideLong` is set smaller in a tall match, and any name
 * of more than `sideLonger` smaller still. `rest`: the line under two boards
 * that counts the flights the picture has no room for.
 *
 * The line under a leader's name, where it must not lose its end (a game's
 * nines): `subSize`, the size of its letters; `subRow`, what the panel has
 * for its words and its total together — its width less the frame, the
 * padding and the gap between the two; `totalFigure`, a figure of the total;
 * `underTotal`, the widest words that stand under a total, «12/18 holes»;
 * `subSpare`, what is kept back, for a phone may draw its letters a shade
 * wider than they were measured (leaderLineRoom).
 *
 * A card of a tournament: under the panel of whose it is (`champion`),
 * `cardTiles`, the row of tiles that count how its holes read against par,
 * `cardTileGap` between two of them; then the round hole by hole —
 * `cardCaption`, the line that names the round; for each nine `cardHoles`,
 * the row of the holes' numbers, `cardPars`, the row of their pars where the
 * picture has the room, and `cardCells`, the row of the strokes, with
 * `cardNineGap` between the two nines; a row begins with what it is, in
 * `cardLabel`, a hole's column is `cardCell` wide with `cardCellGap` after
 * it, and the nine's sum has `cardSum`; `cardNote`: the line under them all,
 * with the room over it.
 */
export const PICTURE = {
  width: 1080, height: 1350,
  wide: 360, tall: 450,
  padX: 20,
  head: 118, foot: 60, sponsors: 36, sponsorsMost: 4,
  bodyPad: 10, gap: 8,
  champion: 76, line: 18, more: 14,
  columnGap: 12, championNarrow: 88, lineNarrow: 17, moreNarrow: 13,
  teams: 96, teamName: 10, note: 16, session: 18, sessionLeast: 13,
  longName: 20, longNameNarrow: 16, longShort: 12,
  matchTall: 48, matchTallPairs: 56, matchGap: 6, match: 32, matchPairs: 40, flight: 14, flightGap: 6, rest: 13,
  sideLong: 11, sideLonger: 13,
  subSize: 8.5, subRow: 284, totalFigure: 18.2, underTotal: 50, subSpare: 4,
  cardTiles: 36, cardTileGap: 6, cardCaption: 12, cardHoles: 9, cardPars: 9, cardCells: 26, cardNineGap: 4, cardNote: 16,
  cardLabel: 24, cardCell: 26, cardCellGap: 2, cardSum: 44,
} as const;

/**
 * The two shapes a picture is shared in: `feed`, the picture alone, 1080 by
 * 1350; and `story`, 1080 by 1920 — nine to sixteen, a phone's whole screen,
 * as a story is shown. A story is the same picture, unchanged, with a band of
 * its own navy over it and under it (`band` units each): a story's app lays
 * its own buttons over the top and the foot of a story (V1 keeps 250 pixels
 * clear at each end), so what is not under them is the picture's own height,
 * near enough, and no line of it is lost there.
 */
export type PictureShape = 'feed' | 'story';
export const STORY = { width: 1080, height: 1920, tall: 640, band: 95 } as const;
/** What a story's app lays its own buttons over, at the top of a story and at its foot, in pixels (V1: SAFE). */
export const STORY_COVERED = 250;
/** How tall a picture of this shape is, in units. */
export const shapeTall = (shape: PictureShape): number => (shape === 'story' ? STORY.tall : PICTURE.tall);

/**
 * The room the line under a leader's name is sure of, beside this total: the
 * total's column is as wide as its figures or as the words under them,
 * whichever is the wider, and a sign or a point is taken for a figure.
 */
export const leaderLineRoom = (total: string): number => (
  PICTURE.subRow - Math.max(PICTURE.underTotal, PICTURE.totalFigure * [...total].length) - PICTURE.subSpare
);

/** How many points of the screen a unit of the picture is, on a phone of this pixel ratio: three pixels. */
export const pictureUnit = (ratio: number): number => (PICTURE.width / PICTURE.wide) / (Number.isFinite(ratio) && ratio > 0 ? ratio : 1);

/**
 * The picture shown whole in the room a panel has for it: how wide and how
 * tall, and by how much the picture itself — laid out at its full size, so
 * that what is shared is 1080 pixels wide — is scaled to stand in it. On
 * most phones that is smaller than it is laid out; on a screen of very many
 * pixels to the point, where 1080 of them are narrower than the room, larger.
 */
export function previewFit(
  room: { width: number; height: number }, unit: number, shape: PictureShape = 'feed',
): { width: number; height: number; scale: number } {
  const width = PICTURE.wide * unit;
  const height = shapeTall(shape) * unit;
  const scale = Math.max(0, Math.min(room.width / width, room.height / height));
  return { width: width * scale, height: height * scale, scale };
}

// ---- What the picture is made of ----

/** Who won a board or leads it, as the picture's panel names them. */
export type PictureChampion = {
  /** «Аварга · эрэгтэй», «Тэргүүлж байна» */
  caption: string;
  /** One, or two who are level; none where more are, and `tied` counts them. */
  names: string[];
  /** «3 тоглогч тэнцсэн» */
  tied: string | null;
  /** The members of a team that leads alone. */
  members: string | null;
  /** «R1 −2 · R2 −4 · R3 −1» */
  rounds: string | null;
  total: Cell;
  /** «209 цохилт», «оноо» */
  under: string | null;
};

/** A line of a board: the place, the name, the total; the strokes where the picture has a column for them. */
export type PictureLine = { key: string; pos: string; name: string; total: Cell; strokes: string | null };

export type PictureBoard = {
  key: string;
  champion: PictureChampion | null;
  lines: PictureLine[];
  /** «+12 тоглогч», «+3 баг»: those of the board that are not on the picture; in a game of skins, with what still rides: «Дамжсан 2». */
  more: string | null;
};

/** A line of a draw of singles' standings: the place, the name, won-lost-halved, the points. */
export type PictureStanding = { key: string; pos: string; name: string; wlh: string; points: string };

/** A session of a cup, and the points the two teams took in it, in the order the teams stand over it. */
export type PictureSession = { key: string; title: string; a: string; b: string };

/**
 * One side of a casual game's match: its players — one, or a team's two;
 * whether it won the match or is up in it; and a team's own ball, «32 (+3)»,
 * where the team plays one.
 */
export type PictureSide = { names: string[]; up: boolean; ball: string | null };
/**
 * A match of a casual game: the two sides, how it stands between them
 * («2 UP», «AS», «4 & 3», «Тэнцсэн»), how far it has got («Thru 7», «Дууссан»),
 * and whether it is over.
 */
export type PictureMatch = { key: string; a: PictureSide; b: PictureSide; result: string; sub: string; decided: boolean };
/** A flight's matches, under its number where the game has more flights than one. */
export type PictureFlight = { key: string; label: string | null; matches: PictureMatch[] };

/**
 * How many of a card's holes read as one thing against par: «4» over
 * «Birdie», the word beside the mark a card draws round such a hole.
 * `under`: better than par, and so the accent's.
 */
export type PictureTile = { key: string; mark: Mark | null; word: string; count: string; under: boolean };
/**
 * A nine of a round, hole by hole: the holes' numbers, their pars — said or
 * not, as the round has the room — the strokes, each with the mark of what it
 * is against par, and at the end what the nine is called («OUT», «IN»), its
 * par and its strokes. A hole with no stroke in is an empty cell.
 */
export type PictureNine = {
  key: 'front' | 'back'; label: string; holes: number[]; pars: string[]; parTotal: string;
  cells: { strokes: string; mark: Mark | null }[]; total: string;
};
/**
 * A round of a card: what it is («R2 · Scorecard»); what it came to, where
 * the panel over it does not say so already («71 · −1»); what the rows of
 * the holes' numbers and of their pars are called («Нүх», «Пар»); whether
 * the pars have a row; and the two nines.
 */
export type PictureRound = { caption: string; sum: string | null; holeWord: string; parWord: string; pars: boolean; nines: PictureNine[] };

export type PictureBody =
  | {
    kind: 'card';
    /**
     * Whose card it is, named as a board's leader is: the place, the board
     * and how many stand on it over the name; a team's members or a player's
     * handicap, and the rounds, under it; the total at the end, over the
     * strokes or how far round the card is.
     */
    who: PictureChampion;
    /** The card's line is first on its board: the cup stands beside its place, and once the tournament is over the frame is the accent's. */
    first: boolean;
    /** Every round's holes together. None on a course the app holds no par for each hole of. */
    tiles: PictureTile[];
    /** The round the card was open on, where it has a hole in. */
    round: PictureRound | null;
    /** «Шилдэг тойрог: R2 −4 · талбайн 85%-иас дээр», where the picture has the room. */
    note: string | null;
  }
  | {
    kind: 'board';
    /** One, or two side by side. */
    boards: PictureBoard[];
    /** «+1 флайт»: a game of skins' flights that have no board here. A tournament has none. */
    rest?: string | null;
  }
  | {
    kind: 'matches';
    flights: PictureFlight[];
    /** Few enough to stand tall, each match in its frame; otherwise close, one under another. */
    tall: boolean;
    /** A side is a team's two players: a name a line, and a taller match. */
    pairs: boolean;
    /** «+3 матч»: the matches the picture has no room for. */
    more: string | null;
  }
  | {
    kind: 'cup';
    a: CupTeam;
    b: CupTeam;
    /** A team has a whole name to say under its short one: both panels keep a line for it. */
    names: boolean;
    /** «WELLCOM playoff-оор ялав», «Оноо тэнцсэн» */
    note: string | null;
    sessions: PictureSession[];
    /** How tall a session's row is, in units. */
    rowHeight: number;
    /** «+2 session»: the sessions the picture has no room for. */
    more: string | null;
  }
  | {
    kind: 'singles';
    champion: PictureChampion | null;
    lines: PictureStanding[];
    more: string | null;
  };

export type ResultsPicture = {
  /** «UB Golf» */
  brand: string;
  /** «Үр дүн · Албан ёсны дүн» */
  bar: string;
  name: string;
  /** «8-р сарын 21–23 · Sky Resort Golf Club» */
  where: string;
  /** «Stroke play · 54 нүх · PAR 72» */
  facts: string;
  logo: string | null;
  /** The tournament is over: who won is framed in gold. */
  final: boolean;
  body: PictureBody;
  /** «Ивээн тэтгэгчид», over the first of them. None: the picture has no strip. */
  sponsorsTitle: string;
  sponsors: Sponsor[];
  /** The results' page on the web, which the QR code says. */
  link: string;
  /** «ubgolf.club» */
  site: string;
  /** «#UBGolf #MCup2026» */
  hashtags: string;
  /** «QR кодыг уншуулж бүтэн дүнг үзнэ» */
  scan: string;
  /** The picture in words, for one who cannot see it. */
  spoken: string;
};

// ---- What fits ----

const isRow = (r: ResultsRow | ResultsCut): r is ResultsRow => r.kind === 'row';

/** What stands between the head and the foot has this much room, in units. */
export const bodyRoom = (sponsors: boolean) => PICTURE.tall - PICTURE.head - PICTURE.foot - (sponsors ? PICTURE.sponsors : 0) - 2 * PICTURE.bodyPad;

/**
 * How many of `lines` stand in `room`: all of them, where they fit and
 * nobody else is left to count; otherwise as many as leave room for the line
 * that counts the rest.
 */
export function fit(lines: number, others: number, room: number, line: number, more: number): number {
  if (others === 0 && lines * line <= room) return lines;
  return Math.max(0, Math.min(lines, Math.floor((room - more) / line)));
}

/** How tall one match of a casual game stands, in units. */
export const matchRow = (tall: boolean, pairs: boolean): number => (
  tall ? (pairs ? PICTURE.matchTallPairs : PICTURE.matchTall) : pairs ? PICTURE.matchPairs : PICTURE.match
);

/**
 * How tall a casual game's matches stand, in units: a flight's number over
 * its matches where it is said, the matches — with room between them where
 * they stand tall — and the room between two flights.
 */
export function matchesHeight(flights: { label: string | null; matches: unknown[] }[], tall: boolean, pairs: boolean): number {
  const row = matchRow(tall, pairs);
  const gap = tall ? PICTURE.matchGap : 0;
  return flights.reduce((sum, f, i) => (
    sum + (i > 0 ? PICTURE.flightGap : 0) + (f.label ? PICTURE.flight : 0) + f.matches.length * row + Math.max(0, f.matches.length - 1) * gap
  ), 0);
}

const championOf = (c: Champion): PictureChampion => ({
  caption: c.caption,
  names: c.names.map(n => n.text),
  tied: c.tied,
  members: c.names.length === 1 ? c.names[0].members : null,
  rounds: c.rounds,
  total: c.total,
  under: c.under,
});

/** How tall a round of a card stands hole by hole, in units: the line that names it and its two nines, with their pars' rows or without. */
export const cardRoundHeight = (pars: boolean): number => (
  PICTURE.cardCaption + 2 * (PICTURE.cardHoles + (pars ? PICTURE.cardPars : 0) + PICTURE.cardCells) + PICTURE.cardNineGap
);

/**
 * How tall what stands between the head and the foot is, in units, by the
 * measures it is drawn with: never more than the room it has.
 */
export function bodyHeight(body: PictureBody): number {
  if (body.kind === 'card') {
    return PICTURE.champion + (body.tiles.length > 0 ? PICTURE.gap + PICTURE.cardTiles : 0)
      + (body.round ? PICTURE.gap + cardRoundHeight(body.round.pars) : 0) + (body.note ? PICTURE.cardNote : 0);
  }
  if (body.kind === 'cup') {
    return PICTURE.teams + (body.names ? PICTURE.teamName : 0) + (body.note ? PICTURE.note : 0)
      + (body.sessions.length || body.more ? PICTURE.gap : 0) + body.sessions.length * body.rowHeight + (body.more ? PICTURE.more : 0);
  }
  if (body.kind === 'matches') return matchesHeight(body.flights, body.tall, body.pairs) + (body.more ? PICTURE.more : 0);
  const narrow = body.kind === 'board' && body.boards.length > 1;
  const m = narrow
    ? { champion: PICTURE.championNarrow, line: PICTURE.lineNarrow, more: PICTURE.moreNarrow }
    : { champion: PICTURE.champion, line: PICTURE.line, more: PICTURE.more };
  const column = (c: PictureChampion | null, lines: number, more: string | null) => (
    (c ? m.champion : 0) + (c && (lines > 0 || more) ? PICTURE.gap : 0) + lines * m.line + (more ? m.more : 0)
  );
  return body.kind === 'singles'
    ? column(body.champion, body.lines.length, body.more)
    : Math.max(0, ...body.boards.map(b => column(b.champion, b.lines.length, b.more))) + (body.rest ? PICTURE.rest : 0);
}

/** The room the picture has between the head and the foot, in units: less where the sponsors have their strip. */
export const pictureRoom = (picture: ResultsPicture): number => bodyRoom(picture.sponsors.length > 0);

// ---- The picture ----

/**
 * A tournament's results as the picture draws them. null where there is
 * nothing to share: no results yet, or an id that could not stand in an
 * address.
 */
export function resultsPicture(tn: Tournament, webUrl: string, { now = Date.now(), t, lang = 'mn' }: { now?: number; t: T; lang?: Lang }): ResultsPicture | null {
  // Every line of every table, and nobody looking: the picture is the same whoever shares it.
  const page = resultsPage(tn, { viewer: null, now, t, lang });
  if (!page.share || !page.web) return null;
  const sponsors = page.sponsors.slice(0, PICTURE.sponsorsMost);
  const room = bodyRoom(sponsors.length > 0);
  const players = (n: number) => `+${t(n === 1 ? 'tnPlayerOne' : 'tnPlayersN', { n })}`;

  let body: PictureBody;
  if (page.kind === 'cup' && page.teams) {
    const { a, b, note } = page.teams;
    const names = a.name !== null || b.name !== null;
    // The playoff pays no point: what it settled is the note's to say.
    const rows = page.sessions.flatMap((x): PictureSession[] => (x.points ? [{ key: x.key, title: x.title, a: x.points.a, b: x.points.b }] : []));
    const left = room - PICTURE.teams - (names ? PICTURE.teamName : 0) - (note ? PICTURE.note : 0) - PICTURE.gap;
    // As the design spaces them where they all fit; closer, down to the least a row can be read at; and past that the
    // first of them, and how many more there are.
    const whole = rows.length * PICTURE.sessionLeast <= left;
    const shown = whole ? rows.length : Math.max(0, Math.floor((left - PICTURE.more) / PICTURE.sessionLeast));
    const rowHeight = !whole ? PICTURE.sessionLeast : rows.length > 0 ? Math.min(PICTURE.session, Math.floor(left / rows.length)) : PICTURE.session;
    const rest = rows.length - shown;
    body = {
      kind: 'cup', a, b, names, note,
      sessions: rows.slice(0, shown),
      rowHeight,
      // Never one: the line that counts takes a row's room and more, so a row that does not fit leaves two out.
      more: rest > 0 ? `+${t('tnPicSessionsN', { n: rest })}` : null,
    };
  } else if (page.kind === 'singles') {
    const c = page.champions[0] ?? null;
    const named = c !== null && c.names.length > 0;
    const after = named ? page.standings.filter(r => !r.first) : page.standings;
    const n = fit(after.length, 0, room - (c ? PICTURE.champion + PICTURE.gap : 0), PICTURE.line, PICTURE.more);
    body = {
      kind: 'singles',
      champion: c ? championOf(c) : null,
      lines: after.slice(0, n).map(r => ({ key: r.key, pos: r.pos, name: r.name, wlh: r.wlh, points: r.points })),
      more: after.length > n ? players(after.length - n) : null,
    };
  } else {
    const team = tnIsTeam(tn) as boolean;
    const count = (n: number) => (team ? `+${t(n === 1 ? 'tnTeamOne' : 'tnTeamsN', { n })}` : players(n));
    // A board nobody holds a place on has nobody to name. The divisions are two at the most; a third board, were a
    // record ever to hold one, has no room.
    const tables = page.tables.map(table => ({ table, rows: table.rows.filter(isRow) })).filter(x => x.rows.some(r => !r.out)).slice(0, 2);
    const narrow = tables.length > 1;
    const m = narrow
      ? { champion: PICTURE.championNarrow, line: PICTURE.lineNarrow, more: PICTURE.moreNarrow }
      : { champion: PICTURE.champion, line: PICTURE.line, more: PICTURE.more };
    const strokes = !narrow && page.columns !== null && page.columns.strokes !== null;
    body = {
      kind: 'board',
      boards: tables.map(({ table, rows }): PictureBoard => {
        const c = page.champions.find(x => x.key === table.key) ?? null;
        const placed = rows.filter(r => !r.out);
        // Those the panel names are not said again under it.
        const named = c !== null && c.names.length > 0 ? placed.filter(r => r.first).length : 0;
        const after = named > 0 ? placed.filter(r => !r.first) : placed;
        const n = fit(after.length, rows.length - named - after.length, room - (c ? m.champion + PICTURE.gap : 0), m.line, m.more);
        const rest = rows.length - named - n;
        return {
          key: table.key,
          champion: c ? championOf(c) : null,
          lines: after.slice(0, n).map(r => ({ key: r.key, pos: r.pos, name: r.name, total: r.total, strokes: strokes ? r.strokes : null })),
          more: rest > 0 ? count(rest) : null,
        };
      }),
    };
  }

  return {
    brand: t('appName'),
    bar: page.bar,
    name: page.name,
    where: page.where,
    facts: page.facts,
    logo: page.logo,
    final: page.state === 'final',
    body,
    sponsorsTitle: t('tnSponsors'),
    sponsors,
    link: `${webUrl}/#${page.web.path}`,
    site: webUrl.replace(/^https?:\/\//, ''),
    hashtags: tnHashtags(tn) as string,
    scan: t('tnPicScan'),
    spoken: [page.name, page.bar, ...page.champions.map(c => c.spoken), page.teams?.spoken].filter(Boolean).join(', '),
  };
}
