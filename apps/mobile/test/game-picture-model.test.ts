import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { gamePicture } from '../src/play/game-picture-model.ts';
import { lettersWidth } from '../src/play/picture-letters.ts';
import {
  PICTURE, bodyHeight, leaderLineRoom, matchRow, matchesHeight, pictureRoom, type PictureBody, type ResultsPicture,
} from '../src/play/results-picture-model.ts';

const at = (iso: string) => new Date(iso).getTime();
const tee = at('2026-05-16T09:20:00');
const HOUR = 60 * 60 * 1000;
const after = tee + 6 * HOUR;
const V1 = 'https://ubgolf.club';

const P = (id: string, name = id) => ({ id, name });
const holes = (...strokes: number[]): { holes: Record<string, number> } => ({
  holes: Object.fromEntries(strokes.map((s, i): [number, number] => [i + 1, s]).filter(([, s]) => s > 0)),
});

// Sky Resort, par 72: 36 out, 36 in.
const PARS = [5, 4, 4, 3, 5, 4, 4, 3, 4, 4, 4, 5, 3, 4, 4, 4, 3, 5];
/** A card on Sky Resort so many strokes over par (or under), a stroke a hole from the first; the first `thru` holes of it. */
const round = (toPar = 0, thru = 18) => holes(...PARS.slice(0, thru).map((par, i) => (
  par + Math.trunc(toPar / 18) + (i < Math.abs(toPar) % 18 ? Math.sign(toPar) : 0)
)));

// The round the design of screen 12 draws, as the card's own tests have it: Sky Resort, one flight of four.
//   Тэмүүлэн 42 + 43 = 85 (+13), HCP 14;  Ганзориг 38 + 38 = 76 (+4), HCP 9;
//   Номин 48 + 49 = 97 (+25), HCP 22;     Билгүүн 42 + 43 = 85 (+13), HCP 17.
const CARDS = {
  me: holes(6, 4, 5, 3, 5, 5, 4, 4, 6, 5, 5, 6, 2, 5, 6, 5, 3, 6),
  gan: holes(5, 4, 4, 3, 5, 4, 5, 3, 5, 4, 4, 4, 3, 5, 5, 4, 4, 5),
  nom: holes(7, 5, 5, 4, 6, 5, 6, 4, 6, 5, 6, 7, 4, 5, 6, 5, 4, 7),
  bil: holes(6, 5, 4, 4, 6, 5, 4, 3, 5, 4, 5, 6, 4, 4, 5, 6, 3, 6),
};
const MEMBERS = {
  me: { firstName: 'Тэмүүлэн', lastName: 'Бат' },
  gan: { firstName: 'Ганзориг', lastName: 'Дорж' },
  nom: { firstName: 'Номин', lastName: 'Эрдэнэ' },
  bil: { firstName: 'Билгүүн', lastName: 'Сүх' },
};
const FOUR = [P('me', 'Тэмка'), P('gan', 'Ганзо'), P('nom', 'Номин'), P('bil', 'Билгүүн')];
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club',
  createdBy: 'gan', creatorName: 'Ганзориг', groupSize: 4,
  groups: [FOUR],
  course: { name: 'Sky Resort Golf Club', tee: 'white', rating: 69.4, slope: 127, par: 72 },
  scores: CARDS,
  hcp: { me: 14, gan: 9, nom: 22, bil: 17 },
  finishedAt: after,
  ...over,
});
type Ctx = Parameters<typeof gamePicture>[2];
const picture = (g: Game, over: Partial<Ctx> = {}) => gamePicture(g, V1, { members: MEMBERS, now: after, t, ...over });
/** The picture, where the test is of one there is. */
const drawn = (g: Game, over: Partial<Ctx> = {}): ResultsPicture => {
  const p = picture(g, over);
  assert.ok(p, 'a picture');
  return p;
};
const boards = (p: ResultsPicture) => { assert.equal(p.body.kind, 'board'); return (p.body as Extract<PictureBody, { kind: 'board' }>).boards; };
const board = (p: ResultsPicture) => { const all = boards(p); assert.equal(all.length, 1); return all[0]; };
const matches = (p: ResultsPicture) => { assert.equal(p.body.kind, 'matches'); return p.body as Extract<PictureBody, { kind: 'matches' }>; };
/** A board's lines as «place name total strokes». */
const lines = (p: ResultsPicture, i = 0) => boards(p)[i].lines.map(l => [l.pos, l.name, l.total.text, l.strokes].filter(x => x !== null).join(' '));

// `n` players in flights of four, the first `best` to par and each after a stroke behind the one before.
const no = (i: number) => String(i + 1).padStart(2, '0');
const field = (n: number, { best = -3, hcp = null, ...over }: { best?: number; hcp?: number | null } & Omit<Partial<Game>, 'hcp'> = {}): Game => {
  const ids = Array.from({ length: n }, (_, i) => `p${no(i)}`);
  return game({
    groups: Array.from({ length: Math.ceil(n / 4) }, (_, f) => ids.slice(4 * f, 4 * f + 4).map(id => P(id, `Тоглогч ${id.slice(1)}`))),
    scores: Object.fromEntries(ids.map((id, i) => [id, round(best + i)])),
    hcp: hcp === null ? undefined : Object.fromEntries(ids.map(id => [id, hcp])),
    ...over,
  });
};

// ---- Stroke play ----

test('a finished game of stroke play off handicaps: the whole picture', () => {
  // Net to par: Ганзориг +4 − 9 = −5, Билгүүн +13 − 17 = −4, Тэмүүлэн +13 − 14 = −1, Номин +25 − 22 = +3.
  assert.deepEqual(picture(game()), {
    brand: 'UB Golf',
    bar: 'Үр дүн · Дууссан',
    name: 'Sky Resort Golf Club',
    where: '5-р сарын 16 · Бямба · 09:20',
    facts: 'Stroke play · 18 нүх · PAR 72 · Нет',
    logo: null,
    final: true,
    body: {
      kind: 'board',
      boards: [{
        key: 'board',
        champion: {
          caption: 'Ялагч', names: ['Ганзориг'], tied: null, members: null, rounds: null,
          total: { text: '−5', tone: 'under' }, under: '76 цохилт',
        },
        lines: [
          { key: 'bil', pos: '2', name: 'Билгүүн', total: { text: '−4', tone: 'under' }, strokes: '85' },
          { key: 'me', pos: '3', name: 'Тэмүүлэн', total: { text: '−1', tone: 'under' }, strokes: '85' },
          { key: 'nom', pos: '4', name: 'Номин', total: { text: '+3', tone: 'over' }, strokes: '97' },
        ],
        more: null,
      }],
    },
    sponsorsTitle: '',
    sponsors: [],
    link: 'https://ubgolf.club/#/scorecard/g1',
    site: 'ubgolf.club',
    hashtags: '#UBGolf',
    scan: 'QR кодыг уншуулж бүтэн дүнг үзнэ',
    spoken: 'Sky Resort Golf Club, Үр дүн · Дууссан, Ялагч, Ганзориг, −5, 76 цохилт',
  });
});

test('the picture is the same whoever shares it, and needs no member to be known', () => {
  // No member read yet: the names the game itself carries.
  const p = drawn(game(), { members: {} });
  assert.deepEqual(board(p).champion?.names, ['Ганзо']);
  assert.deepEqual(lines(p), ['2 Билгүүн −4 85', '3 Тэмка −1 85', '4 Номин +3 97']);
  assert.deepEqual(drawn(game(), { members: undefined }), p);
});

test('the head says how far the game has got: before its tee time, live, finished by its scorer, a day past', () => {
  const live = game({ finishedAt: undefined });
  const before = drawn(live, { now: tee - HOUR });
  assert.equal(before.bar, 'Үр дүн');
  assert.equal(before.final, false);
  assert.equal(board(before).champion?.caption, 'Тэргүүлж байна');
  const during = drawn(live, { now: tee + HOUR });
  assert.equal(during.bar, 'Үр дүн · Шууд');
  assert.equal(during.final, false);
  assert.equal(board(during).champion?.caption, 'Тэргүүлж байна');
  assert.equal(during.spoken, 'Sky Resort Golf Club, Үр дүн · Шууд, Тэргүүлж байна, Ганзориг, −5, 76 цохилт');
  const done = drawn(game({ finishedAt: tee + 4 * HOUR }), { now: tee + 5 * HOUR });
  assert.equal(done.bar, 'Үр дүн · Дууссан');
  assert.equal(done.final, true);
  assert.equal(board(done).champion?.caption, 'Ялагч');
  const stale = drawn(live, { now: tee + 25 * HOUR });
  assert.equal(stale.bar, 'Үр дүн · Дууссан');
  assert.equal(stale.final, true);
});

test('the head: the course, the day and the tee time, what is played and over how many holes', () => {
  assert.equal(drawn(game({ location: undefined })).name, '—');
  assert.equal(drawn(game({ time: undefined })).where, '5-р сарын 16 · Бямба');
  // A day that is no day is said as it is written.
  assert.equal(drawn(game({ date: 'маргааш' })).where, 'маргааш · 09:20');
  assert.equal(drawn(game({ date: undefined })).where, '09:20');
  // Nine holes: the par of the nine played, whatever par came with the tee's rating.
  const back = drawn(game({ holes: 'back9', scores: { me: round(1, 9), gan: round(0, 9) } }));
  assert.equal(back.facts, 'Stroke play · 9 нүх · PAR 36 · Нет');
  // A course the app holds no card for: the par typed with its rating, for a whole round only.
  assert.equal(drawn(game({ location: 'Хүй долоон худаг', course: { par: 71 }, hcp: undefined })).facts, 'Stroke play · 18 нүх · PAR 71 · Гросс');
  assert.equal(drawn(game({ location: 'Хүй долоон худаг', course: undefined, hcp: undefined })).facts, 'Stroke play · 18 нүх · Гросс');
  assert.equal(drawn(game({ location: 'Хүй долоон худаг', course: { par: 71 }, holes: 'front9', hcp: undefined })).facts, 'Stroke play · 9 нүх · Гросс');
});

test('the foot: the card\'s page on the web, the site, the hashtag', () => {
  const p = gamePicture(game({ id: '-Nabc_123' }), 'http://localhost:5173', { t });
  assert.equal(p?.link, 'http://localhost:5173/#/scorecard/-Nabc_123');
  assert.equal(p?.site, 'localhost:5173');
  assert.equal(p?.hashtags, '#UBGolf');
  assert.equal(p?.logo, null);
  assert.deepEqual(p?.sponsors, []);
  assert.equal(pictureRoom(p!), 252);
});

