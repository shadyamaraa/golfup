// A match of a match-play tournament — read hole by hole, and never written
// here. Opened from a row of the Match Center or of the «Хуваарь» tab of the
// tournament's page (06b). Blocks, in order: the tournament and what the
// match is doing, with its session, its day and its tee time; the two sides
// and between them how the match stands; the way on to enter its holes, for
// whoever may; the holes in rows of nine, each marked with the side that took
// it, and what the marks mean.
//
// Everything on it is worked out in src/play/match-model.ts (matchPage), by
// the rules V1's own match card stands on (@ubgolf/core/tournament-match:
// mcMatch; @ubgolf/core/matchplay). How the two sides and the holes look is
// 11's, the screen the holes will be entered on. Entering them (11) is still
// V1's page: it opens on V1's site, in the browser inside the app.
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../data/use-session';
import { openV1 } from '../data/web';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { Button, DotLine, IconButton, T, Tag, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { matchAsk, matchPage, type HoleCell, type MatchPage, type RowSide, type Side } from './match-model';
import { Pointer } from './match-view';
import { You } from './tournament-list';
import { useTournament } from './use-tournament';

// The screen's side padding.
const PAD_X = 16;
// The two sides' marks, as 11 draws them: the first side's dark, the second's pale. A hole's cell wears the mark of the
// side that took it — so do the squares beside the sides' names — whatever colours the teams have chosen for themselves.
const TONE: Record<Side, string> = { a: color.navy, b: color.onNavyMuted };
// Nine holes to a row, with this much between two cells; the rows are no wider than a large phone's.
const CELL_GAP = 4;
const ROW_MAX = 420;
const cellSizeFor = (width: number) => Math.floor((Math.min(width, ROW_MAX) - 2 * PAD_X - 8 * CELL_GAP) / 9);
// Narrower than this, a side's column has no room for its mark beside a player's name: the mark goes over the name.
const NARROW_UNDER = 360;
// A standing of more letters than this — «ТЭНЦСЭН» — is set smaller, so that it takes no more room than «10 & 8» does.
const LONG_STANDING = 6;

const openOnV1 = (path: string) => { openV1(path).catch(() => {}); };

export default function MatchScreen() {
  const params = useLocalSearchParams<{ id: string; mid?: string }>();
  // What the address names — if it can be a match of a tournament at all. Nothing else is asked of the database.
  const ask = useMemo(() => matchAsk({ id: params.id, mid: params.mid }), [params.id, params.mid]);
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const tn = useTournament(ask?.id ?? null);
  // The way to the holes opens at the match's tee time, with no reload.
  const now = useMinute();
  const slow = useSlow(ask !== null && tn === undefined, 0);
  const lang = getLang();
  const page = useMemo(
    () => (tn && ask ? matchPage(tn, { viewer: member, matchId: ask.matchId, now, t, lang }) : null),
    [tn, ask, member, now, lang],
  );

  // Opened from the tournament's page, that is underneath. Opened by its address alone, the «Тоглох» list is — the
  // stack's anchor (app/(tabs)/play/_layout). With nothing underneath at all, the tournament's page is where it belongs.
  const back = () => {
    if (router.canGoBack()) router.back();
    else if (ask) router.replace({ pathname: '/play/tournament/[id]', params: { id: ask.id } });
    else router.replace('/play');
  };
  const header = (
    <View style={[s.header, { paddingTop: top }]}>
      <View style={s.bar}>
        <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
        <Text style={s.title} numberOfLines={1} accessibilityRole="header">{page ? page.title : t('mpMatchBare')}</Text>
      </View>
    </View>
  );

  if (!page) {
    // No such tournament; a tournament with no such match — the draw was made again, or the address is an old one; or still being read.
    const none = ask === null || tn === null;
    const gone = !none && tn !== undefined;
    return (
      <View style={s.screen}>
        {header}
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{none ? t('tnNotFound') : gone ? t('mpMatchNotFound') : t(slow ? 'slowNetwork' : 'loading')}</T>
            {(none || gone) && <Button kind="outline" label={t('back')} onPress={back} />}
          </Tile>
        </View>
      </View>
    );
  }

  const enter = page.enter;
  return (
    <View style={s.screen}>
      {header}
      <ScrollView contentContainerStyle={s.page}>
        <View style={s.section}>
          <View style={s.head}>
            <View style={s.headTop}>
              <Text style={[s.h2, { flexShrink: 1 }]} numberOfLines={2}>{page.name}</Text>
              <View style={s.tags}>
                {page.mine && <Tag label={t('yours')} tone="navy" />}
                <Tag label={page.mark} tone={page.state === 'LIVE' ? 'live' : 'outline'} />
              </View>
            </View>
            {page.line ? <DotLine line={page.line} style={s.line} /> : null}
          </View>
          <Score page={page} narrow={width < NARROW_UNDER} />
          {enter && (
            // Before the match's tee time its holes are not open yet: the button says when they will be.
            <View style={s.enter}>
              <Button
                label={enter.opens ? `${t('mpEnterScore')} · ${enter.opens}` : t('mpEnterScore')} off={enter.opens !== null}
                onPress={() => openOnV1(enter.path)}
              />
            </View>
          )}
        </View>
        {page.holes.length > 0 && <Holes page={page} size={cellSizeFor(width)} />}
      </ScrollView>
    </View>
  );
}

/**
 * The two sides, and between them how the match stands. The middle is kept
 * narrow, for the sides' sake: what stands under the standing is a line to
 * each part — «THRU 4», «SUDDEN DEATH» — and a long standing is set smaller.
 */
function Score({ page, narrow }: { page: MatchPage; narrow: boolean }) {
  const long = Array.from(page.main).length > LONG_STANDING;
  return (
    // Read out as one line: «Б. Ганболд, Д. Энхжин – Б. Тэмүүлэн, Д. Батсайхан, WELLCOM 1 UP, THRU 2».
    <View style={s.score} accessible accessibilityLabel={page.spoken}>
      <Party side={page.a} k="a" team={page.teams ? page.teams.a : null} narrow={narrow} />
      <View style={s.centre}>
        {page.over ? <Text style={s.small} numberOfLines={2}>{page.over.toUpperCase()}</Text> : null}
        <View style={s.standing}>
          {page.pointer === 'a' && <Pointer to="a" size={12} />}
          <Text style={[s.main, long && s.mainLong]} numberOfLines={2}>{page.main}</Text>
          {page.pointer === 'b' && <Pointer to="b" size={12} />}
        </View>
        {page.under ? page.under.split(' · ').map(part => <Text key={part} style={s.small} numberOfLines={2}>{part.toUpperCase()}</Text>) : null}
      </View>
      <Party side={page.b} k="b" team={page.teams ? page.teams.b : null} narrow={narrow} end />
    </View>
  );
}

/**
 * One side of the match: in a cup the team over its players, in a draw of
 * singles the player. The side's mark stands beside whichever leads — the
 * one its holes wear below.
 */
function Party({ side, k, team, narrow, end = false }: { side: RowSide; k: Side; team: string | null; narrow: boolean; end?: boolean }) {
  const mark = <View style={[s.square, { backgroundColor: TONE[k] }]} />;
  const tone = [side.won && s.nameWon, side.lost && s.nameLost, end && s.toEnd];
  // On the far side every line runs from the row's end towards its middle.
  const lead = [s.lead, end && s.fromEnd];
  // On a narrow phone the mark stands over a player's name, at the side's own edge, and the name has the column's width.
  const over = [s.over, end && { alignItems: 'flex-end' as const }];
  return (
    <View style={s.party}>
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
              <Text style={[team === null ? s.solo : s.name, ...tone, name.you && s.nameYou]} numberOfLines={3}>{name.text}</Text>
            </View>
            {name.you && <You />}
          </View>
        );
      })}
      {side.strokes ? <Text style={[s.strokes, end && s.toEnd]}>{side.strokes}</Text> : null}
    </View>
  );
}

