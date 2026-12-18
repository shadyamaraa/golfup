// 07 · Тоглогчийн карт — a card in a tournament, read and never written
// here. Opened from a line of the board (06), from a line of a flight's page,
// and from score entry (10), where a card entered on its own has this for its
// «SCORECARD». Blocks, in order (screen decisions, 07): the navy head — whose
// card it is, the handicap, the division and the flight, and when that
// flight tees off; the strip of the place, the total, the round and the
// holes played; the tabs «Scorecard» and «Статистик»; the rounds to choose
// between, and the button that shares the card.
//   «Scorecard»: the round as two nines — the holes, their pars and stroke
//     indexes, the strokes with their marks, the score running under them —
//     the sums, what the marks mean; «Оноо оруулах» for whoever may enter the
//     card's strokes; a team's or a pair's members; the rows that lead on: a
//     Four-Ball player's pair, the flight's page, the flight's card as a
//     sheet to print.
//   «Статистик»: the rounds played, how the holes read against par, the par
//     threes, fours and fives apart, the two nines, the best hole and the
//     worst, the averages.
//
// Everything on it is worked out in src/play/player-card-model.ts, by the
// rules V1's own card stands on (@ubgolf/core/tournament-card). The same page
// is a team's that plays one ball, and a Four-Ball pair's — its better ball.
// «Оноо оруулах» opens score entry (10: src/score/tournament-score-screen.tsx).
// «Хэвлэх / PDF» prints the card's flight as the flight's own page does
// (src/play/card-print: flightSheet); in a browser it opens V1's sheet.
// The button that shares opens, on a phone, a panel with the card as a
// picture — of the round it is open on — and the two ways to share it
// (src/play/use-picture.tsx; what stands on the picture:
// src/play/card-picture-model.ts); in a browser, and of a card there is no
// picture to make of, it shares the words and the link at once.
//
// The words are the language's the app was opened in: a change of language
// builds every screen anew (src/app/_layout.tsx).
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ColorValue } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '../data/use-session';
import { V1_URL } from '../data/web';
import { getLang, t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { BackIcon, ChevronRightIcon, ShareIcon } from '../ui/icons';
import { Button, IconButton, T, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { useStill } from '../ui/use-still';
import { Legend, Mark, PAD_X, markScaleOf } from './card-grid';
import { cardPicture } from './card-picture-model';
import { flightSheet } from './card-print';
import { flightOver, flightPage, type FlightRoute } from './flights-model';
import {
  cardShare, cardStats, playerCard,
  type CardNine, type CardStats, type MemberRow, type PlayerCard, type RoundChoice, type SumCell,
} from './player-card-model';
import { You } from './tournament-list';
import { cardAsk, cardOver, type CardRoute, type ScoreRoute } from './tournament-model';
import type { Tone } from './tournaments-model';
import { usePaper } from './use-paper';
import { usePicture } from './use-picture';
import { useTournament } from './use-tournament';

type Ask = NonNullable<ReturnType<typeof cardAsk>>;
type TabKey = 'card' | 'stats';
/** One of the row over the card: a round — or, on «Статистик», every round together. */
type Choice = { id: number | 'all'; label: string; on: boolean };

// A nine's columns: what the row is, nine holes sharing what is left, the nine's sum — with a little ground between them.
const LABEL_W = 44;
const SUM_W = 40;
const GAP = 2;

// Under par is the red one, as golf writes it; a dash for nothing yet is quiet.
const inkOf = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'none' ? color.muted : color.ink);
// A figure beside a larger one is the quieter of the two: red under par and ink over it, level par as quiet as nothing yet.
// A bar of «Онооны тархалт» is inked the same way.
const quietInk = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'over' ? color.ink : color.muted);
const said = (list: (number | string | null)[]) => list.map(x => x ?? '–').join(' ');