test('somebody plays off no handicap: the whole board is gross, and the head says so', () => {
  const p = drawn(game({ hcp: { me: 14 } }));
  assert.equal(p.facts, 'Stroke play · 18 нүх · PAR 72 · Гросс');
  assert.deepEqual(board(p).champion, {
    caption: 'Ялагч', names: ['Ганзориг'], tied: null, members: null, rounds: null, total: { text: '+4', tone: 'over' }, under: '76 цохилт',
  });
  // Two level share the better place, in the game's own order; the one after them stands fourth.
  assert.deepEqual(lines(p), ['T2 Тэмүүлэн +13 85', 'T2 Билгүүн +13 85', '4 Номин +25 97']);
  // A handicap that is no number is none. Only whoever has a hole in counts: one without a handicap and without a card
  // does not make the board gross.
  assert.equal(drawn(game({ hcp: { me: 14, gan: 9, nom: 22, bil: Number.NaN } })).facts, 'Stroke play · 18 нүх · PAR 72 · Гросс');
  // Nor is one written as text, though it reads as a number.
  assert.equal(drawn(game({ hcp: { me: 14, gan: 9, nom: 22, bil: '17' as never } })).facts, 'Stroke play · 18 нүх · PAR 72 · Гросс');
  const three = drawn(game({ hcp: { me: 14, gan: 9, nom: 22 }, scores: { me: CARDS.me, gan: CARDS.gan, nom: CARDS.nom } }));
  assert.equal(three.facts, 'Stroke play · 18 нүх · PAR 72 · Нет');
  assert.deepEqual(lines(three), ['2 Тэмүүлэн −1 85', '3 Номин +3 97']);
});

test('level at the top: two are named, more than two are counted and the lines start from the top', () => {
  // Билгүүн off 18: +13 − 18 = −5, level with Ганзориг. Their strokes differ, so none stand under the figure.
  const two = drawn(game({ hcp: { me: 14, gan: 9, nom: 22, bil: 18 } }));
  assert.deepEqual(board(two).champion, {
    caption: 'Ялагч', names: ['Ганзориг', 'Билгүүн'], tied: null, members: null, rounds: null, total: { text: '−5', tone: 'under' }, under: null,
  });
  assert.deepEqual(lines(two), ['3 Тэмүүлэн −1 85', '4 Номин +3 97']);
  assert.equal(two.spoken, 'Sky Resort Golf Club, Үр дүн · Дууссан, Ялагч, Ганзориг, Билгүүн, −5');
  // Level with the same strokes: they are said.
  const same = drawn(game({ groups: [[P('a', 'Анар'), P('b', 'Болд')]], scores: { a: round(-2), b: round(-2) }, hcp: undefined }));
  assert.deepEqual(board(same).champion?.names, ['Анар', 'Болд']);
  assert.equal(board(same).champion?.under, '70 цохилт');
  assert.deepEqual(lines(same), []);
  assert.equal(bodyHeight(same.body), PICTURE.champion);
  // Тэмүүлэн off 18 too: three at −5.
  const three = drawn(game({ hcp: { me: 18, gan: 9, nom: 22, bil: 18 } }));
  assert.deepEqual(board(three).champion, {
    caption: 'Ялагч', names: [], tied: '3 тоглогч тэнцсэн', members: null, rounds: null, total: { text: '−5', tone: 'under' }, under: null,
  });
  assert.deepEqual(lines(three), ['T1 Тэмүүлэн −5 85', 'T1 Ганзориг −5 76', 'T1 Билгүүн −5 85', '4 Номин +3 97']);
  assert.equal(three.spoken, 'Sky Resort Golf Club, Үр дүн · Дууссан, Ялагч, 3 тоглогч тэнцсэн, −5');
});

test('a card still out says how far it has got, where a finished one says its strokes', () => {
  // Gross: Ганзориг level par through 12, Тэмүүлэн +2 through 12, Номин +5 through 11, Билгүүн in with 85.
  const g = game({ finishedAt: undefined, hcp: undefined, scores: { me: round(2, 12), gan: round(0, 12), nom: round(5, 11), bil: CARDS.bil } });
  const p = drawn(g, { now: tee + 3 * HOUR });
  assert.deepEqual(board(p).champion, {
    caption: 'Тэргүүлж байна', names: ['Ганзориг'], tied: null, members: null, rounds: null, total: { text: 'E', tone: 'even' }, under: '12/18 нүх',
  });
  assert.deepEqual(lines(p), ['2 Тэмүүлэн +2 12/18', '3 Номин +5 11/18', '4 Билгүүн +13 85']);
  // A card one hole short is still out: level par and +2 through seventeen.
  const nearly = drawn(game({ finishedAt: undefined, hcp: undefined, scores: { me: round(2, 17), gan: round(0, 17) } }), { now: tee + 4 * HOUR });
  assert.deepEqual([board(nearly).champion?.names, board(nearly).champion?.total.text, board(nearly).champion?.under], [['Ганзориг'], 'E', '17/18 нүх']);
  assert.deepEqual(lines(nearly), ['2 Тэмүүлэн +2 17/18']);
  // Nobody with a hole in is on it; a game with no hole at all has no picture.
  const one = drawn(game({ hcp: undefined, scores: { nom: round(5, 1) } }));
  assert.deepEqual(board(one).champion?.names, ['Номин']);
  assert.equal(board(one).champion?.total.text, '+1');
  assert.equal(board(one).champion?.under, '1/18 нүх');
  assert.deepEqual(lines(one), []);
  // Off a handicap the whole of it is taken from the first hole, as the club reads a round (V1's board and score
  // entry's strip say the same): a bogey off 22 stands at −21. The handicaps of those with no hole in do not matter.
  const off = drawn(game({ scores: { nom: round(5, 1) } }));
  assert.deepEqual([board(off).champion?.names, board(off).champion?.total, board(off).champion?.under], [['Номин'], { text: '−21', tone: 'under' }, '1/18 нүх']);
  assert.equal(off.facts, 'Stroke play · 18 нүх · PAR 72 · Нет');
  assert.equal(drawn(game({ hcp: { me: 14 }, scores: { nom: round(5, 1) } })).facts, 'Stroke play · 18 нүх · PAR 72 · Гросс');
  assert.equal(picture(game({ scores: {} })), null);
  assert.equal(picture(game({ scores: undefined })), null);
  assert.equal(picture(game({ groups: undefined })), null);
  assert.equal(picture(game({ groups: [[]] })), null);
});

test('a course the app holds no card for: the strokes themselves', () => {
  const nine = { location: 'Хүй долоон худаг', holes: 'front9', course: undefined, groups: [[P('me'), P('gan')]] };
  // Gross, both in: the figure is the strokes, and there is no column to say them again.
  const gross = drawn(game({ ...nine, hcp: undefined, scores: { me: holes(5, 4, 5, 4, 5, 4, 5, 4, 5), gan: holes(4, 4, 4, 4, 4, 4, 4, 4, 4) } }));
  assert.equal(gross.facts, 'Stroke play · 9 нүх · Гросс');
  assert.deepEqual(board(gross).champion, {
    caption: 'Ялагч', names: ['Ганзориг'], tied: null, members: null, rounds: null, total: { text: '36', tone: 'over' }, under: 'цохилт',
  });
  assert.deepEqual(boards(gross)[0].lines, [{ key: 'me', pos: '2', name: 'Тэмүүлэн', total: { text: '41', tone: 'over' }, strokes: null }]);
  // One still out: fewer strokes stand first — there is no par to tell the cards apart by — and every line says how far.
  const out = drawn(game({ ...nine, hcp: undefined, scores: { me: holes(5, 4, 5, 4, 5), gan: holes(4, 4, 4, 4, 4, 4, 4, 4, 4) } }));
  assert.deepEqual(board(out).champion?.names, ['Тэмүүлэн']);
  assert.equal(board(out).champion?.total.text, '23');
  assert.equal(board(out).champion?.under, '5/9 нүх');
  assert.deepEqual(lines(out), ['2 Ганзориг 36 9/9']);
  // Everyone off a handicap: the net strokes, with the strokes they stand on beside them.
  const net = drawn(game({ ...nine, hcp: { me: 10, gan: 2 }, scores: { me: holes(5, 4, 5, 4, 5, 4, 5, 4, 5), gan: holes(4, 4, 4, 4, 4, 4, 4, 4, 4) } }));
  assert.equal(net.facts, 'Stroke play · 9 нүх · Нет');
  assert.deepEqual(board(net).champion, {
    caption: 'Ялагч', names: ['Тэмүүлэн'], tied: null, members: null, rounds: null, total: { text: '31', tone: 'over' }, under: '41 цохилт',
  });
  assert.deepEqual(lines(net), ['2 Ганзориг 34 36']);
});

test('the club\'s 9/9: who took each nine is said under the leader', () => {
  // The halves of a handicap: 9 is 5 and 4, 17 is 9 and 8, 14 is 7 and 7, 22 is 11 and 11.
  // Front (par 36): Ганзориг 38 − 5 = 33, Билгүүн 42 − 9 = 33, Тэмүүлэн 42 − 7 = 35, Номин 48 − 11 = 37.
  // Back (par 36): Ганзориг 38 − 4 = 34, Билгүүн 43 − 8 = 35, Тэмүүлэн 43 − 7 = 36, Номин 49 − 11 = 38.
  const comp = drawn(game({ scoreMode: 'comp' }));
  assert.equal(board(comp).champion?.rounds, 'F9: Ганзориг, Билгүүн −3 · B9: Ганзориг −2');
  assert.deepEqual(board(comp).champion?.names, ['Ганзориг']);
  assert.equal(board(comp).champion?.total.text, '−5');
  assert.deepEqual(lines(comp), ['2 Билгүүн −4 85', '3 Тэмүүлэн −1 85', '4 Номин +3 97']);
  // Not said in a game that is not played 9/9, nor on nine holes, nor where the board is gross.
  assert.equal(board(drawn(game())).champion?.rounds, null);
  assert.equal(board(drawn(game({ scoreMode: 'normal' }))).champion?.rounds, null);
  assert.equal(board(drawn(game({ scoreMode: 'comp', holes: 'front9', scores: { me: round(1, 9), gan: round(0, 9) } }))).champion?.rounds, null);
  assert.equal(board(drawn(game({ scoreMode: 'comp', hcp: { me: 14, gan: 9, nom: 22 } }))).champion?.rounds, null);
  // A nine nobody has finished has no winner yet: the front is in, the back is three holes old.
  const upTo = (last: number) => Object.fromEntries(Object.entries(CARDS).map(([id, c]) => [id, { holes: Object.fromEntries(Object.entries(c.holes).filter(([n]) => Number(n) <= last)) }]));
  const part = drawn(game({ scoreMode: 'comp', finishedAt: undefined, scores: upTo(12) }), { now: tee + 3 * HOUR });
  assert.equal(board(part).champion?.rounds, 'F9: Ганзориг, Билгүүн −3');
  // Five holes in, neither nine has one: nothing is said, and no empty line stands in its place.
  const early = drawn(game({ scoreMode: 'comp', finishedAt: undefined, scores: upTo(5) }), { now: tee + HOUR });
  assert.equal(board(early).champion?.rounds, null);
  assert.equal(board(early).champion?.under, '5/18 нүх');
  // Three level on a nine are counted: Тэмүүлэн off 18 has 42 − 9 = 33 too. On the back his 43 − 9 = 34 is level
  // with Ганзориг's: two, and named.
  const level = drawn(game({ scoreMode: 'comp', hcp: { me: 18, gan: 9, nom: 22, bil: 17 } }));
  assert.equal(board(level).champion?.rounds, 'F9: 3 тоглогч тэнцсэн −3 · B9: Ганзориг, Тэмүүлэн −2');
  // No card for the course: the nine's net strokes.
  const bare = drawn(game({ scoreMode: 'comp', location: 'Хүй долоон худаг', course: undefined }));
  assert.equal(bare.facts, 'Stroke play · 18 нүх · Нет');
  assert.equal(board(bare).champion?.rounds, 'F9: Ганзориг, Билгүүн 33 · B9: Ганзориг 34');
  // 85 − 14 = 71 and 85 − 17 = 68, 76 − 9 = 67, 97 − 22 = 75.
  assert.equal(board(bare).champion?.total.text, '67');
  assert.deepEqual(lines(bare), ['2 Билгүүн 68 85', '3 Тэмүүлэн 71 85', '4 Номин 75 97']);
});

