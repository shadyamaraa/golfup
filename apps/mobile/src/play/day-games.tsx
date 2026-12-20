// A day's games on 03 · Тоглох, each a card (the owner's word of 2026-12-20:
// a day with more than one game scrolls sideways, as a carousel). A day's
// only game takes the whole width; with more, each card takes most of it,
// the next one shows at the edge, the shelf stops on a card, and the dots
// under it say which of them is in front («3/28» past seven). What a card says is the row's
// (list-model.ts: gameRow); the seats are drawn as dots, a full one for each
// player.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { LockIcon } from '../ui/icons';
import { Tag } from '../ui/kit';
import { Press } from '../ui/press';
import { CARD_GAP, cardAt, cardWidth, type GameRow, type Tag as RowTag } from './list-model';

const TAG: Record<RowTag, { key: 'tagLive' | 'invite' | 'full' | 'open'; tone: 'live' | 'navy' | 'plain' | 'outline'; edge: string }> = {
  live: { key: 'tagLive', tone: 'live', edge: color.red },
  invite: { key: 'invite', tone: 'navy', edge: color.accent },
  full: { key: 'full', tone: 'plain', edge: color.dash },
  open: { key: 'open', tone: 'outline', edge: color.navy },
};

// Past this many seats the dots would not fit a card: the count alone says it.
const DOTS_MAX = 8;
// Past this many cards a day's dots would not fit a line: «3/28» says where the shelf is.
const DAY_DOTS_MAX = 7;

export function DayGames({ rows, onOpen }: { rows: GameRow[]; onOpen: (id: string) => void }) {
  const { width: screen } = useWindowDimensions();
  const width = cardWidth(screen, rows.length);
  const [front, setFront] = useState(0);
  if (rows.length <= 1) {
    return <View style={s.single}>{rows.map(row => <GameCard key={row.id} row={row} width={width} onPress={() => onOpen(row.id)} />)}</View>;
  }
  return (
    <View style={s.carousel}>
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        snapToInterval={width + CARD_GAP} snapToAlignment="start" decelerationRate="fast" disableIntervalMomentum
        contentContainerStyle={s.track}
        onScroll={e => setFront(cardAt(e.nativeEvent.contentOffset.x, width, rows.length))} scrollEventThrottle={32}
      >
        {rows.map((row, i) => (
          <GameCard key={row.id} row={row} width={width} place={t('cardOf', { n: i + 1, of: rows.length })} onPress={() => onOpen(row.id)} />
        ))}
      </ScrollView>
      <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
        {rows.length <= DAY_DOTS_MAX
          ? rows.map((row, i) => <View key={row.id} style={[s.dot, i === front && s.dotOn]} />)
          : <Text style={s.place2}>{t('cardOf', { n: front + 1, of: rows.length })}</Text>}
      </View>
    </View>
  );
}

function GameCard({ row, width, place, onPress }: { row: GameRow; width: number; place?: string; onPress: () => void }) {
  const tag = TAG[row.tag];
  const { taken, slots } = row.seats;
  const said = [place, row.time, row.location, row.locked ? t('gamePrivate') : null, row.sub, t(tag.key), row.count].filter(Boolean).join(', ');
  return (
    <Press accessibilityRole="link" accessibilityLabel={said} onPress={onPress} scaleTo={0.98} style={[s.card, { width }]}>
      <View style={[s.edge, { backgroundColor: tag.edge }]} />
      <View style={s.top}>
        <Text style={s.time}>{row.time}</Text>
        <Tag label={t(tag.key)} tone={tag.tone} />
      </View>
      <Text style={s.place} numberOfLines={2}>{row.location}</Text>
      <View style={s.subRow}>
        {row.locked && <LockIcon color={color.muted} />}
        <Text style={s.sub} numberOfLines={2}>{row.sub}</Text>
      </View>
      <View style={s.foot}>
        {slots > 0 && slots <= DOTS_MAX ? (
          <View style={s.seats}>
            {Array.from({ length: slots }, (_, i) => <View key={i} style={[s.seat, i < taken ? s.seatTaken : s.seatFree]} />)}
          </View>
        ) : <View />}
        <Text style={s.count}>{row.count}</Text>
      </View>
    </Press>
  );
}

const s = StyleSheet.create({
  single: { paddingBottom: 6 },
  carousel: { marginHorizontal: -16, paddingBottom: 2 },
  // Room above and below for the cards' shadow, which a scrolling row would cut.
  track: { paddingHorizontal: 16, paddingVertical: 6, gap: CARD_GAP },
  card: {
    backgroundColor: color.white, borderRadius: 16, boxShadow: '0px 3px 12px rgba(11, 31, 51, 0.08)',
    paddingVertical: 12, paddingLeft: 18, paddingRight: 14, gap: 6, overflow: 'hidden',
  },
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  time: { fontFamily: font.display, fontSize: 28, lineHeight: 32, color: color.ink, fontVariant: ['tabular-nums'] },
  place: { fontFamily: font.textSemi, fontSize: 15, lineHeight: 20, color: color.ink },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sub: { flexShrink: 1, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  seats: { flexDirection: 'row', gap: 5 },
  seat: { width: 12, height: 12, borderRadius: 6 },
  seatTaken: { backgroundColor: color.navy },
  seatFree: { borderWidth: 1.5, borderColor: color.dash, borderStyle: 'dashed' },
  count: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.field },
  dotOn: { width: 18, backgroundColor: color.navy },
  place2: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
});
