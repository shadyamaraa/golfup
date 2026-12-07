import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initials, shortName } from '../src/play/names.ts';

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
