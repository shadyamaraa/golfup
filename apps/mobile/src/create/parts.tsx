// The pieces the three steps of making a game are drawn from, sized as the
// design canvas draws them (05 · Тоглолт үүсгэх): a field's label, the chips
// one of which is chosen, a two-line choice, a field that opens a picker, the
// grey note under a field, and the bottom bar's buttons.
import { Children, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, font, radius, touch } from '../theme/tokens';

/** A field's name, over it. */
export function Label({ children }: { children: string }) {
  return <Text style={s.label}>{children}</Text>;
}

/** A field with its name: the name, 4 px, the control. */
export function Named({ label, children, style }: { label: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap: 4 }, style]}><Label>{label}</Label>{children}</View>;
}

/** A row of chips, one of them chosen. */
export function Choices({ label, children }: { label: string; children: ReactNode }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.choices}>{children}</View>;
}

/**
 * Chips in rows of `per`, each as wide as the others — the last row's too,
 * however few it has.
 */
export function Grid({ label, per, children }: { label: string; per: number; children: ReactNode }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per));
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: 6 }}>
      {rows.map((row, i) => (
        <View key={i} style={s.choices}>
          {row}
          {Array.from({ length: per - row.length }, (_, j) => <View key={`pad-${j}`} style={s.pad} />)}
        </View>
      ))}
    </View>
  );
}

/**
 * One chip: «18 нүх», «4», «9/9». It shares its row equally with the others.
 * `note` is a second, smaller line («Удахгүй» on what cannot be chosen yet).
 * `words` is a chip that says no figure («Clubhouse-д төлөх»): its hyphen is
 * a word's, not a column of figures', and words too long for the chip take a
 * second line before they are cut short («Бэлэн болсон даруй» on a narrow
 * phone).
 */
export function Choice({ label, note, on, big = false, disabled = false, words = false, onPress }: {
  label: string; note?: string; on: boolean; big?: boolean; disabled?: boolean; words?: boolean; onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on, disabled }} accessibilityLabel={note ? `${label}, ${note}` : label}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.choice, on && s.on, disabled && s.disabled, pressed && s.pressed]}
    >
      <Text
        style={[s.choiceText, big && { fontSize: 15 }, words && s.choiceWords, on && { color: color.white }, disabled && { color: color.muted }]}
        numberOfLines={words && !note ? 2 : 1}
      >
        {label}
      </Text>
      {note ? <Text style={s.choiceNote} numberOfLines={1}>{note}</Text> : null}
    </Pressable>
  );
}

/**
 * A choice that says something about itself: a course and how its time is
 * set, who may see the game. With nothing to say (`sub` left out) it is the
 * name alone, one line high.
 */
export function OptionRow({ title, sub, on, onPress }: { title: string; sub?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={sub ? `${title}, ${sub}` : title} onPress={onPress}
      style={({ pressed }) => [s.option, !sub && { height: touch }, on && s.on, pressed && s.pressed]}
    >
      <Text style={[s.optionTitle, on && { color: color.white }]} numberOfLines={1}>{title}</Text>
      {sub ? <Text style={[s.optionSub, on && { color: color.white }]} numberOfLines={1}>{sub}</Text> : null}
    </Pressable>
  );
}

/** A field that opens a picker: what is chosen, a note on the right («7 хэлбэрээс») and an icon. */
export function PickField({ label, value, note, icon, onPress, disabled = false }: {
  label: string; value: string; note?: string; icon: ReactNode; onPress: () => void; disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.field, disabled && s.disabled, pressed && s.pressed]}
    >
      <Text style={s.fieldText} numberOfLines={1}>{value}</Text>
      {note ? <Text style={s.fieldNote} numberOfLines={1}>{note}</Text> : null}
      {icon}
    </Pressable>
  );
}

/**
 * The grey note under a field: a line, a smaller one, and a word that undoes
 * something — on the right, or under the lines when it is a few words long
 * (`below`). `tone="ask"` is for what the member has to do something about.
 */
export function NoteBox({ title, text, link, onLink, below = false, tone = 'plain' }: {
  title?: string | null; text?: string; link?: string; onLink?: () => void; below?: boolean; tone?: 'plain' | 'ask';
}) {
  const word = link && onLink ? <LinkWord label={link} onPress={onLink} /> : null;
  return (
    <View style={[s.note, below && { flexDirection: 'column', alignItems: 'flex-start', gap: 0, paddingRight: 12 }, tone === 'ask' && s.noteAsk]}>
      <View style={[{ minWidth: 0, paddingVertical: 4, gap: 1 }, !below && { flex: 1 }]}>
        {title ? <Text style={s.noteTitle}>{title}</Text> : null}
        {text ? <Text style={[s.small, tone === 'ask' && { color: color.ink }]}>{text}</Text> : null}
      </View>
      {below ? (word ? <View style={{ marginLeft: -8 }}>{word}</View> : null) : (word || <View style={{ width: 8 }} />)}
    </View>
  );
}

