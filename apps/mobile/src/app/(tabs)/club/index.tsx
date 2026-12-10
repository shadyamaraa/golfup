// 13 · Клубын төв — the club's hub. Blocks, in order (screen decisions): food
// ordering, with the member's own order while it is on its way; the ways to
// coaching, the members and the ranking; the club's news; and the four
// services the club does not offer through the app yet.
//
// The hub itself is the app's own, and so are the menu it opens (14), the
// member's orders (15), coaching (16) and the members' list (17), screens
// of this tab. What else it leads to — the ranking — is still V1's page,
// opened over the app, until it is rebuilt (src/club/club-model.ts,
// CLUB_PAGES).
import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CLUB_PAGES, ORDER_WINDOW_MS, RESTAURANT, myOrder, newsRows, type NewsItem, type NewsRow } from '../../../club/club-model';
import { onNews } from '../../../data/club';
import { onOrdersSince } from '../../../data/orders';
import { useSession } from '../../../data/use-session';
import { V1_URL, openV1, openWeb } from '../../../data/web';
import { t } from '../../../i18n';
import { money } from '../../../i18n/money';
import { color, font } from '../../../theme/tokens';
import { ChartIcon, ChevronRightIcon, ClubIcon, CoachIcon, ExternalIcon, MembersIcon } from '../../../ui/icons';
import { Button, TabHeader, Tag, Tile } from '../../../ui/kit';
import { NavRow } from '../../../ui/rows';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

// The services V1's page lists as «Тун удахгүй»: named, and not to be pressed.
const SOON = [
  ['svTee', 'svTeeDesc'],
  ['svRent', 'svRentDesc'],
  ['svShop', 'svShopDesc'],
  ['svEvent', 'svEventDesc'],
] as const;

export default function Club() {
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const [news, setNews] = useState<NewsItem[] | null>(null);
  // The orders of the last hours as the database handed them over, with the moment they were read: «still on its
  // way» is told by that clock.
  const [orders, setOrders] = useState<{ at: number; raw: unknown }>({ at: 0, raw: null });

  // Both are read only while the hub is looked at: an order's state changes
  // by the minute while it is cooked, and nobody is told when the member is
  // on another tab. Coming back reads from the same hours back again.
  useFocusEffect(useCallback(() => {
    const offNews = onNews(setNews);
    const offOrders = memberId
      ? onOrdersSince(Date.now() - ORDER_WINDOW_MS, (raw) => setOrders({ at: Date.now(), raw }))
      : undefined;
    return () => { offNews(); offOrders?.(); };
  }, [memberId]));

  const order = useMemo(() => myOrder(orders.raw, memberId, orders.at), [orders, memberId]);
  const rows = useMemo(() => (news ? newsRows(news, V1_URL) : null), [news]);

  const orderLine = order
    ? [order.time, order.pieces === 1 ? t('orderPiece') : order.pieces > 1 ? t('orderPieces', { n: order.pieces }) : '', order.total > 0 ? money(order.total) : '']
      .filter(Boolean).join(' · ')
    : t('orderHistory');
  const stage = order ? t(order.stage === 'preparing' ? 'trackPreparing' : 'orderStatusPending') : '';

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TabHeader title={t('tabClub')} />
      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        <View style={[s.food, order && { borderBottomColor: color.askLine }]}>
          <View style={s.foodBody}>
            <View style={s.head}>
              <Text style={s.title} accessibilityRole="header">{t('svFood')}</Text>
              <Text style={s.aside} numberOfLines={1}>{RESTAURANT}</Text>
            </View>
            <View style={s.foodLine}>
              <Text style={s.foodText}>{t('svFoodDesc')}</Text>
              <Button label={t('foodMenu')} onPress={() => router.push('/menu')} />
            </View>
          </View>
          {/* The member's order: yellow while one is on its way (it waits on them: to pay, or to be met at the table). */}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={[t('myOrders'), stage, orderLine].filter(Boolean).join(', ')}
            onPress={() => router.push('/club/orders')}
            style={({ pressed }) => [s.order, order && s.orderOn, pressed && { opacity: 0.6 }]}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.rowTitle} numberOfLines={1}>{t('myOrders')}</Text>
              <Text style={s.rowSub} numberOfLines={2}>{orderLine}</Text>
            </View>
            {order ? <Tag label={stage} tone={order.stage === 'preparing' ? 'navy' : 'outline'} /> : null}
            <ChevronRightIcon color={color.muted} />
          </Pressable>
        </View>

        <Tile style={s.rows}>
          <NavRow first icon={<CoachIcon color={color.navy} />} title={t('svCoach')} sub={t('svCoachDesc')} onPress={() => router.push('/club/coaching')} />
          <NavRow icon={<MembersIcon color={color.navy} />} title={t('clubMembers')} sub={t('clubMembersDesc')} onPress={() => router.push('/club/members')} />
          <NavRow icon={<ChartIcon color={color.navy} />} title={t('clubRanking')} sub={t('clubRankingDesc')} onPress={() => openV1(CLUB_PAGES.ranking)} />
        </Tile>

        <Tile title={t('newsTag')} style={s.news}>
          <View>
            {/* Until the news is read the tile holds its place with an empty row; with none, V1's own welcome line. */}
            {rows === null ? <View style={s.newsRow} />
              : rows.length === 0 ? <NewsLine row={{ id: 'welcome', title: t('newsWelcomeTitle'), image: null, link: null }} />
                : rows.map(row => <NewsLine key={row.id} row={row} />)}
          </View>
        </Tile>

        <Tile title={t('comingSoon')} style={{ gap: 10 }}>
          <View style={s.grid}>
            {SOON.map(([title, sub]) => (
              <View key={title} style={s.cell}>
                <Text style={s.cellTitle} numberOfLines={1}>{t(title)}</Text>
                <Text style={s.cellSub} numberOfLines={2}>{t(sub)}</Text>
              </View>
            ))}
          </View>
        </Tile>
      </ScrollView>
    </View>
  );
}

