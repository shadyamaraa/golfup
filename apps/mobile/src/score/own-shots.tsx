// The member's own score (step 92), under the rows of score entry:
// «Цохилт тэмдэглэх», which opens the hole's map to mark each shot, with how
// many are kept, where they enter their own score alone and the course has
// a map; and, where others in the flight could mark them, how they chose to
// enter the score, pressed to choose again.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ScoreMode } from '../data/score-mode';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronDownIcon, MapIcon } from '../ui/icons';

export function OwnShotsBar({ shots, mode, canChoose, onMark, onChoose }: {
  /** How many shots on the hole are kept; null where the course has no map to mark them on. */
  shots: number | null; mode: ScoreMode; canChoose: boolean; onMark: () => void; onChoose: () => void;
}) {
  const count = shots ?? 0;
  return (
    <View style={s.bar}>
      {mode === 'own' && shots !== null ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${t('shotsMark')}, ${count ? t('shotsKept', { n: count }) : t('shotsNone')}`}
          onPress={onMark} style={({ pressed }) => [s.mark, pressed && { opacity: 0.85 }]}
        >
          <MapIcon size={18} color={color.white} />
          <Text style={s.markText} numberOfLines={1}>{t('shotsMark')}</Text>
          <Text style={s.count} numberOfLines={1}>{count ? t('shotsKept', { n: count }) : t('shotsNone')}</Text>
        </Pressable>
      ) : null}
      {canChoose ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${t('smMode')}: ${t(mode === 'own' ? 'smOwn' : 'smAll')}`}
          onPress={onChoose} style={({ pressed }) => [s.mode, pressed && { opacity: 0.7 }]}
        >
          <Text style={s.modeText} numberOfLines={1}>{t(mode === 'own' ? 'smOwn' : 'smAll')}</Text>
          <ChevronDownIcon size={16} color={color.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line, paddingHorizontal: 16, paddingVertical: 8, gap: 4 },
  mark: { minHeight: 48, borderRadius: radius.button, backgroundColor: color.navy, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  markText: { flex: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.white, textTransform: 'uppercase' },
  count: { flexShrink: 0, fontFamily: font.textSemi, fontSize: 13, color: color.onNavyMuted },
  mode: { minHeight: touch, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  modeText: { fontFamily: font.textSemi, fontSize: 13, color: color.muted },
});