/** The underlined word that changes something: «Засах», «Цаг арилгах». 44 px to press, however small it reads. */
export function LinkWord({ label, onPress, size = 12, hint }: { label: string; onPress: () => void; size?: number; hint?: string }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={hint ? `${label}: ${hint}` : label} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [s.link, pressed && s.pressed]}
    >
      <Text style={[s.linkText, { fontSize: size }]}>{label}</Text>
    </Pressable>
  );
}

/** What went wrong, where the member will see it; a screen reader says it as it appears. */
export function Trouble({ text, children }: { text: string; children?: ReactNode }) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ gap: 2 }}>
      <Text style={s.trouble}>{text}</Text>
      {children}
    </View>
  );
}

/**
 * The main button of a bar or a panel: 50 px, navy, its words in capitals, as
 * wide as it is given. Waiting, it says what on. `tight` sets long words a
 * size smaller and closer, for a phone too narrow for them as they are. `sum`
 * is a button that says what is to be paid: a sum too long for the line
 * takes a second one, and is never cut short.
 */
export function MainButton({ label, onPress, disabled = false, busy = false, tight = false, sum = false }: {
  label: string; onPress: () => void; disabled?: boolean; busy?: boolean; tight?: boolean; sum?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: disabled || busy, busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [s.main, disabled && !busy && { opacity: 0.5 }, pressed && { opacity: 0.85 }]}
    >
      {busy ? <ActivityIndicator color={color.white} /> : null}
      <Text
        style={[s.mainText, tight && s.mainTight, sum && s.mainSum, busy && { textTransform: 'none', letterSpacing: 0 }]}
        numberOfLines={sum ? 2 : 1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * «Буцах», beside it: 112 px, or the `width` a screen draws it at. `wide` is
 * the second answer of a question, as wide as the first. `quiet` is the way
 * out of a step that asks one thing («Болих» beside «Нэгдэх», as 04b draws
 * it): a thin grey outline, dark words.
 */
export function SideButton({ label, onPress, disabled = false, wide = false, quiet = false, width }: {
  label: string; onPress: () => void; disabled?: boolean; wide?: boolean; quiet?: boolean; width?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [
        s.side, quiet && s.sideQuiet, wide ? s.sideWide : s.sideBeside, !wide && width !== undefined && { width },
        disabled && s.disabled, pressed && s.pressed,
      ]}
    >
      <Text style={[s.sideText, quiet && s.sideQuietText]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  label: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  small: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  choices: { flexDirection: 'row', gap: 6 },
  pad: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  choice: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  choiceText: { fontFamily: font.textBold, fontSize: 13, color: color.ink, fontVariant: ['tabular-nums'] },
  // Two lines of 16 stand in the chip's 44.
  choiceWords: { fontVariant: ['proportional-nums'], lineHeight: 16, textAlign: 'center' },
  choiceNote: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 13, color: color.muted },
  on: { backgroundColor: color.navy, borderColor: color.navyInk },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.75 },
  option: { height: 52, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 12, justifyContent: 'center' },
  optionTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  optionSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.ink, opacity: 0.78 },
  field: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingLeft: 12, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fieldText: { flex: 1, minWidth: 0, fontFamily: font.text, fontSize: 15, color: color.ink, fontVariant: ['tabular-nums'] },
  fieldNote: { fontFamily: font.textMedium, fontSize: 12, color: color.muted },
  note: { backgroundColor: color.cell, borderRadius: radius.button, paddingLeft: 12, paddingRight: 4, paddingVertical: 2, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  noteAsk: { backgroundColor: color.ask, borderWidth: 1, borderColor: color.askLine },
  noteTitle: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  link: { minHeight: touch, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontFamily: font.textBold, color: color.navyInk, textDecorationLine: 'underline' },
  trouble: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.red },
  main: { alignSelf: 'stretch', height: 50, borderRadius: radius.button, backgroundColor: color.navy, paddingHorizontal: 12, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
  mainText: { flexShrink: 1, fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.white, textTransform: 'uppercase' },
  mainTight: { fontSize: 13, letterSpacing: 0 },
  // The line a label has anyway, said out: two of them stand in the button's 50.
  mainSum: { lineHeight: 17, textAlign: 'center' },
  sideBeside: { width: 112 },
  sideWide: { alignSelf: 'stretch' },
  side: { height: 50, borderRadius: radius.button, borderWidth: 1.5, borderColor: color.navyInk, backgroundColor: color.tile, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  sideText: { fontFamily: font.textBold, fontSize: 14, color: color.navyInk },
  sideQuiet: { borderWidth: 1, borderColor: color.field },
  sideQuietText: { fontFamily: font.textSemi, color: color.ink },
});
