// 21b · Танилцуулга — the welcome: the navy band with the app's name and
// «Тавтай морил!», the three things the app is for, each beside its figure,
// and «Эхлэх» at the foot. It reads nothing and writes nothing but the
// phone's own mark (welcome-model.ts).
//
// The three lines scroll under the band where they do not fit — a small
// phone, large letters — and the button stays at the foot.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainButton } from '../create/parts';
import { t } from '../i18n';
import { color, font, space } from '../theme/tokens';
import { finishWelcome } from './use-welcome';
import { WELCOME_POINTS } from './welcome-model';

export default function WelcomeScreen() {
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.brandRow}>
          <Text style={s.brand}>{t('appName')}</Text>
        </View>
        <Text style={s.title} accessibilityRole="header">{t('onboardWelcome')}</Text>
      </View>
      <ScrollView style={s.main} contentContainerStyle={s.points}>
        {WELCOME_POINTS.map((point, i) => (
          <View key={point.n} style={[s.point, i > 0 && s.pointLine]}>
            <Text style={s.figure} accessibilityElementsHidden importantForAccessibility="no" aria-hidden>{point.n}</Text>
            <View style={s.words}>
              <Text style={s.pointTitle} accessibilityRole="header" aria-level={2}>{t(point.title)}</Text>
              <Text style={s.pointBody}>{t(point.body)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={[s.foot, { paddingBottom: 12 + bottom }]}>
        <MainButton label={t('onboardDone')} onPress={finishWelcome} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.tile },
  header: { backgroundColor: color.navy, paddingHorizontal: space.padX, paddingBottom: 20, minHeight: 200, justifyContent: 'space-between' },
  brandRow: { height: 56, justifyContent: 'center' },
  brand: { fontFamily: font.display, fontSize: 22, color: color.white, letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontFamily: font.display, fontSize: 40, lineHeight: 44, color: color.white, letterSpacing: 0.4, textTransform: 'uppercase' },
  main: { flex: 1 },
  points: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.padX, paddingTop: 8, paddingBottom: 16 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 20 },
  pointLine: { borderTopWidth: 1, borderTopColor: color.line },
  figure: { width: 40, fontFamily: font.display, fontSize: 52, lineHeight: 52, color: color.navy, fontVariant: ['tabular-nums'] },
  words: { flex: 1, minWidth: 0, gap: 4 },
  pointTitle: { fontFamily: font.textBold, fontSize: 17, lineHeight: 24, color: color.ink },
  pointBody: { minHeight: 60, fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.muted },
  foot: { paddingHorizontal: space.padX, paddingTop: 10, backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line },
});
