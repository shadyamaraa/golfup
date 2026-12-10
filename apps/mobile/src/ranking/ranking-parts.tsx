// The pieces the ranking's screen (18 · Чансаа ба статистик) is drawn from,
// sized as the design canvas draws them: the row of tabs, the line that
// says when the ranking was uploaded, the member's own place on the yellow
// band, and the list — a place, a name, points, and how the row moved since
// the ranking before.
import { memo, useCallback, useEffect, useRef, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { t } from '../i18n';
import { You } from '../play/tournament-list';
import { color, font } from '../theme/tokens';
import { Button, Tag } from '../ui/kit';
import { useStill } from '../ui/use-still';
import { RANK_TABS, type Move, type MyRank, type RankRow, type RankTab, type RankingPage } from './ranking-model';

// The screen's side padding.
const PAD_X = 16;
// The columns, as the design draws them: the place, the points, how the row moved; the name has what is left.
const PLACE_WIDTH = 40;
const POINTS_WIDTH = 64;
const MOVE_WIDTH = 52;
// A place stands in the middle of a box this wide, under the square of the first three.
const PLACE_BOX = 24;

// A column is as wide as the design draws it, and as wide as its longest line where the list has a longer one — a
// place of four figures, points in the thousands. Counted in letters, each with a little to spare: the phone is not
// asked to measure a line before it draws it.
const placeWidthOf = (letters: number) => Math.max(PLACE_WIDTH, letters * 9 + 6);
const pointsWidthOf = (letters: number) => Math.max(POINTS_WIDTH, letters * 9 + 2);

/**
 * The screen's tabs (the tournament page's row, in this screen's sizes).
 * While their names fit they share the row's width, as the design draws
 * them; where they do not — large type on a narrow phone — no name is cut
 * short: the row slides sideways, and brings the chosen one into sight.
 * A tab the app has no page of its own for yet leads out to V1's, and says
 * so to a screen reader.
 */
export function RankTabs({ tab, onChoose }: { tab: RankTab; onChoose: (tab: RankTab) => void }) {
  const still = useStill();
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where each name stands in the row; how wide the row is, and all the names together.
  const spots = useRef<Partial<Record<RankTab, { x: number; width: number }>>>({});
  const size = useRef({ row: 0, all: 0 });
  const show = useCallback((k: RankTab, animated: boolean) => {
    const spot = spots.current[k];
    const { row: seen, all } = size.current;
    if (!seen) return;
    // The chosen name in the middle, as far as the row's two ends allow; a row that holds every name does not slide.
    const x = !spot || all <= seen ? 0 : Math.max(0, Math.min(all - seen, spot.x + spot.width / 2 - seen / 2));
    row.current?.scrollTo({ x, animated });
  }, []);
  useEffect(() => { show(tab, !still); }, [tab, still, show]);
  return (
    <View style={s.tabs}>
      <ScrollView
        ref={row} horizontal bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist" contentContainerStyle={s.tabsRow}
        onLayout={(e) => { size.current.row = e.nativeEvent.layout.width; show(tab, false); }}
        onContentSizeChange={(all) => { size.current.all = all; show(tab, false); }}
      >
        {RANK_TABS.map(({ key, label, own }) => (
          <Pressable
            key={key} onPress={() => onChoose(key)} style={s.tab}
            {...(own ? { accessibilityRole: 'tab' as const, accessibilityState: { selected: tab === key } } : { accessibilityRole: 'link' as const })}
            onLayout={(e) => { spots.current[key] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }; }}
          >
            <Text style={[s.tabText, tab === key && { color: color.ink }]} numberOfLines={1}>{t(label).toUpperCase()}</Text>
            {tab === key && <View style={s.tabLine} />}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/** «Шинэчлэгдсэн: 5-р сарын 10 · Ням». */
export function UpdatedLine({ text }: { text: string }) {
  return <View style={s.updated}><Text style={s.updatedText}>{text}</Text></View>;
}

/**
 * How a row moved since the ranking before: a dash for one that kept its
 * place, a pointer and the places for one that did not, «ШИНЭ» for one the
 * ranking before did not have.
 */
function Moved({ move }: { move: Move }) {
  if (move.dir === 'new') return <Tag label={t('rkNew')} />;
  if (move.dir === 'same') return <Text style={s.moveSame}>–</Text>;
  const ink = move.dir === 'up' ? color.ink : color.muted;
  return (
    <View style={s.move}>
      <Svg width={8} height={7} viewBox="0 0 7 6" aria-hidden>
        <Path d={move.dir === 'up' ? 'M3.5 0 7 6H0z' : 'M0 0h7L3.5 6z'} fill={ink} />
      </Svg>
      <Text style={[s.moveText, { color: ink }]}>{move.by}</Text>
    </View>
  );
}

/**
 * The member's own place over the list: the place and how it moved, and the
 * points. Where the two do not fit side by side — long points on a narrow
 * phone — the points go under the place.
 */
export function MineBand({ mine }: { mine: MyRank }) {
  return (
    // Read out as one line: «Таны байр 12, 2 байр ахисан, оноо 254.0».
    <View style={s.band} accessible accessibilityLabel={mine.label}>
      <View style={s.bandSide}>
        <Text style={s.bandCaption}>{t('tnYourPos')}</Text>
        <Text style={s.bandValue}>{mine.place}</Text>
        {mine.move ? <Moved move={mine.move} /> : null}
      </View>
      {mine.points ? (
        <View style={s.bandSide}>
          <Text style={s.bandValue}>{mine.points}</Text>
          <Text style={s.bandUnit}>{t('spPoints').toUpperCase()}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** The list: its head, the rows shown, and «Цааш үзэх» while there are more. */
export function RankTable({ page, onMore }: { page: RankingPage; onMore: () => void }) {
  const placeWidth = placeWidthOf(page.placeLetters);
  const pointsWidth = page.hasPoints ? pointsWidthOf(page.pointsLetters) : 0;
  return (
    <View style={s.table}>
      <View style={s.thead}>
        <Text style={[s.th, { width: placeWidth }]} numberOfLines={1}>{t('tnPos').toUpperCase()}</Text>
        <Text style={[s.th, s.cName]} numberOfLines={1}>{t('rkName').toUpperCase()}</Text>
        {pointsWidth ? <Text style={[s.th, { width: pointsWidth, textAlign: 'right' }]} numberOfLines={1}>{t('spPoints').toUpperCase()}</Text> : null}
        {page.hasMoves ? <View style={s.cMove} /> : null}
      </View>
      {page.rows.map(row => <RankLine key={row.key} row={row} placeWidth={placeWidth} pointsWidth={pointsWidth} hasMoves={page.hasMoves} />)}
      {page.rest > 0 && (
        <View style={s.foot}>
          <Button kind="outline" label={`${t('showMore')} (${page.rest})`} onPress={onMore} />
        </View>
      )}
    </View>
  );
}

/** A row of the list. A name too long for its room goes on to a second line before it is cut. */
const RankLine = memo(function RankLine({ row, placeWidth, pointsWidth, hasMoves }: {
  row: RankRow; placeWidth: number; pointsWidth: number; hasMoves: boolean;
}) {
  return (
    <View style={[s.tr, row.mine && s.trMine]} accessible accessibilityLabel={row.label}>
      <View style={{ width: placeWidth }}>
        {row.place ? (
          <View style={[s.place, row.top && s.placeTop]}>
            <Text style={[s.placeText, row.top && s.placeTopText]}>{row.place}</Text>
          </View>
        ) : null}
      </View>
      <View style={[s.cName, s.nameLine]}>
        <Text style={[s.name, row.top && s.nameTop, row.mine && s.nameMine]} numberOfLines={2}>{row.name}</Text>
        {row.mine && <You />}
      </View>
      {pointsWidth ? <Text style={[s.points, { width: pointsWidth }]} numberOfLines={1}>{row.points}</Text> : null}
      {hasMoves ? <View style={s.cMove}>{row.move ? <Moved move={row.move} /> : null}</View> : null}
    </View>
  );
});

const s = StyleSheet.create({
  tabs: { height: 44, backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  // At least as wide as the row, so that names that fit share it; as wide as the names where they do not.
  tabsRow: { flexGrow: 1 },
  tab: { flexGrow: 1, height: 43, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  tabLine: { position: 'absolute', left: 12, right: 12, bottom: 0, height: 3, backgroundColor: color.accent },

  updated: {
    minHeight: 36, paddingHorizontal: PAD_X, paddingVertical: 8, justifyContent: 'center',
    backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line,
  },
  updatedText: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },

  band: {
    minHeight: 56, paddingHorizontal: PAD_X, paddingVertical: 8, backgroundColor: color.ask, borderBottomWidth: 1, borderBottomColor: color.askLine,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 2,
  },
  bandSide: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  bandCaption: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink },
  bandValue: { fontFamily: font.display, fontSize: 30, lineHeight: 32, color: color.ink, fontVariant: ['tabular-nums'] },
  bandUnit: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },

  table: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  thead: { height: 30, paddingHorizontal: PAD_X, backgroundColor: color.cell, flexDirection: 'row', alignItems: 'center', gap: 6 },
  th: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  cName: { flex: 1, minWidth: 0 },
  cMove: { width: MOVE_WIDTH, alignItems: 'flex-end' },
  tr: { minHeight: 42, paddingHorizontal: PAD_X, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: color.line },
  trMine: { backgroundColor: color.ask },
  place: { alignSelf: 'flex-start', minWidth: PLACE_BOX, height: PLACE_BOX, alignItems: 'center', justifyContent: 'center' },
  placeTop: { borderRadius: 4, backgroundColor: color.navy },
  placeText: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  placeTopText: { fontSize: 15, color: color.white },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  nameTop: { fontFamily: font.textSemi },
  nameMine: { fontFamily: font.textBold },
  points: { textAlign: 'right', fontFamily: font.display, fontSize: 17, lineHeight: 22, color: color.ink, fontVariant: ['tabular-nums'] },
  move: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  moveText: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] },
  moveSame: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  foot: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 14, borderTopWidth: 1, borderTopColor: color.line },
});
