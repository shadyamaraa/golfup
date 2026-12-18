import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coursePars } from '@ubgolf/core/courses';
import type { Tournament } from '../src/data/tournaments.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { cardPicture } from '../src/play/card-picture-model.ts';
import { cardShare } from '../src/play/player-card-model.ts';
import {
  PICTURE, bodyHeight, bodyRoom, cardRoundHeight, pictureRoom, resultsPicture,
  type PictureBody, type PictureNine, type ResultsPicture,
} from '../src/play/results-picture-model.ts';

const day = (s: string) => new Date(`${s}T00:00:00`).getTime();
const HOUR = 3600000;
const V1 = 'https://ubgolf.club';
// A mark a phone can draw.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const SPONSORS = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `Sponsor ${i + 1}`, logo: PNG }));

// A card on Sky Resort — par 5 4 4 3 5 4 4 3 4 out and 4 4 5 3 4 4 4 3 5 in:
// par on every hole as far as `upto`, the first |toPar| holes one stroke
// under it, or over.
const PARS = coursePars('sky') as Record<number, number>;
const card = (toPar = 0, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (i < Math.abs(toPar) ? Math.sign(toPar) : 0)]));
// A card with the holes named set so many strokes from par, and par on the others.
const shaped = (from: Record<number, number>, upto = 18) => Object.fromEntries(
  Array.from({ length: upto }, (_, i) => [i + 1, PARS[i + 1] + (from[i + 1] ?? 0)]));

type Roster = Record<string, Record<string, unknown>>;
type Scores = Record<string, Record<number, Record<string, number>>>;

// Stroke play over three rounds at Sky Resort, 21 to 23 August 2026, in two divisions, every card in and one man
// withdrawn before he played.
//   Men:   Ганболд 70 68 71 = 209, −7; Тэмүүлэн 69 71 72 = 212, −4; the guest 74 73 72 = 219, +3; Бат withdrew.
//   Women: Энхжин 67 71 74 = 212, −4; Наран 72 70 73 = 215, −1.
const THREE = (extra: Record<string, unknown> = {}, scores: Scores | null = null): Tournament => ({
  id: 'tn_three', name: 'Хан-Уул аварга 2026', format: 'stroke', spDivisions: 'gender', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 3, startDate: '2026-08-21', endDate: '2026-08-23',
  ...extra,
  sp: {
    players: {
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8, division: 'male' },
      u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12, division: 'male' },
      p_guest: { name: 'John Smith', division: 'male' },
      u_bat: { name: 'Бат Болд', userId: 'u_bat', hcp: 10, division: 'male', status: 'WD' },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female' },
      u_nar: { name: 'Наран Цэцэг', userId: 'u_nar', hcp: 16, division: 'female' },
    },
    scores: scores ?? {
      u_gan: { 1: card(-2), 2: card(-4), 3: card(-1) },
      u_tem: { 1: card(-3), 2: card(-1), 3: card(0) },
      p_guest: { 1: card(2), 2: card(1), 3: card(0) },
      u_enkh: { 1: card(-5), 2: card(-1), 3: card(2) },
      u_nar: { 1: card(0), 2: card(-2), 3: card(1) },
    },
  },
});
const AFTER_THREE = day('2026-08-24') + 10 * HOUR;
// Its last afternoon: Ганболд twelve holes into the third round and two under for it, Тэмүүлэн level after nine,
// the guest not out yet; the women are in.
const LAST_DAY = (): Scores => ({
  u_gan: { 1: card(-2), 2: card(-4), 3: card(-2, 12) },
  u_tem: { 1: card(-3), 2: card(-1), 3: card(0, 9) },
  p_guest: { 1: card(2), 2: card(1) },
  u_enkh: { 1: card(-5), 2: card(-1), 3: card(2) },
  u_nar: { 1: card(0), 2: card(-2), 3: card(1) },
});
const ON_THREE = day('2026-08-23') + 14 * HOUR;

// A field of `n` over one round on 21 August 2026, the first three under and each after a stroke more; the first
// `level` stand level with the first.
const no = (i: number) => String(i + 1).padStart(2, '0');
const FIELD = (n: number, { level = 1, ...extra }: { level?: number; [k: string]: unknown } = {}): Tournament => {
  const players: Roster = {};
  const scores: Record<string, unknown> = {};
  for (let i = 0; i < n; i++) {
    players[`u_${no(i)}`] = { name: `Тоглогч ${no(i)}`, userId: `u_${no(i)}`, hcp: 10 };
    scores[`u_${no(i)}`] = { 1: card(i < level ? -3 : Math.min(18, i - level - 2)) };
  }
  return {
    id: 'tn_field', name: 'Field Day', format: 'stroke', course: 'sky', venue: 'Sky Resort Golf Club', par: 72, rounds: 1, startDate: '2026-08-21',
    ...extra,
    sp: { players, scores },
  };
};
const AFTER_FIELD = day('2026-08-22') + 10 * HOUR;
const ON_FIELD = day('2026-08-21') + 10 * HOUR;

// Teams of two on 11 July 2026. A scramble's team plays one ball; a Four-Ball's members each play their own.
const TEAMS = (format: string, scores: Record<string, unknown>): Tournament => ({
  id: 'tn_team', name: 'Team Day', format, course: 'sky', venue: 'Sky Resort Golf Club', par: 72, rounds: 1, spTeamSize: 2, startDate: '2026-07-11',
  sp: {
    players: {
      'u_gan+u_tem': { kind: 'team', name: 'Ганболд / Тэмүүлэн', members: { u_gan: true, u_tem: true } },
      'u_enkh+u_a': { kind: 'team', name: 'Энхжин / А', members: { u_enkh: true, u_a: true } },
      u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
      u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, u_a: { name: 'А А', userId: 'u_a', hcp: 10 },
    },
    scores,
  },
});
const AFTER_TEAMS = day('2026-07-12') + 10 * HOUR;
// Ганболд and Тэмүүлэн three under with their one ball, the others one over.
const SCRAMBLE = () => TEAMS('scramble', { 'u_gan+u_tem': { 1: card(-3) }, 'u_enkh+u_a': { 1: card(1) } });
// Ганболд one under and Тэмүүлэн two over, the birdie on a hole where Тэмүүлэн made a bogey: their better ball is
// one under. Of the others Энхжин is level and А one over, on the first: their better ball is level.
const FOURBALL = () => TEAMS('fourball', { u_gan: { 1: card(-1) }, u_tem: { 1: card(2) }, u_enkh: { 1: card(0) }, u_a: { 1: card(1) } });

