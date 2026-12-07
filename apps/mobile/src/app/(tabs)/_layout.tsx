// The five places of the bottom bar (screen decisions, «Навигаци»): Нүүр,
// Тоглох, the «+» that starts a game, Клуб, Account. The rolling-ball notch
// animation from the prototype comes with the next screens; this is the
// plain navy bar it will sit on.
//
// The «+» is not a place to be in: it opens the wizard (app/new-game) over
// the tabs, and the tab the member was on is still there when they come
// back out of it.
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { t } from '../../i18n';
import { color, font } from '../../theme/tokens';
import { ClubIcon, FlagIcon, HomeIcon, PlusIcon, UserIcon } from '../../ui/icons';

export default function TabsLayout() {
  const router = useRouter();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: color.navy, borderTopWidth: 0, height: 64, paddingTop: 6 },
        tabBarActiveTintColor: color.white,
        tabBarInactiveTintColor: color.onNavyMuted,
        tabBarLabelStyle: { fontFamily: font.textSemi, fontSize: 11 },
        sceneStyle: { backgroundColor: color.ground },
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabHome'), tabBarIcon: ({ color: c }) => <HomeIcon color={c} /> }} />
      <Tabs.Screen name="play" options={{ title: t('tabPlay'), tabBarIcon: ({ color: c }) => <FlagIcon color={c} /> }} />
      <Tabs.Screen
        name="create"
        listeners={{ tabPress: (e) => { e.preventDefault(); router.push('/new-game'); } }}
        options={{
          title: t('tabCreate'),
          tabBarLabel: () => null,
          tabBarAccessibilityLabel: t('tabCreate'),
          tabBarIcon: () => (
            <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: color.red, alignItems: 'center', justifyContent: 'center', marginTop: 10 }}>
              <PlusIcon color={color.white} />
            </View>
          ),
        }}
      />
      <Tabs.Screen name="club" options={{ title: t('tabClub'), tabBarIcon: ({ color: c }) => <ClubIcon color={c} /> }} />
      <Tabs.Screen name="account" options={{ title: t('tabAccount'), tabBarIcon: ({ color: c }) => <UserIcon color={c} /> }} />
    </Tabs>
  );
}
