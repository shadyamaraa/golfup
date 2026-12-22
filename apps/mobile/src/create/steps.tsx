// The three steps of making a game (05), as the design canvas draws them:
// 1 · where and when, 2 · the format and who plays, 3 · everything read back,
// how the green fee is paid, and the tee and notes few games need. A step
// only draws the draft and says what the member did; the wizard screen
// (app/new-game) keeps the draft and opens the pickers. The last step's two
// blocks — what was chosen, read back, and the tee and notes — are drawn the
// same when a game is edited (edit/steps).
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { isBookableCourse } from '@ubgolf/core/game-create';
import type { PublicMember } from '../data/members';
import { t } from '../i18n';
import { briefDay, type Lang } from '../i18n/dates';
import { cardBox, color, font, radius, touch } from '../theme/tokens';
import { CalendarIcon, ChevronDownIcon, PlusIcon } from '../ui/icons';
import { Initials, Tile } from '../ui/kit';
import { Choice, Choices, LinkWord, Named, NoteBox, OptionRow, PickField, Trouble } from './parts';
import {
  COURSES, FORMAT_CHOICES, bookable, courseFeeLine, courseWords, feeLine, formatName, hasScoreMode, holesChip, holesOffered, invitedInitials,
  flightsOffered, review, scoreMode, sizesOffered, teeChoices, teeLabel, timeLabel, type Audience, type CourseFields, type Draft, type Holes,
  type ReviewRow,
} from './wizard-model';

export type Picker = 'date' | 'teeTime' | 'clock' | 'format' | 'tee' | 'players';
/** A tee time that went when the round changed: not sold for it, or its sheet could not be read. */
/** A tee time the draft lost. `taken`: pressed on the home's row and gone before the wizard read it (step 62). */
export type Lost = { time: string; unread: boolean; taken?: boolean };

const chevron = <ChevronDownIcon color={color.muted} />;

// ---- 1 · Хаана, хэзээ ----

export function StepWhere({ draft, lang, trouble, onCourse, onOpen, onClearSlot, onWantBooking }: {
  draft: Draft; lang: Lang; trouble: string | null;
  onCourse: (name: string) => void; onOpen: (picker: Picker) => void; onClearSlot: () => void; onWantBooking: () => void;
}) {
  // The club's own course has a tee sheet to pick from; any other start time is set on a clock.
  const fromSheet = bookable(draft) && !draft.noBooking;
  return (
    <>
      <Tile title={t('location')} style={s.tile}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('location')} style={{ gap: 6 }}>
          {COURSES.map(c => (
            <OptionRow
              key={c.name} title={c.name} sub={t(isBookableCourse(c.name) ? 'courseBookable' : 'courseNoSheet')}
              on={c.name === draft.location} onPress={() => onCourse(c.name)}
            />
          ))}
        </View>
        {courseFeeLine(draft.location, t) ? <Text style={s.small}>{courseFeeLine(draft.location, t)}</Text> : null}
      </Tile>

      <Tile title={t('dateTime')} style={s.tile}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Named label={t('date')} style={s.half}>
            <PickField label={t('date')} value={briefDay(draft.date, lang)} icon={<CalendarIcon color={color.muted} />} onPress={() => onOpen('date')} />
          </Named>
          <Named label={t(fromSheet ? 'timeTeeTime' : 'time')} style={s.half}>
            <PickField label={t(fromSheet ? 'timeTeeTime' : 'time')} value={timeLabel(draft, t)} icon={chevron} onPress={() => onOpen(fromSheet ? 'teeTime' : 'clock')} />
          </Named>
        </View>
        {draft.slot ? (
          <NoteBox title={feeLine(draft, t)} text={t('eachPaysOwnFee')} link={t('bookClearSlot')} onLink={onClearSlot} />
        ) : !bookable(draft) ? (
          <Text style={s.small}>{t('bookNoSheetHint')}</Text>
        ) : draft.noBooking ? (
          <NoteBox below text={t('bookNoSlotSkippedHint')} link={t('bookInApp')} onLink={onWantBooking} />
        ) : (
          <Text style={s.small}>{t('bookOwnSeatHint')}</Text>
        )}
        {trouble ? <Trouble text={trouble} /> : null}
      </Tile>
    </>
  );
}

