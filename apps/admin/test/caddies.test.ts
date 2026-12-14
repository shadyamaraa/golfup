import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, assignmentDraft, caddieDraft, dayBoard, phoneShown, picksFor, rosterTable, soundDay, soundRoster, weekday,
} from '../src/model/caddies.ts';

// Saturday 13 June 2026.
const DAY = '2026-06-13';
const ROSTER = {
  c3: { number: 3, name: 'Л. Оюунаа', phone: '99000000', working: true, days: '1111111' },
  c7: { number: 7, name: 'Б. Анужин', phone: '99090000', working: true, days: '1111111' },
  c12: { number: 12, name: 'Г. Мөнхзул', working: true, days: '1111100' },          // not on weekends
  c15: { number: 15, name: 'Ч. Уянга', working: false, days: '1111111' },            // resting
  c20: { number: 20, name: 'Хассан', working: true, days: '1111111', removedAt: 5 },
  bad1: { number: 0, name: 'Zero' },
  bad2: { number: 4 },
  'bad key': { number: 5, name: 'Key' },
  c9: { number: 9, name: 'Э. Нандин', phone: '12-34', days: 'x', note: { toString: 1 } },
};
const GAMES = {
  g1: { date: DAY, time: '07:30', location: 'Sky Resort Golf Club', creatorName: 'Д. Ганзориг', groups: [[{ id: 'a' }, { id: 'b' }]] },
  g2: { date: DAY, time: '08:10', location: 'Mt. Bogd', creatorName: 'Б. Тэмүүлэн', groups: [[{ id: 'a' }], [{ id: 'b' }]], caddie: { count: 2, preferred: 7 } },
  g3: { date: DAY, time: '14:00', location: 'Sky Resort', creatorName: 'Н. Энхжин' },
  other: { date: DAY, time: '08:00', location: 'Chinggis Khaan Golf Course' },
  gone: { date: DAY, time: '09:00', location: 'Sky Resort', deletedAt: 1 },
  cancelled: { date: DAY, time: '09:00', location: 'Sky Resort', bookingCancelled: true },
  tomorrow: { date: '2026-06-14', time: '08:00', location: 'Sky Resort' },
  junk: 'x',
};

test('a club list, read soundly, in number order', () => {
  const r = soundRoster(ROSTER);
  assert.deepEqual(r.map(c => [c.id, c.number, c.working, c.removed]), [
    ['c3', 3, true, false], ['c7', 7, true, false], ['c9', 9, true, false], ['c12', 12, true, false], ['c15', 15, false, false], ['c20', 20, true, true],
  ]);
  const c9 = r.find(c => c.id === 'c9')!;
  assert.equal(c9.phone, '', 'a phone that is not digits is none');
  assert.equal(c9.days, '1111111', 'days that are not seven letters: every day');
  assert.equal(c9.note, '');
  for (const raw of [null, 'x', [], 1]) assert.deepEqual(soundRoster(raw), []);
});

test('a day of assignments, read soundly', () => {
  const d = soundDay({ g1: { count: 2, caddies: { c3: true, c7: 'yes', 'bad key': true } }, g2: { caddies: { c12: true } }, 'bad key': { count: 1 }, g9: 'x' });
  assert.deepEqual(d, { g1: { count: 2, caddies: ['c3'] }, g2: { count: 1, caddies: ['c12'] } });
});

test('the day board: the club’s games of the day, those short of caddies first', () => {
  const roster = soundRoster(ROSTER);
  const assign = soundDay({ g1: { count: 1, caddies: { c3: true } } });
  const b = dayBoard({ games: GAMES, assign, roster, club: 'sky', day: DAY });
  assert.deepEqual(b.games.map(g => [g.id, g.want, g.caddies.length, g.open, g.players, g.asked]), [
    ['g2', 2, 0, true, 2, 7],
    ['g1', 1, 1, false, 2, null],
    ['g3', 0, 0, false, 0, null],
  ]);
  assert.equal(b.open, 1);
  assert.equal(b.assigned, 1);
  assert.equal(b.wanted, 3);
  // Working on a Saturday: c3 (out), c7, c9; c12 works weekdays, c15 rests.
  assert.equal(b.free, 2);
  assert.equal(b.resting, 2);
});

