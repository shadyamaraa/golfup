// 10 · Оноо оруулах: тэмцээн — a flight's strokes in a stroke-play
// tournament, a hole at a time; or one card's, in a round that is not drawn
// for it. Blocks, top to bottom (screen decisions, 10): the navy head — the
// tournament, the round and the flight, how far round, and the hole with its
// par and stroke index between the arrows to the holes before and after it
// in the order the flight plays them; the band with the tee time and how
// long the flight has been out; a row a card, with its live place, the
// stepper and the round so far; a Four-Ball's pairs and two teams read as a
// match; the strip of holes with the line that says the strokes are saved;
// and, held at the bottom edge, the card to read, the next hole and the
// leaders of the board. Over it come the holes to step to, the whole board,
// and the round's summary once every card is in. The screen stands over the
// tabs, with no bottom bar.
//
// What is entered here is real: a tap writes that hole to the tournament at
// once, where V1's scorer and boards read it (src/data/tournament-scores), by
// the rules V1's pages follow (@ubgolf/core/tournament-score). The database
// takes a tournament's strokes from a phone in the club's list of devices,
// so the steppers wait until the phone is known to be listed
// (src/score/use-device); a stroke the database refuses all the same is
// said, and is not sent again by itself.
//
// The app writes the strokes, and nothing else of the round. V1 also turns a
// finished card of a member with a GHIN® number into a round for its own
// index; V2 works out no handicap of its own (docs/handicap-terms.md) and
// leaves that alone.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isRefusal } from '@ubgolf/core/device-access';
import type { Member } from '../data/session';
import type { Tournament } from '../data/tournaments';
import { onConnected, onUnsentStrokes, saveTournamentStroke } from '../data/tournament-scores';
import { useSession } from '../data/use-session';
import { t } from '../i18n';
import { scoreAsk } from '../play/tournament-model';
import { useLiveTournament } from '../play/use-tournament';
import { color, font, radius, touch } from '../theme/tokens';
import { ArrowRightIcon, BackIcon, ChevronRightIcon, PennantIcon } from '../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../ui/kit';
import { Overlay } from '../ui/sheet';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { HoleMapRow } from './hole-map';
import { HoleMapFrame } from './hole-map-frame';
import { EdgeStrip, HoleStrip, SaveLine, SaveNote, rowFit } from './parts';
import { saveState } from './score-model';
import { HolesSheet } from './sheets';
import { CardRow, DeviceBand, MatchLine, Pairs, TeeBand } from './tournament-parts';
import { BOARD_LINES, deviceNote, placeLines, scorePage, scoreReading, tapOf, type Asked, type ScorePage } from './tournament-score-model';
import { BoardSheet, SummarySheet } from './tournament-sheets';
import { useDevice } from './use-device';
import { usePlaceMoves } from './use-place-moves';

/** What is up over the screen: the holes to step to, the whole board, the round's summary, or the hole's map, at the address it was opened with. */
type Over = 'holes' | 'board' | 'summary' | { map: string };
// A connection that is only being made, or gone for a moment, is not worth a warning.
const OFFLINE_AFTER_MS = 2500;

export default function TournamentScoreScreen() {
  const params = useLocalSearchParams<{ id: string; round?: string; gid?: string; pid?: string }>();
  // What the address names — if it can be a flight or a card of a tournament at all. Nothing else is asked of the database.
  const ask = useMemo(
    () => scoreAsk({ id: params.id, round: params.round, gid: params.gid, pid: params.pid }),
    [params.id, params.round, params.gid, params.pid],
  );
  // Another flight or card is another page: the hole stepped to, and what was up over it, are not carried across.
  return <Entry key={ask ? `${ask.id}/${ask.round}/${ask.gid ?? ''}/${ask.pid ?? ''}` : ''} ask={ask} />;
}

