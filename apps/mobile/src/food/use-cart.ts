// The cart, for a screen: drawn again whenever it changes (cart-store.ts).
import { useCallback, useSyncExternalStore } from 'react';
import { cartOf, onCart } from './cart-store';
import type { CartLine } from './food-model';

export function useCart(memberId: string): CartLine[] {
  const read = useCallback(() => cartOf(memberId), [memberId]);
  return useSyncExternalStore(onCart, read, read);
}
