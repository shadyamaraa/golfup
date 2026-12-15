// The «Тоглох» tab is a stack of its own: the games list (03), and a game's
// page (04) over it — with the bottom bar still there, as the design draws
// it. The list is the stack's anchor, so a game opened from the home screen
// or by its address alone still has the list to go back to.
import { Stack } from 'expo-router';
import { color } from '../../../theme/tokens';

export const unstable_settings = { anchor: 'index' };

export default function PlayLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />;
}
