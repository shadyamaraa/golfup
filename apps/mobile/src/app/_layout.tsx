// The root: fonts, the signed-in member, and the gate between the sign-in
// screen and the tabs. Making a game (05) is a screen of its own over the
// tabs: it takes the whole phone, with no bottom bar, and comes up from the
// «+» in the middle of it. So is score entry (09), and the game's card when
// score entry opens it: «back» from the card leads to the hole being entered.
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { RobotoCondensed_600SemiBold, RobotoCondensed_700Bold } from '@expo-google-fonts/roboto-condensed';
import { SessionProvider, useSession } from '../data/use-session';
import { color } from '../theme/tokens';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { state } = useSession();
  const [fontsReady] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    RobotoCondensed_600SemiBold, RobotoCondensed_700Bold,
  });
  const ready = fontsReady && state !== 'loading';
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }}>
        <Stack.Protected guard={state === 'signed-in'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="new-game" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="score/[id]" />
          <Stack.Screen name="scorecard/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={state !== 'signed-in'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SessionProvider>
      <Gate />
    </SessionProvider>
  );
}
