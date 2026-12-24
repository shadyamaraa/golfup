// The pieces the member's own page (19 · Профайл ба гандикап) is drawn
// from, to the design's measures: the member's card, the Handicap Index®
// card, the strokes from each tee, the scores, the index over the year and
// the six figures. What they draw is a model's (profile-model.ts), never a
// record.
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { t } from '../i18n';
import type { Lang } from '../i18n/dates';
import { cardBox, color, font, radius, space } from '../theme/tokens';
import { ChevronDownIcon, ChevronUpIcon } from '../ui/icons';
import { Button, Tag } from '../ui/kit';
import { Avatar } from '../ui/avatar';
import {
  CHART_HEIGHT, chartNearest, historyChart,
  type Anchor, type Card, type CourseTile, type HistoryTile, type IndexTile, type ScoreRow, type ScoresTile, type StatCell,
} from './profile-model';

// The tees of a course stand five to a row, as the design draws the club's own course.
const TEES_A_ROW = 5;

/** A tile's head: what it is, a line under that, and at its end the mark of trial data. */
function Head({ title, sub, trial = false }: { title: string; sub?: string; trial?: boolean }) {
  return (
    <View style={s.head}>
      <View style={s.headWords}>
        <Text style={s.title} accessibilityRole="header">{title}</Text>
        {sub ? <Text style={s.sub}>{sub}</Text> : null}
      </View>
      {trial ? <Tag label={t('ghinTrialShort')} tone="outline" /> : null}
    </View>
  );
}

/** A white tile from edge to edge of the screen, a line over and under it. */
export function Block({ children, flush = false }: { children: ReactNode; flush?: boolean }) {
  return <View style={[s.block, flush && s.flush]}>{children}</View>;
}

/** Who the page is of: their initials, their name, since when and — where the record says — whether a man or a woman. */
export function MemberCard({ card, avatar }: { card: Card; avatar?: string }) {
  return (
    <Block>
      <View style={s.card}>
        <Avatar avatar={avatar} initials={card.initials} style={s.square} textStyle={s.squareText} />
        <View style={s.cardWords}>
          <Text style={s.name} numberOfLines={1} accessibilityRole="header">{card.name}</Text>
          {card.line ? <Text style={s.sub}>{card.line}</Text> : null}
        </View>
      </View>
    </Block>
  );
}

/** What stands in a tile where there is nothing to show yet, or it could not be had: the words, and «Дахин оролдох» for a failure. */
export function Words({ words, failed = false, onAgain }: { words: string; failed?: boolean; onAgain?: () => void }) {
  return (
    <>
      <Text style={s.words} {...(failed ? { accessibilityRole: 'alert' as const } : null)}>{words}</Text>
      {failed && onAgain ? <Button kind="outline" label={t('tryAgain')} onPress={onAgain} /> : null}
    </>
  );
}

/** A tile that is only a title and words: the GHIN® records on their way, or not to be read. */
export function PlainBlock({ title, words, failed = false, onAgain }: { title: string; words: string; failed?: boolean; onAgain?: () => void }) {
  return (
    <Block>
      <Head title={title} />
      <Words words={words} failed={failed} onAgain={onAgain} />
    </Block>
  );
}