/**
 * `toEdge`: the page stands over the tabs, with no bottom bar — opened from
 * score entry (10), or from a flight's card that was. It ends clear of the
 * phone's own bottom edge, the pages its rows lead to open over the tabs too,
 * and it has no way on to score entry: that is where «back» leads.
 */
export default function PlayerCardScreen({ toEdge = false }: { toEdge?: boolean }) {
  const params = useLocalSearchParams<{ id: string; pid?: string; round?: string; net?: string }>();
  // What the address names — if it can be a card of a tournament at all. Nothing else is asked of the database.
  const ask = useMemo(
    () => cardAsk({ id: params.id, pid: params.pid, round: params.round, net: params.net }),
    [params.id, params.pid, params.round, params.net],
  );
  // The round and the tab the member chose are that card's own: another card in its place starts as itself.
  return <CardPage key={ask ? `${ask.id}/${ask.pid}` : ''} ask={ask} toEdge={toEdge} />;
}

function CardPage({ ask, toEdge }: { ask: Ask | null; toEdge: boolean }) {
  const { member } = useSession();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tn = useTournament(ask?.id ?? null);
  const slow = useSlow(ask !== null && tn === undefined, 0);
  // The round the member chose — the address's to begin with; none chosen, the round the card is on by itself.
  const [choice, setChoice] = useState<RoundChoice>(ask?.round ?? null);
  const [chosenTab, setTab] = useState<TabKey>('card');
  const card = useMemo(
    () => (tn && ask ? playerCard(tn, { viewer: member, pid: ask.pid, choice, net: ask.net, t }) : null),
    [tn, ask, member, choice],
  );
  // The card's flight on paper, as its own page prints it: laid out by the app on a phone, V1's sheet in a browser.
  const lang = getLang();
  const paper = usePaper(() => {
    const at = card?.sheet;
    const fp = tn && at ? flightPage(tn, { viewer: member, round: at.round, gid: at.gid, t, lang }) : null;
    return fp ? flightSheet(fp, { t, lang, link: fp.printPath ? `${V1_URL}/#${fp.printPath}` : '' }) : null;
  }, card?.printPath ?? null);
  // «Миний үр дүн», «Хуваалцах»: the card as a picture, of the round it is open on, where there is one to make; else the
  // words and the link. The results it stands on are read as they are at that moment.
  const picture = usePicture(
    () => (tn && ask && card ? cardPicture(tn, ask.pid, V1_URL, { round: card.round, now: Date.now(), t, lang }) : null),
    () => (tn && ask ? cardShare(tn, ask.pid, V1_URL, t) : null),
  );
  // A pair's card has no «Статистик»: its members' cards have.
  const tab: TabKey = card?.stats ? chosenTab : 'card';
  const scope = choice === 'all' ? 'all' : card?.round ?? null;
  const stats = useMemo(
    () => (tn && ask && tab === 'stats' && scope !== null ? cardStats(tn, { pid: ask.pid, scope, t }) : null),
    [tn, ask, tab, scope],
  );

  // Opened from the board, from a flight's page or from score entry, that is underneath. Opened by its address alone, the
  // «Тоглох» list is — the stack's anchor (app/(tabs)/play/_layout). With nothing underneath at all, the tournament's page
  // is where it belongs.
  const back = () => {
    if (router.canGoBack()) router.back();
    else if (ask) router.replace({ pathname: '/play/tournament/[id]', params: { id: ask.id } });
    else router.replace('/play');
  };
  const bar = (
    <View style={s.bar}>
      <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
      <Text style={s.barTitle} numberOfLines={1}>{(card ? card.bar : t('spPlayerCard')).toUpperCase()}</Text>
    </View>
  );

  if (!tn || !ask || !card) {
    // An address that names no card. No such tournament. A tournament still being read. Or one with no such card: the
    // roster was changed, or the address is an old one.
    const reading = ask !== null && tn === undefined;
    const words = reading ? t(slow ? 'slowNetwork' : 'loading') : ask !== null && tn === null ? t('tnNotFound') : t('tnCardNotFound');
    return (
      <View style={s.screen}>
        <View style={[s.header, { paddingTop: top }]}>{bar}</View>
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{words}</T>
            {!reading && <Button kind="outline" label={t('back')} onPress={back} />}
          </Tile>
        </View>
      </View>
    );
  }

  // Over the tabs, what a row leads to opens over them as well.
  const open = (route: CardRoute) => router.push(toEdge ? cardOver(route) : route);
  const openFlight = (route: FlightRoute) => router.push(toEdge ? flightOver(route) : route);
  const enter = toEdge ? null : card.enter;
  // Under the bottom bar the page ends clear of the part of the bar that lies over it; over the tabs, of the phone's own edge.
  const page = [s.page, { paddingBottom: 24 + (toEdge ? bottom : UNDER_BAR) }];
  const choices: Choice[] = tab === 'stats' ? stats?.scopes ?? [] : card.rounds.map(r => ({ id: r.n, label: r.label, on: r.on }));
  return (
    <View style={s.screen}>
      <View style={[s.header, s.headerFull, { paddingTop: top }]}>
        {bar}
        <View style={s.hero}>
          <View style={s.avatar}><Text style={s.avatarText}>{card.initials}</Text></View>
          <View style={s.heroWords}>
            <Text style={s.heroName} numberOfLines={2} accessibilityRole="header">{card.name}</Text>
            {card.line ? <Text style={s.heroLine} numberOfLines={1}>{card.line}</Text> : null}
            {card.start ? <Text style={s.heroLine} numberOfLines={1}>{card.start}</Text> : null}
          </View>
        </View>
      </View>

      {/* Read out as one line: «Байр T5, Нийт −1, R2 −2, Нүх 12». */}
      <View style={s.strip} accessible accessibilityLabel={card.spoken}>
        {card.strip.map((c, i) => (
          <View key={c.key} style={[s.stripCell, i > 0 && s.cellRule]}>
            <Text style={s.caption} numberOfLines={1}>{c.label.toUpperCase()}</Text>
            <Text style={[s.stripValue, { color: inkOf(c.tone) }]} numberOfLines={1}>{c.value}</Text>
          </View>
        ))}
      </View>

      {card.stats && (
        <View style={s.tabs} accessibilityRole="tablist">
          <TabButton label={t('scorecard')} on={tab === 'card'} onPress={() => setTab('card')} />
          <TabButton label={t('statsTab')} on={tab === 'stats'} onPress={() => setTab('stats')} />
        </View>
      )}

      <View style={s.tools}>
        {choices.length > 0 ? <Choices items={choices} onChoose={setChoice} /> : <View />}
        <Pressable accessibilityRole="button" onPress={picture.start} style={({ pressed }) => [s.share, pressed && { opacity: 0.7 }]}>
          <ShareIcon size={18} color={color.navy} />
          <Text style={s.shareText} numberOfLines={1}>{card.shareLabel}</Text>
        </Pressable>
      </View>

      {tab === 'stats' ? (
        <ScrollView key="stats" contentContainerStyle={page}>
          {/* A round of the list is the way to its card. */}
          {stats && <Stats stats={stats} onRound={(round) => { setChoice(round); setTab('card'); }} />}
        </ScrollView>
      ) : (
        <ScrollView key="card" contentContainerStyle={page}>
          <CardTab card={card} width={width} enter={enter} onEnter={route => router.push(route)} onOpen={open} onFlight={openFlight} onPrint={paper.start} />
        </ScrollView>
      )}
      <Overlay onClose={() => { paper.close(); picture.close(); }}>{paper.sheet ?? picture.sheet}</Overlay>
    </View>
  );
}

