// The root: fonts, the signed-in member, and the gate between the sign-in
// screen and the tabs. Making a game (05) is a screen of its own over the
// tabs: it takes the whole phone, with no bottom bar, and comes up from the
// «+» in the middle of it. So is score entry (09), and the game's card when
// score entry opens it: «back» from the card leads to the hole being entered.
// So is a tournament's score entry (10), with the flight's card and a
// player's when they are opened from it, and a match's score entry (11). So
// is the step before joining a game that has a tee time booked (04b), and
// the wizard opened on a game to edit or delete it (04, 05). So are the
// restaurant's menu (14) and, on top of it, the checkout (14b); and the
// steps of coaching — booking one of a coach's times, moving a lesson to
// another (16b), asking to join a program (16c), and, for a coach, opening
// times and the form a program is added or changed with (16d).
//
// Between the sign-in and all of that stands the welcome (21b), on a phone
// that has not shown it yet: which of the three is open is doorOf's to say
// (src/welcome/welcome-model.ts).
//
// The language is the root's too: the one chosen on this phone is read
// before anything is drawn, and when the member changes it (Account → «Хэл»)
// every screen is drawn again in it, each staying where it was.
import { useEffect, useState } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';
import { RobotoCondensed_600SemiBold, RobotoCondensed_700Bold } from '@expo-google-fonts/roboto-condensed';
import { loadLang } from '../data/lang';
import { SessionProvider, useSession } from '../data/use-session';
import { setLang } from '../i18n';
import { useLang } from '../i18n/use-lang';
import { color } from '../theme/tokens';
import { LoadingScreen, WithBrandBar } from '../ui/brand-bar';
import { useWelcomed } from '../welcome/use-welcome';
import { doorOf } from '../welcome/welcome-model';

SplashScreen.preventAutoHideAsync().catch(() => {});

/** The least the loading page stays, once the app can draw it. */
const LOADING_MS = 1500;

/** True once the language kept on this phone has been read (and taken up, when there is one). */
function useSavedLang() {
  const [read, setRead] = useState(false);
  useEffect(() => {
    let alive = true;
    loadLang().then((saved) => {
      if (!alive) return;
      if (saved) setLang(saved);
      setRead(true);
    });
    return () => { alive = false; };
  }, []);
  return read;
}

function Gate() {
  const { state } = useSession();
  const lang = useLang();
  const langReady = useSavedLang();
  const [fontsReady] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    RobotoCondensed_600SemiBold, RobotoCondensed_700Bold,
  });
  // The phone is asked for its welcome mark as the app starts, beside the fonts and the language.
  const door = doorOf(state, useWelcomed());
  const ready = fontsReady && langReady && door !== 'wait';
  // The loading page (the owner's word of 2026-12-21): once the fonts are in, the phone's own splash gives way to
  // it, and it stays at least LOADING_MS — long enough for «Presented by» and the sponsor's logo to be seen.
  const [held, setHeld] = useState(true);
  useEffect(() => {
    if (!fontsReady) return;
    SplashScreen.hideAsync().catch(() => {});
    const timer = setTimeout(() => setHeld(false), LOADING_MS);
    return () => clearTimeout(timer);
  }, [fontsReady]);
  if (!fontsReady) return null;
  if (!ready || held) return <><StatusBar style="light" /><LoadingScreen /></>;

  return (
    <WithBrandBar on={door === 'app'}>
      <StatusBar style="light" />
      {/* A screen reads its words when it is drawn, so a new language is a new drawing of them all: the key. */}
      <Stack key={lang} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.ground } }}>
        <Stack.Protected guard={door === 'app'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="new-game" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="edit-game/[id]" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="score/[id]" />
          <Stack.Screen name="scorecard/[id]" />
          <Stack.Screen name="tournament-score/[id]" />
          <Stack.Screen name="tournament-flight/[id]" />
          <Stack.Screen name="tournament-card/[id]" />
          <Stack.Screen name="match-score/[id]" />
          <Stack.Screen name="join/[id]" />
          <Stack.Screen name="menu" />
          <Stack.Screen name="checkout" />
          <Stack.Screen name="book-lesson/[coach]/[slot]" />
          <Stack.Screen name="move-lesson/[coach]/[slot]" />
          <Stack.Screen name="join-program/[coach]/[id]" />
          <Stack.Screen name="open-times" />
          <Stack.Screen name="new-program" options={{ animation: 'slide_from_bottom' }} />
          <Stack.Screen name="edit-program/[id]" options={{ animation: 'slide_from_bottom' }} />
        </Stack.Protected>
        <Stack.Protected guard={door === 'welcome'}>
          <Stack.Screen name="welcome" />
        </Stack.Protected>
        <Stack.Protected guard={door === 'sign-in'}>
          <Stack.Screen name="sign-in" />
        </Stack.Protected>
      </Stack>
    </WithBrandBar>
  );
}

export default function RootLayout() {
  return (
    // A finger's pulls and drags (a panel pulled down to close) are read from the root.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SessionProvider>
        <Gate />
      </SessionProvider>
    </GestureHandlerRootView>
  );
}