test('who could go with a game: the asked-for caddie first, the busy and the resting after', () => {
  const roster = soundRoster(ROSTER);
  const b = dayBoard({ games: GAMES, assign: soundDay({ g1: { count: 1, caddies: { c3: true } } }), roster, club: 'sky', day: DAY });
  const picks = picksFor(b, 'g2', roster, DAY);
  assert.deepEqual(picks.map(p => [p.caddie.id, p.state]), [['c7', 'free'], ['c9', 'free'], ['c3', 'busy'], ['c12', 'resting'], ['c15', 'resting']]);
  const busy = picks.find(p => p.state === 'busy');
  assert.deepEqual(busy && busy.state === 'busy' ? [busy.with, busy.back] : null, ['07:30', '12:30']);
  // Five hours on, the morning's caddie is back.
  const late = picksFor(b, 'g3', roster, DAY);
  assert.equal(late.find(p => p.caddie.id === 'c3')?.state, 'free');
  assert.deepEqual(picksFor(b, 'nope', roster, DAY), []);
});

test('a caddie taken off the list, still with a game, is offered there alone, to be unpicked', () => {
  const roster = soundRoster(ROSTER);
  const assign = soundDay({ g1: { count: 2, caddies: { c3: true, c20: true } } });
  const b = dayBoard({ games: GAMES, assign, roster, club: 'sky', day: DAY });
  const mine = picksFor(b, 'g1', roster, DAY);
  assert.equal(mine.find(p => p.caddie.id === 'c20')?.state, 'free');
  assert.deepEqual(assignmentDraft(mine, ['c3'], 2), { ok: true, value: { count: 2, caddies: { c3: true } } });
  assert.equal(picksFor(b, 'g2', roster, DAY).some(p => p.caddie.id === 'c20'), false, 'not offered to another game');
});

test('what the assign panel may save', () => {
  const roster = soundRoster(ROSTER);
  const b = dayBoard({ games: GAMES, assign: soundDay({ g1: { count: 1, caddies: { c3: true } } }), roster, club: 'sky', day: DAY });
  const picks = picksFor(b, 'g2', roster, DAY);
  assert.deepEqual(assignmentDraft(picks, ['c7', 'c9'], 2), { ok: true, value: { count: 2, caddies: { c7: true, c9: true } } });
  assert.deepEqual(assignmentDraft(picks, ['c7', 'c9'], 1), { ok: false, why: 'too-many' });
  assert.deepEqual(assignmentDraft(picks, ['c3'], 2), { ok: false, why: 'not-free' });
  assert.deepEqual(assignmentDraft(picks, ['c15'], 2), { ok: false, why: 'not-free' });
  assert.deepEqual(assignmentDraft(picks, [], 9), { ok: false, why: 'count' });
  assert.deepEqual(assignmentDraft(picks, [], 0), { ok: true, value: { count: 0, caddies: {} } });
});

test('a caddie as typed in the form', () => {
  const roster = soundRoster(ROSTER);
  const form = { number: '21', name: '  Шинэ   Кэдди ', phone: '9911 2233', working: true, days: '1111100', note: '' };
  assert.deepEqual(caddieDraft(form, roster, null), { ok: true, value: { number: 21, name: 'Шинэ Кэдди', phone: '99112233', working: true, days: '1111100', note: '' } });
  assert.deepEqual(caddieDraft({ ...form, number: '7' }, roster, null), { ok: false, errors: ['number-taken'] });
  assert.equal(caddieDraft({ ...form, number: '7' }, roster, 'c7').ok, true, 'their own number');
  assert.equal(caddieDraft({ ...form, number: '20' }, roster, null).ok, true, 'a removed caddie’s number is free');
  assert.deepEqual(caddieDraft({ number: '0', name: '', phone: '123', working: true, days: '11', note: 'x'.repeat(501) }, roster, null),
    { ok: false, errors: ['number', 'name', 'phone', 'days', 'note'] });
});

test('the roster page’s table', () => {
  const roster = soundRoster(ROSTER);
  const all = rosterTable(roster, {});
  assert.deepEqual(all.counts, { all: 5, working: 4, off: 1 });
  assert.deepEqual(rosterTable(roster, { filter: 'off' }).rows.map(c => c.id), ['c15']);
  assert.deepEqual(rosterTable(roster, { query: '07' }).rows.map(c => c.id), ['c7']);
  assert.deepEqual(rosterTable(roster, { query: 'мөнх' }).rows.map(c => c.id), ['c12']);
});

test('days and phones', () => {
  assert.equal(weekday('2026-06-13'), 5);
  assert.equal(weekday('2026-06-15'), 0);
  assert.equal(addDays('2026-06-30', 1), '2026-07-01');
  assert.equal(phoneShown('99090000'), '9909 ••••');
  assert.equal(phoneShown(''), '');
});