function TabButton({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="tab" aria-selected={on} onPress={onPress} style={s.tab}>
      <Text style={[s.tabText, on && { color: color.ink }]} numberOfLines={1}>{label.toUpperCase()}</Text>
      {on && <View style={s.tabLine} />}
    </Pressable>
  );
}

/**
 * The rounds to choose between, as buttons joined in a row. Where they do
 * not fit beside the button that shares — nine rounds, a narrow phone — none
 * is squeezed: the row slides sideways, and brings the chosen one into sight.
 */
function Choices({ items, onChoose }: { items: Choice[]; onChoose: (id: number | 'all') => void }) {
  const still = useStill();
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where each button stands in the row; how wide the row is, and all the buttons together.
  const spots = useRef<Record<string, { x: number; width: number }>>({});
  const size = useRef({ row: 0, all: 0 });
  const on = items.find(item => item.on)?.id ?? null;
  const show = useCallback((animated: boolean) => {
    const spot = on === null ? undefined : spots.current[String(on)];
    const { row: seen, all } = size.current;
    if (!seen) return;
    // The chosen one in the middle, as far as the row's two ends allow; a row that holds every button does not slide.
    const x = !spot || all <= seen ? 0 : Math.max(0, Math.min(all - seen, spot.x + spot.width / 2 - seen / 2));
    row.current?.scrollTo({ x, animated });
  }, [on]);
  useEffect(() => { show(!still); }, [show, still]);
  const last = items.length - 1;
  return (
    <ScrollView
      ref={row} horizontal bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false} style={s.choices}
      onLayout={(e) => { size.current.row = e.nativeEvent.layout.width; show(false); }}
      onContentSizeChange={(all) => { size.current.all = all; show(false); }}
    >
      {items.map((item, i) => (
        <Pressable
          key={item.id} accessibilityRole="button" accessibilityState={{ selected: item.on }} onPress={() => onChoose(item.id)}
          onLayout={(e) => { spots.current[String(item.id)] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }; }}
          style={[s.segment, i === 0 && s.segmentFirst, i > 0 && s.segmentNext, i === last && s.segmentLast, item.on && s.segmentOn]}
        >
          <Text style={[s.segmentText, item.on && { color: color.white }]}>{item.label.toUpperCase()}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

// ---- «Scorecard» ----

function CardTab({ card, width, enter, onEnter, onOpen, onFlight, onPrint }: {
  card: PlayerCard; width: number;
  /** The way on to score entry (10), where the page has one. */
  enter: ScoreRoute | null; onEnter: (route: ScoreRoute) => void;
  onOpen: (route: CardRoute) => void; onFlight: (route: FlightRoute) => void; onPrint: () => void;
}) {
  const { printPath } = card;
  // A row is one that leads somewhere.
  const teamCard = card.team?.route ?? null;
  const team = teamCard && card.team ? { ...card.team, route: teamCard } : null;
  const flightPage = card.flight?.route ?? null;
  const flight = flightPage && card.flight ? { ...card.flight, route: flightPage } : null;
  // A hole's column: what the nine's own columns and the ground between the eleven leave.
  const markScale = markScaleOf((width - 2 * PAD_X - LABEL_W - SUM_W - 10 * GAP) / 9);
  return (
    <>
      {card.warn && <Tile><T kind="muted">{card.warn}</T></Tile>}
      {card.note && <Tile><T kind="muted">{card.note}</T></Tile>}
      {card.nines.map(nine => <Nine key={nine.key} nine={nine} markScale={markScale} />)}
      <Sums cells={card.sums} />
      {card.legend && <Legend />}
      {/* Under the card, which is what the page is opened for: the design draws the card first, and so it stands. */}
      {enter && <Tile><Button label={t('mpEnterScore')} onPress={() => onEnter(enter)} /></Tile>}
      {card.members.length > 0 && <Members rows={card.members} onOpen={onOpen} />}
      {(team || flight || printPath) && (
        <View style={s.rows}>
          {team && <NavRow first title={team.name} sub={team.sub} onPress={() => onOpen(team.route)} />}
          {flight && <NavRow first={!team} title={flight.title} sub={flight.sub} onPress={() => onFlight(flight.route)} />}
          {printPath && <NavRow first={!team && !flight} leaves title={t('scPrint')} onPress={onPrint} />}
        </View>
      )}
    </>
  );
}

/**
 * One nine of the card, as the design draws it: the holes, their pars and
 * stroke indexes, the strokes — each with the mark of what it is against par
 * — and under them how the round stood after every hole played. The last
 * column is the nine's: its par, its strokes, and how the round stood at its
 * end once its last hole is in. A tournament played for points has them hole
 * by hole in a row of their own.
 */
function Nine({ nine, markScale }: { nine: CardNine; markScale: number }) {
  const { pars, si, running, points } = nine;
  const strokes = `${t('spScoreRow')}: ${said(nine.cells.map(c => c.strokes))}${nine.total === null ? '' : ` · ${nine.sum} ${nine.total}`}`;
  return (
    <View style={s.nine}>
      <View style={[s.gridRow, { height: 24 }]} accessible accessibilityLabel={`${t('scHole')}: ${said(nine.holes)}`}>
        <RowLabel text={t('scHole').toUpperCase()} />
        {nine.holes.map(n => <View key={n} style={[s.gridCell, s.shade]}><Text style={s.holeNo}>{n}</Text></View>)}
        <View style={[s.sumCol, s.sumHead]}><Text style={s.sumHeadText}>{nine.sum}</Text></View>
      </View>
      {pars && (
        <View style={[s.gridRow, { height: 22 }]} accessible accessibilityLabel={`${t('par')}: ${said(pars)}${nine.parTotal === null ? '' : ` · ${nine.sum} ${nine.parTotal}`}`}>
          <RowLabel text={t('par').toUpperCase()} />
          {pars.map((p, i) => <View key={nine.holes[i]} style={s.gridCell}><Text style={s.parNo}>{p ?? ''}</Text></View>)}
          <View style={s.sumCol}><Text style={s.parSum}>{nine.parTotal ?? ''}</Text></View>
        </View>
      )}
      {si && (
        <View style={[s.gridRow, { height: 22 }]} accessible accessibilityLabel={`SI: ${said(si)}`}>
          <RowLabel text="SI" />
          {si.map((x, i) => <View key={nine.holes[i]} style={s.gridCell}><Text style={s.siNo}>{x ?? ''}</Text></View>)}
          <View style={s.sumCol} />
        </View>
      )}
      <View style={[s.gridRow, { height: 34 }]} accessible accessibilityLabel={strokes}>
        <RowLabel text={t('spScoreRow').toUpperCase()} />
        {nine.cells.map((cell, i) => <View key={nine.holes[i]} style={s.gridCell}><Mark cell={cell} scale={markScale} /></View>)}
        <View style={s.sumCol}><Text style={s.strokesSum}>{nine.total ?? ''}</Text></View>
      </View>
      {running && (
        <View style={[s.gridRow, { height: 20 }]} accessible accessibilityLabel={`±: ${said(running.map(r => r && r.text))}`}>
          <RowLabel text="±" />
          {running.map((r, i) => (
            <View key={nine.holes[i]} style={s.gridCell}>
              {r && <Text style={[s.runNo, { color: quietInk(r.tone) }]} numberOfLines={1}>{r.text}</Text>}
            </View>
          ))}
          <View style={s.sumCol}>
            {nine.runningEnd && <Text style={[s.runSum, { color: quietInk(nine.runningEnd.tone) }]} numberOfLines={1}>{nine.runningEnd.text}</Text>}
          </View>
        </View>
      )}
      {points && (
        <View style={[s.gridRow, { height: 22 }]} accessible accessibilityLabel={`STB: ${said(points)}${nine.pointsTotal === null ? '' : ` · ${nine.sum} ${nine.pointsTotal}`}`}>
          <RowLabel text="STB" />
          {points.map((p, i) => <View key={nine.holes[i]} style={s.gridCell}><Text style={s.pointsNo}>{p ?? ''}</Text></View>)}
          <View style={s.sumCol}><Text style={s.pointsSum}>{nine.pointsTotal ?? ''}</Text></View>
        </View>
      )}
    </View>
  );
}

function RowLabel({ text }: { text: string }) {
  return <View style={s.labelCol}><Text style={s.caption} numberOfLines={1}>{text}</Text></View>;
}

/** «OUT 35 −1», «IN 12 −1», «НИЙТ 47 −2»: the strokes entered, and how they stand against par. */
function Sums({ cells }: { cells: SumCell[] }) {
  return (
    <View style={s.sums}>
      {cells.map((c, i) => (
        <View key={c.key} style={[s.sumCell, i > 0 && s.cellRule]} accessible accessibilityLabel={[`${c.label} ${c.strokes}`, c.toPar?.text].filter(Boolean).join(', ')}>
          <Text style={s.caption} numberOfLines={1}>{c.label.toUpperCase()}</Text>
          <View style={s.sumLine}>
            <Text style={s.sumValue}>{c.strokes}</Text>
            {c.toPar && <Text style={[s.sumToPar, { color: quietInk(c.toPar.tone) }]}>{c.toPar.text}</Text>}
          </View>
        </View>
      ))}
    </View>
  );
}

/** A team's members, or a pair's — a pair's each with their own round, and the way to their own card. */
function Members({ rows, onOpen }: { rows: MemberRow[]; onOpen: (route: CardRoute) => void }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle} accessibilityRole="header">{t('tnCardMembers')}</Text>
      {rows.map(m => {
        const route = m.route;
        return (
          <Pressable
            key={m.key} accessibilityRole={route ? 'link' : undefined} accessibilityLabel={m.spoken}
            disabled={!route} onPress={() => { if (route) onOpen(route); }}
            style={({ pressed }) => [s.row, s.member, m.you && s.mine, pressed && { opacity: 0.7 }]}
          >
            <View style={s.who}>
              <View style={s.nameLine}>
                <Text style={[s.name, m.you && { fontFamily: font.textBold }]} numberOfLines={1}>{m.name}</Text>
                {m.you && <You />}
              </View>
              {m.hcp ? <Text style={s.sub}>{m.hcp}</Text> : null}
            </View>
            {m.score && <Text style={[s.figure, s.memberScore, { color: inkOf(m.score.tone) }]}>{m.score.text}</Text>}
            {m.score && <Text style={[s.aside, s.memberThru]} numberOfLines={1}>{m.thru ?? ''}</Text>}
            {route && <ChevronRightIcon color={color.muted} />}
          </Pressable>
        );
      })}
    </View>
  );
}

// ---- «Статистик» ----

function Stats({ stats, onRound }: { stats: CardStats; onRound: (round: number) => void }) {
  if (stats.empty) return <Tile><T kind="muted">{stats.empty}</T></Tile>;
  return (
    <>
      <View style={s.section}>
        <Text style={s.sectionTitle} accessibilityRole="header">{t('spRoundsPlayed')}</Text>
        {stats.rounds.map(r => (
          <Pressable
            key={r.key} accessibilityRole="button" accessibilityLabel={r.spoken} onPress={() => onRound(r.round)}
            style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}
          >
            <Text style={[s.name, s.roundName]}>{r.label}</Text>
            <Text style={[s.figure, s.roundStrokes]}>{r.strokes}</Text>
            <Text style={[s.toPar, s.roundToPar, { color: quietInk(r.toPar.tone) }]}>{r.toPar.text}</Text>
            <Text style={[s.aside, s.roundThru]} numberOfLines={1}>{r.thru}</Text>
            <ChevronRightIcon color={color.muted} />
          </Pressable>
        ))}
      </View>

      {stats.dist.length > 0 && (
        <Tile title={t('spScoreDist')}>
          <View style={s.bars}>
            {stats.dist.map(b => (
              <View key={b.key} style={s.barRow} accessible accessibilityLabel={`${b.label} ${b.count}`}>
                <Text style={[s.name, s.barLabel]} numberOfLines={1}>{b.label}</Text>
                <Text style={[s.figure, s.barCount]} numberOfLines={1}>{b.count}</Text>
                <View style={s.barTrack}>
                  <View style={[s.barFill, { width: `${Math.round(b.share * 100)}%`, backgroundColor: quietInk(b.tone) }]} />
                </View>
              </View>
            ))}
          </View>
        </Tile>
      )}

      {stats.byPar.length > 0 && (
        <View style={s.section}>
          <Text style={s.sectionTitle} accessibilityRole="header">{t('spByPar')}</Text>
          {stats.byPar.map(p => (
            <View key={p.key} style={s.row} accessible accessibilityLabel={[p.label, p.avg, p.toPar.text, p.holes].join(', ')}>
              <Text style={[s.name, { flex: 1 }]} numberOfLines={1}>{p.label}</Text>
              <Text style={[s.figure, s.parAvg]}>{p.avg}</Text>
              <Text style={[s.toPar, s.parToPar, { color: quietInk(p.toPar.tone) }]}>{p.toPar.text}</Text>
              <Text style={[s.aside, s.parHoles]} numberOfLines={1}>{p.holes}</Text>
            </View>
          ))}
        </View>
      )}

      <Sums cells={stats.nines} />

      {stats.holes.length > 0 && (
        <View style={s.section}>
          {stats.holes.map((h, i) => (
            <View key={h.key} style={[s.row, i === 0 && s.rowFirst]} accessible accessibilityLabel={h.spoken}>
              <View style={s.who}>
                <Text style={s.sub}>{h.caption}</Text>
                <Text style={s.name} numberOfLines={1}>{h.where}</Text>
              </View>
              <Text style={s.figure}>{h.strokes}</Text>
              <Text style={[s.toPar, { color: quietInk(h.tone) }]}>{h.word}</Text>
              {h.round && <Text style={s.aside}>{h.round}</Text>}
            </View>
          ))}
        </View>
      )}

      {stats.lines.length > 0 && (
        <View style={s.section}>
          {stats.lines.map((line, i) => (
            <View key={line.key} style={[s.row, i === 0 && s.rowFirst]} accessible accessibilityLabel={[line.label, line.value, line.sub].filter(Boolean).join(', ')}>
              <View style={s.who}>
                <Text style={s.name} numberOfLines={1}>{line.label}</Text>
                {line.sub ? <Text style={s.sub} numberOfLines={1}>{line.sub}</Text> : null}
              </View>
              <Text style={s.figure}>{line.value}</Text>
            </View>
          ))}
        </View>
      )}

      {stats.note && <Tile><T kind="muted">{stats.note}</T></Tile>}
    </>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  // The screen reaches under the bottom bar: what it scrolls ends clear of the part of the bar that lies over it.
  page: { gap: 8, paddingTop: 8 },

  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  headerFull: { paddingBottom: 14 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 12 },
  barTitle: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  hero: { paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { flexShrink: 0, width: 48, height: 48, borderRadius: 4, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: font.textBold, fontSize: 16, lineHeight: 20, color: color.navy },
  heroWords: { flex: 1, minWidth: 0, gap: 2 },
  heroName: { fontFamily: font.display, fontSize: 26, lineHeight: 30, letterSpacing: 0.26, color: color.white, textTransform: 'uppercase' },
  heroLine: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },

  // The small upper-case word over a figure, and before a row of the card.
  caption: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  cellRule: { borderLeftWidth: 1, borderLeftColor: color.line },
  strip: { height: 64, flexDirection: 'row', backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  stripCell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  stripValue: { fontFamily: font.display, fontSize: 26, lineHeight: 28, color: color.ink, ...numbers },

  tabs: { height: 44, flexDirection: 'row', backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  tab: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tabText: { fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  tabLine: { position: 'absolute', left: 16, right: 16, bottom: 0, height: 3, backgroundColor: color.accent },

  tools: {
    height: 56, paddingHorizontal: PAD_X, backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  // The row takes the room the button leaves, and no more height than its buttons.
  choices: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  segment: { height: touch, minWidth: 56, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.field, backgroundColor: color.white },
  segmentFirst: { borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  // Two that touch share the line between them.
  segmentNext: { marginLeft: -1 },
  segmentLast: { borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  segmentOn: { backgroundColor: color.navy, borderColor: color.navy, zIndex: 1 },
  segmentText: { fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.ink },
  share: {
    flexShrink: 0, height: touch, paddingHorizontal: 12, borderRadius: radius.button, borderWidth: 1, borderColor: color.navy, backgroundColor: color.white,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  shareText: { fontFamily: font.textBold, fontSize: 13, color: color.navy },

  nine: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X, paddingVertical: 14, gap: GAP },
  gridRow: { flexDirection: 'row', gap: GAP },
  labelCol: { width: LABEL_W, justifyContent: 'center' },
  gridCell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  shade: { backgroundColor: color.cell },
  sumCol: { width: SUM_W, alignItems: 'center', justifyContent: 'center', backgroundColor: color.cell },
  sumHead: { backgroundColor: color.navy },
  sumHeadText: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, letterSpacing: 0.48, color: color.white },
  holeNo: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  parNo: { fontFamily: font.displaySemi, fontSize: 13, lineHeight: 16, color: color.muted, ...numbers },
  parSum: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  siNo: { fontFamily: font.displaySemi, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  strokesSum: { fontFamily: font.display, fontSize: 17, lineHeight: 20, color: color.ink, ...numbers },
  // The condensed face: «+12» has a narrow phone's column to stand in.
  runNo: { fontFamily: font.displaySemi, fontSize: 12, lineHeight: 16, ...numbers },
  runSum: { fontFamily: font.display, fontSize: 12, lineHeight: 16, ...numbers },
  pointsNo: { fontFamily: font.displaySemi, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },
  pointsSum: { fontFamily: font.display, fontSize: 13, lineHeight: 16, color: color.ink, ...numbers },

  sums: { height: 66, flexDirection: 'row', backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  sumCell: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  sumLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  sumValue: { fontFamily: font.display, fontSize: 24, lineHeight: 28, color: color.ink, ...numbers },
  sumToPar: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, ...numbers },

  // A list under a title: a line across the tile between its rows.
  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  sectionTitle: { paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 10, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  rows: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X },
  row: { minHeight: touch, paddingHorizontal: PAD_X, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  rowFirst: { borderTopWidth: 0 },
  mine: { backgroundColor: color.ask },
  who: { flex: 1, minWidth: 0 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  figure: { fontFamily: font.display, fontSize: 19, lineHeight: 22, color: color.ink, ...numbers },
  toPar: { fontFamily: font.textBold, fontSize: 13, lineHeight: 18, ...numbers },
  aside: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },

  member: { minHeight: 52 },
  memberScore: { width: 46, textAlign: 'right' },
  memberThru: { width: 56, textAlign: 'right' },

  roundName: { width: 40, flexShrink: 0 },
  roundStrokes: { width: 40 },
  roundToPar: { width: 40 },
  roundThru: { flex: 1, minWidth: 0, textAlign: 'right' },

  bars: { gap: 10 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  barLabel: { width: 68, flexShrink: 0 },
  // Nine rounds are 162 holes: three figures have their room.
  barCount: { width: 38, textAlign: 'right' },
  barTrack: { flex: 1, minWidth: 0, height: 8, borderRadius: 2, backgroundColor: color.cell, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 2 },

  parAvg: { width: 52, textAlign: 'right' },
  parToPar: { width: 52, textAlign: 'right' },
  parHoles: { width: 68, textAlign: 'right' },
});
