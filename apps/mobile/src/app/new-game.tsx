// 05 · Тоглолт үүсгэх — a game is made in three steps (the owner's decision:
// creation pages are wizards): 1 where and when, 2 the format and who plays,
// 3 everything read back, then the game is made. The header counts the
// steps; its arrow goes a step back, and from the first step out. The screen
// stands over the tabs, with no bottom bar: it is opened by the bar's «+».
//
// What is made here is real. A tee time picked off the club's sheet is
// booked at the club in the member's name (one seat, their own), the game is
// saved for the members to see, and the invited and the followers are told —
// by the rules V1's create page follows (@ubgolf/core/game-create). The steps
// only fill a draft (create/wizard-model): nothing is booked or written
// before the last button.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { sameSlot, startsInPast } from '@ubgolf/core/game-create';
import { loadTeeSheet } from '../data/booking';
import { makeGame, type Resume } from '../data/create-game';
import type { PublicMember } from '../data/members';
import { useSession } from '../data/use-session';
import { readBookParams, readCourseParams } from '../home/home-book';
import { MainButton, SideButton, Trouble } from '../create/parts';
import { ClockSheet, CourseTeeSheet, DateSheet, FormatSheet, PlayersSheet, TeeTimeSheet } from '../create/sheets';
import { StepFormat, StepReview, StepWhere, type Lost, type Picker } from '../create/steps';
import {
  COURSES, bookable, clearSlot, clearTee, courseProblem, courseWords, dayOf, needsReprice, newDraft, pickAudience, pickCourse, pickDate,
  pickFlights, pickFormat, pickHoles, pickSize, pickSlot, pickStrokeMode, pickTee, pickTime, repriced, setInvited, sheetHoles, skipBooking,
  submitLabel, toForm, troubleOf, typeCourse, wantBooking, whereProblem, type Draft,
} from '../create/wizard-model';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { IconButton } from '../ui/kit';
import { Dialog, Overlay } from '../ui/sheet';

type Step = 1 | 2 | 3;
const STEP_TITLE = { 1: 'stepWhere', 2: 'stepFormat', 3: 'stepReview' } as const;
// Waiting this long on the club or the database, the screen says the network is slow.
const SLOW_AFTER_MS = 8000;

