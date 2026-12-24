// The pieces the coaching page (16 · Дасгалжуулагч) is drawn from, sized as
// the design canvas draws them: a lesson with what can be done about it, a
// program's row with its small picture, a coach's row with the next open
// time.
//
// On a phone too narrow for a row's words nothing that is a fact is cut
// short: a line of facts goes on to a next line between two of them, a
// price that is a sentence goes on as a sentence does, and the next open
// time goes under its first words, whole. Only a name, a program's title
// and a coach's place end in «…», and only past their second line.
import { useState } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinkWord, Trouble } from '../create/parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronRightIcon, CoachIcon } from '../ui/icons';
import { DotLine, spaceOf } from '../ui/kit';
import type { Act, CoachRow, LessonRow, ProgramRow } from './coaching-model';

/** A coach's initials in the square their rows open with. */
function Square({ text }: { text: string }) {
  return <View style={s.square}><Text style={s.squareText}>{text}</Text></View>;
}

/**
 * One of the buttons under a lesson. `busy`: what it asked for is on its
 * way — it turns, says so (the caller gives it the words) and cannot be
 * pressed again. `off`: another change is on its way, and until that is
 * done this one is not to be pressed. Words too long for the button take a
 * second line before they are cut short. A coach's own desk draws its
 * buttons with it too (desk-parts.tsx).
 */
