// 16c · Сургалтад бүртгүүлэх — the step between a program's page and a
// request to join it, over the whole phone with no bottom bar. Blocks, top
// to bottom: which program and whose; its prices, one of them chosen — the
// first there is to ask for, to begin with; a note for the coach; how the
// request is answered and how the coach is paid; and, held at the bottom
// edge, «Болих» and «Бүртгүүлэх». The design canvas does not draw this step:
// it is put together from the app's own pieces, as the other steps are.
//
// It is V1's dialog (src/coaching-program-page.js, joinDialog) by the rules
// both follow (@ubgolf/core/program-joining). The program, its coach's
// record and the member's own request are read live, so a program that is
// hidden, or a price that is changed, while the member looks is seen to be
// before the press.
//
// Pressing «Бүртгүүлэх» is real. The request is kept for the coach under
// the member's name, at the price chosen, and the program is put on the
// member's own list, where V1 writes them; then the coach is sent a notice.
// Nothing is written before that press, and a phone with no connection is
// told so and sends nothing.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOST_NOTE } from '@ubgolf/core/lesson-booking';
import { isAddress } from '@ubgolf/core/member-coaching';
import { MainButton, Named, SideButton, Trouble } from '../create/parts';
import { join } from '../data/coaching-changes';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { useSlow } from '../ui/use-slow';
import { noteLine } from './coach-model';
import { COACHING_ROUTES } from './coaching-model';
import { joinNote, joinState, joinTrouble, joinedView, type JoinState, type JoinView, type JoinedView } from './join-program-model';
import { programJoined } from './program-joined';
import { joinNotice, type Shown } from './program-model';
import { CoachLink, PriceChoice } from './program-parts';
import { useProgramReads } from './use-program';

// Under this width «Бүртгүүлж байна…» does not fit beside «Болих»: the two
// buttons stand one over the other (the design is 390 wide).
const NARROW_UNDER = 350;
const WANTS = {} as const;
const READING: JoinState = { state: 'reading' };

