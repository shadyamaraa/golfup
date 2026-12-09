import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import {
  cardShare, cardStats, playerCard,
  type CardNine, type CardStats, type PlayerCard, type RoundChoice,
} from '../src/play/player-card-model.ts';
import type { Cell, PageViewer } from '../src/play/tournament-model.ts';

// The members who look at a card.
const GAN = { id: 'u_gan', firstName: 'Бат', lastName: 'Ганболд', name: 'Ганболд Бат' };
const TEM = { id: 'u_tem', firstName: 'Дорж', lastName: 'Тэмүүлэн', name: 'Тэмүүлэн Дорж' };
const ENKH = { id: 'u_enkh', firstName: 'Сараа', lastName: 'Энхжин', name: 'Энхжин Сараа' };
const NOBODY = { id: 'u_none', firstName: 'Болд', lastName: 'Цэнд', name: 'Цэнд Болд' };
const ADMIN = { ...NOBODY, role: 'admin' };
const MARSHAL = { ...NOBODY, role: 'marshal' };

// A card on Sky Resort — par 5 4 4 3 5 4 4 3 4 out and 4 4 5 3 4 4 4 3 5 in:
// par on every hole as far as `upto`, the first |toPar| holes one stroke
// under it, or over.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));

type Roster = Record<string, Record<string, unknown>>;
type Draw = Record<string, Record<string, Record<string, unknown>>>;
type Sp = { players: Roster; scores: Record<string, unknown>; groups?: Draw };
type Drawn = Tournament & { sp: Sp };

// Put a draw on a record the way V1's save does: the flights of each round,
// and on every player who stands in one — a team's members with their team —
// the pointer to it.
function draw(tn: Drawn, groups: Draw): Drawn {
  const players = { ...tn.sp.players };
  for (const [round, flights] of Object.entries(groups)) {
    for (const [gid, g] of Object.entries(flights)) {
      for (const pid of Object.keys((g.players || {}) as object)) {
        for (const who of [pid, ...Object.keys((players[pid]?.members || {}) as object)]) {
          if (players[who]) players[who] = { ...players[who], groups: { ...(players[who].groups as object), [round]: gid } };
        }
      }
    }
  }
  return { ...tn, sp: { ...tn.sp, players, groups } };
}

const FIELD = (): Roster => ({
  u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
  u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
  u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
  p_guest: { name: 'John Smith' },
});
// The first round is in and the second is on the course: Ганболд (70) is one
// over after twelve, Тэмүүлэн (69) and the guest (69) level after nine,
// Энхжин (76) not out yet. On the board: the guest and Тэмүүлэн T1 at −3,
// Ганболд third at −1, Энхжин fourth at +4.
const ON_COURSE = () => ({
  u_gan: { 1: card(-2), 2: card(1, 12) },
  u_tem: { 1: card(-3), 2: card(0, 9) },
  u_enkh: { 1: card(4) },
  p_guest: { 1: card(-3), 2: card(0, 9) },
});
// Every card in: Ганболд 70 and 69, Тэмүүлэн 69 and 72, Энхжин 76 and 74, the guest 69 and 73.
const ALL_IN = () => ({
  u_gan: { 1: card(-2), 2: card(-3) },
  u_tem: { 1: card(-3), 2: card(0) },
  u_enkh: { 1: card(4), 2: card(2) },
  p_guest: { 1: card(-3), 2: card(1) },
});
// Two rounds, two flights a round; the second round goes off two tees, and its flights were drawn the other way about.
const TWO = (): Draw => ({
  1: {
    g_1_a: { number: 1, teeTime: '08:00', players: { u_gan: true, u_tem: true } },
    g_1_b: { number: 2, teeTime: '08:10', players: { u_enkh: true, p_guest: true } },
  },
  2: {
    g_2_b: { number: 2, teeTime: '09:10', startHole: 1, players: { u_gan: true, u_tem: true } },
    g_2_a: { number: 1, teeTime: '09:00', startHole: 10, players: { u_enkh: true, p_guest: true } },
  },
});
// Stroke play over two rounds at Sky Resort, both rounds drawn.
const OPEN = ({ scores = ON_COURSE(), players = {}, groups = TWO(), ...extra }: { scores?: object; players?: Roster; groups?: Draw; [k: string]: unknown } = {}): Drawn => draw({
  id: 'tn_open', name: 'UB Open', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-08-21', endDate: '2026-08-22',
  ...extra,
  sp: { players: { ...FIELD(), ...players }, scores: scores as Record<string, unknown> },
}, groups);
// The same field over one round that is not drawn: Ганболд in with 70, Тэмүүлэн one over after five.
const DAY = (extra: Record<string, unknown> = {}): Drawn => OPEN({ rounds: 1, groups: {}, scores: { u_gan: { 1: card(-2) }, u_tem: { 1: card(1, 5) } }, ...extra });
// A course the app holds no card of: no par for each hole, and no stroke index.
const NO_PARS = { course: '', venue: 'Somewhere Else' };

// The card the design draws (07): Б. Тэмүүлэн in the second round of «Хаврын
// цом 2027», twelve holes played, fifth with another on the men's board.
const SPRING = (): Drawn => draw({
  id: 'tn_spring', name: 'Хаврын цом 2027', format: 'stroke', course: 'sky', par: 72, rounds: 2, spDivisions: 'gender',
  startDate: '2027-05-15', endDate: '2027-05-16',
  sp: {
    players: {
      u_tem: { name: 'Б. Тэмүүлэн', userId: 'u_tem', hcp: 14, division: 'male' },
      p_a: { name: 'A', division: 'male' }, p_b: { name: 'B', division: 'male' }, p_c: { name: 'C', division: 'male' },
      p_d: { name: 'D', division: 'male' }, p_e: { name: 'E', division: 'male' }, p_f: { name: 'F', division: 'female' },
    },
    scores: {
      u_tem: { 1: card(1), 2: { 1: 5, 2: 4, 3: 3, 4: 3, 5: 4, 6: 4, 7: 5, 8: 3, 9: 4, 10: 4, 11: 3, 12: 5 } },
      p_a: { 1: card(-5) }, p_b: { 1: card(-4) }, p_c: { 1: card(-3) }, p_d: { 1: card(-2) }, p_e: { 1: card(-1) }, p_f: { 1: card(-9) },
    },
  },
}, { 2: { g4: { number: 4, teeTime: '08:40', startHole: 1, players: { u_tem: true, p_e: true } } } });

// Teams of two. A scramble's team plays one ball; a fourball's members each play their own.
const TEAMS = (format: string, scores: Record<string, unknown>, extra: Record<string, unknown> = {}): Drawn => draw({
  id: 'tn_team', name: 'Team Day', format, course: 'sky', par: 72, rounds: 1, spTeamSize: 2, startDate: '2026-07-11',
  ...extra,
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true } },
      'u_enkh+u_a': { kind: 'team', name: 'Энхжин / А', members: { u_enkh: true, u_a: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, u_a: { name: 'А А', userId: 'u_a', hcp: 10 },
    },
    scores,
  },
}, { 1: { g1: { number: 1, teeTime: '08:00', players: { 'u_gan+u_tem': true, 'u_enkh+u_a': true } } } });
// Ганболд and Тэмүүлэн two under after seven with their one ball; the others one over.
const SCRAMBLE = () => TEAMS('scramble', { 'u_gan+u_tem': { 1: card(-2, 7) }, 'u_enkh+u_a': { 1: card(1, 7) } });
// After six holes Ганболд is one under and Тэмүүлэн two over, their better ball one under; the others level after five.
const FOURBALL = (extra: Record<string, unknown> = {}) => TEAMS('fourball', { u_gan: { 1: card(-1, 6) }, u_tem: { 1: card(2, 6) }, u_enkh: { 1: card(0, 5) }, u_a: { 1: card(1, 5) } }, extra);

