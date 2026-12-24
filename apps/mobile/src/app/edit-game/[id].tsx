// 04, 05 · Тоглолт засах — a game that is made, opened again in the three
// steps it was made in, by its organiser or an admin: 1 where and when, 2 the
// format and who sees it, 3 what the save changes, read back, and «Хадгалах».
// The header counts the steps; its arrow goes a step back, and from the first
// step out. The screen stands over the tabs, with no bottom bar: the pencil on
// the game's page opens it. Deleting the game is at the foot of the first
// step. The design canvas draws no edit mode — the plan has it as the wizard
// opened on the game, with «Устгах» in it — so the steps look as the wizard's
// do (edit/steps).
//
// What is done here is real. «Хадгалах» writes the game for everyone in it:
// only what the organiser changed, on the database's own copy; a new flight
// size deals the flights again and may seat members who waited, of which the
// club's tee-time booking is told; and those in the game are sent a notice of
// a new day, time, course, flight size, notes or audience. An edit never
// books a tee time, moves one or cancels one: the organiser of a game with a
// tee time the club holds is asked whether they know that, before its day,
// time or course is changed. «Устгах» cancels that tee time at the club —
// which cannot be taken back — marks the game deleted and tells everyone
// else in it. The rules are V1's (@ubgolf/core/game-edit, bound to the
// database and the club in data/edit-game). Nothing is written before the
// last button of either.
//
// The game is read live while the wizard is open (edit/edit-model): what the
// organiser has not touched follows it, and the third step says what the
// save would change in the game as it stands at that moment.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { canDeleteGame, canEditGame, editVerdict } from '@ubgolf/core/game-edit';
import { MainButton, SideButton, Trouble } from '../../create/parts';
import { ClockSheet, CourseTeeSheet, DateSheet, FormatSheet } from '../../create/sheets';
import { clearTee, courseProblem, courseWords, dayOf, pickFormat, pickStrokeMode, pickTee, typeCourse } from '../../create/wizard-model';
import { BUILTIN_CIRCLES, loadCircles, type Circle } from '../../data/circles';
import { cancelAgain, removeGame, saveEdit, type DeleteResume } from '../../data/edit-game';
import { onGame, type Game } from '../../data/games';
import { useSession } from '../../data/use-session';
import {
  bookingNote, deleteAskText, deleteRefusalText, draftOf, editRefusalText, ownCode, patchOf, pickCourse, pickSize, rebase, whenProblem,
  type EditDraft,
} from '../../edit/edit-model';
import { EditFormat, EditReview, EditWhere, type EditPicker } from '../../edit/steps';
import { getLang, t } from '../../i18n';
import { color, font } from '../../theme/tokens';
import { BackIcon } from '../../ui/icons';
import { Button, IconButton, T, Tile } from '../../ui/kit';
import { Dialog, Overlay } from '../../ui/sheet';
import { useSlow } from '../../ui/use-slow';
import { Skeleton } from '../../ui/skeleton';

type Step = 1 | 2 | 3;
const STEP_TITLE = { 1: 'stepWhere', 2: 'stepFormat', 3: 'stepReviewSave' } as const;

/** Deleting the game, from the question to what became of it. One of these is over the screen at a time. */
type Deleting =
  | { at: 'ask' }
  // On its way: the club is asked to cancel the tee time, then the game is marked deleted.
  | { at: 'run'; step: 'cancel' | 'delete' }
  // Deleted, and the club's tee time cancelled with it.
  | { at: 'done' }
  // Deleted — and the club still holds the tee time. `again`: the club is being asked once more; `note`: why that did not help.
  | { at: 'stillBooked'; again: boolean; note: string | null }
  // Not deleted. `retry`: trying again may help; `resume`: the club had cancelled by then, and is not asked a second time.
  | { at: 'failed'; text: string; retry: boolean; resume: DeleteResume | null };

const nothing = () => {};

