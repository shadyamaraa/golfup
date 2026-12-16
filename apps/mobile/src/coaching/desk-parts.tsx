// The pieces a coach's own desk (16d · Миний хуваарь) is drawn from. The
// design canvas does not draw the desk, so they are put together in the
// coaching page's own language (coaching-parts.tsx): one of the coach's
// times with its hour at the row's start — a time nobody has booked, with
// the way to take it back; or a lesson, with who booked it, what they
// wrote, their number, the way to cancel it and, where one waits, the
// request to move it with its two answers — and a program, with what can be
// done about it and who asked to join it.
//
// On a phone too narrow for a row's words nothing that is a fact is cut
// short: a line of facts goes on to a next line between two of them, and
// what a member wrote is shown whole. Only a name and a program's title end
// in «…», and only past their second line.
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinkWord, Trouble } from '../create/parts';
import { t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { ChevronRightIcon, CloseIcon } from '../ui/icons';
import { DotLine, Tag } from '../ui/kit';
import { LessonButton, Thumb } from './coaching-parts';
import { DESK_KEYS, type AskedRow, type DeskAct, type LessonRow, type OpenRow, type ProgramBlock } from './desk-model';

/** The change on its way from the desk, if one is: which, and of which row (desk-model.ts: DESK_KEYS). */
export type Busy = { act: DeskAct; key: string } | null;
/** Why the last change was not made, and of which row. */
export type Told = { key: string; text: string } | null;

/**
 * The ✕ at a row's end that takes away what the row holds: 44 px to press,
 * around a square that looks like something to press. `busy`: what it
 * asked for is on its way — it turns and cannot be pressed again. `off`:
 * another change is on its way, and until that is done this one is not to
 * be pressed.
 */
function Cross({ label, busy, off, onPress }: { label: string; busy: boolean; off: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      {...(busy ? { disabled: true, accessibilityState: { disabled: true, busy: true } } : off ? { disabled: true, accessibilityState: { disabled: true } } : null)}
      style={({ pressed }) => [s.cross, off && !busy && { opacity: 0.5 }, pressed && { opacity: 0.6 }]}
    >
      <View style={s.crossBox}>
        {busy ? <ActivityIndicator size="small" color={color.ink} /> : <CloseIcon size={14} color={color.ink} />}
      </View>
    </Pressable>
  );
}

/**
 * «Цуцлах» at a lesson's end: no wider than its word needs, so that it
 * weighs no more than the lesson it stands under, and of one size whether
 * its change is on its way or not — while it is, the button turns in place
 * of its word, and says so to whoever cannot see it turn.
 */
function EndButton({ label, busyLabel, busy, off, onPress }: { label: string; busyLabel: string; busy: boolean; off: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={busy ? busyLabel : label} onPress={onPress}
      {...(busy ? { disabled: true, accessibilityState: { disabled: true, busy: true } } : off ? { disabled: true, accessibilityState: { disabled: true } } : null)}
      style={({ pressed }) => [s.end, off && !busy && { opacity: 0.5 }, pressed && { opacity: 0.6 }]}
    >
      {busy ? <ActivityIndicator size="small" color={color.ink} /> : <Text style={s.endText} numberOfLines={1}>{label}</Text>}
    </Pressable>
  );
}

/** A network that is slow, said under the row whose change waits on it. */
function Slow() {
  return <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text>;
}

/**
 * One of the coach's times that nobody has booked: its hour, how long it is
 * and what it costs, and at the row's end the ✕ that takes it back —
 * nothing is asked first, for nobody loses anything by it (V1).
 */
export function OpenLine({ row, first, busy, off, slow, trouble, onWithdraw }: {
  row: OpenRow; first: boolean; busy: boolean; off: boolean; slow: boolean; trouble: string | null; onWithdraw: (row: OpenRow) => void;
}) {
  return (
    <View style={[s.time, s.openTime, !first && s.rule]}>
      <View style={s.open}>
        {/* Read out as the one line it is. */}
        <View style={s.openWords} accessible accessibilityLabel={row.said}>
          <Text style={s.hour}>{row.time}</Text>
          <View style={s.words}><DotLine line={row.facts} style={s.openFacts} quiet /></View>
        </View>
        <Cross label={row.removeLabel} busy={busy} off={off} onPress={() => onWithdraw(row)} />
      </View>
      {trouble ? <Trouble text={trouble} /> : null}
      {slow ? <Slow /> : null}
    </View>
  );
}

/**
 * A lesson: its hour, who booked it, how long it is and what it costs and
 * what they wrote for the coach. Under those, on one line where both fit,
 * their number to call and «Цуцлах» — which asks first — and, where the
 * member asked to move the lesson, that request on yellow, as everything
 * that waits on somebody is, with its two answers.
 *
 * `busy` is the change of this lesson's that is on its way; `off`, that
 * some change is, this lesson's or another row's. Each press is handed the
 * lesson it was made on.
 */
export function LessonLine({ row, first, busy, off, slow, trouble, onCancel, onGrant, onDecline, onCall }: {
  row: LessonRow; first: boolean; busy: DeskAct | null; off: boolean; slow: boolean; trouble: string | null;
  onCancel: (row: LessonRow) => void; onGrant: (row: LessonRow) => void; onDecline: (row: LessonRow) => void; onCall: (phone: string) => void;
}) {
  const { ask, phone } = row;
  return (
    <View style={[s.time, s.lesson, !first && s.rule]}>
      {/* The hour is said with the lesson's own line, and not twice. */}
      <Text style={s.hour} aria-hidden>{row.time}</Text>
      <View style={s.column}>
        <View style={s.said} accessible accessibilityLabel={row.said}>
          <Text style={s.name} numberOfLines={2}>{row.name}</Text>
          <DotLine line={row.facts} style={s.sub} quiet />
          {row.note ? <Text style={s.note}>{`«${row.note}»`}</Text> : null}
        </View>
        {phone || row.mayCancel ? (
          <View style={s.ends}>
            {phone ? <View style={s.endCall}><LinkWord label={t('coCall', { n: phone })} size={13} onPress={() => onCall(phone)} /></View> : null}
            {row.mayCancel ? (
              <EndButton label={t('coCancelLesson')} busyLabel={t('coCancelling')} busy={busy === 'cancel'} off={off} onPress={() => onCancel(row)} />
            ) : null}
          </View>
        ) : null}
        {ask ? (
          <View style={s.ask}>
            <View style={s.said} accessible accessibilityLabel={ask.said}>
              <Text style={s.askTitle}>{t('coChAsk')}</Text>
              <DotLine line={ask.when} style={s.askWhen} quiet />
              {ask.note ? <Text style={s.note}>{`«${ask.note}»`}</Text> : null}
            </View>
            <View style={s.buttons}>
              <LessonButton
                tone="navy" label={t(busy === 'grant' ? 'coChApproving' : 'coChApprove')} busy={busy === 'grant'} off={off}
                onPress={() => onGrant(row)}
              />
              <LessonButton
                label={t(busy === 'decline' ? 'coChDeclining' : 'coChDecline')} busy={busy === 'decline'} off={off}
                onPress={() => onDecline(row)}
              />
            </View>
          </View>
        ) : null}
        {trouble ? <Trouble text={trouble} /> : null}
        {slow ? <Slow /> : null}
      </View>
    </View>
  );
}

/** A member who asked to join a program: who, what they asked for, what they wrote, their number — and the ✕ that takes the request off, which asks first. */
function AskedLine({ row, busy, off, slow, trouble, onDrop, onCall }: {
  row: AskedRow; busy: boolean; off: boolean; slow: boolean; trouble: string | null; onDrop: () => void; onCall: (phone: string) => void;
}) {
  const { phone } = row;
  return (
    <View style={[s.asked, s.rule]}>
      <View style={s.open}>
        <View style={[s.words, s.said]} accessible accessibilityLabel={row.said}>
          <Text style={s.name} numberOfLines={2}>{row.name}</Text>
          {row.facts ? <DotLine line={row.facts} style={s.sub} quiet /> : null}
          {row.note ? <Text style={s.note}>{`«${row.note}»`}</Text> : null}
        </View>
        <Cross label={row.dropLabel} busy={busy} off={off} onPress={onDrop} />
      </View>
      {phone ? <View style={s.call}><LinkWord label={t('coCall', { n: phone })} size={13} onPress={() => onCall(phone)} /></View> : null}
      {trouble ? <Trouble text={trouble} /> : null}
      {slow ? <Slow /> : null}
    </View>
  );
}

/**
 * One of the coach's programs: its small picture, its title, whether the
 * members see it and how many asked to join — a row that opens the
 * program's own page — then what can be done about it: «Засах», V1's form
 * opened over the app; «Нуух» or «Нийтлэх», made at once; «Устгах», which
 * asks first. Under those, everybody who asked to join it.
 *
 * `busy` and `trouble` are the desk's own, of whichever row: the program
 * and each request take from them what is theirs. `slow`: the change on
 * its way has taken long.
 */
export function ProgramCard({ block, busy, slow, trouble, onOpen, onEdit, onShow, onRemove, onDrop, onCall }: {
  block: ProgramBlock; busy: Busy; slow: boolean; trouble: Told;
  onOpen: (block: ProgramBlock) => void; onEdit: (block: ProgramBlock) => void; onShow: (block: ProgramBlock) => void;
  onRemove: (block: ProgramBlock) => void; onDrop: (block: ProgramBlock, row: AskedRow) => void; onCall: (phone: string) => void;
}) {
  const key = DESK_KEYS.program(block.id);
  const act = busy?.key === key ? busy.act : null;
  const off = busy !== null;
  const turning = act === 'show' || act === 'hide';
  return (
    <View style={[s.program, s.rule]}>
      <Pressable
        accessibilityRole="link" accessibilityLabel={block.said} onPress={() => onOpen(block)}
        style={({ pressed }) => [s.programHead, pressed && { opacity: 0.6 }]}
      >
        <Thumb uri={block.thumb} />
        <View style={s.words}>
          <Text style={s.name} numberOfLines={2}>{block.title}</Text>
          <View style={s.state}>
            <Tag label={block.tag} tone={block.active ? 'plain' : 'outline'} />
            <Text style={s.sub}>{block.count}</Text>
          </View>
        </View>
        <ChevronRightIcon color={color.muted} />
      </Pressable>
      <View style={s.buttons}>
        <LessonButton label={t('cpEdit')} hint={t('opensInBrowser')} onPress={() => onEdit(block)} />
        <LessonButton
          label={t(act === 'show' ? 'cpShowing' : act === 'hide' ? 'cpHiding' : block.active ? 'cpHide' : 'cpShow')} busy={turning} off={off}
          onPress={() => onShow(block)}
        />
        <LessonButton label={t(act === 'remove' ? 'cpDeleting' : 'cpDelete')} busy={act === 'remove'} off={off} onPress={() => onRemove(block)} />
      </View>
      {trouble?.key === key ? <Trouble text={trouble.text} /> : null}
      {slow && act ? <Slow /> : null}
      {block.asked.length > 0 ? (
        <View>
          {block.asked.map((row) => {
            const rowKey = DESK_KEYS.asked(block.id, row.playerId);
            const mine = busy?.key === rowKey;
            return (
              <AskedLine
                key={row.playerId} row={row} busy={mine} off={off} slow={slow && mine}
                trouble={trouble?.key === rowKey ? trouble.text : null}
                onDrop={() => onDrop(block, row)} onCall={onCall}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  // A row of the desk: a line between two, and as much room over it as under it.
  time: { gap: 8 },
  rule: { borderTopWidth: 1, borderTopColor: color.line },
  hour: { minWidth: 46, fontFamily: font.textBold, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  words: { flex: 1, minWidth: 0, gap: 1 },
  said: { gap: 1 },
  name: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  note: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.ink },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },

  // A time nobody has booked: the hour and its facts on one line, the ✕ at the end — a row little taller than the ✕ has to be.
  openTime: { paddingVertical: 2 },
  open: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  openWords: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  // The hour's own line, so that the two stand on one.
  openFacts: { fontFamily: font.text, fontSize: 13, lineHeight: 20, color: color.muted, fontVariant: ['tabular-nums'] },
  // The square's right edge stands where the row's words would end.
  cross: { width: touch, height: touch, marginRight: -6, alignItems: 'center', justifyContent: 'center' },
  crossBox: {
    width: 32, height: 32, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white,
    alignItems: 'center', justifyContent: 'center',
  },

  // A lesson: the hour, and beside it a column of everything there is to say and to do.
  lesson: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 12 },
  column: { flex: 1, minWidth: 0, gap: 8 },
  // The link's own 44 px to press begin at the line's left edge, as its words do.
  call: { alignSelf: 'flex-start', marginLeft: -8 },
  // A lesson's number and its «Цуцлах»: the number at the line's start, the button at its end — under the number
  // where a narrow phone has no room for both.
  ends: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  endCall: { marginLeft: -8 },
  end: {
    minHeight: touch, minWidth: 96, marginLeft: 'auto', paddingHorizontal: 14, borderRadius: radius.button, borderWidth: 1, borderColor: color.field,
    backgroundColor: color.white, alignItems: 'center', justifyContent: 'center',
  },
  endText: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 17, color: color.ink },
  buttons: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  ask: { backgroundColor: color.ask, borderWidth: 1, borderColor: color.askLine, borderRadius: radius.button, padding: 10, gap: 10 },
  askTitle: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink },
  askWhen: { fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },

  program: { paddingTop: 4, paddingBottom: 10, gap: 8 },
  programHead: { minHeight: 72, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  state: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2, paddingTop: 2 },
  asked: { paddingVertical: 6, gap: 4 },
});