type Ask = { choice?: RoundChoice; net?: boolean };
const read = (tn: Tournament, pid: string, viewer: PageViewer = null, ask: Ask = {}) => playerCard(tn, { viewer, pid, t, ...ask });
const cardFor = (tn: Tournament, pid: string, viewer: PageViewer = null, ask: Ask = {}): PlayerCard => {
  const c = read(tn, pid, viewer, ask);
  assert.ok(c, `a card for ${pid}`);
  return c;
};
const statsFor = (tn: Tournament, pid: string, scope: number | 'all'): CardStats => {
  const s = cardStats(tn, { pid, scope, t });
  assert.ok(s, `statistics for ${pid}`);
  return s;
};
const WEB = 'https://ubgolf.club';
const share = (tn: Tournament, pid: string) => cardShare(tn, pid, WEB, t);
// A figure with how it is drawn: red under par, quiet for nothing yet and for level par beside a larger figure.
const figure = (c: Cell) => (c.tone === 'over' ? c.text : `${c.text} (${c.tone})`);
/** The strip as plain words: «Байр T5», «Нийт −1 (under)». */
const strip = (c: PlayerCard) => c.strip.map(x => `${x.label} ${figure({ text: x.value, tone: x.tone })}`);
/** A nine's rows as plain words: the strokes with what each is against par, and the score running under them. */
const strokes = (n: CardNine) => n.cells.map(x => (x.strokes === null ? '.' : `${x.strokes}${x.mark && x.mark !== 'par' ? `:${x.mark}` : ''}`)).join(' ');
const running = (n: CardNine) => (n.running ? n.running.map(r => (r ? r.text : '.')).join(' ') : null);
const sums = (c: { label: string; strokes: string; toPar: Cell | null }[]) => c.map(x => [x.label, x.strokes, x.toPar ? figure(x.toPar) : null]);
const cardOf = (id: string, pid: string, more: Record<string, string> = {}) => ({ pathname: '/play/card/[id]', params: { id, pid, ...more } });
const flightOf = (id: string, round: number, gid: string) => ({ pathname: '/play/flight/[id]', params: { id, round: String(round), gid } });
// Score entry in the app (10), opened by a card: on the round the card shows.
const enterOf = (id: string, round: number, pid: string) => ({ pathname: '/tournament-score/[id]', params: { id, round: String(round), pid } });
const inEnglish = (check: () => void) => {
  setLang('en');
  try { check(); } finally { setLang('mn'); }
};

// ---- The card ----

test('the card the design draws: the head, the strip, the two nines with the score running under them, the sums', () => {
  const c = cardFor(SPRING(), 'u_tem', TEM);
  assert.deepEqual(
    [c.tournamentId, c.kind, c.bar, c.initials, c.name, c.line, c.start],
    ['tn_spring', 'player', 'Тоглогчийн карт · Хаврын цом 2027', 'БТ', 'Б. Тэмүүлэн', 'HCP 14 · Эрэгтэй · 4-р флайт', 'Эхлэх цаг 08:40 · 1-р нүхнээс'],
  );
  // Four men are ahead of him and one is level: fifth with another, on the men's board.
  assert.deepEqual(strip(c), ['Байр T5', 'Нийт −1 (under)', 'R2 −2 (under)', 'Нүх 12']);
  assert.equal(c.spoken, 'Байр T5, Нийт −1, R2 −2, Нүх 12');
  assert.deepEqual([c.stats, c.round, c.rounds], [true, 2, [{ n: 1, label: 'R1', on: false }, { n: 2, label: 'R2', on: true }]]);

  const [front, back] = c.nines;
  assert.deepEqual([front.key, front.sum, front.holes], ['front', 'OUT', [1, 2, 3, 4, 5, 6, 7, 8, 9]]);
  assert.deepEqual([front.pars, front.parTotal, front.si], [[5, 4, 4, 3, 5, 4, 4, 3, 4], 36, [5, 3, 9, 11, 7, 15, 13, 17, 1]]);
  assert.equal(strokes(front), '5 4 3:birdie 3 4:birdie 4 5:bogey 3 4');
  assert.equal(front.total, 35);
  assert.equal(running(front), 'E E −1 −1 −2 −2 −1 −1 −1');
  assert.deepEqual(front.running?.map(r => r?.tone), ['even', 'even', 'under', 'under', 'under', 'under', 'under', 'under', 'under']);
  // The nine's last hole is in: its column says how the round stood there.
  assert.deepEqual(front.runningEnd, { text: '−1', tone: 'under' });

  assert.deepEqual([back.key, back.sum, back.holes], ['back', 'IN', [10, 11, 12, 13, 14, 15, 16, 17, 18]]);
  assert.deepEqual([back.pars, back.parTotal, back.si], [[4, 4, 5, 3, 4, 4, 4, 3, 5], 36, [18, 10, 2, 12, 16, 4, 6, 14, 8]]);
  assert.equal(strokes(back), '4 3:birdie 5 . . . . . .');
  assert.equal(back.total, 12);
  // The score runs on from the first nine, and stops where the strokes do.
  assert.equal(running(back), '−1 −2 −2 . . . . . .');
  assert.equal(back.runningEnd, null);
  assert.deepEqual([front.points, front.pointsTotal, back.points, back.pointsTotal], [null, null, null, null]);

  assert.deepEqual(sums(c.sums), [['OUT', '35', '−1 (under)'], ['IN', '12', '−1 (under)'], ['Нийт', '47', '−2 (under)']]);
  assert.deepEqual([c.legend, c.warn, c.note, c.members, c.team], [true, null, null, [], null]);
  assert.deepEqual(c.flight, { title: '4-р флайт', sub: 'R2 · 08:40 · 1-р нүхнээс', route: flightOf('tn_spring', 2, 'g4') });
  assert.equal(c.printPath, '/spsheet/tn_spring/2/g4');
  // It is the member's own.
  assert.deepEqual([c.mine, c.shareLabel, c.enter], [true, 'Миний үр дүн', enterOf('tn_spring', 2, 'u_tem')]);
});

test('a hole two or more under its par is marked as an eagle is, and one two or more over as a double', () => {
  // A three on the par five, a six and an eight on the par fours, a one on the par three.
  const c = cardFor(OPEN({ scores: { u_gan: { 1: { 1: 3, 2: 6, 3: 8, 4: 1 } } } }), 'u_gan');
  assert.deepEqual(c.nines.map(strokes), ['3:eagle 6:other 8:other 1:eagle . . . . .', '. . . . . . . . .']);
  assert.deepEqual(c.nines.map(running), ['−2 E +4 +2 . . . . .', '. . . . . . . . .']);
  assert.deepEqual(strip(c), ['Байр 1', 'Нийт +2', 'R1 +2', 'Нүх 4']);
});

test('the head: a name that is no word is no name, and a figure can be an initial', () => {
  assert.equal(cardFor({ ...OPEN(), name: 2027 } as unknown as Tournament, 'u_gan').bar, 'Тоглогчийн карт');
  assert.equal(cardFor(OPEN({ name: '  UB Open  ' }), 'u_gan').bar, 'Тоглогчийн карт · UB Open');
  const c = cardFor(OPEN({ players: { p_7: { name: 'Тоглогч 7' } } }), 'p_7');
  assert.deepEqual([c.name, c.initials], ['Тоглогч 7', 'Т7']);
  // A sign is nobody's initial: neither one that stands by itself, nor one a word begins with.
  assert.equal(cardFor(OPEN({ players: { p_dash: { name: 'Бат - Болд' } } }), 'p_dash').initials, 'ББ');
  assert.equal(cardFor(OPEN({ players: { p_sign: { name: '(Бат) «Болд»' } } }), 'p_sign').initials, 'ББ');
  assert.equal(cardFor(OPEN({ players: { p_one: { name: '— Сүхээ —' } } }), 'p_one').initials, 'С');
  // An initial with its full stop is a word of its own, and the word after it may begin with a sign as well.
  assert.equal(cardFor(OPEN({ players: { p_dot: { name: 'Б.«Тэмүүлэн»' } } }), 'p_dot').initials, 'БТ');
  assert.equal(cardFor(OPEN({ players: { p_signs: { name: '— · —' } } }), 'p_signs').initials, '?');
  assert.equal(cardFor(OPEN({ players: { p_two: { name: '((Бат)) --Болд' } } }), 'p_two').initials, 'ББ');
});