// ---- 2 · Хэлбэр, тоглогчид ----

export function StepFormat({ draft, people, lost, onHoles, onSize, onFlights, onStrokeMode, onAudience, onOpen }: {
  draft: Draft; people: Record<string, PublicMember>; lost: Lost | null;
  onHoles: (holes: Holes) => void; onSize: (n: number) => void; onFlights: (n: number) => void; onStrokeMode: (mode: 'comp' | 'normal') => void;
  onAudience: (audience: Audience) => void; onOpen: (picker: Picker) => void;
}) {
  const rounds = holesOffered(draft);
  const sizes = sizesOffered(draft);
  const flights = flightsOffered(draft);
  // Two rounds and four sizes stand side by side, as drawn; with the late back nine or a larger flight each takes its own row.
  const beside = rounds.length <= 2 && sizes.length <= 4;
  const squares = invitedInitials(draft.invitedIds, people);
  return (
    <>
      <Tile title={t('gameFormatTitle')} style={s.tile}>
        <View style={beside ? { flexDirection: 'row', gap: 10 } : { gap: 10 }}>
          <Named label={t('numHoles')} style={beside ? { flex: 5 } : undefined}>
            <Choices label={t('numHoles')}>
              {rounds.map(h => <Choice key={h} label={holesChip(h, t, rounds)} on={draft.holes === h} onPress={() => onHoles(h)} />)}
            </Choices>
          </Named>
          <Named label={t('groupSize')} style={beside ? { flex: 6 } : undefined}>
            <Choices label={t('groupSize')}>
              {sizes.map(n => <Choice key={n} big label={String(n)} on={draft.groupSize === n} onPress={() => onSize(n)} />)}
            </Choices>
          </Named>
        </View>
        {/* How many flights: the organiser's on a course not booked through the app; the tee time's at the club (the owner's word of 2026-12-21). */}
        {flights.length > 1 ? (
          <Named label={t('flightCount')}>
            <Choices label={t('flightCount')}>
              {flights.map(n => <Choice key={n} label={String(n)} on={draft.flights === n} onPress={() => onFlights(n)} />)}
            </Choices>
            <Text style={s.flightNote}>{t('flightCountNote')}</Text>
          </Named>
        ) : (
          <Text style={s.flightNote}>{t('flightCountFixed')}</Text>
        )}
        {lost ? (
          <View accessibilityRole="alert" accessibilityLiveRegion="polite">
            <NoteBox
              below tone="ask" text={t(lost.taken ? 'homeSlotTaken' : lost.unread ? 'slotUnread' : 'slotGoneForHoles', { time: lost.time })}
              link={t('pickAgain')} onLink={() => onOpen('teeTime')}
            />
          </View>
        ) : null}
        <Named label={t('gameFormat')}>
          <PickField
            label={t('gameFormat')} value={formatName(draft.format, t)} note={t('formatsOf', { n: FORMAT_CHOICES.length })}
            icon={chevron} onPress={() => onOpen('format')}
          />
        </Named>
        {hasScoreMode(draft) ? (
          <Named label={t('gsMode')}>
            <Choices label={t('gsMode')}>
              <Choice label={t('gsModeNormal')} on={scoreMode(draft) === 'normal'} onPress={() => onStrokeMode('normal')} />
              <Choice label={t('gsModeNine')} on={scoreMode(draft) === 'comp'} onPress={() => onStrokeMode('comp')} />
            </Choices>
          </Named>
        ) : null}
      </Tile>

      <Tile title={t('whoPlays')} style={s.tile}>
        <Named label={t('gameVisibility')}>
          <View accessibilityRole="radiogroup" accessibilityLabel={t('gameVisibility')} style={{ gap: 6 }}>
            <OptionRow title={t('visPublic')} sub={t('visPublicSub')} on={draft.audience === 'public'} onPress={() => onAudience('public')} />
            <OptionRow title={t('visFollowers')} sub={t('visFollowersSub')} on={draft.audience === 'followers'} onPress={() => onAudience('followers')} />
            <OptionRow title={t('visPrivate')} sub={t('visPrivateSub')} on={draft.audience === 'private'} onPress={() => onAudience('private')} />
          </View>
        </Named>
        <Named label={t('invitePlayers')}>
          <View style={s.inviteRow}>
            <View style={s.invited}>
              {squares.slice(0, INITIALS_SHOWN).map((text, i) => <Initials key={draft.invitedIds[i]} text={text} />)}
              {squares.length > 0 ? <Text style={s.invitedCount}>{t('peopleN', { n: squares.length })}</Text> : null}
            </View>
            <Pressable accessibilityRole="button" onPress={() => onOpen('players')} style={({ pressed }) => [s.inviteBtn, pressed && { opacity: 0.75 }]}>
              <PlusIcon size={16} color={color.ink} />
              <Text style={s.inviteBtnText}>{t('inviteSelectBtn')}</Text>
            </Pressable>
          </View>
        </Named>
      </Tile>
    </>
  );
}
// The row has room for this many squares beside the count and the button.
const INITIALS_SHOWN = 4;

