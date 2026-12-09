// The Club tab is a stack of its own: the hub (13), and over it the
// member's orders (15) and an order's own page — with the bottom bar still
// there, as the design draws it. The hub is the stack's anchor, so the
// orders opened by their address alone, or from the checkout, still have it
// to go back to.
import { Stack } from 'expo-router';
import { color } from '../../../theme/tokens';

export const unstable_settings = { anchor: 'index' };

export default function ClubLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />;
}
