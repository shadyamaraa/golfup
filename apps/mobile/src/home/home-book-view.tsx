// The home's «Слот захиалах» (01, step 62; the owner's word of 2026-12-20:
// "Home deer shuud booking"). The course first (step 72, the owner's word
// of the same day: "booking hiidegiig course ee songodog"), the club's own
// to begin with. The club's course: a day of the coming week,
// 18 or 9 holes, and the tee times still free that day in a row that slides
// under a finger. A time pressed opens the wizard (05) with the day, the
// round and that tee time filled in, on its second step; the wizard's last
// button books it, as it books any tee time. Another course is not booked
// through the app: its day and round are chosen here, and «Тоглолт үүсгэх»
// opens the wizard on the course, the day and the round, the time to be set
// there.
//
// Asked as three questions, one after the other (step 77, the owner's word
// of 2026-12-20: "where is your game", then "when's your game", asked
// apart, our own way and not another app's copy): «Хаана тоглох вэ?» — the
// courses, each saying whether its tee times are booked here; «Хэзээ тоглох
// вэ?» — 18 or 9 holes and a day; then the club's free tee times, or for
// another course «Тоглолт үүсгэх». A question answered folds to its answer
// and «Солих» opens it again. The course is kept while the app runs, so a
// member who has chosen it is asked from the day on.
//
// Reads only: the club's sheet, through the wizard's own reader
// (data/booking.ts: loadTeeSheet, asked once a minute at most for a day and
// a round), and only while the home is in front.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';
import { ARRIVE_MS, haptic } from '../ui/motion';
import { loadTeeSheet, type TeeSlot } from '../data/booking';
import { isBookableCourse } from '@ubgolf/core/game-create';
import { COURSES, slotLine, slotParts } from '../create/wizard-model';
import { getLang, t } from '../i18n';
import { color, font, space } from '../theme/tokens';
import { Button, Chip, Tile } from '../ui/kit';
import { bookDays, bookParams, courseParams, emptyWhy, freeTimes, type BookParams, type CourseParams } from './home-book';

const WHY = { tooSoon: 'slotsTooSoon', holesRestricted: 'slotsHolesRestricted', none: 'bookNoSlots', gone: 'homeBookGone' } as const;

// The course chosen is kept while the app runs: the home is drawn again on a new language.
const kept = { course: COURSES[0].name, chosen: false };
const keep = (course: string) => { kept.course = course; kept.chosen = true; };

type Step = 'where' | 'when' | 'time';

export function HomeBook({ now, live, onPick }: { now: number; live: boolean; onPick: (p: BookParams | CourseParams) => void }) {
  const lang = getLang();
  const days = useMemo(() => bookDays(now, { today: t('today'), tomorrow: t('tomorrow') }, lang), [now, lang]);
  const [dayAt, setDayAt] = useState(0);
  const [holes, setHoles] = useState<18 | 9>(18);
  const [attempt, setAttempt] = useState(0);
  const [course, setCourse] = useState(() => (COURSES.some(c => c.name === kept.course) ? kept.course : COURSES[0].name));
  const [step, setStep] = useState<Step>(() => (kept.chosen ? 'when' : 'where'));
  const go = (next: Step) => { haptic.select(); setStep(next); };
  const choose = (name: string) => { keep(name); setCourse(name); go('when'); };
  const pickDay = (i: number) => { setDayAt(i); go('time'); };
  const ours = isBookableCourse(course);
  const date = days[Math.min(dayAt, days.length - 1)].date;
  const key = `${date}|${holes}|${attempt}`;
  // What was read, and for which day and round: an answer for another is not shown.
  const [read, setRead] = useState<{ of: string; times: TeeSlot[] | null } | null>(null);
  useEffect(() => {
    if (!live || !ours || step !== 'time') return;
    let alive = true;
    loadTeeSheet(date, holes).then(
      (times) => { if (alive) setRead({ of: key, times }); },
      () => { if (alive) setRead({ of: key, times: null }); },
    );
    return () => { alive = false; };
  }, [date, holes, key, live, ours, step]);

  const answer = read && read.of === key ? read : null;
  const free = useMemo(() => (answer?.times ? freeTimes(answer.times, date, now) : []), [answer, date, now]);

  const day = days[Math.min(dayAt, days.length - 1)];
  const at = step === 'where' ? 0 : step === 'when' ? 1 : 2;

  return (
    <Tile title={t('homeBook')}>
      <Animated.View layout={LinearTransition.duration(ARRIVE_MS)} style={s.steps}>
        {/* 1 · Where */}
        <Question n={1} at={at} title={t('bookWhere')} answer={course} onChange={() => go('where')} />
        {step === 'where' && (
          <Animated.View entering={FadeIn.duration(ARRIVE_MS)} style={s.body}>
            {COURSES.map(c => {
              const app = isBookableCourse(c.name);
              const on = c.name === course;
              return (
                <Pressable key={c.name} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => choose(c.name)}
                  style={({ pressed }) => [s.course, on && s.courseOn, pressed && { opacity: 0.7 }]}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={s.courseName} numberOfLines={1}>{c.name}</Text>
                    {c.city ? <Text style={s.courseCity} numberOfLines={1}>{c.city}</Text> : null}
                  </View>
                  <Text style={[s.badge, app ? s.badgeApp : s.badgeOwn]} numberOfLines={1}>{t(app ? 'bookViaApp' : 'bookOwnTime')}</Text>
                </Pressable>
              );
            })}
          </Animated.View>
        )}
        {/* 2 · When */}
        <Question n={2} at={at} title={t('bookWhen')} answer={`${day.label} · ${t(holes === 18 ? 'holes18' : 'holes9')}`} onChange={() => go('when')} />
        {step === 'when' && (
          <Animated.View entering={FadeIn.duration(ARRIVE_MS)} style={s.body}>
            <View style={s.holes}>
              <Chip label={t('holes18')} on={holes === 18} onPress={() => setHoles(18)} />
              <Chip label={t('holes9')} on={holes === 9} onPress={() => setHoles(9)} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
              {days.map((d, i) => <Chip key={d.date} label={d.label} on={i === dayAt} onPress={() => pickDay(i)} />)}
            </ScrollView>
          </Animated.View>
        )}
        {/* 3 · The tee time (the club's), or the game with a time of the member's own */}
        <Question n={3} at={at} title={t(ours ? 'bookTime' : 'bookMake')} />
        {step === 'time' && (
          <Animated.View entering={FadeIn.duration(ARRIVE_MS)} style={s.body}>
            {!ours ? (
              <View style={s.trouble}>
                <Text style={s.note}>{t('bookOtherMake')}</Text>
                <Button label={t('createGame')} onPress={() => onPick(courseParams(course, date, holes))} />
              </View>
            ) : !answer ? (
              <View style={s.chips}>
                {[0, 1, 2].map(i => <View key={i} style={[s.slot, s.waiting]} accessibilityElementsHidden />)}
                <Text style={s.hidden} accessibilityLiveRegion="polite">{t('loading')}</Text>
              </View>
            ) : !answer.times ? (
              <View style={s.trouble}>
                <Text style={s.note} accessibilityRole="alert">{t('teeSheetFailed')}</Text>
                <Button kind="outline" label={t('tryAgain')} onPress={() => setAttempt(a => a + 1)} />
              </View>
            ) : free.length === 0 ? (
              <Text style={s.note}>{t(WHY[emptyWhy(answer.times)])}</Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
                {free.map(slot => <SlotCard key={String(slot.slotId)} slot={slot} onPress={() => onPick(bookParams(date, holes, slot))} />)}
              </ScrollView>
            )}
          </Animated.View>
        )}
      </Animated.View>
    </Tile>
  );
}