// ---- 3 · Шалгаад үүсгэх ----

export function StepReview({ draft, people, lang, locked, onEdit, onOpen, onCourseNumber, onDescription }: {
  draft: Draft; people: Record<string, PublicMember>; lang: Lang;
  /** A tee time is booked and the game is waiting to be saved again: nothing can be changed. */
  locked: boolean;
  onEdit: (step: 1 | 2) => void; onOpen: (picker: Picker) => void;
  onCourseNumber: (field: 'rating' | 'slope' | 'par', text: string) => void; onDescription: (text: string) => void;
}) {
  const read = review(draft, { members: people, t, lang });
  const groups = [
    { title: t('stepWhere'), step: 1 as const, rows: read.where },
    { title: t('gameFormatTitle'), step: 2 as const, rows: read.format },
    { title: t('whoPlays'), step: 2 as const, rows: read.who },
  ];
  const fee = feeLine(draft, t);
  return (
    <>
      <ReviewGroups groups={groups} locked={locked} onEdit={onEdit} />

      {draft.slot ? (
        // A tee time is booked with the game; the organiser's green fee is paid at the clubhouse until QPay is switched on.
        <Tile title={t('payment')} aside={fee ? <Text style={s.aside}>{fee}</Text> : undefined} style={s.tile}>
          <Choices label={t('payment')}>
            <Choice words label={t('payClubhouse')} on />
            <Choice words label={t('payQpay')} note={t('payComingSoon')} on={false} disabled />
          </Choices>
          <Text style={s.small}>{t('eachPaysOwnFee')}</Text>
        </Tile>
      ) : null}

      <MoreSettings draft={draft} onOpenTee={() => onOpen('tee')} onCourseNumber={onCourseNumber} onDescription={onDescription} />
    </>
  );
}

/** What was chosen, read back in groups. «Засах» beside a group goes to the step that sets it; `locked`, nothing can be changed. */
export function ReviewGroups({ groups, locked, onEdit }: {
  groups: { title: string; step: 1 | 2; rows: ReviewRow[] }[]; locked: boolean; onEdit: (step: 1 | 2) => void;
}) {
  return (
    <View style={s.review}>
      {groups.map((g, i) => (
        <View key={g.title} style={[s.group, i > 0 && s.groupLine]}>
          <Text style={s.groupTitle} accessibilityRole="header">{g.title}</Text>
          {g.rows.map(row => (
            <View key={row.label} style={s.row} accessible accessibilityLabel={`${row.label}: ${row.value}`}>
              <Text style={s.rowLabel}>{row.label}</Text>
              <Text style={s.rowValue}>{row.value}</Text>
            </View>
          ))}
          {/* 44 px to press, all of it inside the group: over the title's line and the space around it. */}
          {locked ? null : <View style={s.editAt}><LinkWord label={t('edit')} size={13} hint={g.title} onPress={() => onEdit(g.step)} /></View>}
        </View>
      ))}
    </View>
  );
}