test('a card opens on the round it is on, and shows another when the member chooses one', () => {
  // Ганболд is twelve holes into the second round.
  const now = cardFor(OPEN(), 'u_gan', GAN);
  assert.deepEqual([now.round, now.rounds.map(r => r.on)], [2, [false, true]]);
  assert.deepEqual(strip(now), ['Байр 3', 'Нийт −1 (under)', 'R2 +1', 'Нүх 12']);
  assert.deepEqual([now.line, now.start], ['HCP 8 · 2-р флайт', 'Эхлэх цаг 09:10 · 1-р нүхнээс']);
  assert.deepEqual(now.nines.map(strokes), ['6:bogey 4 4 3 5 4 4 3 4', '4 4 5 . . . . . .']);
  assert.deepEqual(now.nines.map(running), ['+1 +1 +1 +1 +1 +1 +1 +1 +1', '+1 +1 +1 . . . . . .']);
  assert.deepEqual(now.nines.map(n => [n.total, n.runningEnd]), [[37, { text: '+1', tone: 'over' }], [13, null]]);
  assert.deepEqual(sums(now.sums), [['OUT', '37', '+1'], ['IN', '13', 'E (even)'], ['Нийт', '50', '+1']]);
  assert.deepEqual(now.flight, { title: '2-р флайт', sub: 'R2 · 09:10 · 1-р нүхнээс', route: flightOf('tn_open', 2, 'g_2_b') });

  // The first round: its own strokes, its own flight — and the place and the total are still the board's.
  const first = cardFor(OPEN(), 'u_gan', GAN, { choice: 1 });
  assert.deepEqual([first.round, first.rounds.map(r => r.on)], [1, [true, false]]);
  assert.deepEqual(strip(first), ['Байр 3', 'Нийт −1 (under)', 'R1 −2 (under)', 'Нүх F']);
  assert.deepEqual([first.line, first.start], ['HCP 8 · 1-р флайт', 'Эхлэх цаг 08:00']);
  assert.deepEqual(first.nines.map(strokes), ['4:birdie 3:birdie 4 3 5 4 4 3 4', '4 4 5 3 4 4 4 3 5']);
  assert.deepEqual(first.nines.map(running), ['−1 −2 −2 −2 −2 −2 −2 −2 −2', '−2 −2 −2 −2 −2 −2 −2 −2 −2']);
  assert.deepEqual(first.nines.map(n => n.runningEnd), [{ text: '−2', tone: 'under' }, { text: '−2', tone: 'under' }]);
  assert.deepEqual(sums(first.sums), [['OUT', '34', '−2 (under)'], ['IN', '36', 'E (even)'], ['Нийт', '70', '−2 (under)']]);
  assert.deepEqual(first.flight, { title: '1-р флайт', sub: 'R1 · 08:00', route: flightOf('tn_open', 1, 'g_1_a') });
  assert.equal(first.printPath, '/spsheet/tn_open/1/g_1_a');

  // Every round together is the statistics' to count: the card stays on its own round. So does it for a round the tournament has not.
  for (const choice of ['all', null, 3, 0, -1, 1.5, NaN] as RoundChoice[]) {
    assert.deepEqual(cardFor(OPEN(), 'u_gan', GAN, { choice }).round, 2, String(choice));
  }
});

test('a card with no stroke in the round the field is in opens on the last round it has one in; one with none at all, on the field’s round', () => {
  // Энхжин has not gone out in the second round.
  const enkh = cardFor(OPEN(), 'u_enkh', ENKH);
  assert.equal(enkh.round, 1);
  assert.deepEqual(strip(enkh), ['Байр 4', 'Нийт +4', 'R1 +4', 'Нүх F']);
  assert.deepEqual(enkh.nines.map(strokes), ['6:bogey 5:bogey 5:bogey 4:bogey 5 4 4 3 4', '4 4 5 3 4 4 4 3 5']);
  // The round she has yet to play: nothing on it, and nothing said of it.
  const next = cardFor(OPEN(), 'u_enkh', ENKH, { choice: 2 });
  assert.deepEqual(strip(next), ['Байр 4', 'Нийт +4', 'R2 – (none)', 'Нүх – (none)']);
  assert.deepEqual([next.line, next.start], ['HCP 20 · 1-р флайт', 'Эхлэх цаг 09:00 · 10-р нүхнээс']);
  assert.deepEqual(next.nines.map(strokes), ['. . . . . . . . .', '. . . . . . . . .']);
  assert.deepEqual(next.nines.map(n => [n.total, running(n), n.runningEnd]), [[null, '. . . . . . . . .', null], [null, '. . . . . . . . .', null]]);
  assert.deepEqual(sums(next.sums), [['OUT', '–', null], ['IN', '–', null], ['Нийт', '–', null]]);
  assert.equal(next.legend, false);

  // Entered late, nothing played, in no flight: the round the field is in, and a dash for everything.
  const late = cardFor(OPEN({ players: { p_late: { name: 'Late Entry', hcp: 5 } } }), 'p_late');
  assert.equal(late.round, 2);
  assert.deepEqual(strip(late), ['Байр – (none)', 'Нийт – (none)', 'R2 – (none)', 'Нүх – (none)']);
  assert.deepEqual([late.initials, late.line, late.start, late.flight, late.printPath, late.legend], ['LE', 'HCP 5', '', null, null, false]);
});

test('one round, read gross against par: the round is the total, and has no cell of its own', () => {
  const c = cardFor(DAY(), 'u_gan');
  assert.deepEqual(strip(c), ['Байр 1', 'Нийт −2 (under)', 'Нүх F']);
  assert.deepEqual([c.rounds, c.line, c.start, c.flight, c.printPath], [[], 'HCP 8', '', null, null]);
  // Read net, in points, or on a course with no par for each hole, the round is not what the total says.
  assert.deepEqual(strip(cardFor(DAY(), 'u_gan', null, { net: true })), ['Байр 2', 'Net −10 (under)', 'R1 −2 (under)', 'Нүх F']);
  assert.deepEqual(strip(cardFor(DAY({ spScoring: 'stableford' }), 'u_gan')), ['Байр 1', 'оноо 46', 'R1 −2 (under)', 'Нүх F']);
  assert.deepEqual(strip(cardFor(DAY(NO_PARS), 'u_gan')), ['Байр 1', 'Нийт −2 (under)', 'R1 70', 'Нүх F']);
});

