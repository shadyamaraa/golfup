// A card of a tournament as a picture to share (07 · «Миний үр дүн»,
// «Хуваалцах»): what stands on it, worked out from the data alone so that it
// can be tested without a phone. It is the results' own picture
// (results-picture-model.ts) — the same head, the same sponsors, the same
// foot — with the card between them:
//   - whose card it is, in the panel a board's leader is named in: the
//     place, the board and how many stand on it; the name; a team's members
//     or a player's handicap; the rounds; and at the end the total, over the
//     strokes — or how far round the card is while its round is played;
//   - how its holes read against par in every round together, counted: an
//     eagle where it has one, birdies, pars, bogeys, and anything worse;
//   - the round the card was open on, hole by hole in two nines, each stroke
//     with the mark a card draws round it, and the pars over them where the
//     picture has the room;
//   - a line of what stood out, where the picture has the room: the best of
//     the card's finished rounds, and how much of the field stands behind it.
//
// The place, the total and the rounds are the line the results' own boards
// give the card (@ubgolf/core/tournament-results), read gross or in points
// with nobody looking — whatever reading the card was opened in — so that
// the picture cannot disagree with the results, nor with the words the same
// button shares (player-card-model.ts: cardShare). The holes are the card's
// own (@ubgolf/core/tournament-card): a team's one ball, a Four-Ball pair's
// better ball.
//
// V1 draws a player's own card on a canvas (src/results-image.js:
// drawPersonal). What is this picture's own:
//   - it is a picture of a line of the board. A Four-Ball player has none:
//     the line is their pair's, whose card has a picture, and from their own
//     card the words are shared as before. V1 makes no picture for one
//     either, and says that it failed;
//   - there is a picture once a round of the card has a hole in, and the
//     tournament has results to show; V1 draws one of a card with nothing on
//     it;
//   - the round drawn hole by hole is the one the card was open on, with its
//     holes' numbers and, where there is room, their pars; V1 draws the
//     latest, the strokes alone;
//   - what the holes came to is counted in five tiles that are a legend of
//     the marks as well; V1 has a tile for the birdies and the eagles, and
//     badges;
//   - the total and the strokes stand in the panel with the name, and the
//     rounds in a line under it; V1 gives each a tile;
//   - the best round is named once two are finished, by what the board
//     itself counts — in points, where the tournament is played for them;
//   - nobody's picture is drawn beside the name: the app holds none;
//   - no story of 1080 by 1920, no photograph behind, and the strokes cannot
//     be left out.
import { tnCard } from '@ubgolf/core/tournament-card';
import { scoreText, scoreTone } from '@ubgolf/core/tournament-list';
import { tnHashtags } from '@ubgolf/core/tournament-page';
import { lineMembers, tnResults } from '@ubgolf/core/tournament-results';
import type { Tournament } from '../data/tournaments.ts';
import type { Lang } from '../i18n/dates.ts';
import type { T } from './list-model.ts';
import { resultsPage } from './results-model.ts';
import {
  PICTURE, bodyHeight, bodyRoom,
  type PictureBody, type PictureNine, type PictureRound, type PictureTile, type ResultsPicture,
} from './results-picture-model.ts';
import type { Mark } from './scorecard-model.ts';
import { cardPath, divisionLong, type Cell } from './tournament-model.ts';
import { tournamentId, tournamentPath, type Tone } from './tournaments-model.ts';

