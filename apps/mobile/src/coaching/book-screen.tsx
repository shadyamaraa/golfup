// 16b · Хичээл захиалах — the step between a coach's page and a lesson,
// over the whole phone with no bottom bar. Blocks, top to bottom: with whom
// and when, how long and for how much; whether the lesson is repeated week
// after week, and then every week with whether the coach has a time to take
// in it; a note for the coach; how the coach is paid and until when the
// member can cancel; and, held at the bottom edge, «Болих» and «Захиалах».
// The design canvas does not draw this step: it is put together from the
// app's own pieces, as the other steps are.
//
// It is V1's dialog (src/coaching-page.js, bookDialog) by the rules both
// follow (@ubgolf/core/lesson-booking). The coach's record and their times
// are read live, so a time somebody else takes while the member looks is
// seen to be taken before the press.
//
// Pressing «Захиалах» is real. For each week that has a time to take, the
// time is taken, the booking is saved under the member's name and the
// lesson is put on their own list, where V1 writes them; then the coach is
// sent a notice. Nothing is written before that press, and a phone with no
// connection is told so and sends nothing.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOST_NOTE } from '@ubgolf/core/lesson-booking';
import { isAddress } from '@ubgolf/core/member-coaching';
import { MainButton, Named, PickField, SideButton, Trouble } from '../create/parts';
import { book } from '../data/coaching-changes';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { ListSheet } from '../food/food-sheets';
import { getLang, t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronDownIcon } from '../ui/icons';
import { Button, DotLine, T, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { useSlow } from '../ui/use-slow';
import { bookNote, bookNotice, bookState, bookTrouble, bookedView, type BookState, type BookView, type BookedView } from './book-model';
import { noteLine } from './coach-model';
import { PersonHead, WeekLine } from './coach-parts';
import { COACHING_ROUTES } from './coaching-model';
import { lessonBooked } from './lesson-booked';
import { useCoachReads } from './use-coach';

// Under this width «Захиалж байна…» does not fit beside «Болих»: the two
// buttons stand one over the other (the design is 390 wide).
const NARROW_UNDER = 350;
const WANTS = { coach: true } as const;
const READING: BookState = { state: 'reading' };

export default function BookScreen() {
  const params = useLocalSearchParams<{ coach: string; slot: string }>();
  const coachId = typeof params.coach === 'string' ? params.coach : '';
  const slotId = typeof params.slot === 'string' ? params.slot : '';
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < NARROW_UNDER;
  const lang = getLang();

  // For how many weeks the lesson is asked, and what the member wrote for the coach.
  const [weeks, setWeeks] = useState(1);
  const [note, setNote] = useState('');
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  // The step as it stood at the press: what is drawn while the booking is on its way, and whom the read-back names.
  const [pressed, setPressed] = useState<BookView | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [sent, setSent] = useState<BookedView | null>(null);
  // Each press of «Захиалах» is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy && !sent, run);
  // The time was seen open on this step: taken since, somebody was quicker; never seen open, it was taken all along.
  const [seenOpen, setSeenOpen] = useState(false);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const { read, failed, again, run: readRun, ahead, now } = useCoachReads({ memberId, coachId, slotId }, WANTS);
  const live = useMemo(
    () => (ahead === null ? READING : bookState(read, { coachId, slotId, weeks }, { memberId, now, lang, t })),
    [ahead, read, coachId, slotId, weeks, memberId, now, lang],
  );
  const step = live.state === 'step' ? live.view : null;
  if (step?.open && !seenOpen) setSeenOpen(true);
  // A booking on its way keeps the step as it stood at the press. The
  // database's client shows the time as taken the moment the booking is
  // sent, and takes that back if the database refuses it: drawn from that,
  // the step would say somebody else had been quicker.
  const view = busy && pressed ? pressed : failed ? null : step;
  const slowRead = useSlow(!failed && live.state === 'reading', readRun);

  /** Out of the step, to the coach's page it was opened from. */
  const toCoach = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back();
    else if (isAddress(coachId)) router.replace(COACHING_ROUTES.coach(coachId));
    else router.replace('/club/coaching');
  };
  /**
   * Out of the step and the coach's page under it, to the coaching page,
   * where the lesson just booked is listed (V1 leads there too) — at its
   * top, where the member's lessons are.
   */
  const toCoaching = () => {
    if (left.current) return;
    left.current = true;
    lessonBooked();
    if (router.canDismiss()) router.dismissTo('/club/coaching'); else router.replace('/club/coaching');
  };

  const back = () => {
    if (sent) { toCoaching(); return; }
    // A booking on its way is made whatever the member does next. Once it is
    // slow they may leave the step — which the button then calls closing it,
    // not «Болих»: nothing is taken back.
    if (!busy || slow) toCoach();
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const submit = async () => {
    if (sending.current || !member || ahead === null || !step || !step.open) return;
    Keyboard.dismiss();
    sending.current = true;
    let done = false;
    setTrouble(null);
    setRun(r => r + 1);
    setPressed(step);
    setBusy(true);
    try {
      // The moment by the database's clock: a time is still to come, or not, on it.
      const at = Date.now() + ahead;
      const out = await book({
        coach: read.coach, hasMember: !!read.member, coachId, memberId: member.id, slots: read.slots, slotId, weeks: step.weeks,
        note: noteLine(note), now: at,
        notice: booked => bookNotice(member, booked, at, { lang, t }),
      });
      if (!alive.current) return;
      if (out.ok) {
        done = true;
        setSent(bookedView(out, at, { lang, t }));
      } else {
        setTrouble(bookTrouble(out.why, t));
      }
    } catch {
      // Nothing here is known to fail this way; if it does, the booking is said not to have been made.
      if (alive.current) setTrouble(bookTrouble('refused', t));
    } finally {
      if (!done) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  if (!member) return null;

  const header = <TopBar title={t('coBookTitle')} onBack={back} backOff={busy && !slow && !sent} />;

  if (sent && pressed) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {/* The way out is «Хаах», which leads to the member's lessons. */}
        <Stack.Screen options={{ gestureEnabled: false }} />
        {header}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
          <View accessibilityLiveRegion="polite">
            {/* Yellow: the lesson waits on the member — to come to it, and to pay the coach. */}
            <Tile tone="ask" title={t('coBooked')} style={{ gap: 4 }}>
              {sent.count ? <T>{sent.count}</T> : null}
              <T kind="muted">{bookNote(t)}</T>
            </Tile>
          </View>
          <Tile style={{ gap: 8 }}>
            <PersonHead initials={pressed.initials} name={pressed.coach} said={pressed.coach} />
            <View>
              {sent.rows.map((row, i) => <WeekLine key={row.key} when={row.when} note={row.note} ok={row.ok} first={i === 0} said={row.said} />)}
            </View>
          </Tile>
        </ScrollView>
        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          <MainButton label={t('close')} onPress={toCoaching} />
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
            ) : live.state === 'none' ? <T kind="muted">{t('coNotCoach')}</T>
              : live.state === 'own' ? <T kind="muted">{t('coBookOwn')}</T>
                : live.state === 'gone' ? <T kind="muted" accessibilityLiveRegion="polite">{t('coTimeGone')}</T>
                  : <T kind="muted">{t(slowRead ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      </View>
    );
  }

  // What stands in the way, said over the buttons: the time as it stands now first — a press that was told the same says it once.
  const taken = !view.open ? t(seenOpen ? 'coJustTaken' : 'coTaken') : null;
  const line = taken ?? trouble;
  const main = <MainButton label={t(busy ? 'coBooking' : 'coBook')} onPress={submit} busy={busy} disabled={!view.open} />;
  const side = <SideButton quiet wide={narrow} label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the step only where the arrow would. */}
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      {header}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          <Tile>
            <PersonHead initials={view.initials} name={view.coach} said={view.said}>
              <DotLine line={view.when} style={s.when} quiet />
              <DotLine line={view.facts} style={s.facts} quiet />
            </PersonHead>
          </Tile>

          {/* While a booking is on its way, what it was made from is not changed. */}
          <View style={busy && { opacity: 0.6, pointerEvents: 'none' }}>
            <Tile style={{ gap: 12 }}>
              <Named label={t('coSeries')}>
                <PickField
                  label={t('coSeries')} value={view.repeat} icon={<ChevronDownIcon size={20} color={color.muted} />}
                  onPress={() => setOver(true)}
                />
              </Named>
              {view.series.length > 0 ? (
                <View style={s.weeks}>
                  {view.series.map((week, i) => <WeekLine key={week.key} when={week.when} note={week.note} ok={week.ok} first={i === 0} said={week.said} />)}
                </View>
              ) : null}
              <Named label={t('coNote')}>
                <TextInput
                  style={[s.input, s.notes]} value={note} onChangeText={(text) => { setNote(text); setTrouble(null); }} multiline textAlignVertical="top"
                  placeholder={t('coNotePh')} placeholderTextColor={color.muted} accessibilityLabel={t('coNote')} maxLength={MOST_NOTE}
                />
              </Named>
              <T kind="small">{bookNote(t)}</T>
            </Tile>
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {line ? <Trouble text={line} /> : null}
          {/* A booking that was sent is made, however long it takes: leaving the step then is not taking it back. */}
          {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t('coBookStillSent')}`}</Text> : null}
          {narrow ? (
            <View style={{ gap: 8 }}>{main}{side}</View>
          ) : (
            <View style={s.buttons}>{side}<View style={{ flex: 1, minWidth: 0 }}>{main}</View></View>
          )}
        </View>
      </KeyboardAvoidingView>

      <Overlay onClose={() => setOver(false)}>
        {over ? (
          <ListSheet
            title={t('coSeries')} rows={view.choices}
            onPick={(i) => {
              const chosen = view.choices[i];
              if (chosen) { setWeeks(chosen.weeks); setTrouble(null); }
              setOver(false);
            }}
            onClose={() => setOver(false)}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  when: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  facts: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  weeks: { backgroundColor: color.cell, borderRadius: radius.button, paddingHorizontal: 12, paddingVertical: 2 },
  input: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  notes: { height: 72, paddingVertical: 10, lineHeight: 20 },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