/** What few games need: the tee off the course's card, the three numbers a rating is made of, and the notes. */
export function MoreSettings({ draft, onOpenTee, onCourseNumber, onDescription }: {
  draft: CourseFields & { description: string }; onOpenTee: () => void;
  onCourseNumber: (field: 'rating' | 'slope' | 'par', text: string) => void; onDescription: (text: string) => void;
}) {
  const tees = teeChoices(draft.location).count;
  // The marks carry their symbol where the screen first names them: over the fields.
  const marked = courseWords(true);
  const bare = courseWords(false);
  return (
    <Tile title={t('moreSettings')} aside={<Text style={s.aside}>{t('moreSettingsSub')}</Text>} style={s.more}>
      {tees > 0 ? (
        <Named label={t('courseInfoTee')}>
          <PickField label={t('tee')} value={teeLabel(draft, t)} note={t('teesOf', { n: tees })} icon={chevron} onPress={onOpenTee} />
        </Named>
      ) : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Named label={marked.cr} style={s.half}>
          <TextInput
            style={s.input} value={draft.rating} onChangeText={v => onCourseNumber('rating', v)} keyboardType="decimal-pad" maxLength={5}
            accessibilityLabel={marked.cr} selectTextOnFocus
          />
        </Named>
        <Named label={marked.sr} style={s.half}>
          <TextInput
            style={s.input} value={draft.slope} onChangeText={v => onCourseNumber('slope', v)} keyboardType="number-pad" maxLength={3}
            accessibilityLabel={marked.sr} selectTextOnFocus
          />
        </Named>
        <Named label={t('par')} style={s.half}>
          <TextInput
            style={s.input} value={draft.par} onChangeText={v => onCourseNumber('par', v)} keyboardType="number-pad" maxLength={2}
            accessibilityLabel={t('par')} selectTextOnFocus
          />
        </Named>
      </View>
      {/* A course off the app's list (a game V1 made, opened to be edited) has no card to choose a tee from. */}
      <Text style={s.small}>{t(tees > 0 ? 'courseHint' : 'courseHintNoTees', bare)}</Text>
      <Named label={t('description')}>
        <TextInput
          style={[s.input, s.notes]} value={draft.description} onChangeText={onDescription} multiline textAlignVertical="top"
          placeholder={t('descriptionPlaceholder')} placeholderTextColor={color.muted} accessibilityLabel={t('description')} maxLength={NOTES_MAX}
        />
      </Named>
    </Tile>
  );
}
// The notes are a line or two about the day; V1 sets no limit, a phone keyboard needs one.
const NOTES_MAX = 600;

const s = StyleSheet.create({
  tile: { gap: 10 },
  flightNote: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  more: { gap: 8, paddingVertical: 12 },
  half: { flex: 1, minWidth: 0 },
  small: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  aside: { flexShrink: 1, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted, textAlign: 'right' },
  inviteRow: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  invited: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 3, overflow: 'hidden' },
  invitedCount: { marginLeft: 5, fontFamily: font.textSemi, fontSize: 12, color: color.muted },
  inviteBtn: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  inviteBtnText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  review: { ...cardBox, paddingHorizontal: 16, paddingBottom: 12 },
  group: { paddingTop: 12, gap: 2 },
  groupLine: { borderTopWidth: 1, borderTopColor: color.line, marginTop: 8 },
  groupTitle: { fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink, marginBottom: 2, paddingRight: 64 },
  editAt: { position: 'absolute', top: 0, right: -8 },
  row: { flexDirection: 'row', gap: 8 },
  rowLabel: { width: 126, fontFamily: font.text, fontSize: 12, lineHeight: 18, color: color.muted },
  rowValue: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  input: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 0, fontFamily: font.text, fontSize: 15, color: color.ink },
  notes: { height: 64, paddingVertical: 10, lineHeight: 20 },
});
