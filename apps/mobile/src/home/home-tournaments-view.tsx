// The home's tournaments (01, the design's «ШУУД» block): a navy band for
// each, under the invitations. What a band says is the tournament's row in
// the list (src/home/home-tournaments.ts); this file only draws it on navy,
// as the design draws a cup on its first day: the mark and the name, the
// line of when, where and how many, and the two teams with their points.
// A board, which the design does not draw, says who leads in the same way,
// and the member's own place on the yellow line the list gives it.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { t } from '../i18n';
import type { BoardLine, CupLine, Mark, MineLine, Tone, TournamentRow } from '../play/tournaments-model';
import { cardBox, color, font, radius } from '../theme/tokens';

// The marks as the list words them, drawn to be read on navy.
const MARK: Record<Mark, { key: 'tagLive' | 'tnRegOpen' | 'tnSoon' | 'tnFinal'; box: object; ink: string }> = {
  live: { key: 'tagLive', box: { backgroundColor: color.red }, ink: color.white },
  open: { key: 'tnRegOpen', box: { backgroundColor: color.white }, ink: color.navy },
  soon: { key: 'tnSoon', box: { borderWidth: 1, borderColor: color.onNavyLine, paddingHorizontal: 5, paddingVertical: 1 }, ink: color.onNavyMuted },
  final: { key: 'tnFinal', box: { backgroundColor: color.navyRaised }, ink: color.white },
};

// Under par is red where the line is yellow, as in the list; on navy red cannot be read, and golf's own minus says it.
const inkOf = (tone: Tone) => (tone === 'under' ? color.red : color.ink);

export function HomeTournaments({ rows, onOpen }: { rows: TournamentRow[]; onOpen: (row: TournamentRow) => void }) {
  return <>{rows.map((row, i) => <Band key={`${i}:${row.id}`} row={row} onOpen={onOpen} />)}</>;
}

function Band({ row, onOpen }: { row: TournamentRow; onOpen: (row: TournamentRow) => void }) {
  const mark = MARK[row.mark];
  const boards = row.results.filter((r): r is BoardLine => r.kind === 'board');
  const cup = row.results.find((r): r is CupLine => r.kind === 'cup');
  return (
    <Pressable
      accessibilityRole={row.opens ? 'link' : undefined} disabled={!row.opens} onPress={() => onOpen(row)}
      style={({ pressed }) => [s.band, pressed && { opacity: 0.85 }]}
    >
      <View style={s.head}>
        <View style={[s.mark, mark.box]}><Text style={[s.markText, { color: mark.ink }]}>{t(mark.key).toUpperCase()}</Text></View>
        <Text style={s.name} numberOfLines={2}>{row.name}</Text>
      </View>
      {row.line ? <Text style={s.line} numberOfLines={2}>{row.line}</Text> : null}
      {cup && <Cup line={cup} />}
      {boards.length > 0 && (
        <View style={s.panel}>
          {boards.map((line, i) => <Board key={i} line={line} />)}
        </View>
      )}
      {row.mine && <Mine line={row.mine} />}
    </Pressable>
  );
}

// The two teams side by side, each with its points; the one behind is the quieter.
function Cup({ line }: { line: CupLine }) {
  const points = (side: CupLine['a']) => <Text style={[s.points, side.behind && s.behind]}>{side.points}</Text>;
  return (
    <View style={{ gap: 6 }}>
      <View style={s.cup}>
        <View style={[s.side, { borderRightWidth: 1, borderRightColor: color.navy }]}>
          <Text style={s.team} numberOfLines={1}>{line.a.name.toUpperCase()}</Text>
          {points(line.a)}
        </View>
        <View style={s.side}>
          {points(line.b)}
          <Text style={[s.team, { textAlign: 'right' }]} numberOfLines={1}>{line.b.name.toUpperCase()}</Text>
        </View>
      </View>
      {line.note && <Text style={s.line} numberOfLines={2}>{line.note}</Text>}
    </View>
  );
}

function Board({ line }: { line: BoardLine }) {
  return (
    <View style={s.result}>
      <Text style={s.caption}>{line.caption}</Text>
      <View style={s.said}>
        {line.division && <View style={s.division}><Text style={s.divisionText}>{line.division.toUpperCase()}</Text></View>}
        {line.tied ? <Text style={s.who} numberOfLines={1}>{line.tied}</Text> : line.names.map((n, i) => (
          <View key={i} style={s.named}>
            {i > 0 && <Text style={s.dot}>·</Text>}
            {n.mine && <View style={s.youOnNavy}><Text style={s.youOnNavyText}>{t('you').toUpperCase()}</Text></View>}
            <Text style={s.who} numberOfLines={1}>{n.text}</Text>
          </View>
        ))}
        <Text style={s.score}>{line.score}</Text>
      </View>
    </View>
  );
}

function Mine({ line }: { line: MineLine }) {
  return (
    <View style={s.mine}>
      <View style={s.you}><Text style={s.youText}>{t('you').toUpperCase()}</Text></View>
      <Text style={s.pos}>{line.pos}</Text>
      <Text style={s.mineName} numberOfLines={1}>{line.name}</Text>
      <Text style={[s.mineScore, { color: inkOf(line.tone) }]}>{line.score}</Text>
      {line.thru && <Text style={s.thru}>{line.thru}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  band: { ...cardBox, backgroundColor: color.navy, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  mark: { flexShrink: 0, marginTop: 1, borderRadius: radius.tag, paddingHorizontal: 6, paddingVertical: 2 },
  markText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66 },
  name: { flex: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.white },
  line: { marginTop: -6, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  cup: { flexDirection: 'row', backgroundColor: color.navyRaised, borderRadius: radius.button, overflow: 'hidden' },
  side: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 8, paddingHorizontal: 12 },
  team: { flexShrink: 1, minWidth: 0, fontFamily: font.display, fontSize: 16, lineHeight: 20, letterSpacing: 0.64, color: color.white },
  points: { flexShrink: 0, fontFamily: font.display, fontSize: 28, lineHeight: 30, color: color.white, fontVariant: ['tabular-nums'] },
  behind: { fontFamily: font.displaySemi, color: color.onNavyMuted },
  panel: { backgroundColor: color.navyRaised, borderRadius: radius.button, paddingVertical: 8, paddingHorizontal: 12, gap: 6 },
  result: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8 },
  said: { flexShrink: 1, minWidth: 0, minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 8 },
  caption: { flexShrink: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  division: { flexShrink: 0, borderWidth: 1, borderColor: color.onNavyLine, borderRadius: radius.tag, paddingHorizontal: 5, paddingVertical: 1 },
  divisionText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.onNavyMuted },
  named: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  who: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.white },
  dot: { flexShrink: 0, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.onNavyMuted },
  score: { flexShrink: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.white, fontVariant: ['tabular-nums'] },
  youOnNavy: { flexShrink: 0, backgroundColor: color.white, borderRadius: radius.tag, paddingHorizontal: 5, paddingVertical: 1 },
  youOnNavyText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, color: color.navy },
  mine: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, backgroundColor: color.ask, borderRadius: 4 },
  you: { flexShrink: 0, backgroundColor: color.navy, borderRadius: radius.tag, paddingHorizontal: 5, paddingVertical: 1 },
  youText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, color: color.white },
  pos: { flexShrink: 0, fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  mineName: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  mineScore: { flexShrink: 0, fontFamily: font.display, fontSize: 16, lineHeight: 20, fontVariant: ['tabular-nums'] },
  thru: { flexShrink: 0, fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
});
