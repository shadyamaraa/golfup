// What score entry (09) draws under a flight's rows in a game played as
// match play, Skins, Stableford or Four-Ball: the format's own reading of
// the strokes just entered — the matches with their holes, the skins and
// what carries, the points — and the sheet a match's hole is set by hand
// with. What each one shows is worked out in score/format-model; these only
// draw it and say what was pressed. There is no design screen for these: they
// are drawn from 09's own pieces and 11's holes.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { SideMark } from '../play/match-standing';
import { color, font, radius, touch } from '../theme/tokens';
import { CheckIcon } from '../ui/icons';
import { Sheet } from '../ui/sheet';
import type { FormatPanel, HandChoice, MatchCard, MatchCell, MatchPanel, SkinsPanel, StablefordPanel } from './format-model';
import { cellSizeFor } from './match-parts';

// A match's holes stand inside its own frame: the frame's padding and line on each side come off the row.
const CARD_IN = 11;
const ROW_MAX = 420;
const inCardSize = (width: number) => Math.floor((Math.min(width, ROW_MAX) - 2 * 16 - 2 * CARD_IN - 8 * 2) / 9);

const ROW = 9;
const rowsOf = <C,>(cells: C[]) => Array.from({ length: Math.ceil(cells.length / ROW) }, (_, i) => cells.slice(i * ROW, i * ROW + ROW));

/**
 * The panel, as a tile under the strip of holes. `onHole`: a match's hole
 * pressed, to set it by hand; `onSwap`: «⇄ Хос солих». `flush`: in a list
 * that spaces its own tiles (the Scorecard, 12b), with no room of its own above.
 */
export function FormatPanelView({ panel, width, onHole, onSwap, flush = false }: {
  panel: FormatPanel; width: number; onHole: (key: string, hole: number) => void; onSwap: () => void; flush?: boolean;
}) {
  const size = cellSizeFor(width);
  return (
    <View style={[s.tile, flush && { marginTop: 0 }]}>
      {panel.kind === 'match' ? <Matches panel={panel} size={inCardSize(width)} onHole={onHole} onSwap={onSwap} />
        : panel.kind === 'skins' ? <Skins panel={panel} size={size} />
          : <Stableford panel={panel} size={size} />}
    </View>
  );
}

function Head({ title, aside }: { title: string; aside?: string | null }) {
  return (
    <View style={s.head}>
      <Text style={s.h2} accessibilityRole="header">{title}</Text>
      {aside ? <Text style={s.aside}>{aside}</Text> : null}
    </View>
  );
}