export function LessonButton({ label, tone = 'plain', busy = false, off = false, hint, onPress }: {
  label: string; tone?: 'plain' | 'navy'; busy?: boolean; off?: boolean; hint?: string; onPress: () => void;
}) {
  const ink = tone === 'navy' ? color.navyInk : color.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityHint={hint} onPress={onPress}
      {...(busy ? { disabled: true, accessibilityState: { disabled: true, busy: true } } : off ? { disabled: true, accessibilityState: { disabled: true } } : null)}
      style={({ pressed }) => [s.button, tone === 'navy' && s.buttonNavy, off && !busy && { opacity: 0.5 }, pressed && { opacity: 0.6 }]}
    >
      {busy ? <ActivityIndicator color={ink} /> : null}
      <Text style={[s.buttonText, tone === 'navy' && s.buttonTextNavy, busy && { flexShrink: 1 }]} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

/**
 * A lesson to come: with whom, how long and for how much, when — and under
 * it what the member can do about it. One that stands can be moved (the
 * step of its own, 16b) or, where a request to move it waits, that request
 * taken back; and cancelled, until it is too late —
 * from then on the line says so, with the coach's number where there is
 * one. One whose time the coach withdrew can only be taken off the list.
 *
 * `busy` is the change of this lesson's that is on its way; `off`, that some
 * change is, this lesson's or another's. Each press is handed the lesson it
 * was made on.
 */
export function LessonCard({ row, first, busy, off, slow, trouble, onMove, onUnask, onCancel, onDrop, onCall }: {
  row: LessonRow; first: boolean; busy: Act | null; off: boolean; slow: boolean; trouble: string | null;
  onMove: (row: LessonRow) => void; onUnask: (row: LessonRow) => void; onCancel: (row: LessonRow) => void;
  onDrop: (row: LessonRow) => void; onCall: (row: LessonRow) => void;
}) {
  const tooLate = !row.gone && !row.mayCancel;
  return (
    <View style={[s.lesson, !first && s.lessonRule]}>
      {/* Read out as the one line it is. */}
      <View style={s.lessonHead} accessible accessibilityLabel={row.said}>
        <Square text={row.initials} />
        <View style={s.words}>
          <Text style={s.name} numberOfLines={2}>{row.coach}</Text>
          <DotLine line={row.facts} style={s.sub} quiet />
        </View>
        <View style={s.when}>
          <Text style={s.time}>{row.time}</Text>
          <Text style={s.day}>{row.day}</Text>
        </View>
      </View>
      {row.gone ? (
        <>
          <Text style={s.hint}>{t('coGone')}</Text>
          <View style={s.buttons}>
            <LessonButton label={t(busy === 'drop' ? 'coRemoving' : 'coRemove')} busy={busy === 'drop'} off={off} onPress={() => onDrop(row)} />
          </View>
        </>
      ) : (
        <>
          {row.pending ? <Text style={s.hint}>{row.pending}</Text> : null}
          <View style={s.buttons}>
            {row.pending
              ? <LessonButton label={t(busy === 'unask' ? 'coUnasking' : 'coMoveUnask')} busy={busy === 'unask'} off={off} onPress={() => onUnask(row)} />
              : <LessonButton tone="navy" label={t('coMove')} off={off} onPress={() => onMove(row)} />}
            {row.mayCancel
              ? <LessonButton label={t(busy === 'cancel' ? 'coCancelling' : 'coCancelLesson')} busy={busy === 'cancel'} off={off} onPress={() => onCancel(row)} />
              : null}
          </View>
          {tooLate ? (
            <View>
              <Text style={s.hint}>{t('coTooLate')}</Text>
              {row.phone ? <View style={s.call}><LinkWord label={t('coCall', { n: row.phone })} size={13} onPress={() => onCall(row)} /></View> : null}
            </View>
          ) : null}
        </>
      )}
      {/* A cancel pressed in the lesson's last minute is told it came too late; once the lesson's own line says so, it is not said twice. */}
      {trouble && !(tooLate && trouble === t('coTooLate')) ? <Trouble text={trouble} /> : null}
      {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
    </View>
  );
}

/**
 * The small picture a program's row opens with. It says nothing the title
 * does not, so a screen reader passes it by. With none, or one that does
 * not load, the box carries the mark of coaching.
 */
export function Thumb({ uri }: { uri: string | null }) {
  // The picture that failed, not a yes or no: a new picture for the same program is tried again.
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View style={s.thumb} aria-hidden>
      {uri && failed !== uri
        ? <Image source={{ uri }} style={s.thumbImage} resizeMode="cover" onError={() => setFailed(uri)} />
        : <CoachIcon size={22} color={color.dash} />}
    </View>
  );
}

/** A program: its picture, its title, whose it is and for whom, and what it costs. `hint` says where the row leads. */
export function ProgramLine({ row, hint, onPress }: { row: ProgramRow; hint?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link" accessibilityLabel={row.said} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [s.line, pressed && { opacity: 0.6 }]}
    >
      <Thumb uri={row.thumb} />
      <View style={s.lineWords}>
        <Text style={s.name} numberOfLines={2}>{row.title}</Text>
        {row.sub ? <DotLine line={row.sub} style={s.sub} quiet /> : null}
        <Text style={s.price}>{row.price}</Text>
      </View>
      <ChevronRightIcon color={color.muted} />
    </Pressable>
  );
}

/**
 * A coach: who, where they teach, what a lesson costs, and the next open
 * time — with how many more there are after it, on a small grey label that
 * stays beside the time it adds to.
 */
export function CoachLine({ row, hint, onPress }: { row: CoachRow; hint?: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link" accessibilityLabel={row.said} accessibilityHint={hint} onPress={onPress}
      style={({ pressed }) => [s.line, pressed && { opacity: 0.6 }]}
    >
      <Square text={row.initials} />
      <View style={s.words}>
        <Text style={s.name} numberOfLines={2}>{row.name}</Text>
        {row.place ? <Text style={s.sub} numberOfLines={2}>{row.place}</Text> : null}
        <DotLine line={row.prices} style={s.sub} quiet />
        {row.nextParts ? (
          <View style={[s.next, nextGap]}>
            <Text style={[s.price, s.nextPart]}>{row.nextParts[0]}</Text>
            <View style={s.nextTime}>
              <Text style={[s.price, s.nextPart]}>{row.nextParts[1]}</Text>
              {row.more ? <View style={s.more}><Text style={s.moreText}>{row.more}</Text></View> : null}
            </View>
          </View>
        ) : <Text style={s.sub}>{row.next}</Text>}
      </View>
      <ChevronRightIcon color={color.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  square: { width: 40, height: 40, borderRadius: 4, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  squareText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },
  words: { flex: 1, minWidth: 0, gap: 1 },
  name: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  price: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink, fontVariant: ['tabular-nums'] },

  lesson: { gap: 10 },
  // Between two lessons: a line, and as much room over it as under it.
  lessonRule: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12, marginTop: 2 },
  lessonHead: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 10 },
  when: { alignItems: 'flex-end' },
  time: { fontFamily: font.display, fontSize: 22, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  day: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  hint: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  buttons: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  button: {
    flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, minHeight: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field,
    backgroundColor: color.tile, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
  },
  buttonNavy: { borderColor: color.navyInk },
  buttonText: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 17, color: color.ink, textAlign: 'center' },
  buttonTextNavy: { fontFamily: font.textBold, color: color.navyInk },
  // The link's own 44 px to press begin at the line's left edge, as its words do.
  call: { alignSelf: 'flex-start', marginLeft: -8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },

  line: { minHeight: 72, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  lineWords: { flex: 1, minWidth: 0 },
  thumb: { width: 56, height: 56, borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  thumbImage: { width: '100%', height: '100%' },
  // The next open time: its first words, and its time with the label of how many more — on one line, or the time under the words.
  next: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  nextTime: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, maxWidth: '100%' },
  nextPart: { flexShrink: 1, maxWidth: '100%' },
  more: { borderRadius: radius.tag, backgroundColor: color.cell, paddingHorizontal: 5, paddingVertical: 1 },
  moreText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, color: color.ink, fontVariant: ['tabular-nums'] },
});

// Between the next open time's first words and its time: a space of the line's own size.
const nextGap = { columnGap: spaceOf(s.price) };
