// The pickers of making a game (05): the day, the club's tee sheet, a clock
// for a course that keeps no sheet in the app, the format, the course's tees,
// and the members to invite. Each is a panel over the wizard (ui/sheet); what
// each one lists is worked out in create/wizard-model. The last of them, the
// members, is also how a game's organiser chooses who to add to a flight and
// who else to invite, on the game's own page (04).
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CREATE_HOURS, invitableMembers, noSlotsWhy, teeSheet } from '@ubgolf/core/game-create';
import { loadTeeSheet, type TeeSlot } from '../data/booking';
import { loadDirectory, loadMembers, onFollows, type PublicMember } from '../data/members';
import { getLang, t } from '../i18n';
import { briefDay } from '../i18n/dates';
import { color, font, radius, touch } from '../theme/tokens';
import { BackIcon, CheckIcon, ChevronRightIcon, CloseIcon, SearchIcon } from '../ui/icons';
import { IconButton, Initials } from '../ui/kit';
import { Sheet } from '../ui/sheet';
import { Wheel } from '../ui/wheel';
import { Choice, Choices, Grid, LinkWord, MainButton, Named, SideButton } from './parts';
import {
  FORMAT_CHOICES, canTurn, clockChoices, courseWords, formatName, inviteLists, isSearch, monthGrid, monthShift, monthTitle, person,
  slotLine, slotParts, teeChoices, weekHeads, type Person, type TeeChoice,
} from './wizard-model';

// ---- The day ----

