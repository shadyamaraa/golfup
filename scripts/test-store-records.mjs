// src/store-records.js — what the store hands the pages: a tournament read
// as far as it holds what it should, a game copied as a record is. This file
// says what comes out of each read. Nothing here reads a database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tournamentOf, tournamentsOf, gameOf, gamesOf } from '../src/store-records.js';
import { OPEN, CUP_LIVE, SHEET, ZOO } from './tournament-zoo.mjs';

// A place made to hold an entry under any name at all, as a record handed
// over by a database can.
const withEntry = (key, value, rest = {}) =>
  Object.defineProperty({ ...rest }, key, { value, enumerable: true, writable: true, configurable: true });
const NO_WORD = () => withEntry('toString', 1);

const GAME = () => ({
  id: 'g_1', name: 'Бямба гарагийн тоглолт', status: 'open', createdAt: 1787000000000, date: '2026-08-22', time: '08:10',
  course: 'sky', format: 'stroke', holes: 18, ownerId: 'u_gan', isPrivate: false,
  players: [{ id: 'u_gan', name: 'Ганболд Бат', hcp: 8 }, { id: 'u_tem', name: 'Тэмүүлэн Дорж', hcp: 12.4 }],
  groups: [['u_gan', 'u_tem']],
  scores: { u_gan: { holes: { 1: 4, 2: 5 } }, u_tem: { holes: [null, 5, 4] } },
  scoreAudit: { a1: { at: 1, by: 'u_gan', hole: 1, value: 4 } },
  booking: { status: 'confirmed', teeTime: '08:10' },
});

test('a tournament that holds what it should is handed on equal to what was kept, as another object', () => {
  for (const [name, tn] of ZOO) {
    const read = tournamentOf(tn);
    assert.deepEqual(read, tn, name);
    assert.notEqual(read, tn, name);
  }
});

test('a tournament keeps its log of who entered what', () => {
  const tn = OPEN();
  tn.sp.audit = { a1: { at: 1, by: 'u_gan', pid: 'u_gan', round: 1, hole: 1, value: 4 } };
  const cup = CUP_LIVE();
  cup.mp.audit = { a1: { at: 1, by: 'u_gan', matchId: 'm1', hole: 1, value: 'a' } };
  assert.deepEqual(tournamentOf(tn), tn);
  assert.deepEqual(tournamentOf(cup), cup);
});

test('a place of a tournament that holds what it should not is read as though it were not there', () => {
  const tn = OPEN({ rounds: 1e9 });
  tn.name = NO_WORD();
  tn.sp.scores.u_gan[1][3] = NO_WORD();
  tn.sp.players.u_tem.hcp = { n: 12 };
  const read = tournamentOf(tn);
  assert.equal('name' in read, false);
  assert.equal('rounds' in read, false);
  assert.equal(3 in read.sp.scores.u_gan[1], false);
  assert.equal(read.sp.scores.u_gan[1][4], tn.sp.scores.u_gan[1][4]);
  assert.equal('hcp' in read.sp.players.u_tem, false);
  for (const v of [null, undefined, '', 'x', 5, true, [], [OPEN()]]) assert.equal(tournamentOf(v), null);
});

test('the list of tournaments: each one read; what is no record, has no id or is deleted is left out', () => {
  const data = {
    t_open: OPEN(), t_cup: CUP_LIVE(), t_gone: { ...SHEET(), id: 't_gone', status: 'deleted' },
    t_word: 'x', t_num: 5, t_yes: true, t_list: [OPEN()], t_noid: { name: 'No id' }, t_badid: { ...OPEN(), id: { a: 1 } },
    t_bad: { ...OPEN(), id: 't_bad', name: NO_WORD(), entries: 'x' },
  };
  const list = tournamentsOf(data);
  assert.deepEqual(list.map(tn => tn.id), [OPEN().id, CUP_LIVE().id, 't_bad']);
  assert.deepEqual(list[0], OPEN());
  assert.equal('name' in list[2] || 'entries' in list[2], false);
  assert.deepEqual(tournamentsOf(data, { deleted: true }).map(tn => tn.id), [OPEN().id, CUP_LIVE().id, 't_gone', 't_bad']);
  // The database hands a place kept under numbers back as a list.
  assert.deepEqual(tournamentsOf([null, OPEN()]), [OPEN()]);
  for (const v of [null, undefined, '', 'abc', 5, true]) assert.deepEqual(tournamentsOf(v), []);
});

test('a game that holds what it should is handed on equal to what was kept, as another object all the way down', () => {
  const read = gameOf(GAME());
  assert.deepEqual(read, GAME());
  const game = GAME();
  const copy = gameOf(game);
  assert.notEqual(copy, game);
  assert.notEqual(copy.players[0], game.players[0]);
  assert.notEqual(copy.scores.u_gan.holes, game.scores.u_gan.holes);
  assert.equal(0 in copy.scores.u_tem.holes, true, 'a list is kept as it was handed over');
});

test('a game is copied as a record is: no entry under a name every object answers to, and nothing a record cannot hold', () => {
  const game = GAME();
  game.name = NO_WORD();
  game.players[1] = withEntry('constructor', { x: 1 }, { id: 'u_tem', hcp: Infinity });
  Object.defineProperty(game.scores, '__proto__', { value: { toString: 1 }, enumerable: true, writable: true, configurable: true });
  const read = gameOf(game);
  assert.deepEqual(read.name, {});
  assert.equal(String(read.name), '[object Object]', 'and so it can be turned into a word');
  assert.deepEqual(read.players[1], { id: 'u_tem' });
  assert.deepEqual(Object.keys(read.scores), ['u_gan', 'u_tem']);
  assert.equal(Object.getPrototypeOf(read.scores), Object.prototype);
  for (const v of [null, undefined, '', 'x', 5, true, [], [GAME()]]) assert.equal(gameOf(v), null);
});

test('the list of games: each one copied, and what is no record left out', () => {
  const data = { g_1: GAME(), g_word: 'x', g_num: 5, g_yes: true, g_list: [GAME()], g_2: { ...GAME(), id: 'g_2', status: 'deleted' } };
  assert.deepEqual(gamesOf(data).map(g => g.id), ['g_1', 'g_2']);
  assert.deepEqual(gamesOf(data)[0], GAME());
  for (const v of [null, undefined, '', 'abc', 5, true]) assert.deepEqual(gamesOf(v), []);
});
