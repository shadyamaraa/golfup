import assert from 'node:assert/strict';
import { test } from 'node:test';
import { found, nextSort, sortedBy } from '../src/model/list.ts';

type Row = { n: string; p: number | null };
const rows: Row[] = [{ n: 'Бат 10', p: 3 }, { n: 'амар', p: null }, { n: 'Бат 2', p: 12 }, { n: '', p: 3 }];
const cell = (r: Row, by: 'n' | 'p') => r[by];

test('a column head goes up, down, and back to the page\'s order', () => {
  assert.deepEqual(nextSort(null, 'n'), { by: 'n', dir: 'asc' });
  assert.deepEqual(nextSort({ by: 'n', dir: 'asc' }, 'n'), { by: 'n', dir: 'desc' });
  assert.equal(nextSort({ by: 'n', dir: 'desc' }, 'n'), null);
  assert.deepEqual(nextSort({ by: 'n', dir: 'desc' }, 'p'), { by: 'p', dir: 'asc' });
});

test('no order asked: the rows as they came, in a list of their own', () => {
  const out = sortedBy(rows, null, cell);
  assert.deepEqual(out, rows);
  assert.notEqual(out, rows);
});

test('words by the alphabet whatever the case, a number inside by its size, nothing last', () => {
  assert.deepEqual(sortedBy(rows, { by: 'n', dir: 'asc' }, cell).map(r => r.n), ['амар', 'Бат 2', 'Бат 10', '']);
  assert.deepEqual(sortedBy(rows, { by: 'n', dir: 'desc' }, cell).map(r => r.n), ['Бат 10', 'Бат 2', 'амар', '']);
});

test('numbers by their size, alike rows in the order they came, nothing last either way', () => {
  assert.deepEqual(sortedBy(rows, { by: 'p', dir: 'asc' }, cell).map(r => r.n), ['Бат 10', '', 'Бат 2', 'амар']);
  assert.deepEqual(sortedBy(rows, { by: 'p', dir: 'desc' }, cell).map(r => r.n), ['Бат 2', 'Бат 10', '', 'амар']);
  assert.equal(rows[0].n, 'Бат 10');
});

test('every typed word is looked for, in any of the texts, whatever the case', () => {
  assert.equal(found('', 'x'), true);
  assert.equal(found('  ', null), true);
  assert.equal(found('бат', 'Бат-Эрдэнэ'), true);
  assert.equal(found('cup 2026', 'M CUP', null, 'баримт 2026'), true);
  assert.equal(found('cup 2027', 'M CUP 2026'), false);
  assert.equal(found('x', null, undefined, ''), false);
});