test('a board read net gives the card its place and its total; the round and the holes stay the strokes played', () => {
  const c = cardFor(OPEN(), 'u_gan', null, { net: true });
  // Net, mid-round: Тэмүүлэн −27, Ганболд −17, Энхжин −16, and the guest with no handicap −3.
  assert.deepEqual(strip(c), ['Байр 2', 'Net −17 (under)', 'R2 +1', 'Нүх 12']);
  assert.deepEqual(c.nines.map(strokes), ['6:bogey 4 4 3 5 4 4 3 4', '4 4 5 . . . . . .']);
  assert.deepEqual(sums(c.sums), [['OUT', '37', '+1'], ['IN', '13', 'E (even)'], ['Нийт', '50', '+1']]);
  // Where nobody has a handicap the board cannot be read net, and the card is not.
  const scratch = OPEN({ players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan' }, u_tem: { name: 'Тэмүүлэн Дорж' }, u_enkh: { name: 'Энхжин Сараа' } } });
  assert.deepEqual(strip(cardFor(scratch, 'u_gan', null, { net: true })), ['Байр 3', 'Нийт −1 (under)', 'R2 +1', 'Нүх 12']);
  assert.equal(cardFor(scratch, 'u_gan', null, { net: true }).line, '2-р флайт');
  // Nor is a tournament played for points.
  assert.deepEqual(strip(cardFor(OPEN({ spScoring: 'stableford' }), 'u_gan', null, { net: true })), ['Байр 2', 'оноо 74', 'R2 +1', 'Нүх 12']);
});

test('a tournament played for points: the total in points, and the points hole by hole under the strokes', () => {
  const c = cardFor(OPEN({ spScoring: 'stableford' }), 'u_gan');
  // 46 points in the first round and 28 so far in the second, off a handicap of 8.
  assert.deepEqual(strip(c), ['Байр 2', 'оноо 74', 'R2 +1', 'Нүх 12']);
  // A stroke comes off on the holes with a stroke index of 8 or less: 1, 2, 5, 9 and 12 of those played.
  assert.deepEqual(c.nines.map(n => [n.points, n.pointsTotal]), [
    [[2, 3, 2, 2, 3, 2, 2, 2, 3], 21],
    [[2, 2, 3, null, null, null, null, null, null], 7],
  ]);
  assert.deepEqual(c.nines.map(running), ['+1 +1 +1 +1 +1 +1 +1 +1 +1', '+1 +1 +1 . . . . . .']);
  assert.equal(c.warn, null);
  // A nine with no hole in has no points to sum.
  const early = cardFor(OPEN({ spScoring: 'stableford', scores: { u_gan: { 1: card(0, 3) } } }), 'u_gan');
  assert.deepEqual(early.nines.map(n => [n.points, n.pointsTotal]), [
    [[3, 3, 2, null, null, null, null, null, null], 8],
    [[null, null, null, null, null, null, null, null, null], null],
  ]);

  // No points at all are still points: plain ink, not the quiet of level par. (A nine on the first, a par five.)
  const none = cardFor(OPEN({ spScoring: 'stableford', scores: { u_gan: { 1: { 1: 9 } } } }), 'u_gan');
  assert.deepEqual(strip(none), ['Байр 1', 'оноо 0', 'R1 +4', 'Нүх 1']);
  assert.deepEqual(none.nines.map(n => n.pointsTotal), [0, null]);

  // On a course with no par for each hole no points can be counted, and the card says so.
  const bare = cardFor(OPEN({ spScoring: 'stableford', ...NO_PARS }), 'u_gan');
  assert.equal(bare.warn, 'Энэ талбайн нүх бүрийн пар бүртгэлгүй тул Stableford оноо бодогдохгүй.');
  assert.deepEqual(strip(bare), ['Байр – (none)', 'оноо – (none)', 'R2 50', 'Нүх 12']);
  assert.deepEqual(bare.nines.map(n => [n.points, n.pointsTotal]), [[null, null], [null, null]]);
});

test('on a course with no par for each hole the card is its strokes alone', () => {
  const c = cardFor(OPEN(NO_PARS), 'u_gan');
  // The board counts the finished round against the tournament's par; the round shown is said in strokes.
  assert.deepEqual(strip(c), ['Байр 3', 'Нийт −2 (under)', 'R2 50', 'Нүх 12']);
  assert.deepEqual(c.nines.map(n => [n.pars, n.parTotal, n.si, n.running, n.runningEnd, n.total]), [
    [null, null, null, null, null, 37], [null, null, null, null, null, 13],
  ]);
  assert.deepEqual(c.nines.map(strokes), ['6 4 4 3 5 4 4 3 4', '4 4 5 . . . . . .']);
  assert.deepEqual(sums(c.sums), [['OUT', '37', null], ['IN', '13', null], ['Нийт', '50', null]]);
  assert.deepEqual([c.legend, c.warn], [false, null]);
});

test('who may go on to enter the card’s strokes: the player, whoever stands in the same flight that round, an official', () => {
  const enterFor = (pid: string, viewer: PageViewer, ask: Ask = {}) => cardFor(OPEN(), pid, viewer, ask).enter;
  // The second round is the one being played, and the card opens on it.
  assert.deepEqual(enterFor('u_gan', GAN), enterOf('tn_open', 2, 'u_gan'));
  assert.deepEqual(enterFor('u_gan', TEM), enterOf('tn_open', 2, 'u_gan'), 'the same flight in the second round');
  assert.equal(enterFor('u_enkh', TEM, { choice: 2 }), null, 'another flight');
  assert.deepEqual(enterFor('p_guest', ENKH, { choice: 2 }), enterOf('tn_open', 2, 'p_guest'));
  assert.equal(enterFor('u_gan', ENKH), null);
  assert.equal(enterFor('u_gan', NOBODY), null, 'a member who is not in the field');
  assert.equal(enterFor('u_gan', null), null, 'nobody signed in');
  assert.equal(enterFor('p_guest', { id: '' } as PageViewer), null, 'a reader with no id is nobody');
  assert.deepEqual(enterFor('u_gan', ADMIN), enterOf('tn_open', 2, 'u_gan'));
  assert.deepEqual(enterFor('p_guest', MARSHAL), enterOf('tn_open', 2, 'p_guest'));
  // The way on is to the round the card shows: the first, where that was chosen — the two stood in one flight then too.
  assert.deepEqual(enterFor('u_gan', TEM, { choice: 1 }), enterOf('tn_open', 1, 'u_gan'));
  // A key that cannot stand in an address of V1's is entered in the app all the same: its keys are only ever compared.
  // A card with no stroke at all opens on the round the field is in — the second — and that is the round entered.
  const odd = OPEN({ players: { 'x y': { name: 'Odd Key' } } });
  assert.deepEqual(cardFor(odd, 'x y', ADMIN).enter, enterOf('tn_open', 2, 'x y'));

  // Whose card it is: «Миний үр дүн» on the member's own, «Хуваалцах» on anybody else's.
  assert.deepEqual([cardFor(OPEN(), 'u_gan', GAN).mine, cardFor(OPEN(), 'u_gan', GAN).shareLabel], [true, 'Миний үр дүн']);
  assert.deepEqual([cardFor(OPEN(), 'u_gan', TEM).mine, cardFor(OPEN(), 'u_gan', TEM).shareLabel], [false, 'Хуваалцах']);
  assert.equal(cardFor(OPEN(), 'u_gan', ADMIN).mine, false);
  assert.equal(cardFor(OPEN(), 'u_gan', null).mine, false);
  // A member the roster keeps under an older key is told by the id on it.
  const old = OPEN({ players: { p_old: { name: 'Цэнд Болд', userId: 'u_none', hcp: 3 } } });
  assert.deepEqual([cardFor(old, 'p_old', NOBODY).mine, cardFor(old, 'p_old', NOBODY).enter], [true, enterOf('tn_open', 2, 'p_old')]);
  assert.equal(cardFor(old, 'p_old', GAN).mine, false);
});

test('one who is out says so where the place would be', () => {
  const wd = cardFor(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'wd' } } }), 'u_tem');
  assert.deepEqual(strip(wd), ['Байр WD (none)', 'Нийт −3 (under)', 'R2 E (even)', 'Нүх 9']);
  const cut = cardFor(OPEN({ scores: ALL_IN(), cutAfterRound: 1, cutSize: 2 }), 'u_enkh');
  assert.deepEqual(strip(cut), ['Байр CUT (none)', 'Нийт +6', 'R2 +2', 'Нүх F']);
  // A status written with spaces round it is the same status, and is said without them.
  const spaced = cardFor(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: ' dq ' } } }), 'u_tem');
  assert.deepEqual([strip(spaced)[0], spaced.spoken], ['Байр DQ (none)', 'Байр DQ, Нийт −3, R2 E, Нүх 9']);
});

test('the flight a card stands in: named in the head, a row to its page, and its card as a sheet to print', () => {
  // A round that is not drawn: no flight is named, and no row leads to one.
  const none = cardFor(OPEN({ groups: {} }), 'u_gan', GAN);
  assert.deepEqual([none.line, none.start, none.flight, none.printPath], ['HCP 8', '', null, null]);
  assert.deepEqual(none.enter, enterOf('tn_open', 2, 'u_gan'));
  // A flight with no number and no tee time is still a flight.
  const bare = cardFor(OPEN({ groups: { 2: { gx: { players: { u_gan: true } } } } }), 'u_gan');
  assert.deepEqual([bare.line, bare.start], ['HCP 8 · Флайт', '']);
  assert.deepEqual(bare.flight, { title: 'Флайт', sub: 'R2', route: flightOf('tn_open', 2, 'gx') });
  assert.equal(bare.printPath, '/spsheet/tn_open/2/gx');
  // One whose key cannot stand in an address of V1's has its page in the app, and no sheet on the site.
  const odd = cardFor(OPEN({ groups: { 2: { 'g x/1': { number: 7, teeTime: '10:00', players: { u_gan: true } } } } }), 'u_gan');
  assert.deepEqual(odd.flight, { title: '7-р флайт', sub: 'R2 · 10:00', route: flightOf('tn_open', 2, 'g x/1') });
  assert.deepEqual([odd.line, odd.start, odd.printPath], ['HCP 8 · 7-р флайт', 'Эхлэх цаг 10:00', null]);
  // One round: the row has no round to say.
  assert.equal(cardFor(SCRAMBLE(), 'u_gan+u_tem').flight?.sub, '08:00');
});

