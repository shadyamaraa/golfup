import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOST_OF_A_DISH } from '@ubgolf/core/food-order';
import { addToCart, cartOf, onCart, startCart, takeFromCart } from '../src/food/cart-store.ts';
import type { Dish } from '../src/food/food-model.ts';

const dish = (id: string, name: string): Dish => ({
  id, name, nameEn: '', nameKr: '', description: '', descriptionEn: '', category: 'Other', price: 1000, sortOrder: undefined,
  popular: false, weekdayOnly: false, available: true, imageUrl: '',
});
const NOODLE = dish('noodle', 'Гурилтай шөл');
const RICE = dish('rice', 'Будаатай хуурга');
const TEA = dish('tea', 'Сүүтэй цай');

// The store is the app's one cart: each test starts from nobody's.
const fresh = () => startCart('');

test('nobody has a cart, and an empty cart is one and the same list', () => {
  fresh();
  assert.deepEqual(cartOf(''), []);
  assert.equal(cartOf('me'), cartOf(''));
  assert.equal(cartOf('other'), cartOf(''));
  // Nobody's «+» and «−» go nowhere.
  addToCart('', NOODLE);
  takeFromCart('', 'noodle');
  assert.deepEqual(cartOf(''), []);
  assert.deepEqual(cartOf('me'), []);
});

test('a dish goes in once and is counted from then on, in the order the dishes first went in', () => {
  fresh();
  addToCart('me', NOODLE);
  addToCart('me', RICE);
  addToCart('me', NOODLE);
  addToCart('me', TEA);
  assert.deepEqual(cartOf('me'), [
    { id: 'noodle', qty: 2, name: 'Гурилтай шөл' },
    { id: 'rice', qty: 1, name: 'Будаатай хуурга' },
    { id: 'tea', qty: 1, name: 'Сүүтэй цай' },
  ]);
  takeFromCart('me', 'noodle');
  assert.deepEqual(cartOf('me').map(l => [l.id, l.qty]), [['noodle', 1], ['rice', 1], ['tea', 1]]);
  // The last one takes the dish out, and the others keep their places.
  takeFromCart('me', 'noodle');
  assert.deepEqual(cartOf('me').map(l => [l.id, l.qty]), [['rice', 1], ['tea', 1]]);
  // Put in again, it goes to the end.
  addToCart('me', NOODLE);
  assert.deepEqual(cartOf('me').map(l => l.id), ['rice', 'tea', 'noodle']);
});

test('a dish that is not in the cart cannot be taken from it', () => {
  fresh();
  addToCart('me', RICE);
  takeFromCart('me', 'ghost');
  takeFromCart('me', '');
  assert.deepEqual(cartOf('me'), [{ id: 'rice', qty: 1, name: 'Будаатай хуурга' }]);
});

test('the name kept is the dish\'s as it was when it first went in', () => {
  fresh();
  addToCart('me', dish('soup', 'Шөл'));
  addToCart('me', dish('soup', 'Шинэ нэртэй шөл'));
  assert.deepEqual(cartOf('me'), [{ id: 'soup', qty: 2, name: 'Шөл' }]);
});

test(`there are ${MOST_OF_A_DISH} of a dish at most`, () => {
  fresh();
  for (let i = 0; i < MOST_OF_A_DISH + 21; i += 1) addToCart('me', TEA);
  assert.deepEqual(cartOf('me'), [{ id: 'tea', qty: MOST_OF_A_DISH, name: 'Сүүтэй цай' }]);
  takeFromCart('me', 'tea');
  assert.equal(cartOf('me')[0].qty, MOST_OF_A_DISH - 1);
});

test('the list is the same list until the cart changes, and another one once it has', () => {
  fresh();
  const empty = cartOf('me');
  addToCart('me', RICE);
  const one = cartOf('me');
  assert.notEqual(one, empty);
  assert.equal(cartOf('me'), one, 'read again with nothing changed');
  addToCart('me', RICE);
  const two = cartOf('me');
  assert.notEqual(two, one);
  // What a screen was handed is never changed under it.
  assert.deepEqual(one, [{ id: 'rice', qty: 1, name: 'Будаатай хуурга' }]);
  assert.deepEqual(empty, []);
  // Emptied by its last «−», it is the one empty list again.
  takeFromCart('me', 'rice');
  takeFromCart('me', 'rice');
  assert.equal(cartOf('me'), empty);
});

