// 16b · Хичээлийн цаг солих — the step that moves a lesson to another
// time, over the whole phone with no bottom bar. Blocks, top to bottom: the
// lesson — with whom, and when it is now; «Сул цагаас сонгох», the coach's
// open times day by day, one of which can be chosen; «Эсвэл өөр цаг хүсэх»,
// a day and an hour to ask the coach for, and a note for them; and, held at
// the bottom edge, what a press will do, «Болих» and «Солих» or «Хүсэлт
// илгээх». The design canvas does not draw this step: it is put together
// from the app's own pieces, as the other steps are.
//
// It is V1's dialog (src/coaching-page.js, changeDialog) by the rules both
// follow (@ubgolf/core/lesson-booking). An open time is taken at once while
// the member may still cancel the lesson themselves — twelve hours before
// it, by the database's clock; later than that, and for any other time, a
// request is left for the coach, who grants it or turns it down.
//
// Both presses are real. «Солих»: the lesson leaves its time, which opens
// to every member again, and takes the other. «Хүсэлт илгээх»: the request
// is saved where the coach's own desk reads it. After either the coach is
// sent a notice. Nothing is written before the press, and a phone with no
// connection is told so and sends nothing.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOST_NOTE } from '@ubgolf/core/lesson-booking';
import { MainButton, Named, PickField, SideButton, Trouble } from '../create/parts';
import { ClockSheet, DateSheet } from '../create/sheets';
import { move } from '../data/coaching-changes';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { CalendarIcon, ClockIcon } from '../ui/icons';
import { Button, DotLine, T, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { useSlow } from '../ui/use-slow';
import { noteLine } from './coach-model';
import { Cells, DayBlock, PersonHead, TimeCell } from './coach-parts';
import {
  ASK_HOURS, NOTHING_CHOSEN, moveNotice, moveState, moveTrouble, movedView, pickDay, pickHour, pickTime, problemText,
  type LessonHead, type MoveForm, type MoveState, type MoveView, type MovedView,
} from './move-model';
import { useCoachReads } from './use-coach';

// Under this width three cells in a row have no room for a time's facts, nor
// «Хүсэлт илгээх» for its place beside «Болих»: a row holds two cells, and
// the two buttons stand one over the other (the design is 390 wide).
const NARROW_UNDER = 350;
const WANTS = { lessons: true, change: true } as const;
const READING: MoveState = { state: 'reading' };

/** The lesson the step is about. */
function Lesson({ head }: { head: LessonHead }) {
  return (
    <PersonHead initials={head.initials} name={head.coach} said={head.said}>
      <DotLine line={head.when} style={s.when} quiet />
      <DotLine line={head.facts} style={s.facts} quiet />
    </PersonHead>
  );
}

export default function MoveScreen() {
  const params = useLocalSearchParams<{ coach: string; slot: string }>();
  const coachId = typeof params.coach === 'string' ? params.coach : '';
  const slotId = typeof params.slot === 'string' ? params.slot : '';
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < NARROW_UNDER;
  const lang = getLang();

  const [form, setForm] = useState<MoveForm>(NOTHING_CHOSEN);
  const [note, setNote] = useState('');
  const [over, setOver] = useState<'date' | 'time' | null>(null);
  // A press was told the lesson can no longer be moved without asking: the step offers a request from then on.
  const [late, setLate] = useState(false);
  const [busy, setBusy] = useState(false);
  // The step as it stood at the press: what is drawn while the change is on its way, and what the read-back names.
  const [pressed, setPressed] = useState<{ head: LessonHead; view: MoveView } | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [sent, setSent] = useState<MovedView | null>(null);
  // Each press is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy && !sent, run);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const { read, failed, again, run: readRun, ahead, now } = useCoachReads({ memberId, coachId, slotId }, WANTS);
  const live = useMemo(
    () => (ahead === null ? READING : moveState(read, { coachId, slotId, form, late }, { memberId, now, lang, t })),
    [ahead, read, coachId, slotId, form, late, memberId, now, lang],
  );
  const step = live.state === 'step' ? live : null;
  // The open time the member chose was taken, or withdrawn, while they looked: the step lets go of it and says so.
  if (step?.view.lost && !busy) {
    setForm(NOTHING_CHOSEN);
    setTrouble(moveTrouble(step.view.lost, t));
  }
  // A change on its way keeps the step as it stood at the press. The
  // database's client shows a change as made the moment it is sent, and
  // takes it back if the database refuses it: drawn from that, the step
  // would say the lesson is gone, or the time taken.
  const shown = busy && pressed ? pressed : failed ? null : step;
  const slowRead = useSlow(!failed && live.state === 'reading', readRun);

  /** Out of the step, to the coaching page it was opened from. */
  const close = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back(); else router.replace('/club/coaching');
  };
  const back = () => {
    // A change on its way is made whatever the member does next. Once it is
    // slow they may leave the step — which the button then calls closing it,
    // not «Болих»: nothing is taken back.
    if (sent || !busy || slow) close();
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const choose = (next: MoveForm) => {
    setForm(next);
    setTrouble(null);
  };

  const submit = async () => {
    if (sending.current || !member || ahead === null || !step) return;
    const { view } = step;
    if (view.problem || !view.to) { setTrouble(problemText(view.problem ?? 'need', t)); return; }
    Keyboard.dismiss();
    sending.current = true;
    let done = false;
    setTrouble(null);
    setRun(r => r + 1);
    setPressed(step);
    setBusy(true);
    try {
      // The moment by the database's clock: the twelve hours before the lesson are counted on it.
      const at = Date.now() + ahead;
      const out = await move({
        // What the button said is what is done: a move that has become too late is not turned into a request unasked.
        lesson: view.lesson, memberId: member.id, slots: read.slots, to: view.to, as: view.as, note: noteLine(note), now: at,
        notice: (did, start) => moveNotice(member, view.lesson, did, start, at, { lang, t }),
      });
      if (!alive.current) return;
      if (out.ok) {
        done = true;
        setSent(movedView(out, view.lesson, at, { lang, t }));
      } else {
        if (out.why === 'late') setLate(true);
        setTrouble(moveTrouble(out.why, t));
      }
    } catch {
      // Nothing here is known to fail this way; if it does, the change is said not to have been made.
      if (alive.current) setTrouble(moveTrouble('refused', t));
    } finally {
      if (!done) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  if (!member) return null;

  const header = <TopBar title={t('coMoveTitle')} onBack={back} backOff={busy && !slow && !sent} />;

  if (sent && pressed) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        <Stack.Screen options={{ gestureEnabled: false }} />
        {header}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
          <View accessibilityLiveRegion="polite">
            <Tile title={sent.title} style={{ gap: 10 }}>
              <PersonHead initials={pressed.head.initials} name={pressed.head.coach} said={`${pressed.head.coach}, ${sent.said}`}>
                <DotLine line={`${sent.from} →`} style={s.from} quiet />
                <DotLine line={sent.to} style={s.when} quiet />
                {sent.facts ? <DotLine line={sent.facts} style={s.facts} quiet /> : null}
              </PersonHead>
              {sent.note ? <T kind="muted">{sent.note}</T> : null}
            </Tile>
          </View>
        </ScrollView>
        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          <MainButton label={t('close')} onPress={close} />
        </View>
      </View>
    );
  }

  if (!shown) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {header}
        <View style={{ paddingTop: 8 }}>
          {failed ? (
            <Tile>
              <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
              <Button kind="outline" label={t('tryAgain')} onPress={again} />
            </Tile>
          ) : live.state === 'gone' || live.state === 'pending' ? (
            // The lesson is there, and there is nothing to choose: its time was withdrawn, or a request already waits.
            <Tile style={{ gap: 10 }}>
              <Lesson head={live.head} />
              <T kind="muted">{live.state === 'gone' ? t('coGone') : live.line}</T>
            </Tile>
          ) : (
            <Tile>
              <T kind="muted">{live.state === 'none' ? t('coNoLesson') : t(slowRead ? 'slowNetwork' : 'loading')}</T>
            </Tile>
          )}
        </View>
      </View>
    );
  }

  const { head, view } = shown;
  const per = narrow ? 2 : 3;
  const moves = view.as === 'move';
  const main = <MainButton label={t(busy ? (moves ? 'coMoving' : 'coAsking') : moves ? 'coMoveDo' : 'coMoveSend')} onPress={submit} busy={busy} />;
  const side = <SideButton quiet wide={narrow} label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the step only where the arrow would. */}
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      {header}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Tile><Lesson head={head} /></Tile>

          {/* While a change is on its way, what it was made from is not changed. */}
          <View style={[{ gap: 8 }, busy && { opacity: 0.6, pointerEvents: 'none' }]}>
            <Tile title={t('coMovePick')} style={{ gap: 12 }}>
              {view.days.length > 0 ? (
                <View accessibilityRole="radiogroup" accessibilityLabel={t('coMovePick')} style={{ gap: 12 }}>
                  {view.days.map(day => (
                    <DayBlock key={day.day} title={day.title}>
                      <Cells per={per}>
                        {day.times.map(cell => <TimeCell key={cell.id} role="radio" cell={cell} on={cell.on} onPress={() => choose(pickTime(cell.id))} />)}
                      </Cells>
                    </DayBlock>
                  ))}
                </View>
              ) : <T kind="muted">{t('coMoveNoOpen')}</T>}
            </Tile>

            <Tile title={t('coMoveOther')} style={{ gap: 12 }}>
              <Named label={t('coDate')}>
                <PickField
                  label={t('coDate')} value={view.dateLabel ?? t('coPickDay')} icon={<CalendarIcon size={20} color={color.muted} />}
                  onPress={() => setOver('date')}
                />
              </Named>
              <Named label={t('coFrom')}>
                <PickField
                  label={t('coFrom')} value={view.timeLabel ?? t('coPickTime')} icon={<ClockIcon size={20} color={color.muted} />}
                  onPress={() => setOver('time')}
                />
              </Named>
              <Named label={t('coNote')}>
                <TextInput
                  style={[s.input, s.notes]} value={note} onChangeText={(text) => { setNote(text); setTrouble(null); }} multiline textAlignVertical="top"
                  placeholderTextColor={color.muted} accessibilityLabel={t('coNote')} maxLength={MOST_NOTE}
                />
              </Named>
            </Tile>
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {/* What the press will do, beside the button that does it. */}
          <Text style={s.hint} accessibilityLiveRegion="polite">{t(moves ? 'coMoveNow' : 'coMoveAsk')}</Text>
          {trouble ? <Trouble text={trouble} /> : null}
          {/* A change that was sent is made, however long it takes: leaving the step then is not taking it back. */}
          {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t(moves ? 'coMoveStillSent' : 'coAskStillSent')}`}</Text> : null}
          {narrow ? (
            <View style={{ gap: 8 }}>{main}{side}</View>
          ) : (
            <View style={s.buttons}>{side}<View style={{ flex: 1, minWidth: 0 }}>{main}</View></View>
          )}
        </View>
      </KeyboardAvoidingView>

      <Overlay onClose={() => setOver(null)}>
        {over === 'date' ? (
          <DateSheet
            date={form.date} today={view.today}
            onPick={(date) => { choose(pickDay(form, date)); setOver(null); }}
            onClose={() => setOver(null)}
          />
        ) : over === 'time' ? (
          <ClockSheet
            time={form.time} among={ASK_HOURS} per={6}
            onPick={(time) => { choose(pickHour(form, time)); setOver(null); }}
            onClose={() => setOver(null)}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  when: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  from: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  facts: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  input: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  notes: { height: 72, paddingVertical: 10, lineHeight: 20 },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  hint: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