export default function EditGameScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const gameId = String(params.id || '');
  const { member } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const lang = getLang();
  // undefined: still being read; null: no such game, or it is deleted.
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  // The game the steps are drawn from — the game as last read — and the draft the organiser is changing.
  const [base, setBase] = useState<Game | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [circles, setCircles] = useState<Circle[]>(BUILTIN_CIRCLES);
  // When the screen last looked at the clock: a game is closed to edits an hour after its tee time.
  const [now, setNow] = useState(() => Date.now());
  const [step, setStep] = useState<Step>(1);
  const [picker, setPicker] = useState<EditPicker | null>(null);
  // The question the organiser of a game with a tee time the club holds is asked before its day, time or course changes.
  const [asking, setAsking] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<Deleting | null>(null);
  // The game as this screen deleted it: what the club is asked about again, when it has not cancelled the tee time.
  const [deleted, setDeleted] = useState<Game | null>(null);
  // Each wait — a save, a delete, the club asked again — is a run: slow or not on its own.
  const [run, setRun] = useState(0);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const waiting = busy || deleting?.at === 'run' || (deleting?.at === 'stillBooked' && deleting.again);
  const slow = useSlow(waiting, run);

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => onGame(gameId, setGame), [gameId]);
  useEffect(() => { loadCircles().then(setCircles); }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(timer); }, []);

  // The game changed under the wizard — a member joined, an admin moved it:
  // what the organiser has not touched follows it. While a save is on its
  // way the steps stay as they stood when «Хадгалах» was pressed.
  if (game && game !== base && !busy) {
    setBase(game);
    setDraft(draft && base && base.id === game.id ? rebase(draft, base, game) : draftOf(game));
  }

  const gamePath = { pathname: '/play/[id]', params: { id: gameId } } as const;
  /** Out of the wizard, to the game's page it was opened from. */
  const leave = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back(); else router.replace(gamePath);
  };
  /** Out of the wizard and past the page of a game that is no more, to the list of games. */
  const toList = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) { router.back(); router.dismissTo('/play'); } else router.replace('/play');
  };

  // What is drawn: the game is there, read, and this member's to edit now.
  const shown = game && base && draft ? { game: base, draft } : null;
  const wizard = !!shown && !!member && canEditGame(shown.game, member, now);

  const change = (fn: (d: EditDraft) => EditDraft) => { setTrouble(null); setDraft(d => (d ? fn(d) : d)); };
  const show = (n: Step) => { setTrouble(null); setStep(n); scroll.current?.scrollTo({ y: 0, animated: false }); };

  const back = () => {
    // A save that was sent is made, however long it takes. Once it is slow the member may go: nothing is taken back.
    if (busy) { if (slow) leave(); return; }
    if (!wizard || step === 1) leave(); else show((step - 1) as Step);
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const next = () => {
    if (!base || !draft) return;
    setTrouble(null);
    if (step === 1) {
      // A game is not saved with its tee time gone: said here, where the time is set.
      const at = Date.now();
      setNow(at);
      const problem = whenProblem(base, draft, at);
      if (problem) { setTrouble(editRefusalText('past', problem === 'started', t)); return; }
    }
    show((step + 1) as Step);
  };

  /** `bookingKnown`: the organiser has said they know the club's booking stays as it is. */
  const save = async (bookingKnown: boolean) => {
    if (sending.current || !member || !base || !draft) return;
    setTrouble(null);
    const at = Date.now();
    setNow(at);
    const problem = whenProblem(base, draft, at);
    if (problem) { show(1); setTrouble(editRefusalText('past', problem === 'started', t)); return; }
    const numbers = courseProblem(draft);
    if (numbers) { setTrouble(t(numbers === 'partial' ? 'coursePartial' : 'courseRange', courseWords(false))); return; }
    const patch = patchOf(base, draft);
    // Asked before anything is sent; the rule asks again of the database's own copy of the game.
    const seen = editVerdict(base, member, patch, at);
    if (seen.ok && seen.bookingAffected && !bookingKnown) { setAsking(true); return; }
    Keyboard.dismiss();
    sending.current = true;
    // Once the game is written the wizard goes; the players are told, and the club, behind the game's page.
    let gone = false;
    setRun(r => r + 1);
    setBusy(true);
    try {
      const out = await saveEdit({ me: member, game: base, patch, bookingKnown, onSaved: () => { gone = true; if (alive.current) leave(); } });
      if (gone || !alive.current) return;
      // Nothing to write: the game already is what the organiser set.
      if (out.ok) { gone = true; leave(); return; }
      if (out.why === 'askBooking') { setAsking(true); return; }
      // Closed while the wizard stood open: the screen says so itself, once it has looked at the clock again.
      if (out.why === 'locked') setNow(Date.now());
      if (out.why === 'past') show(1);
      setTrouble(editRefusalText(out.why, whenProblem(base, draft, Date.now()) === 'started', t));
    } catch {
      // The database could not be reached: nothing was written.
      if (alive.current && !gone) setTrouble(t('svErrNetwork'));
    } finally {
      // A game that was saved is not saved twice: the button stays as it is until the screen has gone.
      if (!gone) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  /** Delete the game. `resume`: an earlier try got the club to cancel the tee time, and it is not asked again. */
  const erase = async (resume: DeleteResume | null) => {
    if (sending.current || !member || !base) return;
    sending.current = true;
    setTrouble(null);
    setRun(r => r + 1);
    setDeleting({ at: 'run', step: 'delete' });
    try {
      const out = await removeGame({
        me: member, game: base, resume,
        onStep: (at) => { if (alive.current) setDeleting({ at: 'run', step: at }); },
      });
      if (!alive.current) return;
      if (out.ok) {
        setDeleted(out.game);
        if (out.cancel === 'none') toList();
        else setDeleting(out.cancel === 'ok' ? { at: 'done' } : { at: 'stillBooked', again: false, note: null });
        return;
      }
      // Deleted by somebody else in that moment: the screen says the game is gone.
      if (out.why === 'gone') { setDeleting(null); return; }
      if (out.why === 'played') setNow(Date.now());
      setDeleting({
        at: 'failed', text: deleteRefusalText(out.why, out.why === 'save' && !!out.resume, t),
        retry: out.why === 'save' || out.why === 'offline' || out.why === 'busy',
        resume: out.why === 'save' ? out.resume : resume,
      });
    } catch {
      // The game could not be read again: the club was asked nothing, and nothing was written.
      if (alive.current) setDeleting({ at: 'failed', text: t('svErrNetwork'), retry: true, resume });
    } finally {
      sending.current = false;
    }
  };

  /** The game is deleted and the club still holds its tee time: the club is asked to cancel it once more. */
  const cancelOnceMore = async () => {
    if (sending.current || !member || !deleted) return;
    sending.current = true;
    setRun(r => r + 1);
    setDeleting({ at: 'stillBooked', again: true, note: null });
    let note = t('cancelStillFailed');
    try {
      const out = await cancelAgain({ me: member, game: deleted });
      if (!alive.current) return;
      if (out === 'ok') { setDeleting({ at: 'done' }); return; }
      // Nothing of the club's is left to cancel.
      if (out === 'none') { toList(); return; }
      if (out === 'offline') note = t('offlineError');
    } catch {
      // Said as a cancel that did not happen, which is what it is.
    } finally {
      sending.current = false;
    }
    if (alive.current) setDeleting({ at: 'stillBooked', again: false, note });
  };

  if (!member) return null;

  const patch = shown && wizard ? patchOf(shown.game, shown.draft) : null;
  const verdict = shown && patch ? editVerdict(shown.game, member, patch, now) : null;
  const allowed = verdict && verdict.ok ? verdict : null;
  const refusal = shown && verdict && !verdict.ok
    ? editRefusalText(verdict.why, whenProblem(shown.game, shown.draft, now) === 'started', t)
    : null;
  const closed = shown && !wizard ? editVerdict(shown.game, member, {}, now) : null;
  const closePicker = () => setPicker(null);
  const closeDeleting = () => setDeleting(null);
  const stillAsking = deleting?.at === 'stillBooked' && deleting.again;
  const note = shown ? bookingNote(shown.game, shown.draft) : null;
  const deletedCode = deleted ? ownCode(deleted, member) : '';

  // One thing at a time comes up over the wizard: what became of a delete, a question, or a picker.
  const over = deleting?.at === 'ask' ? (
    <Dialog title={t('deleteAsk')} text={(shown && deleteAskText(shown.game, member, now, t)) || undefined} onClose={closeDeleting}>
      <MainButton label={t('delete')} onPress={() => erase(null)} />
      <SideButton wide label={t('notNow')} onPress={closeDeleting} />
    </Dialog>
  ) : deleting?.at === 'run' ? (
    // The club is asked, then the game is marked: neither is stopped halfway, so there is nothing to press.
    <Dialog title={t('deleteGame')} onClose={nothing}>
      <View style={s.wait} accessibilityLiveRegion="polite">
        <ActivityIndicator color={color.navyInk} />
        <Text style={s.waitText}>{t(deleting.step === 'cancel' ? 'cancellingBooking' : 'deletingGame')}</Text>
      </View>
      {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
    </Dialog>
  ) : deleting?.at === 'done' ? (
    <Dialog title={t('gameDeleted')} text={t('deleteDoneCancelled')} onClose={toList}>
      <MainButton label={t('done')} onPress={toList} />
    </Dialog>
  ) : deleting?.at === 'stillBooked' ? (
    // The organiser has to know the tee time is still theirs at the club — and its code, to give the club on the phone.
    <Dialog
      title={t('cancelFailedTitle')} onClose={stillAsking ? nothing : toList}
      text={[t('cancelFailedText'), deletedCode ? `${t('bookCode')}: ${deletedCode}` : null].filter(Boolean).join('\n')}
    >
      {deleting.note ? <Trouble text={deleting.note} /> : null}
      {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
      <MainButton label={t(stillAsking ? 'cancellingBooking' : 'tryAgain')} busy={stillAsking} onPress={cancelOnceMore} />
      <SideButton wide label={t('close')} onPress={toList} disabled={stillAsking} />
    </Dialog>
  ) : deleting?.at === 'failed' ? (
    <Dialog title={t('deleteFailedTitle')} text={deleting.text} onClose={closeDeleting}>
      {deleting.retry ? <MainButton label={t('tryAgain')} onPress={() => erase(deleting.resume)} /> : null}
      <SideButton wide label={t('close')} onPress={closeDeleting} />
    </Dialog>
  ) : !shown || !wizard ? null : asking ? (
    <Dialog title={t('editBookingAskTitle')} text={t('editBookingAskText')} onClose={() => setAsking(false)}>
      <MainButton label={t('saveAnyway')} onPress={() => { setAsking(false); save(true); }} />
      <SideButton wide label={t('notNow')} onPress={() => setAsking(false)} />
    </Dialog>
  ) : picker === 'date' ? (
    <DateSheet
      date={shown.draft.date} today={dayOf(new Date(now))} onClose={closePicker}
      onPick={(date) => { change(d => ({ ...d, date })); closePicker(); }}
    />
  ) : picker === 'clock' ? (
    // The game's own hour and minute are on the clock whatever they are: a tee time off the club's sheet is seldom on the ten.
    <ClockSheet
      own time={shown.draft.time} onClose={closePicker}
      hint={t(note === 'held' ? 'editTimeHint' : note === 'unbooked' ? 'editNoBooking' : 'bookNoSheetHint')}
      onPick={(time) => { change(d => ({ ...d, time })); closePicker(); }}
    />
  ) : picker === 'format' ? (
    <FormatSheet
      format={shown.draft.format} hint={t('gsFormatEditHint')} onClose={closePicker}
      onPick={(format) => { change(d => pickFormat(d, format)); closePicker(); }}
    />
  ) : picker === 'tee' ? (
    <CourseTeeSheet
      location={shown.draft.location} tee={shown.draft.tee} onClose={closePicker}
      onPick={(key) => { change(d => (key ? pickTee(d, key) : clearTee(d))); closePicker(); }}
    />
  ) : null;
  const closeOver = () => {
    if (deleting) {
      // A delete on its way is not left; one that is done leads to the list, whichever way its word is closed.
      if (deleting.at === 'run' || stillAsking) return;
      if (deleting.at === 'done' || deleting.at === 'stillBooked') toList(); else closeDeleting();
    } else if (asking) setAsking(false);
    else closePicker();
  };

  const body = deleted || (deleting?.at === 'run' && !shown) ? (
    // The game is deleted — or just marked so, and this screen is the last to hear — and what became of the club's tee time is
    // said over an empty screen: there is no game to draw.
    <View style={{ flex: 1 }} />
  ) : !shown ? (
    <View style={{ paddingTop: 8 }}>
      {game === undefined ? <Skeleton page /> : (
        <Tile>
          <T kind="muted">{t('gameNotFound')}</T>
          {game === null && <Button kind="outline" label={t('toGamesList')} onPress={toList} />}
        </Tile>
      )}
    </View>
  ) : !wizard ? (
    // Not this member's to edit, or closed an hour after its tee time: said, with the way back to the game.
    <View style={{ paddingTop: 8 }}>
      <Tile>
        <T kind="muted">{closed && !closed.ok ? editRefusalText(closed.why, false, t) : t('editFailed')}</T>
        <Button kind="outline" label={t('toGame')} onPress={leave} />
      </Tile>
    </View>
  ) : (
    <>
      <View style={s.strip}>
        <View style={s.segments} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {([1, 2, 3] as const).map(n => <View key={n} style={[s.segment, n <= step && s.segmentOn]} />)}
        </View>
        <Text style={s.stepTitle} accessibilityRole="header">{t('stepLabel', { n: step, title: t(STEP_TITLE[step]) })}</Text>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={s.steps} keyboardShouldPersistTaps="handled">
          {/* While the game is being saved, what it is saved from is not changed. */}
          <View style={[s.stepBody, busy && { opacity: 0.6, pointerEvents: 'none' }]}>
            {step === 1 ? (
              <EditWhere
                game={shown.game} draft={shown.draft} lang={lang} code={ownCode(shown.game, member)} trouble={trouble}
                onCourse={name => change(d => pickCourse(d, name, shown.game))} onOpen={setPicker}
                onDelete={canDeleteGame(shown.game, member, now) ? () => setDeleting({ at: 'ask' }) : undefined}
              />
            ) : step === 2 ? (
              <EditFormat
                game={shown.game} draft={shown.draft} verdict={allowed} viewer={member} circles={circles}
                onSize={n => change(d => pickSize(d, n, shown.game))} onStrokeMode={mode => change(d => pickStrokeMode(d, mode))}
                onVisibility={key => change(d => ({ ...d, visibility: key }))} onOpen={setPicker}
              />
            ) : (
              <EditReview
                game={shown.game} draft={shown.draft} verdict={allowed} refusal={refusal} viewer={member} circles={circles} lang={lang}
                onEdit={show} onOpen={setPicker}
                onCourseNumber={(field, text) => change(d => typeCourse(d, field, text))}
                onDescription={text => change(d => ({ ...d, description: text }))}
              />
            )}
          </View>
        </ScrollView>

        <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
          {trouble && step !== 1 ? <Trouble text={trouble} /> : null}
          {slow && busy ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
          <View style={s.buttons}>
            {step > 1 ? <SideButton label={t('back')} onPress={back} disabled={busy} /> : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {step < 3
                ? <MainButton label={t('svContinue')} onPress={next} />
                : <MainButton label={t(busy ? 'savingGame' : 'save')} onPress={() => save(false)} busy={busy} disabled={!!allowed && allowed.nothing} />}
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the wizard only where the arrow would: on the first step, with nothing under way. */}
      <Stack.Screen options={{ gestureEnabled: !busy && !deleting && !deleted && (!wizard || step === 1) }} />
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back} accessibilityState={{ disabled: busy && !slow }}>
            <BackIcon color={color.white} />
          </IconButton>
          <Text style={s.title} numberOfLines={1} accessibilityRole="header">{t('editGameTitle')}</Text>
          {wizard && !deleted ? <Text style={s.count}>{`${step} / 3`}</Text> : null}
        </View>
      </View>
      {body}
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
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  wait: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  waitText: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
});
