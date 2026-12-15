// The pieces the two season tabs of the ranking's screen (18 · Чансаа ба
// статистик) are drawn from — «Eagle · Birdie» and «Статистик»: the row of
// seasons to choose from, a section's head, the figures under their
// captions, the best of something in a row of its own, the formats, a
// champion's row, and a course's table of eagles and birdies. The design
// canvas draws neither tab: they are made of what the app's other screens
// are made of — a tournament's results (08) for the figures, the
// tournaments' list (03b) for who won, a card (12) for the table.
//
// What they draw is a model's (src/ranking/season-model.ts), never a record.
import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { ResultLine } from '../play/tournament-list';
import { color, font } from '../theme/tokens';
import { ChevronRightIcon, TrophyIcon } from '../ui/icons';
import { Button, Chip, DotLine, Tag } from '../ui/kit';
import { many, type Best, type Champion, type HoleCourse, type HoleNine, type SeasonTile } from './season-model';

// The screen's side padding.
const PAD_X = 16;
// A course's table: the row's name, nine holes sharing what is left, the nine's total.
const LABEL_W = 56;
const SUM_W = 36;
// A count's type: as the design's cards write a stroke, and no smaller than four letters need to stand apart in a
// column of the narrowest phone the app is drawn for (320 wide: 21 to a column).
const COUNT_SIZE = 15;
const COUNT_LEAST = 9;
// Golf's own words, written the same in both languages (as a card's legend has them).
const BIRDIE = 'Birdie';
const EAGLE = 'Eagle';

/**
 * The seasons to choose from, the latest first, the chosen one filled: the
 * row of filters of the «Тоглох» tab, in a strip under the screen's tabs.
 * More seasons than fit slide sideways.
 */
export function YearStrip({ years, year, onChoose }: { years: number[]; year: number; onChoose: (year: number) => void }) {
  return (
    <View style={s.years}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.yearsRow}>
        {years.map(y => (
          // Read out as «Улирал 2026».
          <Chip key={y} label={String(y)} on={y === year} accessibilityLabel={`${t('statSeason')} ${y}`} onPress={() => onChoose(y)} />
        ))}
      </ScrollView>
    </View>
  );
}

/** A white tile from edge to edge of the screen, a line over and under it: what belongs together stands in one. */
export function Section({ children }: { children: ReactNode }) {
  return <View style={s.section}>{children}</View>;
}

/** A section's head: what it is, and at its end what it is of — the season, a count. */
export function SectionHead({ title, aside }: { title: string; aside?: string }) {
  return (
    <View style={s.head}>
      <Text style={s.title} accessibilityRole="header">{title}</Text>
      {aside ? <Text style={s.aside}>{aside}</Text> : null}
    </View>
  );
}

/**
 * Figures under their captions, side by side (the tiles of a tournament's
 * results). What is to be added to one stands under it, small; the captions
 * and the figures keep one line across the row whether a tile has that or
 * not.
 */
