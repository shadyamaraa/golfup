// What stands where a list or a page will be while it is read: grey shapes
// of its rows that breathe, in place of the word «Ачаалж байна», and the
// real thing fades in over them when it comes — so the screen does not jump
// from a word to a full page.
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View, type DimensionValue, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn, cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing,
} from 'react-native-reanimated';
import { t } from '../i18n';
import { color, space } from '../theme/tokens';
import { ARRIVE_MS } from './motion';

/** One grey bar. */
function Bone({ w, h = 12, style }: { w: DimensionValue; h?: number; style?: ViewStyle }) {
  return <View style={[s.bone, { width: w, height: h }, style]} />;
}

/**
 * `rows` tiles of a list (a game's row: a title, a line, a few faces), or
 * `page`: a page's head tile and two under it. A screen reader hears that it
 * is being read, once.
 */
export function Skeleton({ rows = 3, page = false }: { rows?: number; page?: boolean }) {
  const glow = useSharedValue(0);
  useEffect(() => {
    glow.value = withRepeat(withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }), -1, true);
    return () => cancelAnimation(glow);
  }, [glow]);
  const breathe = useAnimatedStyle(() => ({ opacity: 0.55 + 0.45 * glow.value }));
  const count = page ? 3 : rows;
  return (
    <Animated.View
      style={[{ gap: space.tileGap }, breathe]}
      accessible accessibilityRole="progressbar" accessibilityLabel={t('loading')}
    >
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={s.tile}>
          {page && i === 0 ? (
            <>
              <Bone w="40%" h={10} />
              <Bone w="75%" h={20} />
              <Bone w="55%" />
              <View style={s.faces}>{[0, 1, 2, 3].map(k => <View key={k} style={s.face} />)}</View>
            </>
          ) : (
            <>
              <View style={s.line}><Bone w={44} h={16} /><Bone w="45%" h={14} /></View>
              <Bone w="70%" />
              <View style={s.faces}>{[0, 1, 2].map(k => <View key={k} style={s.faceSmall} />)}</View>
            </>
          )}
        </View>
      ))}
    </Animated.View>
  );
}

/** What has just come in, fading in over where its skeleton stood. */
export function Arrive({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <Animated.View entering={FadeIn.duration(ARRIVE_MS)} style={style}>{children}</Animated.View>;
}

const s = StyleSheet.create({
  tile: {
    backgroundColor: color.tile, borderColor: color.line, borderTopWidth: 1, borderBottomWidth: 1,
    paddingHorizontal: space.padX, paddingVertical: space.padY, gap: 10,
  },
  bone: { backgroundColor: color.cell, borderRadius: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  faces: { flexDirection: 'row', gap: 6, paddingTop: 2 },
  face: { width: 36, height: 36, borderRadius: 4, backgroundColor: color.cell },
  faceSmall: { width: 28, height: 28, borderRadius: 4, backgroundColor: color.cell },
});
