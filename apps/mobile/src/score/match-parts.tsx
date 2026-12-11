// The pieces a match's score entry (11) is drawn from, sized as the design
// canvas draws them: the band of a change that waits for somebody's consent;
// the holes, nine to a row, each with the mark of the side that took it; the
// three keys a hole's result is entered with; and under them the last hole
// taken away and the match stopped for a while. What each one shows is
// worked out in score/match-score-model; these only draw it and say what was
// pressed. The two sides and the standing between them are the match's own
// page's (play/match-standing); the lines about saving, the note about the
// phone's place in the club's list of devices and the line along the bottom
// edge are the other score entries' (score/parts, score/tournament-parts).
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { SideMark, TONE } from '../play/match-standing';
import { color, font, radius, touch } from '../theme/tokens';
import { CheckIcon, CloseIcon, EvenIcon, PauseIcon, ResumeIcon, UndoIcon, WaitIcon } from '../ui/icons';
import type { OpenPage, RequestBand, Result, ResultKey, StripCell } from './match-score-model';

// The screen's side padding.
const PAD_X = 16;
// Nine holes to a row with this much between two cells, as the design draws them; the rows are no wider than a large phone's.
const CELL_GAP = 2;
const ROW_MAX = 420;
/** How wide a hole's cell is on a phone this wide. A playoff's few holes are cells of the same width: they are not stretched over the row. */
export const cellSizeFor = (width: number) => Math.floor((Math.min(width, ROW_MAX) - 2 * PAD_X - 8 * CELL_GAP) / 9);
// A side's name longer than this is set a size down, and goes on to a second line — and the other side's with it.
const LONG_NAME = 9;

/**
 * A change that waits: who asks, and what for — «9-р нүх: ТЭНЦСЭН → WELLCOM»
 * — and, for whoever may answer, the answers: «Зөвшөөрөх» and a cross for
 * «Татгалзах», as the design draws them; «Татгалзах» alone where the match
 * has moved on and the change can no longer be entered; «Буцааж авах» on the
 * reader's own. `open`: the buttons work — they wait as the keys do. The
 * words are never cut: a long name takes another line, and the band grows.
 */