// Stableford over two rounds on 4 and 5 July 2026, both off scratch — two points for a par, three for a birdie, one
// for a bogey: Ганболд 38 and 36, Тэмүүлэн 35 and 39.
const POINTS = (): Tournament => ({
  id: 'tn_stb', name: 'Stableford Days', format: 'stroke', spScoring: 'stableford', course: 'sky', venue: 'Sky Resort Golf Club',
  par: 72, rounds: 2, startDate: '2026-07-04', endDate: '2026-07-05',
  sp: {
    players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 0 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 0 } },
    scores: { u_gan: { 1: card(-2), 2: card(0) }, u_tem: { 1: card(1), 2: card(-3) } },
  },
});
const AFTER_POINTS = day('2026-07-06') + 10 * HOUR;

// A course the app holds no card of: no par for each hole.
const AWAY = (scores: Record<string, unknown>, extra: Record<string, unknown> = {}): Tournament => ({
  id: 'tn_away', name: 'Away Day', format: 'stroke', venue: 'Somewhere Else', par: 72, rounds: 1, startDate: '2026-06-06',
  ...extra,
  sp: { players: { u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 } }, scores },
});
const ON_AWAY = day('2026-06-06') + 12 * HOUR;

type Ask = { round?: number | null; lang?: 'mn' | 'en' };
const make = (tn: Tournament, pid: string, now: number, ask: Ask = {}) => cardPicture(tn, pid, V1, { now, t, ...ask });
const picture = (tn: Tournament, pid: string, now: number, ask: Ask = {}): ResultsPicture => {
  const p = make(tn, pid, now, ask);
  assert.ok(p, `a picture for ${pid}`);
  return p;
};
type CardBody = Extract<PictureBody, { kind: 'card' }>;
const body = (p: ResultsPicture): CardBody => {
  assert.equal(p.body.kind, 'card');
  return p.body as CardBody;
};
const bodyOf = (tn: Tournament, pid: string, now: number, ask: Ask = {}) => body(picture(tn, pid, now, ask));
/** The panel as plain words: the caption, the name, what stands under it, the total with how it is drawn, what is under that. */
const who = (b: CardBody) => {
  const w = b.who;
  assert.deepEqual([w.names.length, w.tied], [1, null]);
  return [w.caption, w.names[0], w.members, w.rounds, w.total.tone === 'over' ? w.total.text : `${w.total.text} (${w.total.tone})`, w.under];
};
/** The tiles as plain words: «Birdie 4*» — the star for the accent — and the mark each draws. */
const tiles = (b: CardBody) => b.tiles.map(x => `${x.word} ${x.count}${x.under ? '*' : ''}`).join(' · ');
const marks = (b: CardBody) => b.tiles.map(x => x.mark);
/** A nine's strokes as plain words, each with what it is against par; a dot for a hole with no stroke in. */
const strokes = (n: PictureNine) => n.cells.map(x => (x.strokes === '' ? '.' : `${x.strokes}${x.mark && x.mark !== 'par' ? `:${x.mark}` : ''}`)).join(' ');
const inEnglish = (check: () => void) => {
  setLang('en');
  try { check(); } finally { setLang('mn'); }
};

// ---- The card ----

test('a card: whose it is, how its holes read, the round hole by hole, what stood out', () => {
  const p = picture(THREE(), 'u_tem', AFTER_THREE);
  const b = body(p);
  // Second of the three men who hold a place, on a board of four with the one who withdrew.
  assert.deepEqual(who(b), ['Байр 2 · Эрэгтэй · 4 тоглогч', 'Тэмүүлэн Дорж', 'HCP 12', 'R1 −3 · R2 −1 · R3 E', '−4 (under)', '212 цохилт']);
  assert.equal(b.first, false);
  // Three birdies in the first round and one in the second; par on every other of the fifty-four holes.
  assert.equal(tiles(b), 'Birdie 4* · Par 50 · Bogey 0 · Double+ 0');
  assert.deepEqual(marks(b), ['birdie', null, 'bogey', 'other']);
  // The round the card is on by itself is the latest it has a stroke in.
  const round = b.round;
  assert.ok(round);
  assert.deepEqual([round.caption, round.sum, round.holeWord, round.parWord, round.pars], ['R3 · Scorecard', '72 · E', 'Нүх', 'Пар', true]);
  const [front, back] = round.nines;
  assert.deepEqual([front.key, front.label, front.holes], ['front', 'OUT', [1, 2, 3, 4, 5, 6, 7, 8, 9]]);
  assert.deepEqual([front.pars, front.parTotal, front.total], [['5', '4', '4', '3', '5', '4', '4', '3', '4'], '36', '36']);
  assert.equal(strokes(front), '5 4 4 3 5 4 4 3 4');
  assert.deepEqual([back.key, back.label, back.holes], ['back', 'IN', [10, 11, 12, 13, 14, 15, 16, 17, 18]]);
  assert.deepEqual([back.pars, back.parTotal, back.total], [['4', '4', '5', '3', '4', '4', '4', '3', '5'], '36', '36']);
  assert.equal(strokes(back), '4 4 5 3 4 4 4 3 5');
  // The best of his three rounds; and of the two other men with a place, one stands below him.
  assert.equal(b.note, 'Шилдэг тойрог: R1 −3 · оролцогчдын 50%-иас дээр');
  assert.equal(p.spoken, 'Хан-Уул аварга 2026, Үр дүн · Албан ёсны дүн, Тэмүүлэн Дорж, Байр 2 · Эрэгтэй · 4 тоглогч, HCP 12, R1 −3 · R2 −1 · R3 E, −4, 212 цохилт');
});