export default function NewGameScreen() {
  const { member } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const lang = getLang();
  // Opened from the home's «Цаг захиалах» (step 62): the day, the round and
  // the tee time pressed there. The day and the round are the draft's from
  // the start; the tee time is looked up on that day's sheet (the home has
  // just read it, so the phone holds it) and, still free, taken, and the
  // wizard goes on to its second step. Taken by someone else meanwhile, the
  // first step says so, as it says it of any tee time lost.
  // Or with another course (step 72): the course, the day and the round, the time to be set here.
  const params = useLocalSearchParams();
  const given = readBookParams(params);
  const away = given ? null : readCourseParams(params, COURSES);
  const [draft, setDraft] = useState(() => {
    const d = newDraft(Date.now());
    if (given) return pickHoles(pickDate(d, given.date), given.holes === 9 ? 'front9' : 'full18');
    if (away) return pickHoles(pickDate(pickCourse(d, away.course), away.date), away.holes === 9 ? 'front9' : 'full18');
    return d;
  });
  const [step, setStep] = useState<Step>(1);
  const [picker, setPicker] = useState<Picker | null>(null);
  // The question a game at the club's course with no tee time is asked.
  const [asking, setAsking] = useState(false);
  // Leaving with a tee time booked and its game not saved is asked about, too.
  const [leaving, setLeaving] = useState(false);
  const [trouble, setTrouble] = useState<{ text: string; pickTime?: boolean } | null>(null);
  const [lost, setLost] = useState<Lost | null>(null);
  const [busy, setBusy] = useState<'booking' | 'saving' | null>(null);
  // Each press of the last button is a run; `slowRun` is the run found slow.
  const [run, setRun] = useState(0);
  const [slowRun, setSlowRun] = useState(-1);
  // A tee time booked for a game that could not be saved: saved again, it is not booked again.
  const [resume, setResume] = useState<Resume | null>(null);
  // The members whose names the steps show: the invited.
  const [people, setPeople] = useState<Record<string, PublicMember>>({});
  const sending = useRef(false);
  const alive = useRef(true);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  // The tee time the home's row was pressed on, looked up once.
  const asked = useRef(given);
  useEffect(() => {
    const want = asked.current;
    asked.current = null;
    if (!want) return;
    const missed = (unread: boolean) => { setLost({ time: want.time, unread, taken: !unread }); setStep(2); };
    loadTeeSheet(want.date, want.holes).then(
      (times) => {
        if (!alive.current) return;
        const found = (times || []).find(x => x && x.status === 'available' && String(x.slotId) === want.slot);
        if (!found || startsInPast({ date: want.date, time: found.time }, Date.now())) { missed(false); return; }
        setDraft(d => (d.date === want.date && sheetHoles(d) === want.holes && !d.slot ? pickSlot(d, found, want.holes) : d));
        setStep(2);
      },
      () => { if (alive.current) missed(true); },
    );
  }, []);

  const waiting = busy !== null;
  const slow = waiting && slowRun === run;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlowRun(run), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [waiting, run]);

  // The club's sheet for the day and the round is asked for as soon as it may be wanted, so the picker opens filled.
  const fromSheet = bookable(draft) && !draft.noBooking;
  const round = sheetHoles(draft);
  const day = draft.date;
  useEffect(() => {
    if (fromSheet) loadTeeSheet(day, round).catch(() => {});
  }, [fromSheet, day, round]);

  // A tee time's price and seats are for the round its sheet was read for.
  // After 18 ↔ 9 the same tee time is read off the other sheet; not there —
  // or that sheet unread — it goes, and the member is told.
  const stale = needsReprice(draft) ? draft.slot : null;
  useEffect(() => {
    if (!stale) return;
    let on = true;
    loadTeeSheet(day, round).then(
      (times) => {
        if (!on) return;
        if (!sameSlot(times, stale)) setLost({ time: stale.time, unread: false });
        // Only while the draft is still the one this sheet was read for.
        setDraft(d => (d.slot === stale && sheetHoles(d) === round ? repriced(d, times).draft : d));
      },
      () => {
        if (!on) return;
        setLost({ time: stale.time, unread: true });
        setDraft(d => (d.slot === stale ? clearSlot(d) : d));
      },
    );
    return () => { on = false; };
  }, [stale, day, round]);

  const change = (fn: (d: Draft) => Draft) => { setTrouble(null); setDraft(fn); };
  const show = (n: Step) => { setTrouble(null); setStep(n); scroll.current?.scrollTo({ y: 0, animated: false }); };
  // Opened from a tab, that tab is underneath; opened by its address alone, home is put there.
  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const back = () => {
    // While the club is being asked nothing is left half done. A game that
    // is only waiting on the network to be saved is saved all the same: once
    // that is slow, the member may go.
    if (busy) { if (busy === 'saving' && slow) leave(); return; }
    if (resume) { setLeaving(true); return; }
    if (step === 1) leave(); else show((step - 1) as Step);
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const next = () => {
    setTrouble(null);
    const problem = whereProblem(draft, Date.now());
    if (problem === 'needSlot') { setAsking(true); return; }
    if (step === 1 && problem === 'past') { setTrouble({ text: t('pastTimeError') }); return; }
    show((step + 1) as Step);
  };

  /** No tee time is wanted: the start is set on the clock instead, at once. */
  const skip = () => { setLost(null); change(skipBooking); setPicker('clock'); };

  const openGame = (id: string) => {
    // The wizard goes, and the new game's page opens in the «Тоглох» tab with the list under it.
    if (router.canGoBack()) {
      router.back();
      router.push({ pathname: '/play/[id]', params: { id } }, { withAnchor: true });
    } else {
      router.replace({ pathname: '/play/[id]', params: { id } });
    }
  };

  const make = async () => {
    if (sending.current || !member) return;
    setTrouble(null);
    if (!resume) {
      const problem = whereProblem(draft, Date.now());
      if (problem === 'needSlot') { setAsking(true); return; }
      if (problem === 'past') { show(1); setTrouble({ text: t('pastTimeError') }); return; }
      const numbers = courseProblem(draft);
      if (numbers) { setTrouble({ text: t(numbers === 'partial' ? 'coursePartial' : 'courseRange', courseWords(false)) }); return; }
    }
    Keyboard.dismiss();
    sending.current = true;
    let made = false;
    setRun(r => r + 1);
    setBusy(draft.slot && !resume ? 'booking' : 'saving');
    try {
      const out = await makeGame({
        me: member, form: toForm(draft), slot: draft.slot, slotEverPicked: draft.slotEverPicked, allowNoSlot: draft.noBooking, resume,
        onSaving: () => { if (alive.current) setBusy('saving'); },
      });
      if (!alive.current) return;
      if (out.ok) { made = true; openGame(out.game.id); return; }
      if (out.why === 'needSlot') { setAsking(true); return; }
      const what = troubleOf(out, t);
      setResume(out.why === 'save' && out.resume.booked ? out.resume : null);
      if (what.dropSlot) setDraft(clearSlot);
      if (what.step) show(what.step);
      setTrouble({ text: what.text, pickTime: what.action === 'pickTime' });
    } catch {
      // The games could not be read to check the time against, or something no rule foresaw: nothing was made.
      if (alive.current) setTrouble({ text: t('svErrNetwork') });
    } finally {
      // A game that was made is not made twice: the button stays as it is until the screen has gone.
      if (!made) {
        sending.current = false;
        if (alive.current) setBusy(null);
      }
    }
  };

  if (!member) return null;

  const locked = waiting || !!resume;
  const today = dayOf(new Date());
  const closePicker = () => setPicker(null);
  const bookedCode = resume?.booked ? String(resume.booked.bookingCode || resume.booked.bookingId || t('none')) : '';

  // One thing at a time comes up over the wizard: a question, or a picker.
  const over = leaving ? (
    <Dialog title={t('unsavedTitle')} text={t('unsavedText', { code: bookedCode })} onClose={() => setLeaving(false)}>
      <MainButton label={t('saveAgain')} onPress={() => { setLeaving(false); make(); }} />
      <SideButton wide label={t('leaveAnyway')} onPress={() => { setLeaving(false); leave(); }} />
    </Dialog>
  ) : asking ? (
    <Dialog
      title={t('bookNoSlotTitle')} text={t(draft.slotEverPicked ? 'bookNoSlotLostHint' : 'bookNoSlotSkippedHint')}
      onClose={() => setAsking(false)}
    >
      <MainButton label={t('bookNoSlotPick')} onPress={() => { setAsking(false); setPicker('teeTime'); }} />
      <SideButton wide label={t('bookNoSlotSkip')} onPress={() => { setAsking(false); skip(); }} />
    </Dialog>
  ) : picker === 'date' ? (
    <DateSheet date={draft.date} today={today} onClose={closePicker} onPick={(date) => { change(d => pickDate(d, date)); closePicker(); }} />
  ) : picker === 'teeTime' ? (
    <TeeTimeSheet
      date={draft.date} holes={round} picked={draft.slot} onClose={closePicker} onSkip={skip}
      onPick={(slot) => { setLost(null); change(d => pickSlot(d, slot, round)); closePicker(); }}
    />
  ) : picker === 'clock' ? (
    <ClockSheet
      time={draft.time} hint={bookable(draft) ? t('bookNoSlotSkippedHint') : t('bookNoSheetHint')} onClose={closePicker}
      onPick={(time) => { change(d => pickTime(d, time)); closePicker(); }}
    />
  ) : picker === 'format' ? (
    <FormatSheet format={draft.format} onClose={closePicker} onPick={(format) => { change(d => pickFormat(d, format)); closePicker(); }} />
  ) : picker === 'tee' ? (
    <CourseTeeSheet
      location={draft.location} tee={draft.tee} onClose={closePicker}
      onPick={(key) => { change(d => (key ? pickTee(d, key) : clearTee(d))); closePicker(); }}
    />
  ) : picker === 'players' ? (
    <PlayersSheet
      memberId={member.id} invitedIds={draft.invitedIds} known={people} onClose={closePicker}
      onDone={(ids, found) => { setPeople(p => ({ ...p, ...found })); change(d => setInvited(d, ids)); closePicker(); }}
    />
  ) : null;
  const closeOver = () => { if (leaving) setLeaving(false); else if (asking) setAsking(false); else closePicker(); };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the wizard only where the arrow would: on the first step, with nothing under way. */}
      <Stack.Screen options={{ gestureEnabled: step === 1 && !locked }} />
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back} accessibilityState={{ disabled: !!busy && !(busy === 'saving' && slow) }}>
            <BackIcon color={color.white} />
          </IconButton>
          <Text style={s.title} numberOfLines={1} accessibilityRole="header">{t('tabCreate')}</Text>
          <Text style={s.count}>{`${step} / 3`}</Text>
        </View>
      </View>
      <View style={s.strip}>
        <View style={s.segments} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {([1, 2, 3] as const).map(n => <View key={n} style={[s.segment, n <= step && s.segmentOn]} />)}
        </View>
        <Text style={s.stepTitle} accessibilityRole="header">{t('stepLabel', { n: step, title: t(STEP_TITLE[step]) })}</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={s.steps} keyboardShouldPersistTaps="handled">
          {/* While a game is being made, or is waiting to be saved again, what it was made from is not changed. */}
          <View style={[s.stepBody, locked && { opacity: 0.6, pointerEvents: 'none' }]}>
            {step === 1 ? (
              <StepWhere
                draft={draft} lang={lang} trouble={trouble?.text ?? null}
                onCourse={name => change(d => pickCourse(d, name))} onOpen={setPicker}
                onClearSlot={() => change(clearSlot)} onWantBooking={() => change(wantBooking)}
              />
            ) : step === 2 ? (
              <StepFormat
                draft={draft} people={people} lost={lost}
                onHoles={holes => change(d => pickHoles(d, holes))} onSize={n => change(d => pickSize(d, n))}
                onFlights={n => change(d => pickFlights(d, n))}
                onStrokeMode={mode => change(d => pickStrokeMode(d, mode))} onAudience={audience => change(d => pickAudience(d, audience))}
                onOpen={setPicker}
              />
            ) : (
              <StepReview
                draft={draft} people={people} lang={lang} locked={!!resume} onEdit={show} onOpen={setPicker}
                onCourseNumber={(field, text) => change(d => typeCourse(d, field, text))}
                onDescription={text => change(d => ({ ...d, description: text }))}
              />
            )}
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {trouble && step !== 1 ? (
            <Trouble text={trouble.text}>
              {trouble.pickTime ? <View style={s.troubleLink}><SideButton wide label={t('pickAgain')} onPress={() => setPicker('teeTime')} /></View> : null}
            </Trouble>
          ) : null}
          {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
          <View style={s.buttons}>
            {step > 1 ? <SideButton label={t('back')} onPress={back} disabled={locked} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {step < 3
                ? <MainButton label={t('svContinue')} onPress={next} disabled={!!stale} />
                : <MainButton label={submitLabel({ busy, resuming: !!resume }, t)} onPress={make} busy={waiting} disabled={!!stale} />}
            </View>
          </View>
          {step === 3 && draft.slot ? <Text style={s.payLine}>{t('payAtClubhouseNote')}</Text> : null}
        </View>
      </KeyboardAvoidingView>

      <Overlay onClose={closeOver}>{over}</Overlay>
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
  troubleLink: { paddingTop: 6 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  payLine: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, textAlign: 'center' },
});