/** A month at a time, Monday first. A day gone by cannot be chosen; the calendar turns a year ahead. */
export function DateSheet({ date, today, onPick, onClose }: { date: string; today: string; onPick: (date: string) => void; onClose: () => void }) {
  const lang = getLang();
  const [at, setAt] = useState(() => {
    const [year, month] = (date < today ? today : date).split('-').map(Number);
    return { year, month: month - 1 };
  });
  const weeks = useMemo(() => monthGrid(at.year, at.month, { today, chosen: date }), [at, today, date]);
  const before = canTurn(at.year, at.month, -1, today);
  const after = canTurn(at.year, at.month, 1, today);
  return (
    <Sheet title={t('date')} onClose={onClose}>
      <View style={s.monthRow}>
        <IconButton label={t('prevMonth')} disabled={!before} accessibilityState={{ disabled: !before }} onPress={() => setAt(a => monthShift(a.year, a.month, -1))}>
          <BackIcon color={before ? color.ink : color.field} />
        </IconButton>
        <Text style={s.month} accessibilityRole="header" accessibilityLiveRegion="polite">{monthTitle(at.year, at.month, t)}</Text>
        <IconButton label={t('nextMonth')} disabled={!after} accessibilityState={{ disabled: !after }} onPress={() => setAt(a => monthShift(a.year, a.month, 1))}>
          <ChevronRightIcon size={22} color={after ? color.ink : color.field} />
        </IconButton>
      </View>
      <View>
        <View style={s.week} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {weekHeads(lang).map(head => <Text key={head} style={s.weekHead}>{head}</Text>)}
        </View>
        {weeks.map((week, w) => (
          <View key={w} style={s.week}>
            {week.map((cell, i) => (cell ? (
              <Pressable
                key={cell.date} accessibilityRole="button" accessibilityLabel={briefDay(cell.date, lang)}
                accessibilityState={{ selected: cell.chosen, disabled: cell.off }} disabled={cell.off} onPress={() => onPick(cell.date)}
                style={({ pressed }) => [s.day, cell.today && s.dayToday, cell.chosen && s.dayOn, pressed && { opacity: 0.7 }]}
              >
                <Text style={[s.dayText, cell.off && { color: color.field }, cell.chosen && { color: color.white }]}>{cell.day}</Text>
              </Pressable>
            ) : <View key={`gap-${i}`} style={s.day} />))}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

// ---- The club's tee sheet ----

/**
 * The free tee times of the day, for the round chosen: each with its tee,
 * its price and the seats it has left. The organiser books one seat, their
 * own. When the day has none to give — or the sheet cannot be read — the
 * game can still be made with no booking (`onSkip`).
 */
export function TeeTimeSheet({ date, holes, picked, onPick, onSkip, onClose }: {
  date: string; holes: 18 | 9; picked: TeeSlot | null; onPick: (slot: TeeSlot) => void; onSkip: () => void; onClose: () => void;
}) {
  const lang = getLang();
  const [attempt, setAttempt] = useState(0);
  const key = `${date}|${holes}|${attempt}`;
  // What was read, and for which day and round: an answer for another is not shown.
  const [read, setRead] = useState<{ of: string; times: TeeSlot[] | null } | null>(null);
  useEffect(() => {
    let alive = true;
    loadTeeSheet(date, holes).then(
      (times) => { if (alive) setRead({ of: key, times }); },
      () => { if (alive) setRead({ of: key, times: null }); },
    );
    return () => { alive = false; };
  }, [date, holes, key]);

  const answer = read && read.of === key ? read : null;
  const sheet = useMemo(() => (answer?.times ? teeSheet(answer.times) : null), [answer]);
  const hint = `${briefDay(date, lang)} · ${t(holes === 18 ? 'holes18' : 'holes9')}\n${t('bookOwnSeatHint')}`;
  const part = (title: string, rows: { time: string; tees: TeeSlot[] }[]) => (rows.length ? (
    <Named label={title}>
      <Grid label={title} per={2}>
        {rows.flatMap(row => row.tees).map(slot => (
          <SlotChip key={String(slot.slotId)} slot={slot} on={!!picked && String(picked.slotId) === String(slot.slotId)} onPress={() => onPick(slot)} />
        ))}
      </Grid>
    </Named>
  ) : null);

  return (
    <Sheet title={t('timeTeeTime')} hint={hint} onClose={onClose}>
      {!answer ? (
        <View style={s.waiting}><ActivityIndicator color={color.navyInk} /><Text style={s.muted}>{t('loading')}</Text></View>
      ) : !sheet ? (
        <View style={s.empty}>
          <Text style={s.emptyText} accessibilityRole="alert">{t('teeSheetFailed')}</Text>
          <SideButton wide label={t('tryAgain')} onPress={() => setAttempt(a => a + 1)} />
          <LinkWord label={t('bookNoSlotSkip')} size={13} onPress={onSkip} />
        </View>
      ) : sheet.count === 0 ? (
        <View style={s.empty}>
          <Text style={s.emptyText}>
            {t(({ tooSoon: 'slotsTooSoon', holesRestricted: 'slotsHolesRestricted', none: 'bookNoSlots' } as const)[noSlotsWhy(answer.times)])}
          </Text>
          <LinkWord label={t('bookNoSlotSkip')} size={13} onPress={onSkip} />
        </View>
      ) : (
        <>
          {part(t('bookAM'), sheet.am)}
          {part(t('bookPM'), sheet.pm)}
        </>
      )}
    </Sheet>
  );
}

function SlotChip({ slot, on, onPress }: { slot: TeeSlot; on: boolean; onPress: () => void }) {
  const { tee, price, seats } = slotParts(slot, t);
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${slot.time} · ${slotLine(slot, t)}`} onPress={onPress}
      style={({ pressed }) => [s.slot, on && s.slotOn, pressed && { opacity: 0.75 }]}
    >
      <Text style={[s.slotTime, on && { color: color.white }]}>{slot.time}</Text>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[s.slotTee, on && { color: color.white }]} numberOfLines={1}>{seats ? `${tee} · ${seats}` : tee}</Text>
        {price ? <Text style={[s.slotSub, on && { color: color.onNavyMuted }]} numberOfLines={1}>{price}</Text> : null}
      </View>
    </Pressable>
  );
}

// ---- A start time off the clock ----

/** Every minute of the hour, 00 to 59 (the owner's word of 2026-12-21: any minute, not only the tens). */
const EVERY_MINUTE = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

/**
 * For a game no tee time is booked for: the hour, and the minute in tens.
 * `own` is for a game that has a time already (the edit mode): an hour or a
 * minute of its that the lists do not have — «10:08» off the club's sheet —
 * is offered too, so opening the clock and closing it changes nothing (V1's
 * edit form does the same).
 *
 * `among` is for a clock that is not a game's (a lesson asked for at
 * another time, 16b): the hours it offers, in rows of `per`. With no time
 * yet (`time` ''), it opens on the third of its hours, as a game's does.
 */
export function ClockSheet({ time, hint, own = false, among = CREATE_HOURS, per = 5, onPick, onClose }: {
  time: string; hint?: string; own?: boolean; among?: string[]; per?: number; onPick: (time: string) => void; onClose: () => void;
}) {
  const [h0, m0] = time.split(':');
  const hours = clockChoices(among, own ? h0 : undefined, 23);
  const minutes = EVERY_MINUTE;
  const [hour, setHour] = useState(hours.includes(h0) ? h0 : among[2]);
  const [minute, setMinute] = useState(minutes.includes(m0) ? m0 : minutes[0]);
  // The time as typed: «735», «0735» or «07:35». Taken once it is a whole time the wheels have.
  const [typed, setTyped] = useState('');
  const [typedWrong, setTypedWrong] = useState(false);
  const pickHour = (h: string) => { setHour(h); setTyped(''); setTypedWrong(false); };
  const pickMinute = (m: string) => { setMinute(m); setTyped(''); setTypedWrong(false); };
  const type = (text: string) => {
    const digits = text.replace(/\D/g, '').slice(0, 4);
    setTyped(digits.length > 2 ? `${digits.slice(0, digits.length - 2)}:${digits.slice(-2)}` : digits);
    if (digits.length < 3) { setTypedWrong(false); return; }
    const h = digits.slice(0, digits.length - 2).padStart(2, '0');
    const m = digits.slice(-2);
    const ok = hours.includes(h) && minutes.includes(m);
    setTypedWrong(!ok && digits.length === 4);
    if (ok) { setHour(h); setMinute(m); }
  };
  return (
    <Sheet
      title={t('time')} hint={hint} onClose={onClose}
      footer={<MainButton label={`${t('done')} · ${hour}:${minute}`} onPress={() => onPick(`${hour}:${minute}`)} />}
    >
      {/* The hour and the minute on two wheels, scrolled as a phone's own clock (the owner's word of 2026-12-21); or the time typed. */}
      <View style={s.wheels}>
        <Wheel items={hours} value={hour} label={t('hour')} onChange={pickHour} />
        <Text style={s.wheelColon} aria-hidden>:</Text>
        <Wheel items={minutes} value={minute} label={t('minute')} onChange={pickMinute} />
      </View>
      <View style={s.typedRow}>
        <Text style={s.typedLabel}>{t('timeTyped')}</Text>
        <TextInput
          style={s.typed} value={typed} onChangeText={type} keyboardType="number-pad" maxLength={5}
          placeholder="07:35" placeholderTextColor={color.muted} accessibilityLabel={t('timeTyped')} selectTextOnFocus
        />
      </View>
      {typedWrong ? <Text style={s.typedWrong}>{t('timeTypedWrong')}</Text> : null}
    </Sheet>
  );
}

// ---- The format ----

/** `hint` is the line under the list: how each format is scored, unless the caller has something else to say. */
export function FormatSheet({ format, hint, onPick, onClose }: { format: string; hint?: string; onPick: (format: string) => void; onClose: () => void }) {
  return (
    <Sheet title={t('gameFormat')} onClose={onClose}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('gameFormat')}>
        {FORMAT_CHOICES.map((f, i) => <PickRow key={f} title={formatName(f, t)} on={f === format} first={i === 0} onPress={() => onPick(f)} />)}
      </View>
      <Text style={s.muted}>{hint || t('gsFormatHint')}</Text>
    </Sheet>
  );
}

// ---- The course's tees ----

/**
 * A tee is named by its colour; whose rating it carries is said by the list
 * it stands in (docs/handicap-terms.md, rule 7). `null` is «no tee».
 */
export function CourseTeeSheet({ location, tee, onPick, onClose }: { location: string; tee: string | null; onPick: (key: string | null) => void; onClose: () => void }) {
  const { men, women } = teeChoices(location);
  const group = (list: TeeChoice[], whose: string, first: boolean) => {
    if (!list.length) return null;
    // The marks carry their symbol the first time the panel names them.
    const words = courseWords(first);
    const title = `${words.cr} / ${words.sr} · ${whose}`;
    return (
      <Named label={title}>
        <View accessibilityRole="radiogroup" accessibilityLabel={title}>
          {list.map((x, i) => <PickRow key={x.key} title={x.name} sub={x.numbers} on={x.key === tee} first={i === 0} onPress={() => onPick(x.key)} />)}
        </View>
      </Named>
    );
  };
  return (
    <Sheet title={t('tee')} hint={location} onClose={onClose}>
      {group(men, t('ratingForMen'), true)}
      {group(women, t('ratingForWomen'), men.length === 0)}
      <PickRow title={t('teeNone')} on={!tee} first onPress={() => onPick(null)} />
    </Sheet>
  );
}

/** One of a list, ticked when chosen. */
function PickRow({ title, sub, on, first = false, onPress }: { title: string; sub?: string; on: boolean; first?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={sub ? `${title}, ${sub}` : title} onPress={onPress}
      style={({ pressed }) => [s.row, !first && s.rowLine, pressed && { opacity: 0.7 }]}
    >
      <Text style={[s.rowTitle, { flex: 1 }, on && { fontFamily: font.textBold }]} numberOfLines={1}>{title}</Text>
      {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      <View style={{ width: 20 }}>{on ? <CheckIcon size={20} color={color.navyInk} /> : null}</View>
    </Pressable>
  );
}

// ---- The members to invite ----

// More names than this answer to two letters; the member types a third.
const OTHERS_SHOWN = 50;

/**
 * Who to invite. The members the organiser follows are listed at once (a
 * few records, read by id). Anyone else is found by name: the public list is
 * read then, once, and not before. Nothing is changed until «Болсон».
 *
 * That is the wizard's use, and what the panel is with nothing more said.
 * On a game's page it also chooses a member for a flight and members to
 * invite to a game that is already made:
 *   `title`, `hint`  the panel's name, and a line under it
 *   `among`          who can be chosen, of the members read (the wizard's
 *                    rule when not given: everyone but the organiser, a
 *                    member on hold and the system's own record)
 *   `one`            one member is chosen, not several: choosing another
 *                    lets go of the first
 *   `must`           the button waits for a choice (the wizard's «Болсон»
 *                    with nobody chosen invites nobody, which is an answer)
 *   `doneLabel`      the button's words, given the names of the chosen
 */
export function PlayersSheet({ memberId, invitedIds, known, onDone, onClose, title, hint, among, one = false, must = false, most, doneLabel }: {
  memberId: string; invitedIds: string[]; known: Record<string, PublicMember>;
  onDone: (ids: string[], people: Record<string, PublicMember>) => void; onClose: () => void;
  title?: string; hint?: string; among?: (members: PublicMember[]) => PublicMember[];
  /** `most`: no more than this many can be ticked (a flight's free seats); a further tick does nothing. */
  one?: boolean; must?: boolean; most?: number; doneLabel?: (names: string[]) => string;
}) {
  const [chosen, setChosen] = useState<string[]>(invitedIds);
  const [text, setText] = useState('');
  const [follows, setFollows] = useState<Record<string, boolean> | null>(null);
  const [followed, setFollowed] = useState<{ of: string; list: PublicMember[] } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [directory, setDirectory] = useState<{ of: number; list: PublicMember[] | null } | null>(null);

  useEffect(() => onFollows(memberId, setFollows), [memberId]);
  const followKey = follows ? Object.keys(follows).filter(id => follows[id]).sort().join(',') : null;
  useEffect(() => {
    if (followKey === null) return;
    let alive = true;
    loadMembers(followKey ? followKey.split(',') : []).then((m) => { if (alive) setFollowed({ of: followKey, list: Object.values(m) }); });
    return () => { alive = false; };
  }, [followKey]);

  const searching = isSearch(text);
  useEffect(() => {
    if (!searching) return;
    let alive = true;
    loadDirectory().then(
      (list) => { if (alive) setDirectory({ of: attempt, list }); },
      () => { if (alive) setDirectory({ of: attempt, list: null }); },
    );
    return () => { alive = false; };
  }, [searching, attempt]);

  const allowed = useMemo(
    () => among || ((list: PublicMember[]) => invitableMembers(list, memberId) as PublicMember[]),
    [among, memberId],
  );
  const mine = useMemo(
    () => (followed && followed.of === followKey ? allowed(followed.list) : null),
    [followed, followKey, allowed],
  );
  const everyone = useMemo(
    () => (directory && directory.of === attempt && directory.list ? allowed(directory.list) : null),
    [directory, attempt, allowed],
  );
  const directoryFailed = !!directory && directory.of === attempt && directory.list === null;
  const lists = useMemo(() => inviteLists({ followed: mine || [], found: everyone || [], text }), [mine, everyone, text]);
  // Everyone whose name is at hand: the invited from before, the followed, and whoever a search has found.
  const people = useMemo(() => {
    const all: Record<string, PublicMember> = { ...known };
    for (const m of mine || []) all[m.id] = m;
    for (const m of everyone || []) all[m.id] = m;
    return all;
  }, [known, mine, everyone]);

  const toggle = (id: string) => setChosen(ids => (ids.includes(id) ? ids.filter(x => x !== id) : one ? [id] : most !== undefined && ids.length >= most ? ids : [...ids, id]));
  const done = () => onDone(chosen, Object.fromEntries(chosen.filter(id => people[id]).map(id => [id, people[id]])));
  const nobody = !lists.followed.length && !lists.others.length;
  const nameOf = (id: string) => (people[id] ? person(people[id]).name : '?');
  const doneWords = doneLabel
    ? doneLabel(chosen.map(nameOf))
    : chosen.length ? `${t('done')} · ${t('peopleN', { n: chosen.length })}` : t('done');

  return (
    <Sheet
      tall title={title || t('inviteSelectBtn')} hint={hint} onClose={onClose}
      top={(
        <View style={s.searchWrap}>
          <View style={s.search}>
            <SearchIcon color={color.muted} />
            <TextInput
              style={s.searchInput} value={text} onChangeText={setText} placeholder={t('searchByName')} placeholderTextColor={color.muted}
              accessibilityLabel={t('searchByName')} autoCorrect={false} autoCapitalize="none" returnKeyType="search"
            />
            {text ? <IconButton label={t('clear')} onPress={() => setText('')}><CloseIcon size={16} color={color.muted} /></IconButton> : null}
          </View>
        </View>
      )}
      footer={<MainButton label={doneWords} disabled={must && chosen.length === 0} onPress={done} />}
    >
      {/* One member chosen is named on the button; several are listed here, each with a way out. */}
      {!one && chosen.length > 0 && (
        <Named label={`${t('selectedGroup')} · ${chosen.length}`}>
          <View style={s.picked}>
            {chosen.map((id) => {
              const name = nameOf(id);
              return (
                <Pressable
                  key={id} accessibilityRole="button" accessibilityLabel={`${t('remove')}: ${name}`} hitSlop={4} onPress={() => toggle(id)}
                  style={({ pressed }) => [s.pickedChip, pressed && { opacity: 0.7 }]}
                >
                  <Text style={s.pickedName} numberOfLines={1}>{name}</Text>
                  <CloseIcon size={14} color={color.muted} />
                </Pressable>
              );
            })}
          </View>
        </Named>
      )}

      {mine === null ? (
        <View style={s.waiting}><ActivityIndicator color={color.navyInk} /><Text style={s.muted}>{t('loading')}</Text></View>
      ) : lists.followed.length > 0 ? (
        <Named label={t('followedGroup')}>
          <View accessibilityRole={one ? 'radiogroup' : undefined}>
            {lists.followed.map((p, i) => <PersonRow key={p.id} p={p} on={chosen.includes(p.id)} one={one} first={i === 0} onPress={() => toggle(p.id)} />)}
          </View>
        </Named>
      ) : null}

      {!searching ? (
        <Text style={s.muted}>{t('searchOthersHint')}</Text>
      ) : directoryFailed ? (
        <View style={s.empty}>
          <Text style={s.emptyText} accessibilityRole="alert">{t('membersFailed')}</Text>
          <SideButton wide label={t('tryAgain')} onPress={() => setAttempt(a => a + 1)} />
        </View>
      ) : everyone === null ? (
        <View style={s.waiting}><ActivityIndicator color={color.navyInk} /><Text style={s.muted}>{t('loading')}</Text></View>
      ) : lists.others.length > 0 ? (
        <Named label={t('othersGroup')}>
          <View accessibilityRole={one ? 'radiogroup' : undefined}>
            {lists.others.slice(0, OTHERS_SHOWN).map((p, i) => <PersonRow key={p.id} p={p} on={chosen.includes(p.id)} one={one} first={i === 0} onPress={() => toggle(p.id)} />)}
          </View>
          {lists.others.length > OTHERS_SHOWN ? <Text style={[s.muted, { paddingTop: 8 }]}>{t('searchRefine')}</Text> : null}
        </Named>
      ) : mine !== null && nobody ? (
        <Text style={s.muted}>{t('noUsersFound')}</Text>
      ) : null}
    </Sheet>
  );
}

/** A member to choose: a box to tick among several, a round one where only one is chosen. */
function PersonRow({ p, on, one = false, first, onPress }: { p: Person; on: boolean; one?: boolean; first: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole={one ? 'radio' : 'checkbox'} accessibilityState={{ checked: on }} accessibilityLabel={p.sub ? `${p.name}, ${p.sub}` : p.name} onPress={onPress}
      style={({ pressed }) => [s.row, { minHeight: 52 }, !first && s.rowLine, pressed && { opacity: 0.7 }]}
    >
      <Initials text={p.initials} tone={on ? 'navy' : 'plain'} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.rowTitle} numberOfLines={1}>{p.name}</Text>
        {p.sub ? <Text style={s.muted} numberOfLines={1}>{p.sub}</Text> : null}
      </View>
      <View style={[s.box, one && s.boxRound, on && s.boxOn]}>{on ? <CheckIcon size={16} color={color.white} /> : null}</View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 4 },
  wheelColon: { fontFamily: font.display, fontSize: 26, color: color.navyInk },
  typedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  typedLabel: { fontFamily: font.textMedium, fontSize: 13, color: color.muted },
  typed: {
    width: 96, height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile,
    textAlign: 'center', fontFamily: font.textSemi, fontSize: 17, color: color.ink, padding: 0,
  },
  typedWrong: { textAlign: 'center', fontFamily: font.text, fontSize: 12, color: color.red },
  muted: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  month: { fontFamily: font.textBold, fontSize: 15, lineHeight: 20, color: color.ink },
  week: { flexDirection: 'row' },
  weekHead: { flex: 1, textAlign: 'center', fontFamily: font.textSemi, fontSize: 12, lineHeight: 28, color: color.muted },
  day: { flex: 1, height: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.button, borderWidth: 1, borderColor: 'transparent' },
  dayToday: { borderColor: color.field },
  dayOn: { backgroundColor: color.navy, borderColor: color.navyInk },
  dayText: { fontFamily: font.textSemi, fontSize: 15, color: color.ink, fontVariant: ['tabular-nums'] },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56 },
  empty: { gap: 8, paddingVertical: 8, alignItems: 'stretch' },
  emptyText: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  slot: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: 52, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  slotOn: { backgroundColor: color.navy, borderColor: color.navyInk },
  slotTime: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  slotTee: { fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.ink },
  slotSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowLine: { borderTopWidth: 1, borderTopColor: color.line },
  rowTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  rowSub: { fontFamily: font.textMedium, fontSize: 13, color: color.muted, fontVariant: ['tabular-nums'] },
  searchWrap: { paddingHorizontal: 16, paddingBottom: 10 },
  search: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minWidth: 0, height: touch - 2, fontFamily: font.text, fontSize: 15, color: color.ink, padding: 0 },
  picked: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pickedChip: { minHeight: 36, maxWidth: '100%', borderRadius: radius.button, backgroundColor: color.cell, paddingLeft: 10, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickedName: { flexShrink: 1, fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  box: { width: 22, height: 22, borderRadius: 4, borderWidth: 1.5, borderColor: color.field, alignItems: 'center', justifyContent: 'center' },
  boxRound: { borderRadius: 11 },
  boxOn: { backgroundColor: color.navy, borderColor: color.navyInk },
});
