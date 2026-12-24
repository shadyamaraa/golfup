// The few building blocks every V2 screen is made of (screen decisions,
// «Блокуудын ялгарал»): grey ground, white tiles edge to edge with a title,
// a yellow tile only for what waits on the member, navy only for live play.
import type { ReactNode } from 'react';
import {
  ActivityIndicator, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, font, radius, shadow, space, touch } from '../theme/tokens';
import { Press } from './press';

/**
 * The navy band a tab opens with: its name, under the phone's status bar.
 * It stays where it is; what is under it scrolls.
 */
export function TabHeader({ title }: { title: string }) {
  const top = useSafeAreaInsets().top;
  return (
    <View style={[s.header, { paddingTop: top }]}>
      <Text style={s.headerTitle} accessibilityRole="header" numberOfLines={1}>{title}</Text>
    </View>
  );
}

export function Tile({ title, aside, children, tone = 'plain', style }: {
  title?: string; aside?: ReactNode; children?: ReactNode; tone?: 'plain' | 'ask' | 'live'; style?: ViewStyle;
}) {
  const toneStyle = tone === 'ask' ? s.ask : tone === 'live' ? s.live : s.plain;
  return (
    <View style={[s.tile, toneStyle, style]}>
      {title || aside ? (
        <View style={s.tileHead}>
          {title ? <Text style={[s.tileTitle, tone === 'live' && { color: color.white }]} accessibilityRole="header">{title}</Text> : <View />}
          {aside}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function T({ style, kind = 'body', ...rest }: TextProps & { kind?: 'body' | 'muted' | 'strong' | 'small' | 'display' }) {
  return <Text {...rest} style={[s[kind], style]} />;
}

/**
 * `busy`: what the button asked for is on its way. It turns, says so in its
 * label (the caller gives it the words) and cannot be pressed again.
 * `off`: something else on the screen is on its way, and until it is done
 * this button is not to be pressed — and looks it.
 */
export function Button({ label, kind = 'primary', busy = false, off = false, style, ...rest }: Omit<PressableProps, 'style'> & {
  label: string; kind?: 'primary' | 'outline' | 'link' | 'danger'; busy?: boolean; off?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const ink = kind === 'primary' ? color.white : kind === 'link' ? color.navyInk : kind === 'danger' ? color.red : color.ink;
  return (
    <Press
      accessibilityRole="button"
      haptic={kind === 'link' ? false : 'tap'} dim={kind === 'link'}
      {...rest}
      {...(busy ? { disabled: true, accessibilityState: { disabled: true, busy: true } } : off ? { disabled: true, accessibilityState: { disabled: true } } : null)}
      style={[s.btn, (kind === 'outline' || kind === 'danger') && s.btnOutline, kind === 'danger' && { borderColor: color.red }, kind === 'link' && s.btnLink, busy && s.btnBusy, off && !busy && s.btnOff, style]}
    >
      {busy ? <ActivityIndicator color={ink} /> : null}
      <Text style={[s.btnText, { color: ink }, busy && { flexShrink: 1 }]} numberOfLines={busy ? 1 : undefined}>{label}</Text>
    </Press>
  );
}

/**
 * The small upper-case label on a row: «ШУУД», «НЭЭЛТТЭЙ», «УРИЛГА», «ТАНЫХ».
 * `warn` is a caution that is nobody's to act on (the weather): red, outlined.
 */
export function Tag({ label, tone = 'plain' }: { label: string; tone?: 'live' | 'navy' | 'plain' | 'outline' | 'warn' }) {
  const box = tone === 'live' ? s.tagLive : tone === 'navy' ? s.tagNavy : tone === 'outline' ? s.tagOutline : tone === 'warn' ? s.tagWarn : s.tagPlain;
  const ink = tone === 'live' || tone === 'navy' ? color.white : tone === 'outline' ? color.muted : tone === 'warn' ? color.red : color.ink;
  return <View style={[s.tag, box]}><Text style={[s.tagText, { color: ink }]}>{label.toUpperCase()}</Text></View>;
}

/** A filter chip: one of a row, the chosen one filled. */
export function Chip({ label, on, ...rest }: Omit<PressableProps, 'style'> & { label: string; on: boolean }) {
  return (
    <Press accessibilityRole="button" accessibilityState={{ selected: on }} haptic={on ? false : 'select'} scaleTo={0.94} {...rest} style={[s.chip, on && s.chipOn]}>
      <Text style={[s.chipText, on && { color: color.white }]}>{label}</Text>
    </Press>
  );
}

/** A 44 px touch target around an icon; the label is what a screen reader says. */
export function IconButton({ label, children, ...rest }: Omit<PressableProps, 'style'> & { label: string; children: ReactNode }) {
  return (
    <Press accessibilityRole="button" accessibilityLabel={label} hitSlop={2} scaleTo={0.88} dim {...rest} style={s.iconBtn}>
      {children}
    </Press>
  );
}

/**
 * A line of parts with a dot between them, as a model gives it:
 * «1 дэх өдөр — FOUR-BALL · 5-р сарын 15 · 13:40». Where the parts do not fit
 * on one line, the next line begins with a whole part: none is broken in two
 * — «9-» at a line's end and «р нүх» under it — unless it is too long for a
 * line by itself, and none is cut short.
 *
 * `quiet`: the line stands in a row that is read out as one piece, and is
 * not read out by itself.
 */
export function DotLine({ line, style, quiet = false }: { line: string; style?: StyleProp<TextStyle>; quiet?: boolean }) {
  const parts = line.split(' · ');
  return (
    // Read out as the one line it is. Between two parts, the room a space of the line's own size takes.
    <View style={[s.dotLine, { columnGap: spaceOf(style) }]} {...(quiet ? null : { accessible: true, accessibilityLabel: line })}>
      {parts.map((part, i) => <Text key={i} style={[style, s.dotPart]}>{i < parts.length - 1 ? `${part} ·` : part}</Text>)}
    </View>
  );
}

/**
 * How wide a space is in words of a style's size, to a quarter of a pixel:
 * the app's text face gives it 0.27 of the size — 3.5 px at 13, 3.25 at 12.
 * What stands in a row of its own beside other words is set this far off.
 */
export function spaceOf(style: StyleProp<TextStyle>): number {
  return Math.round((StyleSheet.flatten(style)?.fontSize ?? 14) * 0.2692 * 4) / 4;
}

/** A player's initials in a square; navy for the member themselves. */
export function Initials({ text, size = 28, tone = 'plain' }: { text: string; size?: number; tone?: 'plain' | 'navy' }) {
  return (
    <View style={[s.initials, { width: size, height: size }, tone === 'navy' && { backgroundColor: color.navy }]}>
      <Text style={[s.initialsText, tone === 'navy' && { color: color.white }]}>{text}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 16 },
  headerTitle: { fontFamily: font.display, fontSize: 22, lineHeight: 56, color: color.white, textTransform: 'uppercase', letterSpacing: 0.44 },
  tag: { borderRadius: radius.tag, paddingHorizontal: 6, paddingVertical: 2 },
  tagLive: { backgroundColor: color.red },
  tagNavy: { backgroundColor: color.navy },
  tagPlain: { backgroundColor: color.cell },
  tagOutline: { borderWidth: 1, borderColor: color.field, paddingHorizontal: 5, paddingVertical: 1 },
  tagWarn: { borderWidth: 1, borderColor: color.red, paddingHorizontal: 5, paddingVertical: 1 },
  tagText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66 },
  chip: { height: touch, paddingHorizontal: 12, borderRadius: radius.chip, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: color.navy, borderColor: color.navyInk },
  chipText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  iconBtn: { width: touch, height: touch, alignItems: 'center', justifyContent: 'center' },
  // The room between two parts is set where the line is drawn: a space of the line's own size (`spaceOf`).
  dotLine: { flexDirection: 'row', flexWrap: 'wrap' },
  dotPart: { flexShrink: 1, maxWidth: '100%' },
  initials: { borderRadius: 4, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  initialsText: { fontFamily: font.textBold, fontSize: 11, color: color.ink },
  // A tile is a card: inset from the screen's edges, round-cornered, lifted off the ground by a soft shadow
  // (the owner's word of 2026-12-20: the app was "neg l tegsh durwuljin", all flat boxes edge to edge).
  tile: {
    marginHorizontal: space.inset, borderRadius: radius.card, paddingHorizontal: space.padX, paddingVertical: space.padY, gap: 12,
    borderWidth: 1, boxShadow: shadow.card, overflow: 'hidden',
  },
  plain: { backgroundColor: color.tile, borderColor: color.tile },
  ask: { backgroundColor: color.ask, borderColor: color.askLine },
  live: { backgroundColor: color.navy, borderColor: color.navyInk },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  body: { fontFamily: font.text, fontSize: 15, lineHeight: 21, color: color.ink },
  strong: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  muted: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
  small: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  display: { fontFamily: font.display, fontSize: 42, lineHeight: 44, color: color.ink, fontVariant: ['tabular-nums'] },
  btn: { minHeight: touch, borderRadius: radius.chip, backgroundColor: color.navy, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnOutline: { backgroundColor: color.tile, borderWidth: 1, borderColor: color.field },
  btnLink: { backgroundColor: 'transparent', paddingHorizontal: 0 },
  btnBusy: { flexDirection: 'row', gap: 8 },
  btnOff: { opacity: 0.5 },
  btnText: { fontFamily: font.textBold, fontSize: 14, color: color.white },
});