export default function JoinScreen() {
  const params = useLocalSearchParams<{ coach: string; id: string }>();
  const coachId = typeof params.coach === 'string' ? params.coach : '';
  const programId = typeof params.id === 'string' ? params.id : '';
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < NARROW_UNDER;

  // The price chosen, as it was listed when it was chosen, and what the member wrote for the coach.
  const [choice, setChoice] = useState<Shown | null>(null);
  const [note, setNote] = useState('');
  // The step has been drawn: it began with a price chosen, and a program that is no longer on offer was on offer here.
  const [began, setBegan] = useState(false);
  const [busy, setBusy] = useState(false);
  // The step as it stood at the press: what is drawn while the request is on its way, and what the read-back names.
  const [pressed, setPressed] = useState<JoinView | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [sent, setSent] = useState<JoinedView | null>(null);
  // Each press of «Бүртгүүлэх» is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy && !sent, run);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const { read, failed, again, run: readRun, ahead } = useProgramReads({ memberId, coachId, programId }, WANTS);
  const live = useMemo(
    () => (ahead === null ? READING : joinState(read, { coachId, programId, choice }, { memberId, t })),
    [ahead, read, coachId, programId, choice, memberId],
  );
  const step = live.state === 'step' ? live.view : null;
  // The step begins with the first price there is to ask for chosen, as V1's page does.
  if (step && !began) {
    setBegan(true);
    if (step.first) setChoice(step.first);
  }
  // A request on its way keeps the step as it stood at the press. The
  // database's client shows the request as made the moment it is sent, and
  // takes that back if the database refuses it: drawn from that, the step
  // would say the member had asked already.
  const view = busy && pressed ? pressed : failed ? null : step;
  const slowRead = useSlow(!failed && live.state === 'reading', readRun);

  /** Out of the step, to the program's page it was opened from. */
  const toProgram = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back();
    else if (isAddress(coachId) && isAddress(programId)) router.replace(COACHING_ROUTES.program(coachId, programId));
    else router.replace('/club/coaching');
  };

  const back = () => {
    // After a request the page under the step begins at its top, where the request is said.
    if (sent) { programJoined(); toProgram(); return; }
    // A request on its way is made whatever the member does next. Once it is
    // slow they may leave the step — which the button then calls closing it,
    // not «Болих»: nothing is taken back.
    if (!busy || slow) toProgram();
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const submit = async () => {
    if (sending.current || !member || ahead === null || !step || !step.chosen) return;
    Keyboard.dismiss();
    sending.current = true;
    let done = false;
    setTrouble(null);
    setRun(r => r + 1);
    setPressed(step);
    setBusy(true);
    try {
      const out = await join({
        coach: read.coach, hasMember: !!read.member, program: read.program, request: read.request, coachId, programId, memberId: member.id,
        // The moment by the database's clock: the coach's desk lists the requests by it.
        shown: step.chosen, note: noteLine(note), now: Date.now() + ahead,
        notice: joinNotice(member, step.title, step.chosen.label, t),
      });
      if (!alive.current) return;
      if (out.ok) {
        done = true;
        setSent(joinedView(step, out));
      } else {
        setTrouble(joinTrouble(out.why, t));
      }
    } catch {
      // Nothing here is known to fail this way; if it does, the request is said not to have been made.
      if (alive.current) setTrouble(joinTrouble('refused', t));
    } finally {
      if (!done) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  if (!member) return null;

  const header = <TopBar title={t('cpJoinTitle')} onBack={back} backOff={busy && !slow && !sent} />;

  if (sent) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {/* The way out is «Хаах», which leads back to the program's page. */}
        <Stack.Screen options={{ gestureEnabled: false }} />
        {header}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
          <View accessibilityLiveRegion="polite">
            {/* Yellow: the rest waits on the member — to hear from the coach, and to pay them. */}
            <Tile tone="ask" title={t('cpJoined')} style={{ gap: 4 }}>
              <T kind="muted">{joinNote(t)}</T>
            </Tile>
          </View>
          <Tile>
            {/* Read out as the one line it is. */}
            <View style={{ gap: 12 }} accessible accessibilityLabel={sent.said}>
              <View style={{ gap: 4 }}>
                <Text style={s.title}>{sent.title}</Text>
                <Text style={s.what}>{sent.what}</Text>
              </View>
              <CoachLink quiet initials={sent.initials} name={sent.coach} />
            </View>
          </Tile>
        </ScrollView>
        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          <MainButton label={t('close')} onPress={back} />
        </View>
      </View>
    );
  }

  if (!view) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {header}
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : live.state === 'none' ? (
              // A program that was on offer on this step is said to have closed; one that never was, not to be there.
              <T kind="muted" accessibilityLiveRegion="polite">{t(began ? 'cpClosed' : 'cpNotFound')}</T>
            ) : live.state === 'own' ? <T kind="muted">{t('cpJoinOwn')}</T>
              : live.state === 'asked' ? <T kind="muted" accessibilityLiveRegion="polite">{live.line}</T>
                : <T kind="muted">{t(slowRead ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      </View>
    );
  }

  // What stands in the way, said over the buttons: the price as it stands now first — a press that was told the same says it once.
  const line = view.lost ? t('cpChanged') : trouble;
  const main = <MainButton label={t(busy ? 'cpJoining' : 'cpJoin')} onPress={submit} busy={busy} disabled={!view.chosen} />;
  const side = <SideButton quiet wide={narrow} label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the step only where the arrow would. */}
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      {header}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Tile>
            {/* Read out as the one line it is. */}
            <View style={{ gap: 12 }} accessible accessibilityRole="header" accessibilityLabel={view.said}>
              <Text style={s.title}>{view.title}</Text>
              <CoachLink quiet initials={view.initials} name={view.coach} />
            </View>
          </Tile>

          {/* While a request is on its way, what it was made from is not changed. */}
          <View style={busy && { opacity: 0.6, pointerEvents: 'none' }}>
            <Tile style={{ gap: 12 }}>
              <Named label={t('cpPrices')}>
                <View accessibilityRole="radiogroup" accessibilityLabel={t('cpPrices')} style={{ gap: 6 }}>
                  {view.prices.map(row => (
                    <PriceChoice key={row.key} row={row} on={row.on} off={busy} onPress={() => { setChoice(row.shown); setTrouble(null); }} />
                  ))}
                </View>
              </Named>
              {!view.first ? <T kind="muted">{t('coPriceAsk')}</T> : null}
              {view.people ? <T kind="muted">{view.people}</T> : null}
              <Named label={t('coNote')}>
                <TextInput
                  style={[s.input, s.notes]} value={note} onChangeText={(text) => { setNote(text); setTrouble(null); }} multiline textAlignVertical="top"
                  placeholder={t('cpNotePh')} placeholderTextColor={color.muted} accessibilityLabel={t('coNote')} maxLength={MOST_NOTE}
                />
              </Named>
              <T kind="small">{joinNote(t)}</T>
            </Tile>
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {line ? <Trouble text={line} /> : null}
          {/* A request that was sent is made, however long it takes: leaving the step then is not taking it back. */}
          {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t('coAskStillSent')}`}</Text> : null}
          {narrow ? (
            <View style={{ gap: 8 }}>{main}{side}</View>
          ) : (
            <View style={s.buttons}>{side}<View style={{ flex: 1, minWidth: 0 }}>{main}</View></View>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  what: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  input: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  notes: { height: 72, paddingVertical: 10, lineHeight: 20 },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
