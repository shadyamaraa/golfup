// The home's «Цаг захиалах» (01, step 62; the owner's word of 2026-12-20:
// "Home deer shuud booking"). The club's course: a day of the coming week,
// 18 or 9 holes, and the tee times still free that day in a row that slides
// under a finger. A time pressed opens the wizard (05) with the day, the
// round and that tee time filled in, on its second step; the wizard's last
// button books it, as it books any tee time.
//
// Reads only: the club's sheet, through the wizard's own reader
// (data/booking.ts: loadTeeSheet, asked once a minute at most for a day and
// a round), and only while the home is in front.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { loadTeeSheet, type TeeSlot } from '../data/booking';
import { COURSES, slotLine, slotParts } from '../create/wizard-model';
import { getLang, t } from '../i18n';
import { color, font, radius, space } from '../theme/tokens';
import { Button, Chip, Tile } from '../ui/kit';
import { bookDays, bookParams, emptyWhy, freeTimes, type BookParams } from './home-book';

const WHY = { tooSoon: 'slotsTooSoon', holesRestricted: 'slotsHolesRestricted', none: 'bookNoSlots', gone: 'homeBookGone' } as const;

export function HomeBook({ now, live, onPick }: { now: number; live: boolean; onPick: (p: BookParams) => void }) {
  const lang = getLang();
  const days = useMemo(() => bookDays(now, { today: t('today'), tomorrow: t('tomorrow') }, lang), [now, lang]);
  const [dayAt, setDayAt] = useState(0);
  const [holes, setHoles] = useState<18 | 9>(18);
  const [attempt, setAttempt] = useState(0);
  const date = days[Math.min(dayAt, days.length - 1)].date;
  const key = `${date}|${holes}|${attempt}`;
  // What was read, and for which day and round: an answer for another is not shown.
  const [read, setRead] = useState<{ of: string; times: TeeSlot[] | null } | null>(null);
  useEffect(() => {
    if (!live) return;
    let alive = true;
    loadTeeSheet(date, holes).then(
      (times) => { if (alive) setRead({ of: key, times }); },
      () => { if (alive) setRead({ of: key, times: null }); },
    );
    return () => { alive = false; };
  }, [date, holes, key, live]);

  const answer = read && read.of === key ? read : null;
  const free = useMemo(() => (answer?.times ? freeTimes(answer.times, date, now) : []), [answer, date, now]);

  return (
    <Tile title={t('homeBook')} aside={<Text style={s.course} numberOfLines={1}>{COURSES[0].name}</Text>}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={s.chips}>
        {days.map((d, i) => <Chip key={d.date} label={d.label} on={i === dayAt} onPress={() => setDayAt(i)} />)}
      </ScrollView>
      <View style={s.holes}>
        <Chip label={t('holes18')} on={holes === 18} onPress={() => setHoles(18)} />
        <Chip label={t('holes9')} on={holes === 9} onPress={() => setHoles(9)} />
      </View>
      {!answer ? (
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
    </Tile>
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
  course: { fontFamily: font.textSemi, fontSize: 13, color: color.muted, flexShrink: 1 },
  // A row that slides reaches the tile's edges, so a time half out of sight says there are more.
  bleed: { marginHorizontal: -space.padX },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: space.padX },
  holes: { flexDirection: 'row', gap: 8 },
  slot: { width: 112, minHeight: 76, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 10, paddingVertical: 8, gap: 2 },
  waiting: { backgroundColor: color.cell, borderColor: color.cell },
  time: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink, fontVariant: ['tabular-nums'] },
  tee: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink },
  price: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  note: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  trouble: { gap: 8, alignItems: 'flex-start' },
  hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
});