test('the head, the sponsors and the foot are the results\' own picture\'s; the link is the card\'s', () => {
  const tn = THREE({ logo: PNG, sponsors: SPONSORS(6), hashtag: '#KhanUul' });
  const p = picture(tn, 'u_tem', AFTER_THREE);
  const whole = resultsPicture(tn, V1, { now: AFTER_THREE, t });
  assert.ok(whole);
  for (const key of ['brand', 'bar', 'name', 'where', 'facts', 'logo', 'final', 'sponsorsTitle', 'sponsors', 'site', 'hashtags', 'scan'] as const) {
    assert.deepEqual(p[key], whole[key], key);
  }
  assert.deepEqual([p.brand, p.bar, p.name, p.final], ['UB Golf', 'Үр дүн · Албан ёсны дүн', 'Хан-Уул аварга 2026', true]);
  assert.deepEqual(p.sponsors.map(s => s.name), ['Sponsor 1', 'Sponsor 2', 'Sponsor 3', 'Sponsor 4']);
  assert.deepEqual([p.link, whole.link], ['https://ubgolf.club/#/spcard/tn_three/u_tem', 'https://ubgolf.club/#/tnresult/tn_three']);
  // While it is played the head says how far the results have got, as the results' picture does.
  const live = picture(THREE({}, LAST_DAY()), 'u_tem', ON_THREE);
  assert.deepEqual([live.bar, live.final], [resultsPicture(THREE({}, LAST_DAY()), V1, { now: ON_THREE, t })?.bar, false]);
});

test('the one who leads has the cup; the frame is the accent\'s once the tournament is over, and the place says it all', () => {
  const won = picture(THREE(), 'u_gan', AFTER_THREE);
  assert.deepEqual([body(won).first, won.final], [true, true]);
  assert.deepEqual(who(body(won)), ['Байр 1 · Эрэгтэй · 4 тоглогч', 'Ганболд Бат', 'HCP 8', 'R1 −2 · R2 −4 · R3 −1', '−7 (under)', '209 цохилт']);
  // Everybody else stands below the one who leads alone: the line names the best round, and no share of the field.
  assert.equal(body(won).note, 'Шилдэг тойрог: R2 −4');
  // The panel is the one the results' own picture names the leader in.
  const whole = resultsPicture(THREE(), V1, { now: AFTER_THREE, t });
  assert.ok(whole && whole.body.kind === 'board');
  const lead = whole.body.boards[0].champion;
  assert.ok(lead);
  const w = body(won).who;
  assert.deepEqual([w.names, w.rounds, w.total, w.under], [lead.names, lead.rounds, lead.total, lead.under]);
  // Leading while it is played: first, in a frame that is not the accent's yet.
  const leads = picture(THREE({}, LAST_DAY()), 'u_gan', ON_THREE);
  assert.deepEqual([body(leads).first, leads.final], [true, false]);
  // Each board has its own first.
  assert.deepEqual([bodyOf(THREE(), 'u_enkh', AFTER_THREE).first, bodyOf(THREE(), 'u_nar', AFTER_THREE).first], [true, false]);
  assert.equal(bodyOf(THREE(), 'u_enkh', AFTER_THREE).who.caption, 'Байр 1 · Эмэгтэй · 2 тоглогч');
});

test('two level in first place are both first, and each is ahead of the rest', () => {
  // Three under, three under, two under, one under, level: the first two share the lead.
  const tn = FIELD(5, { level: 2 });
  const a = bodyOf(tn, 'u_01', AFTER_FIELD);
  const b = bodyOf(tn, 'u_02', AFTER_FIELD);
  assert.deepEqual([a.who.caption, a.first, b.who.caption, b.first], ['Байр T1 · 5 тоглогч', true, 'Байр T1 · 5 тоглогч', true]);
  // Three of the four others stand below each of them.
  assert.deepEqual([a.note, b.note], ['Оролцогчдын 75%-иас дээр', 'Оролцогчдын 75%-иас дээр']);
});

test('ahead of how much of the field: those with a place who stand below, of the others with a place', () => {
  const said = (tn: Tournament, pid: string, now = AFTER_FIELD) => bodyOf(tn, pid, now).note;
  // Five a stroke apart: the leader says nothing, then 75, 50 and 25 of a hundred, and the last says nothing.
  const five = FIELD(5);
  assert.deepEqual(['u_01', 'u_02', 'u_03', 'u_04', 'u_05'].map(pid => said(five, pid)), [
    null, 'Оролцогчдын 75%-иас дээр', 'Оролцогчдын 50%-иас дээр', 'Оролцогчдын 25%-иас дээр', null,
  ]);
  // Alone on the board there is nobody to be ahead of.
  assert.equal(said(FIELD(1), 'u_01'), null);
  // The share is a whole number: second of four is ahead of two of the three others.
  assert.equal(said(FIELD(4), 'u_02'), 'Оролцогчдын 67%-иас дээр');
  // Nobody but the leader is said to be ahead of everybody: second of three hundred is ahead of 298 of 299.
  const many = FIELD(300);
  assert.equal(said(many, 'u_02'), 'Оролцогчдын 99%-иас дээр');
  // Less than half of one in a hundred is nothing to say.
  assert.equal(said(many, 'u_299'), null);
  // One who holds no place is ahead of nobody: the one who withdrew stands on the board, and is not counted.
  const gone = THREE({}, { ...LAST_DAY(), u_bat: { 1: card(-9) } });
  assert.equal(bodyOf(gone, 'u_bat', ON_THREE).note, null);
  assert.equal(bodyOf(gone, 'u_tem', ON_THREE).note, 'Шилдэг тойрог: R1 −3 · оролцогчдын 50%-иас дээр');
});

