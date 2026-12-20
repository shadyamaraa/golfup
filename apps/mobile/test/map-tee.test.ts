import { test } from 'node:test';
import assert from 'node:assert/strict';
import { courseMapTee, courseMapUrl, withMapTee } from '@ubgolf/core/course-map';

test('the map is asked for the tee a game was set up on, by its colour', () => {
  const at = (tee: unknown) => courseMapTee({ location: 'Sky Resort Golf Club', course: { tee } });
  assert.equal(at('black'), 'black');
  assert.equal(at('blue'), 'blue');
  assert.equal(at('blueLadies'), 'blue');
  assert.equal(at('whiteLadies'), 'white');
  assert.equal(at('goldLadies'), 'yellow');
  assert.equal(at('gold'), 'yellow'); // the owner: Gold is the map's yellow box
  assert.equal(at('redMen'), 'red');
  assert.equal(at('red'), 'red');
  // No colour, nothing, or a word the map has no tee of.
  for (const tee of ['regular', 'senior', 'lady', 'professional', '', null, undefined, 7, 'tee_black', 'Black', 'purple', 'yellow']) assert.equal(at(tee), null, String(tee));
  assert.equal(courseMapTee(null), null);
  assert.equal(courseMapTee({ tee: 'gold' }), 'yellow');
});

test('the tee rides on the map\'s address; with none the address is as it was', () => {
  const url = courseMapUrl({ location: 'Sky Resort Golf Club' }, 7, '3d');
  assert.equal(withMapTee(url, 'blue'), 'https://course.ubgolf.club/?hole=7&view=3d&tee=blue');
  assert.equal(withMapTee(url, null), url);
  assert.equal(withMapTee(null, 'blue'), null);
  assert.equal(withMapTee('not a url', 'blue'), 'not a url');
});
