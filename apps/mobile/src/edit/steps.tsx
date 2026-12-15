// The three steps of editing a game (04, 05): the steps of making one
// (create/steps), opened on a game that is made. The design canvas does not
// draw the edit mode, so they keep the look of the wizard the organiser made
// the game in, with what an edit does not do taken out and said instead:
//
//   1 · where and when. No tee time is booked, moved or cancelled by an
//       edit: the time is set on a clock, and a booking the club holds is
//       named with what becomes of it. Deleting the game is here, at the
//       foot of the step.
//   2 · the format and who sees the game. The round is shown and not
//       changed; a new flight size says what it does to the flights; nobody
//       is invited here.
//   3 · what the save changes and who is told, the game read back, and the
//       tee and notes.
//
// A step only draws the draft and says what the organiser did; the screen
// (app/edit-game/[id]) keeps the draft, opens the pickers and saves.
import { StyleSheet, Text, View } from 'react-native';
import { Choice, Choices, Grid, Named, NoteBox, OptionRow, PickField, Trouble } from '../create/parts';
import { MoreSettings, ReviewGroups } from '../create/steps';
import { FORMAT_CHOICES, formatName, hasScoreMode, scoreMode } from '../create/wizard-model';
import type { Game } from '../data/games';
import { t } from '../i18n';
import { briefDay, type Lang } from '../i18n/dates';
import type { Circle } from '../play/list-model';
import { color, font, radius, touch } from '../theme/tokens';
import { CalendarIcon, ChevronDownIcon, LockIcon } from '../ui/icons';
import { Button, Tile } from '../ui/kit';
import {
  bookingNote, changeNotes, changeRows, coursesFor, deleteHint, resizeNotes, review, roundLabel, sizesFor, visibilityChoices,
  type Allowed, type EditDraft, type Visibility,
} from './edit-model';

export type EditPicker = 'date' | 'clock' | 'format' | 'tee';
type Viewer = { id: string; role?: string };

const chevron = <ChevronDownIcon color={color.muted} />;

// ---- 1 · Хаана, хэзээ ----

export function EditWhere({ game, draft, lang, code, trouble, onCourse, onOpen, onDelete }: {
  game: Game; draft: EditDraft; lang: Lang;
  /** The booking's code, which only the organiser is shown; '' for an admin, and for a game with none. */
  code: string;
  trouble: string | null;
  onCourse: (name: string) => void; onOpen: (picker: EditPicker) => void;
  /** Given when the member may delete the game: the last thing on the step. */
  onDelete?: () => void;
}) {
  const note = bookingNote(game, draft);
  return (
    <>
      <Tile title={t('location')} style={s.tile}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('location')} style={{ gap: 6 }}>
          {coursesFor(game).map(c => <OptionRow key={c.name} title={c.name} on={c.name === draft.location} onPress={() => onCourse(c.name)} />)}
        </View>
      </Tile>

      <Tile title={t('dateTime')} style={s.tile}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Named label={t('date')} style={s.half}>
            <PickField label={t('date')} value={briefDay(draft.date, lang)} icon={<CalendarIcon color={color.muted} />} onPress={() => onOpen('date')} />
          </Named>
          <Named label={t('time')} style={s.half}>
            <PickField label={t('time')} value={draft.time} icon={chevron} onPress={() => onOpen('clock')} />
          </Named>
        </View>
        {note === 'held' ? (
          // The club holds a tee time for this game. Whatever is changed here, the booking is as it was.
          <NoteBox tone="ask" title={code ? `${t('bookCode')}: ${code}` : null} text={t('editBookingKept')} />
        ) : (
          <Text style={s.small}>{t(note === 'unbooked' ? 'editNoBooking' : 'bookNoSheetHint')}</Text>
        )}
        {trouble ? <Trouble text={trouble} /> : null}
      </Tile>

      {onDelete ? (
        <Tile style={s.tile}>
          <Button kind="danger" label={t('deleteGame')} onPress={onDelete} />
          <Text style={s.small}>{deleteHint(game, t)}</Text>
        </Tile>
      ) : null}
    </>
  );
}

// ---- 2 · Хэлбэр, тоглогчид ----