/**
 * One question's line: its number in a ring (navy once answered or asked
 * now), the question, and once answered the answer under it with «Солих».
 */
function Question({ n, at, title, answer, onChange }: { n: number; at: number; title: string; answer?: string; onChange?: () => void }) {
  const done = n - 1 < at;
  const now = n - 1 === at;
  return (
    <View style={s.q}>
      <View style={[s.qRing, done ? s.qRingDone : now ? s.qRingNow : s.qRingLater]}>
        <Text style={[s.qN, (done || now) && { color: color.white }]}>{n}</Text>
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.qTitle, !done && !now && { color: color.muted }, done && s.qTitleDone]} accessibilityRole="header" numberOfLines={1}>{title}</Text>
        {done && answer ? <Text style={s.qAnswer} numberOfLines={1}>{answer}</Text> : null}
      </View>
      {done && onChange ? <Button kind="link" label={t('bookChange')} onPress={onChange} /> : null}
    </View>
  );
}

function SlotCard({ slot, onPress }: { slot: TeeSlot; onPress: () => void }) {
  const { tee, price, seats } = slotParts(slot, t);
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t('homeBookSlot', { time: slot.time, line: slotLine(slot, t) })}
      onPress={onPress} style={({ pressed }) => [s.slot, pressed && { opacity: 0.7 }]}
    >
      <Text style={s.time}>{slot.time}</Text>
      <Text style={s.tee} numberOfLines={1}>{seats ? `${tee} · ${seats}` : tee}</Text>
      {price ? <Text style={s.price} numberOfLines={1}>{price}</Text> : null}
    </Pressable>
  );
}

const s = StyleSheet.create({
  // A row that slides reaches the tile's edges, so a time half out of sight says there are more.
  bleed: { marginHorizontal: -space.padX },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: space.padX },
  holes: { flexDirection: 'row', gap: 8 },
  slot: { width: 112, minHeight: 76, borderRadius: 12, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  waiting: { backgroundColor: color.cell, borderColor: color.cell },
  time: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink, fontVariant: ['tabular-nums'] },
  tee: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink },
  price: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  note: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  trouble: { gap: 8, alignItems: 'flex-start' },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  steps: { gap: 10 },
  body: { gap: 10, paddingLeft: 38 },
  q: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  qRing: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  qRingDone: { backgroundColor: color.navy },
  qRingNow: { backgroundColor: color.navy },
  qRingLater: { borderWidth: 1.5, borderColor: color.field },
  qN: { fontFamily: font.textBold, fontSize: 13, color: color.muted },
  qTitle: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20, color: color.ink },
  qTitleDone: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  qAnswer: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20, color: color.ink },
  course: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 12, paddingVertical: 8 },
  courseOn: { borderColor: color.navyInk, borderWidth: 2, paddingHorizontal: 11, paddingVertical: 7 },
  courseName: { fontFamily: font.textBold, fontSize: 14, lineHeight: 19, color: color.ink },
  courseCity: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  badge: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3, overflow: 'hidden' },
  badgeApp: { backgroundColor: color.navy, color: color.white },
  badgeOwn: { backgroundColor: color.cell, color: color.muted },
});
