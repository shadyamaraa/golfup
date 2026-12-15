// The five places of the bottom bar (screen decisions, «Навигаци»): Нүүр,
// Тоглох, the «+» that starts a game, Клуб, Account. The bar itself — the
// cup in its top edge and the ball that rolls to the place in front — is
// src/ui/tab-bar.tsx; this file says what the places are.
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
import { badgeText } from '../../account/account-model';
import { t } from '../../i18n';
import { NoticesProvider, useNotices } from '../../notices/use-notices';
import { color } from '../../theme/tokens';
import { TabBar } from '../../ui/tab-bar';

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
      tabBar={props => <TabBar {...props} plus="create" />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: color.ground } }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabHome') }} />
      <Tabs.Screen name="play" options={{ title: t('tabPlay') }} />
      <Tabs.Screen
        name="create"
        listeners={{ tabPress: (e) => { e.preventDefault(); router.push('/new-game'); } }}
        options={{ title: t('tabCreate') }}
      />
      <Tabs.Screen name="club" options={{ title: t('tabClub') }} />
      <Tabs.Screen
        name="account"
        options={{
          title: t('tabAccount'),
          // No count at all for none: the bar draws one for anything but undefined.
          tabBarBadge: badgeText(notices) || undefined,
          tabBarAccessibilityLabel: notices > 0 ? `${t('tabAccount')}, ${t('noticesUnread', { n: notices })}` : undefined,
        }}
      />
    </Tabs>
  );
}