test('the line of the nines names two who are level while it has room for it, and counts them where it has not', () => {
  const named = (over: Record<string, string>) => Object.fromEntries(Object.entries(MEMBERS).map(([id, m]) => [id, { ...m, firstName: over[id] ?? m.firstName }]));
  const nines = (g: Game, over: Record<string, string> = {}, ctx: Partial<Ctx> = {}) => board(drawn(g, { members: named(over), ...ctx })).champion?.rounds;
  const wide = (line: string) => lettersWidth(line, PICTURE.subSize);
  const comp = game({ scoreMode: 'comp' });
  // Beside the leader's «−5» the line has 230 units. With a name of seventeen letters it is 229.2: all named.
  assert.equal(leaderLineRoom('−5'), 230);
  const fits = 'F9: Ганзориг, Мөнхбилгүүнбаатар −3 · B9: Ганзориг −2';
  assert.ok(wide(fits) > 229 && wide(fits) <= 230, String(wide(fits)));
  assert.equal(nines(comp, { bil: 'Мөнхбилгүүнбаатар' }), fits);
  // Another name of seventeen, of wider letters: 232.8, and the two level on the front are counted.
  assert.ok(wide('F9: Ганзориг, Мөнх-Эрдэнэбаатар −3 · B9: Ганзориг −2') > 230);
  assert.equal(nines(comp, { bil: 'Мөнх-Эрдэнэбаатар' }), 'F9: 2 тоглогч тэнцсэн −3 · B9: Ганзориг −2');

  // Both nines level between two. Тэмүүлэн off 18 with a 7 at the 9th: his front is 43 − 9 = 34, behind the two at
  // 33, and his back, 43 − 9 = 34, level with Ганзориг's 38 − 4. All four names are 224.4 units, and stand.
  const both = game({
    scoreMode: 'comp', hcp: { me: 18, gan: 9, nom: 22, bil: 17 },
    scores: { ...CARDS, me: holes(6, 4, 5, 3, 5, 5, 4, 4, 7, 5, 5, 6, 2, 5, 6, 5, 3, 6) },
  });
  assert.equal(nines(both), 'F9: Ганзориг, Билгүүн −3 · B9: Ганзориг, Тэмүүлэн −2');
  // A longer name on the back, 251.6 in all: the back's two take the more room, and counting them is enough.
  assert.equal(nines(both, { me: 'Тэмүүлэн-Очир' }), 'F9: Ганзориг, Билгүүн −3 · B9: 2 тоглогч тэнцсэн −2');
  // A longer name on both, 278.8: with the back's two counted it is 243 still, so the front's are counted too.
  assert.ok(wide('F9: Ганзориг-Очир, Билгүүн −3 · B9: 2 тоглогч тэнцсэн −2') > 230);
  assert.equal(nines(both, { gan: 'Ганзориг-Очир' }), 'F9: 2 тоглогч тэнцсэн −3 · B9: 2 тоглогч тэнцсэн −2');

  // A total of three figures leaves the line less, 225.4. Ганзориг off 16 has 30 and 30, and 76 − 16 = 60, −12;
  // Билгүүн off 23 has 42 − 12 = 30 on the front too. A line of 226.7 units fits beside «−5», and not beside «−12».
  assert.equal(leaderLineRoom('−12'), 225.4);
  const mid = 'F9: Ганзориг, Мөнхжаргалсайхан −3 · B9: Ганзориг −2';
  assert.ok(wide(mid) > 225.4 && wide(mid) <= 230, String(wide(mid)));
  assert.equal(nines(comp, { bil: 'Мөнхжаргалсайхан' }), mid);
  const low = game({ scoreMode: 'comp', hcp: { me: 14, gan: 16, nom: 22, bil: 23 } });
  assert.equal(board(drawn(low)).champion?.total.text, '−12');
  assert.equal(nines(low), 'F9: Ганзориг, Билгүүн −6 · B9: Ганзориг −6');
  assert.equal(nines(low, { bil: 'Мөнхжаргалсайхан' }), 'F9: 2 тоглогч тэнцсэн −6 · B9: Ганзориг −6');
  // The room is by the total as it is written, its sign with it: «+10» is three figures too. Three with Ганзориг
  // away: Тэмүүлэн off 3 has +13 − 3; his nines are 42 − 2 = 40 and 43 − 1 = 42, Билгүүн's off 2 are 42 − 1 and
  // 43 − 1 = 42, level on the back. A line of 227 units is too long by a little, and the back's two are counted.
  const high = game({ scoreMode: 'comp', groups: [[FOUR[0], FOUR[2], FOUR[3]]], hcp: { me: 3, nom: 5, bil: 2 } });
  assert.equal(leaderLineRoom('+10'), 225.4);
  assert.equal(board(drawn(high)).champion?.total.text, '+10');
  assert.equal(nines(high), 'F9: Тэмүүлэн +4 · B9: Тэмүүлэн, Билгүүн +6');
  const over = 'F9: Мөнхтэмүүлэн +4 · B9: Мөнхтэмүүлэн, Билгүүн +6';
  assert.ok(wide(over) > 225.4 && wide(over) <= 230, String(wide(over)));
  assert.equal(nines(high, { me: 'Мөнхтэмүүлэн' }), 'F9: Мөнхтэмүүлэн +4 · B9: 2 тоглогч тэнцсэн +6');

  // A total of four characters. The 9/9 has one only on a course with no pars, off a handicap with a half: the
  // nines take the handicap by whole halves — Ганзориг off 9.5 plays the front off 5 and the back off 4, 33 and 34,
  // as he does off 9 — and the total takes it whole, 76 − 9.5. Beside «66.5» the line has 207.2 units: one of
  // 215.5, which stands beside «67», gives way.
  const nopars = (gan: number) => game({
    scoreMode: 'comp', location: 'Хүй долоон худаг', course: undefined, hcp: { me: 14, gan, nom: 22, bil: 17 },
  });
  assert.ok(Math.abs(leaderLineRoom('66.5') - 207.2) < 1e-9);
  assert.deepEqual([nopars(9), nopars(9.5)].map(g => board(drawn(g)).champion?.total.text), ['67', '66.5']);
  const half = 'F9: Ганзориг, Билгүүн-Эрдэнэ 33 · B9: Ганзориг 34';
  assert.ok(wide(half) > 207.2 && wide(half) <= 225.4, String(wide(half)));
  assert.equal(nines(nopars(9), { bil: 'Билгүүн-Эрдэнэ' }), half);
  assert.equal(nines(nopars(9.5), { bil: 'Билгүүн-Эрдэнэ' }), 'F9: 2 тоглогч тэнцсэн 33 · B9: Ганзориг 34');
  // Against par the half does not show: 38 − 5 and 38 − 4 against 36 and 36 are −3 and −2, and the total is −5.
  assert.equal(board(drawn(game({ scoreMode: 'comp', hcp: { me: 14, gan: 9.5, nom: 22, bil: 17 } }))).champion?.total.text, '−5');

  // Three off scratch, who go by the names the game carries. The front: А and Б 36, В 40; the back: В 36, А 40, Б 41.
  const three = (a: string, b: string, c: string) => game({
    scoreMode: 'comp', groups: [[P('a', a), P('b', b), P('c', c)]], hcp: { a: 0, b: 0, c: 0 },
    scores: {
      a: holes(5, 4, 4, 3, 5, 4, 4, 3, 4, 5, 5, 6, 3, 4, 4, 4, 4, 5),
      b: holes(5, 4, 4, 3, 5, 4, 4, 3, 4, 5, 5, 6, 3, 4, 5, 4, 4, 5),
      c: holes(6, 5, 5, 3, 5, 4, 5, 3, 4, 4, 4, 5, 3, 4, 4, 4, 3, 5),
    },
  });
  const LONG = 'Жаргалсайханбаатар-Эрдэнэчимэг';
  assert.equal(nines(three('Бат', 'Од', 'Дорж')), 'F9: Бат, Од E · B9: Дорж E');
  // Two short names are narrower than the count, so counting them would save nothing: they stay, whatever the
  // other nine's name, though the line is then longer than its room.
  assert.ok(wide('Бат, Од') < wide('2 тоглогч тэнцсэн'));
  assert.ok(wide(`F9: Бат, Од E · B9: ${LONG} E`) > 230);
  assert.equal(nines(three('Бат', 'Од', LONG)), `F9: Бат, Од E · B9: ${LONG} E`);
  // Nothing fits: the line is the shortest it can be.
  assert.ok(wide(`F9: 2 тоглогч тэнцсэн E · B9: ${LONG} E`) > 230);
  assert.equal(nines(three('Ганзориг-Очир', 'Билгүүн-Эрдэнэ', LONG)), `F9: 2 тоглогч тэнцсэн E · B9: ${LONG} E`);

  // In English the count is narrower, «2 players tied»: where both nines' two gave way in Mongolian, counting the
  // back's is enough, 222.4.
  setLang('en');
  try {
    assert.equal(nines(both, {}, { lang: 'en' }), 'F9: Ганзориг, Билгүүн −3 · B9: Ганзориг, Тэмүүлэн −2');
    assert.equal(nines(both, { me: 'Тэмүүлэн-Очир' }, { lang: 'en' }), 'F9: Ганзориг, Билгүүн −3 · B9: 2 players tied −2');
    assert.ok(wide('F9: Ганзориг-Очир, Билгүүн −3 · B9: 2 players tied −2') <= 230);
    assert.equal(nines(both, { gan: 'Ганзориг-Очир' }, { lang: 'en' }), 'F9: Ганзориг-Очир, Билгүүн −3 · B9: 2 players tied −2');
    // A longer name on the front instead: its two take the more room now, and are the ones counted.
    assert.equal(nines(both, { bil: 'Билгүүн-Эрдэнэ' }, { lang: 'en' }), 'F9: 2 players tied −3 · B9: Ганзориг, Тэмүүлэн −2');
    // And on both: both give way.
    assert.equal(nines(both, { gan: 'Ганзориг-Очир', bil: 'Билгүүн-Эрдэнэ', me: 'Тэмүүлэн-Очир' }, { lang: 'en' }), 'F9: 2 players tied −3 · B9: 2 players tied −2');
    assert.equal(nines(three('Бат', 'Од', LONG), {}, { lang: 'en' }), `F9: Бат, Од E · B9: ${LONG} E`);
  } finally {
    setLang('mn');
  }
});