// What the shared rules hand over.
type Shape = 'eagle' | 'birdie' | 'par' | 'bogey' | 'double';
type Stretch = { gross: number; holesIn: number; toPar: number | null; par?: number | null };
type CoreHole = { hole: number; par: number | null; strokes: number | null; cls: Shape | null };
type CoreCard = {
  pid: string; kind: 'player' | 'team' | 'pair'; rounds: number; round: number;
  card: { hasPars: boolean; holes: CoreHole[]; front: Stretch; back: Stretch; total: Stretch };
};
type Entry = {
  pid?: unknown; name?: unknown; hcp?: unknown; rounds?: unknown; total?: unknown; gross?: unknown; thru?: unknown;
  posLabel?: unknown; rank?: number; status?: unknown;
};
type Board = { division: string | null; entries: Entry[]; inPlay: Entry[]; cut: Entry[]; retired: Entry[]; idle: Entry[] };
type BoardResults = { kind: 'board'; empty: boolean; points: boolean; team: boolean; round: number; boards: Board[] };

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const blank = (v: unknown) => v === null || v === undefined || v === '';
const say = (...parts: (string | null | undefined | false)[]) => parts.filter(Boolean).join(' · ');
const roundName = (n: number, t: T) => `${t('tnRoundShort')}${n}`;
const HOLES = 18;
// The strokes a line stands on, as the results write them (results-model.ts).
const strokesOf = (v: unknown): string | null => (
  typeof v === 'number' && Number.isFinite(v) ? String(v) : typeof v === 'string' && /^\d{1,4}$/.test(v.trim()) ? v.trim() : null
);

// A card's marks (src/play/card-grid.tsx), and golf's own words for them, written the same in both languages.
const MARK: Record<Shape, Mark> = { eagle: 'eagle', birdie: 'birdie', par: 'par', bogey: 'bogey', double: 'other' };
const WORD: Record<Shape, string> = { eagle: 'Eagle', birdie: 'Birdie', par: 'Par', bogey: 'Bogey', double: 'Double+' };
const SHAPES: Shape[] = ['eagle', 'birdie', 'par', 'bogey', 'double'];
const NINES = [{ key: 'front', label: 'OUT', from: 1 }, { key: 'back', label: 'IN', from: 10 }] as const;

type Ask = {
  /** The round the card is open on; none, the round the card is on by itself. */
  round?: number | null;
  now?: number;
  t: T;
  lang?: Lang;
};

/**
 * A card of a tournament as the picture draws it. null where there is no
 * picture to make: a key that opens no card; a tournament that has no
 * results to show yet, or whose id could not stand in an address; a card
 * that has no line of its own on the board — a Four-Ball player's; and a
 * card with no hole in.
 */
