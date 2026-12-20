// Sign-in, as V1 does it (docs/phone-login.md): the member types their
// number, the app shows a text and the short code 144773, the member sends
// it from their own phone, and the app asks the server every 3 seconds until
// it has arrived — and at once when the member comes back from the SMS app.
// Each SMS to the short code is charged to the member whether it matches or
// not, so the send button goes the moment the server has the SMS, and a code
// that has run out says not to send it. The password is the fallback, one tap away.
//
// The country code before the number (step 68): Mongolia's +976 unless the
// member picks another. The SMS works with Mongolian numbers alone, so a
// number of another country signs in with the password, which the server
// finds the member by however the number is written (phone-auth.js).
import { useEffect, useState } from 'react';
import { AppState, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HOME_COUNTRY, countryFlag, countryOf, phoneWithCountry } from '@ubgolf/core/countries';
import { leftText, passwordErrorKey, verifyErrorKey } from '@ubgolf/core/phone-auth';
import { checkPhoneVerify, passwordSignIn, startPhoneVerify, takeIdentity } from '../data/session';
import { getLang, t, type Key } from '../i18n';
import { expiryMs, smsLink, type VerifySession } from '../sign-in/model';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronDownIcon } from '../ui/icons';
import { CountrySheet } from '../ui/country-sheet';
import { Button, T, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';

type Mode = 'sms-phone' | 'sms-wait' | 'password';
// One opened verification. `expAt` is read from the server's date once, so
// the clock and the checks agree on it.
type Wait = { session: VerifySession; expAt: number };
// 'sending' offers the SMS; 'arrived' — the server has it, nothing more to
// send; 'expired' — the code is dead, a new one is one tap away.
type Step = 'sending' | 'arrived' | 'expired';

// A refusal that asking again will not change.
const FINAL = ['BAD_TICKET', 'NOT_CONFIGURED', 'NO_TOKEN'];
const signInErrorKey = (e: any, by: 'sms' | 'password') =>
  e?.code === 'NO_TOKEN' ? 'svErrNoIdentity' : by === 'sms' ? verifyErrorKey(e) : passwordErrorKey(e);

export default function SignIn() {
  const top = useSafeAreaInsets().top;
  const [mode, setMode] = useState<Mode>('sms-phone');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [wait, setWait] = useState<Wait | null>(null);
  const [step, setStep] = useState<Step>('sending');
  const [now, setNow] = useState(() => Date.now());
  const [country, setCountry] = useState(HOME_COUNTRY);
  const [picking, setPicking] = useState(false);
  const foreign = country !== HOME_COUNTRY;
  const dial = countryOf(country)?.dial ?? '976';
  const pick = (code: string) => {
    setPicking(false); setCountry(code); setError('');
    // A number of another country has no SMS: the password is the way in.
    if (code !== HOME_COUNTRY) setMode('password');
  };

  const fail = (key: string, vars?: Record<string, string | number>) => setError(t(key as Key, vars));

  async function startSms() {
    setError(''); setBusy(true);
    try {
      const session = await startPhoneVerify(phone.trim());
      setStep('sending'); setNow(Date.now());
      setWait({ session, expAt: expiryMs(session) });
      setMode('sms-wait');
    } catch (e) {
      fail(signInErrorKey(e, 'sms'));
    } finally { setBusy(false); }
  }

  async function signInWithPassword() {
    setError(''); setBusy(true);
    try {
      await passwordSignIn(phoneWithCountry(country, phone), password);
      // The session listener takes the member in from here.
    } catch (e: any) {
      const key = signInErrorKey(e, 'password');
      fail(key, key === 'pwErrLocked' ? { m: Math.max(1, Math.ceil((e?.retryAfter || 60) / 60)) } : undefined);
    } finally { setBusy(false); }
  }

  // While waiting: a check every 3 seconds, a clock every second, and a check
  // at once when the app comes back to the front.
  useEffect(() => {
    if (mode !== 'sms-wait' || !wait) return;
    const { session, expAt } = wait;
    let over = false;      // this wait has ended: left, run out, or the member is through
    let asking = false;
    let arrived = false;   // the server has the SMS: the clock no longer matters
    let giveUp: ReturnType<typeof setTimeout> | undefined;

    const stop = () => { over = true; clearInterval(poll); clearInterval(clock); appState.remove(); };

    // `last`: the code has run out on this phone's clock — an SMS sent in its
    // last seconds is still collected, and anything else is «run out».
    const check = async (last = false) => {
      if (over || asking) return;
      asking = true;
      try {
        const out = await checkPhoneVerify(session);
        if (over) return;
        if (out.status === 'VERIFIED') {
          // Through: nothing more to send, whatever becomes of the token.
          arrived = true; setStep('arrived');
          await takeIdentity(out.token);
          if (over) return;
          // This phone is the member now, and the session (use-session.tsx)
          // takes them in. Should it not — the record gone or put on hold in
          // these seconds — say so rather than wait for ever.
          stop();
          giveUp = setTimeout(() => { fail('svErrGeneric'); setWait(null); setMode('sms-phone'); }, 20_000);
        } else if (out.status === 'EXPIRED' || (last && !arrived)) {
          stop(); setStep('expired');
        }
      } catch (e: any) {
        if (over) return;
        if (FINAL.includes(e?.code)) {
          stop(); fail(signInErrorKey(e, 'sms')); setWait(null); setMode('sms-phone');
        } else if (last && !arrived) {
          stop(); setStep('expired');
        }
        // Otherwise a dropped request is not an answer: the next check asks again.
      } finally { asking = false; }
    };

    const poll = setInterval(() => check(), 3000);
    const clock = setInterval(() => {
      setNow(Date.now());
      if (!arrived && Date.now() > expAt) check(true);
    }, 1000);
    const appState = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => { stop(); clearTimeout(giveUp); };
  }, [mode, wait]);

  const leave = (to: Mode) => { setError(''); setWait(null); setMode(to); };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={{ flex: 1, backgroundColor: color.ground }} contentContainerStyle={{ gap: 8, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <View style={[s.header, { paddingTop: top + 32 }]}>
          <Text style={s.brand}>{t('appName')}</Text>
          <Text style={s.title} accessibilityRole="header">{t('signInTitle')}</Text>
        </View>

        {mode !== 'sms-wait' && (
          <Tile>
            <Text style={s.label} nativeID="phone-label">{t('phone')}</Text>
            <View style={s.phoneRow}>
              <Pressable
                accessibilityRole="button" accessibilityLabel={`${t('phoneCountry')}: ${countryOf(country)?.[getLang()] ?? ''}, +${dial}`}
                onPress={() => setPicking(true)} style={({ pressed }) => [s.dialBox, pressed && { opacity: 0.7 }]}
              >
                <Text style={s.dialFlag} aria-hidden>{countryFlag(country)}</Text>
                <Text style={s.dialText}>{`+${dial}`}</Text>
                <ChevronDownIcon size={14} color={color.muted} />
              </Pressable>
              <TextInput
                accessibilityLabelledBy="phone-label"
                style={[s.input, { flex: 1, minWidth: 0 }]}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                placeholder={foreign ? '' : '9911 2233'}
                placeholderTextColor={color.muted}
              />
            </View>
            {foreign ? <T kind="muted">{t('svForeignPassword')}</T> : null}
            {mode === 'password' && (
              <>
                <Text style={s.label} nativeID="pw-label">{t('password')}</Text>
                <TextInput
                  accessibilityLabelledBy="pw-label"
                  style={s.input}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry
                  autoComplete="current-password"
                  textContentType="password"
                />
              </>
            )}
            {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
            {mode === 'sms-phone' ? (
              <>
                <T kind="muted">{t('svHint')}</T>
                <Button label={t('svContinue')} disabled={busy || phone.trim().length < 8} onPress={startSms} />
                <Button kind="link" label={t('svUsePassword')} onPress={() => { setError(''); setMode('password'); }} />
              </>
            ) : (
              <>
                <Button label={t('signIn')} disabled={busy || !phoneWithCountry(country, phone) || !password} onPress={signInWithPassword} />
                {foreign ? null : <Button kind="link" label={t('svUseSms')} onPress={() => { setError(''); setMode('sms-phone'); }} />}
              </>
            )}
          </Tile>
        )}

        {mode === 'sms-wait' && wait && (
          <Tile>
            {step === 'sending' && (
              <>
                <T kind="muted">{wait.session.displayInstruction || t('svInstruction')}</T>
                <View style={s.codeBox}>
                  <Text style={s.codeLabel}>{t('svTo')}</Text>
                  <Text style={s.code} selectable>{wait.session.shortcode || '144773'}</Text>
                  <Text style={s.codeLabel}>{t('svText')}</Text>
                  <Text style={s.code} selectable>{wait.session.text}</Text>
                </View>
                <Button label={t('svSendSms')} onPress={() => Linking.openURL(smsLink(wait.session)).catch(() => {})} />
                <T kind="muted" accessibilityLiveRegion="polite">{`${t('svWaiting')} ${leftText(wait.expAt - now)}`}</T>
              </>
            )}
            {/* Through, or run out: the text is no longer something to send, so it is no longer shown. */}
            {step === 'arrived' && <T kind="strong" accessibilityLiveRegion="polite">{t('svArrived')}</T>}
            {step === 'expired' && (
              <>
                <Text style={s.error} accessibilityLiveRegion="polite">{t('svExpired')}</Text>
                {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
                <Button label={t('svNewCode')} disabled={busy} onPress={startSms} />
              </>
            )}
            <Pressable accessibilityRole="button" onPress={() => leave('sms-phone')} style={s.linkRow}>
              <Text style={s.link}>{t('svChangePhone')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => leave('password')} style={s.linkRow}>
              <Text style={s.link}>{t('svUsePassword')}</Text>
            </Pressable>
          </Tile>
        )}
      </ScrollView>
      <Overlay onClose={() => setPicking(false)}>
        {picking ? <CountrySheet title={t('phoneCountry')} value={country} onPick={pick} onClose={() => setPicking(false)} /> : null}
      </Overlay>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 16, paddingBottom: 24, gap: 6 },
  brand: { fontFamily: font.display, fontSize: 28, color: color.white, letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontFamily: font.textSemi, fontSize: 15, color: color.onNavyMuted },
  label: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  phoneRow: { flexDirection: 'row', gap: 8, alignItems: 'stretch' },
  dialBox: { minHeight: touch, borderWidth: 1, borderColor: color.field, borderRadius: radius.button, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: color.white },
  dialFlag: { fontSize: 18, lineHeight: 22 },
  dialText: { fontFamily: font.textSemi, fontSize: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  input: { minHeight: touch, borderWidth: 1, borderColor: color.field, borderRadius: radius.button, paddingHorizontal: 12, fontFamily: font.text, fontSize: 17, color: color.ink, backgroundColor: color.white },
  error: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.red },
  codeBox: { backgroundColor: color.cell, borderRadius: radius.button, padding: 14, gap: 4 },
  codeLabel: { fontFamily: font.textSemi, fontSize: 12, color: color.muted },
  code: { fontFamily: font.display, fontSize: 28, color: color.ink, letterSpacing: 1 },
  linkRow: { minHeight: touch, justifyContent: 'center' },
  link: { fontFamily: font.textBold, fontSize: 14, color: color.navy },
});
