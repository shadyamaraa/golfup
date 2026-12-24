// 21b · Танилцуулга and the first-run setup (step 68) — three steps under
// the navy band with the app's name:
//   1. «Тавтай морил!»: the three things the app is for, each beside its
//      figure (as the welcome always was);
//   2. the language, taken up at once on the phone;
//   3. the member's country, from the list of @ubgolf/core/countries,
//      Mongolia to begin with; «Эхлэх» writes it to their record (REAL:
//      setup-model.ts), «Алгасах» writes nothing.
// Steps 2 and 3 have «Буцах»; every step past the first has «Алгасах»,
// which opens the app. The phone's mark is kept when the member goes on
// (welcome-model.ts), whichever way.
//
// A new language draws the whole app again (the root's key): the step the
// member is on and the country they picked are kept outside the screen for
// that, in `kept`, while the app runs.
//
// The three lines scroll under the band where they do not fit — a small
// phone, large letters — and the buttons stay at the foot.
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HOME_COUNTRY, countryFlag, countryOf } from '@ubgolf/core/countries';
import { Choice, Choices, MainButton, Named, PickField, SideButton } from '../create/parts';
import { saveLang } from '../data/lang';
import { writeOwnHalves } from '../data/settings';
import { useSession } from '../data/use-session';
import { within } from '../data/within';
import { LANGS, contentLang, getLang, setLang, t, type Lang } from '../i18n';
import { color, font, space } from '../theme/tokens';
import { CountrySheet } from '../ui/country-sheet';
import { ChevronDownIcon } from '../ui/icons';
import { Overlay } from '../ui/sheet';
import { SETUP_STEPS, nextStep, saveCountry, stepBefore, type SetupStep } from './setup-model';
import { finishWelcome } from './use-welcome';
import { WELCOME_POINTS } from './welcome-model';

// What outlives a new drawing of the app while it runs.
const kept: { step: SetupStep; country: string } = { step: 'points', country: HOME_COUNTRY };
function keep(part: Partial<typeof kept>) { Object.assign(kept, part); }

export default function WelcomeScreen() {
  const { top, bottom } = useSafeAreaInsets();
  const { member } = useSession();
  const [step, setStepNow] = useState<SetupStep>(kept.step);
  const [country, setCountryNow] = useState(kept.country);
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const lang = getLang();

  const go = (next: SetupStep) => { keep({ step: next }); setStepNow(next); };
  const pickCountry = (code: string) => { keep({ country: code }); setCountryNow(code); setFailed(false); setPicking(false); };
  const speak = (code: Lang) => {
    if (code === lang) return;
    // The choice is kept on the phone for the next time; not being able to keep it is no reason to refuse it.
    saveLang(code).catch(() => {});
    setLang(code);
  };
  const open = () => { keep({ step: 'points', country: HOME_COUNTRY }); finishWelcome(); };
  const start = async () => {
    if (saving) return;
    if (failed) { open(); return; }
    setSaving(true);
    const out = await saveCountry({ write: writeOwnHalves, within }, member?.id, country);
    setSaving(false);
    if (out === 'failed') { setFailed(true); return; }
    open();
  };

  const n = SETUP_STEPS.indexOf(step) + 1;
  const title = step === 'points' ? t('onboardWelcome') : step === 'language' ? t('setupLangTitle') : t('setupCountryTitle');
  const named = countryOf(country);

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.brandRow}>
          <Text style={s.brand}>{t('appName')}</Text>
          <Text style={s.count} accessibilityLabel={t('setupStepOf', { n, of: SETUP_STEPS.length })}>{`${n}/${SETUP_STEPS.length}`}</Text>
        </View>
        <Text style={[s.title, step !== 'points' && s.titleSmall]} accessibilityRole="header">{title}</Text>
      </View>

      {step === 'points' ? (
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
      ) : step === 'language' ? (
        <ScrollView style={s.main} contentContainerStyle={s.body}>
          <Text style={s.lead}>{t('setupLangBody')}</Text>
          <Choices label={t('language')}>
            {LANGS.map(l => <Choice key={l.code} big label={l.name} on={l.code === lang} onPress={() => speak(l.code)} />)}
          </Choices>
        </ScrollView>
      ) : (
        <ScrollView style={s.main} contentContainerStyle={s.body}>
          <Text style={s.lead}>{t('setupCountryBody')}</Text>
          <Named label={t('country')}>
            <PickField
              label={t('country')} value={named ? `${countryFlag(named.code)}  ${named[contentLang()]}` : t('countryUnset')}
              icon={<ChevronDownIcon size={18} color={color.muted} />} onPress={() => setPicking(true)} disabled={saving}
            />
          </Named>
          {failed ? <Text style={s.failed} accessibilityLiveRegion="polite">{t('setupSaveFailed')}</Text> : null}
          <Text style={s.lead}>{t('setupGuideHint')}</Text>
        </ScrollView>
      )}

      <View style={[s.foot, { paddingBottom: 12 + bottom }]}>
        <View style={s.buttons}>
          {stepBefore(step) ? <SideButton label={t('back')} disabled={saving} onPress={() => go(stepBefore(step) as SetupStep)} /> : null}
          <View style={{ flex: 1, minWidth: 0 }}>
            {nextStep(step)
              ? <MainButton label={t('onboardNext')} onPress={() => go(nextStep(step) as SetupStep)} />
              : <MainButton label={failed ? t('setupGoOn') : t('onboardDone')} busy={saving} onPress={start} />}
          </View>
        </View>
        {step !== 'points' ? <SideButton wide quiet label={t('onboardSkip')} disabled={saving} onPress={open} /> : null}
      </View>

      <Overlay onClose={() => setPicking(false)}>
        {picking ? <CountrySheet title={t('country')} value={country} dial={false} onPick={pickCountry} onClose={() => setPicking(false)} /> : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.tile },
  header: { backgroundColor: color.navy, paddingHorizontal: space.padX, paddingBottom: 20, minHeight: 200, justifyContent: 'space-between' },
  brandRow: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontFamily: font.display, fontSize: 22, color: color.white, letterSpacing: 1, textTransform: 'uppercase' },
  count: { fontFamily: font.textBold, fontSize: 13, color: color.onNavyMuted, fontVariant: ['tabular-nums'] },
  title: { fontFamily: font.display, fontSize: 40, lineHeight: 44, color: color.white, letterSpacing: 0.4, textTransform: 'uppercase' },
  titleSmall: { fontSize: 30, lineHeight: 34 },
  main: { flex: 1 },
  points: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: space.padX, paddingTop: 8, paddingBottom: 16 },
  body: { paddingHorizontal: space.padX, paddingTop: 20, paddingBottom: 16, gap: 16 },
  lead: { fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.muted },
  failed: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.red },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 14, paddingVertical: 20 },
  pointLine: { borderTopWidth: 1, borderTopColor: color.line },
  figure: { width: 40, fontFamily: font.display, fontSize: 52, lineHeight: 52, color: color.navyInk, fontVariant: ['tabular-nums'] },
  words: { flex: 1, minWidth: 0, gap: 4 },
  pointTitle: { fontFamily: font.textBold, fontSize: 17, lineHeight: 24, color: color.ink },
  pointBody: { minHeight: 60, fontFamily: font.text, fontSize: 14, lineHeight: 20, color: color.muted },
  foot: { paddingHorizontal: space.padX, paddingTop: 10, gap: 4, backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line },
  buttons: { flexDirection: 'row', gap: 8 },
});