export function cardPicture(tn: Tournament, pid: string, webUrl: string, { round = null, now = Date.now(), t, lang = 'mn' }: Ask): ResultsPicture | null {
  const id = tournamentId(tn.id);
  // The head, the sponsors and how far the results have got are the results' own, and nobody is looking.
  const page = resultsPage(tn, { viewer: null, now, t, lang });
  if (!id || !page.share || page.kind !== 'board') return null;
  const core = tnCard(tn, pid, { round }) as CoreCard | null;
  if (!core) return null;
  const r = tnResults(tn, page.state, { viewer: null, now }) as BoardResults;
  const board = r.boards.find(b => b.entries.some(x => x.pid === core.pid));
  const e = board?.entries.find(x => x.pid === core.pid);
  if (!board || !e) return null;

  // Every round of the card, as the card itself reads one.
  const cards = Array.from({ length: core.rounds }, (_, i) => (
    i + 1 === core.round ? core.card : (tnCard(tn, pid, { round: i + 1 }) as CoreCard | null)?.card ?? null
  ));
  const played = cards.filter((c): c is CoreCard['card'] => !!c && c.total.holesIn > 0);
  if (played.length === 0) return null;

  const pts = r.points;
  const cell = (v: unknown): Cell => ({ text: scoreText(v, pts), tone: scoreTone(v, pts) as Tone });
  const roundOf = (n: number): unknown => (Array.isArray(e.rounds) ? e.rounds[n - 1] : null);
  const placed = Number.isFinite(e.rank);
  const missed = board.cut.includes(e);
  const out = board.retired.includes(e);
  const idle = board.idle.includes(e);
  // While a round is played, a line that is part of the way round: it holds how many holes it has played.
  const midRound = page.state === 'live' && /^\d+$/.test(String(e.thru ?? ''));

  // ---- Whose card it is ----
  const count = (n: number) => (r.team ? t(n === 1 ? 'tnTeamOne' : 'tnTeamsN', { n }) : t(n === 1 ? 'tnPlayerOne' : 'tnPlayersN', { n }));
  const caption = say(
    // One who missed the cut says so where the place would be, and keeps the total. One who withdrew or was disqualified
    // says so where the total would be, and here says nothing; nor does a line the board has nothing for yet.
    placed ? `${t('tnPos')} ${text(e.posLabel)}` : missed ? text(e.posLabel) : '',
    divisionLong(board.division, t),
    // Everybody the board holds, as the results' table counts its lines.
    count(board.entries.length),
  );
  const name = text(e.name);
  const members = r.team
    ? (lineMembers(tn, e) as string[]).join(' · ') || null
    : typeof e.hcp === 'number' && Number.isFinite(e.hcp) ? t('hcpN', { n: e.hcp }) : null;
  // The rounds the field has got to. One is the total said twice, as on the board (06) and the results (08).
  const roundNos = r.round > 1 ? Array.from({ length: r.round }, (_, i) => i + 1) : [];
  const rounds = roundNos.length > 0 ? roundNos.map(n => `${roundName(n, t)} ${cell(roundOf(n)).text}`).join(' · ') : null;
  // One who withdrew or was disqualified says so where the total would be; one who missed the cut keeps the total they
  // were cut on. A line the board has nothing for yet — on a course the app holds no par for each hole of, until a
  // round is finished — has the strokes its card holds so far, over how many holes they are, as the card itself reads.
  const sofar = played.reduce((sum, x) => ({ gross: sum.gross + x.total.gross, holes: sum.holes + x.total.holesIn }), { gross: 0, holes: 0 });
  const total: Cell = out ? { text: text(e.posLabel) || '–', tone: 'none' } : idle ? { text: String(sofar.gross), tone: 'over' } : cell(e.total);
  const strokes = strokesOf(e.gross);
  // The strokes are those of the rounds finished: part of the way round they are not what the total stands on, and the
  // line says how far round the card is instead.
  const under = out ? null
    : idle ? t('thruN', { n: sofar.holes })
      : pts ? t('spPoints')
        : midRound ? t('thruN', { n: String(e.thru) })
          : strokes !== null ? t('tnStrokesN', { n: strokes }) : null;

  // ---- How the holes read against par, every round together ----
  const counts: Record<Shape, number> = { eagle: 0, birdie: 0, par: 0, bogey: 0, double: 0 };
  let marked = 0;
  for (const c of played) for (const h of c.holes) if (h.cls) { counts[h.cls] += 1; marked += 1; }
  const tiles: PictureTile[] = marked === 0 ? [] : SHAPES.filter(shape => shape !== 'eagle' || counts.eagle > 0).map(shape => ({
    key: shape,
    // A par is drawn bare on a card, and has no mark to show.
    mark: shape === 'par' ? null : MARK[shape],
    word: WORD[shape],
    count: String(counts[shape]),
    under: (shape === 'eagle' || shape === 'birdie') && counts[shape] > 0,
  }));

  // ---- The round the card was open on, hole by hole ----
  const c = core.card;
  const shown = c.total.holesIn > 0;
  const nines = NINES.map((nine): PictureNine => {
    const holes = c.holes.slice(nine.from - 1, nine.from + 8);
    const seg = c[nine.key];
    return {
      key: nine.key,
      label: nine.label,
      holes: holes.map(h => h.hole),
      pars: holes.map(h => (h.par === null ? '' : String(h.par))),
      parTotal: seg.par === null || seg.par === undefined ? '' : String(seg.par),
      cells: holes.map(h => ({ strokes: h.strokes === null ? '' : String(h.strokes), mark: h.strokes !== null && h.cls ? MARK[h.cls] : null })),
      total: seg.holesIn ? String(seg.gross) : '',
    };
  });
  // What the round came to stands beside its name where the tournament has more rounds than one: of one round the
  // panel says it already.
  const came = roundOf(core.round);
  const sum = core.rounds > 1 ? say(
    String(c.total.gross),
    pts ? !blank(came) && t('tnPointsN', { n: Number(came) }) : c.total.toPar !== null && scoreText(c.total.toPar),
  ) : null;

  // ---- What stood out ----
  // The best of the card's finished rounds, by what the board itself counts for a round — once there are two to choose between.
  const finished = cards.flatMap((x, i) => {
    const v = roundOf(i + 1);
    return x && x.total.holesIn >= HOLES && typeof v === 'number' && Number.isFinite(v) ? [{ n: i + 1, v }] : [];
  });
  const best = finished.length > 1 ? finished.reduce((a, b) => ((pts ? b.v > a.v : b.v < a.v) ? b : a)) : null;
  // Ahead of this much of the field: the share of the others with a place who stand below the card. Being ahead of
  // nobody is not a thing to say; alone on the board there is nobody to be ahead of; and of the one who leads alone the
  // place has said it.
  const others = board.inPlay.length - 1;
  const below = placed ? board.inPlay.filter(x => (x.rank as number) > (e.rank as number)).length : 0;
  // Everybody else is below only the one who leads alone: no other share is said as the whole of the field.
  const beat = placed && others > 0 && below < others ? Math.min(99, Math.round((below / others) * 100)) : 0;
  const line = say(
    best && `${t('tnLowRound')}: ${roundName(best.n, t)} ${pts ? t('tnPointsN', { n: best.v }) : scoreText(best.v)}`,
    beat > 0 && t('tnPicBeat', { n: beat }),
  );
  // A line of its own begins with a capital, whichever part it begins with.
  const stoodOut = line ? line.charAt(0).toUpperCase() + line.slice(1) : null;

  // ---- What fits ----
  // The panel, the tiles and the round always do, by the picture's measures. The pars have their rows where there is
  // room for them, and then the line of what stood out where there is room for that.
  const sponsors = page.sponsors.slice(0, PICTURE.sponsorsMost);
  const room = bodyRoom(sponsors.length > 0);
  const who = { caption, names: [name], tied: null, members, rounds, total, under };
  const first = e.rank === 1;
  const roundOn = (pars: boolean): PictureRound | null => (shown ? {
    caption: say(core.rounds > 1 && roundName(core.round, t), t('scorecard')), sum, holeWord: t('scHole'), parWord: t('par'), pars, nines,
  } : null);
  const bodyOf = (pars: boolean, note: string | null): PictureBody => ({ kind: 'card', who, first, tiles, round: roundOn(pars), note });
  const fits = (b: PictureBody) => bodyHeight(b) <= room;
  const pars = shown && c.hasPars && fits(bodyOf(true, null));
  const note = stoodOut !== null && fits(bodyOf(pars, stoodOut)) ? stoodOut : null;

  // The card's own page on V1's site, as the words link it: a pair has none there, and a key that cannot stand in an
  // address of V1's has none to link — there the link is the tournament's page.
  const path = (core.kind !== 'pair' && cardPath(id, core.pid)) || tournamentPath(id);
  return {
    brand: t('appName'),
    bar: page.bar,
    name: page.name,
    where: page.where,
    facts: page.facts,
    logo: page.logo,
    final: page.state === 'final',
    body: bodyOf(pars, note),
    sponsorsTitle: t('tnSponsors'),
    sponsors,
    link: `${webUrl}/#${path}`,
    site: webUrl.replace(/^https?:\/\//, ''),
    hashtags: tnHashtags(tn) as string,
    scan: t('tnPicScan'),
    spoken: [
      page.name, page.bar, name, caption, members, rounds,
      pts && !out && !idle ? `${total.text} ${t('spPoints')}` : total.text, (!pts || idle) && under,
    ].filter(Boolean).join(', '),
  };
}