test('the best round is named once two are finished: the lowest, and the earlier of two the same', () => {
  // One round: the total is the round.
  assert.equal(bodyOf(FIELD(3), 'u_02', AFTER_FIELD).note, 'Оролцогчдын 50%-иас дээр');
  // The first of three finished and the second on the course: there is nothing to choose between yet.
  const one = THREE({}, { u_gan: { 1: card(-2), 2: card(-1, 9) }, u_tem: { 1: card(-3) } });
  assert.equal(bodyOf(one, 'u_gan', day('2026-08-22') + 12 * HOUR).note, null);
  // Two finished, the third on the course: the better of the two — the round being played is not one to choose.
  assert.equal(bodyOf(THREE({}, LAST_DAY()), 'u_gan', ON_THREE).note, 'Шилдэг тойрог: R2 −4');
  // Two the same: the earlier.
  const same = THREE({}, { u_gan: { 1: card(-2), 2: card(-2), 3: card(1) }, u_tem: { 1: card(0), 2: card(0), 3: card(0) } });
  assert.equal(bodyOf(same, 'u_gan', AFTER_THREE).note, 'Шилдэг тойрог: R1 −2');
  assert.equal(bodyOf(same, 'u_tem', AFTER_THREE).note, 'Шилдэг тойрог: R1 E');
});

// ---- The place a line has ----

test('one who missed the cut says so where the place would be, and keeps the total', () => {
  // Two rounds, the best two go on after the first: the guest and Тэмүүлэн miss the cut.
  const tn: Tournament = {
    id: 'tn_cut', name: 'Cut Day', format: 'stroke', course: 'sky', par: 72, rounds: 2, cutAfterRound: 1, cutSize: 2, startDate: '2026-08-21', endDate: '2026-08-22',
    sp: {
      players: {
        u_gan: { name: 'Ганболд Бат', userId: 'u_gan', hcp: 8 }, u_tem: { name: 'Тэмүүлэн Дорж', userId: 'u_tem', hcp: 12 },
        u_enkh: { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20 }, p_guest: { name: 'John Smith' },
      },
      scores: { u_gan: { 1: card(-2), 2: card(-1) }, u_enkh: { 1: card(-1), 2: card(0) }, u_tem: { 1: card(3) }, p_guest: { 1: card(5) } },
    },
  };
  const b = bodyOf(tn, 'u_tem', day('2026-08-23') + 10 * HOUR);
  assert.deepEqual(who(b), ['CUT · 4 тоглогч', 'Тэмүүлэн Дорж', 'HCP 12', 'R1 +3 · R2 –', '+3', '75 цохилт']);
  // Holding no place, it is ahead of nobody; and it has one round to its name.
  assert.deepEqual([b.first, b.note], [false, null]);
  assert.equal(b.round?.caption, 'R1 · Scorecard');
  // One who made it is counted among the two with a place.
  assert.deepEqual(who(bodyOf(tn, 'u_enkh', day('2026-08-23') + 10 * HOUR)).slice(0, 2), ['Байр 2 · 4 тоглогч', 'Энхжин Сараа']);
});

test('one who withdrew or was disqualified says so where the total would be', () => {
  // Withdrawn after seven holes of the first round, three over.
  const tn = THREE({}, { ...LAST_DAY(), u_bat: { 1: card(3, 7) } });
  const p = picture(tn, 'u_bat', ON_THREE);
  const b = body(p);
  assert.deepEqual(who(b), ['Эрэгтэй · 4 тоглогч', 'Бат Болд', 'HCP 10', 'R1 +3 · R2 – · R3 –', 'WD (none)', null]);
  assert.deepEqual([b.first, b.note, tiles(b)], [false, null, 'Birdie 0 · Par 4 · Bogey 3 · Double+ 0']);
  assert.equal(p.spoken, 'Хан-Уул аварга 2026, Үр дүн · 3-р тойргийн байдлаар, Бат Болд, Эрэгтэй · 4 тоглогч, HCP 10, R1 +3 · R2 – · R3 –, WD');
  const dq = THREE({}, LAST_DAY());
  (dq.sp!.players as Roster).p_guest = { name: 'John Smith', division: 'male', status: 'dq' };
  assert.deepEqual(who(bodyOf(dq, 'p_guest', ON_THREE)).slice(4), ['DQ (none)', null]);
  // Out after two rounds finished: the better of them is still the card's to name; a share of the field is not.
  assert.equal(bodyOf(dq, 'p_guest', ON_THREE).note, 'Шилдэг тойрог: R2 +1');
  // A board nobody holds a place on still says whose it is and how many it holds, as the results' table of it does:
  // of the two women one withdrew on the first day's ninth, and the other has not played.
  const lone = THREE({}, { ...LAST_DAY(), u_enkh: { 1: card(-1, 9) }, u_nar: {} });
  (lone.sp!.players as Roster).u_enkh = { name: 'Энхжин Сараа', userId: 'u_enkh', hcp: 20, division: 'female', status: 'WD' };
  assert.deepEqual(who(bodyOf(lone, 'u_enkh', ON_THREE)), ['Эмэгтэй · 2 тоглогч', 'Энхжин Сараа', 'HCP 20', 'R1 −1 · R2 – · R3 –', 'WD (none)', null]);
  assert.equal(make(lone, 'u_nar', ON_THREE), null);
});

test('while a round is played, how far round the card is stands under the total', () => {
  const tn = THREE({}, LAST_DAY());
  // Twelve holes into the third round: the strokes of two rounds are not what −8 stands on.
  assert.deepEqual(who(bodyOf(tn, 'u_gan', ON_THREE)), ['Байр 1 · Эрэгтэй · 4 тоглогч', 'Ганболд Бат', 'HCP 8', 'R1 −2 · R2 −4 · R3 −2', '−8 (under)', '12 нүх']);
  // Not out yet in the third: the strokes of the two rounds finished.
  assert.deepEqual(who(bodyOf(tn, 'p_guest', ON_THREE)), ['Байр 3 · Эрэгтэй · 4 тоглогч', 'John Smith', null, 'R1 +2 · R2 +1 · R3 –', '+3', '147 цохилт']);
  // Once the tournament is over nothing is part of the way round: a card left unfinished says the strokes of its
  // rounds finished, as the results say them of the same line.
  assert.equal(bodyOf(tn, 'u_gan', AFTER_THREE).who.under, '138 цохилт');
  const whole = resultsPicture(tn, V1, { now: AFTER_THREE, t });
  assert.ok(whole && whole.body.kind === 'board');
  assert.equal(whole.body.boards[0].champion?.under, '138 цохилт');
  // And while it is played the results leave the strokes of such a leader out, where the card says how far round it is.
  const live = resultsPicture(tn, V1, { now: ON_THREE, t });
  assert.ok(live && live.body.kind === 'board');
  assert.equal(live.body.boards[0].champion?.under, null);
  inEnglish(() => assert.equal(bodyOf(tn, 'u_gan', ON_THREE).who.under, 'thru 12'));
});