/** Figures under their captions, side by side on grey: the cells of the index card and of the scores. */
function Cells({ cells, height, small = false }: { cells: { key: string; label: string; value: string }[]; height: number; small?: boolean }) {
  return (
    <View style={s.cells}>
      {cells.map(cell => (
        <View key={cell.key} style={[s.cell, { height }]} accessible accessibilityLabel={`${cell.label} ${cell.value}`}>
          <Text style={s.cellLabel} numberOfLines={1}>{cell.label}</Text>
          <Text style={small ? s.cellValueSmall : s.cellValue} numberOfLines={1}>{cell.value}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * The Handicap Index® as GHIN® has it: whose it is there and when it was
 * revised, the index in large figures, and under it the lowest of the
 * year, the latest score and how many scores count.
 */
export function IndexCard({ tile, onAgain }: { tile: IndexTile; onAgain: () => void }) {
  return (
    <Block>
      <View style={s.indexHead}>
        <View style={s.headWords}>
          <Text style={s.title} accessibilityRole="header">{tile.title}</Text>
          <Text style={s.subMedium} {...(tile.failed ? { accessibilityRole: 'alert' as const } : null)}>{tile.sub}</Text>
        </View>
        <Text style={s.index} accessibilityLabel={tile.said}>{tile.index}</Text>
      </View>
      {tile.failed ? <Button kind="outline" label={t('tryAgain')} onPress={onAgain} /> : null}
      {tile.cells.length ? <Cells cells={tile.cells} height={52} /> : null}
      {tile.trial ? <Text style={s.trial}>{tile.trial}</Text> : null}
    </Block>
  );
}

/** The strokes the index is worth from every tee of the club's courses. */
export function CourseBlock({ tile }: { tile: CourseTile }) {
  return (
    <Block>
      <Head title={tile.title} sub={tile.sub} trial={tile.trial} />
      {tile.courses.map(course => (
        <View key={course.key} style={s.course}>
          <View style={s.courseHead}>
            <Text style={s.courseName} numberOfLines={1}>{course.name}</Text>
            <Text style={s.coursePar}>{course.par}</Text>
          </View>
          {course.groups.map(group => (
            <View key={group.key} style={s.course}>
              {group.head ? <Text style={s.groupHead}>{group.head}</Text> : null}
              {rowsOf(group.tees, TEES_A_ROW).map((row, i) => (
                <View key={i} style={s.cells}>
                  {row.map((tee, j) => (tee ? (
                    <View key={tee.key} style={[s.cell, s.tee]} accessible accessibilityLabel={tee.said}>
                      <Text style={s.teeName} numberOfLines={1}>{tee.name.toUpperCase()}</Text>
                      <Text style={s.teeStrokes} numberOfLines={1}>{tee.strokes}</Text>
                      <Text style={s.teeRatings} numberOfLines={1}>{tee.ratings}</Text>
                    </View>
                  ) : <View key={`none${j}`} style={s.noTee} />))}
                </View>
              ))}
            </View>
          ))}
        </View>
      ))}
      <Text style={s.legend}>{tile.legend}</Text>
    </Block>
  );
}

/** A list in rows of `n`, the last one filled out with nothing: every cell keeps the width of one of `n`. */
function rowsOf<X>(list: X[], n: number): (X | null)[][] {
  const rows: (X | null)[][] = [];
  for (let i = 0; i < list.length; i += n) {
    const row: (X | null)[] = list.slice(i, i + n);
    while (row.length < n) row.push(null);
    rows.push(row);
  }
  return rows;
}

function Score({ row }: { row: ScoreRow }) {
  return (
    <View style={s.scoreRow} accessible accessibilityLabel={row.said}>
      <Text style={s.score} numberOfLines={1}>{row.score}</Text>
      <View style={s.scoreWords}>
        <View style={s.scoreCourse}>
          <Text style={s.scoreName} numberOfLines={1}>{row.course}</Text>
          {row.tags.map(tag => <Tag key={tag.key} label={tag.label} tone={tag.key === 'new' ? 'navy' : 'outline'} />)}
        </View>
        <Text style={s.sub} numberOfLines={2}>{row.meta}</Text>
      </View>
      <View style={s.scoreEnd}>
        <View style={[s.diff, row.used && s.diffUsed]}><Text style={[s.diffText, row.used && s.diffTextUsed]}>{row.diff}</Text></View>
        {row.adjust ? <Text style={s.adjust}>{row.adjust}</Text> : null}
      </View>
    </View>
  );
}

/**
 * The scores the index is worked out from, the ones it counts filled in,
 * and over them the scores posted since: eight of them, and the rest
 * behind «Бүгдийг харах». Where there is none to show, the words say why.
 */
export function ScoresBlock({ tile, onMore, onAgain }: { tile: ScoresTile; onMore: () => void; onAgain: () => void }) {
  if (tile.state !== 'list') {
    return (
      <Block>
        <Head title={tile.title} trial={tile.trial} />
        <Words words={tile.words} failed={tile.state === 'failed'} onAgain={onAgain} />
      </Block>
    );
  }
  return (
    <Block flush>
      <View style={s.scoresHead}><Head title={tile.title} sub={tile.sub} trial={tile.trial} /></View>
      {tile.stats.length ? <View style={s.scoreStats}><Cells cells={tile.stats} height={44} small /></View> : null}
      <View style={s.tableHead}>
        <Text style={[s.colName, s.colScore]} numberOfLines={1}>{tile.head[0].toUpperCase()}</Text>
        <Text style={[s.colName, s.colWhere]} numberOfLines={1}>{tile.head[1].toUpperCase()}</Text>
        {/* A mark is written as it is, never in capitals. */}
        <Text style={[s.colName, s.colDiff]} numberOfLines={1}>{tile.head[2]}</Text>
      </View>
      {tile.rows.map(row => <Score key={row.key} row={row} />)}
      {tile.more ? (
        <Pressable
          accessibilityRole="button" accessibilityState={{ expanded: tile.more.open }} onPress={onMore}
          style={({ pressed }) => [s.more, pressed && { opacity: 0.6 }]}
        >
          <Text style={s.moreText}>{tile.more.label}</Text>
          {tile.more.open ? <ChevronUpIcon color={color.navyInk} /> : <ChevronDownIcon color={color.navyInk} />}
        </Pressable>
      ) : null}
      <View style={s.scoresLegend}>
        <View style={s.legendMark} aria-hidden />
        <Text style={s.legend}>{tile.legend}</Text>
      </View>
    </Block>
  );
}

// A word written at a place across the chart: from it, up to it, or with its middle on it.
const NOTE_WIDTH = 132;
function placed(x: number, anchor: Anchor, width: number, box: number) {
  if (anchor === 'start') return { left: x, textAlign: 'left' as const };
  if (anchor === 'end') return { right: width - x, textAlign: 'right' as const };
  return { left: x - box / 2, width: box, textAlign: 'center' as const };
}

/**
 * The index over the last year as a step line: flat until the day it was
 * revised, the highest, the lowest and the index now marked on it. A touch
 * — or a finger drawn across — shows the revision nearest to it: a line
 * down the chart at its day, a dot on the line, and its index and day in a
 * note over it; a finger lifted leaves it to be read. Under the chart every
 * change stands as a list, folded away until it is asked for.
 */
export function HistoryBlock({ tile, lang }: { tile: HistoryTile; lang: Lang }) {
  const [width, setWidth] = useState(0);
  const [shown, setShown] = useState<number | null>(null);
  const [listed, setListed] = useState(false);
  const chart = useMemo(() => (width > 0 ? historyChart(tile, width, lang, t) : null), [tile, width, lang]);
  // A change that is no longer there — a newer record has fewer — is not pointed at.
  const at = chart && shown !== null && shown < chart.xs.length ? shown : null;
  const point = (e: GestureResponderEvent) => { if (chart) setShown(chartNearest(chart, e.nativeEvent.locationX)); };

  return (
    <Block flush>
      <View style={s.historyTop}>
        <Head title={tile.title} sub={tile.sub} trial={tile.trial} />
        <View
          style={s.chart} onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}
          accessible accessibilityRole="image" accessibilityLabel={tile.about}
        >
          {chart ? (
            <>
              <Svg width={chart.width} height={chart.height} aria-hidden>
                {chart.grid.map(k => <Path key={k.text} d={`M${chart.left},${k.y}H${chart.right}`} stroke={color.line} strokeWidth={1} />)}
                <Path d={`M${chart.left},${chart.bottom}H${chart.right}`} stroke={color.line} strokeWidth={1} />
                {at !== null ? <Path d={`M${chart.xs[at]},${chart.top}V${chart.bottom}`} stroke={color.field} strokeWidth={1} /> : null}
                <Path d={chart.path} stroke={color.navyInk} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                {chart.high ? <Circle cx={chart.high.x} cy={chart.high.dotY} r={4} fill={color.white} stroke={color.navyInk} strokeWidth={2} /> : null}
                {chart.low ? <Circle cx={chart.low.x} cy={chart.low.dotY} r={4} fill={color.white} stroke={color.navyInk} strokeWidth={2} /> : null}
                {chart.end ? <Circle cx={chart.end.x} cy={chart.end.y} r={4.5} fill={color.navyInk} /> : null}
                {/* A time with no index has a day and no place on the line: no dot there. */}
                {at !== null && chart.ys[at] !== null ? <Circle cx={chart.xs[at]} cy={chart.ys[at] as number} r={5} fill={color.navyInk} stroke={color.white} strokeWidth={2} /> : null}
              </Svg>
              {/* Up to the frame's left and as long as it is: «14.5» is wider than the margin, and is not to be folded. */}
              {chart.grid.map(k => <Text key={k.text} style={[s.tick, { top: k.y - 7 }, placed(chart.left - 7, 'end', chart.width, 0)]} numberOfLines={1}>{k.text}</Text>)}
              {chart.ticks.map(k => <Text key={`${k.x}`} style={[s.tick, { top: chart.bottom + 4 }, placed(k.x, k.anchor, chart.width, 56)]} numberOfLines={1}>{k.text}</Text>)}
              {chart.high ? <Text style={[s.chartLabel, { top: chart.high.y - 11 }, placed(chart.high.x, chart.high.anchor, chart.width, 120)]} numberOfLines={1}>{chart.high.text}</Text> : null}
              {chart.low ? <Text style={[s.chartLabel, { top: chart.low.y - 11 }, placed(chart.low.x, chart.low.anchor, chart.width, 120)]} numberOfLines={1}>{chart.low.text}</Text> : null}
              {chart.end ? <Text style={[s.chartNow, { left: chart.end.x + 9, top: chart.end.y - 8 }]} numberOfLines={1}>{chart.end.text}</Text> : null}
              {at !== null ? (
                // Over the revision, but never past the chart's edge.
                <View style={[s.note, { left: Math.min(Math.max(chart.xs[at] - NOTE_WIDTH / 2, 0), Math.max(chart.width - NOTE_WIDTH, 0)) }]} accessibilityLiveRegion="polite">
                  <Text style={s.noteIndex}>{chart.notes[at].index}</Text>
                  <Text style={s.noteDay}>{chart.notes[at].day}</Text>
                </View>
              ) : null}
              <View
                style={StyleSheet.absoluteFill}
                onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
                onResponderGrant={point} onResponderMove={point}
              />
            </>
          ) : null}
        </View>
      </View>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: listed }} onPress={() => setListed(on => !on)}
        style={({ pressed }) => [s.listRow, pressed && { opacity: 0.6 }]}
      >
        <Text style={s.listLabel}>{tile.listLabel}</Text>
        {listed ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
      </Pressable>
      {listed ? tile.list.map(row => (
        <View key={row.key} style={s.change} accessible accessibilityLabel={`${row.day}, ${row.index}`}>
          <Text style={s.changeDay}>{row.day}</Text>
          <Text style={s.changeIndex}>{row.index}</Text>
        </View>
      )) : null}
    </Block>
  );
}

/** The six figures of the member's time in the club, three to a row. */
export function StatsBlock({ title, cells }: { title: string; cells: StatCell[] }) {
  return (
    <Block>
      <Head title={title} />
      <View style={s.statRows}>
        {rowsOf(cells, 3).map((row, i) => (
          <View key={i} style={s.cells}>
            {row.map((cell, j) => (cell ? (
              <View key={cell.key} style={[s.cell, s.stat]} accessible accessibilityLabel={cell.said}>
                <Text style={s.cellValue} numberOfLines={1}>{cell.value}</Text>
                <Text style={s.cellLabel} numberOfLines={1}>{cell.label}</Text>
              </View>
            ) : <View key={`none${j}`} style={s.noTee} />))}
          </View>
        ))}
      </View>
    </Block>
  );
}

// The score's column, the same in the head and in every row: «SCORE» with its letters apart takes forty-one points,
// and is not to be cut short.
const SCORE_COL = 46;

const s = StyleSheet.create({
  block: { ...cardBox, paddingHorizontal: space.padX, paddingVertical: space.padY, gap: 10 },
  flush: { paddingHorizontal: 0, paddingVertical: 0, gap: 0 },
  head: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  headWords: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  subMedium: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  words: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
  trial: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.muted },

  card: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  square: { width: 56, height: 56, borderRadius: 4, backgroundColor: color.navy, alignItems: 'center', justifyContent: 'center' },
  squareText: { fontFamily: font.textBold, fontSize: 20, lineHeight: 24, color: color.white },
  cardWords: { flex: 1, minWidth: 0 },
  name: { fontFamily: font.textBold, fontSize: 18, lineHeight: 24, color: color.ink },

  indexHead: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  index: { fontFamily: font.display, fontSize: 44, lineHeight: 46, color: color.ink, fontVariant: ['tabular-nums'] },

  cells: { flexDirection: 'row', gap: 2 },
  cell: { flex: 1, minWidth: 0, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  cellLabel: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  cellValue: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  cellValueSmall: { fontFamily: font.display, fontSize: 18, lineHeight: 22, color: color.ink, fontVariant: ['tabular-nums'] },

  course: { gap: 4 },
  courseHead: { minHeight: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  courseName: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  coursePar: { fontFamily: font.textBold, fontSize: 11, lineHeight: 18, letterSpacing: 0.66, color: color.muted },
  groupHead: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.muted },
  tee: { height: 62 },
  noTee: { flex: 1, minWidth: 0 },
  teeName: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  teeStrokes: { fontFamily: font.display, fontSize: 24, lineHeight: 26, color: color.ink, fontVariant: ['tabular-nums'] },
  teeRatings: { fontFamily: font.text, fontSize: 11, lineHeight: 14, color: color.muted, fontVariant: ['tabular-nums'] },
  legend: { flexShrink: 1, fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.muted },

  scoresHead: { paddingHorizontal: space.padX, paddingTop: space.padY },
  scoreStats: { marginHorizontal: space.padX, marginTop: 10 },
  tableHead: { marginTop: 10, height: 30, paddingHorizontal: space.padX, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: color.cell, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  colName: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  colScore: { width: SCORE_COL },
  colWhere: { flex: 1, minWidth: 0 },
  colDiff: { width: 56, textAlign: 'right' },
  scoreRow: { minHeight: 52, paddingHorizontal: space.padX, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: 1, borderBottomColor: color.line },
  score: { width: SCORE_COL, fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  scoreWords: { flex: 1, minWidth: 0 },
  scoreCourse: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scoreName: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  scoreEnd: { width: 56, alignItems: 'flex-end' },
  diff: { borderRadius: radius.tag, paddingHorizontal: 6, paddingVertical: 1 },
  diffUsed: { backgroundColor: color.navy },
  diffText: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  diffTextUsed: { fontFamily: font.display, color: color.white },
  adjust: { paddingRight: 6, fontFamily: font.text, fontSize: 11, lineHeight: 14, color: color.muted, fontVariant: ['tabular-nums'] },
  more: { height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderBottomWidth: 1, borderBottomColor: color.line },
  moreText: { fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.navyInk },
  scoresLegend: { marginHorizontal: space.padX, marginTop: 10, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendMark: { width: 10, height: 10, borderRadius: 2, backgroundColor: color.navy },

  historyTop: { paddingHorizontal: space.padX, paddingTop: space.padY, gap: 10 },
  chart: { height: CHART_HEIGHT },
  tick: { position: 'absolute', fontFamily: font.text, fontSize: 11, lineHeight: 14, color: color.muted, fontVariant: ['tabular-nums'] },
  chartLabel: { position: 'absolute', fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.ink, fontVariant: ['tabular-nums'] },
  chartNow: { position: 'absolute', fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  note: { position: 'absolute', top: 0, width: NOTE_WIDTH, height: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: color.tile, borderWidth: 1, borderColor: color.line, borderRadius: radius.tag },
  noteIndex: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  noteDay: { fontFamily: font.text, fontSize: 11, lineHeight: 14, color: color.muted, fontVariant: ['tabular-nums'] },
  listRow: { marginHorizontal: space.padX, marginTop: 10, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  listLabel: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  change: { marginHorizontal: space.padX, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  changeDay: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  changeIndex: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },

  statRows: { gap: 2 },
  stat: { height: 52 },
});