test('as many lines as the picture has room for, and a line that counts the rest', () => {
  // Under the leader's panel there is room for nine lines, or for eight and the line that counts.
  const ten = drawn(field(10));
  assert.deepEqual(board(ten).champion?.names, ['Тоглогч 01']);
  assert.equal(board(ten).champion?.total.text, '−3');
  assert.equal(board(ten).champion?.under, '69 цохилт');
  assert.deepEqual(lines(ten), [
    '2 Тоглогч 02 −2 70', '3 Тоглогч 03 −1 71', '4 Тоглогч 04 E 72', '5 Тоглогч 05 +1 73', '6 Тоглогч 06 +2 74',
    '7 Тоглогч 07 +3 75', '8 Тоглогч 08 +4 76', '9 Тоглогч 09 +5 77', '10 Тоглогч 10 +6 78',
  ]);
  assert.equal(board(ten).more, null);
  assert.equal(bodyHeight(ten.body), PICTURE.champion + PICTURE.gap + 9 * PICTURE.line);
  const eleven = drawn(field(11));
  assert.equal(board(eleven).lines.length, 8);
  assert.equal(board(eleven).lines.at(-1)?.name, 'Тоглогч 09');
  assert.equal(board(eleven).more, '+2 тоглогч');
  assert.equal(bodyHeight(eleven.body), PICTURE.champion + PICTURE.gap + 8 * PICTURE.line + PICTURE.more);
  assert.equal(board(drawn(field(40))).more, '+31 тоглогч');
  // Three level at the top are lines themselves: nine lines whole, and of ten eight.
  const levelNine = drawn(field(9, { scores: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`p${no(i)}`, round(Math.max(0, i - 2))])) }));
  assert.equal(board(levelNine).champion?.tied, '3 тоглогч тэнцсэн');
  assert.deepEqual(board(levelNine).lines.map(l => l.pos), ['T1', 'T1', 'T1', '4', '5', '6', '7', '8', '9']);
  assert.equal(board(levelNine).more, null);
  const levelTen = drawn(field(10, { scores: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`p${no(i)}`, round(Math.max(0, i - 2))])) }));
  assert.equal(board(levelTen).lines.length, 8);
  assert.equal(board(levelTen).more, '+2 тоглогч');
});

// ---- Stableford ----

test('Stableford: one board of the whole game, by points', () => {
  // Two flights, ranked together. Off their handicaps: 36 points less the net to par, no hole of theirs worse than
  // a net double bogey: Ганзориг 41, Билгүүн 40, Тэмүүлэн 37, Номин 33.
  const g = game({ format: 'stableford', groups: [[FOUR[0], FOUR[2]], [FOUR[1], FOUR[3]]] });
  const p = drawn(g);
  assert.equal(p.facts, 'Stableford · 18 нүх · PAR 72 · Нет');
  assert.deepEqual(board(p).champion, {
    caption: 'Ялагч', names: ['Ганзориг'], tied: null, members: null, rounds: null, total: { text: '41', tone: 'over' }, under: 'оноо',
  });
  assert.deepEqual(lines(p), ['2 Билгүүн 40 85', '3 Тэмүүлэн 37 85', '4 Номин 33 97']);
  assert.equal(p.spoken, 'Sky Resort Golf Club, Үр дүн · Дууссан, Ялагч, Ганзориг, 41, оноо');
  // Gross: 36 less the strokes over par, with the same holes.
  const gross = drawn(game({ format: 'stableford', hcp: undefined }));
  assert.equal(gross.facts, 'Stableford · 18 нүх · PAR 72 · Гросс');
  assert.equal(board(gross).champion?.total.text, '32');
  // Some off a handicap and some not: each plays for their own points, and the head says neither.
  assert.equal(drawn(game({ format: 'stableford', hcp: { me: 14 } })).facts, 'Stableford · 18 нүх · PAR 72');
  // A card still out says how far it has got; whoever has no hole in is not on the board.
  const out = drawn(game({ format: 'stableford', hcp: undefined, scores: { me: round(0, 5), gan: round(0, 18) } }));
  assert.deepEqual(board(out).champion?.names, ['Ганзориг']);
  assert.equal(board(out).champion?.total.text, '36');
  assert.deepEqual(lines(out), ['2 Тэмүүлэн 10 5/18']);
  // Level on points: the better place is shared.
  const level = drawn(game({ format: 'stableford', hcp: undefined, scores: { me: round(0), gan: round(0), nom: round(2), bil: round(2) } }));
  assert.deepEqual(board(level).champion?.names, ['Тэмүүлэн', 'Ганзориг']);
  assert.deepEqual(lines(level), ['T3 Номин 34 74', 'T3 Билгүүн 34 74']);
});

test('Stableford on a course whose pars the app does not hold has no points, and no picture', () => {
  assert.equal(picture(game({ format: 'stableford', location: 'Хүй долоон худаг', course: undefined })), null);
  assert.equal(picture(game({ format: 'stableford', scores: {} })), null);
});

// ---- Skins ----

// Nine holes of Sky Resort (par 5, 4, 4, 3, 5 …), gross.
const SKINS = (over: Partial<Game> = {}) => game({ format: 'skins', holes: 'front9', hcp: undefined, finishedAt: undefined, groups: [[P('a', 'Анар'), P('b', 'Болд')]], ...over });
/** A flight of `n` for skins: its first player takes the first hole, and with `riding` the second is halved by all. */
const flight = (f: number, n: number) => Array.from({ length: n }, (_, i) => P(`f${f}p${no(i)}`));
const flightCards = (f: number, n: number, riding: boolean) => flight(f, n).map((p, i): [string, { holes: Record<string, number> }] => (
  [p.id, riding ? holes(i === 0 ? 4 : 5, 4) : holes(i === 0 ? 4 : 5)]
));

test('skins: a flight\'s board, and what still rides under its lines', () => {
  // Анар takes the first; the second and the third are halved; the fourth, with what rode on it, is Анар's: 1 + 3.
  const p = drawn(SKINS({ scores: { a: holes(4, 4, 4, 3), b: holes(5, 4, 4, 4) } }), { now: tee + HOUR });
  assert.equal(p.facts, 'Skins · 9 нүх · PAR 36 · Гросс');
  assert.deepEqual(p.body, {
    kind: 'board',
    boards: [{
      key: 'f1',
      champion: { caption: 'Тэргүүлж байна', names: ['Анар'], tied: null, members: null, rounds: null, total: { text: '4', tone: 'over' }, under: 'skins' },
      lines: [{ key: 'b', pos: '2', name: 'Болд', total: { text: '0', tone: 'over' }, strokes: null }],
      more: null,
    }],
    rest: null,
  });
  assert.equal(p.spoken, 'Sky Resort Golf Club, Үр дүн · Шууд, Тэргүүлж байна, Анар, 4, skins');
  // The fifth halved: one skin rides on the sixth.
  const riding = drawn(SKINS({ scores: { a: holes(4, 4, 4, 3, 5), b: holes(5, 4, 4, 4, 5) } }));
  assert.equal(board(riding).more, 'Дамжсан 1');
  assert.equal(bodyHeight(riding.body), PICTURE.champion + PICTURE.gap + PICTURE.line + PICTURE.more);
  // Off handicaps the head says so.
  assert.equal(drawn(SKINS({ hcp: { a: 4, b: 9 }, scores: { a: holes(4, 4, 4, 3), b: holes(5, 4, 4, 4) } })).facts, 'Skins · 9 нүх · PAR 36 · Нет');
  // A hole somebody has not entered stops the skins there: Анар's first is the only one.
  assert.equal(board(drawn(SKINS({ scores: { a: holes(4, 4, 4, 3), b: holes(5) } }))).champion?.total.text, '1');
});

test('skins: nobody has taken one yet, so there is nothing to put on a picture', () => {
  assert.equal(picture(SKINS({ scores: { a: holes(5, 4), b: holes(5, 4) } })), null);
  assert.equal(picture(SKINS({ scores: {} })), null);
  // One player is no game of skins.
  assert.equal(picture(SKINS({ groups: [[P('a')]], scores: { a: holes(4) } })), null);
});