test('on a course with no par for each hole: no tiles, no marks, and before a round is finished the strokes so far', () => {
  // Ганболд in with 74; Тэмүүлэн seven holes out in thirty.
  const tn = AWAY({ u_gan: { 1: card(2) }, u_tem: { 1: { 1: 6, 2: 4, 3: 4, 4: 3, 5: 5, 6: 4, 7: 4 } } });
  const done = bodyOf(tn, 'u_gan', ON_AWAY);
  assert.deepEqual(who(done), ['Байр 1 · 2 тоглогч', 'Ганболд Бат', 'HCP 8', null, '+2', '74 цохилт']);
  assert.deepEqual([done.tiles, done.round?.pars, done.note], [[], false, null]);
  assert.ok(done.round);
  assert.deepEqual(done.round.nines.map(n => [n.pars.join(''), n.parTotal, n.total]), [['', '', '38'], ['', '', '36']]);
  assert.equal(strokes(done.round.nines[0]), '6 5 4 3 5 4 4 3 4');
  // The board has nothing for a round part of the way round there: the card's strokes so far, over how many holes.
  const out = picture(tn, 'u_tem', ON_AWAY);
  assert.deepEqual(who(body(out)), ['2 тоглогч', 'Тэмүүлэн Дорж', 'HCP 12', null, '30', '7 нүх']);
  assert.deepEqual([body(out).first, body(out).note], [false, null]);
  assert.equal(strokes(body(out).round!.nines[0]), '6 4 4 3 5 4 4 . .');
  assert.deepEqual([body(out).round!.nines[0].total, body(out).round!.nines[1].total, strokes(body(out).round!.nines[1])], ['30', '', '. . . . . . . . .']);
  assert.equal(out.spoken, 'Away Day, Үр дүн · Явагдаж байна, Тэмүүлэн Дорж, 2 тоглогч, HCP 12, 30, 7 нүх');
});

// ---- The holes ----

test('the tiles count every round\'s holes; an eagle has a tile only where there is one', () => {
  // An eagle and a double in the first round, two birdies and a bogey in the second, a triple in the third.
  const tn = THREE({}, {
    u_gan: { 1: shaped({ 1: -2, 4: 2 }), 2: shaped({ 2: -1, 3: -1, 9: 1 }), 3: shaped({ 18: 3 }) },
    u_tem: { 1: card(0), 2: card(0), 3: card(0) },
  });
  const b = bodyOf(tn, 'u_gan', AFTER_THREE);
  assert.equal(tiles(b), 'Eagle 1* · Birdie 2* · Par 48 · Bogey 1 · Double+ 2');
  assert.deepEqual(marks(b), ['eagle', 'birdie', null, 'bogey', 'other']);
  // The third round hole by hole: the triple at the last is the doubled square.
  assert.equal(strokes(b.round!.nines[1]), '4 4 5 3 4 4 4 3 8:other');
  // The first, asked for: the eagle and the double.
  assert.equal(strokes(bodyOf(tn, 'u_gan', AFTER_THREE, { round: 1 }).round!.nines[0]), '3:eagle 4 4 5:other 5 4 4 3 4');
  // No eagle: four tiles, and a tile of nothing is not the accent's.
  const none = bodyOf(tn, 'u_tem', AFTER_THREE);
  assert.equal(tiles(none), 'Birdie 0 · Par 54 · Bogey 0 · Double+ 0');
  // A hole in one on a par three is an eagle's mark as a card draws it.
  const ace = bodyOf(THREE({}, { u_gan: { 1: shaped({ 4: -2 }) }, u_tem: { 1: card(0) } }), 'u_gan', day('2026-08-21') + 18 * HOUR);
  assert.deepEqual([tiles(ace), strokes(ace.round!.nines[0])], ['Eagle 1* · Birdie 0 · Par 17 · Bogey 0 · Double+ 0', '5 4 4 1:eagle 5 4 4 3 4']);
});

test('the round drawn is the one the card is open on; one with no hole in draws none', () => {
  const tn = THREE({}, LAST_DAY());
  // By itself: the third, twelve holes in. What it came to stands beside its name.
  const third = bodyOf(tn, 'u_gan', ON_THREE).round;
  assert.ok(third);
  assert.deepEqual([third.caption, third.sum], ['R3 · Scorecard', '47 · −2']);
  assert.deepEqual(third.nines.map(strokes), ['4:birdie 3:birdie 4 3 5 4 4 3 4', '4 4 5 . . . . . .']);
  assert.deepEqual(third.nines.map(n => n.total), ['34', '13']);
  // The second, asked for.
  const second = bodyOf(tn, 'u_gan', ON_THREE, { round: 2 }).round;
  assert.ok(second);
  assert.deepEqual([second.caption, second.sum, strokes(second.nines[0])], ['R2 · Scorecard', '68 · −4', '4:birdie 3:birdie 3:birdie 2:birdie 5 4 4 3 4']);
  // The panel and the tiles are the same whichever round is drawn.
  assert.deepEqual(bodyOf(tn, 'u_gan', ON_THREE, { round: 2 }).who, bodyOf(tn, 'u_gan', ON_THREE).who);
  assert.deepEqual(bodyOf(tn, 'u_gan', ON_THREE, { round: 2 }).tiles, bodyOf(tn, 'u_gan', ON_THREE).tiles);
  // The guest is not out in the third: by itself the card is on the second; asked for the third, there is none to draw.
  assert.equal(bodyOf(tn, 'p_guest', ON_THREE).round?.caption, 'R2 · Scorecard');
  const empty = bodyOf(tn, 'p_guest', ON_THREE, { round: 3 });
  assert.deepEqual([empty.round, tiles(empty)], [null, 'Birdie 0 · Par 33 · Bogey 3 · Double+ 0']);
  // A round the tournament does not have is not asked for.
  for (const round of [0, 4, 2.5, -1]) assert.equal(bodyOf(tn, 'u_gan', ON_THREE, { round }).round?.caption, 'R3 · Scorecard', String(round));
});