/** One piece of news: its picture, its title, and — when it leads somewhere — the page it opens. */
function NewsLine({ row }: { row: NewsRow }) {
  const inside = (
    <>
      <NewsPicture uri={row.image} />
      <Text style={s.newsTitle} numberOfLines={2}>{row.title}</Text>
      {row.link ? <ExternalIcon color={color.muted} /> : null}
    </>
  );
  const link = row.link;
  if (!link) return <View style={s.newsRow}>{inside}</View>;
  return (
    <Pressable
      accessibilityRole="link" accessibilityHint={t('opensInBrowser')}
      onPress={() => openWeb(link)} style={({ pressed }) => [s.newsRow, pressed && { opacity: 0.6 }]}
    >
      {inside}
    </Pressable>
  );
}

/**
 * The picture beside a piece of news. It says nothing the title does not,
 * so a screen reader passes it by. With no picture, or one that does not
 * load, the box carries the club's mark.
 */
function NewsPicture({ uri }: { uri: string | null }) {
  // The address that failed, not a yes or no: a new picture for the same piece of news is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={s.picture} aria-hidden>
      {uri && failed !== uri
        ? <Image source={{ uri }} style={s.pictureImage} resizeMode="cover" onError={() => setFailed(uri)} />
        : <ClubIcon size={20} color={color.dash} />}
    </View>
  );
}

const s = StyleSheet.create({
  title: { flexShrink: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  food: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, borderBottomWidth: 1, borderBottomColor: color.line },
  foodBody: { paddingHorizontal: 16, paddingVertical: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  aside: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  foodLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  foodText: { flex: 1, minWidth: 0, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  order: { minHeight: 52, paddingVertical: 6, paddingLeft: 16, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  orderOn: { backgroundColor: color.ask, borderTopColor: color.askLine },
  rowTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  rowSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  rows: { paddingVertical: 4, gap: 0 },
  news: { paddingBottom: 0, gap: 8 },
  newsRow: { minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  newsTitle: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  picture: { width: 64, height: 48, borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  pictureImage: { width: '100%', height: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  // 56 high as drawn; on a narrow phone the second line wraps and the row of cells grows with it.
  cell: { flexBasis: '48%', flexGrow: 1, minWidth: 0, minHeight: 56, paddingHorizontal: 10, paddingVertical: 10, justifyContent: 'center', borderWidth: 1, borderColor: color.line, borderRadius: 6, backgroundColor: color.cell },
  cellTitle: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted },
  cellSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
});
