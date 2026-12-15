// The pieces a tournament's score entry (10) is drawn from, sized as the
// design canvas draws them: the band with the flight's tee time and how long
// it has been out; a card's row — the name with its live place, the stepper,
// and the round so far; a Four-Ball's pairs and two teams read as a match;
// and the note about the phone's place in the club's list of devices. What
// each one shows is worked out in score/tournament-score-model; these only
// draw it and say what was tapped. The mark around a hole's strokes, the
// strip of holes, the lines about saving and the standing along the bottom
// edge are the game's score entry's (score/parts).
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { t } from '../i18n';
import { unbroken } from '../play/results-model';
import { You } from '../play/tournament-list';
import type { Tone } from '../play/tournaments-model';
import { color, font, radius, touch } from '../theme/tokens';
import { AddIcon, ClockIcon, MinusIcon, TrophyIcon } from '../ui/icons';
import { Tag } from '../ui/kit';
import { StrokeMark, type Fit } from './parts';
import type { DeviceNote, PairLine, Place, ScorePage, ScoreRow } from './tournament-score-model';

const STEP = 48;
const VALUE = 44;
const FIGURE_W = 44;
const NAME_LINE = 22;
const DESIGN: Fit = { tight: false, compact: false };

// Under par is the red one, as golf writes it; a dash for nothing yet is quiet.
export const inkOf = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'none' ? color.muted : color.ink);