export function Tiles({ tiles }: { tiles: SeasonTile[] }) {
  return (
    <View style={s.tiles}>
      {tiles.map((tile, i) => (
        // Read out as one: «Тэмцээн 5, 5 дууссан».
        <View key={tile.key} style={[s.tile, i > 0 && s.tileRule]} accessible accessibilityLabel={[`${tile.label} ${tile.value}`, tile.sub].filter(Boolean).join(', ')}>
          <Text style={s.caption} numberOfLines={1}>{tile.label.toUpperCase()}</Text>
          <Text style={s.tileValue}>{tile.value}</Text>
          {tile.sub ? <Text style={s.tileSub} numberOfLines={2}>{tile.sub}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/**
 * The best of something: its caption, the figure, and what is to be said of
 * it — part by part, none broken in two where the line turns. A row that
 * leads somewhere is pressed whole, and has the chevron at its end.
 */
export function BestRow({ best, onOpen }: { best: Best; onOpen?: () => void }) {
  const words = (
    <View style={s.bestWords}>
      <Text style={s.caption}>{best.caption.toUpperCase()}</Text>
      <View style={s.bestLine}>
        <Text style={s.bestFigure}>{best.figure}</Text>
        <View style={s.bestSaid}><DotLine line={best.line} style={s.bestText} quiet /></View>
      </View>
    </View>
  );
  // Read out as one line: «Шилдэг тойрог 66 (−6), Ганболд / Тэмүүлэн, R1, Scramble Day».
  if (!best.route || !onOpen) return <View style={s.best} accessible accessibilityLabel={best.label}>{words}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={best.label} onPress={onOpen} style={({ pressed }) => [s.best, pressed && { opacity: 0.7 }]}>
      {words}
      <ChevronRightIcon color={color.muted} />
    </Pressable>
  );
}

/** How many tournaments of each format: «STROKE PLAY · 3». */
export function Formats({ formats }: { formats: { key: string; label: string }[] }) {
  return (
    <View style={s.formats}>
      {formats.map(f => <Tag key={f.key} label={f.label} tone="outline" />)}
    </View>
  );
}

/**
 * A tournament that is over and who took it: its mark — the cup where it
 * has none a phone can draw —, its name, when and where it was, and the
 * line its own row has in the tournaments' list. The row opens the
 * tournament's page.
 */
export function ChampionRow({ row, onOpen }: { row: Champion; onOpen: (row: Champion) => void }) {
  // A mark the phone could not draw gives way to the cup.
  const [failed, setFailed] = useState<string | null>(null);
  const logo = row.logo && row.logo !== failed ? row.logo : null;
  return (
    <Pressable
      accessibilityRole={row.opens ? 'link' : undefined} accessibilityLabel={row.label} disabled={!row.opens} onPress={() => onOpen(row)}
      style={({ pressed }) => [s.champion, pressed && { opacity: 0.7 }]}
    >
      <View style={s.crest}>
        {logo
          ? <Image source={{ uri: logo }} style={s.logo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
          : <TrophyIcon color={color.navy} />}
      </View>
      <View style={s.championWords}>
        <Text style={s.championName} numberOfLines={2}>{row.name}</Text>
        {row.line ? <DotLine line={row.line} style={s.championLine} quiet /> : null}
        {row.results.map((line, i) => <ResultLine key={i} line={line} />)}
      </View>
    </Pressable>
  );
}

/** A quiet line in a section: that it has nothing to list. */
export function Note({ text }: { text: string }) {
  return <Text style={s.note}>{text}</Text>;
}

/** «Цааш үзэх (3)», under a list that has more to show. */
export function More({ rest, onMore }: { rest: number; onMore: () => void }) {
  return (
    <View style={s.foot}>
      <Button kind="outline" label={`${t('showMore')} (${many(rest)})`} onPress={onMore} />
    </View>
  );
}

/**
 * How large a table's counts are written: as a card writes a stroke where
 * the longest of them fits its column, and smaller where it does not — a
 * hole a hundred birdies were made on, on a narrow phone —, down to the
 * size at which the four letters a count has at most (season-model.ts:
 * count) still stand apart in the narrowest column the app is drawn with.
 * Counted in letters, each a little over half its size wide: the phone is
 * not asked to measure a figure before it draws it.
 */
export const countSizeOf = (column: number, letters: number) =>
  Math.max(COUNT_LEAST, Math.min(COUNT_SIZE, Math.floor((column - 2) / (Math.max(1, letters) * 0.52))));
/** How wide a nine's total is: as the design's cards have it, and wider where the longest total needs it. */
export const sumWidthOf = (letters: number) => Math.max(SUM_W, letters * 9 + 8);

const spokenCount = (v: string) => (v === '–' ? '0' : v);

/**
 * A course's eagles and birdies, hole by hole: its name, how many cards
 * they were made on, and a table for each nine as a card has one — the
 * holes, their pars, and how many birdies and eagles were made on each,
 * with the nine's total at the row's end. A figure is tinted the more the
 * larger it is, the largest of the course's table the strongest.
 *
 * `width`: the screen's, by which the columns are measured.
 */
export function CourseTable({ course, width }: { course: HoleCourse; width: number }) {
  const sumWidth = sumWidthOf(course.sumLetters);
  const size = countSizeOf((width - 2 * PAD_X - LABEL_W - sumWidth) / 9, course.cellLetters);
  return (
    <Section>
      <View style={s.courseHead}>
        <Text style={s.title} accessibilityRole="header">{course.name}</Text>
        <DotLine line={course.line} style={s.courseLine} />
      </View>
      {course.nines.map(nine => <Nine key={nine.key} nine={nine} size={size} sumWidth={sumWidth} />)}
    </Section>
  );
}

function Nine({ nine, size, sumWidth }: { nine: HoleNine; size: number; sumWidth: number }) {
  const figure = { fontSize: size, lineHeight: size + 3 };
  const counts = (of: 'birdies' | 'eagles', name: string) => (
    // Read out as one line: «Birdie: 7 6 5 2 1 1 0 0 0 · OUT 22».
    <View style={[s.gridRow, s.countRow]} accessible accessibilityLabel={`${name}: ${nine.cells.map(c => spokenCount(c[of])).join(' ')} · ${nine.sum} ${spokenCount(nine[of])}`}>
      <Text style={[s.gridLabel, s.labelCol]} numberOfLines={1}>{name.toUpperCase()}</Text>
      {nine.cells.map(cell => <Count key={cell.hole} heat={cell.heat[of]} value={cell[of]} figure={figure} />)}
      <Text style={[s.sum, figure, { width: sumWidth }, nine[of] === '–' && s.none]}>{nine[of]}</Text>
    </View>
  );
  return (
    <View>
      <View style={[s.gridRow, s.holesRow]} accessible accessibilityLabel={`${t('scHole')}: ${nine.cells.map(c => c.hole).join(' ')}`}>
        <Text style={[s.gridLabel, s.labelCol]} numberOfLines={1}>{t('scHole').toUpperCase()}</Text>
        {nine.cells.map(cell => <Text key={cell.hole} style={[s.gridCell, s.holeNo]}>{cell.hole}</Text>)}
        <Text style={[s.gridLabel, s.sumLabel, { width: sumWidth }]}>{nine.sum}</Text>
      </View>
      <View style={[s.gridRow, s.parRow]} accessible accessibilityLabel={`${t('par')}: ${nine.cells.map(c => c.par || '–').join(' ')}${nine.par ? ` · ${nine.sum} ${nine.par}` : ''}`}>
        <Text style={[s.gridLabel, s.labelCol]} numberOfLines={1}>{t('par').toUpperCase()}</Text>
        {nine.cells.map(cell => <Text key={cell.hole} style={[s.gridCell, s.parNo]}>{cell.par}</Text>)}
        <Text style={[s.parNo, s.sumLabel, { width: sumWidth, fontFamily: font.display }]}>{nine.par}</Text>
      </View>
      {counts('birdies', BIRDIE)}
      {counts('eagles', EAGLE)}
    </View>
  );
}

/** How many were made on a hole, over the figure's own tint: the more, the stronger; none, a quiet dash on no tint. */
function Count({ heat, value, figure }: { heat: number; value: string; figure: { fontSize: number; lineHeight: number } }) {
  return (
    <View style={s.countCell}>
      {heat > 0 ? <View style={[StyleSheet.absoluteFill, s.heat, { opacity: heat }]} /> : null}
      <Text style={[s.count, figure, value === '–' && s.none]}>{value}</Text>
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  years: { backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  yearsRow: { paddingHorizontal: PAD_X, paddingTop: 5, paddingBottom: 6, gap: 6 },

  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  head: { minHeight: 48, paddingHorizontal: PAD_X, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  aside: { flexShrink: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  caption: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },

  tiles: { minHeight: 60, flexDirection: 'row', borderTopWidth: 1, borderTopColor: color.line },
  tile: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 4, paddingVertical: 8 },
  tileRule: { borderLeftWidth: 1, borderLeftColor: color.line },
  tileValue: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink, ...numbers },
  tileSub: { fontFamily: font.text, fontSize: 11, lineHeight: 14, color: color.muted, textAlign: 'center', ...numbers },

  best: { minHeight: 60, paddingHorizontal: PAD_X, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bestWords: { flex: 1, minWidth: 0, gap: 2 },
  bestLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  bestFigure: { flexShrink: 0, fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink, ...numbers },
  bestSaid: { flex: 1, minWidth: 0 },
  bestText: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.ink, ...numbers },

  formats: { paddingHorizontal: PAD_X, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },

  champion: { flexDirection: 'row', gap: 10, paddingHorizontal: PAD_X, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line },
  crest: { flexShrink: 0, width: 40, height: 40, borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logo: { width: '100%', height: '100%' },
  championWords: { flex: 1, minWidth: 0, gap: 4 },
  championName: { fontFamily: font.textBold, fontSize: 15, lineHeight: 22, color: color.ink },
  championLine: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  note: { paddingHorizontal: PAD_X, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
  foot: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 14, borderTopWidth: 1, borderTopColor: color.line },

  courseHead: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 10, gap: 2 },
  courseLine: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  gridRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD_X, borderTopWidth: 1, borderTopColor: color.line },
  holesRow: { height: 30, backgroundColor: color.cell },
  parRow: { height: 26 },
  countRow: { height: 32 },
  labelCol: { width: LABEL_W },
  gridLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  gridCell: { flex: 1, minWidth: 0, textAlign: 'center' },
  sumLabel: { textAlign: 'center' },
  holeNo: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  parNo: { fontFamily: font.displaySemi, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  countCell: { flex: 1, minWidth: 0, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  heat: { backgroundColor: color.accent },
  count: { fontFamily: font.display, color: color.ink, textAlign: 'center', includeFontPadding: false, ...numbers },
  sum: { fontFamily: font.display, color: color.ink, textAlign: 'center', includeFontPadding: false, ...numbers },
  none: { color: color.muted },
});
