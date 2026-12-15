import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Game } from '../src/data/games.ts';
import { setLang, t } from '../src/i18n/index.ts';
import { PAGE, cardSheet, flightSheet } from '../src/play/card-print.ts';
import type { FlightPage } from '../src/play/flights-model.ts';

const P = (id: string, name = id) => ({ id, name });
const holes = (...strokes: number[]) => ({ holes: Object.fromEntries(strokes.map((s, i) => [i + 1, s]).filter(([, s]) => s > 0)) });
const after = new Date('2026-05-16T16:00:00+08:00').getTime();
const LINK = 'https://ubgolf.club/#/scorecard/g1';
const me = { id: 'me', role: 'member' };
const game = (over: Partial<Game> = {}): Game => ({
  id: 'g1', date: '2026-05-16', time: '09:20', location: 'Sky Resort Golf Club',
  createdBy: 'gan', creatorName: 'Ганзориг', groupSize: 4,
  groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо')], [P('nom', 'Номин'), P('bil', 'Билгүүн')]],
  scores: {
    me: holes(6, 4, 5, 3, 5, 5, 4, 4, 6, 5, 5, 6, 2, 5, 6, 5, 3, 6),
    gan: holes(5, 4, 4, 3, 5, 4, 5, 3, 5),
    nom: holes(7, 5, 5, 4, 6, 5, 6, 4, 6, 5, 6, 7, 4, 5, 6, 5, 4, 7),
  },
  hcp: { me: 14, gan: 9, nom: 22 },
  finishedAt: after,
  ...over,
});
const sheet = (g: Game, lang: 'mn' | 'en' = 'mn') => cardSheet(g, { viewer: me, members: {}, t, lang, now: after, link: LINK });
const count = (html: string, part: string) => html.split(part).length - 1;

test('the page is a whole document laid out on A4', () => {
  const html = sheet(game());
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('size: A4'));
  assert.deepEqual(PAGE, { width: 595, height: 842 });
});

test('every flight is printed, each with its two nines, not only the one the screen shows', () => {
  const html = sheet(game());
  assert.equal(count(html, `<h2>${t('flightN', { n: 1 })}</h2>`), 1);
  assert.equal(count(html, `<h2>${t('flightN', { n: 2 })}</h2>`), 1);
  assert.equal(count(html, '<table class="card">'), 4);
  for (const name of ['Тэмка', 'Ганзо', 'Номин', 'Билгүүн']) assert.ok(html.includes(name), name);
  // The game's line names no flight: the page holds them all.
  assert.ok(!html.includes(`· ${t('flightN', { n: 1 })} ·`));
});

test('a game of one flight has no flight heading', () => {
  const html = sheet(game({ groups: [[P('me', 'Тэмка'), P('gan', 'Ганзо')]] }));
  assert.equal(count(html, `<h2>${t('flightN', { n: 1 })}</h2>`), 0);
  assert.equal(count(html, '<table class="card">'), 2);
});

test('a hole carries its mark, the nines their sums, the legend and the contests are there', () => {
  const html = sheet(game());
  assert.ok(html.includes('<span class="m birdie">2</span>'));    // the 13th, a par 3
  assert.ok(html.includes('<span class="m bogey">6</span>'));     // the 1st, a par 5
  assert.ok(html.includes('<span class="m other">7</span>'));     // Номин's 1st
  assert.ok(html.includes('class="legend"'));
  assert.ok(html.includes(t('scReportNet')));
  assert.ok(html.includes(t('scOverall18')));
});

test('the QR code of the page on the web is drawn, and its link written beside it', () => {
  const html = sheet(game());
  assert.ok(/<svg viewBox="0 0 \d+ \d+"[^>]*><path d="M/.test(html));
  assert.ok(html.includes(LINK));
});

test('every word from a record is escaped', () => {
  const html = sheet(game({ location: '<b>Talbai</b>', groups: [[P('me', '<img src=x onerror=alert(1)>'), P('gan', 'A & "B"')]] }));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(!html.includes('<b>Talbai</b>'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('A &amp; &quot;B&quot;'));
});

test('a game with no strokes says so and draws no legend', () => {
  const html = sheet(game({ scores: {}, finishedAt: undefined }));
  assert.ok(html.includes(t('scNoScores')));
  assert.ok(!html.includes('class="legend"'));
});

test('any other format prints its own reading of each flight in place of the contests', () => {
  const html = sheet(game({ format: 'skins' } as Partial<Game>));
  assert.equal(count(html, '<div class="panel">'), 2);
  assert.ok(!html.includes(t('scOverall18')));
});

test('the page speaks the app\'s language', () => {
  setLang('en');
  try {
    const html = sheet(game(), 'en');
    assert.ok(html.includes('<html lang="en">'));
    assert.ok(html.includes('<h2>Flight 2</h2>'));
  } finally {
    setLang('mn');
  }
});

// ---- A tournament's flight ----

const cells = (...strokes: (number | null)[]) => strokes.map(s => ({ strokes: s, mark: s === 3 ? 'birdie' as const : null }));
const FLIGHT: FlightPage = {
  tournamentId: 'tn1', title: '2-р флайт', name: 'Хаврын <нээлт>', state: 'LIVE', mark: 'Шууд', mine: false,
  line: 'R1 · 5-р сарын 15 · 09:10 · 1-р нүхнээс', enter: null, printPath: '/spsheet/tn1/1/g2',
  columns: { who: 'Тоглогч', total: 'Нийт', thru: 'Нүх', gross: null },
  totals: [
    { key: 'player:a', name: 'Бат', you: false, quiet: false, out: false, card: null, total: { text: '−1', tone: 'under' }, thru: '9', gross: null, spoken: '' },
    { key: 'pair:p', name: 'Бат + Дорж', you: false, quiet: true, out: false, card: null, total: { text: 'E', tone: 'even' }, thru: '9', gross: null, spoken: '' },
  ],
  tables: [{
    key: 'front', title: 'Эхний 9 · OUT', sum: 'OUT', holes: [1, 2, 3, 4, 5, 6, 7, 8, 9], pars: [5, 4, 4, 3, 5, 4, 4, 3, 4], parTotal: 36, si: null, current: 4,
    rows: [{ id: 'player:a', name: 'Бат', you: false, quiet: false, cells: cells(5, 4, 3, 3, 5, 4, 4, 3, 4), total: 35 }],
  }],
  legend: true,
} as unknown as FlightPage;

test('a flight is printed with its totals, its nines, and a line to sign under each card that is somebody\'s', () => {
  const html = flightSheet(FLIGHT, { t, link: 'https://ubgolf.club/#/spsheet/tn1/1/g2' });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('Хаврын &lt;нээлт&gt;'));
  assert.ok(html.includes('2-р флайт'));
  assert.equal(count(html, '<table class="card">'), 1);
  assert.equal(count(html, '<div class="sign">'), 1);       // the pair's better ball is nobody's to sign
  assert.ok(html.includes(t('spSignMarker')) && html.includes(t('spSignPlayer')));
  assert.ok(html.includes('class="legend"'));
  assert.ok(html.includes('https://ubgolf.club/#/spsheet/tn1/1/g2'));
  // The hole the flight is on is a screen's: the paper underlines none.
  assert.ok(!html.includes('spg-cur'));
});

test('a flight with nobody in it says so', () => {
  const html = flightSheet({ ...FLIGHT, totals: [], tables: [] } as FlightPage, { t, link: '' });
  assert.ok(html.includes(t('scNoScores')));
  assert.ok(!html.includes('<svg'));
});
