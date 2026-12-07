// The five places of the bottom bar (screen decisions, «Навигаци»): Нүүр,
// Тоглох, the «+» that starts a game, Клуб, Account. The rolling-ball notch
// animation from the prototype comes with the next screens; this is the
// plain navy bar it will sit on.
//
// The «+» is not a place to be in: it opens the wizard (app/new-game) over
// the tabs, and the tab the member was on is still there when they come
// back out of it.
//
// Account carries the count of the member's unread notices: V1's header
// bell, which the app has moved to that tab (its «Мэдэгдэл» row, and the
// notices screen behind it). The notices are read here once, for every tab
// that shows them (src/notices/use-notices.tsx).
import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { View } from 'react-native';
import { badgeText } from '../../account/account-model';
import { t } from '../../i18n';
import { NoticesProvider, useNotices } from '../../notices/use-notices';
import { color, font } from '../../theme/tokens';
import { ClubIcon, FlagIcon, HomeIcon, PlusIcon, UserIcon } from '../../ui/icons';

export default function TabsLayout() {
  return (
    <NoticesProvider>
      <Bar />
    </NoticesProvider>
  );
}

function Bar() {
  const router = useRouter();
  const notices = useNotices().list.unread;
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
      <Tabs.Screen
        name="account"
        options={{
          title: t('tabAccount'),
          tabBarIcon: ({ color: c }) => <UserIcon color={c} />,
          // No badge at all for none: the bar draws one for anything but undefined.
          tabBarBadge: badgeText(notices) || undefined,
          tabBarBadgeStyle: { backgroundColor: color.red, fontFamily: font.textBold, fontSize: 11 },
          tabBarAccessibilityLabel: notices > 0 ? `${t('tabAccount')}, ${t('noticesUnread', { n: notices })}` : undefined,
        }}
      />
    </Tabs>
  );
}
