// The Account tab is a stack of its own: the member's screen (22), and their
// notices (02) over it — with the bottom bar still there, as the design
// draws it. The member's screen is the stack's anchor, so the notices opened
// by their address alone still have it to go back to.
import { Stack } from 'expo-router';
import { color } from '../../../theme/tokens';

export const unstable_settings = { anchor: 'index' };

export default function AccountLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />;
}
