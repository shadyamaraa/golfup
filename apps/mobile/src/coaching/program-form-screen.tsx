// 16d · Сургалт нэмэх, Засах — the form a coach adds a program with, or
// changes one of their own, in four steps (the owner's decision: what makes
// something is a wizard): 1 «Зурагт хуудас», 2 «Тухай», 3 «Үнэ», 4
// «Нийтлэх», where the program is read back and saved — for the members to
// see, or hidden. The header counts the steps; its arrow goes a step back,
// and from the first step out. The screen stands over the whole phone, with
// no bottom bar, on top of the page it was opened from: the coach's desk,
// or the program's own page. The design canvas does not draw it: it has the
// frame of the wizard a game is made with (src/app/new-game.tsx).
//
// It is V1's form (src/coaching-program-page.js, renderProgramWizard) by
// the rules both follow (@ubgolf/core/program-form over V1's own
// coaching-programs.js). Where it is not V1's:
//   · «Болих» is not drawn on every step: the arrow leads out, and leaving
//     with something changed is asked about first;
//   · a step is not left without what the next needs, as in V1 — and the
//     picture chosen is made into the poster before the first is left;
//   · once it is saved the form closes, and the page under it says
//     «Нийтлэгдлээ», or that it was saved hidden (V1 opens the program's
//     page).
//
// «Нийтлэх» and «Нууцалж хадгалах» are REAL: they write the program, and
// its poster where that changes, for every member to read from then on
// where it is shown. Nobody is told. Nothing is written before the press
// (use-program-form.ts).
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Stack, usePreventRemove, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainButton, SideButton, Trouble } from '../create/parts';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { ListSheet } from '../food/food-sheets';
import { t } from '../i18n';
import { color, font, space } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { Button, IconButton, T, Tile } from '../ui/kit';
import { Dialog, Overlay } from '../ui/sheet';
import { COACHING_ROUTES } from './coaching-model';
import { deskNews } from './desk-news';
import {
  STEPS, STEP_TITLE, formTrouble, isChanged, peopleRows, pickTrouble, posterShown, saveLacks, savedLine, stepLacks, withPeople,
  type Draft, type Step,
} from './program-form-model';
import { StepAbout, StepPoster, StepPrices, StepReview } from './program-form-parts';
import { POSTER_WIDEST } from './program-model';
import { PosterView } from './program-parts';
import { useProgramForm } from './use-program-form';

// A phone narrower than this has «Буцах» drawn narrower, so that the button beside it has room for what it says
// while a save is on its way.
const NARROW_UNDER = 350;
const BACK_NARROW = 88;

/** The form for a new program (`programId` null), or for the signed-in coach's own program kept under `programId`. */
export default function ProgramFormScreen({ programId }: { programId: string | null }) {
  const { member } = useSession();
  // What the form holds is one member's, and one program's: for another it starts anew.
  return member ? <ProgramForm key={`${member.id}|${programId ?? ''}`} memberId={member.id} programId={programId} /> : null;
}

