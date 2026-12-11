// The two sides of a match and, between them, how it stands — as a match's
// own page draws them (06b: src/play/match-screen.tsx), and the screen its
// holes are entered on (11: src/score/match-score-screen.tsx). What stands
// in it is worked out in src/play/match-model.ts (scoreOf).
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '../theme/tokens';
import type { MatchScore, RowSide, Side } from './match-model';
import { Pointer } from './match-view';
import { You } from './tournament-list';

// The screen's side padding.
const PAD_X = 16;
// The two sides' marks, as 11 draws them: the first side's dark, the second's pale. A hole's cell wears the mark of the
// side that took it — so do the squares beside the sides' names — whatever colours the teams have chosen for themselves.
export const TONE: Record<Side, string> = { a: color.navy, b: color.onNavyMuted };

/** A side's mark as a small square: beside its name, and on its key where a hole's result is entered (11). The pale one has a line round it, as 11 draws it: by itself it is lost on white. */
export function SideMark({ k, size = 12 }: { k: Side; size?: number }) {
  return <View style={[s.square, { width: size, height: size, backgroundColor: TONE[k] }, k === 'b' && s.squarePale]} />;
}
// Narrower than this, a side's column has no room for its mark beside a player's name: the mark goes over the name.
export const NARROW_UNDER = 360;
// A standing of more letters than this — «ТЭНЦСЭН» — is set smaller, so that it takes no more room than «10 & 8» does.
const LONG_STANDING = 6;

/**
 * The two sides, and between them how the match stands. The middle is kept
 * narrow, for the sides' sake: what stands under the standing is a line to
 * each part — «THRU 4», «SUDDEN DEATH» — and a long standing is set smaller.
 * `dense`: as score entry draws it (11) — a strip under the head, 72 high
 * with two players a side, the players' names a size down and the lines
 * closed up, so that the holes and the keys have the screen.
 */
export function Standing({ score, narrow, dense = false }: { score: MatchScore; narrow: boolean; dense?: boolean }) {
  const long = Array.from(score.main).length > LONG_STANDING;
  return (
    // Read out as one line: «Б. Ганболд, Д. Энхжин – Б. Тэмүүлэн, Д. Батсайхан, WELLCOM 1 UP, THRU 2».
    <View style={[s.score, dense && s.scoreDense]} accessible accessibilityLabel={score.spoken}>
      <Party side={score.a} k="a" team={score.teams ? score.teams.a : null} narrow={narrow} dense={dense} />
      <View style={s.centre}>
        {score.over ? <Text style={s.small} numberOfLines={2}>{score.over.toUpperCase()}</Text> : null}
        <View style={s.standing}>
          {score.pointer === 'a' && <Pointer to="a" size={12} />}
          <Text style={[s.main, dense && s.mainDense, long && s.mainLong]} numberOfLines={2}>{score.main}</Text>
          {score.pointer === 'b' && <Pointer to="b" size={12} />}
        </View>
        {score.under ? score.under.split(' · ').map(part => <Text key={part} style={s.small} numberOfLines={2}>{part.toUpperCase()}</Text>) : null}
      </View>
      <Party side={score.b} k="b" team={score.teams ? score.teams.b : null} narrow={narrow} dense={dense} end />
    </View>
  );
}

/**
 * One side of the match: in a cup the team over its players, in a draw of
 * singles the player. The side's mark stands beside whichever leads — the
 * one its holes wear below.
 */
function Party({ side, k, team, narrow, dense, end = false }: { side: RowSide; k: Side; team: string | null; narrow: boolean; dense: boolean; end?: boolean }) {
  const mark = <SideMark k={k} />;
  const tone = [side.won && s.nameWon, side.lost && s.nameLost, end && s.toEnd];
  // On the far side every line runs from the row's end towards its middle.
  const lead = [s.lead, end && s.fromEnd];
  // On a narrow phone the mark stands over a player's name, at the side's own edge, and the name has the column's width.
  const over = [s.over, end && { alignItems: 'flex-end' as const }];
  return (
    <View style={[s.party, dense && s.partyDense]}>
      {team !== null && (
        <View style={lead}>
          {mark}
          <Text style={[s.team, end && s.toEnd]} numberOfLines={2}>{team}</Text>
        </View>
      )}
      {side.names.length === 0 && (
        <View style={lead}>
          {team === null && mark}
          <Text style={[s.name, s.nameLost, end && s.toEnd]}>—</Text>
        </View>
      )}
      {side.names.map((name, i) => {
        // In a draw of singles the player is the side: the mark stands beside the name.
        const marked = team === null && i === 0;
        return (
          // «ТА» shares the name's line where the two fit, and goes under the name where they do not: the name keeps
          // the column's whole width, and is not cut short for the mark's sake.
          <View key={name.key} style={[s.nameLine, end && s.fromEnd]}>
            <View style={[marked && narrow ? over : lead, s.named]}>
              {marked && mark}
              <Text style={[team === null ? s.solo : s.name, dense && team !== null && s.nameDense, ...tone, name.you && s.nameYou]} numberOfLines={3}>{name.text}</Text>
            </View>
            {name.you && <You />}
          </View>
        );
      })}
      {side.strokes ? <Text style={[s.strokes, end && s.toEnd]}>{side.strokes}</Text> : null}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  toEnd: { textAlign: 'right' },
  score: { paddingHorizontal: PAD_X, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  // Under score entry's navy head: no line over it, and no higher than its three lines need.
  scoreDense: { minHeight: 72, paddingVertical: 6, borderTopWidth: 0 },
  party: { flex: 1, minWidth: 0, gap: 2 },
  partyDense: { gap: 0 },
  lead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fromEnd: { flexDirection: 'row-reverse' },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  named: { flexShrink: 1, minWidth: 0, maxWidth: '100%' },
  over: { gap: 4 },
  square: { flexShrink: 0, borderRadius: 2 },
  squarePale: { borderWidth: 1.5, borderColor: color.ink },
  team: { flexShrink: 1, minWidth: 0, fontFamily: font.display, fontSize: 16, lineHeight: 20, letterSpacing: 0.48, color: color.ink },
  // Under a team's name its players are the quieter line; in a draw of singles the player is the side.
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  nameDense: { fontSize: 12, lineHeight: 16 },
  solo: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  nameYou: { fontFamily: font.textBold, color: color.ink },
  // Once the match is decided: the side that took it stands out, the other is quiet.
  nameWon: { fontFamily: font.textSemi, color: color.ink },
  nameLost: { fontFamily: font.text, color: color.muted },
  strokes: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.muted, ...numbers },
  centre: { flexShrink: 0, minWidth: 96, maxWidth: '40%', alignItems: 'center' },
  small: { textAlign: 'center', fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted, ...numbers },
  standing: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  main: { flexShrink: 1, textAlign: 'center', fontFamily: font.display, fontSize: 28, lineHeight: 32, color: color.ink, ...numbers },
  mainDense: { fontSize: 30 },
  mainLong: { fontSize: 22, lineHeight: 28 },
});