test('a tournament of one round: no line of rounds, and the round is not summed twice', () => {
  const b = bodyOf(FIELD(3), 'u_01', AFTER_FIELD);
  assert.deepEqual(who(b), ['Байр 1 · 3 тоглогч', 'Тоглогч 01', 'HCP 10', null, '−3 (under)', '69 цохилт']);
  assert.deepEqual([b.round?.caption, b.round?.sum], ['Scorecard', null]);
  // The shared rules call a tournament over the moment its last card is in, whatever the calendar says.
  const today = picture(FIELD(3), 'u_01', ON_FIELD);
  assert.deepEqual([who(body(today)), body(today).first, today.final], [who(b), true, true]);
  // With one card still out it is being played: the same panel for one who is in, and nothing final.
  const out = FIELD(3);
  (out.sp!.scores as Record<string, unknown>).u_03 = { 1: card(0, 12) };
  const playing = picture(out, 'u_01', ON_FIELD);
  assert.deepEqual([who(body(playing)), body(playing).first, playing.final], [who(b), true, false]);
  assert.equal(bodyOf(out, 'u_03', ON_FIELD).who.under, '12 нүх');
  // Two rounds, the field still in its first: no line of rounds yet, but the round says which it is and what it came to.
  const early = THREE({}, { u_gan: { 1: card(-2, 9) }, u_tem: { 1: card(-3) } });
  const first = bodyOf(early, 'u_gan', day('2026-08-21') + 12 * HOUR);
  assert.deepEqual([first.who.rounds, first.round?.caption, first.round?.sum], [null, 'R1 · Scorecard', '34 · −2']);
});

// ---- What fits ----

test('the measures: the panel, the tiles and the round stand beside the sponsors\' strip; the pars and the line need its room', () => {
  const least = PICTURE.champion + PICTURE.gap + PICTURE.cardTiles + PICTURE.gap + cardRoundHeight(false);
  assert.ok(least <= bodyRoom(true), `${least} of ${bodyRoom(true)}`);
  assert.ok(least + (cardRoundHeight(true) - cardRoundHeight(false)) > bodyRoom(true));
  assert.ok(least + PICTURE.cardNote > bodyRoom(true));
  const most = PICTURE.champion + PICTURE.gap + PICTURE.cardTiles + PICTURE.gap + cardRoundHeight(true) + PICTURE.cardNote;
  assert.ok(most <= bodyRoom(false), `${most} of ${bodyRoom(false)}`);
  assert.equal(cardRoundHeight(true) - cardRoundHeight(false), 2 * PICTURE.cardPars);
  // A nine's row is as wide as the picture between its margins: what the row is, nine holes, the sum.
  assert.equal(PICTURE.cardLabel + 9 * (PICTURE.cardCell + PICTURE.cardCellGap) + PICTURE.cardSum, PICTURE.wide - 2 * PICTURE.padX);
  // A mark is drawn inside its cell: the widest is 22 units.
  assert.ok(PICTURE.cardCell >= 24 && PICTURE.cardCells >= 24);
});

test('the pars have their rows, and what stood out its line, where the sponsors leave the room', () => {
  const bare = picture(THREE(), 'u_tem', AFTER_THREE);
  assert.deepEqual([body(bare).round?.pars, body(bare).note !== null, bodyHeight(bare.body), pictureRoom(bare)], [true, true, 248, 252]);
  const sponsored = picture(THREE({ sponsors: SPONSORS(2) }), 'u_tem', AFTER_THREE);
  assert.deepEqual([body(sponsored).round?.pars, body(sponsored).note, bodyHeight(sponsored.body), pictureRoom(sponsored)], [false, null, 214, 216]);
  // The rest is the same picture.
  assert.deepEqual(body(sponsored).who, body(bare).who);
  assert.deepEqual(body(sponsored).tiles, body(bare).tiles);
  assert.deepEqual(body(sponsored).round?.nines, body(bare).round?.nines);
  // With no tiles there is room beside the sponsors for the line, though the course has no pars to give a row.
  const away = AWAY({ u_gan: { 1: card(2) }, u_tem: { 1: card(4) }, u_x: { 1: card(6) } }, { sponsors: SPONSORS(1) });
  (away.sp!.players as Roster).u_x = { name: 'Гурав' };
  const third = picture(away, 'u_tem', ON_AWAY);
  assert.deepEqual([body(third).tiles, body(third).round?.pars, body(third).note], [[], false, 'Оролцогчдын 50%-иас дээр']);
  assert.ok(bodyHeight(third.body) <= pictureRoom(third));
  // With no round to draw, the pars have nothing to stand over.
  const tn = THREE({}, LAST_DAY());
  assert.equal(bodyOf(tn, 'p_guest', ON_THREE, { round: 3 }).note, 'Шилдэг тойрог: R2 +1');
});