test('skins in several flights: two boards side by side, and a line that counts the flights after them', () => {
  const pair = (n: number) => [P(`a${n}`, `Анар ${n}`), P(`b${n}`, `Болд ${n}`)];
  const cards = (ns: number[]) => Object.fromEntries(ns.flatMap(n => [[`a${n}`, holes(4, 4)], [`b${n}`, holes(5, 4)]]));
  const two = drawn(SKINS({ groups: [pair(1), pair(2)], scores: cards([1, 2]) }));
  assert.deepEqual(boards(two).map(b => [b.key, b.champion?.caption, b.champion?.names.join(), b.champion?.total.text]), [
    ['f1', '1-р флайт', 'Анар 1', '1'], ['f2', '2-р флайт', 'Анар 2', '1'],
  ]);
  // Half the picture's width has room for the flight's number and no more: whether the game is over is the head's to say.
  assert.equal(two.spoken, 'Sky Resort Golf Club, Үр дүн · Шууд, 1-р флайт, Анар 1, 1, skins, 2-р флайт, Анар 2, 1, skins');
  assert.deepEqual(boards(drawn(SKINS({ groups: [pair(1), pair(2)], scores: cards([1, 2]), finishedAt: after }))).map(b => b.champion?.caption), ['1-р флайт', '2-р флайт']);
  assert.deepEqual(lines(two, 1), ['2 Болд 2 0']);
  assert.equal((two.body as Extract<PictureBody, { kind: 'board' }>).rest, null);
  // Two boards are drawn narrow: the leader's panel, a line, and what rides.
  assert.equal(bodyHeight(two.body), PICTURE.championNarrow + PICTURE.gap + PICTURE.lineNarrow + PICTURE.moreNarrow);
  const three = drawn(SKINS({ groups: [pair(1), pair(2), pair(3)], scores: cards([1, 2, 3]) }));
  assert.deepEqual(boards(three).map(b => b.key), ['f1', 'f2']);
  assert.equal((three.body as Extract<PictureBody, { kind: 'board' }>).rest, '+1 флайт');
  assert.equal(bodyHeight(three.body), PICTURE.championNarrow + PICTURE.gap + PICTURE.lineNarrow + PICTURE.moreNarrow + PICTURE.rest);
  const five = drawn(SKINS({ groups: [pair(1), pair(2), pair(3), pair(4), pair(5)], scores: cards([1, 2, 3, 4, 5]) }));
  assert.equal((five.body as Extract<PictureBody, { kind: 'board' }>).rest, '+3 флайт');
  // A flight with no skin taken has no board: the other's stands alone, wide, and still says which flight it is.
  const second = drawn(SKINS({ groups: [pair(1), pair(2)], scores: cards([2]) }));
  assert.deepEqual(boards(second).map(b => [b.key, b.champion?.caption]), [['f2', 'Тэргүүлж байна · 2-р флайт']]);
  assert.equal(bodyHeight(second.body), PICTURE.champion + PICTURE.gap + PICTURE.line + PICTURE.more);
  // A flight keeps its number when the one before it is empty.
  const gap = drawn(SKINS({ groups: [[], pair(2), pair(3)], scores: cards([2, 3]) }));
  assert.deepEqual(boards(gap).map(b => b.champion?.caption), ['2-р флайт', '3-р флайт']);
  // A finished game's one board says who won it, in which flight.
  assert.equal(board(drawn(SKINS({ groups: [pair(1), pair(2)], scores: cards([2]), finishedAt: after }))).champion?.caption, 'Ялагч · 2-р флайт');
  // One flight off handicaps and one not: the head says neither.
  assert.equal(drawn(SKINS({ groups: [pair(1), pair(2)], scores: cards([1, 2]), hcp: { a1: 3, b1: 5 } })).facts, 'Skins · 9 нүх · PAR 36');
  // The word is of the boards that are shown: a third flight, which is only counted, does not change it.
  const third = (hcp: Record<string, number>) => drawn(SKINS({ groups: [pair(1), pair(2), pair(3)], scores: cards([1, 2, 3]), hcp })).facts;
  assert.equal(third({ a1: 3, b1: 5, a2: 3, b2: 5 }), 'Skins · 9 нүх · PAR 36 · Нет');
  assert.equal(third({ a3: 3, b3: 5 }), 'Skins · 9 нүх · PAR 36 · Гросс');
  // A game of one flight says no number, though an empty flight stands before it.
  const lone = drawn(SKINS({ groups: [[], pair(2)], scores: cards([2]) }));
  assert.deepEqual(boards(lone).map(b => [b.key, b.champion?.caption]), [['f2', 'Тэргүүлж байна']]);
});

test('skins: a long flight is cut, and the line under it counts the players with what rides', () => {
  // Ten in one flight: the first takes the first hole, the second hole is halved by all.
  const ids = Array.from({ length: 10 }, (_, i) => `p${no(i)}`);
  const g = SKINS({ groups: [ids.map(id => P(id))], scores: Object.fromEntries(ids.map((id, i) => [id, holes(i === 0 ? 4 : 5, 4)])) });
  const p = drawn(g);
  assert.deepEqual(board(p).champion?.names, ['p01']);
  assert.equal(board(p).lines.length, 8);
  assert.deepEqual(board(p).lines.map(l => l.pos), Array(8).fill('T2'));
  assert.equal(board(p).more, '+1 тоглогч · Дамжсан 1');
  assert.equal(bodyHeight(p.body), PICTURE.champion + PICTURE.gap + 8 * PICTURE.line + PICTURE.more);
});

test('skins in long flights side by side: a narrow board\'s lines, and one fewer under the line that counts the flights', () => {
  // Twelve with a skin riding beside ten with none. Under a narrow panel there are 252 − 88 − 8 = 156 units: nine
  // lines of 17 whole, or eight over the line that counts.
  const two = drawn(SKINS({ groups: [flight(1, 12), flight(2, 10)], scores: Object.fromEntries([...flightCards(1, 12, true), ...flightCards(2, 10, false)]) }));
  assert.deepEqual(boards(two).map(b => [b.champion?.names.join(), b.lines.length, b.more]), [
    ['f1p01', 8, '+3 тоглогч · Дамжсан 1'], ['f2p01', 9, null],
  ]);
  assert.equal(bodyHeight(two.body), 88 + 8 + 9 * 17);
  // A third flight: the line that counts it takes 13 units, and a board has 143 under its panel — seven lines over
  // its own line that counts.
  const three = drawn(SKINS({
    groups: [flight(1, 12), flight(2, 12), flight(3, 2)],
    scores: Object.fromEntries([...flightCards(1, 12, true), ...flightCards(2, 12, true), ...flightCards(3, 2, false)]),
  }));
  assert.deepEqual(boards(three).map(b => [b.lines.length, b.more]), [[7, '+4 тоглогч · Дамжсан 1'], [7, '+4 тоглогч · Дамжсан 1']]);
  assert.equal((three.body as Extract<PictureBody, { kind: 'board' }>).rest, '+1 флайт');
  assert.equal(bodyHeight(three.body), 88 + 8 + 7 * 17 + 13 + 13);
  assert.ok(bodyHeight(three.body) <= pictureRoom(three));
});

test('skins: a board has every line while they fit, and where they do not, so many that one more would not', () => {
  // The measures as the picture draws them: the room; a panel, a line and the line that counts, wide and narrow; the
  // room under a panel; the line that counts the flights.
  const ROOM = 252, GAP = 8, REST = 13;
  const WIDE = { panel: 76, line: 18, more: 14 }, NARROW = { panel: 88, line: 17, more: 13 };
  const sizes = [0, 2, 9, 10, 11, 12, 14];
  let cut = 0, whole = 0;
  for (const a of sizes) for (const b of sizes) for (const c of [0, 2]) for (const riding of [false, true]) {
    const what = `${a}/${b}/${c}${riding ? ' riding' : ''}`;
    const made = [a, b, c].map((n, i) => ({ f: i + 1, n })).filter(x => x.n > 0);
    const p = picture(SKINS({
      groups: [flight(1, a), flight(2, b), flight(3, c)],
      scores: Object.fromEntries([a, b, c].flatMap((n, i) => flightCards(i + 1, n, riding))),
    }));
    if (!made.length) { assert.equal(p, null, what); continue; }
    assert.ok(p, what);
    const body = p.body as Extract<PictureBody, { kind: 'board' }>;
    const shown = made.slice(0, 2);
    assert.deepEqual(boards(p).map(x => x.key), shown.map(x => `f${x.f}`), what);
    assert.equal(body.rest ?? null, made.length > 2 ? '+1 флайт' : null, what);
    const m = shown.length > 1 ? NARROW : WIDE;
    const room = ROOM - (made.length > 2 ? REST : 0);
    assert.ok(bodyHeight(p.body) <= ROOM, `${what}: ${bodyHeight(p.body)}`);
    boards(p).forEach((x, i) => {
      // One leads, with the first hole's skin; everyone else is a line.
      const after = shown[i].n - 1;
      const left = after - x.lines.length;
      const column = m.panel + (x.lines.length || x.more ? GAP : 0) + x.lines.length * m.line + (x.more ? m.more : 0);
      assert.ok(column <= room, `${what}: board ${i + 1} is ${column}`);
      assert.equal(x.more, [left > 0 && `+${left} тоглогч`, riding && 'Дамжсан 1'].filter(Boolean).join(' · ') || null, what);
      if (left > 0) {
        cut += 1;
        // Cut only where the whole of it would not stand, and by no more than it must be.
        assert.ok(m.panel + GAP + after * m.line + (riding ? m.more : 0) > room, `${what}: board ${i + 1} is cut though it fits`);
        assert.ok(column + m.line > room, `${what}: board ${i + 1} has room for a line more`);
      } else {
        whole += 1;
      }
    });
  }
  assert.ok(cut > 50 && whole > 100, `${cut} cut, ${whole} whole`);
});

// ---- Match play ----

const MATCH = (over: Partial<Game> = {}) => game({ format: 'match', holes: 'front9', hcp: undefined, finishedAt: undefined, groups: [[P('a', 'Анар'), P('b', 'Болд')]], ...over });
const row = (p: ResultsPicture, flight = 0, i = 0) => matches(p).flights[flight].matches[i];

test('match play: a match a row, the side that is up, how it stands and how far it has got', () => {
  // Анар takes the first, the second is halved.
  const p = drawn(MATCH({ scores: { a: holes(4, 4), b: holes(5, 4) } }), { now: tee + HOUR });
  assert.equal(p.facts, 'Match play · 9 нүх · PAR 36');
  assert.deepEqual(p.body, {
    kind: 'matches',
    flights: [{
      key: 'f1', label: null,
      matches: [{
        key: '1:a+b',
        a: { names: ['Анар'], up: true, ball: null },
        b: { names: ['Болд'], up: false, ball: null },
        result: '1 UP', sub: 'Thru 2', decided: false,
      }],
    }],
    tall: true,
    pairs: false,
    more: null,
  });
  assert.equal(p.spoken, 'Sky Resort Golf Club, Үр дүн · Шууд, Анар – Болд: Анар 1 UP');
  assert.equal(bodyHeight(p.body), PICTURE.matchTall);
  // All square.
  const square = row(drawn(MATCH({ scores: { a: holes(5), b: holes(5) } })));
  assert.deepEqual([square.result, square.sub, square.a.up, square.b.up, square.decided], ['AS', 'Thru 1', false, false, false]);
  // Two up with two to play: dormie. The side named second can be the one up.
  const dormie = row(drawn(MATCH({ scores: { a: holes(5, 4, 4, 3, 5, 4, 4), b: holes(4, 3, 4, 3, 5, 4, 4) } })));
  assert.deepEqual([dormie.result, dormie.sub, dormie.a.up, dormie.b.up, dormie.decided], ['2 UP', 'Thru 7 · dormie', false, true, false]);
  // Five up with four to play: over.
  const won = row(drawn(MATCH({ scores: { a: holes(4, 3, 3, 2, 4), b: holes(5, 4, 4, 3, 5) } })));
  assert.deepEqual([won.result, won.sub, won.a.up, won.b.up, won.decided], ['5 & 4', 'Дууссан', true, false, true]);
  // Level after the last hole: halved, and nobody is up.
  const halved = drawn(MATCH({ scores: { a: round(0, 9), b: round(0, 9) } }));
  assert.deepEqual([row(halved).result, row(halved).sub, row(halved).a.up, row(halved).b.up, row(halved).decided], ['Тэнцсэн', 'Дууссан', false, false, true]);
  assert.equal(halved.spoken, 'Sky Resort Golf Club, Үр дүн · Шууд, Анар – Болд: Тэнцсэн');
  // Won on the last green.
  assert.equal(row(drawn(MATCH({ scores: { a: round(0, 9), b: round(1, 9) } }))).result, '1 UP');
});

