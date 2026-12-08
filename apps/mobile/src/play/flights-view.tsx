// The «Флайтууд» tab of a tournament's page (06): the flights on the course,
// those still to tee off and those that are in, each a card that says how
// its players stand, and opens the flight's own page — its card, hole by hole.
//
// Everything on it is worked out in src/play/flights-model.ts, by V1's rules
// (@ubgolf/core/tournament-flights). Nothing is written here. Whoever may
// enter a flight's strokes has the way to V1's page for it, where they are
// entered until the app enters them (10).
import { memo, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { useRouter } from 'expo-router';
import type { Tournament } from '../data/tournaments';
import { openV1 } from '../data/web';
import { t, type Lang } from '../i18n';
import { color, font, touch } from '../theme/tokens';
import { ChevronDownIcon, ChevronRightIcon, ChevronUpIcon } from '../ui/icons';
import { T, Tag, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { FlightHead, FlightLink, flightFrame } from './flight-card';
import { flightsTab, type FlightItem, type FlightRound, type FlightRow, type FlightShelf } from './flights-model';
import type { PageViewer } from './tournament-model';
import type { Tone } from './tournaments-model';

const PAD_X = 16;
// Under par is the red one, as golf writes it; a dash for nothing yet is quiet.
const inkOf = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'none' ? color.muted : color.ink);

type Props = {
  tn: Tournament; viewer: PageViewer; lang: Lang;
  /** This tab is the one chosen. */
  shown: boolean;
  /** To the «Хуваарь» tab, where every flight of a round is: opened at that round. */
  onSchedule: (round: number | null) => void;
};

// A tab that is not the one chosen is not drawn again: it stays as the member
// left it — what was unfolded — and catches up when it is chosen.
const asLeft = (was: Props, is: Props) => !was.shown && !is.shown;

export const FlightsView = memo(function FlightsView({ tn, viewer, lang, onSchedule }: Props) {
  const router = useRouter();
  // The finished rounds the member unfolded: they stay open while scores come in.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const tab = useMemo(() => flightsTab(tn, { viewer, t, lang }), [tn, viewer, lang]);
  const open = (flight: FlightItem) => { if (flight.route) router.push(flight.route); };
  const fold = (key: string) => setOpened(was => ({ ...was, [key]: !was[key] }));
  return (
    <ScrollView contentContainerStyle={s.page}>
      {tab.shelves.length === 0 && <Tile><T kind="muted">{t('tnNoDraw')}</T></Tile>}
      {tab.shelves.map(shelf => (
        <Shelf key={shelf.state} shelf={shelf} opened={opened} onFold={fold} onOpen={open} onSchedule={onSchedule} />
      ))}
    </ScrollView>
  );
}, asLeft);

function Shelf({ shelf, opened, onFold, onOpen, onSchedule }: {
  shelf: FlightShelf; opened: Record<string, boolean>; onFold: (key: string) => void; onOpen: (flight: FlightItem) => void;
  onSchedule: (round: number | null) => void;
}) {
  const rest = shelf.rest;
  return (
    <View style={s.shelf}>
      <View style={s.shelfHead}>
        {/* Read out as one heading: «Шууд, 2 флайт». */}
        <View style={s.shelfTitle} accessible accessibilityRole="header" accessibilityLabel={`${shelf.mark}, ${shelf.count}`}>
          <Tag label={shelf.mark} tone={shelf.state === 'LIVE' ? 'live' : 'outline'} />
          <Text style={s.count} numberOfLines={1}>{shelf.count}</Text>
        </View>
        {shelf.side ? <Text style={s.side} numberOfLines={1}>{shelf.side}</Text> : null}
      </View>
      {shelf.rounds.map((round, i) => (
        <Round
          key={round.key} round={round} open={!!opened[round.key]} onFold={() => onFold(round.key)} onOpen={onOpen}
          afterFold={i > 0 && !!shelf.rounds[i - 1].fold}
        />
      ))}
      {rest && (
        <Pressable accessibilityRole="button" onPress={() => onSchedule(shelf.restRound)} style={({ pressed }) => [s.rest, pressed && { opacity: 0.6 }]}>
          <Text style={s.restText} numberOfLines={1}>{rest}</Text>
          <ChevronRightIcon color={color.muted} />
        </Pressable>
      )}
    </View>
  );
}

function Round({ round, open, onFold, onOpen, afterFold }: {
  round: FlightRound; open: boolean; onFold: () => void; onOpen: (flight: FlightItem) => void;
  /** The round before this one is behind its row: a line is drawn between the two. */
  afterFold: boolean;
}) {
  const cards = round.flights.map(f => <FlightCard key={f.key} flight={f} onOpen={() => onOpen(f)} />);
  if (round.fold) {
    // A round with every card in: behind one row until it is opened.
    return (
      <View>
        <Pressable
          accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`${round.label ?? ''}, ${round.fold}`}
          onPress={onFold} style={({ pressed }) => [s.fold, pressed && { opacity: 0.6 }]}
        >
          <Text style={s.foldLabel} numberOfLines={1}>{round.label}</Text>
          <Text style={s.foldCount}>{round.fold}</Text>
          {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
        </Pressable>
        {open && <View style={s.unfolded}>{cards}</View>}
      </View>
    );
  }
  return (
    <View>
      {round.label ? <Text style={[s.roundLine, afterFold && s.roundLineApart]} accessibilityRole="header">{round.label}</Text> : null}
      {cards}
    </View>
  );
}

/** A flight: its head, a row for each of its cards, and — for whoever may enter its strokes — the way to V1's page for that. */
function FlightCard({ flight: f, onOpen }: { flight: FlightItem; onOpen: () => void }) {
  const enterPath = f.enterPath;
  // While a flight is on the course its rows say how far each has got, and one who left the tournament says so
  // whatever the flight is doing: a column kept for all the rows, so the scores stand in line.
  const far = f.rows.some(row => row.thru !== null);
  return (
    <View style={flightFrame}>
      <Pressable
        accessibilityRole="button" accessibilityLabel={f.spoken} disabled={!f.route} onPress={onOpen}
        style={({ pressed }) => pressed && { opacity: 0.7 }}
      >
        <FlightHead title={f.title} mine={f.mine} teeTime={f.teeTime} from={f.from} />
        {f.rows.map(row => <Row key={row.key} row={row} far={far} />)}
      </Pressable>
      {enterPath && <FlightLink label={t('mpEnterScore')} onPress={() => { openV1(enterPath).catch(() => {}); }} />}
    </View>
  );
}

function Row({ row, far }: { row: FlightRow; far: boolean }) {
  const score = row.score;
  return (
    <View style={s.row}>
      <Text style={[s.name, row.quiet && s.nameQuiet, row.out && { color: color.muted }]} numberOfLines={1}>{row.name}</Text>
      {score && (
        <View style={s.score}>
          <Text style={[s.scoreText, { color: row.out || row.quiet ? color.muted : inkOf(score.tone) }]}>{score.text}</Text>
          {score.unit ? <Text style={s.unit}>{score.unit}</Text> : null}
        </View>
      )}
      {far && <Text style={s.thru} numberOfLines={1}>{row.thru ?? ''}</Text>}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  page: { gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR },
  shelf: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X, paddingBottom: 6 },
  shelfHead: { height: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shelfTitle: { flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: { flexShrink: 1, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  side: { flexShrink: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  roundLine: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, paddingBottom: 8 },
  roundLineApart: { borderTopWidth: 1, borderTopColor: color.line, paddingTop: 12 },
  fold: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  foldLabel: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  foldCount: { flexShrink: 0, fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, ...numbers },
  unfolded: { paddingTop: 2 },
  rest: { minHeight: touch, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  restText: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.ink },

  row: { minHeight: 38, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  name: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  // A pair's better ball: nobody's own card.
  nameQuiet: { fontFamily: font.textMedium, color: color.muted },
  score: { flexShrink: 0, minWidth: 46, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'flex-end', gap: 4 },
  scoreText: { fontFamily: font.display, fontSize: 19, lineHeight: 22, ...numbers },
  unit: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  thru: { flexShrink: 0, width: 52, textAlign: 'right', fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
});
