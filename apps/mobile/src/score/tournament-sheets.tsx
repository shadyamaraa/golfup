// What comes up over a tournament's score entry (10): the whole board, with
// the flight's own lines marked — a hundred lines of a table at a time, which
// is the whole of any field the club's course holds — and the round's summary
// once every card is in. Each is a panel in the screen's one overlay
// (ui/sheet); what they show is worked out in score/tournament-score-model.
// The holes to step to are the game's score entry's panel (score/sheets:
// HolesSheet).
import { StyleSheet, Text, View } from 'react-native';
import { MainButton } from '../create/parts';
import { t } from '../i18n';
import { color, font } from '../theme/tokens';
import { Sheet } from '../ui/sheet';
import { Button, T, Tag } from '../ui/kit';
import { PlaceMark, inkOf } from './tournament-parts';
import type { BoardLine, ScorePage } from './tournament-score-model';

/**
 * The tournament's board as it stands: a table a division, a line a card; this flight's own are tinted and say so.
 * `onMore`: «Цааш үзэх», under a table that has more lines than are shown — it brings more to every table.
 */
export function BoardSheet({ board, onMore, onClose }: { board: ScorePage['board']; onMore: () => void; onClose: () => void }) {
  const { columns, tables } = board;
  const none = tables.every(table => table.rows.length === 0);
  return (
    <Sheet title={t('board')} hint={board.hint || undefined} tall onClose={onClose}>
      {none ? <T kind="muted">{t('scNoScores')}</T> : tables.map(table => (
        <View key={table.key}>
          {table.heading ? <Text style={s.heading} accessibilityRole="header">{table.heading}</Text> : null}
          <View style={s.thead}>
            <Text style={[s.th, s.cPos]} numberOfLines={1}>{columns.pos.toUpperCase()}</Text>
            <Text style={[s.th, s.cName]} numberOfLines={1}>{columns.who.toUpperCase()}</Text>
            <Text style={[s.th, s.cTotal]} numberOfLines={1}>{columns.total.toUpperCase()}</Text>
            <Text style={[s.th, s.cThru]} numberOfLines={1}>{columns.thru.toUpperCase()}</Text>
          </View>
          {table.rows.map(row => <Line key={row.key} row={row} />)}
          {table.rest > 0 ? (
            <View style={s.more}>
              <Button kind="outline" label={`${t('showMore')} (${table.rest})`} onPress={onMore} />
            </View>
          ) : null}
        </View>
      ))}
    </Sheet>
  );
}

function Line({ row }: { row: BoardLine }) {
  const quiet = row.out;
  return (
    <View style={[s.tr, row.here && s.trHere]} accessible accessibilityLabel={row.spoken}>
      <Text style={[s.pos, s.cPos, quiet && s.quiet]}>{row.pos}</Text>
      <View style={s.cName}>
        <Text style={[s.name, row.first && s.nameFirst, quiet && s.quiet]} numberOfLines={1}>{row.name}</Text>
        {row.here ? <Text style={s.here}>{t('spThisFlight')}</Text> : null}
      </View>
      <Text style={[s.total, s.cTotal, { color: quiet ? color.muted : inkOf(row.total.tone) }]}>{row.total.text}</Text>
      <Text style={[s.thru, s.cThru]}>{row.thru}</Text>
    </View>
  );
}

/** «Тойрог дууссан»: each card's score for the round and where it stands, and the way on to the whole board. Nothing is written by it. */
export function SummarySheet({ summary, onBoard, onClose }: { summary: NonNullable<ScorePage['summary']>; onBoard: () => void; onClose: () => void }) {
  return (
    <Sheet title={t('spRoundComplete')} hint={summary.hint || undefined} onClose={onClose} footer={<MainButton label={t('spSeeBoard')} onPress={onBoard} />}>
      <View>
        {summary.rows.map((r, i) => (
          <View
            key={r.key} style={[s.sum, i === 0 && { borderTopWidth: 0 }]} accessible
            accessibilityLabel={[r.name, r.out, [r.score, r.unit].filter(Boolean).join(' '), r.toPar?.text, r.place?.spoken].filter(Boolean).join(', ')}
          >
            <View style={s.sumWho}>
              <Text style={s.sumName} numberOfLines={1}>{r.name}</Text>
              {r.out ? <Tag label={r.out} tone="outline" /> : null}
            </View>
            <View style={s.sumScore}>
              <Text style={s.sumFigure}>{r.score}</Text>
              {r.unit ? <Text style={s.sumUnit}>{r.unit}</Text> : null}
              {r.toPar ? <Text style={[s.sumToPar, { color: inkOf(r.toPar.tone) }]}>{r.toPar.text}</Text> : null}
            </View>
            {r.place ? <View style={s.sumPlace}><PlaceMark place={r.place} /></View> : null}
          </View>
        ))}
      </View>
    </Sheet>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  heading: { paddingTop: 4, paddingBottom: 8, fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink },
  thead: { height: 30, paddingHorizontal: 8, backgroundColor: color.cell, flexDirection: 'row', alignItems: 'center', gap: 6 },
  th: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  cPos: { width: 38 },
  cName: { flex: 1, minWidth: 0 },
  cTotal: { width: 46, textAlign: 'right' },
  cThru: { width: 40, textAlign: 'right' },
  tr: { minHeight: 42, paddingHorizontal: 8, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: 1, borderBottomColor: color.line },
  trHere: { backgroundColor: color.ask },
  pos: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  name: { fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  nameFirst: { fontFamily: font.textSemi },
  here: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.muted },
  quiet: { color: color.muted },
  total: { fontFamily: font.display, fontSize: 19, lineHeight: 22, ...numbers },
  thru: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  more: { paddingVertical: 12 },
  sum: { minHeight: 48, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  sumWho: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  sumName: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 15, lineHeight: 22, color: color.ink },
  sumScore: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  sumFigure: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, ...numbers },
  sumUnit: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  sumToPar: { fontFamily: font.display, fontSize: 15, lineHeight: 20, ...numbers },
  sumPlace: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