/** The holes, nine to a row: each with the mark of the side that took it, a dash for a halved one, the one being played outlined. */
function Holes({ page, size }: { page: MatchPage; size: number }) {
  return (
    <View style={[s.section, s.holes]}>
      <View style={s.holesHead}>
        <Text style={s.h2} accessibilityRole="header">{t('mpHoles')}</Text>
        {page.legend ? <Text style={s.legend}>{page.legend}</Text> : null}
      </View>
      {/* Read out as one line: «1 ALTAI, 2 Тэнцсэн, 3 ALTAI». */}
      <View style={s.grid} accessible accessibilityLabel={page.holesSpoken || t('mpHoles')}>
        {page.holes.map((row, i) => (
          <View key={i} style={s.gridRow}>
            {row.map(cell => <Cell key={cell.key} cell={cell} size={size} />)}
          </View>
        ))}
      </View>
    </View>
  );
}

function Cell({ cell, size }: { cell: HoleCell; size: number }) {
  const taken = cell.won === 'a' || cell.won === 'b';
  const ink = cell.won === 'a' ? color.white : color.ink;
  return (
    <View
      style={[
        s.cell, { width: size },
        taken && { backgroundColor: TONE[cell.won as Side], borderColor: TONE[cell.won as Side] },
        cell.current && s.cellCurrent,
      ]}
    >
      <Text style={[s.cellNo, { color: cell.won ? ink : color.muted }, cell.current && s.cellNoCurrent]}>{cell.no}</Text>
      {cell.mark ? <Text style={[s.cellMark, { color: ink }]}>{cell.mark}</Text> : null}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  // The screen reaches under the bottom bar: what it scrolls ends clear of the part of the bar that lies over it.
  page: { gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR },
  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: color.white },
  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  h2: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  toEnd: { textAlign: 'right' },

  head: { paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 12, gap: 2 },
  headTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tags: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink, ...numbers },

  score: { paddingHorizontal: PAD_X, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  party: { flex: 1, minWidth: 0, gap: 2 },
  lead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fromEnd: { flexDirection: 'row-reverse' },
  nameLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  named: { flexShrink: 1, minWidth: 0, maxWidth: '100%' },
  over: { gap: 4 },
  square: { flexShrink: 0, width: 12, height: 12, borderRadius: 2 },
  team: { flexShrink: 1, minWidth: 0, fontFamily: font.display, fontSize: 16, lineHeight: 20, letterSpacing: 0.48, color: color.ink },
  // Under a team's name its players are the quieter line; in a draw of singles the player is the side.
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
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
  mainLong: { fontSize: 22, lineHeight: 28 },
  enter: { paddingHorizontal: PAD_X, paddingBottom: 14 },

  holes: { paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 16, gap: 10 },
  holesHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, rowGap: 2 },
  legend: { flexShrink: 1, fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.muted },
  grid: { gap: CELL_GAP },
  gridRow: { flexDirection: 'row', gap: CELL_GAP },
  cell: { height: 38, borderRadius: 3, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  cellCurrent: { borderWidth: 2, borderColor: color.ink },
  cellNo: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, ...numbers },
  cellNoCurrent: { fontFamily: font.display, fontSize: 15, lineHeight: 18, color: color.ink },
  cellMark: { fontFamily: font.textBold, fontSize: 12, lineHeight: 14 },
});