export function EditFormat({ game, draft, verdict, viewer, circles, onSize, onStrokeMode, onVisibility, onOpen }: {
  game: Game; draft: EditDraft;
  /** The rule's word on the draft as it stands; null while it cannot be saved as it is. */
  verdict: Allowed | null;
  viewer: Viewer; circles: Circle[];
  onSize: (n: number) => void; onStrokeMode: (mode: 'comp' | 'normal') => void; onVisibility: (key: Visibility) => void;
  onOpen: (picker: EditPicker) => void;
}) {
  const round = roundLabel(game, t);
  const resize = verdict ? resizeNotes(game, verdict, t) : [];
  return (
    <>
      <Tile title={t('gameFormatTitle')} style={s.tile}>
        <Named label={t('numHoles')}>
          {/* Shown, not chosen: a field with nothing to press. */}
          <View style={s.fixed} accessible accessibilityLabel={`${t('numHoles')}: ${round}. ${t('holesFixed')}`}>
            <Text style={s.fixedText} numberOfLines={1}>{round}</Text>
            <LockIcon size={14} color={color.muted} />
          </View>
          <Text style={s.small} importantForAccessibility="no" accessibilityElementsHidden>{t('holesFixed')}</Text>
        </Named>
        <Named label={t('groupSize')}>
          <Grid label={t('groupSize')} per={4}>
            {sizesFor(game).map(n => <Choice key={n} big label={String(n)} on={draft.groupSize === n} onPress={() => onSize(n)} />)}
          </Grid>
        </Named>
        {resize.length > 0 ? (
          <View accessibilityLiveRegion="polite"><NoteBox text={resize.join(' ')} /></View>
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
            {visibilityChoices(game, { viewer, circles, t }).map(c => (
              <OptionRow key={c.key} title={c.title} sub={c.sub} on={draft.visibility === c.key} onPress={() => onVisibility(c.key)} />
            ))}
          </View>
        </Named>
        <Text style={s.small}>{t('inviteFromPage')}</Text>
      </Tile>
    </>
  );
}

// ---- 3 · Шалгаад хадгалах ----

export function EditReview({ game, draft, verdict, refusal, viewer, circles, lang, onEdit, onOpen, onCourseNumber, onDescription }: {
  game: Game; draft: EditDraft;
  /** The rule's word on the draft as it stands; null while it cannot be saved as it is — `refusal` says why. */
  verdict: Allowed | null; refusal: string | null;
  viewer: Viewer; circles: Circle[]; lang: Lang;
  onEdit: (step: 1 | 2) => void; onOpen: (picker: EditPicker) => void;
  onCourseNumber: (field: 'rating' | 'slope' | 'par', text: string) => void; onDescription: (text: string) => void;
}) {
  const read = review(game, draft, { circles, t, lang });
  const groups = [
    { title: t('stepWhere'), step: 1 as const, rows: read.where },
    { title: t('gameFormatTitle'), step: 2 as const, rows: read.format },
    { title: t('whoPlays'), step: 2 as const, rows: read.who },
  ];
  const rows = verdict ? changeRows(game, verdict, { circles, t, lang }) : [];
  const notes = verdict ? changeNotes(game, verdict, viewer, t) : [];
  return (
    <>
      {/* What pressing «Хадгалах» does, before the game is read back whole: said as the rule says it of the game as it stands. */}
      <Tile title={t('editChanges')} style={s.changes}>
        <View accessibilityLiveRegion="polite" style={{ gap: 8 }}>
          {!verdict ? (
            refusal ? <Trouble text={refusal} /> : null
          ) : rows.length === 0 ? (
            <Text style={s.nothing}>{t('editNothing')}</Text>
          ) : (
            <>
              <View style={{ gap: 4 }}>
                {rows.map(row => (
                  <View key={row.label} style={s.row} accessible accessibilityLabel={`${row.label}: ${row.value}`}>
                    <Text style={s.rowLabel}>{row.label}</Text>
                    <Text style={s.rowValue}>{row.value}</Text>
                  </View>
                ))}
              </View>
              {notes.length > 0 ? (
                <View style={s.notes}>
                  {notes.map(line => <Text key={line} style={s.small}>{line}</Text>)}
                </View>
              ) : null}
            </>
          )}
        </View>
      </Tile>

      <ReviewGroups groups={groups} locked={false} onEdit={onEdit} />

      <MoreSettings draft={draft} onOpenTee={() => onOpen('tee')} onCourseNumber={onCourseNumber} onDescription={onDescription} />
    </>
  );
}

const s = StyleSheet.create({
  tile: { gap: 10 },
  changes: { gap: 8, paddingVertical: 12 },
  half: { flex: 1, minWidth: 0 },
  small: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  fixed: { height: touch, borderRadius: radius.button, backgroundColor: color.cell, paddingLeft: 12, paddingRight: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fixedText: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 15, color: color.ink, fontVariant: ['tabular-nums'] },
  nothing: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  row: { flexDirection: 'row', gap: 8 },
  rowLabel: { width: 126, fontFamily: font.text, fontSize: 12, lineHeight: 18, color: color.muted },
  rowValue: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  notes: { gap: 2, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.line },
});
