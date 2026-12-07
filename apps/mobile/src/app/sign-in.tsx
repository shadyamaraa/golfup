// Sign-in, as V1 does it (docs/phone-login.md): the member types their
// number, the app shows a text and the short code 144773, the member sends
// it from their own phone, and the app asks the server every 3 seconds until
// it has arrived. The password is the fallback, one tap away.
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { leftText, passwordErrorKey, verifyErrorKey } from '@ubgolf/core/phone-auth';
import { checkPhoneVerify, passwordSignIn, startPhoneVerify, type VerifySession } from '../data/session';
import { t, type Key } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';

type Mode = 'sms-phone' | 'sms-wait' | 'password';

export default function SignIn() {
  const top = useSafeAreaInsets().top;
  const [mode, setMode] = useState<Mode>('sms-phone');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [session, setSession] = useState<VerifySession | null>(null);
  const [expired, setExpired] = useState(false);
  const [left, setLeft] = useState('');
  const checking = useRef(false);

  const fail = (key: string, vars?: Record<string, string | number>) => setError(t(key as Key, vars));

  async function startSms() {
    setError(''); setBusy(true);
    try {
      const s = await startPhoneVerify(phone.trim());
      setSession(s); setExpired(false); setMode('sms-wait');
    } catch (e) {
      fail(verifyErrorKey(e));
    } finally { setBusy(false); }
  }

  async function signInWithPassword() {
    setError(''); setBusy(true);
    try {
      await passwordSignIn(phone.trim(), password);
      // The session listener takes the member in from here.
    } catch (e: any) {
      const key = passwordErrorKey(e);
      fail(key, key === 'pwErrLocked' ? { m: Math.max(1, Math.ceil((e?.retryAfter || 60) / 60)) } : undefined);
    } finally { setBusy(false); }
  }

  // While waiting: a check every 3 seconds and a clock every second.
  useEffect(() => {
    if (mode !== 'sms-wait' || !session || expired) return;
    const check = async () => {
      if (checking.current) return;
      if (Date.now() > session.expiresAt) { setExpired(true); return; }
      checking.current = true;
      try {
        const out = await checkPhoneVerify(session);
        if (out === 'EXPIRED') setExpired(true);
      } catch (e: any) {
        // A dropped request is not an answer: keep waiting. A refusal that will not change ends it.
        if (e?.code === 'BAD_TICKET' || e?.code === 'NOT_CONFIGURED') { fail(verifyErrorKey(e)); setMode('sms-phone'); }
      } finally { checking.current = false; }
    };
    const poll = setInterval(check, 3000);
    const clock = setInterval(() => {
      setLeft(leftText(session.expiresAt - Date.now()));
      if (Date.now() > session.expiresAt) setExpired(true);
    }, 1000);
    return () => { clearInterval(poll); clearInterval(clock); };
  }, [mode, session, expired]);

  const smsUrl = session ? (session.smsUri || `sms:${session.shortcode || '144773'}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(session.text || '')}`) : '';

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
            <TextInput
              accessibilityLabelledBy="phone-label"
              style={s.input}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              placeholder="9911 2233"
              placeholderTextColor={color.muted}
            />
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
                <Button label={t('signIn')} disabled={busy || !phone || !password} onPress={signInWithPassword} />
                <Button kind="link" label={t('svUseSms')} onPress={() => { setError(''); setMode('sms-phone'); }} />
              </>
            )}
          </Tile>
        )}

        {mode === 'sms-wait' && session && (
          <Tile>
            <T kind="muted">{session.displayInstruction || t('svInstruction')}</T>
            <View style={s.codeBox}>
              <Text style={s.codeLabel}>{t('svTo')}</Text>
              <Text style={s.code} selectable>{session.shortcode || '144773'}</Text>
              <Text style={s.codeLabel}>{t('svText')}</Text>
              <Text style={s.code} selectable>{session.text}</Text>
            </View>
            {expired ? (
              <>
                <Text style={s.error}>{t('svExpired')}</Text>
                <Button label={t('svNewCode')} disabled={busy} onPress={startSms} />
              </>
            ) : (
              <>
                <Button label={t('svSendSms')} onPress={() => Linking.openURL(smsUrl).catch(() => {})} />
                <T kind="muted" accessibilityLiveRegion="polite">{`${t('svWaiting')} ${left}`}</T>
              </>
            )}
            <Pressable accessibilityRole="button" onPress={() => { setSession(null); setMode('sms-phone'); }} style={s.linkRow}>
              <Text style={s.link}>{t('svChangePhone')}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => { setSession(null); setMode('password'); }} style={s.linkRow}>
              <Text style={s.link}>{t('svUsePassword')}</Text>
            </Pressable>
          </Tile>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 16, paddingBottom: 24, gap: 6 },
  brand: { fontFamily: font.display, fontSize: 28, color: color.white, letterSpacing: 1, textTransform: 'uppercase' },
  title: { fontFamily: font.textSemi, fontSize: 15, color: color.onNavyMuted },
  label: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  input: { minHeight: touch, borderWidth: 1, borderColor: color.field, borderRadius: radius.button, paddingHorizontal: 12, fontFamily: font.text, fontSize: 17, color: color.ink, backgroundColor: color.white },
  error: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.red },
  codeBox: { backgroundColor: color.cell, borderRadius: radius.button, padding: 14, gap: 4 },
  codeLabel: { fontFamily: font.textSemi, fontSize: 12, color: color.muted },
  code: { fontFamily: font.display, fontSize: 28, color: color.ink, letterSpacing: 1 },
  linkRow: { minHeight: touch, justifyContent: 'center' },
  link: { fontFamily: font.textBold, fontSize: 14, color: color.navy },
});