test('match play: a match with no hole has no row, and a game with no match begun no picture', () => {
  const four = [P('a', 'Анар'), P('b', 'Болд'), P('c', 'Цэнд'), P('d', 'Дорж')];
  // The second match of the flight has not begun.
  const p = drawn(MATCH({ groups: [four], scores: { a: holes(4), b: holes(5) } }));
  assert.deepEqual(matches(p).flights.map(f => f.matches.map(m => m.key)), [['1:a+b']]);
  // A hole only one of the two has entered decides nothing.
  assert.equal(picture(MATCH({ scores: { a: holes(4, 4) } })), null);
  assert.equal(picture(MATCH({ scores: {} })), null);
  // Whoever has nobody to play is not on it.
  const odd = drawn(MATCH({ groups: [[...four.slice(0, 3)]], scores: { a: holes(4), b: holes(5), c: holes(4) } }));
  assert.deepEqual(matches(odd).flights[0].matches.map(m => [m.a.names, m.b.names]), [[['Анар'], ['Болд']]]);
  assert.equal(picture(MATCH({ groups: [[P('a')]], scores: { a: holes(4) } })), null);
  // A hole set by hand counts as the strokes would: Болд was given the first.
  const given = row(drawn(MATCH({ scores: {}, holeOverrides: { 'a+b': { 1: 'b' } } })));
  assert.deepEqual([given.result, given.sub, given.b.up], ['1 UP', 'Thru 1', true]);
});

test('match play off the handicaps entered for the game', () => {
  // Тэмүүлэн (14) against Ганзориг (9), Номин (22) against Билгүүн (17), over the design's round: each higher handicap
  // has five strokes.
  const p = drawn(game({ format: 'match' }));
  assert.equal(p.facts, 'Match play · 18 нүх · PAR 72');
  assert.deepEqual(matches(p).flights[0].matches.map(m => [m.a.names[0], m.a.up, m.result, m.b.names[0], m.b.up, m.sub]), [
    ['Тэмүүлэн', false, '4 & 2', 'Ганзориг', true, 'Дууссан'],
    ['Номин', false, '5 & 4', 'Билгүүн', true, 'Дууссан'],
  ]);
  assert.deepEqual([matches(p).tall, matches(p).pairs], [true, false]);
  assert.equal(bodyHeight(p.body), 2 * PICTURE.matchTall + PICTURE.matchGap);
  assert.equal(p.spoken, 'Sky Resort Golf Club, Үр дүн · Дууссан, Тэмүүлэн – Ганзориг: Ганзориг 4 & 2, Номин – Билгүүн: Билгүүн 5 & 4');
});

// ---- The team formats ----

test('Four-Ball: a team\'s two players a side, their own cards', () => {
  const p = drawn(game({ format: 'fourball' }));
  assert.equal(p.facts, 'Four-Ball · 18 нүх · PAR 72');
  assert.deepEqual(matches(p).flights, [{
    key: 'f1', label: null,
    matches: [{
      key: '1:bil+nom+gan+me',
      a: { names: ['Тэмүүлэн', 'Ганзориг'], up: true, ball: null },
      b: { names: ['Номин', 'Билгүүн'], up: false, ball: null },
      result: '2 & 1', sub: 'Дууссан', decided: true,
    }],
  }]);
  assert.equal(p.spoken, 'Sky Resort Golf Club, Үр дүн · Дууссан, Тэмүүлэн + Ганзориг – Номин + Билгүүн: Тэмүүлэн + Ганзориг 2 & 1');
  // A side of two has a name a line, and its match is taller for it.
  assert.deepEqual([matches(p).tall, matches(p).pairs, matches(p).more], [true, true, null]);
  assert.equal(bodyHeight(p.body), PICTURE.matchTallPairs);
  // Three players make no two teams: nothing to share.
  assert.equal(picture(game({ format: 'fourball', groups: [FOUR.slice(0, 3)] })), null);
});

test('scramble and foursomes: a team\'s one ball under its names', () => {
  // No handicaps: gross. The first team takes the first two holes, the third is halved.
  const balls = { teamScores: { 'gan+me': holes(4, 3, 4), 'bil+nom': holes(5, 4, 4) }, scores: {}, hcp: undefined, finishedAt: undefined };
  for (const format of ['scramble', 'foursome']) {
    const p = drawn(game({ format, ...balls }), { now: tee + HOUR });
    assert.deepEqual(matches(p).flights[0].matches, [{
      key: '1:bil+nom+gan+me',
      a: { names: ['Тэмүүлэн', 'Ганзориг'], up: true, ball: '11 (−2)' },
      b: { names: ['Номин', 'Билгүүн'], up: false, ball: '13 (E)' },
      result: '2 UP', sub: 'Thru 3', decided: false,
    }], format);
    assert.equal(p.facts, `${format === 'scramble' ? 'Scramble' : 'Foursomes'} · 18 нүх · PAR 72`);
    assert.deepEqual([matches(p).tall, matches(p).pairs, bodyHeight(p.body)], [true, true, PICTURE.matchTallPairs], format);
  }
  // A course with no card: the ball's strokes alone. A team with no hole yet has none to say.
  const bare = drawn(game({ format: 'scramble', location: 'Хүй долоон худаг', course: undefined, scores: {}, hcp: undefined, teamScores: { 'gan+me': holes(4), 'bil+nom': holes(5) } }));
  assert.deepEqual([row(bare).a.ball, row(bare).b.ball], ['4', '5']);
  const given = drawn(game({ format: 'scramble', scores: {}, hcp: undefined, teamScores: { 'gan+me': holes(4) }, holeOverrides: { 'bil+nom+gan+me': { 1: 'gan+me' } } }));
  assert.deepEqual([row(given).a.ball, row(given).b.ball, row(given).result], ['4 (−1)', null, '1 UP']);
  // The players' own cards are not the team's ball: a scramble with strokes only on them has no match begun.
  assert.equal(picture(game({ format: 'scramble' })), null);
});

// ---- Many matches ----

/** `flights` flights of `size` players each, every pair's first player one up after the first hole. */
const pairs = (flights: number, size: number, over: Partial<Game> = {}) => {
  const groups = Array.from({ length: flights }, (_, f) => Array.from({ length: size }, (_, i) => P(`f${f + 1}p${no(i)}`)));
  return MATCH({ groups, scores: Object.fromEntries(groups.flat().map((p, i) => [p.id, holes(Number(p.id.slice(-2)) % 2 ? 4 : 5)])), ...over });
};
/** The same in flights of these sizes. */
const sized = (sizes: number[]) => pairs(sizes.length, Math.max(...sizes), {
  groups: sizes.map((size, f) => Array.from({ length: size }, (_, i) => P(`f${f + 1}p${no(i)}`))),
});
/**
 * Match play (a match of two) or Four-Ball (of four) in flights of these sizes, the first side of every match one up
 * after the first hole — but in the flights named `idle`, which have no hole yet.
 */
const shaped = (format: 'match' | 'fourball', sizes: number[], idle: number[] = []) => {
  const groups = sizes.map((size, f) => Array.from({ length: size }, (_, i) => P(`f${f + 1}p${no(i)}`)));
  const first = (id: string) => { const n = Number(id.slice(-2)) - 1; return (format === 'match' ? n : Math.floor(n / 2)) % 2 === 0; };
  return game({
    format, holes: 'front9', hcp: undefined, finishedAt: undefined, groups,
    scores: Object.fromEntries(groups.flatMap((g, f) => (idle.includes(f) ? [] : g.map((p): [string, { holes: Record<string, number> }] => [p.id, holes(first(p.id) ? 4 : 5)])))),
  });
};

test('matches in several flights: each under its flight\'s number, tall while they fit', () => {
  const two = drawn(pairs(2, 4));
  assert.deepEqual(matches(two).flights.map(f => [f.key, f.label, f.matches.length]), [['f1', '1-р флайт', 2], ['f2', '2-р флайт', 2]]);
  assert.deepEqual(matches(two).flights[1].matches.map(m => m.key), ['2:f2p01+f2p02', '2:f2p03+f2p04']);
  assert.deepEqual([matches(two).tall, matches(two).pairs], [true, false]);
  assert.equal(matches(two).more, null);
  // Two flights of two matches: 2 × (14 + 48 + 6 + 48) + 6.
  assert.equal(bodyHeight(two.body), 238);
  assert.equal(two.spoken, [
    'Sky Resort Golf Club, Үр дүн · Шууд', '1-р флайт', 'f1p01 – f1p02: f1p01 1 UP', 'f1p03 – f1p04: f1p03 1 UP',
    '2-р флайт', 'f2p01 – f2p02: f2p01 1 UP', 'f2p03 – f2p04: f2p03 1 UP',
  ].join(', '));
  // One flight of eight: four matches still stand tall, with no number over them.
  const eight = drawn(pairs(1, 8));
  assert.deepEqual([matches(eight).tall, matches(eight).pairs, matches(eight).flights[0].label, matches(eight).flights[0].matches.length], [true, false, null, 4]);
  assert.equal(bodyHeight(eight.body), 4 * PICTURE.matchTall + 3 * PICTURE.matchGap);
  // A flight with no match begun has no number on the picture, and the others keep theirs.
  const second = drawn(pairs(2, 4, { scores: { f2p01: holes(4), f2p02: holes(5) } }));
  assert.deepEqual(matches(second).flights.map(f => [f.label, f.matches.length]), [['2-р флайт', 1]]);
  // A game of one flight says no number, though an empty flight stands before it.
  const lone = drawn(MATCH({ groups: [[], [P('a', 'Анар'), P('b', 'Болд')]], scores: { a: holes(4), b: holes(5) } }));
  assert.deepEqual(matches(lone).flights.map(f => [f.key, f.label, f.matches.map(m => m.key)]), [['f2', null, ['2:a+b']]]);
  // A flight plays in the order set for it, and for it alone: the second's first against its third, both level.
  const order = drawn(pairs(2, 4, { pairing: { 1: ['f2p01', 'f2p03', 'f2p02', 'f2p04'] } }));
  assert.deepEqual(matches(order).flights.map(f => f.matches.map(m => [m.key, m.result])), [
    [['1:f1p01+f1p02', '1 UP'], ['1:f1p03+f1p04', '1 UP']],
    [['2:f2p01+f2p03', 'AS'], ['2:f2p02+f2p04', 'AS']],
  ]);
  // Three flights, of two matches, one and one: 3 × 14 + 4 × 48 + 6 + 2 × 6 is the room to the unit, and they
  // stand tall.
  const exact = drawn(sized([4, 2, 2]));
  assert.deepEqual([matches(exact).tall, matches(exact).more, matches(exact).flights.map(f => f.matches.length)], [true, null, [2, 1, 1]]);
  assert.deepEqual([bodyHeight(exact.body), pictureRoom(exact)], [252, 252]);
});

