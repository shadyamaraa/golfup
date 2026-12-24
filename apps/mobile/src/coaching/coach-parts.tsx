// The pieces a coach's own page and the two steps opened from coaching
// (16b) are drawn from. The design canvas draws none of the three, so they
// are put together in the coaching page's own language (coaching-parts.tsx):
// who the coach is, a day's times as cells to press — the hour, and under
// it how long and for how much — and a week of a lesson that is repeated.
//
// On a phone too narrow for a cell's words nothing that is a fact is cut
// short: a cell's line of facts goes on to a next line between two of them,
// and every cell of a row grows as tall as the tallest. Only a name and a
// coach's place end in «…», and only past their second line.
import { Children, isValidElement, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle } from 'react-native';
import { color, font, radius } from '../theme/tokens';
import { DotLine, spaceOf } from '../ui/kit';

/**
 * Who a page or a step is about: the square of initials, the name, and
 * under it what the caller has to say — read out as the one line `said`.
 * `big` is the head of a page of its own.
 */
export function PersonHead({ initials, name, said, big = false, children }: {
  initials: string; name: string; said: string; big?: boolean; children?: ReactNode;
}) {
  return (
    <View style={s.head} accessible accessibilityLabel={said}>
      <View style={[s.square, big && s.squareBig]}><Text style={[s.squareText, big && s.squareTextBig]}>{initials}</Text></View>
      <View style={s.headWords}>
        <Text style={[s.name, big && s.nameBig]} numberOfLines={2} accessibilityRole={big ? 'header' : undefined}>{name}</Text>
        {children}
      </View>
    </View>
  );
}

/** A line of facts in the middle of its cell; where it does not fit, the next line begins with a whole fact. */
function Facts({ line, style }: { line: string; style: StyleProp<TextStyle> }) {
  const parts = line.split(' · ');
  return (
    <View style={[s.facts, { columnGap: spaceOf(style) }]}>
      {parts.map((part, i) => <Text key={i} style={[style, s.factsPart]}>{i < parts.length - 1 ? `${part} ·` : part}</Text>)}
    </View>
  );
}

/**
 * One of a coach's times: the hour, and under it how long it is and what
 * it costs — or that it is taken, on grey. `role` 'radio' is one of several
 * of which one is chosen (`on`: navy); a 'button' leads on. `off`: it is
 * not to be pressed. Read out as the one line `cell.said`.
 */
export function TimeCell({ cell, role = 'button', on = false, off = false, taken = false, onPress }: {
  cell: { time: string; facts: string; said: string };
  role?: 'button' | 'radio'; on?: boolean; off?: boolean; taken?: boolean; onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={role} accessibilityLabel={cell.said}
      accessibilityState={role === 'radio' ? { checked: on, disabled: off } : { disabled: off }}
      disabled={off} onPress={onPress}
      style={({ pressed }) => [s.cell, taken && s.cellTaken, on && s.cellOn, pressed && { opacity: 0.75 }]}
    >
      <Text style={[s.cellTime, taken && { color: color.muted }, on && { color: color.white }]}>{cell.time}</Text>
      <Facts line={cell.facts} style={[s.cellFacts, on && { color: color.white }]} />
    </Pressable>
  );
}

/**
 * Cells in rows of `per`, each as wide as the others — the last row's too,
 * however few it has — and as tall as the tallest of its row. Each stands
 * in a place of its own: the places share the row evenly, whatever a cell's
 * own edge and padding take.
 */
export function Cells({ per, children }: { per: number; children: ReactNode }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per));
  return (
    <View style={{ gap: 6 }}>
      {rows.map((row, i) => (
        <View key={i} style={s.cellRow}>
          {row.map((item, j) => <View key={isValidElement(item) && item.key !== null ? item.key : j} style={s.place}>{item}</View>)}
          {Array.from({ length: per - row.length }, (_, j) => <View key={`pad-${j}`} style={s.place} />)}
        </View>
      ))}
    </View>
  );
}

/** A day of times: its title, and its cells under it. */
export function DayBlock({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.dayTitle} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}

/**
 * A week of a lesson that is repeated, or of what was booked read back:
 * when, and at the line's end what there is to say of it — «сул», what the
 * lesson is, or, in grey, that the week has no time to take. A moment too
 * long for the line goes on to a second one between its day and its hour —
 * «2027 оны 1-р сарын 12 ·», and «Мягмар 08:00» under it; what is said of
 * it never does.
 */
export function WeekLine({ when, note, ok, first, said }: { when: string; note: string; ok: boolean; first: boolean; said: string }) {
  return (
    <View style={[s.week, !first && s.weekRule]} accessible accessibilityLabel={said}>
      <View style={s.weekDay}><DotLine line={when} style={[s.weekWhen, !ok && { color: color.muted }]} quiet /></View>
      <Text style={[s.weekNote, !ok && { color: color.muted, fontFamily: font.textMedium }]}>{note}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headWords: { flex: 1, minWidth: 0, gap: 1 },
  square: { width: 40, height: 40, borderRadius: 4, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  squareBig: { width: 48, height: 48 },
  squareText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  squareTextBig: { fontSize: 15 },
  name: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  nameBig: { fontFamily: font.textBold, fontSize: 18, lineHeight: 24 },

  dayTitle: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  cellRow: { flexDirection: 'row', gap: 6 },
  place: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  cell: {
    flexGrow: 1, minHeight: 52, borderRadius: radius.button, borderWidth: 1, borderColor: color.field,
    backgroundColor: color.tile, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 6, gap: 1,
  },
  cellTaken: { backgroundColor: color.cell, borderColor: color.line },
  cellOn: { backgroundColor: color.navy, borderColor: color.navyInk },
  cellTime: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  cellFacts: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.muted, fontVariant: ['tabular-nums'] },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'stretch' },
  factsPart: { flexShrink: 1, maxWidth: '100%', textAlign: 'center' },

  week: { minHeight: 36, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  weekRule: { borderTopWidth: 1, borderTopColor: color.line },
  weekDay: { flex: 1, minWidth: 0 },
  weekWhen: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  weekNote: { flexShrink: 0, maxWidth: '50%', fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink, fontVariant: ['tabular-nums'], textAlign: 'right' },
});