test('whatever the field, the rounds and the sponsors, the body never stands taller than its room', () => {
  let made = 0;
  for (const sponsors of [0, 1, 4]) {
    for (const n of [1, 2, 5, 12, 40]) {
      for (const rounds of [1, 2, 4, 9]) {
        // A picture is made from the whole of the results: the largest fields are tried over the fewest rounds.
        if (n * rounds > 110) continue;
        for (const upto of [18, 7]) {
          const players: Roster = {};
          const scores: Record<string, Record<number, unknown>> = {};
          for (let i = 0; i < n; i++) {
            players[`u_${no(i)}`] = { name: `Тоглогч ${no(i)}`, hcp: i, ...(i === 3 ? { status: 'WD' } : {}) };
            scores[`u_${no(i)}`] = {};
            for (let r = 1; r <= rounds; r++) scores[`u_${no(i)}`][r] = shaped({ 1: (i + r) % 7 - 3, 10: (i * r) % 5 - 2 }, r === rounds ? upto : 18);
          }
          const tn: Tournament = {
            id: 'tn_any', name: 'Any Day', format: 'stroke', course: 'sky', par: 72, rounds, startDate: '2026-08-01', endDate: '2026-08-09',
            sponsors: SPONSORS(sponsors), sp: { players, scores },
          };
          // Every card of a small field; of a large one the first, the one who withdrew, one in the middle and the last.
          const pids = Object.keys(players).filter((_, i) => n <= 5 || [0, 3, n >> 1, n - 1].includes(i));
          for (const now of [day('2026-08-09') + 12 * HOUR, day('2026-08-12')]) {
            for (const pid of pids) {
              for (const round of new Set([null, 1, rounds])) {
                const where = `sponsors ${sponsors}, n ${n}, rounds ${rounds}, upto ${upto}, ${pid}, round ${round}`;
                const p = make(tn, pid, now, { round });
                assert.ok(p, where);
                const b = body(p);
                made += 1;
                assert.ok(bodyHeight(p.body) <= pictureRoom(p), `${where}: ${bodyHeight(p.body)} of ${pictureRoom(p)}`);
                assert.ok(b.tiles.length === 4 || b.tiles.length === 5, where);
                assert.ok(b.round, where);
                assert.deepEqual(b.round.nines.map(x => [x.holes.length, x.pars.length, x.cells.length]), [[9, 9, 9], [9, 9, 9]], where);
                // What the tiles count is every hole the card has a stroke in.
                const holes = rounds * 18 - (18 - upto);
                assert.equal(b.tiles.reduce((sum, x) => sum + Number(x.count), 0), holes, where);
                // Beside the sponsors there is room for neither the pars nor the line.
                if (sponsors > 0) assert.deepEqual([b.round.pars, b.note], [false, null], where);
                else assert.equal(b.round.pars, true, where);
              }
            }
          }
        }
      }
    }
  }
  assert.ok(made > 1500, String(made));
});

// ---- Teams ----

test('a team\'s card: its members under its name, and the field counted in teams', () => {
  const p = picture(SCRAMBLE(), 'u_gan+u_tem', AFTER_TEAMS);
  const b = body(p);
  assert.deepEqual(who(b), ['Байр 1 · 2 баг', 'Ганболд / Тэмүүлэн', 'Ганболд Бат · Тэмүүлэн Дорж', null, '−3 (under)', '69 цохилт']);
  assert.deepEqual([b.first, tiles(b), b.note], [true, 'Birdie 3* · Par 15 · Bogey 0 · Double+ 0', null]);
  assert.equal(strokes(b.round!.nines[0]), '4:birdie 3:birdie 3:birdie 3 5 4 4 3 4');
  // A team's card has its page on the web, under the team's key.
  assert.equal(p.link, 'https://ubgolf.club/#/spcard/tn_team/u_gan+u_tem');
  // A member of a team that plays one ball has no card, and no picture.
  assert.equal(make(SCRAMBLE(), 'u_gan', AFTER_TEAMS), null);
  inEnglish(() => assert.equal(bodyOf(SCRAMBLE(), 'u_enkh+u_a', AFTER_TEAMS).who.caption, 'POS 2 · 2 teams'));
  // A board of one team, and of one player, says so in the one's own word.
  const alone = SCRAMBLE();
  const roster = alone.sp!.players as Roster;
  delete roster['u_enkh+u_a']; delete roster.u_enkh; delete roster.u_a;
  delete (alone.sp!.scores as Record<string, unknown>)['u_enkh+u_a'];
  assert.equal(bodyOf(alone, 'u_gan+u_tem', AFTER_TEAMS).who.caption, 'Байр 1 · 1 баг');
  assert.equal(bodyOf(FIELD(1), 'u_01', AFTER_FIELD).who.caption, 'Байр 1 · 1 тоглогч');
  inEnglish(() => assert.deepEqual([bodyOf(alone, 'u_gan+u_tem', AFTER_TEAMS).who.caption, bodyOf(FIELD(1), 'u_01', AFTER_FIELD).who.caption], ['POS 1 · 1 team', 'POS 1 · 1 player']));
});

test('a Four-Ball pair\'s card is its better ball; a pair\'s player has a line of the words alone', () => {
  const p = picture(FOURBALL(), 'u_gan+u_tem', AFTER_TEAMS);
  const b = body(p);
  assert.deepEqual(who(b), ['Байр 1 · 2 баг', 'Ганболд / Тэмүүлэн', 'Ганболд Бат · Тэмүүлэн Дорж', null, '−1 (under)', '71 цохилт']);
  // Ганболд's birdie at the first counts, and his par at the second, where Тэмүүлэн made a bogey.
  assert.equal(tiles(b), 'Birdie 1* · Par 17 · Bogey 0 · Double+ 0');
  assert.equal(strokes(b.round!.nines[0]), '4:birdie 4 4 3 5 4 4 3 4');
  // A pair has no card on V1's site: the link is the tournament's page, as the words link it.
  assert.equal(p.link, 'https://ubgolf.club/#/tournament/tn_team');
  assert.ok(cardShare(FOURBALL(), 'u_gan+u_tem', V1, t)?.endsWith('\nhttps://ubgolf.club/#/tournament/tn_team'));
  // The pair's player stands on no board: no picture, and the words are shared as they were.
  assert.equal(make(FOURBALL(), 'u_gan', AFTER_TEAMS), null);
  assert.ok(cardShare(FOURBALL(), 'u_gan', V1, t));
});

// ---- Points ----

test('Stableford: the points, the word under them, a round in points, and the best round the one with the most', () => {
  const p = picture(POINTS(), 'u_tem', AFTER_POINTS);
  const b = body(p);
  // 35 and 39 are 74: level with Ганболд's 38 and 36.
  assert.deepEqual(who(b), ['Байр T1 · 2 тоглогч', 'Тэмүүлэн Дорж', 'HCP 0', 'R1 35 · R2 39', '74', 'оноо']);
  assert.deepEqual([b.first, b.round?.caption, b.round?.sum], [true, 'R2 · Scorecard', '69 · 39 оноо']);
  assert.equal(b.note, 'Шилдэг тойрог: R2 39 оноо');
  assert.equal(bodyOf(POINTS(), 'u_gan', AFTER_POINTS).note, 'Шилдэг тойрог: R1 38 оноо');
  assert.equal(p.spoken, 'Stableford Days, Үр дүн · Албан ёсны дүн, Тэмүүлэн Дорж, Байр T1 · 2 тоглогч, HCP 0, R1 35 · R2 39, 74 оноо');
  // The strokes and their marks are the card's own, whatever the tournament is played for.
  assert.equal(strokes(b.round!.nines[0]), '4:birdie 3:birdie 3:birdie 3 5 4 4 3 4');
});