// ---- Teams ----

test('a team that plays one ball has one card, the team’s, with its members named under the holes', () => {
  const c = cardFor(SCRAMBLE(), 'u_gan+u_tem', GAN);
  assert.deepEqual(
    [c.kind, c.bar, c.initials, c.name, c.line, c.start],
    ['team', 'Багийн карт · Team Day', 'ГТ', 'Ганболд / Тэмүүлэн', '1-р флайт', 'Эхлэх цаг 08:00'],
  );
  assert.deepEqual(strip(c), ['Байр 1', 'Нийт −2 (under)', 'Нүх 7']);
  assert.deepEqual(c.nines.map(strokes), ['4:birdie 3:birdie 4 3 5 4 4 . .', '. . . . . . . . .']);
  assert.deepEqual(c.nines.map(n => [n.total, n.runningEnd]), [[27, null], [null, null]]);
  assert.deepEqual(sums(c.sums), [['OUT', '27', '−2 (under)'], ['IN', '–', null], ['Нийт', '27', '−2 (under)']]);
  // The members have no cards of their own, and nothing of their own to show: the ball is the team's.
  assert.deepEqual(c.members, [
    { key: 'u_gan', name: 'Ганболд Бат', you: true, hcp: 'HCP 8', score: null, thru: null, route: null, spoken: 'Ганболд Бат, HCP 8' },
    { key: 'u_tem', name: 'Тэмүүлэн Дорж', you: false, hcp: 'HCP 12', score: null, thru: null, route: null, spoken: 'Тэмүүлэн Дорж, HCP 12' },
  ]);
  assert.deepEqual([c.stats, c.note, c.team, c.legend], [true, null, null, true]);
  // The member's team's card is theirs, and theirs to go on and score.
  assert.deepEqual([c.mine, c.shareLabel, c.enter], [true, 'Миний үр дүн', enterOf('tn_team', 1, 'u_gan+u_tem')]);
  assert.deepEqual([cardFor(SCRAMBLE(), 'u_gan+u_tem', NOBODY).mine, cardFor(SCRAMBLE(), 'u_gan+u_tem', NOBODY).enter], [false, null]);
  assert.deepEqual(cardFor(SCRAMBLE(), 'u_gan+u_tem', ENKH).members.map(m => m.you), [false, false]);
  assert.equal(read(SCRAMBLE(), 'u_gan', GAN), null, 'a member of a team that plays one ball has no card');
});

test('a Four-Ball pair’s card is its better ball, with each member’s own round and the way to their card', () => {
  const c = cardFor(FOURBALL(), 'u_gan+u_tem', GAN);
  assert.deepEqual(
    [c.kind, c.bar, c.initials, c.name, c.line, c.start],
    ['pair', 'Багийн карт · Team Day', 'ГТ', 'Ганболд / Тэмүүлэн', '1-р флайт', 'Эхлэх цаг 08:00'],
  );
  assert.equal(c.note, 'Four-Ball: нүх бүрт хоёр тоглогчийн сайн оноог тооцно.');
  assert.deepEqual(strip(c), ['Байр 1', 'Нийт −1 (under)', 'Нүх 6']);
  // Ганболд 4 4 4 3 5 4 and Тэмүүлэн 6 5 4 3 5 4: the lower on every hole.
  assert.deepEqual(c.nines.map(strokes), ['4:birdie 4 4 3 5 4 . . .', '. . . . . . . . .']);
  assert.deepEqual(c.nines.map(running), ['−1 −1 −1 −1 −1 −1 . . .', '. . . . . . . . .']);
  assert.deepEqual(sums(c.sums), [['OUT', '24', '−1 (under)'], ['IN', '–', null], ['Нийт', '24', '−1 (under)']]);
  assert.deepEqual(c.members, [
    {
      key: 'u_gan', name: 'Ганболд Бат', you: true, hcp: 'HCP 8', score: { text: '−1', tone: 'under' }, thru: '6 нүх',
      route: cardOf('tn_team', 'u_gan', { round: '1' }), spoken: 'Ганболд Бат, HCP 8, −1, 6 нүх',
    },
    {
      key: 'u_tem', name: 'Тэмүүлэн Дорж', you: false, hcp: 'HCP 12', score: { text: '+2', tone: 'over' }, thru: '6 нүх',
      route: cardOf('tn_team', 'u_tem', { round: '1' }), spoken: 'Тэмүүлэн Дорж, HCP 12, +2, 6 нүх',
    },
  ]);
  // Nothing is entered on a pair's card, and nothing counted: its members' cards have both.
  assert.deepEqual([c.stats, c.enter, c.team], [false, null, null]);
  assert.equal(cardFor(FOURBALL(), 'u_gan+u_tem', ADMIN).enter, null);
  assert.deepEqual([c.mine, c.shareLabel], [true, 'Миний үр дүн']);
  assert.deepEqual(c.flight, { title: '1-р флайт', sub: '08:00', route: flightOf('tn_team', 1, 'g1') });
  assert.equal(c.printPath, '/spsheet/tn_team/1/g1');

  // A member who has finished says «F»; one who has not gone out has a dash and nothing more.
  const done = cardFor(TEAMS('fourball', { u_gan: { 1: card(-1) } }), 'u_gan+u_tem');
  assert.deepEqual(done.members.map(m => [m.score, m.thru, m.spoken]), [
    [{ text: '−1', tone: 'under' }, 'F', 'Ганболд Бат, HCP 8, −1, F'],
    [{ text: '–', tone: 'none' }, null, 'Тэмүүлэн Дорж, HCP 12, –'],
  ]);
  // A member with no handicap says none.
  const plain = TEAMS('fourball', { u_gan: { 1: card(-1, 6) } });
  plain.sp.players.u_tem = { name: 'Тэмүүлэн Дорж', userId: 'u_tem' };
  assert.deepEqual(cardFor(plain, 'u_gan+u_tem').members.map(m => [m.hcp, m.spoken]), [['HCP 8', 'Ганболд Бат, HCP 8, −1, 6 нүх'], [null, 'Тэмүүлэн Дорж, –']]);
  // On a course with no par for each hole a member's round is said in strokes.
  assert.deepEqual(cardFor(FOURBALL(NO_PARS), 'u_gan+u_tem').members.map(m => m.score), [{ text: '24', tone: 'over' }, { text: '27', tone: 'over' }]);

  // Read net: the pair's line is the board's, and the way on to its members keeps the reading.
  const net = cardFor(FOURBALL(), 'u_gan+u_tem', null, { net: true });
  assert.deepEqual(strip(net), ['Байр 1', 'Net −6 (under)', 'R1 −1 (under)', 'Нүх 6']);
  assert.deepEqual(net.members.map(m => m.route), [cardOf('tn_team', 'u_gan', { round: '1', net: '1' }), cardOf('tn_team', 'u_tem', { round: '1', net: '1' })]);
  // Asked for net where the board cannot be read so, the way on does not say net either.
  const points = cardFor(FOURBALL({ spScoring: 'stableford' }), 'u_gan+u_tem', null, { net: true });
  assert.deepEqual(points.members.map(m => m.route), [cardOf('tn_team', 'u_gan', { round: '1' }), cardOf('tn_team', 'u_tem', { round: '1' })]);

  // Over two rounds the way on keeps the round shown: the second, which is being played, or the first where that was chosen.
  const two = TEAMS('fourball', { u_gan: { 1: card(-1), 2: card(0, 3) }, u_tem: { 1: card(2), 2: card(0, 3) } }, { rounds: 2 });
  assert.deepEqual(cardFor(two, 'u_gan+u_tem').members.map(m => m.route), [cardOf('tn_team', 'u_gan', { round: '2' }), cardOf('tn_team', 'u_tem', { round: '2' })]);
  assert.deepEqual(cardFor(two, 'u_gan+u_tem', null, { choice: 1 }).members.map(m => m.route), [cardOf('tn_team', 'u_gan', { round: '1' }), cardOf('tn_team', 'u_tem', { round: '1' })]);
  assert.deepEqual(cardFor(two, 'u_gan', null, { choice: 1 }).team?.route, cardOf('tn_team', 'u_gan+u_tem', { round: '1' }));
  assert.deepEqual(cardFor(two, 'u_gan').team?.route, cardOf('tn_team', 'u_gan+u_tem', { round: '2' }));
});

