// The pieces score entry (09) is drawn from, sized as the design canvas draws
// them: a player's row with the stepper, the hole's strokes with the card's
// mark around them, the strip of holes, the line that says where the strokes
// are, and the game's standing along the bottom edge. What each one shows is
// worked out in score/score-model; these only draw it and say what was tapped.
// A tournament's score entry (10) is drawn from some of them too — the mark,
// the strip of holes, the lines about saving, the edge — and from its own
// (score/tournament-parts); a match's (11) from the lines about saving and
// the edge, and its own (score/match-parts).
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { t, type Key } from '../i18n';
import { unbroken } from '../play/results-model';
import type { Mark } from '../play/scorecard-model';
import { color, font, radius } from '../theme/tokens';
import { AddIcon, CheckIcon, ChevronRightIcon, LockIcon, MinusIcon } from '../ui/icons';
import type { Board, EntryRow, HoleCell, Running, SaveState } from './score-model';

// The stepper as the design draws it. The canvas also carries a proposal to
// make it larger (row 92, buttons 58, strokes 40): until the owner says so,
// these are the sizes in use.
const STEP = 48;
const VALUE = 44;
const NET_W = 44;
// The design is drawn 390 wide. A narrower phone keeps the names their room:
// under that width the row's gaps are drawn tighter (`tight`), and on a small
// phone — or one set to show everything larger — the buttons too (`compact`),
// down to the smallest size a finger still finds.
export type Fit = { tight: boolean; compact: boolean };
export const rowFit = (width: number): Fit => ({ tight: width < 390, compact: width < 360 });
const DESIGN: Fit = { tight: false, compact: false };

/** What the figure beside the stepper is: «НЕТ», «GROSS», or «НИЙТ» where the course has no card. */
function runningLabel(kind: Running['kind']): string {
  return kind === 'net' ? t('gsNet') : kind === 'gross' ? 'GROSS' : t('gsTotal');
}

/**
 * One player on the hole: their name with the handicap they play the game
 * off and their strokes so far — one button, which opens the handicap — then
 * «−», the hole's strokes, «+», and the figure they are walking on.
 */
