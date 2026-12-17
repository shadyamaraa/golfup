// 16d · Миний танилцуулга — the form for what a coach says of themselves,
// under the Club tab with the bottom bar, opened from the coach's own desk.
// Fields, in V1's order: «Танилцуулга», the coach's own words; «Хаана
// заадаг»; what a lesson of an hour costs, and of half an hour; and the
// line that says which times a price is for. «Хадгалах» is in the header,
// as on the form for a member's own details (20), whose pieces these are.
// The design canvas does not draw this form.
//
// It is the last card of V1's desk (src/coaching-page.js, renderDesk) by
// the rules both follow (@ubgolf/core/coach-desk: saveProfile). «Хадгалах»
// is REAL: it writes the coach's record, which every member reads on the
// coach's page from then on, and a price saved is the price of the times
// opened next. What the form opened on is read when it opens; nothing is
// written before the press (use-own-words.ts).
import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { usePreventRemove, useRouter } from 'expo-router';
import { MainButton, Named, SideButton } from '../create/parts';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { t } from '../i18n';
import { Band, Field, SaveWord } from '../settings/settings-parts';
import { color, font, radius } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { Dialog, Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { COACHING_ROUTES } from './coaching-model';
import { TYPED_MOST, isChanged, wordsTrouble } from './own-words-model';
import { useOwnWords } from './use-own-words';

export default function OwnWordsScreen() {
  const { member } = useSession();
  // What the form holds is one member's: for another it starts anew.
  return member ? <WordsForm key={member.id} memberId={member.id} /> : null;
}

function WordsForm({ memberId }: { memberId: string }) {
  const router = useRouter();
  const { state, slowRead, again, base, form, change, save, busy, slow, refused, saved } = useOwnWords(memberId);
  const [asking, setAsking] = useState(false);
  // The coach chose to leave with the form unsaved: nothing holds the page any more.
  const [leaving, setLeaving] = useState(false);
  // The way out that was held, to be taken if they say so.
  const held = useRef<(() => void) | null>(null);

  const ready = state === 'ready' && base && form ? { base, form } : null;
  const changed = ready ? isChanged(ready.base, ready.form) : false;

  // Every way out of the page — the arrow, the phone's back, a swipe from the edge, the tab pressed again — is held
  // while the form has something unsaved, and the coach is asked. A save on its way holds the page without a
  // question until it is done; once it has been long, the page lets go: the save is made or not all the same.
  usePreventRemove(!leaving && (busy ? !slow : changed), ({ repeat }) => {
    if (busy) return;
    held.current = repeat;
    Keyboard.dismiss();
    setAsking(true);
  });
  const stay = () => {
    held.current = null;
    setAsking(false);
  };
  const leave = () => {
    const go = held.current;
    held.current = null;
    setAsking(false);
    setLeaving(true);
    go?.();
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace(COACHING_ROUTES.desk));
  const press = () => {
    Keyboard.dismiss();
    save();
  };

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        <TopBar title={t('coProfile')} onBack={back} />
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {state === 'failed' ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : state === 'none' ? <T kind="muted">{t('coNotCoachMe')}</T>
              : <T kind="muted">{t(slowRead ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar
        title={t('coProfile')} onBack={back} backOff={busy && !slow}
        aside={<SaveWord label={t('save')} busyLabel={t('stSaving')} off={!changed} busy={busy} onPress={press} />}
      />
      {refused ? <Band tone="trouble">{wordsTrouble(refused, t)}</Band> : saved ? <Band tone="saved">{t('saved')}</Band> : null}
      {/* A save that was sent is made or refused whatever the coach does next: leaving the page does not take it back. */}
      {busy && slow ? <Band tone="wait">{`${t('slowNetwork')} ${t('coProfileSlowLeave')}`}</Band> : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }} keyboardShouldPersistTaps="handled">
          {/* While a save is on its way, what it was made from is not changed. */}
          <View style={busy && { opacity: 0.6, pointerEvents: 'none' }}>
            <Tile style={s.section}>
              <Named label={t('coBio')}>
                <TextInput
                  style={s.words} value={ready.form.bio} onChangeText={bio => change({ bio })} maxLength={TYPED_MOST.bio}
                  multiline textAlignVertical="top" accessibilityLabel={t('coBio')}
                />
              </Named>
              <Field
                label={t('coPlace')} kind="plain" value={ready.form.place} most={TYPED_MOST.place} placeholder={t('coPlacePh')}
                onChange={place => change({ place })}
              />
              <View style={s.two}>
                <Field
                  style={s.half} label={t('coPriceOf', { m: 60 })} kind="figures" value={ready.form.price60} most={TYPED_MOST.price}
                  onChange={price60 => change({ price60 })}
                />
                <Field
                  style={s.half} label={t('coPriceOf', { m: 30 })} kind="figures" value={ready.form.price30} most={TYPED_MOST.price}
                  onChange={price30 => change({ price30 })}
                />
              </View>
              <Text style={s.hint}>{t('coPriceHint')}</Text>
            </Tile>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Overlay onClose={stay}>
        {asking ? (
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
  // The coach's own words: several lines of them in sight at once, and the rest scrolled to.
  words: {
    height: 152, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white,
    paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.text, fontSize: 15, lineHeight: 21, color: color.ink,
  },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
});
