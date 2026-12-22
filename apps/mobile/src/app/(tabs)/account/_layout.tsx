// The Account tab is a stack of its own: the member's screen (22), and over
// it their notices (02), their own page (19), «Заавар», «Миний статистик» and the form for their own
// details (20) — with the bottom bar still there, as the design draws it. The member's screen is the stack's anchor,
// so a screen opened by its address alone still has it to go back to.
import { Stack } from 'expo-router';
import { color } from '../../../theme/tokens';

export const unstable_settings = { anchor: 'index' };

export default function AccountLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }} />;
}
