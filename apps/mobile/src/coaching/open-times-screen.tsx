// 16d · Цаг нээх — the step a coach opens times with, over the whole phone
// with no bottom bar. Blocks, top to bottom: the day and its hours, how
// long a lesson is and the rest between two; lunch, which no lesson is
// opened across; for how many weeks the day is repeated, and on which
// weekdays; «Нээгдэх цаг», what a press would open, read back day by day;
// and, held at the bottom edge, how many times that is, «Болих» and «Цаг
// нээх». The design canvas does not draw this step: it is put together
// from the app's own pieces, as the other steps are.
//
// It is the first card of V1's desk (src/coaching-page.js, renderDesk) by
// the rules both follow (@ubgolf/core/coach-desk: openTimes). V1 fills the
// day in on the desk itself and says what was opened afterwards; here the
// step reads it back before the press, from the coach's times as they are.
//
// The press is REAL: every time it opens can be booked by any member from
// that moment on. Nothing is written before the press, a phone with no
// connection is told so and opens nothing, and a time that has begun or
// lies across one the coach already has is left out and counted. Once the
// times are opened the phone keeps the day's hours for the next opening
// (data/coach-form.ts), and the desk under the step says what was opened
// (desk-news.ts).
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choice, Choices, LinkWord, MainButton, Named, PickField, SideButton, Trouble } from '../create/parts';
import { ClockSheet, DateSheet } from '../create/sheets';
import { loadDayShape, saveDayShape } from '../data/coach-form';
import { open } from '../data/desk-changes';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { ListSheet } from '../food/food-sheets';
import { getLang, t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { CalendarIcon, ChevronDownIcon, ClockIcon } from '../ui/icons';
import { Button, DotLine, T, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { useSlow } from '../ui/use-slow';
import { COACHING_ROUTES } from './coaching-model';
import { deskNews } from './desk-news';
import { ASK_HOURS } from './move-model';
import {
  clearLunch, keptShape, openState, openTrouble, openedLine, shapeOf, startForm, toggleDay,
  type OpenForm, type OpenState, type OpenView,
} from './open-times-model';
import { useCoachReads } from './use-coach';

// Under this width «Цаг нээх» has no room beside «Болих»: the two buttons
// stand one over the other (the design is 390 wide).
const NARROW_UNDER = 350;
// Under this width the seven weekdays have no room for a finger each in one
// row — seven chips of 44 px, the gaps between them and the tile's own
// sides: they stand in two rows, four and three. (At 375, the width of many
// phones, a chip in one row is 43.9 px wide: a finger's width to the eye.)
const WEEK_IN_A_ROW_FROM = 375;
const WANTS = { coach: true } as const;
const READING: OpenState = { state: 'reading' };
/** Where lunch's two clocks open while no hour is given yet. */
const LUNCH_FROM = '12:00';
const LUNCH_TO = '13:00';

type Over = 'date' | 'from' | 'to' | 'lunchFrom' | 'lunchTo' | 'gap' | 'repeat';

/** A list in rows of `per`. */
function inRows<X>(list: X[], per: number): X[][] {
  return Array.from({ length: Math.ceil(list.length / per) }, (_, i) => list.slice(i * per, (i + 1) * per));
}

/** A weekday of a repeated day: marked or not, in two letters, and said whole. */
function DayChip({ label, said, on, onPress }: { label: string; said: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="checkbox" accessibilityLabel={said} accessibilityState={{ checked: on }} onPress={onPress}
      style={({ pressed }) => [s.chip, on && s.chipOn, pressed && { opacity: 0.75 }]}
    >
      <Text style={[s.chipText, on && { color: color.white }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export default function OpenTimesScreen() {
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const narrow = width < NARROW_UNDER;
  const daysARow = width < WEEK_IN_A_ROW_FROM ? 4 : 7;
  const lang = getLang();

  // What this phone kept of the day it opened last: asked once, and waited for before the form starts.
  const [kept, setKept] = useState<{ shape: unknown } | null>(null);
  useEffect(() => {
    let on = true;
    loadDayShape().then((shape) => { if (on) setKept({ shape }); });
    return () => { on = false; };
  }, []);
  const [form, setForm] = useState<OpenForm | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  const [busy, setBusy] = useState(false);
  // The step as it stood at the press: what is drawn while the times are on their way.
  const [pressed, setPressed] = useState<OpenView | null>(null);
  // A press was made that opened nothing: why is said as trouble from then on, until the day is changed.
  const [tried, setTried] = useState(false);
  const [trouble, setTrouble] = useState<string | null>(null);
  // Each press is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy, run);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const { read, failed, again, run: readRun, ahead, now } = useCoachReads({ memberId, coachId: memberId }, WANTS);
  // The form starts once the phone has said what it kept and the database
  // what time it is: «tomorrow» is told by the database's clock.
  if (form === null && kept && ahead !== null) setForm(startForm(kept.shape, now));

  const live = useMemo(
    () => (ahead === null || !form ? READING : openState(read, form, { memberId, now, lang, t })),
    [ahead, read, form, memberId, now, lang],
  );
  const step = live.state === 'step' ? live.view : null;
  // Times on their way keep the step as it stood at the press. The
  // database's client shows them as opened the moment they are sent, and
  // takes that back if the database refuses them: drawn from that, the step
  // would say that every one of them lies across a time already there.
  const view = busy && pressed ? pressed : failed ? null : step;
  const slowRead = useSlow(!failed && live.state === 'reading', readRun);

  /** Out of the step, to the desk it was opened from. */
  const close = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back(); else router.replace(COACHING_ROUTES.desk);
  };
  const back = () => {
    // Times on their way are opened whatever the coach does next. Once the
    // wait is long they may leave the step — which the button then calls
    // closing it, not «Болих»: nothing is taken back.
    if (!busy || slow) close();
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const choose = (next: OpenForm) => {
    setForm(next);
    setTried(false);
    setTrouble(null);
  };

  const submit = async () => {
    if (sending.current || !member || ahead === null || !step || !form) return;
    // A day that would open nothing is not sent: the line over the button says why, as trouble now.
    if (step.problem || !step.will) { setTried(true); return; }
    sending.current = true;
    let done = false;
    setTrouble(null);
    setTried(false);
    setRun(r => r + 1);
    setPressed(step);
    setBusy(true);
    try {
      const out = await open({ coach: read.coach, coachId: member.id, now: Date.now() + ahead, slots: read.slots, shape: shapeOf(form) });
      if (out.ok) {
        // The times are opened, whether the step is still there to say so or not: the phone keeps the day's hours.
        saveDayShape(keptShape(form));
        if (!alive.current) return;
        done = true;
        deskNews(openedLine(out, t));
        close();
      } else if (alive.current) {
        setTried(true);
        setTrouble(openTrouble(out.why, t));
      }
    } catch {
      // Nothing here is known to fail this way; if it does, the times are said not to have been opened.
      if (alive.current) setTrouble(openTrouble('refused', t));
    } finally {
      if (!done) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  if (!member) return null;

  const header = <TopBar title={t('coOpenTimes')} onBack={back} backOff={busy && !slow} />;

  if (!view || !form) {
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
            ) : live.state === 'none' ? <T kind="muted">{t('coNotCoachMe')}</T>
              : <T kind="muted">{t(slowRead ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      </View>
    );
  }

  const { will } = view;
  const closeOver = () => setOver(null);
  const pickClock = (part: 'from' | 'to' | 'lunchFrom' | 'lunchTo') => (time: string) => { choose({ ...form, [part]: time }); closeOver(); };
  const main = <MainButton label={t(busy ? 'coOpening' : 'coOpenBtn')} onPress={submit} busy={busy} />;
  const side = <SideButton quiet wide={narrow} label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />;
  const clock = <ClockIcon size={20} color={color.muted} />;
  const down = <ChevronDownIcon size={18} color={color.muted} />;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the step only where the arrow would. */}
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      {header}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
        {/* While the times are on their way, what they were made from is not changed. */}
        <View style={[{ gap: 8 }, busy && { opacity: 0.6, pointerEvents: 'none' }]}>
          <Tile style={s.section}>
            <Named label={t('coDate')}>
              <PickField
                label={t('coDate')} value={view.dateLabel ?? t('coPickDay')} icon={<CalendarIcon size={20} color={color.muted} />}
                onPress={() => setOver('date')}
              />
            </Named>
            <View style={s.two}>
              <Named label={t('coFrom')} style={s.half}>
                <PickField label={t('coFrom')} value={form.from} icon={clock} onPress={() => setOver('from')} />
              </Named>
              <Named label={t('coTo')} style={s.half}>
                <PickField label={t('coTo')} value={form.to} icon={clock} onPress={() => setOver('to')} />
              </Named>
            </View>
            <Named label={t('coLength')}>
              <Choices label={t('coLength')}>
                {view.lengths.map(c => <Choice key={c.value} label={c.label} on={c.on} onPress={() => choose({ ...form, minutes: c.value })} />)}
              </Choices>
            </Named>
            <Named label={t('coGap')}>
              <PickField label={t('coGap')} value={view.gapLabel} icon={down} onPress={() => setOver('gap')} />
            </Named>
          </Tile>

          <Tile style={s.section}>
            <View style={s.two}>
              <Named label={t('coLunchFrom')} style={s.half}>
                <PickField label={t('coLunchFrom')} value={view.lunchFrom ?? t('coPickTime')} icon={clock} onPress={() => setOver('lunchFrom')} />
              </Named>
              <Named label={t('coLunchTo')} style={s.half}>
                <PickField label={t('coLunchTo')} value={view.lunchTo ?? t('coPickTime')} icon={clock} onPress={() => setOver('lunchTo')} />
              </Named>
            </View>
            {view.lunch ? <View style={s.clear}><LinkWord label={t('coLunchClear')} size={13} onPress={() => choose(clearLunch(form))} /></View> : null}
            <Text style={s.hint}>{t('coGapHint')}</Text>
          </Tile>

          <Tile style={s.section}>
            <Named label={t('coRepeat')}>
              <PickField label={t('coRepeat')} value={view.repeatLabel} icon={down} onPress={() => setOver('repeat')} />
            </Named>
            {view.weekdays ? (
              <Named label={t('coWeekdays')}>
                <View style={{ gap: 6 }}>
                  {inRows(view.weekdays, daysARow).map((row, i) => (
                    <View key={i} style={s.days}>
                      {row.map(d => (
                        <DayChip key={d.value} label={d.label} said={d.said} on={d.on} onPress={() => choose(toggleDay(form, d.value))} />
                      ))}
                      {/* A row with fewer days: each chip as wide as those of the row above. */}
                      {Array.from({ length: daysARow - row.length }, (_, j) => <View key={`pad-${j}`} style={s.pad} />)}
                    </View>
                  ))}
                </View>
                <Text style={[s.hint, { paddingTop: 4 }]}>{t('coDaysHint')}</Text>
              </Named>
            ) : null}
          </Tile>
        </View>

        <Tile title={t('coWillTitle')} style={{ gap: 8 }}>
          {will ? (
            <View accessible accessibilityLabel={will.said} style={{ gap: 8 }}>
              <Text style={s.count}>{will.count}</Text>
              {will.skipped ? <T kind="muted">{will.skipped}</T> : null}
              {will.days.map(day => (
                <View key={day.day} style={{ gap: 2 }}>
                  <Text style={s.dayTitle}>{day.title}</Text>
                  <DotLine line={day.times} style={s.dayTimes} quiet />
                </View>
              ))}
              {will.more ? <T kind="muted">{will.more}</T> : null}
            </View>
          ) : <T kind="muted">{view.problem}</T>}
        </Tile>
      </ScrollView>

      <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
        {/* What the press will do, beside the button that does it — or why it would do nothing. */}
        {will ? (
          <Text style={s.will} accessibilityLiveRegion="polite">{[will.count, will.skipped].filter(Boolean).join(' ')}</Text>
        ) : view.problem && tried ? <Trouble text={view.problem} />
          : <Text style={s.will} accessibilityLiveRegion="polite">{view.problem}</Text>}
        {trouble && trouble !== view.problem ? <Trouble text={trouble} /> : null}
        {/* Times that were sent are opened, however long it takes: leaving the step then is not taking them back. */}
        {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t('coOpenStillSent')}`}</Text> : null}
        {narrow ? (
          <View style={{ gap: 8 }}>{main}{side}</View>
        ) : (
          <View style={s.buttons}>{side}<View style={{ flex: 1, minWidth: 0 }}>{main}</View></View>
        )}
      </View>

      <Overlay onClose={closeOver}>
        {over === 'date' ? (
          <DateSheet date={form.date} today={view.today} onPick={(date) => { choose({ ...form, date }); closeOver(); }} onClose={closeOver} />
        ) : over === 'from' ? (
          <ClockSheet time={form.from} hint={t('coFrom')} own among={ASK_HOURS} per={6} onPick={pickClock('from')} onClose={closeOver} />
        ) : over === 'to' ? (
          <ClockSheet time={form.to} hint={t('coTo')} own among={ASK_HOURS} per={6} onPick={pickClock('to')} onClose={closeOver} />
        ) : over === 'lunchFrom' ? (
          <ClockSheet
            time={form.lunchFrom || LUNCH_FROM} hint={t('coLunchFrom')} own among={ASK_HOURS} per={6}
            onPick={pickClock('lunchFrom')} onClose={closeOver}
          />
        ) : over === 'lunchTo' ? (
          <ClockSheet
            time={form.lunchTo || LUNCH_TO} hint={t('coLunchTo')} own among={ASK_HOURS} per={6}
            onPick={pickClock('lunchTo')} onClose={closeOver}
          />
        ) : over === 'gap' ? (
          <ListSheet
            title={t('coGap')} rows={view.gaps}
            onPick={(i) => {
              const row = view.gaps[i];
              if (row) choose({ ...form, gap: row.value });
              closeOver();
            }}
            onClose={closeOver}
          />
        ) : over === 'repeat' ? (
          <ListSheet
            title={t('coRepeat')} rows={view.repeats}
            onPick={(i) => {
              const row = view.repeats[i];
              if (row) choose({ ...form, weeks: row.value });
              closeOver();
            }}
            onClose={closeOver}
          />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: 10 },
  // Two fields side by side, level at their lower edge: a name that takes two lines does not push its field down alone.
  two: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  half: { flex: 1, minWidth: 0 },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  // The link's own 44 px to press begin at the tile's left edge, as its words do.
  clear: { alignSelf: 'flex-start', marginLeft: -8 },
  days: { flexDirection: 'row', gap: 6 },
  chip: {
    flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field,
    backgroundColor: color.tile, alignItems: 'center', justifyContent: 'center',
  },
  // A chip's own border is part of its width: the spacer has one too, unseen, or the rows would not line up.
  pad: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, borderWidth: 1, borderColor: 'transparent' },
  chipOn: { backgroundColor: color.navy, borderColor: color.navyInk },
  chipText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  count: { fontFamily: font.textBold, fontSize: 15, lineHeight: 21, color: color.ink, fontVariant: ['tabular-nums'] },
  dayTitle: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  dayTimes: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  will: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