test('a Four-Ball player’s card is their own ball, with a row to the pair it counts for', () => {
  const c = cardFor(FOURBALL(), 'u_gan', ENKH);
  assert.deepEqual([c.kind, c.bar, c.initials, c.line], ['player', 'Тоглогчийн карт · Team Day', 'ГБ', 'HCP 8 · 1-р флайт']);
  // The board ranks pairs: a player has no line of their own, and the strip is the round alone.
  assert.deepEqual(strip(c), ['R1 −1 (under)', 'Нүх 6']);
  assert.equal(c.spoken, 'R1 −1, Нүх 6');
  assert.deepEqual(c.team, { name: 'Ганболд / Тэмүүлэн', sub: 'Багийн карт · Байр 1 · Нийт −1', route: cardOf('tn_team', 'u_gan+u_tem', { round: '1' }) });
  assert.deepEqual([c.members, c.note, c.stats], [[], null, true]);
  // Whoever stands in the flight may go on to score it.
  assert.deepEqual(c.enter, enterOf('tn_team', 1, 'u_gan'));
  // Read net, the row says the pair's net and leads on read net.
  const net = cardFor(FOURBALL(), 'u_gan', null, { net: true });
  assert.deepEqual(net.team, { name: 'Ганболд / Тэмүүлэн', sub: 'Багийн карт · Байр 1 · Net −6', route: cardOf('tn_team', 'u_gan+u_tem', { round: '1', net: '1' }) });
  // Played for points, it says the pair's points.
  assert.equal(cardFor(FOURBALL({ spScoring: 'stableford' }), 'u_gan').team?.sub, 'Багийн карт · Байр 1 · 18 оноо');
  // A pair that is out says so in its place's stead; one with nothing in yet says only what the row is.
  const out = TEAMS('fourball', { u_gan: { 1: card(-1, 6) } });
  out.sp.players['u_gan+u_tem'] = { ...out.sp.players['u_gan+u_tem'], status: ' wd ' };
  assert.equal(cardFor(out, 'u_gan').team?.sub, 'Багийн карт · WD · Нийт −1');
  assert.equal(cardFor(TEAMS('fourball', {}), 'u_gan').team?.sub, 'Багийн карт');
  // A pair whose key is longer than the database holds has no card to lead to.
  const long = 'k'.repeat(769);
  const far = TEAMS('fourball', { u_gan: { 1: card(-1, 6) } });
  far.sp.players = { u_gan: far.sp.players.u_gan, u_tem: far.sp.players.u_tem, [long]: { kind: 'team', name: 'Long Key', members: { u_gan: true, u_tem: true } } };
  assert.deepEqual([cardFor(far, 'u_gan').team?.name, cardFor(far, 'u_gan').team?.route], ['Long Key', null]);
});

test('no card: nobody the roster holds, a tournament that is not stroke play, an id that could lead elsewhere', () => {
  for (const pid of ['u_none', '', 'constructor', '__proto__', 'toString', 'u_gan ', 'U_GAN']) {
    assert.equal(read(OPEN(), pid, GAN), null, pid);
    assert.equal(cardStats(OPEN(), { pid, scope: 'all', t }), null, pid);
    assert.equal(share(OPEN(), pid), null, pid);
  }
  // A cup's roster is not a stroke-play field, and a board typed in from a sheet has no roster at all.
  const cup = { ...OPEN(), format: 'ryder' };
  const sheet = { id: 'tn_sheet', name: 'Autumn Cup 2025', entries: [{ name: 'Бат Ганболд', total: -4, thru: 'F', rounds: [-2, -2] }] };
  for (const tn of [cup, sheet, { id: 'tn_bare' }] as Tournament[]) {
    assert.equal(read(tn, 'u_gan', GAN), null, tn.id);
    assert.equal(cardStats(tn, { pid: 'u_gan', scope: 'all', t }), null, tn.id);
    assert.equal(share(tn, 'u_gan'), null, tn.id);
  }
  for (const id of ['a/b', '../admin', 'tn 1', '', 'constructor']) {
    assert.equal(read({ ...OPEN(), id }, 'u_gan', GAN), null, id);
    assert.equal(share({ ...OPEN(), id }, 'u_gan'), null, id);
  }
});

// ---- The statistics ----

test('the statistics of the round shown: the rounds, how the holes read, the pars apart, the nines, the best hole and the worst', () => {
  const s = statsFor(OPEN(), 'u_gan', 2);
  assert.deepEqual(s.scopes, [{ id: 1, label: 'R1', on: false }, { id: 2, label: 'R2', on: true }, { id: 'all', label: 'Нийт', on: false }]);
  assert.equal(s.empty, null);
  // The list is every round, whatever is counted under it.
  assert.deepEqual(s.rounds, [
    { key: 'r1', round: 1, label: 'R1', strokes: '70', toPar: { text: '−2', tone: 'under' }, thru: 'F', spoken: 'R1, 70, −2, F' },
    { key: 'r2', round: 2, label: 'R2', strokes: '50', toPar: { text: '+1', tone: 'over' }, thru: '12 нүх', spoken: 'R2, 50, +1, 12 нүх' },
  ]);
  // Twelve holes: a bogey and eleven pars. The longest bar is the pars'.
  assert.deepEqual(s.dist, [
    { key: 'eagle', label: 'Eagle', count: 0, share: 0, tone: 'under' },
    { key: 'birdie', label: 'Birdie', count: 0, share: 0, tone: 'under' },
    { key: 'par', label: 'Par', count: 11, share: 1, tone: 'even' },
    { key: 'bogey', label: 'Bogey', count: 1, share: 1 / 11, tone: 'over' },
    { key: 'double', label: 'Double+', count: 0, share: 0, tone: 'over' },
  ]);
  // Holes 4 and 8; 2, 3, 6, 7, 9, 10 and 11; 1 (a six), 5 and 12.
  assert.deepEqual(s.byPar, [
    { key: 'par3', label: 'Пар 3', avg: '3.00', toPar: { text: 'E', tone: 'even' }, holes: '2 нүх' },
    { key: 'par4', label: 'Пар 4', avg: '4.00', toPar: { text: 'E', tone: 'even' }, holes: '7 нүх' },
    { key: 'par5', label: 'Пар 5', avg: '5.33', toPar: { text: '+0.33', tone: 'over' }, holes: '3 нүх' },
  ]);
  assert.deepEqual(sums(s.nines), [['Эхний 9', '37', '+1'], ['Сүүлийн 9', '13', 'E (even)']]);
  assert.deepEqual(s.nines.map(n => n.key), ['front', 'back']);
  // The first of the holes that read best, and the first of those that read worst.
  assert.deepEqual(s.holes, [
    { key: 'best', caption: 'Шилдэг нүх', where: '2-р нүх · пар 4', strokes: '4', word: 'Par', tone: 'even', round: null, spoken: 'Шилдэг нүх, 2-р нүх · пар 4, 4, Par' },
    { key: 'worst', caption: 'Хамгийн муу нүх', where: '1-р нүх · пар 5', strokes: '6', word: 'Bogey', tone: 'over', round: null, spoken: 'Хамгийн муу нүх, 1-р нүх · пар 5, 6, Bogey' },
  ]);
  // No round counted is finished: there is no average of rounds, and no net.
  assert.deepEqual(s.lines, [
    { key: 'hole', label: 'Нүх тутам', value: '4.17', sub: null },
    { key: 'gross', label: 'Gross', value: '50', sub: null },
  ]);
  assert.equal(s.note, null);
  // Three holes in — a par five and two par fours: no par three has been played, and none is listed.
  assert.deepEqual(statsFor(OPEN({ scores: { u_gan: { 1: card(0, 3) } } }), 'u_gan', 1).byPar.map(p => [p.label, p.holes]), [['Пар 4', '2 нүх'], ['Пар 5', '1 нүх']]);
});