export function RequestBandRow({ band, open, onAnswer, onWithdraw }: {
  band: RequestBand; open: boolean; onAnswer: (approve: boolean) => void; onWithdraw: () => void;
}) {
  const state = { disabled: !open };
  return (
    <View style={s.band}>
      <View style={s.bandWords} accessible accessibilityLabel={band.spoken}>
        <Text style={s.bandTitle}>{band.title}</Text>
        <Text style={s.bandLine}>{band.line}</Text>
        {band.note ? <Text style={s.bandNote}>{band.note}</Text> : null}
      </View>
      {band.can === 'answer' ? (
        <View style={s.bandButtons}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={`${t('mpApprove')}: ${band.line}`} accessibilityState={state} disabled={!open}
            onPress={() => onAnswer(true)} style={({ pressed }) => [s.approve, !open && s.off, pressed && s.pressed]}
          >
            <Text style={s.approveText}>{t('mpApprove')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button" accessibilityLabel={`${t('mpReject')}: ${band.line}`} accessibilityState={state} disabled={!open}
            onPress={() => onAnswer(false)} style={({ pressed }) => [s.reject, !open && s.off, pressed && s.pressed]}
          >
            <CloseIcon size={20} color={color.muted} />
          </Pressable>
        </View>
      ) : band.can === 'refuse' || band.can === 'withdraw' ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${t(band.can === 'refuse' ? 'mpReject' : 'msWithdraw')}: ${band.line}`}
          accessibilityState={state} disabled={!open} onPress={band.can === 'refuse' ? () => onAnswer(false) : onWithdraw}
          style={({ pressed }) => [s.bandOutline, !open && s.off, pressed && s.pressed]}
        >
          <Text style={s.bandOutlineText}>{t(band.can === 'refuse' ? 'mpReject' : 'msWithdraw')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The holes in rows of nine: a hole a side took wears that side's mark, a
 * halved one is pale with a dash, the one on the screen is outlined with the
 * accent line under it, and one not played yet is an empty frame. A hole a
 * change is waiting on has a dashed red frame and a clock beside its result;
 * a dot after a hole's number says a stroke falls on it. `onPick` makes each
 * hole that may be opened a button (the picker); without it the strip is a
 * picture, and whatever holds it is pressed.
 */
export function ScoreStrip({ rows, size, onPick }: { rows: StripCell[][]; size: number; onPick?: (hole: number) => void }) {
  return (
    <View style={s.strip}>
      {rows.map(row => (
        <View key={row[0].key} style={s.stripRow}>
          {row.map(cell => <Hole key={cell.key} cell={cell} size={size} onPick={onPick} />)}
        </View>
      ))}
    </View>
  );
}

function Hole({ cell, size, onPick }: { cell: StripCell; size: number; onPick?: (hole: number) => void }) {
  // A hole a change waits on is drawn quiet whatever it holds: the dashed frame is read on the pale ground, not on a side's own.
  const tone = cell.on || cell.pending ? null : cell.won;
  const ground = cell.on ? color.white : cell.pending || cell.won === 'h' ? color.cell : tone === 'a' || tone === 'b' ? TONE[tone] : undefined;
  const ink = cell.on || cell.pending || tone === 'b' ? color.ink : tone === 'a' ? color.white : color.muted;
  const noInk = cell.on || tone === 'b' ? color.ink : tone === 'a' ? color.onNavyMuted : color.muted;
  const marked = cell.mark !== '' || cell.pending;
  const box = [
    s.cell, { width: size, height: onPick ? touch + 4 : 38, backgroundColor: ground },
    !cell.won && !cell.pending && s.cellEmpty, cell.pending && s.cellPending, cell.on && s.cellOn,
  ];
  const drawn = (
    <>
      <Text style={[s.cellNo, { color: noInk }, cell.on && !marked && s.cellNoOn]}>{`${cell.label}${cell.stroke ? '•' : ''}`}</Text>
      {marked ? (
        <View style={s.cellMarkRow}>
          {cell.mark ? <Text style={[s.cellMark, { color: ink }]}>{cell.mark}</Text> : null}
          {cell.pending ? <WaitIcon size={12} color={color.red} /> : null}
        </View>
      ) : null}
    </>
  );
  return onPick ? (
    <Pressable
      accessibilityRole="button" accessibilityLabel={cell.spoken} accessibilityState={{ selected: cell.on, disabled: !cell.opens }}
      disabled={!cell.opens} onPress={() => onPick(cell.hole)} style={({ pressed }) => [box, !cell.opens && s.off, pressed && s.pressed]}
    >
      {drawn}
    </Pressable>
  ) : <View style={box}>{drawn}</View>;
}

/**
 * The three results of a hole: the first side, halved, the second side —
 * each side's key with its mark, and with «+1 цох.» where a stroke falls to
 * it on this hole. The result the hole already holds is ticked. `open`: the
 * keys work — they wait for the phone to be listed, for the step before to
 * be taken by the database, and a moment after what they act on has changed.
 */
export function ResultKeys({ keys, open, compact, onPress }: {
  keys: ResultKey[]; open: boolean; compact: boolean; onPress: (value: Result) => void;
}) {
  // The two sides' names are set in one size: where either is a long one, both go a size down.
  const long = keys.some((key) => key.value !== 'h' && Array.from(key.label).length > LONG_NAME);
  return (
    <View style={s.keys}>
      {keys.map((key) => {
        return (
          <Pressable
            key={key.value} accessibilityRole="button" accessibilityLabel={key.spoken} accessibilityState={{ disabled: !open, selected: key.held }}
            disabled={!open} onPress={() => onPress(key.value)}
            style={({ pressed }) => [s.key, key.value === 'h' && s.keyEven, key.held && s.keyHeld, !open && s.off, pressed && s.pressed]}
          >
            {key.held ? <View style={s.keyTick}><CheckIcon size={16} color={color.ink} /></View> : null}
            {key.value === 'h' ? <EvenIcon color={color.muted} /> : <SideMark k={key.value} size={16} />}
            <Text style={[s.keyText, compact && s.keyTextCompact, long && key.value !== 'h' && s.keyTextLong]} numberOfLines={3}>{key.label}</Text>
            {key.strokes ? <Text style={s.keyStrokes}>{key.strokes}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Under the keys: the last hole taken away, and the match stopped for a while or taken up again. A decided match has only the first. */
export function StepButtons({ can, open, onUndo, onPause }: { can: OpenPage['can']; open: boolean; onUndo: () => void; onPause: () => void }) {
  const undo = open && can.undo;
  return (
    <View style={s.steps}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ disabled: !undo }} disabled={!undo} onPress={onUndo}
        style={({ pressed }) => [s.step, s.stepWide, !undo && s.off, pressed && s.pressed]}
      >
        <UndoIcon color={color.ink} />
        <Text style={s.stepText} numberOfLines={2}>{t('mpUndo')}</Text>
      </Pressable>
      {can.pause ? (
        <Pressable
          accessibilityRole="button" accessibilityState={{ disabled: !open }} disabled={!open} onPress={onPause}
          style={({ pressed }) => [s.step, s.stepSide, !open && s.off, pressed && s.pressed]}
        >
          {can.pause === 'suspend' ? <PauseIcon color={color.ink} /> : <ResumeIcon color={color.ink} />}
          <Text style={s.stepText} numberOfLines={2}>{t(can.pause === 'suspend' ? 'mpSuspend' : 'mpResume')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  pressed: { opacity: 0.7 },
  off: { opacity: 0.4 },

  band: {
    minHeight: 62, paddingLeft: PAD_X, paddingRight: 8, paddingVertical: 8, backgroundColor: color.ask, borderBottomWidth: 1, borderBottomColor: color.askLine,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6,
  },
  bandWords: { flex: 1, minWidth: 0, gap: 1 },
  bandTitle: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink },
  bandLine: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, ...numbers },
  bandNote: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  bandButtons: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  // A little closer set than the design draws them (its gap is 8, its button's padding 12): on a phone of the design's
  // width its own sample — «9-р нүх: ТЭНЦСЭН → WELLCOM» — is a pixel too long for the line otherwise.
  approve: { height: touch, borderRadius: radius.button, backgroundColor: color.navy, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  approveText: { fontFamily: font.textBold, fontSize: 13, color: color.white },
  reject: { width: touch, height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  bandOutline: { flexShrink: 0, height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  bandOutlineText: { fontFamily: font.textBold, fontSize: 13, color: color.ink },

  strip: { gap: CELL_GAP },
  stripRow: { flexDirection: 'row', gap: CELL_GAP },
  cell: { alignItems: 'center', justifyContent: 'center' },
  cellEmpty: { borderWidth: 1, borderColor: color.line },
  cellPending: { borderWidth: 1.5, borderColor: color.red, borderStyle: 'dashed' },
  cellOn: { borderStyle: 'solid', borderWidth: 1.5, borderColor: color.ink, borderBottomWidth: 3, borderBottomColor: color.accent },
  cellNo: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 13, includeFontPadding: false, ...numbers },
  cellNoOn: { fontFamily: font.display, fontSize: 14, lineHeight: 16 },
  cellMarkRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  cellMark: { fontFamily: font.display, fontSize: 14, lineHeight: 16, includeFontPadding: false },

  keys: { flexDirection: 'row', gap: 8 },
  key: {
    flex: 1, minWidth: 0, minHeight: 100, borderRadius: 8, borderWidth: 2, borderColor: color.navy, backgroundColor: color.white,
    paddingHorizontal: 4, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  keyEven: { borderColor: color.field },
  keyHeld: { backgroundColor: color.cell, borderColor: color.ink },
  keyTick: { position: 'absolute', top: 6, right: 6 },
  keyText: { textAlign: 'center', fontFamily: font.display, fontSize: 18, lineHeight: 20, letterSpacing: 0.72, color: color.ink },
  keyTextCompact: { fontSize: 16, lineHeight: 18, letterSpacing: 0.32 },
  keyTextLong: { fontSize: 15, lineHeight: 18, letterSpacing: 0.3 },
  keyStrokes: { marginTop: -4, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },

  steps: { flexDirection: 'row', gap: 8 },
  step: {
    minHeight: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 10, paddingVertical: 4,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
  },
  stepWide: { flex: 1, minWidth: 0 },
  stepSide: { flexShrink: 0, minWidth: 132, maxWidth: '50%' },
  stepText: { flexShrink: 1, textAlign: 'center', fontFamily: font.textSemi, fontSize: 13, lineHeight: 16, color: color.ink },
});