function Entry({ ask }: { ask: ({ id: string } & Asked) | null }) {
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { tn, latest } = useLiveTournament(ask?.id ?? null);
  const slow = useSlow(ask !== null && tn === undefined, 0);
  const now = useMinute();
  // The hole on the screen. null until the tournament is read: then the hole the flight is on.
  const [viewHole, setViewHole] = useState<number | null>(null);

  const reading = useMemo(
    () => (tn && ask && member ? scoreReading(tn, { viewer: member, asked: ask, hole: viewHole }) : null),
    [tn, ask, member, viewHole],
  );
  const lines = useMemo(() => (reading ? placeLines(reading) : null), [reading]);
  const moves = usePlaceMoves(lines);
  // How many lines of a table the whole board shows: «Цааш үзэх» brings as many again, to every table at once.
  const [boardLines, setBoardLines] = useState<number>(BOARD_LINES);
  const page = useMemo(
    () => (tn && reading ? scorePage(tn, reading, { now, moves, boardLines, t, viewer: member }) : null),
    [tn, reading, now, moves, boardLines, member],
  );

  // The screen opens on the hole the flight is on, and from then on stays
  // where the member is: it never steps on by itself. V1's page follows the
  // flight until its first tap, and until then a stroke entered on another
  // phone can move the hole under a finger about to tap — and that tap lands
  // on the wrong hole.
  if (viewHole === null && reading) setViewHole(reading.hole);

  // Opened from the tournament's page, a flight's or a card's, that is underneath. Opened by its address alone, the
  // tournament's page is where it belongs.
  const back = () => {
    if (router.canGoBack()) router.back();
    else if (ask) router.replace({ pathname: '/play/tournament/[id]', params: { id: ask.id } });
    else router.replace('/play');
  };

  if (!tn || !member || !reading || !page || !page.canEnter) {
    // No such tournament; nothing to enter there — the draw was made again, or the address is an old one; a flight
    // or a card that is not this member's to mark; or still being read.
    const none = ask === null || tn === null;
    const waiting = !none && (tn === undefined || !member);
    const gone = !none && !waiting && !reading;
    const card = page ? page.card : null;
    const words = none ? t('tnNotFound')
      : waiting ? t(slow ? 'slowNetwork' : 'loading')
        : gone ? t(ask?.gid ? 'tnFlightNotFound' : 'tnCardNotFound')
          : t(reading?.kind === 'card' ? 'tsCardNoAccess' : 'scoreNoAccess');
    return (
      <View style={s.screen}>
        <View style={[s.header, { paddingTop: top, paddingBottom: 0 }]}>
          <View style={s.bar}>
            <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
            <Text style={[s.whereText, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">{t('mpEnterScore').toUpperCase()}</Text>
          </View>
        </View>
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{words}</T>
            {card ? <Button kind="outline" label={t('scorecard')} onPress={() => router.push(card)} />
              : !waiting ? <Button kind="outline" label={t('back')} onPress={back} /> : null}
          </Tile>
        </View>
      </View>
    );
  }

  return (
    <Scorer
      tournamentId={tn.id} round={reading.round} page={page} member={member} latest={latest}
      onHole={setViewHole} onMoreBoard={() => setBoardLines(n => n + BOARD_LINES)} onBack={back}
    />
  );
}

/** The screen itself, for a member with a card to mark. */
function Scorer({ tournamentId, round, page, member, latest, onHole, onMoreBoard, onBack }: {
  tournamentId: string; round: number; page: ScorePage; member: Member;
  latest: () => Tournament | null | undefined; onHole: (hole: number) => void; onMoreBoard: () => void; onBack: () => void;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const device = useDevice(member);
  const [over, setOver] = useState<Over | null>(null);
  // Strokes the database has not answered yet — counted by the data module,
  // so one entered before this screen was left and opened again is still
  // among them — and whether the last one made here was refused.
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => onUnsentStrokes(setPending), []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onConnected((on) => {
      clearTimeout(timer);
      if (on) setOffline(false); else timer = setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
    });
    return () => { clearTimeout(timer); off(); };
  }, []);

  const listed = deviceNote(device.state, device.said);
  const refused = device.refused;

  /** A stroke on its way: said if the database refused it, until the next one it takes. */
  const track = (write: Promise<void>) => {
    write.then(
      () => { if (alive.current) setFailed(false); },
      (err: unknown) => {
        if (!alive.current) return;
        setFailed(true);
        // Refused, not lost on the way: the phone's place in the list is not what the app took it for. It is asked
        // anew; the stroke is the member's to enter again.
        if (isRefusal(err)) refused();
      },
    );
  };

  const step = (pid: string, dir: 1 | -1) => {
    // Worked out from the tournament as the database last gave it, not from what was drawn a moment ago.
    const live = latest();
    if (!live || !listed.open) return;
    const hole = page.hole;
    const write = tapOf(live, member, { pid, round, hole, dir });
    if (write) track(saveTournamentStroke({ tournamentId, pid, round, hole, strokes: write.strokes, by: member.id, stamp: device.role === 'admin' }));
  };

  /** The card to read — the flight's, or the one card's — over this screen, so «back» returns to the hole. */
  const card = page.card;
  const openCard = () => { if (card) router.push(card); };
  const { prev, next } = page;

  const state = saveState({ pending, failed, offline });
  // The hole's name fills the room between the arrows on a phone of the design's width, and is drawn smaller on a narrower one.
  const titleSize = Math.min(60, Math.floor((width - 140) / 3.9));
  const fit = rowFit(width);
  const compact = fit.compact;

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={onBack}><BackIcon color={color.white} /></IconButton>
          <View style={s.where}>
            <Text style={[s.whereText, { flexShrink: 1 }]} numberOfLines={1}>{page.name.toUpperCase()}</Text>
            {/* A long name is cut short; the round and the flight are always said whole. */}
            {page.where ? <Text style={[s.whereText, s.flight]} numberOfLines={1}>{`· ${page.where.toUpperCase()}`}</Text> : null}
          </View>
          <Text style={s.count}>{page.count}</Text>
        </View>
        <View style={s.holeRow}>
          <HoleArrow label={t('prevHole')} disabled={prev === null} onPress={() => { if (prev !== null) onHole(prev); }}>
            <BackIcon color={color.white} />
          </HoleArrow>
          <View style={s.holeMid}>
            <Text
              style={[s.hole, { fontSize: titleSize, lineHeight: titleSize + 2 }]} numberOfLines={1}
              accessibilityRole="header" accessibilityLiveRegion="polite"
            >
              {page.title.toUpperCase()}
            </Text>
            {page.facts ? <Text style={s.facts}>{page.facts.toUpperCase()}</Text> : null}
          </View>
          <HoleArrow label={t('nextHole')} disabled={next === null} onPress={() => { if (next !== null) onHole(next); }}>
            <ChevronRightIcon size={22} color={color.white} />
          </HoleArrow>
        </View>
        {page.map ? <HoleMapRow map={page.map} onOpen={url => setOver({ map: url })} /> : null}
      </View>
      {page.band ? <TeeBand band={page.band} /> : null}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }}>
        {page.rows.map(row => (
          <CardRow key={row.pid} row={row} fit={fit} open={listed.open} onStep={dir => step(row.pid, dir)} onBoard={() => setOver('board')} />
        ))}
        {page.pairs.length > 0 ? <Pairs pairs={page.pairs} /> : null}
        {page.match ? <MatchLine match={page.match} /> : null}

        <View style={s.holes}>
          <Pressable
            accessibilityRole="button" accessibilityLabel={`${t('holesTitle')}: ${t('pickHole')}`} onPress={() => setOver('holes')}
            style={({ pressed }) => [{ gap: 10 }, pressed && { opacity: 0.7 }]}
          >
            <View style={s.holesHead}>
              <Text style={s.h2}>{t('holesTitle')}</Text>
              {page.complete ? <Tag label={t('tagFinished')} tone="navy" /> : null}
            </View>
            <HoleStrip cells={page.strip} />
          </Pressable>
          <View style={s.saveRow}>
            <SaveLine state={state} />
            {page.summary ? (
              // Every card is in: the round's summary takes the place of the line about who marks.
              <Pressable accessibilityRole="button" onPress={() => setOver('summary')} style={({ pressed }) => [s.summary, pressed && { opacity: 0.7 }]}>
                <PennantIcon color={color.ink} />
                <Text style={s.summaryText}>{t('tsRoundResult')}</Text>
              </Pressable>
            ) : page.marker ? <Text style={s.marker} numberOfLines={1}>{page.marker}</Text> : null}
          </View>
        </View>
      </ScrollView>

      {/* Held over the bottom bar, not in the list: seen on a phone of any height, wherever the list is scrolled to. */}
      {listed.note ? <DeviceBand note={listed.note} onAction={device.again} /> : null}
      <SaveNote state={state} />
      <View style={s.bottom}>
        {next !== null ? (
          <>
            {card ? (
              <Pressable accessibilityRole="button" onPress={openCard} style={({ pressed }) => [s.card, compact && s.cardCompact, pressed && { opacity: 0.7 }]}>
                <Text style={[s.cardText, compact && s.textCompact]} numberOfLines={1}>{t('scorecard').toUpperCase()}</Text>
              </Pressable>
            ) : null}
            <NextButton label={t('nextHole')} compact={compact} onPress={() => onHole(next)} />
          </>
        ) : (
          // After the last hole of the flight's round there is no next one: the card is where the round is read.
          <NextButton label={t('scorecard')} onPress={openCard} />
        )}
      </View>
      <EdgeStrip title={t('board')} text={page.leaders ?? t('scNoScores')} bottom={insets.bottom} role="button" onPress={() => setOver('board')} />

      <Overlay onClose={() => setOver(null)}>
        {over === 'holes' ? (
          <HolesSheet cells={page.strip} onPick={(n) => { onHole(n); setOver(null); }} onClose={() => setOver(null)} />
        ) : over === 'board' ? (
          <BoardSheet board={page.board} onMore={onMoreBoard} onClose={() => setOver(null)} />
        ) : over === 'summary' && page.summary ? (
          <SummarySheet summary={page.summary} onBoard={() => setOver('board')} onClose={() => setOver(null)} />
        ) : over && typeof over === 'object' ? (
          <HoleMapFrame url={over.map} onClose={() => setOver(null)} />
        ) : null}
      </Overlay>
    </View>
  );
}