test('the statistics of a finished round say its average against the field’s, and its net', () => {
  const s = statsFor(OPEN(), 'u_gan', 1);
  assert.deepEqual(s.scopes.map(x => x.on), [true, false, false]);
  assert.deepEqual(s.dist.map(b => [b.label, b.count, b.share]), [['Eagle', 0, 0], ['Birdie', 2, 0.125], ['Par', 16, 1], ['Bogey', 0, 0], ['Double+', 0, 0]]);
  assert.deepEqual(s.byPar.map(p => [p.label, p.avg, figure(p.toPar), p.holes]), [
    ['Пар 3', '3.00', 'E (even)', '4 нүх'], ['Пар 4', '3.90', '−0.10 (under)', '10 нүх'], ['Пар 5', '4.75', '−0.25 (under)', '4 нүх'],
  ]);
  assert.deepEqual(sums(s.nines), [['Эхний 9', '34', '−2 (under)'], ['Сүүлийн 9', '36', 'E (even)']]);
  assert.deepEqual(s.holes.map(h => [h.where, h.strokes, h.word, h.tone, h.round]), [
    ['1-р нүх · пар 5', '4', 'Birdie', 'under', null], ['3-р нүх · пар 4', '4', 'Par', 'even', null],
  ]);
  // 70 against a field that averaged 71 that round (70, 69, 76, 69); 70 less a handicap of 8.
  assert.deepEqual(s.lines, [
    { key: 'avg', label: 'Дундаж оноо', value: '70.0', sub: 'Талбайн дундаж 71.0' },
    { key: 'hole', label: 'Нүх тутам', value: '3.89', sub: null },
    { key: 'gross', label: 'Gross', value: '70', sub: null },
    { key: 'net', label: 'Net', value: '62', sub: 'HCP 8' },
  ]);
});

test('every round together: the best hole and the worst say their round, and the net waits for every round counted to be finished', () => {
  const s = statsFor(OPEN(), 'u_gan', 'all');
  assert.deepEqual(s.scopes.map(x => x.on), [false, false, true]);
  // Thirty holes: two birdies and sixteen pars, then a bogey and eleven pars.
  assert.deepEqual(s.dist.map(b => [b.count, b.share]), [[0, 0], [2, 2 / 27], [27, 1], [1, 1 / 27], [0, 0]]);
  assert.deepEqual(s.byPar.map(p => [p.avg, figure(p.toPar), p.holes]), [['3.00', 'E (even)', '6 нүх'], ['3.94', '−0.06 (under)', '17 нүх'], ['5.00', 'E (even)', '7 нүх']]);
  assert.deepEqual(sums(s.nines), [['Эхний 9', '71', '−1 (under)'], ['Сүүлийн 9', '49', 'E (even)']]);
  assert.deepEqual(s.holes.map(h => [h.where, h.strokes, h.word, h.round, h.spoken]), [
    ['1-р нүх · пар 5', '4', 'Birdie', 'R1', 'Шилдэг нүх, 1-р нүх · пар 5, 4, Birdie, R1'],
    ['1-р нүх · пар 5', '6', 'Bogey', 'R2', 'Хамгийн муу нүх, 1-р нүх · пар 5, 6, Bogey, R2'],
  ]);
  // 120 strokes are a round and twelve holes: a handicap off the one finished round would leave a figure that is no net.
  assert.deepEqual(s.lines, [
    { key: 'avg', label: 'Дундаж оноо', value: '70.0', sub: 'Талбайн дундаж 71.0' },
    { key: 'hole', label: 'Нүх тутам', value: '4.00', sub: null },
    { key: 'gross', label: 'Gross', value: '120', sub: null },
  ]);

  // Both rounds in: 139 less two handicaps of 8, and 69.5 against a field at 71.5.
  const done = statsFor(OPEN({ scores: ALL_IN() }), 'u_gan', 'all');
  assert.deepEqual(done.lines, [
    { key: 'avg', label: 'Дундаж оноо', value: '69.5', sub: 'Талбайн дундаж 71.5' },
    { key: 'hole', label: 'Нүх тутам', value: '3.86', sub: null },
    { key: 'gross', label: 'Gross', value: '139', sub: null },
    { key: 'net', label: 'Net', value: '123', sub: 'HCP 8' },
  ]);
  assert.deepEqual(done.holes.map(h => [h.where, h.word, h.round]), [['1-р нүх · пар 5', 'Birdie', 'R1'], ['3-р нүх · пар 4', 'Par', 'R1']]);
  // One with no handicap has no net; a handicap that is not whole leaves a net to one decimal.
  assert.deepEqual(statsFor(OPEN({ scores: ALL_IN() }), 'p_guest', 'all').lines.map(l => l.key), ['avg', 'hole', 'gross']);
  const half = statsFor(OPEN({ scores: ALL_IN(), players: { u_gan: { ...FIELD().u_gan, hcp: 8.25 } } }), 'u_gan', 1);
  assert.deepEqual(half.lines.at(-1), { key: 'net', label: 'Net', value: '61.8', sub: 'HCP 8.25' });
  // A scope that is no round of the tournament's counts every round.
  assert.deepEqual(statsFor(OPEN(), 'u_gan', 3).scopes.map(x => x.on), [false, false, true]);
});

test('nothing played in what is counted: the tab says so, and still offers the other rounds', () => {
  const s = statsFor(OPEN(), 'u_enkh', 2);
  assert.deepEqual(s, {
    scopes: [{ id: 1, label: 'R1', on: false }, { id: 2, label: 'R2', on: true }, { id: 'all', label: 'Нийт', on: false }],
    empty: 'Оноо ороогүй байна.', rounds: [], dist: [], byPar: [], nines: [], holes: [], lines: [], note: null,
  });
  assert.equal(statsFor(OPEN(), 'u_enkh', 1).empty, null);
  // A round not played is a dash in the list of rounds.
  assert.deepEqual(statsFor(OPEN(), 'u_enkh', 1).rounds.map(r => [r.label, r.strokes, r.toPar, r.thru, r.spoken]), [
    ['R1', '76', { text: '+4', tone: 'over' }, 'F', 'R1, 76, +4, F'],
    ['R2', '–', { text: '–', tone: 'none' }, '–', 'R2, –, –, –'],
  ]);
});

test('on a course with no par for each hole the statistics are the strokes, and say why', () => {
  const s = statsFor(OPEN(NO_PARS), 'u_gan', 'all');
  assert.deepEqual([s.dist, s.byPar, s.holes], [[], [], []]);
  assert.deepEqual(s.rounds.map(r => [r.strokes, r.toPar, r.thru]), [['70', { text: '–', tone: 'none' }, 'F'], ['50', { text: '–', tone: 'none' }, '12 нүх']]);
  assert.deepEqual(sums(s.nines), [['Эхний 9', '71', null], ['Сүүлийн 9', '49', null]]);
  assert.deepEqual(s.lines.map(l => [l.label, l.value, l.sub]), [['Дундаж оноо', '70.0', 'Талбайн дундаж 71.0'], ['Нүх тутам', '4.00', null], ['Gross', '120', null]]);
  assert.equal(s.note, 'Энэ талбайн нүх бүрийн пар бүртгэлгүй тул дэлгэрэнгүй статистик гарахгүй.');
});

test('a team that plays one ball has statistics; a pair has none; one round has no rounds to choose between', () => {
  const s = statsFor(SCRAMBLE(), 'u_gan+u_tem', 1);
  assert.deepEqual(s.scopes, []);
  assert.deepEqual(s.rounds.map(r => r.spoken), ['R1, 27, −2, 7 нүх']);
  assert.deepEqual(s.dist.map(b => [b.count, b.share]), [[0, 0], [2, 0.4], [5, 1], [0, 0], [0, 0]]);
  assert.deepEqual(s.byPar.map(p => [p.label, p.avg, figure(p.toPar), p.holes]), [
    ['Пар 3', '3.00', 'E (even)', '1 нүх'], ['Пар 4', '3.75', '−0.25 (under)', '4 нүх'], ['Пар 5', '4.50', '−0.50 (under)', '2 нүх'],
  ]);
  assert.deepEqual(sums(s.nines), [['Эхний 9', '27', '−2 (under)'], ['Сүүлийн 9', '–', null]]);
  // One round: the hole does not say which.
  assert.deepEqual(statsFor(SCRAMBLE(), 'u_gan+u_tem', 'all').holes.map(h => h.round), [null, null]);
  assert.deepEqual(s.lines.map(l => [l.label, l.value]), [['Нүх тутам', '3.86'], ['Gross', '27']]);
  assert.equal(cardStats(FOURBALL(), { pid: 'u_gan+u_tem', scope: 1, t }), null);
  assert.equal(statsFor(FOURBALL(), 'u_gan', 1).rounds[0].spoken, 'R1, 24, −1, 6 нүх');
});

