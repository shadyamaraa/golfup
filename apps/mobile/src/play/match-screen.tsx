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
// 11's, the screen the holes are entered on (src/score/match-score-screen),
// which the way on leads to; the two sides and the standing are drawn by the
// same piece there and here (src/play/match-standing).
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../data/use-session';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { Button, DotLine, IconButton, T, Tag, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { matchAsk, matchPage, type HoleCell, type MatchPage, type Side } from './match-model';
import { NARROW_UNDER, Standing, TONE } from './match-standing';
import { useTournament } from './use-tournament';

// The screen's side padding.
const PAD_X = 16;
// Nine holes to a row, with this much between two cells; the rows are no wider than a large phone's.
const CELL_GAP = 4;
const ROW_MAX = 420;
const cellSizeFor = (width: number) => Math.floor((Math.min(width, ROW_MAX) - 2 * PAD_X - 8 * CELL_GAP) / 9);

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
          <Standing score={page} narrow={width < NARROW_UNDER} />
          {enter && (
            // Before the match's tee time its holes are not open yet: the button says when they will be.
            <View style={s.enter}>
              <Button
                label={enter.opens ? `${t('mpEnterScore')} · ${enter.opens}` : t('mpEnterScore')} off={enter.opens !== null}
                onPress={() => router.push(enter.route)}
              />
            </View>
          )}
        </View>
        {page.holes.length > 0 && <Holes page={page} size={cellSizeFor(width)} />}
      </ScrollView>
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

  head: { paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 12, gap: 2 },
  headTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tags: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink, ...numbers },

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