/** One of the two arrows beside the hole's name; dimmed at the first and the last hole the flight plays. */
function HoleArrow({ label, disabled, onPress, children }: { label: string; disabled: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} hitSlop={4}
      style={({ pressed }) => [s.arrow, disabled && { opacity: 0.35 }, pressed && { opacity: 0.7 }]}
    >
      {children}
    </Pressable>
  );
}

/** The bottom bar's main button, its arrow after the words. */
function NextButton({ label, compact = false, onPress }: { label: string; compact?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.next, pressed && { opacity: 0.85 }]}>
      <Text style={[s.nextText, compact && s.textCompact]} numberOfLines={1}>{label}</Text>
      <ArrowRightIcon color={color.white} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  header: { backgroundColor: color.navy, paddingLeft: 4, paddingRight: 16, paddingBottom: 18 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center' },
  where: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center' },
  whereText: { fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  flight: { flexShrink: 0, marginLeft: 5 },
  count: { marginLeft: 8, fontFamily: font.display, fontSize: 17, color: color.white, fontVariant: ['tabular-nums'] },
  holeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 12 },
  arrow: { width: 46, height: 46, borderRadius: radius.button, borderWidth: 1, borderColor: color.onNavyLine, alignItems: 'center', justifyContent: 'center' },
  holeMid: { flex: 1, minWidth: 0, alignItems: 'center' },
  hole: { fontFamily: font.display, letterSpacing: 0.6, color: color.white, includeFontPadding: false },
  facts: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, letterSpacing: 0.52, color: color.onNavyMuted },
  holes: { marginTop: 8, backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 10 },
  holesHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  h2: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  // As high as the design's line; the summary's button, once it stands here, brings its own height.
  saveRow: { minHeight: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  marker: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  summary: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  summaryText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  bottom: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line },
  card: { width: 124, height: 50, borderRadius: radius.button, borderWidth: 1.5, borderColor: color.navy, backgroundColor: color.white, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  cardText: { fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.navy },
  // On a narrow phone the two buttons' words are set a size down, and the card's button gives room to the next hole's.
  cardCompact: { width: 100 },
  textCompact: { fontSize: 13, letterSpacing: 0.26 },
  next: { flex: 1, minWidth: 0, height: 50, borderRadius: radius.button, backgroundColor: color.navy, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  nextText: { flexShrink: 1, fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.white, textTransform: 'uppercase' },
});