// ---- Sharing ----

test('sharing a card says whose it is, where it stands on the board, the tournament’s hashtags, and the link that opens it', () => {
  assert.equal(share(OPEN(), 'u_gan'), 'Ганболд Бат — UB Open\nБайр 3 · −1 (70)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/u_gan');
  assert.equal(share(OPEN({ scores: ALL_IN() }), 'u_gan'), 'Ганболд Бат — UB Open\nБайр 1 · −5 (139)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/u_gan');
  // Level with another, and the organiser's own hashtags.
  assert.equal(share(OPEN({ hashtag: ' #UBOpen2026 #golf ' }), 'u_tem'), 'Тэмүүлэн Дорж — UB Open\nБайр T1 · −3 (69)\n#UBOpen2026 #golf\nhttps://ubgolf.club/#/spcard/tn_open/u_tem');
  // Points are said as points; one who is out by what they are.
  assert.equal(share(OPEN({ spScoring: 'stableford', scores: ALL_IN() }), 'u_gan'), 'Ганболд Бат — UB Open\nБайр 3 · 93 оноо (139)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/u_gan');
  assert.equal(share(OPEN({ players: { u_tem: { ...FIELD().u_tem, status: 'wd' } } }), 'u_tem'), 'Тэмүүлэн Дорж — UB Open\nWD · −3 (69)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/u_tem');
  // No finished round, no strokes to add.
  assert.equal(share(SCRAMBLE(), 'u_gan+u_tem'), 'Ганболд / Тэмүүлэн — Team Day\nБайр 1 · −2\n#UBGolf #TeamDay\nhttps://ubgolf.club/#/spcard/tn_team/u_gan+u_tem');
  // Nothing played: the name, the hashtags and the link.
  assert.equal(share(OPEN({ players: { p_late: { name: 'Late Entry' } } }), 'p_late'), 'Late Entry — UB Open\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/p_late');
  // A tournament with no name.
  assert.equal(share(OPEN({ name: ' ' }), 'u_gan'), 'Ганболд Бат\nБайр 3 · −1 (70)\n#UBGolf\nhttps://ubgolf.club/#/spcard/tn_open/u_gan');
});

test('what is shared is the board as it is read by itself: a pair’s line for its player, and the tournament’s page where the site has no card', () => {
  // A Four-Ball player has no line of their own.
  assert.equal(share(FOURBALL(), 'u_gan'), 'Ганболд Бат — Team Day\nГанболд / Тэмүүлэн: Байр 1 · −1\n#UBGolf #TeamDay\nhttps://ubgolf.club/#/spcard/tn_team/u_gan');
  // The site has no card for a pair.
  assert.equal(share(FOURBALL(), 'u_gan+u_tem'), 'Ганболд / Тэмүүлэн — Team Day\nБайр 1 · −1\n#UBGolf #TeamDay\nhttps://ubgolf.club/#/tournament/tn_team');
  // Nor an address for a key that cannot stand in one.
  const odd = OPEN({ players: { 'x y': { name: 'Odd Key' } }, scores: { ...ON_COURSE(), 'x y': { 1: card(-9) } } });
  assert.equal(share(odd, 'x y'), 'Odd Key — UB Open\nБайр 1 · −9 (63)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/tournament/tn_open');
  // A pair with nothing in yet: nothing to say of it.
  assert.equal(share(TEAMS('fourball', {}), 'u_gan'), 'Ганболд Бат — Team Day\n#UBGolf #TeamDay\nhttps://ubgolf.club/#/spcard/tn_team/u_gan');
});

// ---- English ----

test('the card in English', () => {
  inEnglish(() => {
    const c = cardFor(SPRING(), 'u_tem', TEM);
    assert.deepEqual([c.bar, c.line, c.start], ['Player card · Хаврын цом 2027', 'HCP 14 · Male · Flight 4', 'Tee time 08:40 · from hole 1']);
    assert.deepEqual(strip(c), ['POS T5', 'TOT −1 (under)', 'R2 −2 (under)', 'THRU 12']);
    assert.equal(c.spoken, 'POS T5, TOT −1, R2 −2, THRU 12');
    assert.deepEqual(sums(c.sums), [['OUT', '35', '−1 (under)'], ['IN', '12', '−1 (under)'], ['TOT', '47', '−2 (under)']]);
    assert.deepEqual([c.shareLabel, cardFor(SPRING(), 'u_tem', GAN).shareLabel], ['My result', 'Share']);
    assert.deepEqual(c.flight, { title: 'Flight 4', sub: 'R2 · 08:40 · from hole 1', route: flightOf('tn_spring', 2, 'g4') });
    assert.equal(cardFor(SPRING(), 'p_f').line, 'Female');

    const pair = cardFor(FOURBALL(), 'u_gan+u_tem');
    assert.deepEqual([pair.bar, pair.note], ['Team card · Team Day', 'Four-Ball: the better score of the two counts on each hole.']);
    assert.deepEqual(pair.members.map(m => m.spoken), ['Ганболд Бат, HCP 8, −1, thru 6', 'Тэмүүлэн Дорж, HCP 12, +2, thru 6']);
    assert.equal(cardFor(FOURBALL(), 'u_gan').team?.sub, 'Team card · POS 1 · TOT −1');
    assert.equal(cardFor(FOURBALL({ spScoring: 'stableford' }), 'u_gan').team?.sub, 'Team card · POS 1 · 18 pts');
    assert.equal(cardFor(OPEN({ spScoring: 'stableford', ...NO_PARS }), 'u_gan').warn, 'This course has no par for each hole, so Stableford points cannot be counted.');
    assert.deepEqual(strip(cardFor(OPEN({ spScoring: 'stableford' }), 'u_gan')), ['POS 2', 'pts 74', 'R2 +1', 'THRU 12']);
    assert.deepEqual(strip(cardFor(OPEN(), 'u_gan', null, { net: true })), ['POS 2', 'Net −17 (under)', 'R2 +1', 'THRU 12']);
  });
});

test('the statistics and the shared words in English', () => {
  inEnglish(() => {
    const s = statsFor(OPEN({ scores: ALL_IN() }), 'u_gan', 'all');
    assert.deepEqual(s.scopes.map(x => x.label), ['R1', 'R2', 'All']);
    assert.deepEqual(s.byPar.map(p => [p.label, p.holes]), [['Par 3', '8 holes'], ['Par 4', '20 holes'], ['Par 5', '8 holes']]);
    assert.deepEqual(s.nines.map(n => n.label), ['Front 9', 'Back 9']);
    assert.deepEqual(s.holes.map(h => h.spoken), ['Best hole, Hole 1 · par 5, 4, Birdie, R1', 'Worst hole, Hole 3 · par 4, 4, Par, R1']);
    assert.deepEqual(s.lines.map(l => [l.label, l.value, l.sub]), [['Scoring avg', '69.5', 'Field avg 71.5'], ['Per hole', '3.86', null], ['Gross', '139', null], ['Net', '123', 'HCP 8']]);
    assert.equal(statsFor(OPEN(), 'u_gan', 2).rounds[1].spoken, 'R2, 50, +1, thru 12');
    assert.equal(statsFor(OPEN(), 'u_enkh', 2).empty, 'No scores entered yet.');
    assert.equal(statsFor(OPEN(NO_PARS), 'u_gan', 'all').note, 'This course has no per-hole pars, so the detailed stats stay hidden.');
    assert.equal(share(OPEN({ scores: ALL_IN() }), 'u_gan'), 'Ганболд Бат — UB Open\nPOS 1 · −5 (139)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/u_gan');
    assert.equal(share(OPEN({ spScoring: 'stableford', scores: ALL_IN() }), 'u_gan'), 'Ганболд Бат — UB Open\nPOS 3 · 93 pts (139)\n#UBGolf #UBOpen\nhttps://ubgolf.club/#/spcard/tn_open/u_gan');
  });
});
