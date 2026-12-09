// The cart, between the menu (14) and the checkout (14b): two screens that
// have to see the same dishes. It is kept in the app's memory and nowhere
// else — closing the app empties it, as leaving V1's page does — and it is
// one member's: whoever signs in next on the same phone finds none.
//
// No React here, so that it can be tried without a screen; the screens watch
// it through use-cart.ts.
import { cartAdd, cartTake } from '@ubgolf/core/food-order';
import type { CartLine, Dish } from './food-model.ts';

const EMPTY: CartLine[] = [];
let kept: { owner: string; lines: CartLine[] } = { owner: '', lines: EMPTY };
const watchers = new Set<() => void>();

function keep(owner: string, lines: CartLine[]) {
  kept = { owner, lines: lines.length ? lines : EMPTY };
  for (const tell of [...watchers]) tell();
}

/** The member's cart; nobody's, and another member's, is empty. The same list until it changes. */
export const cartOf = (memberId: string): CartLine[] => (memberId && kept.owner === memberId ? kept.lines : EMPTY);

/** A visit to the menu starts with nothing in the cart (V1: the same). */
export function startCart(memberId: string) { keep(memberId, EMPTY); }

/** One more of a dish. */
export function addToCart(memberId: string, dish: Dish) {
  if (memberId) keep(memberId, cartAdd(cartOf(memberId), dish) as CartLine[]);
}

/** One fewer of a dish; the last one takes it out. */
export function takeFromCart(memberId: string, dishId: string) {
  if (memberId) keep(memberId, cartTake(cartOf(memberId), dishId) as CartLine[]);
}

/** Told whenever the cart changes. Returns the way to stop. */
export function onCart(cb: () => void) {
  watchers.add(cb);
  return () => { watchers.delete(cb); };
}
