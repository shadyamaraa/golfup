// 20 · Тохиргоо — the member's own details, under the Account tab with the
// bottom bar. Sections, in order (design canvas, 20): «Профайл» — the
// username, the two names, the gender, the country (step 68; V2's own), and the circles an admin put the
// member in; «Нэвтрэлт» — the phone number they sign in with, and a new
// password; «Дансны мэдээлэл»; «Клубын гишүүнчлэл» — the club's code and
// the GHIN® number, with the button that looks the number up for a member
// who is shown GHIN®; and the two switches for notices. «Хадгалах» is in
// the header.
//
// It is V1's form (src/app.js: profileFormInner, wireProfileForm) by the
// rules both follow, and where it parts from V1 is listed with the rules
// (@ubgolf/core/member-settings) and with the page (settings-model.ts). The
// picture, «Харагдац» and «Бүртгэл устгах» of the design are not built yet
// (README, «The member's own details (20)»).
//
// «Хадгалах» is REAL: it writes the member's record, and with a new
// password the server sets it. What the form opened on is read from the
// database when it opens; nothing is written before the press, and a press
// writes the changed places and no others (src/settings/use-settings.ts).
import { useMemo, useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { usePreventRemove, useRouter } from 'expo-router';
import { countryOf } from '@ubgolf/core/countries';
import { Choice, Choices, MainButton, Named, PickField, SideButton } from '../create/parts';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { ListSheet } from '../food/food-sheets';
import { contentLang, getLang, t } from '../i18n';
import { color } from '../theme/tokens';
import { ChevronDownIcon } from '../ui/icons';
import { Button, T, Tile } from '../ui/kit';
import { CountrySheet } from '../ui/country-sheet';
import { Dialog, Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { TYPED_MOST, settingsPage } from './settings-model';
import { Band, Field, Fixed, GhinField, SaveWord, SwitchRow } from './settings-parts';
import { useSettings } from './use-settings';

// Under this width the button that looks a GHIN® number up does not fit beside the field: it stands under it (the
// design is 390 wide).
const NARROW_UNDER = 350;

export default function SettingsScreen() {
  const { member, refresh } = useSession();
  // What the form holds is one member's: for another it starts anew.
  return member ? <SettingsForm key={member.id} memberId={member.id} refresh={refresh} /> : null;
}

function SettingsForm({ memberId, refresh }: { memberId: string; refresh: () => Promise<unknown> }) {
  const router = useRouter();
  const narrow = useWindowDimensions().width < NARROW_UNDER;
  const { state, slowRead, again, base, form, circles, change, save, busy, slow, refused, saved, check, askCheck } = useSettings(memberId, refresh);
  const [over, setOver] = useState<'bank' | 'country' | 'leave' | null>(null);
  // The member chose to leave with the form unsaved: nothing holds the page any more.
  const [leaving, setLeaving] = useState(false);
  // The way out that was held, to be taken if they say so.
  const held = useRef<(() => void) | null>(null);
  const lang = getLang();

  // The words are the language's: when it changes every screen is drawn anew (the root layout), this one with it.
  const page = useMemo(
    () => (base && form ? settingsPage({ base, form, circles, check, refused, lang, t }) : null),
    [base, form, circles, check, refused, lang],
  );

  // Every way out of the page — the arrow, the phone's back, a swipe from the edge, the tab pressed again — is held
  // while the form has something unsaved, and the member is asked. A save on its way holds the page without a
  // question until it is done; once it has been long, the page lets go: the save is made or not all the same.
  usePreventRemove(!leaving && (busy ? !slow : !!page?.changed), ({ repeat }) => {
    if (busy) return;
    held.current = repeat;
    Keyboard.dismiss();
    setOver('leave');
  });
  const stay = () => {
    held.current = null;
    setOver(null);
  };
  const leave = () => {
    const go = held.current;
    held.current = null;
    setOver(null);
    setLeaving(true);
    go?.();
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  const press = () => {
    Keyboard.dismiss();
    save();
  };

  if (!page || !base || !form) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        <TopBar title={t('settings')} onBack={back} />
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {state === 'failed' ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('stReadFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : <T kind="muted">{t(slowRead ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar
        title={t('settings')} onBack={back} backOff={busy && !slow}
        aside={<SaveWord label={t('save')} busyLabel={t('stSaving')} off={!page.changed} busy={busy} onPress={press} />}
      />
      {page.trouble ? <Band tone="trouble">{page.trouble}</Band> : saved ? <Band tone="saved">{t('saved')}</Band> : null}
      {/* A save that was sent is made or refused whatever the member does next: leaving the page does not take it back. */}
      {busy && slow ? <Band tone="wait">{`${t('slowNetwork')} ${t('stSlowLeave')}`}</Band> : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }} keyboardShouldPersistTaps="handled">
          {/* While a save is on its way, what it was made from is not changed. */}
          <View style={[{ gap: 8 }, busy && { opacity: 0.6, pointerEvents: 'none' }]}>
            <Tile title={t('stProfile')} style={s.section}>
              <Field
                label={t('usernameLabel')} must kind="username" value={form.username} most={TYPED_MOST.username}
                onChange={username => change({ username })}
              />
              <View style={s.two}>
                <Field
                  style={s.half} label={t('firstName')} must kind="name" value={form.firstName} most={TYPED_MOST.firstName}
                  onChange={firstName => change({ firstName })}
                />
                <Field
                  style={s.half} label={t('lastName')} must kind="name" value={form.lastName} most={TYPED_MOST.lastName}
                  onChange={lastName => change({ lastName })}
                />
              </View>
              <Named label={t('gender')}>
                <Choices label={t('gender')}>
                  <Choice label={t('genderMale')} on={form.gender === 'male'} onPress={() => change({ gender: 'male' })} />
                  <Choice label={t('genderFemale')} on={form.gender === 'female'} onPress={() => change({ gender: 'female' })} />
                </Choices>
              </Named>
              <Named label={t('country')}>
                <PickField
                  label={t('country')} value={countryOf(form.country)?.[contentLang()] ?? t('countryUnset')}
                  icon={<ChevronDownIcon size={18} color={color.muted} />}
                  onPress={() => { Keyboard.dismiss(); setOver('country'); }}
                />
              </Named>
              <Fixed label={t('communities')} value={page.circles} />
            </Tile>

            <Tile title={t('stSignIn')} style={s.section}>
              <Fixed label={t('phone')} value={base.phone || '—'} />
              <Field
                label={t('newPass')} kind="password" value={form.password} most={TYPED_MOST.password} placeholder={t('stPasswordHint')}
                onChange={password => change({ password })}
              />
            </Tile>

            <Tile title={t('stBank')} style={s.section}>
              <Named label={t('bankName')}>
                <PickField
                  label={t('bankName')} value={page.bank.value} icon={<ChevronDownIcon size={18} color={color.muted} />}
                  onPress={() => { Keyboard.dismiss(); setOver('bank'); }}
                />
              </Named>
              <Field
                label={t('bankAccount')} kind="figures" value={form.bankAccount} most={TYPED_MOST.bankAccount}
                onChange={bankAccount => change({ bankAccount })}
              />
              <Field
                label={t('mbIban')} kind="capitals" value={form.bankIban} most={TYPED_MOST.bankIban} placeholder="MN..."
                onChange={bankIban => change({ bankIban })}
              />
            </Tile>

            <Tile title={t('clubCodes')} style={s.section}>
              <Field
                label={t('clubCodeMtbogd')} kind="plain" value={form.mtbogdCode} most={TYPED_MOST.mtbogdCode}
                onChange={mtbogdCode => change({ mtbogdCode })}
              />
              <GhinField
                block={page.ghin} value={form.ghinNumber} most={TYPED_MOST.ghinNumber} narrow={narrow}
                onChange={ghinNumber => change({ ghinNumber })} onCheck={() => { Keyboard.dismiss(); askCheck(); }}
              />
            </Tile>

            <Tile title={t('notificationSettings')} style={s.switches}>
              <View>
                <SwitchRow title={t('stPush')} sub={t('stPushSub')} on={form.notifyWeb} onChange={notifyWeb => change({ notifyWeb })} />
                <SwitchRow title={t('notifySms')} sub={t('stSmsSub')} on={form.notifySms} onChange={notifySms => change({ notifySms })} />
              </View>
            </Tile>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Overlay onClose={over === 'leave' ? stay : () => setOver(null)}>
        {over === 'bank' ? (
          <ListSheet
            title={t('bankName')} rows={page.bank.rows}
            onPick={(i) => {
              const row = page.bank.rows[i];
              if (row) change({ bankName: row.name });
              setOver(null);
            }}
            onClose={() => setOver(null)}
          />
        ) : over === 'country' ? (
          <CountrySheet
            title={t('country')} value={form.country || null} dial={false}
            onPick={(country) => { change({ country }); setOver(null); }}
            onClose={() => setOver(null)}
          />
        ) : over === 'leave' ? (
          <Dialog title={t('stLeaveTitle')} text={t('stLeaveText')} onClose={stay}>
            <MainButton label={t('stLeaveStay')} onPress={stay} />
            <SideButton wide label={t('stLeaveDiscard')} onPress={leave} />
          </Dialog>
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: 10 },
  two: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, minWidth: 0 },
  // The rows under the title each bring a line over them and their own room: none is added under the last.
  switches: { gap: 8, paddingBottom: 0 },
});
