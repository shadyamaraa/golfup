// The Club tab is a stack of its own: the hub (13), and over it the
// member's orders (15), an order's own page, coaching (16), a coach's own
// page (16b), a program's (16c), a coach's own desk and the form for their
// own words (16d), the members' list (17) and the ranking (18) — with the
// bottom bar still there, as the design draws it.
// The hub is the stack's anchor, so a screen opened by its address alone —
// the orders from the checkout, coaching from a notice — still has it to go
// back to.
import { Stack } from 'expo-router';
import { color } from '../../../theme/tokens';

export const unstable_settings = { anchor: 'index' };

export default function ClubLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />;
}