// ---- Where there is no picture ----

test('no picture: no card, no results yet, no line on the board, no hole in', () => {
  const tn = THREE();
  // A key that opens no card: nobody the roster holds, and a name every object answers to.
  for (const pid of ['nobody', '', 'constructor', '__proto__']) assert.equal(make(tn, pid, AFTER_THREE), null, pid);
  // The one who withdrew before he played has a card, and nothing on it.
  assert.equal(make(tn, 'u_bat', AFTER_THREE), null);
  assert.ok(cardShare(tn, 'u_bat', V1, t));
  // A tournament still to come has no results, whatever was left on its record.
  assert.equal(make(tn, 'u_tem', day('2026-08-20')), null);
  assert.equal(resultsPicture(tn, V1, { now: day('2026-08-20'), t }), null);
  // An id that could not stand in an address.
  assert.equal(make({ ...tn, id: 'a/b' }, 'u_tem', AFTER_THREE), null);
  // A tournament that is not stroke play has no cards.
  assert.equal(make({ ...tn, format: 'match' }, 'u_tem', AFTER_THREE), null);
  // A record from before scores were kept in the app holds lines, and no cards.
  const sheet: Tournament = { id: 'tn_old', name: 'Old', startDate: '2024-07-06', entries: [{ name: 'Бат Ганболд', total: -4, gross: 140, thru: 'F', rounds: [-2, -2] }] };
  assert.equal(make(sheet, 'u_gan', day('2024-07-08')), null);
  // Nobody has a hole in on the first morning: the results have nothing to show, and so no card has a picture.
  const morning = THREE({}, {});
  assert.equal(make(morning, 'u_tem', day('2026-08-21') + 8 * HOUR), null);
  // One card in, another not: the one with no hole in has none of its own.
  const one = THREE({}, { u_gan: { 1: card(-1, 3) } });
  assert.ok(make(one, 'u_gan', day('2026-08-21') + 9 * HOUR));
  assert.equal(make(one, 'u_tem', day('2026-08-21') + 9 * HOUR), null);
});

test('the link is the card\'s own page on the web; the tournament\'s for a key that cannot stand in an address', () => {
  const tn = FIELD(2);
  (tn.sp!.players as Roster)['x y'] = { name: 'Зайтай Түлхүүр', hcp: 8 };
  (tn.sp!.scores as Record<string, unknown>)['x y'] = { 1: card(1) };
  (tn.sp!.players as Roster)['a/b'] = { name: 'Ташуу Зураас', hcp: 3 };
  (tn.sp!.scores as Record<string, unknown>)['a/b'] = { 1: card(2) };
  for (const pid of ['u_01', 'x y', 'a/b']) {
    const p = picture(tn, pid, AFTER_FIELD);
    // The same link the words carry.
    const words = cardShare(tn, pid, V1, t);
    assert.ok(words);
    assert.equal(p.link, words.split('\n').pop(), pid);
  }
  assert.equal(picture(tn, 'u_01', AFTER_FIELD).link, 'https://ubgolf.club/#/spcard/tn_field/u_01');
  assert.equal(picture(tn, 'a/b', AFTER_FIELD).link, 'https://ubgolf.club/#/tournament/tn_field');
});

test('the picture and the words the same button shares say the same place and the same total', () => {
  for (const [tn, now] of [[THREE(), AFTER_THREE], [THREE({}, LAST_DAY()), ON_THREE], [FIELD(7, { level: 3 }), AFTER_FIELD], [SCRAMBLE(), AFTER_TEAMS], [FOURBALL(), AFTER_TEAMS], [POINTS(), AFTER_POINTS]] as const) {
    for (const pid of Object.keys(tn.sp!.players as Roster)) {
      const p = make(tn, pid, now);
      if (!p) continue;
      const b = body(p);
      const line = cardShare(tn, pid, V1, t)?.split('\n')[1] ?? '';
      const where = `${tn.id} ${pid}: «${line}»`;
      // «Байр T1 · −3 (69)», «Байр 2 · 38 оноо (71)»: the place as the caption says it, and the total.
      const place = b.who.caption.split(' · ')[0];
      if (place.startsWith('Байр ')) assert.ok(line.startsWith(`${place} · `), where);
      if (b.who.total.tone !== 'none') assert.ok(line.includes(b.who.total.text), where);
    }
  }
});

test('the words are the language\'s', () => {
  inEnglish(() => {
    const p = picture(THREE(), 'u_tem', AFTER_THREE, { lang: 'en' });
    const b = body(p);
    assert.deepEqual(who(b), ['POS 2 · Male · 4 players', 'Тэмүүлэн Дорж', 'HCP 12', 'R1 −3 · R2 −1 · R3 E', '−4 (under)', '212 strokes']);
    assert.equal(tiles(b), 'Birdie 4* · Par 50 · Bogey 0 · Double+ 0');
    assert.deepEqual([b.round?.caption, b.round?.sum, b.round?.holeWord, b.round?.parWord], ['R3 · Scorecard', '72 · E', 'Hole', 'Par']);
    assert.equal(b.note, 'Low round: R1 −3 · ahead of 50% of the field');
    assert.deepEqual([p.bar, p.scan, p.sponsorsTitle], ['Results · Official', 'Scan for the full results', 'Sponsors']);
    // A line that begins with the share of the field begins with a capital.
    assert.equal(bodyOf(FIELD(3), 'u_02', AFTER_FIELD).note, 'Ahead of 50% of the field');
    assert.equal(bodyOf(POINTS(), 'u_tem', AFTER_POINTS).note, 'Low round: R2 39 pts');
  });
});
