// A row that leads somewhere: the lists of the Club hub (13) and of the
// Account screen (22). A title, a line under it, what stands at the end —
// a count, a value — and the sign of where it goes: a chevron for a page,
// the «leaves the app» arrow for the phone's browser.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font } from '../theme/tokens';
import { ChevronRightIcon, ExternalIcon } from './icons';

export function NavRow({ title, sub, icon, aside, leaves = false, first = false, role = 'link', label, onPress }: {
  title: string;
  sub?: string;
  /** A drawing in a grey square before the words (the hub's rows). */
  icon?: ReactNode;
  /** What stands before the chevron: a count, the chosen value. */
  aside?: ReactNode;
  /** The row opens the phone's browser and not a page: drawn with the outward arrow. */
  leaves?: boolean;
  /** The first row of its list has no line above it. */
  first?: boolean;
  role?: 'link' | 'button';
  /** What a screen reader says, when the words on the row are not enough (a count). */
  label?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={role} accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [s.row, !first && s.rule, pressed && { opacity: 0.6 }]}
    >
      {icon ? <View style={s.icon}>{icon}</View> : null}
      <View style={s.words}>
        <Text style={s.title} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={s.sub} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {aside}
      {leaves ? <ExternalIcon color={color.muted} /> : <ChevronRightIcon color={color.muted} />}
    </Pressable>
  );
}

/** A count on red: how many wait. Nothing is drawn for none. */
export function CountBadge({ text }: { text: string }) {
  if (!text) return null;
  return <View style={s.badge}><Text style={s.badgeText}>{text}</Text></View>;
}

/** The chosen value at the end of a row: «MN». */
export function RowValue({ text }: { text: string }) {
  return <Text style={s.value}>{text}</Text>;
}

const s = StyleSheet.create({
  row: { minHeight: 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rule: { borderTopWidth: 1, borderTopColor: color.line },
  icon: { width: 36, height: 36, borderRadius: 4, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  badge: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: color.red, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, color: color.white, fontVariant: ['tabular-nums'] },
  value: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
});