function ProgramForm({ memberId, programId }: { memberId: string; programId: string | null }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const windowWidth = useWindowDimensions().width;
  // The poster is as wide as a tile's words are, and no wider than V1 draws it.
  const posterWidth = Math.min(windowWidth - 2 * space.padX, POSTER_WIDEST);
  const narrow = windowWidth < NARROW_UNDER;
  const form = useProgramForm(memberId, programId);
  const { state, stored, draft, busy, slow, making, done } = form;
  const [step, setStep] = useState<Step>(1);
  // What a step, or the save, still lacks: said over the buttons until the form is changed.
  const [lacks, setLacks] = useState<string | null>(null);
  // The list of how many learn on one fee is open.
  const [counting, setCounting] = useState(false);
  // The poster that is looked at over the whole phone.
  const [open, setOpen] = useState<string | null>(null);
  // Leaving with the form unsaved is being asked about; and the coach chose to: nothing holds the form any more.
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // The way out that was held, to be taken if they say so.
  const held = useRef<(() => void) | null>(null);
  const closed = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const ready = state === 'ready' && draft ? { stored, draft } : null;
  const changed = ready ? isChanged(ready.stored, ready.draft) : false;

  // Every way out of the form — the arrow on the first step, the phone's back, a swipe from the edge — is held
  // while it has something unsaved, and the coach is asked. A save on its way holds the form without a question
  // until it is done; once it has been long, the form lets go: the save is made or not all the same.
  usePreventRemove(!done && !leaving && (busy ? !slow : changed), ({ repeat }) => {
    if (busy) return;
    held.current = repeat;
    Keyboard.dismiss();
    setAsking(true);
  });
  const stay = () => {
    held.current = null;
    setAsking(false);
  };
  const discard = () => {
    const go = held.current;
    held.current = null;
    setAsking(false);
    setLeaving(true);
    go?.();
  };

  /** Out of the form, to the page it was opened from; opened by its address alone, to the coach's desk. */
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back(); else router.replace(COACHING_ROUTES.desk);
  }, [router]);

  // Saved: the form closes, and the page under it says what the save came to.
  useEffect(() => {
    if (!done || closed.current) return;
    closed.current = true;
    deskNews(savedLine(done.active, t));
    leave();
  }, [done, leave]);

  const show = (n: Step) => {
    setLacks(null);
    setStep(n);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const back = () => {
    // A save on its way is made whatever the coach does next: once it has been long, they may go.
    if (busy) { if (slow && !done) leave(); return; }
    if (step === 1) leave(); else show((step - 1) as Step);
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const change = (fn: (d: Draft) => Draft) => {
    setLacks(null);
    form.change(fn);
  };
  const next = () => {
    if (!ready || making || step === 4) return;
    const lack = stepLacks(ready.draft, step);
    if (lack) { setLacks(formTrouble(lack, t)); return; }
    Keyboard.dismiss();
    show((step + 1) as Step);
  };
  const submit = (shown: boolean) => {
    if (!ready || busy || making) return;
    // What the program lacks is said on the step it is typed on.
    const lack = saveLacks(ready.draft);
    if (lack) { show(lack.step); setLacks(formTrouble(lack.why, t)); return; }
    Keyboard.dismiss();
    setLacks(null);
    form.save(shown);
  };

  const title = t(programId === null ? 'cwNew' : 'cwEdit');

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        <TopBar title={title} onBack={leave} />
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {state === 'failed' ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={form.again} />
              </>
            ) : state === 'none' ? <T kind="muted">{t('coNotCoachMe')}</T>
              : state === 'missing' ? <T kind="muted">{t('cpNotFound')}</T>
                : <T kind="muted">{t(form.slowRead ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      </View>
    );
  }

  const shown = posterShown(ready.draft, ready.stored, form.kept);
  // The poster looked at is the one the form has now: when that is another, or none, it closes.
  const viewing = open !== null && shown.picture?.whole === open ? open : null;
  if (open !== null && !viewing) setOpen(null);
  const trouble = lacks ?? (form.refused ? formTrouble(form.refused, t) : null);
  const closeOver = () => {
    if (asking) stay(); else if (viewing) setOpen(null); else setCounting(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the form only where the arrow would: on the first step, with nothing on its way. */}
      <Stack.Screen options={{ gestureEnabled: step === 1 && !busy }} />
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back} accessibilityState={{ disabled: !!busy && !slow }}>
            <BackIcon color={color.white} />
          </IconButton>
          <Text style={s.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
          <Text style={s.count}>{`${step} / ${STEPS.length}`}</Text>
        </View>
      </View>
      <View style={s.strip}>
        <View style={s.segments} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {STEPS.map(n => <View key={n} style={[s.segment, n <= step && s.segmentOn]} />)}
        </View>
        <Text style={s.stepTitle} accessibilityRole="header">{t('stepLabel', { n: step, title: t(STEP_TITLE[step]) })}</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={s.steps} keyboardShouldPersistTaps="handled">
          {/* While a save is on its way, what it was made from is not changed. */}
          <View style={[s.stepBody, !!busy && { opacity: 0.6, pointerEvents: 'none' }]}>
            {step === 1 ? (
              <StepPoster
                shown={shown} width={posterWidth} making={making} refused={form.pickRefused ? pickTrouble(form.pickRefused, t) : null}
                onPick={form.pick} onRemove={() => { setLacks(null); form.unpick(); }} onOpen={setOpen}
              />
            ) : step === 2 ? <StepAbout draft={ready.draft} change={change} />
              : step === 3 ? <StepPrices draft={ready.draft} change={change} onPeople={() => setCounting(true)} />
                : <StepReview draft={ready.draft} shown={shown} width={posterWidth} onOpen={setOpen} />}
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {trouble ? <Trouble text={trouble} /> : null}
          {/* A save that was sent is made or refused whatever the coach does next: leaving the form does not take it back. */}
          {busy && slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t('coProfileSlowLeave')}`}</Text> : null}
          <View style={s.buttons}>
            {step > 1 ? <SideButton label={t('back')} onPress={back} disabled={!!busy} width={narrow ? BACK_NARROW : undefined} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {step < 4
                ? <MainButton label={t('svContinue')} onPress={next} disabled={making} />
                : <MainButton label={t(busy === 'show' ? 'cpShowing' : 'cwPublish')} onPress={() => submit(true)} busy={busy === 'show'} disabled={busy === 'hide'} />}
            </View>
          </View>
          {step === 4 ? (
            <SideButton wide quiet label={t(busy === 'hide' ? 'stSaving' : 'cwSaveHidden')} onPress={() => submit(false)} disabled={!!busy} />
          ) : null}
        </View>
      </KeyboardAvoidingView>

      <Overlay onClose={closeOver}>
        {asking ? (
          <Dialog title={t('stLeaveTitle')} text={t('stLeaveText')} onClose={stay}>
            <MainButton label={t('stLeaveStay')} onPress={stay} />
            <SideButton wide label={t('stLeaveDiscard')} onPress={discard} />
          </Dialog>
        ) : viewing ? (
          <PosterView uri={viewing} label={`${t('cpPoster')}: ${ready.draft.title.trim() || title}`} onClose={() => setOpen(null)} />
        ) : counting ? (
          <ListSheet
            title={t('cwPeople')} rows={peopleRows(ready.draft)} onClose={() => setCounting(false)}
            onPick={(i) => { change(d => withPeople(d, i + 1)); setCounting(false); }}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingLeft: 4, paddingRight: 16 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, color: color.white, textTransform: 'uppercase' },
  count: { fontFamily: font.display, fontSize: 17, color: color.white, fontVariant: ['tabular-nums'] },
  strip: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line, paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 4, borderRadius: 2, backgroundColor: color.line },
  segmentOn: { backgroundColor: color.navy },
  stepTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  steps: { paddingVertical: 8 },
  stepBody: { gap: 8 },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
