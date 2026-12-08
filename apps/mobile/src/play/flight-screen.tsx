// A flight of a tournament — its card, read and never written here. Opened
// from the «Флайтууд» tab of the tournament's page (06). Blocks, in order:
// the tournament and what the flight is doing, with the round's day, the tee
// time and the hole it starts from; the way on to enter its strokes, for
// whoever may; a line of totals for each card in it; the card as two tables a
// phone is wide enough for, holes 1–9 and 10–18; what the marks mean.
//
// Everything on it is worked out in src/play/flights-model.ts (flightPage),
// by the rules V1's own flight card stands on (@ubgolf/core/strokeplay:
// spFlightGrid). The tables are the Scorecard's (src/play/card-grid.tsx). A
// line of the totals opens that card's own page (07:
// src/play/player-card-screen.tsx). Entering strokes (10) is still V1's
// page: it opens on V1's site, in the browser inside the app.
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ColorValue } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../data/use-session';
import { openV1 } from '../data/web';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { BackIcon } from '../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { CardGrid, Legend, PAD_X, markScaleFor } from './card-grid';
import { flightAsk, flightPage, type FlightPage, type TotalRow } from './flights-model';
import { You } from './tournament-list';
import type { Tone } from './tournaments-model';
import { useTournament } from './use-tournament';

// Under par is the red one, as golf writes it; a dash for nothing yet is quiet.
const inkOf = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'none' ? color.muted : color.ink);
const openOnV1 = (path: string) => { openV1(path).catch(() => {}); };

export default function FlightScreen() {
  const params = useLocalSearchParams<{ id: string; round?: string; gid?: string }>();
  // What the address names — if it can be a flight of a tournament at all. Nothing else is asked of the database.
  const ask = useMemo(() => flightAsk({ id: params.id, round: params.round, gid: params.gid }), [params.id, params.round, params.gid]);
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const tn = useTournament(ask?.id ?? null);
  const slow = useSlow(ask !== null && tn === undefined, 0);
  const lang = getLang();
  const page = useMemo(
    () => (tn && ask ? flightPage(tn, { viewer: member, round: ask.round, gid: ask.gid, t, lang }) : null),
    [tn, ask, member, lang],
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
        <Text style={s.title} numberOfLines={1} accessibilityRole="header">{page ? page.title : t('tnFlightBare')}</Text>
      </View>
    </View>
  );

  if (!page) {
    // No such tournament; a tournament with no such flight — the draw was made again, or the address is an old one; or still being read.
    const none = ask === null || tn === null;
    const gone = !none && tn !== undefined;
    return (
      <View style={s.screen}>
        {header}
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{none ? t('tnNotFound') : gone ? t('tnFlightNotFound') : t(slow ? 'slowNetwork' : 'loading')}</T>
            {(none || gone) && <Button kind="outline" label={t('back')} onPress={back} />}
          </Tile>
        </View>
      </View>
    );
  }

  const enterPath = page.enterPath;
  const markScale = markScaleFor(width);
  return (
    <View style={s.screen}>
      {header}
      <ScrollView contentContainerStyle={s.page}>
        <View style={[s.section, s.head]}>
          <View style={{ gap: 2 }}>
            <View style={s.headTop}>
              <Text style={[s.h2, { flexShrink: 1 }]} numberOfLines={1}>{page.name}</Text>
              <View style={s.tags}>
                {page.mine && <Tag label={t('yours')} tone="navy" />}
                <Tag label={page.mark} tone={page.state === 'LIVE' ? 'live' : 'outline'} />
              </View>
            </View>
            {page.line ? <Text style={s.line} numberOfLines={2}>{page.line}</Text> : null}
          </View>
          {enterPath && <Button label={t('mpEnterScore')} onPress={() => openOnV1(enterPath)} />}
        </View>

        {page.totals.length > 0 && <Totals page={page} />}
        {page.totals.length > 0 && page.tables.map(table => <CardGrid key={table.key} table={table} markScale={markScale} />)}
        {page.legend && <Legend />}
      </ScrollView>
    </View>
  );
}

/** A line for each card in the flight: who, the total as the board writes it, the holes played, the strokes. */
function Totals({ page }: { page: FlightPage }) {
  const { columns } = page;
  return (
    <View style={s.section}>
      <View style={[s.tr, s.thead]}>
        <Text style={[s.th, s.cName]} numberOfLines={1}>{columns.who.toUpperCase()}</Text>
        <Text style={[s.th, s.cTotal]} numberOfLines={1}>{columns.total.toUpperCase()}</Text>
        <Text style={[s.th, s.cThru]} numberOfLines={1}>{columns.thru.toUpperCase()}</Text>
        {columns.gross !== null && <Text style={[s.th, s.cGross]} numberOfLines={1}>{columns.gross.toUpperCase()}</Text>}
      </View>
      {page.totals.map(row => <TotalLine key={row.key} row={row} />)}
    </View>
  );
}

/** A line of the totals. It leads to the card behind it (07: src/play/player-card-screen.tsx). */
function TotalLine({ row }: { row: TotalRow }) {
  const router = useRouter();
  const card = row.card;
  const quiet = row.quiet || row.out;
  return (
    <Pressable
      accessibilityRole={card ? 'link' : undefined} accessibilityLabel={row.spoken}
      disabled={!card} onPress={() => { if (card) router.push(card); }}
      style={({ pressed }) => [s.tr, s.row, row.you && s.mine, pressed && { opacity: 0.7 }]}
    >
      <View style={[s.cName, s.nameLine]}>
        <Text style={[s.name, row.you && { fontFamily: font.textBold }, quiet && s.nameQuiet]} numberOfLines={1}>{row.name}</Text>
        {row.you && <You />}
      </View>
      <Text style={[s.total, s.cTotal, { color: quiet ? color.muted : inkOf(row.total.tone) }]}>{row.total.text}</Text>
      <Text style={[s.thru, s.cThru]}>{row.thru}</Text>
      {row.gross !== null && <Text style={[s.gross, s.cGross, quiet && { color: color.muted }]}>{row.gross}</Text>}
    </Pressable>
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
  head: { paddingHorizontal: PAD_X, paddingVertical: 14, gap: 12 },
  headTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  tags: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },

  tr: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: PAD_X },
  thead: { height: 30, backgroundColor: color.cell },
  th: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  row: { minHeight: 42, paddingVertical: 4, borderTopWidth: 1, borderTopColor: color.line },
  mine: { backgroundColor: color.ask },
  // The columns: the name with what room is left, the total, the holes played, the strokes.
  cName: { flex: 1, minWidth: 0 },
  cTotal: { width: 46, textAlign: 'right' },
  cThru: { width: 40, textAlign: 'right' },
  cGross: { width: 48, textAlign: 'right' },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  // A pair's better ball, and one who left the tournament.
  nameQuiet: { color: color.muted },
  total: { fontFamily: font.display, fontSize: 19, lineHeight: 22, ...numbers },
  thru: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  gross: { fontFamily: font.displaySemi, fontSize: 15, lineHeight: 20, color: color.ink, ...numbers },
});