test('too many matches to stand tall: a line each; too many for that: as many as fit, and the rest counted', () => {
  // Three flights of two matches: 3 × (14 + 2 × 32) + 2 × 6.
  const three = drawn(pairs(3, 4));
  assert.deepEqual([matches(three).tall, matches(three).pairs, matches(three).more], [false, false, null]);
  assert.deepEqual(matches(three).flights.map(f => f.matches.length), [2, 2, 2]);
  assert.equal(bodyHeight(three.body), 246);
  // Four flights: the first two whole, one match of the third, and three counted.
  const four = drawn(pairs(4, 4));
  assert.deepEqual([matches(four).tall, matches(four).more], [false, '+3 матч']);
  assert.deepEqual(matches(four).flights.map(f => [f.label, f.matches.length]), [['1-р флайт', 2], ['2-р флайт', 2], ['3-р флайт', 1]]);
  // A flight that is cut shows its first matches.
  assert.deepEqual(matches(four).flights[2].matches.map(m => m.key), ['3:f3p01+f3p02']);
  assert.equal(bodyHeight(four.body), 2 * 78 + 6 + 6 + 14 + 32 + PICTURE.more);
  // One flight of ten is five matches, a line each; of sixteen, seven lines and one counted.
  const ten = drawn(pairs(1, 10));
  assert.deepEqual([matches(ten).tall, matches(ten).more, matches(ten).flights[0].matches.length], [false, null, 5]);
  const sixteen = drawn(pairs(1, 16));
  assert.deepEqual([matches(sixteen).tall, matches(sixteen).more, matches(sixteen).flights[0].matches.length], [false, '+1 матч', 7]);
  assert.deepEqual(matches(sixteen).flights[0].matches.map(m => m.key), Array.from({ length: 7 }, (_, i) => `1:f1p${no(2 * i)}+f1p${no(2 * i + 1)}`));
  assert.equal(bodyHeight(sixteen.body), 7 * PICTURE.match + PICTURE.more);
  // A flight's number never stands over no match: where only its number would fit, the flight is counted whole.
  const tight = drawn(sized([12, 4]));
  assert.deepEqual(matches(tight).flights.map(f => [f.label, f.matches.length]), [['1-р флайт', 6]]);
  assert.equal(matches(tight).more, '+2 матч');
});

test('the team formats: a team\'s match is taller, so fewer stand tall, and fewer fit', () => {
  /** `n` flights of four in Four-Ball, the first team of each two up after two holes. */
  const teams = (n: number, size = 4) => {
    const groups = Array.from({ length: n }, (_, f) => Array.from({ length: size }, (_, i) => P(`f${f + 1}p${no(i)}`)));
    return game({
      format: 'fourball', hcp: undefined, finishedAt: undefined, groups,
      scores: Object.fromEntries(groups.flat().map(p => [p.id, holes(...(Math.floor((Number(p.id.slice(-2)) - 1) / 2) % 2 ? [5, 4] : [4, 3]))])),
    });
  };
  // Three flights, a match each: 3 × (14 + 56) + 2 × 6.
  const three = drawn(teams(3));
  assert.deepEqual([matches(three).tall, matches(three).pairs, matches(three).more], [true, true, null]);
  assert.deepEqual(matches(three).flights.map(f => [f.label, f.matches.map(m => [m.a.names, m.a.up, m.result, m.b.names])]), [
    ['1-р флайт', [[['f1p01', 'f1p02'], true, '2 UP', ['f1p03', 'f1p04']]]],
    ['2-р флайт', [[['f2p01', 'f2p02'], true, '2 UP', ['f2p03', 'f2p04']]]],
    ['3-р флайт', [[['f3p01', 'f3p02'], true, '2 UP', ['f3p03', 'f3p04']]]],
  ]);
  assert.equal(bodyHeight(three.body), 222);
  // Four: too tall in frames (4 × 70 + 18), close they fit: 4 × (14 + 40) + 3 × 6.
  const four = drawn(teams(4));
  assert.deepEqual([matches(four).tall, matches(four).pairs, matches(four).more], [false, true, null]);
  assert.equal(bodyHeight(four.body), 234);
  // Five: four flights and the line that counts the fifth's match.
  const five = drawn(teams(5));
  assert.deepEqual([matches(five).tall, matches(five).pairs, matches(five).more], [false, true, '+1 матч']);
  assert.deepEqual(matches(five).flights.map(f => f.label), ['1-р флайт', '2-р флайт', '3-р флайт', '4-р флайт']);
  assert.equal(bodyHeight(five.body), 234 + PICTURE.more);
  // One flight of sixteen is four matches, tall: 4 × 56 + 3 × 6. Of twenty, five, close; of twenty-eight, five and two counted.
  const sixteen = drawn(teams(1, 16));
  assert.deepEqual([matches(sixteen).tall, matches(sixteen).flights[0].matches.length, bodyHeight(sixteen.body)], [true, 4, 242]);
  const twenty = drawn(teams(1, 20));
  assert.deepEqual([matches(twenty).tall, matches(twenty).more, matches(twenty).flights[0].matches.length, bodyHeight(twenty.body)], [false, null, 5, 5 * PICTURE.matchPairs]);
  const many = drawn(teams(1, 28));
  assert.deepEqual([matches(many).tall, matches(many).more, matches(many).flights[0].matches.length], [false, '+2 матч', 5]);
  assert.equal(bodyHeight(many.body), 5 * PICTURE.matchPairs + PICTURE.more);
  // Two flights of eight are two matches each. By a single's measure they would stand tall (238 units); by a
  // team's they are 270, and stand close: 2 × (14 + 2 × 40) + 6.
  const eights = drawn(teams(2, 8));
  assert.deepEqual([matches(eights).tall, matches(eights).pairs, matches(eights).more, matches(eights).flights.map(f => f.matches.length)], [false, true, null, [2, 2]]);
  assert.equal(bodyHeight(eights.body), 194);
  // A game of two flights with a match begun in one alone: its number over four tall matches is 14 + 242, four
  // units more than the room, so they stand close.
  const beside = drawn(shaped('fourball', [16, 4], [1]));
  assert.deepEqual([matches(beside).tall, matches(beside).more, matches(beside).flights.map(f => [f.label, f.matches.length])], [false, null, [['1-р флайт', 4]]]);
  assert.equal(bodyHeight(beside.body), 14 + 4 * 40);
});

test('matches stand tall while that fits, close while that does, and are cut so that one more would not fit', () => {
  // The measures as the picture draws them: the room; a flight's number and the room between two flights; a match
  // tall, the room between two, and a match close — a single's and a team's; the line that counts.
  const ROOM = 252, NUMBER = 14, BETWEEN = 6, MORE = 14;
  const ROW = { match: { tall: 48, gap: 6, close: 32, of: 2 }, fourball: { tall: 56, gap: 6, close: 40, of: 4 } };
  const seen = { none: 0, tall: 0, close: 0, cut: 0 };
  const check = (format: 'match' | 'fourball', sizes: number[], idle: number[]) => {
    const what = `${format} ${sizes.join('/')}${idle.length ? ` idle ${idle.join()}` : ''}`;
    const r = ROW[format];
    // The flights with a match begun, by their numbers in the game; a number is said once the game has two flights.
    const begun = sizes.map((size, f) => ({ f: f + 1, n: idle.includes(f) ? 0 : Math.floor(size / r.of) })).filter(x => x.n > 0);
    const number = sizes.filter(size => size > 0).length > 1 ? NUMBER : 0;
    const p = picture(shaped(format, sizes, idle));
    if (!begun.length) { assert.equal(p, null, what); seen.none += 1; return; }
    assert.ok(p, what);
    const body = matches(p);
    const tall = begun.reduce((sum, x) => sum + number + x.n * r.tall + (x.n - 1) * r.gap, 0) + (begun.length - 1) * BETWEEN;
    const close = begun.reduce((sum, x) => sum + number + x.n * r.close, 0) + (begun.length - 1) * BETWEEN;
    const shown = body.flights.map(f => f.matches.length);
    assert.equal(body.pairs, format === 'fourball', what);
    assert.deepEqual(body.flights.map(f => [f.key, f.label]), begun.slice(0, shown.length).map(x => [`f${x.f}`, number ? `${x.f}-р флайт` : null]), what);
    // A flight's matches are its first ones, in the order they are played.
    const key = (f: number, i: number) => `${f}:${Array.from({ length: r.of }, (_, k) => `f${f}p${no(r.of * i + k)}`).join('+')}`;
    assert.deepEqual(body.flights.map(f => f.matches.map(m => m.key)), begun.slice(0, shown.length).map((x, j) => Array.from({ length: shown[j] }, (_, i) => key(x.f, i))), what);
    assert.ok(bodyHeight(p.body) <= ROOM, `${what}: ${bodyHeight(p.body)}`);
    if (tall <= ROOM || close <= ROOM) {
      const stands = tall <= ROOM;
      assert.deepEqual([body.tall, body.more, shown, bodyHeight(p.body)], [stands, null, begun.map(x => x.n), stands ? tall : close], what);
      seen[stands ? 'tall' : 'close'] += 1;
      return;
    }
    // The flights in their order, each whole but the last one shown, which keeps its first matches.
    seen.cut += 1;
    assert.equal(body.tall, false, what);
    const last = shown.length - 1;
    assert.ok(last >= 0 && shown[last] > 0 && shown[last] <= begun[last].n, what);
    assert.deepEqual(shown.slice(0, last), begun.slice(0, last).map(x => x.n), what);
    const left = begun.reduce((sum, x) => sum + x.n, 0) - shown.reduce((sum, n) => sum + n, 0);
    assert.ok(left > 0, what);
    assert.equal(body.more, `+${left} матч`, what);
    assert.equal(bodyHeight(p.body), shown.reduce((sum, n) => sum + number + n * r.close, 0) + last * BETWEEN + MORE, what);
    // One match more — the cut flight's next, or the next flight's first under its number — would not fit.
    const next = shown[last] < begun[last].n ? r.close : BETWEEN + number + r.close;
    assert.ok(bodyHeight(p.body) + next > ROOM, `${what}: ${bodyHeight(p.body)} has room for one more`);
  };
  for (const format of ['match', 'fourball'] as const) {
    const of = ROW[format].of;
    const sizes = [0, 1, 2, 4, 7, 14].map(n => n * of);
    const shapes: number[][] = [[]];
    for (let flights = 1; flights <= 4; flights++) {
      for (const before of shapes.filter(x => x.length === flights - 1)) for (const size of sizes) shapes.push([...before, size]);
    }
    for (const shape of shapes) {
      check(format, shape, []);
      // A flight that has not begun: the first, or the last.
      if (shape.length > 1) { check(format, shape, [0]); check(format, shape, [shape.length - 1]); }
    }
  }
  assert.ok(seen.none > 50 && seen.tall > 300 && seen.close > 300 && seen.cut > 300, JSON.stringify(seen));
});