test('a cart is one member\'s: whoever signs in next on the phone finds none, and starts their own', () => {
  fresh();
  addToCart('me', NOODLE);
  addToCart('me', NOODLE);
  assert.deepEqual(cartOf('other'), []);
  assert.equal(cartOf('me').length, 1);
  addToCart('other', TEA);
  assert.deepEqual(cartOf('other'), [{ id: 'tea', qty: 1, name: 'Сүүтэй цай' }]);
  // There is one cart: the first member's is gone, and does not come back.
  assert.deepEqual(cartOf('me'), []);
  startCart('other');
  assert.deepEqual(cartOf('me'), []);
});

test('nobody has no cart to put in or take from: a member\'s cart stands, and no watcher is told', () => {
  fresh();
  addToCart('me', NOODLE);
  addToCart('me', NOODLE);
  const mine = cartOf('me');
  let told = 0;
  const stop = onCart(() => { told += 1; });
  addToCart('', TEA);
  takeFromCart('', 'noodle');
  stop();
  assert.equal(told, 0);
  assert.equal(cartOf('me'), mine);
  assert.deepEqual(mine, [{ id: 'noodle', qty: 2, name: 'Гурилтай шөл' }]);
  assert.deepEqual(cartOf(''), []);
});

test('«−» takes from the cart of whoever presses it, never from another member\'s dishes', () => {
  fresh();
  addToCart('me', NOODLE);
  addToCart('me', NOODLE);
  // Another member has no noodle soup to take: their cart is empty, and the first member's does not become theirs.
  takeFromCart('other', 'noodle');
  assert.deepEqual(cartOf('other'), []);
  assert.equal(cartOf('other'), cartOf(''));
});

test('a visit to the menu starts with nothing in the cart', () => {
  fresh();
  addToCart('me', NOODLE);
  addToCart('me', RICE);
  startCart('me');
  assert.deepEqual(cartOf('me'), []);
  assert.equal(cartOf('me'), cartOf(''));
  addToCart('me', TEA);
  assert.deepEqual(cartOf('me').map(l => l.id), ['tea']);
});

test('whoever watches is told of each change, and of none once they have stopped', () => {
  fresh();
  let told = 0;
  const seen: number[] = [];
  const stop = onCart(() => { told += 1; seen.push(cartOf('me').reduce((sum, l) => sum + l.qty, 0)); });
  addToCart('me', RICE);
  addToCart('me', RICE);
  takeFromCart('me', 'rice');
  startCart('me');
  // Told after the change: what is read in the telling is the cart as it now is.
  assert.deepEqual(seen, [1, 2, 1, 0]);
  stop();
  addToCart('me', RICE);
  assert.equal(told, 4);
  // Stopping twice is nothing.
  stop();
  addToCart('me', RICE);
  assert.equal(told, 4);
});

test('one watcher stopping while it is told does not leave the others untold', () => {
  fresh();
  const told: string[] = [];
  const stops: (() => void)[] = [];
  stops.push(onCart(() => { told.push('a'); stops[0](); }));
  stops.push(onCart(() => { told.push('b'); }));
  stops.push(onCart(() => { told.push('c'); }));
  addToCart('me', TEA);
  assert.deepEqual(told, ['a', 'b', 'c']);
  addToCart('me', TEA);
  assert.deepEqual(told, ['a', 'b', 'c', 'b', 'c']);
  stops[1]();
  stops[2]();
  addToCart('me', TEA);
  assert.deepEqual(told, ['a', 'b', 'c', 'b', 'c']);
});

test('the same watcher asked for twice is one watcher', () => {
  fresh();
  let told = 0;
  const watch = () => { told += 1; };
  const first = onCart(watch);
  const second = onCart(watch);
  addToCart('me', TEA);
  assert.equal(told, 1);
  first();
  addToCart('me', TEA);
  assert.equal(told, 1);
  second();
});