/** «TEE TIME 08:10 · 1-Р НҮХНЭЭС», and at its end how long the flight has been out. */
export function TeeBand({ band }: { band: NonNullable<ScorePage['band']> }) {
  return (
    <View style={s.band} accessible accessibilityLabel={band.spoken}>
      <Text style={s.bandText} numberOfLines={1}>{band.line.toUpperCase()}</Text>
      {band.pace ? (
        <View style={s.pace}>
          <ClockIcon size={14} color={color.white} />
          <Text style={s.paceText}>{band.pace}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * A live place: «T5 −1» — the place and the total the board has for it, the
 * cup before it at the head of the board — and, for a few seconds after it
 * changed, by how many places: an arrow up or down and the number.
 */
export function PlaceMark({ place }: { place: Place }) {
  const move = place.move;
  const moveInk = move?.up ? color.ink : color.muted;
  return (
    <>
      <View style={s.chip}>
        {place.first ? <TrophyIcon size={12} color={color.ink} /> : null}
        <Text style={s.chipText}>{place.label}</Text>
        <Text style={[s.chipText, { color: inkOf(place.total.tone) }]}>{place.total.text}</Text>
      </View>
      {move ? (
        <View style={s.move}>
          <Svg width={12} height={12} viewBox="0 0 24 24" fill="none" aria-hidden>
            <Path d={move.up ? 'M12 19V6M6 12l6-6 6 6' : 'M12 5v13M6 12l6 6 6-6'} stroke={moveInk} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          <Text style={[s.moveText, { color: moveInk }]}>{move.n}</Text>
        </View>
      ) : null}
    </>
  );
}

/**
 * One card on the hole: the name — with who is in it, for a team — over its
 * live place and how far round it is: one button, which opens the board;
 * then «−», the hole's strokes, «+», for whoever may mark it; and the round
 * so far. `open`: the steppers work — they wait for the phone to be listed.
 *
 * A name is written as the record holds it, and a record holds full names
 * and teams called by two of them: one that does not fit beside the stepper
 * takes a second line before it is cut, and so does the line of a team's
 * members, which turns between two of them — or at a hyphen a name has —
 * and never between an initial and its name. Under the design's width the
 * hole's strokes and the figure on the right stand in less room, which
 * keeps the design's own names on one line on a phone 360 wide. «ТА» and a
 * status stand beside the name where there is room for them on its line,
 * and under it where there is not: beside it there a word of the name would
 * break in two.
 *
 * The line with the place is one line whatever comes: the mark of a place
 * that moved is there for a few seconds only, and a row that grew for it
 * would push the steppers under it down just as a finger comes to them. So
 * where the mark leaves no room, how far round the card is goes out of sight
 * for those seconds instead.
 */
export function CardRow({ row, fit = DESIGN, open, onStep, onBoard }: {
  row: ScoreRow; fit?: Fit; open: boolean; onStep: (dir: 1 | -1) => void; onBoard: () => void;
}) {
  const { tight, compact } = fit;
  const minus = open && row.canMinus;
  const plus = open && row.canPlus;
  return (
    <View style={[s.row, tight && s.rowTight, compact && s.rowCompact]}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={`${row.spoken}: ${t('spSeeBoard')}`} onPress={onBoard}
        style={({ pressed }) => [s.who, tight && s.whoTight, pressed && s.pressed]}
      >
        <View style={s.nameLine}>
          <Text style={[s.name, row.you && s.nameYou]} numberOfLines={2}>{row.name}</Text>
          {row.you ? <View style={s.beside}><You /></View> : null}
          {row.out ? <View style={s.beside}><Tag label={row.out} tone="outline" /></View> : null}
        </View>
        {row.sub ? <Text style={s.sub} numberOfLines={2}>{unbroken(row.sub)}</Text> : null}
        {row.place || row.thru ? (
          <View style={s.under}>
            {row.place ? <PlaceMark place={row.place} /> : null}
            {row.thru ? <Text style={s.thru}>{row.thru}</Text> : null}
          </View>
        ) : null}
      </Pressable>
      {row.editable ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${row.name}: ${t('strokeLess')}`} accessibilityState={{ disabled: !minus }}
          disabled={!minus} onPress={() => onStep(-1)}
          style={({ pressed }) => [s.step, compact && s.stepCompact, s.minus, !minus && s.off, pressed && s.pressed]}
        >
          <MinusIcon color={color.ink} />
        </Pressable>
      ) : null}
      <View style={[s.value, tight && s.valueCompact]} accessible accessibilityLabel={`${row.name}: ${row.strokes ?? '—'}`} accessibilityLiveRegion="polite">
        {row.strokes === null ? <Text style={s.empty}>·</Text> : <StrokeMark strokes={row.strokes} mark={row.mark} />}
      </View>
      {row.editable ? (
        <Pressable
          accessibilityRole="button" accessibilityLabel={`${row.name}: ${t('strokeMore')}`} accessibilityState={{ disabled: !plus }}
          disabled={!plus} onPress={() => onStep(1)}
          style={({ pressed }) => [s.step, compact && s.stepCompact, s.plus, !plus && s.off, pressed && s.pressed]}
        >
          <AddIcon color={color.white} />
        </Pressable>
      ) : null}
      <View style={[s.figure, tight && s.figureCompact]} accessible accessibilityLabel={`${row.figure.label} ${row.figure.text}`}>
        <Text style={[s.figureLabel, tight && s.figureLabelCompact]} numberOfLines={1}>{row.figure.label.toUpperCase()}</Text>
        <Text style={[s.figureValue, row.figure.under && { color: color.red }]} numberOfLines={1}>{row.figure.text}</Text>
      </View>
    </View>
  );
}

/** A Four-Ball's pairs in the flight: each one's better ball so far, gross and net, and its place. */
export function Pairs({ pairs }: { pairs: PairLine[] }) {
  return (
    <View style={s.block}>
      <Text style={s.blockHead} accessibilityRole="header">{t('spTeamBestBall').toUpperCase()}</Text>
      {pairs.map(p => (
        <View key={p.key} style={s.pair} accessible accessibilityLabel={[p.name, p.text, p.place?.spoken].filter(Boolean).join(', ')}>
          <View style={s.pairTop}>
            <Text style={s.pairName} numberOfLines={1}>{p.name}</Text>
            {p.place ? <PlaceMark place={p.place} /> : null}
          </View>
          <Text style={s.pairText}>{p.text}</Text>
        </View>
      ))}
    </View>
  );
}

/** Two teams in the flight, read as a match: who leads and by how much, over how far it has got and what it is played off. */
export function MatchLine({ match }: { match: NonNullable<ScorePage['match']> }) {
  return (
    <View style={[s.block, s.match]} accessible accessibilityLabel={`${match.status}, ${match.sub}`}>
      <Text style={s.matchStatus}>{match.status}</Text>
      <Text style={s.pairText}>{match.sub}</Text>
    </View>
  );
}

/**
 * What stands between the member and the steppers: the phone is being
 * looked up in the club's list of devices, could not be, or was refused — a
 * band across the screen, read out as it appears, with what to press.
 */
export function DeviceBand({ note, onAction }: { note: DeviceNote; onAction: () => void }) {
  const action = note.action;
  return (
    <View style={s.note} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={s.noteLine}>
        {note.busy ? <ActivityIndicator size="small" color={color.ink} /> : null}
        <Text style={s.noteText}>{t(note.text)}</Text>
      </View>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} style={({ pressed }) => [s.noteBtn, pressed && s.pressed]}>
          <Text style={s.noteBtnText}>{t(action)}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  pressed: { opacity: 0.7 },
  off: { opacity: 0.4 },
  band: { minHeight: 32, paddingHorizontal: 16, backgroundColor: color.navyRaised, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  bandText: { flex: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.onNavyMuted, ...numbers },
  pace: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  paceText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.white, ...numbers },
  row: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 8, paddingRight: 16, paddingVertical: 8, backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line },
  rowTight: { gap: 6, paddingRight: 12 },
  rowCompact: { paddingLeft: 4 },
  who: { flex: 1, minWidth: 0, minHeight: 60, borderRadius: radius.button, paddingHorizontal: 8, justifyContent: 'center', gap: 3 },
  whoTight: { paddingHorizontal: 6 },
  // What does not fit beside the name goes under it, whole.
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: 6 },
  name: { flexShrink: 1, minWidth: 0, maxWidth: '100%', fontFamily: font.textSemi, fontSize: 15, lineHeight: NAME_LINE, color: color.ink },
  // «ТА», «WD»: level with the name's line where it stands beside it.
  beside: { height: NAME_LINE, justifyContent: 'center' },
  nameYou: { fontFamily: font.textBold },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  // One line, as high as the place's chip: what does not fit turns onto a second, which is out of sight.
  under: { height: 16, overflow: 'hidden', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'flex-start', columnGap: 6, rowGap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: color.cell, borderRadius: radius.tag, paddingHorizontal: 5, paddingVertical: 1 },
  chipText: { fontFamily: font.display, fontSize: 12, lineHeight: 14, color: color.ink, ...numbers },
  move: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  moveText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, ...numbers },
  thru: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  step: { width: STEP, height: STEP, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center' },
  stepCompact: { width: 44, height: 44 },
  minus: { borderWidth: 1, borderColor: color.field, backgroundColor: color.white },
  plus: { backgroundColor: color.navy },
  value: { width: VALUE, height: VALUE, alignItems: 'center', justifyContent: 'center' },
  valueCompact: { width: 40, height: 40 },
  empty: { fontFamily: font.display, fontSize: 34, lineHeight: 38, color: color.muted, textAlign: 'center', includeFontPadding: false },
  figure: { width: FIGURE_W, alignItems: 'flex-end' },
  figureCompact: { width: 40 },
  figureLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 13, letterSpacing: 0.66, color: color.muted },
  figureLabelCompact: { fontSize: 10, letterSpacing: 0.3 },
  figureValue: { fontFamily: font.display, fontSize: 20, lineHeight: 22, color: color.ink, ...numbers },
  block: { marginTop: 8, backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  blockHead: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted, paddingBottom: 4 },
  pair: { paddingVertical: 8, gap: 2, borderTopWidth: 1, borderTopColor: color.line },
  pairTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pairName: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  pairText: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  match: { paddingBottom: 12, gap: 2 },
  matchStatus: { fontFamily: font.display, fontSize: 18, lineHeight: 22, color: color.ink, ...numbers },
  note: { backgroundColor: color.ask, borderTopWidth: 1, borderTopColor: color.askLine, paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  noteLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noteText: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  noteBtn: { alignSelf: 'flex-start', minHeight: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 14, justifyContent: 'center' },
  noteBtnText: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
});
