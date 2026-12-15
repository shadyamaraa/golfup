import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnNames, givenName, initials, shortName, storedName } from '../src/play/names.ts';
import { escapeHtml } from '@ubgolf/core/game-create';

test('a member is named by the initial of the father\'s name and the given name', () => {
  assert.equal(shortName({ firstName: 'Тэмүүлэн', lastName: 'Бат' }), 'Б. Тэмүүлэн');
  assert.equal(shortName({ firstName: 'Тэмүүлэн', lastName: 'бат' }), 'Б. Тэмүүлэн');
  assert.equal(shortName({ firstName: ' Тэмүүлэн ', lastName: ' Бат ' }), 'Б. Тэмүүлэн');
  assert.equal(shortName({ firstName: 'Temuulen', lastName: 'Bat' }), 'B. Temuulen');
});

test('with no father\'s name, the given name alone', () => {
  assert.equal(shortName({ firstName: 'Тэмүүлэн' }), 'Тэмүүлэн');
  assert.equal(shortName({ firstName: 'Тэмүүлэн', lastName: '  ' }), 'Тэмүүлэн');
});

test('with no given name: the username, the old single name, then the name the game carries', () => {
  assert.equal(shortName({ username: 'temka', name: 'Old Name' }, 'Тэмка'), 'temka');
  assert.equal(shortName({ firstName: '  ', name: 'Old Name' }, 'Тэмка'), 'Old Name');
  assert.equal(shortName({}, 'Тэмка'), 'Тэмка');
  assert.equal(shortName(null, 'Ганзориг'), 'Ганзориг');
  assert.equal(shortName(undefined), '—');
  assert.equal(shortName(null, '   '), '—');
});

test('the square beside a name: two letters, father\'s name first', () => {
  assert.equal(initials({ firstName: 'Тэмүүлэн', lastName: 'Бат' }), 'БТ');
  assert.equal(initials({ firstName: 'тэмүүлэн', lastName: 'бат' }), 'БТ');
  // From the game's own name for a player whose record was not read.
  assert.equal(initials(null, 'Б. Тэмүүлэн'), 'БТ');
  assert.equal(initials(null, 'Bat Temuulen Dorj'), 'BT');
});

test('one letter when there is one word, a question mark when there is none', () => {
  assert.equal(initials({ firstName: 'Тэмүүлэн' }), 'Т');
  assert.equal(initials({ username: 'temka' }), 'T');
  assert.equal(initials(null, 'temka'), 'T');
  assert.equal(initials(null), '?');
  assert.equal(initials({}, '  '), '?');
});

test('an initial is one letter where a letter\'s capital is written as two or three', () => {
  // «ß» in capitals is «SS» and «ﬃ» is «FFI»: the square holds two letters all the same, and one stands before the full stop.
  assert.equal(initials({ firstName: 'ßeta', lastName: 'Бат' }), 'БS');
  assert.equal(initials({ firstName: 'Тэмүүлэн', lastName: 'ßeta' }), 'SТ');
  assert.equal(initials({ username: 'ßeta ﬃnch' }), 'SF');
  assert.equal(initials(null, 'ßeta'), 'S');
  // A letter whose capital carries marks of its own stands as the letter alone.
  assert.equal(initials(null, 'ǆore ΐ'), 'ǄΙ');
  assert.equal(shortName({ firstName: 'Тэмүүлэн', lastName: 'ßeta' }), 'S. Тэмүүлэн');
  // Every other name is as it was: each letter's capital.
  assert.equal(initials({ firstName: 'іван', lastName: 'өлзий' }), 'ӨІ');
});

test('a name a game carries is plain text again: V1 saves it made safe for a web page', () => {
  assert.equal(storedName('O&#39;Neil'), "O'Neil");
  assert.equal(storedName('Bat &amp; Co'), 'Bat & Co');
  assert.equal(storedName('&lt;b&gt;temka&lt;/b&gt; &quot;T&quot;'), '<b>temka</b> "T"');
  // What was typed with an «&» in it comes back as typed, not read twice.
  assert.equal(storedName('a &amp;lt; b'), 'a &lt; b');
  assert.equal(storedName('  temka '), 'temka');
  assert.equal(storedName(undefined), '');
  assert.equal(storedName(42), '');
});

test('whatever is saved the way V1 saves it reads back as it was typed', () => {
  for (const typed of ["O'Neil", 'Bat & Co', '<temka>', 'say "hi"', 'a &lt; b', '&amp;', 'Тэмүүлэн']) {
    assert.equal(storedName(escapeHtml(typed)), typed);
  }
});

test('the name a game carries for a player is read that way wherever it stands in for a member\'s record', () => {
  assert.equal(shortName(null, 'O&#39;Neil'), "O'Neil");
  assert.equal(initials(null, 'O&#39;Neil Sean'), 'OS');
  // A member's own record is not saved that way: it is left as it is.
  assert.equal(shortName({ username: 'R&amp;D' }), 'R&amp;D');
});

test('a narrow column takes the given name alone', () => {
  assert.equal(givenName({ firstName: 'Тэмүүлэн', lastName: 'Бат' }), 'Тэмүүлэн');
  assert.equal(givenName({ firstName: ' Тэмүүлэн ' }), 'Тэмүүлэн');
  // With no given name: the nickname, the old single name, then the name the game carries.
  assert.equal(givenName({ username: 'temka', name: 'Old Name' }, 'Тэмка'), 'temka');
  assert.equal(givenName({ name: 'Old Name' }, 'Тэмка'), 'Old Name');
  assert.equal(givenName(null, 'O&#39;Neil'), "O'Neil");
  assert.equal(givenName(undefined), '—');
});

test('in one list two players of the same given name take the initial of the father\'s name', () => {
  const names = columnNames([
    { id: 'a', member: { firstName: 'Болд', lastName: 'Бат' } },
    { id: 'b', member: { firstName: 'Ганзориг', lastName: 'Дорж' } },
    { id: 'c', member: { firstName: 'Болд', lastName: 'Дорж' } },
    { id: 'd', member: null, fallback: 'Зочин' },
  ]);
  assert.deepEqual([...names], [['a', 'Б. Болд'], ['b', 'Ганзориг'], ['c', 'Д. Болд'], ['d', 'Зочин']]);
});

test('a name the game carries can be the same as a member\'s given name: both lines are still named', () => {
  const names = columnNames([
    { id: 'a', member: { firstName: 'Болд', lastName: 'Бат' } },
    { id: 'g', member: undefined, fallback: 'Болд' },
  ]);
  // The guest has no father's name to go by, so only the member's line changes.
  assert.deepEqual([...names], [['a', 'Б. Болд'], ['g', 'Болд']]);
  assert.deepEqual([...columnNames([])], []);
});