function Matches({ panel, size, onHole, onSwap }: { panel: MatchPanel; size: number; onHole: (key: string, hole: number) => void; onSwap: () => void }) {
  const any = panel.cards.some(c => c.editable);
  return (
    <>
      <Head title={panel.title} />
      {any ? <Text style={s.hint}>{t('gsTapHoleHint')}</Text> : null}
      {panel.none ? <Text style={s.muted}>{panel.none}</Text> : null}
      {panel.cards.map(card => <Match key={card.key} card={card} size={size} onHole={hole => onHole(card.key, hole)} />)}
      {panel.odd.map(line => <Text key={line} style={s.muted}>{line}</Text>)}
      {panel.pairing ? (
        <View style={s.pairing}>
          <Text style={[s.muted, { flex: 1 }]}>{panel.pairing}</Text>
          {panel.canSwap ? (
            <Pressable accessibilityRole="button" onPress={onSwap} style={({ pressed }) => [s.swap, pressed && s.pressed]}>
              <Text style={s.swapText}>{`⇄ ${t('gsRepair')}`}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

function Match({ card, size, onHole }: { card: MatchCard; size: number; onHole: (hole: number) => void }) {
  return (
    <View style={s.card}>
      {/* A side a line, its mark beside it as on the holes: a team's two names a side do not fit one line with the other's. */}
      <Side k="a" names={card.a} line={card.lines?.a ?? null} />
      <Side k="b" names={card.b} line={card.lines?.b ?? null} />
      <Text style={s.status}>{card.status}</Text>
      <Text style={s.small}>{`${card.sub} · ${card.allowance}`}</Text>
      <View style={s.strip}>
        {rowsOf(card.cells).map(row => (
          <View key={row[0].n} style={s.stripRow}>
            {row.map(cell => <MatchHole key={cell.n} card={card} cell={cell} size={size} onPress={() => onHole(cell.n)} />)}
          </View>
        ))}
      </View>
      {card.gapHint ? <Text style={s.gap}>{card.gapHint}</Text> : null}
      <Text style={s.legend}>{card.legend}</Text>
    </View>
  );
}

/** A side of a match: its mark, its names, and in scramble and foursome the team's own ball under them. */
function Side({ k, names, line }: { k: 'a' | 'b'; names: string; line: string | null }) {
  return (
    <View style={s.side}>
      <SideMark k={k} />
      <View style={s.sideText}>
        <Text style={s.names}>{names}</Text>
        {line ? <Text style={s.small}>{line}</Text> : null}
      </View>
    </View>
  );
}

/** A match's hole: the side that took it, by its letter on its colour, a dash for halved; a dot for one set by hand; a dashed frame for the one the match waits on. */
function MatchHole({ card, cell, size, onPress }: { card: MatchCard; cell: MatchCell; size: number; onPress: () => void }) {
  const ground = cell.mark === 'a' ? color.navy : cell.mark === 'b' ? color.onNavyMuted : cell.mark === 'h' ? color.cell : undefined;
  const ink = cell.mark === 'a' ? color.white : cell.mark ? color.ink : color.muted;
  const mark = cell.mark === 'a' ? 'A' : cell.mark === 'b' ? 'B' : cell.mark === 'h' ? '–' : '';
  const spoken = [
    t('holeN', { n: cell.label }),
    cell.mark === 'a' ? card.a : cell.mark === 'b' ? card.b : cell.mark === 'h' ? t('mpHalved') : null,
    cell.hand ? t('gsHandSet') : null,
  ].filter(Boolean).join(', ');
  const box = [s.cell, { width: size, height: card.editable ? touch + 4 : 38, backgroundColor: ground }, !cell.mark && s.cellEmpty, cell.gap && s.cellGap];
  const drawn = (
    <>
      <Text style={[s.cellNo, { color: cell.mark === 'a' ? color.onNavyMuted : cell.mark ? color.ink : color.muted }]}>{cell.label}</Text>
      {mark ? <Text style={[s.cellMark, { color: ink }]}>{`${mark}${cell.hand ? '•' : ''}`}</Text> : null}
    </>
  );
  return card.editable ? (
    <Pressable accessibilityRole="button" accessibilityLabel={spoken} onPress={onPress} style={({ pressed }) => [box, pressed && s.pressed]}>
      {drawn}
    </Pressable>
  ) : <View style={box} accessible accessibilityLabel={spoken}>{drawn}</View>;
}

function Skins({ panel, size }: { panel: SkinsPanel; size: number }) {
  return (
    <>
      <Head title={panel.title} aside={panel.note} />
      <View style={s.chips}>
        {panel.standing.map(x => (
          <View key={x.name} style={s.chip}><Text style={s.chipText}>{`${x.name} ${x.value}`}</Text></View>
        ))}
      </View>
      <View style={s.strip}>
        {rowsOf(panel.cells).map(row => (
          <View key={row[0].n} style={s.stripRow}>
            {row.map(c => (
              <View
                key={c.n} accessible accessibilityLabel={[t('holeN', { n: c.label }), c.won ? `${c.mark} ×${c.pot}` : c.pot !== null ? `${t('gsSkinsCarry')} ${c.pot}` : null].filter(Boolean).join(', ')}
                style={[s.cell, { width: size, height: 38 }, c.won ? { backgroundColor: color.navy } : c.pot !== null ? { backgroundColor: color.cell } : s.cellEmpty]}
              >
                <Text style={[s.cellNo, { color: c.won ? color.onNavyMuted : color.muted }]}>{c.label}</Text>
                <Text style={[s.cellMark, { color: c.won ? color.white : color.muted }]}>
                  {c.mark}{c.won && c.pot !== null && c.pot > 1 ? <Text style={s.pot}>{c.pot}</Text> : null}
                </Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      {panel.carry ? <Text style={s.muted}>{panel.carry}</Text> : null}
    </>
  );
}

function Stableford({ panel, size }: { panel: StablefordPanel; size: number }) {
  if (panel.noCard) {
    return (
      <>
        <Head title={panel.title} />
        <Text style={s.muted}>{panel.noCard}</Text>
      </>
    );
  }
  return (
    <>
      <Head title={panel.title} aside={`${panel.note} · ${panel.thru}`} />
      {panel.standing.map((x, i) => (
        <View key={`${i}-${x.name}`} style={s.line}>
          <Text style={s.lineName} numberOfLines={1}>{x.name}</Text>
          {x.given ? <Text style={s.small}>{x.given}</Text> : null}
          <Text style={s.points}>{x.value}</Text>
        </View>
      ))}
      <View style={s.strip}>
        {rowsOf(panel.cells).map(row => (
          <View key={row[0].n} style={s.stripRow}>
            {row.map(c => (
              <View
                key={c.n} accessible accessibilityLabel={[t('holeN', { n: c.label }), c.points !== null ? `${c.points} ${t('gsPoints')}` : null].filter(Boolean).join(', ')}
                style={[s.cell, { width: size, height: 38 }, c.paid ? { backgroundColor: color.navy } : c.points !== null ? { backgroundColor: color.cell } : s.cellEmpty]}
              >
                <Text style={[s.cellNo, { color: c.paid ? color.onNavyMuted : color.muted }]}>{`${c.label}${c.given ? '•' : ''}`}</Text>
                <Text style={[s.cellMark, { color: c.paid ? color.white : color.ink }]}>{c.points === null ? '' : String(c.points)}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
      <Text style={s.legend}>{panel.foot}</Text>
    </>
  );
}

/**
 * A match's hole set by hand — a conceded hole, or one settled without
 * strokes — or given back to what the strokes say. The way it is set now is
 * ticked. As V1's chooser: the first side, halved, the other side, «Авто».
 */
export function HandSheet({ card, hole, onPick, onClose }: {
  card: MatchCard; hole: number; onPick: (choice: HandChoice) => void; onClose: () => void;
}) {
  const cell = card.cells.find(c => c.n === hole);
  const on: HandChoice = cell?.hand && cell.mark ? cell.mark : 'auto';
  const options: { value: HandChoice; label: string }[] = [
    { value: 'a', label: card.a }, { value: 'h', label: t('mpHalved') }, { value: 'b', label: card.b }, { value: 'auto', label: t('gsAuto') },
  ];
  return (
    <Sheet title={t('gsHandHole', { n: cell?.label ?? hole })} hint={`${card.a} – ${card.b}`} onClose={onClose}>
      <View style={{ gap: 8 }}>
        {options.map(o => (
          <Pressable
            key={o.value} accessibilityRole="radio" accessibilityState={{ checked: on === o.value }} onPress={() => onPick(o.value)}
            style={({ pressed }) => [s.option, on === o.value && s.optionOn, pressed && s.pressed]}
          >
            <Text style={s.optionText} numberOfLines={2}>{o.label}</Text>
            {on === o.value ? <CheckIcon color={color.navyInk} /> : null}
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  pressed: { opacity: 0.7 },
  tile: { marginTop: 8, backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' },
  h2: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  aside: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  hint: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  muted: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  small: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  legend: { fontFamily: font.text, fontSize: 11, lineHeight: 15, color: color.muted },
  gap: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.red },
  card: { borderWidth: 1, borderColor: color.line, borderRadius: radius.button, padding: 10, gap: 6 },
  side: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sideText: { flex: 1, minWidth: 0 },
  names: { fontFamily: font.textSemi, fontSize: 15, lineHeight: 20, color: color.ink },
  status: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.navyInk, ...numbers },
  strip: { gap: 2 },
  stripRow: { flexDirection: 'row', gap: 2 },
  cell: { borderRadius: 3, alignItems: 'center', justifyContent: 'center' },
  cellEmpty: { borderWidth: 1, borderColor: color.line },
  cellGap: { borderWidth: 2, borderStyle: 'dashed', borderColor: color.red },
  cellNo: { fontFamily: font.textSemi, fontSize: 10, lineHeight: 12, ...numbers },
  cellMark: { fontFamily: font.textBold, fontSize: 14, lineHeight: 17, ...numbers },
  pot: { fontSize: 9 },
  pairing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swap: { minHeight: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 12, justifyContent: 'center' },
  swapText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: color.field, borderRadius: radius.tag, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink, ...numbers },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32, borderTopWidth: 1, borderTopColor: color.line },
  lineName: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 15, color: color.ink },
  points: { fontFamily: font.display, fontSize: 20, color: color.navyInk, ...numbers },
  option: { minHeight: 52, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionOn: { borderColor: color.navyInk, borderWidth: 2 },
  optionText: { flex: 1, fontFamily: font.textSemi, fontSize: 15, color: color.ink },
});
