// A card's holes as a table a phone is wide enough for — nine holes, their
// pars, a row for each player with the mark of every hole against par, and
// the nine's total — and the legend of those marks. One grid for the two
// screens that read a card: a game's Scorecard (12) and a tournament
// flight's page, so the two cannot drift apart. A hole's mark and the legend
// are a tournament card's too (07: src/play/player-card-screen.tsx), which
// lays its one row of holes out its own way.
//
// What it draws is a model's (CardTable: src/play/scorecard-model.ts for a
// game, src/play/flights-model.ts for a flight), never a record.
import { StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import type { CardRow, CardTable, Cell } from './scorecard-model';

// The card's columns: the player's name, nine holes sharing what is left, the nine's total.
const NAME_W = 68;
const SUM_W = 40;
/** The side padding of a screen that holds a card: the grid is measured against it. */
export const PAD_X = 16;
// The widest mark, a doubled square, with a little air: a narrower column draws its marks smaller.
const MARK_ROOM = 26;
// The words of the legend are golf's own, written the same in both languages.
const LEGEND: { mark: NonNullable<Cell['mark']>; word: string }[] = [
  { mark: 'eagle', word: 'Eagle' }, { mark: 'birdie', word: 'Birdie' }, { mark: 'par', word: 'Par' },
  { mark: 'bogey', word: 'Bogey' }, { mark: 'other', word: 'Double+' },
];

/** How much smaller than drawn a mark is in a column this wide: 1 where it has room for the widest. */
export const markScaleOf = (column: number) => Math.min(1, column / MARK_ROOM);
/** How much smaller than drawn the marks are on a phone of this width: 1 where a hole's column has room for the widest. */
export const markScaleFor = (width: number) => markScaleOf((width - 2 * PAD_X - NAME_W - SUM_W) / 9);

/**
 * A hole's strokes with the mark of what they are against par: a circle for
 * a birdie, doubled for an eagle or better; a square for a bogey, doubled for
 * two or more over; a par bare. In the legend (`sample`) the mark is drawn
 * empty, and a par by a number.
 */
export function Mark({ cell, sample = false, scale = 1 }: { cell: Cell; sample?: boolean; scale?: number }) {
  if (cell.strokes === null && !sample) return null;
  const n = cell.strokes === null ? '' : String(cell.strokes);
  const red = cell.mark === 'eagle' || cell.mark === 'birdie';
  const round = red ? { borderRadius: 12 } : null;
  const line = { borderColor: red ? color.red : color.ink };
  const ink = red ? { color: color.red } : null;
  const shrink = scale < 1 ? { transform: [{ scale }] } : null;
  if (cell.mark === 'eagle' || cell.mark === 'other') {
    // Two lines with the row's own ground between them.
    return (
      <View style={[sample ? s.ringSample : s.ring, round, line, shrink]}>
        <View style={[sample ? s.ringInSample : s.ringIn, round, line]}>
          {!sample && <Text style={[s.strokes, s.strokesSmall, ink]}>{n}</Text>}
        </View>
      </View>
    );
  }
  if (cell.mark === 'birdie' || cell.mark === 'bogey') {
    return (
      <View style={[sample ? s.boxSample : s.box, round, line, shrink]}>
        {!sample && <Text style={[s.strokes, ink]}>{n}</Text>}
      </View>
    );
  }
  return <Text style={[s.strokes, sample && s.legendPar, shrink]}>{n}</Text>;
}

/**
 * One nine of a card. `markScale`: markScaleFor the phone's width.
 *
 * A table that says which hole a flight is on (`current`) has that hole's
 * number underlined, the way the app underlines what is chosen.
 */
export function CardGrid({ table, markScale }: { table: CardTable; markScale: number }) {
  return (
    <View style={s.section}>
      <View style={s.tableHead}><Text style={s.h2} accessibilityRole="header">{table.title}</Text></View>
      <View style={[s.gridRow, s.holesRow]}>
        <Text style={[s.gridLabel, s.nameCol]} numberOfLines={1}>{t('scHole').toUpperCase()}</Text>
        {table.holes.map(n => (n === table.current ? (
          <View key={n} style={s.currentCell} accessible accessibilityLabel={t('holeN', { n })} accessibilityState={{ selected: true }}>
            <Text style={s.holeNo}>{n}</Text>
            <View style={s.currentLine} />
          </View>
        ) : <Text key={n} style={[s.gridCell, s.holeNo]}>{n}</Text>))}
        <Text style={[s.gridLabel, s.sumCol]}>{table.sum}</Text>
      </View>
      {table.pars && (
        <View style={[s.gridRow, s.factRow]} accessible accessibilityLabel={`${t('par')}: ${table.pars.map(p => p ?? '–').join(' ')}`}>
          <Text style={[s.gridLabel, s.nameCol]} numberOfLines={1}>{t('par').toUpperCase()}</Text>
          {table.pars.map((p, i) => <Text key={table.holes[i]} style={[s.gridCell, s.parNo]}>{p ?? ''}</Text>)}
          <Text style={[s.sumCol, s.parNo, { fontFamily: font.display }]}>{table.parTotal ?? ''}</Text>
        </View>
      )}
      {table.si && (
        <View style={[s.gridRow, s.factRow]} accessible accessibilityLabel={`SI: ${table.si.map(x => x ?? '–').join(' ')}`}>
          <Text style={[s.gridLabel, s.nameCol]} numberOfLines={1}>SI</Text>
          {table.si.map((x, i) => <Text key={table.holes[i]} style={[s.gridCell, s.siNo]}>{x ?? ''}</Text>)}
          <View style={{ width: SUM_W }} />
        </View>
      )}
      {table.rows.map(row => <PlayerRow key={row.id} row={row} sum={table.sum} markScale={markScale} />)}
    </View>
  );
}

function PlayerRow({ row, sum, markScale }: { row: CardRow; sum: string; markScale: number }) {
  const said = `${row.name}: ${row.cells.map(c => c.strokes ?? '–').join(' ')}${row.total === null ? '' : ` · ${sum} ${row.total}`}`;
  return (
    <View style={[s.gridRow, s.playerRow, row.you && s.mine]} accessible accessibilityLabel={said}>
      {row.team ? (
        // A team's two names do not fit one line of the column: a line each.
        <View style={s.nameCol}>
          {row.team.map((name, i) => (
            <Text key={i} style={[s.playerName, s.teamName, row.you && { fontFamily: font.textBold }]} numberOfLines={1}>{name}</Text>
          ))}
        </View>
      ) : (
        <Text style={[s.playerName, s.nameCol, row.you && { fontFamily: font.textBold }, row.quiet && s.quietName]} numberOfLines={1}>{row.name}</Text>
      )}
      {row.cells.map((cell, i) => (
        <View key={i} style={s.markCell}><Mark cell={cell} scale={markScale} /></View>
      ))}
      <Text style={[s.sumCol, s.total]}>{row.total ?? ''}</Text>
    </View>
  );
}

/** What the marks on a card's holes mean. */
export function Legend() {
  return (
    <View style={[s.section, s.legend]}>
      {LEGEND.map(({ mark, word }) => (
        <View key={mark} style={s.legendItem}>
          <Mark cell={{ strokes: mark === 'par' ? 4 : null, mark }} sample />
          <Text style={s.legendText}>{word}</Text>
        </View>
      ))}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  h2: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  tableHead: { height: 48, paddingHorizontal: PAD_X, justifyContent: 'center' },
  gridRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PAD_X, borderTopWidth: 1, borderTopColor: color.line },
  holesRow: { height: 30, backgroundColor: color.cell },
  factRow: { height: 26 },
  playerRow: { height: 38 },
  mine: { backgroundColor: color.ask },
  nameCol: { width: NAME_W },
  sumCol: { width: SUM_W, textAlign: 'center' },
  gridLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  gridCell: { flex: 1, minWidth: 0, textAlign: 'center' },
  holeNo: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  // The hole a flight is on: its number over the line that marks what is chosen, the cell as tall as its row.
  currentCell: { flex: 1, minWidth: 0, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  currentLine: { position: 'absolute', left: 3, right: 3, bottom: 0, height: 3, backgroundColor: color.accent },
  parNo: { fontFamily: font.displaySemi, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  siNo: { fontFamily: font.displaySemi, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  playerName: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink, paddingRight: 4 },
  teamName: { fontSize: 11, lineHeight: 14 },
  // A row that is nobody's own card: a pair's better ball.
  quietName: { fontFamily: font.textMedium, color: color.muted },
  markCell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  strokes: { fontFamily: font.display, fontSize: 15, lineHeight: 18, color: color.ink, textAlign: 'center', includeFontPadding: false, ...numbers },
  strokesSmall: { fontSize: 13, lineHeight: 15 },
  box: { width: 22, height: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 24, height: 24, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ringIn: { width: 18, height: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  boxSample: { width: 18, height: 18, borderWidth: 1.5 },
  ringSample: { width: 22, height: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  ringInSample: { width: 16, height: 16, borderWidth: 1.5 },
  total: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 6, paddingHorizontal: PAD_X, paddingVertical: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  legendPar: { fontSize: 14, lineHeight: 16 },
});