test('what stands on the picture is never taller than the room it has', () => {
  const shapes: Game[] = [];
  for (let n = 1; n <= 40; n++) {
    shapes.push(field(n), field(n, { hcp: 10 }), field(n, { format: 'stableford' }), field(n, { format: 'skins' }));
    shapes.push(field(n, { format: 'match' }), field(n, { format: 'fourball' }));
    // One long flight, and flights of two.
    const ids = Array.from({ length: n }, (_, i) => `p${no(i)}`);
    const cards = Object.fromEntries(ids.map((id, i) => [id, round(i % 3)]));
    for (const format of ['stroke', 'match', 'skins', 'stableford', 'fourball']) {
      shapes.push(game({ format, hcp: undefined, groups: [ids.map(id => P(id))], scores: cards }));
      shapes.push(game({ format, hcp: undefined, groups: ids.map((id, i) => (i % 2 ? [] : [P(id), P(ids[i + 1] ?? `x${id}`)])).filter(f => f.length), scores: cards }));
    }
  }
  let made = 0;
  for (const g of shapes) {
    const p = picture(g);
    if (!p) continue;
    made += 1;
    assert.ok(bodyHeight(p.body) <= pictureRoom(p), `${g.format} of ${(g.groups as unknown[][]).flat().length}: ${bodyHeight(p.body)}`);
    // A key is said once among those it stands beside.
    const keys = p.body.kind === 'board' ? p.body.boards.map(b => b.lines.map(l => l.key))
      : p.body.kind === 'matches' ? [p.body.flights.map(f => f.key), ...p.body.flights.map(f => f.matches.map(m => m.key))] : [];
    for (const list of keys) assert.equal(new Set(list).size, list.length);
  }
  assert.ok(made > 300, `pictures made: ${made}`);
});

test('the measures a game\'s matches are laid out by', () => {
  const f = (label: string | null, n: number) => ({ label, matches: Array(n).fill(0) });
  assert.deepEqual([matchRow(true, false), matchRow(true, true), matchRow(false, false), matchRow(false, true)], [48, 56, 32, 40]);
  assert.equal(matchesHeight([], true, false), 0);
  assert.equal(matchesHeight([f(null, 1)], true, false), 48);
  assert.equal(matchesHeight([f(null, 3)], true, false), 3 * 48 + 2 * 6);
  assert.equal(matchesHeight([f('1', 1), f('2', 2)], true, false), 14 + 48 + 6 + 14 + 48 + 6 + 48);
  assert.equal(matchesHeight([f(null, 3)], false, false), 3 * 32);
  assert.equal(matchesHeight([f('1', 1), f('2', 2)], false, false), 14 + 32 + 6 + 14 + 64);
  // A team's two players, a name a line.
  assert.equal(matchesHeight([f(null, 3)], true, true), 3 * 56 + 2 * 6);
  assert.equal(matchesHeight([f('1', 1), f('2', 2)], true, true), 14 + 56 + 6 + 14 + 56 + 6 + 56);
  assert.equal(matchesHeight([f(null, 3)], false, true), 3 * 40);
  assert.equal(matchesHeight([f('1', 1), f('2', 2)], false, true), 14 + 40 + 6 + 14 + 80);
  assert.equal(bodyHeight({ kind: 'matches', flights: [], tall: false, pairs: false, more: null }), 0);
  assert.equal(bodyHeight({ kind: 'matches', flights: [{ key: 'f1', label: 'x', matches: [] }], tall: false, pairs: false, more: '+1' }), 14 + 14);
  // A tournament's boards say no flights left out, and stand as tall as before.
  assert.equal(bodyHeight({ kind: 'board', boards: [] }), 0);
  assert.equal(bodyHeight({ kind: 'board', boards: [], rest: '+1' }), PICTURE.rest);
});

// ---- Names, and records that are not what they should be ----

test('a name is the one the card gives the player', () => {
  // Two of one given name are told apart by the father's initial; a guest goes by the name the game carries, as text.
  const g = game({
    groups: [[P('me'), P('b1'), P('b2')], [P('g1', 'Зочин &amp; найз'), P('n1', '')]],
    scores: { me: round(0), b1: round(1), b2: round(2), g1: round(3), n1: round(4) },
    hcp: undefined,
  });
  const p = drawn(g, { members: { me: MEMBERS.me, b1: { firstName: 'Болд', lastName: 'Бат' }, b2: { firstName: 'Болд', lastName: 'Дорж' } } });
  assert.deepEqual(board(p).champion?.names, ['Тэмүүлэн']);
  assert.deepEqual(lines(p), ['2 Б. Болд +1 73', '3 Д. Болд +2 74', '4 Зочин & найз +3 75', '5 — +4 76']);
});

test('a player stands on a board once, and one whose id can be no key not at all', () => {
  // The same player in two flights, and twice in one; a player with no id; an id every object answers to.
  const odd = [P('me'), P('me'), { name: 'Хэн ч биш' }, P('constructor'), null];
  const g = game({ groups: [odd as never, [P('me'), P('gan')]], hcp: undefined, scores: { ...CARDS, constructor: round(-9) } });
  const p = drawn(g);
  assert.deepEqual(board(p).champion?.names, ['Ганзориг']);
  assert.deepEqual(lines(p), ['2 Тэмүүлэн +13 85']);
  const s = drawn({ ...g, format: 'stableford' });
  assert.deepEqual([board(s).champion?.names, lines(s)], [['Ганзориг'], ['2 Тэмүүлэн 23 85']]);
  // In a format of the flights' own, each flight is taken as it stands, a player once in it.
  const m = drawn({ ...g, format: 'match', holes: 'front9' });
  assert.deepEqual(matches(m).flights.map(f => [f.label, f.matches.map(x => x.key)]), [['2-р флайт', ['2:gan+me']]]);
});

test('a handicap that is no whole number: the figure is said to a tenth', () => {
  // +4 − 9.3 is −5.300000000000001 to a machine, and +13 − 17.36 is −4.359999999999999.
  const p = drawn(game({ hcp: { me: 14, gan: 9.3, nom: 22, bil: 17.36 } }));
  assert.equal(board(p).champion?.total.text, '−5.3');
  assert.deepEqual(lines(p), ['2 Билгүүн −4.4 85', '3 Тэмүүлэн −1 85', '4 Номин +3 97']);
  // Level to a tenth is level: 4 − 9.04 and 13 − 18.02.
  const level = drawn(game({ hcp: { me: 14, gan: 9.04, nom: 22, bil: 18.02 } }));
  assert.deepEqual(board(level).champion?.names, ['Ганзориг', 'Билгүүн']);
  assert.equal(board(level).champion?.total.text, '−5');
  // A plus handicap adds its strokes: level par off −2 is two over.
  const plus = drawn(game({ groups: [[P('a', 'Анар')]], scores: { a: round(0) }, hcp: { a: -2 } }));
  assert.equal(board(plus).champion?.total.text, '+2');
  // On a course with no card the net strokes are said to a tenth too, and level to a tenth is level: 41 − 9.26 is
  // 31.74 and 36 − 4.3 is 31.7.
  const bare = drawn(game({
    location: 'Хүй долоон худаг', holes: 'front9', course: undefined, groups: [[P('me'), P('gan')]], hcp: { me: 9.26, gan: 4.3 },
    scores: { me: holes(5, 4, 5, 4, 5, 4, 5, 4, 5), gan: holes(4, 4, 4, 4, 4, 4, 4, 4, 4) },
  }));
  assert.deepEqual(board(bare).champion?.names, ['Тэмүүлэн', 'Ганзориг']);
  assert.equal(board(bare).champion?.total.text, '31.7');
  assert.deepEqual(lines(bare), []);
});

// ---- English ----

test('the picture in English', () => {
  setLang('en');
  try {
    const p = drawn(game(), { lang: 'en' });
    assert.equal(p.bar, 'Results · Finished');
    assert.equal(p.where, 'May 16 · Saturday · 09:20');
    assert.equal(p.facts, 'Stroke play · 18 holes · PAR 72 · Net');
    assert.equal(board(p).champion?.caption, 'Winner');
    assert.equal(board(p).champion?.under, '76 strokes');
    assert.equal(p.scan, 'Scan for the full results');
    assert.equal(p.spoken, 'Sky Resort Golf Club, Results · Finished, Winner, Ganzorig, −5, 76 strokes'.replace('Ganzorig', 'Ганзориг'));
    const live = drawn(game({ finishedAt: undefined, hcp: undefined, scores: { me: round(2, 12), gan: round(0, 12) } }), { lang: 'en', now: tee + HOUR });
    assert.equal(live.bar, 'Results · Live');
    assert.equal(live.facts, 'Stroke play · 18 holes · PAR 72 · Gross');
    assert.equal(board(live).champion?.caption, 'Leading');
    assert.equal(board(live).champion?.under, '12/18 holes');
    assert.equal(board(drawn(game({ hcp: { me: 18, gan: 9, nom: 22, bil: 18 } }), { lang: 'en' })).champion?.tied, '3 players tied');
    assert.equal(board(drawn(field(11), { lang: 'en' })).more, '+2 players');
    assert.equal(board(drawn(game({ format: 'stableford' }), { lang: 'en' })).champion?.under, 'pts');
    const skins = drawn(SKINS({ scores: { a: holes(4, 4, 4, 3, 5), b: holes(5, 4, 4, 4, 5) } }), { lang: 'en' });
    assert.deepEqual([board(skins).champion?.under, board(skins).more], ['skins', 'Carry 1']);
    const halved = row(drawn(MATCH({ scores: { a: round(0, 9), b: round(0, 9) } }), { lang: 'en' }));
    assert.deepEqual([halved.result, halved.sub], ['Halved', 'Final']);
    assert.equal(row(drawn(MATCH({ scores: { a: holes(5, 4, 4, 3, 5, 4, 4), b: holes(4, 3, 4, 3, 5, 4, 4) } }), { lang: 'en' })).sub, 'Thru 7 · dormie');
    assert.equal(matches(drawn(pairs(4, 4), { lang: 'en' })).more, '+3 matches');
    assert.equal(matches(drawn(pairs(4, 4), { lang: 'en' })).flights[0].label, 'Flight 1');
    assert.equal(matches(drawn(pairs(1, 16), { lang: 'en' })).more, '+1 match');
  } finally {
    setLang('mn');
  }
});