export function PlayerRow({ row, fit = DESIGN, onStep, onHcp, onRelease }: {
  row: EntryRow; fit?: Fit; onStep: (dir: 1 | -1) => void; onHcp: () => void;
  /** Another player's lock on their own score, for whoever may take it off (step 92). */
  onRelease?: () => void;
}) {
  const { tight, compact } = fit;
  const who = (
    <>
      <Text style={s.name} numberOfLines={row.kind === 'team' ? 2 : 1}>{row.name}</Text>
      <View style={s.under}>
        <View style={s.chip}><Text style={s.chipText} numberOfLines={1}>{row.hcpLabel}</Text></View>
        {row.totals ? <Text style={s.totals} numberOfLines={1}>{row.totals}</Text> : null}
        {/* Said in words on the member's own row only; another's locked row shows it by its locked stepper (the owner's word of 2026-12-22). */}
        {row.own && row.editable ? <Text style={s.own} numberOfLines={1}>{t('ownTag')}</Text> : null}
      </View>
    </>
  );
  const said = [row.name, row.hcpLabel, row.totals, row.own ? t('ownTag') : null].filter(Boolean).join(', ');
  // Another player's row they keep themselves: the stepper is drawn, locked, in its place.
  const locked = row.own && !row.editable;
  return (
    <View style={[s.row, tight && s.rowTight, compact && s.rowCompact]}>
      {row.editable ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${said}: ${t('hcpEdit')}`} onPress={onHcp}
          style={({ pressed }) => [s.who, tight && s.whoTight, pressed && s.pressed]}
        >
          {who}
        </Pressable>
      ) : row.release && onRelease ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${said}: ${t('ownRelease')}`} onPress={onRelease}
          style={({ pressed }) => [s.who, tight && s.whoTight, pressed && s.pressed]}
        >
          {who}
        </Pressable>
      ) : (
        <View style={[s.who, tight && s.whoTight]} accessible accessibilityLabel={said}>{who}</View>
      )}
      {row.editable ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${row.name}: ${t('strokeLess')}`} accessibilityState={{ disabled: !row.canMinus }}
          disabled={!row.canMinus} onPress={() => onStep(-1)}
          style={({ pressed }) => [s.step, compact && s.stepCompact, s.minus, !row.canMinus && s.off, pressed && s.pressed]}
        >
          <MinusIcon color={color.ink} />
        </Pressable>
      ) : locked ? (
        <View style={[s.step, compact && s.stepCompact, s.minus, s.off]} aria-hidden><MinusIcon color={color.muted} /></View>
      ) : null}
      <View style={[s.value, compact && s.valueCompact]} accessible accessibilityLabel={`${row.name}: ${row.strokes ?? '—'}`} accessibilityLiveRegion="polite">
        <StrokeMark strokes={row.strokes} mark={row.mark} />
      </View>
      {row.editable ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${row.name}: ${t('strokeMore')}`} accessibilityState={{ disabled: !row.canPlus }}
          disabled={!row.canPlus} onPress={() => onStep(1)}
          style={({ pressed }) => [s.step, compact && s.stepCompact, s.plus, !row.canPlus && s.off, pressed && s.pressed]}
        >
          <AddIcon color={color.white} />
        </Pressable>
      ) : locked ? (
        // Another player keeps their own score: the «+» stands locked. Whoever may take the lock off does it here too.
        <Pressable
          accessibilityRole={row.release && onRelease ? 'button' : undefined}
          accessibilityLabel={`${row.name}: ${t('ownTag')}${row.release && onRelease ? `, ${t('ownRelease')}` : ''}`}
          disabled={!(row.release && onRelease)} onPress={onRelease}
          style={({ pressed }) => [s.step, compact && s.stepCompact, s.lockedStep, pressed && s.pressed]}
        >
          <LockIcon size={20} color={color.muted} />
        </Pressable>
      ) : null}
      <View style={[s.net, compact && s.netCompact]} accessible accessibilityLabel={row.running ? `${runningLabel(row.running.kind)} ${row.running.text}` : undefined}>
        {row.running ? (
          <>
            <Text style={[s.netLabel, compact && s.netLabelCompact]} numberOfLines={1}>{runningLabel(row.running.kind).toUpperCase()}</Text>
            <Text style={[s.netValue, row.running.under && { color: color.red }]} numberOfLines={1}>{row.running.text}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The hole's strokes with the card's mark of what they are against par (12):
 * a square for a bogey, doubled for two or more over; a circle for a birdie,
 * doubled for an eagle or better; a par bare, as a hole on a course with no
 * card. An empty hole is a dash.
 */
export function StrokeMark({ strokes, mark }: { strokes: number | null; mark: Mark | null }) {
  if (strokes === null) return <Text style={[s.strokes, { color: color.field }]}>–</Text>;
  const red = mark === 'eagle' || mark === 'birdie';
  const round = red ? { borderRadius: 22 } : null;
  const edge = { borderColor: red ? color.red : color.ink };
  const ink = red ? { color: color.red } : null;
  if (mark === 'eagle' || mark === 'other') {
    // Two lines with the row's own white between them.
    return (
      <View style={[s.ring, round, edge]}>
        <View style={[s.ringIn, round, edge]}><Text style={[s.strokes, s.strokesRing, ink]}>{strokes}</Text></View>
      </View>
    );
  }
  if (mark === 'birdie' || mark === 'bogey') {
    return <View style={[s.box, round, edge]}><Text style={[s.strokes, s.strokesBox, ink]}>{strokes}</Text></View>;
  }
  return <Text style={s.strokes}>{strokes}</Text>;
}

/**
 * A square a hole: the finished ones filled, the one on the screen outlined
 * with the accent line under it. `onPick` makes each square a button (the
 * picker); without it the strip is a picture, and whatever holds it is pressed.
 */
export function HoleStrip({ cells, onPick, tall = false }: { cells: HoleCell[]; onPick?: (n: number) => void; tall?: boolean }) {
  return (
    <View style={s.strip}>
      {cells.map((c) => {
        const box = [s.cell, tall && s.cellTall, c.on ? s.cellOn : c.done ? s.cellDone : null];
        const text = <Text style={[s.cellText, tall && { fontSize: 15 }, c.on ? { color: color.ink } : c.done ? { color: color.white } : null]}>{c.label}</Text>;
        return onPick ? (
          <Pressable
            key={c.n} accessibilityRole="button" accessibilityState={{ selected: c.on }}
            accessibilityLabel={[t('holeN', { n: c.label }), c.done ? t('holeEntered') : null].filter(Boolean).join(', ')}
            onPress={() => onPick(c.n)} style={({ pressed }) => [box, pressed && s.pressed]}
          >
            {text}
          </Pressable>
        ) : <View key={c.n} style={box}>{text}</View>;
      })}
    </View>
  );
}

/** «✓ Хадгалагдсан», or that the strokes are on their way. The longer things a member must read are a <SaveNote>. */
export function SaveLine({ state }: { state: SaveState }) {
  if (state === 'saved') {
    return (
      <View style={s.save} accessibilityLiveRegion="polite">
        <CheckIcon size={14} color={color.muted} />
        <Text style={s.saveText}>{t('scoreSaved')}</Text>
      </View>
    );
  }
  if (state === 'saving') {
    return (
      <View style={s.save} accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" color={color.muted} />
        <Text style={s.saveText}>{t('scoreSaving')}</Text>
      </View>
    );
  }
  return <View style={s.save} />;
}

/**
 * No connection, or a stroke the database refused: a band across the screen,
 * read out as it appears. `unsent`: the words for what is entered and not
 * sent yet, where a screen has its own — a match's score entry (11) takes no
 * other step meanwhile, and says so.
 */
export function SaveNote({ state, unsent = 'scoreUnsent' }: { state: SaveState; unsent?: Key }) {
  if (state === 'saved' || state === 'saving') return null;
  const failed = state === 'failed';
  return (
    <View style={[s.note, failed && s.noteFailed]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Text style={[s.noteText, failed && { color: color.red }]}>{t(failed ? 'scoreFailed' : state === 'unsent' ? unsent : 'scoreOffline')}</Text>
    </View>
  );
}

/** The game's standing along the bottom edge: «САМБАР · НЕТ  1 Номин −13 · 2 Билгүүн −12 · 3 Та −11». It opens the card. */
export function BoardStrip({ board, bottom, onPress }: { board: Board | null; bottom: number; onPress: () => void }) {
  const title = board ? `${t('board')} · ${board.by === 'net' ? t('gsNet') : 'GROSS'}` : t('board');
  return <EdgeStrip title={title} text={board ? board.text : t('scNoScores')} bottom={bottom} onPress={onPress} />;
}

/**
 * A standing along the bottom edge, after its title: the places with « · »
 * between them. `role`: what pressing it does — 'link' leads to another
 * page, 'button' brings something up over this one.
 */
export function EdgeStrip({ title, text, bottom, role = 'link', onPress }: { title: string; text: string; bottom: number; role?: 'link' | 'button'; onPress: () => void }) {
  // Where the line has to break, it breaks between two places — after the dot, not before it — and inside one only
  // at a hyphen its name has.
  const drawn = unbroken(text);
  return (
    <Pressable
      accessibilityRole={role} accessibilityLabel={`${title}: ${text}`} onPress={onPress}
      style={({ pressed }) => [s.board, { minHeight: 44 + bottom, paddingBottom: 6 + bottom }, pressed && { opacity: 0.85 }]}
    >
      <Text style={s.boardTitle}>{title.toUpperCase()}</Text>
      {/* Long names take another line rather than cut the last place off: it is often the member's own. */}
      <Text style={s.boardText}>{drawn}</Text>
      <ChevronRightIcon color={color.onNavyMuted} />
    </Pressable>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  pressed: { opacity: 0.7 },
  off: { opacity: 0.35 },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 16, paddingVertical: 8, backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  rowTight: { gap: 6, paddingRight: 12 },
  rowCompact: { paddingLeft: 4 },
  who: { flex: 1, minWidth: 0, minHeight: 60, borderRadius: radius.button, paddingHorizontal: 8, justifyContent: 'center', gap: 3 },
  whoTight: { paddingHorizontal: 6 },
  name: { fontFamily: font.textSemi, fontSize: 16, lineHeight: 22, color: color.ink },
  under: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  chip: { maxWidth: '100%', borderWidth: 1, borderColor: color.field, borderRadius: radius.tag, paddingHorizontal: 5, paddingVertical: 1 },
  chipText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, color: color.muted, ...numbers },
  totals: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  own: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.navy },
  step: { width: STEP, height: STEP, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  stepCompact: { width: 44, height: 44 },
  minus: { borderWidth: 1, borderColor: color.field, backgroundColor: color.white },
  plus: { backgroundColor: color.navy },
  lockedStep: { backgroundColor: color.cell, borderWidth: 1, borderColor: color.line },
  value: { width: VALUE, height: VALUE, alignItems: 'center', justifyContent: 'center' },
  valueCompact: { width: 40, height: 40 },
  strokes: { fontFamily: font.display, fontSize: 34, lineHeight: 38, color: color.ink, textAlign: 'center', includeFontPadding: false, ...numbers },
  strokesBox: { fontSize: 30, lineHeight: 32 },
  strokesRing: { fontSize: 26, lineHeight: 28 },
  box: { width: 36, height: 36, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 40, height: 40, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  ringIn: { width: 32, height: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  net: { width: NET_W, alignItems: 'flex-end' },
  netCompact: { width: 40 },
  netLabelCompact: { fontSize: 10, letterSpacing: 0.3 },
  netLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 13, letterSpacing: 0.66, color: color.muted },
  netValue: { fontFamily: font.display, fontSize: 20, lineHeight: 22, color: color.ink, ...numbers },
  strip: { flexDirection: 'row', gap: 2 },
  cell: { flex: 1, minWidth: 0, height: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: color.cell },
  cellTall: { height: 44, borderRadius: 4 },
  cellDone: { backgroundColor: color.navy },
  cellOn: { backgroundColor: color.white, borderWidth: 1.5, borderColor: color.ink, borderBottomWidth: 3, borderBottomColor: color.accent },
  cellText: { fontFamily: font.display, fontSize: 12, color: color.muted, includeFontPadding: false, ...numbers },
  save: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  saveText: { flexShrink: 1, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  note: { backgroundColor: color.ask, borderTopWidth: 1, borderTopColor: color.askLine, paddingHorizontal: 16, paddingVertical: 10 },
  noteFailed: { backgroundColor: color.white, borderTopColor: color.red },
  noteText: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  board: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 16, paddingRight: 12, paddingTop: 6, backgroundColor: color.navy },
  boardTitle: { fontFamily: font.display, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  boardText: { flex: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.white, ...numbers },
});
