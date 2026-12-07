// The few building blocks every V2 screen is made of (screen decisions,
// «Блокуудын ялгарал»): grey ground, white tiles edge to edge with a title,
// a yellow tile only for what waits on the member, navy only for live play.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type PressableProps, type TextProps, type ViewStyle } from 'react-native';
import { color, font, radius, space, touch } from '../theme/tokens';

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

export function Button({ label, kind = 'primary', ...rest }: PressableProps & { label: string; kind?: 'primary' | 'outline' | 'link' }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [s.btn, kind === 'outline' && s.btnOutline, kind === 'link' && s.btnLink, pressed && { opacity: 0.8 }]}
    >
      <Text style={[s.btnText, kind !== 'primary' && { color: kind === 'link' ? color.navy : color.ink }]}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  tile: { paddingHorizontal: space.padX, paddingVertical: space.padY, gap: 12, borderTopWidth: 1, borderBottomWidth: 1 },
  plain: { backgroundColor: color.tile, borderColor: color.line },
  ask: { backgroundColor: color.ask, borderColor: color.askLine },
  live: { backgroundColor: color.navy, borderColor: color.navy },
  tileHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  body: { fontFamily: font.text, fontSize: 15, lineHeight: 21, color: color.ink },
  strong: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  muted: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted },
  small: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  display: { fontFamily: font.display, fontSize: 42, lineHeight: 44, color: color.ink, fontVariant: ['tabular-nums'] },
  btn: { minHeight: touch, borderRadius: radius.button, backgroundColor: color.navy, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnOutline: { backgroundColor: color.white, borderWidth: 1, borderColor: color.field },
  btnLink: { backgroundColor: 'transparent', paddingHorizontal: 0 },
  btnText: { fontFamily: font.textBold, fontSize: 14, color: color.white },
});
