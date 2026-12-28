import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addressOf, changeOf, offered, peopleFrom, placeOf, seenOf, tnRows, typeOf, withRow } from '../src/model/tournaments.ts';

const NOW = Date.parse('2026-06-10T04:00:00Z');
const tn = (id: string, more: Record<string, unknown> = {}) => ({ id, name: id, format: 'stroke', startDate: '2026-07-01', endDate: '2026-07-02', createdAt: 1, ...more });

test('the list: under way, to come the soonest first, over the latest first, deleted the latest first; no record, no row', () => {
  const rows = tnRows({
    a: tn('a', { startDate: '2026-08-01', endDate: '2026-08-02' }), b: tn('b'), c: tn('c', { startDate: '2026-06-09', endDate: '2026-06-11' }),
    d: tn('d', { startDate: '2026-05-01', endDate: '2026-05-02' }), e: tn('e', { startDate: '2026-04-01', endDate: '2026-05-20' }),
    f: tn('f', { status: 'deleted', deletedAt: 5 }), g: tn('g', { status: 'deleted', deletedAt: 9 }), h: tn('h', { startDate: '', endDate: '' }),
    i: { sp: { scores: { x: { 1: { 1: 4 } } } } }, j: null, k: 'x', l: tn('l', { status: 'final' }),
  }, NOW);
  assert.deepEqual(rows.map(r => `${r.band}:${r.id}`), ['live:c', 'upcoming:b', 'upcoming:a', 'upcoming:h', 'final:l', 'final:e', 'final:d', 'deleted:g', 'deleted:f']);
  assert.deepEqual(tnRows(null, NOW), []);
  assert.deepEqual(tnRows('x', NOW), []);
});

test('a row: its type, how many play, what an admin pinned, whether home shows it', () => {
  const [row] = tnRows({ a: tn('a', { name: ' Cup ', status: 'live', homeHidden: true, venue: 'Sky Resort', sp: { players: { m1: { name: 'A' }, m2: { name: 'B' } } } }) }, NOW);
  assert.equal(row.name, 'Cup');
  assert.equal(row.players, 2);
  assert.equal(row.pin, 'live');
  assert.equal(row.onHome, false);
  assert.equal(typeOf({ format: 'stroke' }), 'stroke');
  assert.equal(typeOf({ format: 'match', mp: { matches: {} } }), 'match');
  assert.equal(typeOf({ format: 'ryder', mp: { teams: { a: { name: 'A' } } } }), 'ryder');
  assert.equal(typeOf({ format: 'toString' }), '');
});

test('a change from a row writes what V1 writes, and nothing where somebody changed the same meanwhile', () => {
  const seen = seenOf({ status: 'live', homeHidden: true });
  assert.deepEqual(changeOf(seen, seen, { what: 'status', to: '' }, 7), { status: null });
  assert.deepEqual(changeOf(seen, seen, { what: 'status', to: 'final' }, 7), { status: 'final' });
  assert.deepEqual(changeOf(seen, seen, { what: 'home', shown: true }, 7), { homeHidden: false });
  assert.deepEqual(changeOf(seen, seen, { what: 'delete' }, 7), { status: 'deleted', deletedAt: 7 });
  const now = seenOf({ status: 'final', homeHidden: false });
  assert.equal(changeOf(seen, now, { what: 'status', to: 'upcoming' }, 7), null);
  assert.equal(changeOf(seen, now, { what: 'home', shown: true }, 7), null);
  // Another change of the row is no reason not to delete it.
  assert.deepEqual(changeOf(seen, now, { what: 'delete' }, 7), { status: 'deleted', deletedAt: 7 });
  const gone = seenOf({ status: 'deleted', deletedAt: 3 });
  assert.deepEqual(changeOf(gone, gone, { what: 'restore' }, 7), { status: null, deletedAt: null });
  assert.equal(changeOf(gone, seen, { what: 'restore' }, 7), null, 'brought back by somebody already');
  for (const change of [{ what: 'delete' }, { what: 'status', to: 'live' }, { what: 'home', shown: false }] as const) assert.equal(changeOf(seen, gone, change, 7), null, change.what);
});

test('a row after its change goes to its band; one that is gone goes from the list', () => {
  const raw = { a: tn('a'), b: tn('b') };
  const after = withRow(raw, 'a', { status: 'deleted', homeHidden: null, deletedAt: 5 });
  assert.deepEqual(tnRows(after, NOW).map(r => `${r.band}:${r.id}`), ['upcoming:b', 'deleted:a']);
  assert.deepEqual(tnRows(withRow(raw, 'a', null), NOW).map(r => r.id), ['b']);
  assert.deepEqual(tnRows(raw, NOW).length, 2, 'the copy read is left as it was');
});

test('the people: an index as GHIN gave it, a trial one marked, the gender of the profile; a search offers active members who are not in yet', () => {
  const users = {
    m1: { id: 'm1', firstName: 'Бат', lastName: 'Дорж', role: 'user', status: 'active', ghinNumber: '1234567', gender: 'male' },
    m2: { id: 'm2', firstName: 'Сараа', lastName: 'Болд', role: 'user', status: 'active', gender: 'female' },
    m3: { id: 'm3', firstName: 'Батаа', lastName: 'Ганд', role: 'user', status: 'hold' },
  };
  const people = peopleFrom(users, { m1: { number: '1234567', record: null, hi: 12.3, env: 'staging', found: true } });
  assert.deepEqual(people.map(p => p.id).sort(), ['m1', 'm2', 'm3']);
  assert.equal(people.find(p => p.id === 'm2')!.gender, 'female');
  assert.equal(people.find(p => p.id === 'm3')!.gender, null);
  assert.deepEqual(offered(people, 'бат', () => false).map(p => p.id), ['m1'], 'one on hold is not offered');
  assert.deepEqual(offered(people, 'бат', id => id === 'm1'), []);
  assert.deepEqual(offered(people, '  ', () => false), []);
  assert.equal(peopleFrom(users, null).every(p => p.index === ''), true);
});

test('the addresses: the list, the wizard, a tournament and its parts; a key the database cannot have is the list', () => {
  assert.deepEqual(placeOf('#/tournaments'), { at: 'list' });
  assert.deepEqual(placeOf('#/tournaments/'), { at: 'list' });
  assert.deepEqual(placeOf('#/tournaments/new'), { at: 'new' });
  assert.deepEqual(placeOf('#/tournaments/tn_1_ab'), { at: 'one', id: 'tn_1_ab', tab: 'info' });
  assert.deepEqual(placeOf('#/tournaments/tn_1_ab/draw'), { at: 'one', id: 'tn_1_ab', tab: 'draw' });
  assert.deepEqual(placeOf('#/tournaments/tn_1_ab/nothing'), { at: 'one', id: 'tn_1_ab', tab: 'info' });
  for (const id of ['a.b', 'a%23b', 'a%2Fb', '%5Bx', '__proto__', 'constructor', 'a$']) assert.deepEqual(placeOf(`#/tournaments/${id}`), { at: 'list' }, id);
  assert.equal(addressOf('tn_1_ab', 'players'), '#/tournaments/tn_1_ab/players');
  assert.equal(addressOf('tn_1_ab'), '#/tournaments/tn_1_ab');
});
