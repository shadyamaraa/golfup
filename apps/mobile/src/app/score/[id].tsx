// 09 · Оноо оруулах: тоглолт — a flight's strokes, a hole at a time. Blocks,
// top to bottom (screen decisions, 09): the navy head — the course and the
// flight, the hole with its par and stroke index between the arrows to the
// holes either side, and the hole's map, flat and as terrain, where the
// course has one, opened over the screen in a frame
// (src/score/hole-map-frame); a row a player, with the stepper; the flight's
// card, nine holes a page as V1's scorer has it, its two nines slid from one
// to the other by a finger or stepped by the arrows (src/score/flight-card);
// the line that says the strokes are saved, and ending the round for whoever
// may; and, held at the bottom edge, the card, the next hole and the game's
// standing. The screen stands over the tabs, with no bottom bar.
//
// What is entered here is real: a tap writes that hole to the game at once,
// where V1's scorer and boards read it (src/data/scores), by the rules V1's
// scorer follows (src/score/score-model). Every format is entered here:
// stroke play, and match play, Skins, Stableford and Four-Ball, a row a
// player; scramble and foursome, one ball a team, a row a team. Every format
// but stroke play has its own reading of the strokes under the rows
// (src/score/format-model), with a match's hole set by hand and the flight's
// split into matches changed there.
//
// The app writes the strokes — a player's, or a team's ball — a player's
// handicap for the game, the game's end, a match's hole set by hand and the
// flight's pairing, a player's lock on their own score and their shots marked
// on the hole's map (step 92), and nothing else. V1 also turns a finished card of a member
// with a GHIN® number into a round for its own index; V2 works out no
// handicap of its own (docs/handicap-terms.md) and leaves that alone.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainButton, SideButton } from '../../create/parts';
import { onGame, type Game } from '../../data/games';
import { loadMembers, type PublicMember } from '../../data/members';
import { readShotsMessage } from '@ubgolf/core/game-shots';
import { loadScoreMode, saveScoreMode, type ScoreMode } from '../../data/score-mode';
import {
  onConnected, onUnsentScores, saveGameFinished, saveGameHcp, saveGamePairing, saveHoleOverride, saveOwnScore, saveScoreHole, saveShotsHole,
  saveTeamScoreHole,
} from '../../data/scores';
import { useSession } from '../../data/use-session';
import { getLang, t } from '../../i18n';
import { markScaleFor } from '../../play/card-grid';
import { cardMemberIds, scorecard } from '../../play/scorecard-model';
import { formatPanel, handSetWrite, swapWrite, type HandChoice } from '../../score/format-model';
import { FormatPanelView, HandSheet } from '../../score/format-panels';
import { FlightCard } from '../../score/flight-card';
import { HoleMapRow } from '../../score/hole-map';
import { HoleMapFrame } from '../../score/hole-map-frame';
import { OwnShotsBar } from '../../score/own-shots';
import { BoardStrip, EdgeStrip, PlayerRow, SaveLine, SaveNote, rowFit } from '../../score/parts';
import { canSetHcp, rowNames, saveState, scoreEntry, shotsWrite, tapScore, tapTeamScore } from '../../score/score-model';
import { HcpSheet, HolesSheet, TeamHcpSheet } from '../../score/sheets';
import { color, font, radius, touch } from '../../theme/tokens';
import { ArrowRightIcon, BackIcon, ChevronRightIcon, PennantIcon } from '../../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../../ui/kit';
import { Dialog, Overlay } from '../../ui/sheet';
import { Skeleton } from '../../ui/skeleton';

/**
 * What is up over the screen: a player's handicap, a team's two players to
 * choose whose, the holes to step to, the question before the round is
 * ended, a match's hole to set by hand, or the hole's map, at the address it
 * was opened with.
 */
type Over =
  | { kind: 'hcp'; playerId: string } | { kind: 'team'; teamId: string } | { kind: 'holes' } | { kind: 'finish' }
  | { kind: 'hand'; key: string; hole: number } | { kind: 'map'; url: string }
  // The member's own shots on a hole marked on its map (step 92), and the question whose score they enter.
  | { kind: 'mark'; url: string; hole: number } | { kind: 'mode' } | { kind: 'release'; playerId: string; name: string };
// A connection that is only being made, or gone for a moment, is not worth a warning.
const OFFLINE_AFTER_MS = 2500;

export default function ScoreScreen() {
  const params = useLocalSearchParams<{ id: string; flight?: string }>();
  const gameId = String(params.id || '');
  const asked = Number(params.flight) || null;
  const { member } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // undefined: still being read; null: no such game.
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  // The game as the database last gave it: a tap is worked out from this, not from what was drawn a moment ago.
  const live = useRef<Game | null | undefined>(undefined);
  const [members, setMembers] = useState<Record<string, PublicMember>>({});
  // The hole on the screen. null until the game is read: then the first hole the flight has not finished.
  const [viewHole, setViewHole] = useState<number | null>(null);
  const [over, setOver] = useState<Over | null>(null);
  // Writes the database has not answered yet — counted by the data module, so
  // a stroke entered before this screen was left and opened again is still
  // among them — and whether the last one made here was refused.
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [offline, setOffline] = useState(false);
  // Whether the member was asked whose score they enter on this game, as this phone kept their answer: undefined while
  // it is read, null where they never were. What they chose is on the game (ownScore), for everyone in it.
  const [mode, setMode] = useState<ScoreMode | null | undefined>(undefined);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => onGame(gameId, (g) => { live.current = g; setGame(g); }), [gameId]);
  useEffect(() => onUnsentScores(setPending), []);
  useEffect(() => {
    let on = true;
    loadScoreMode(gameId).then((m) => { if (on) setMode(m); });
    return () => { on = false; };
  }, [gameId]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = onConnected((on) => {
      clearTimeout(timer);
      if (on) setOffline(false); else timer = setTimeout(() => setOffline(true), OFFLINE_AFTER_MS);
    });
    return () => { clearTimeout(timer); off(); };
  }, []);

  // The names on the screen: read when who plays changes, not on every stroke entered.
  const idsKey = useMemo(() => (game ? cardMemberIds(game).join(',') : ''), [game]);
  useEffect(() => {
    if (!idsKey) return;
    let on = true;
    loadMembers(idsKey.split(',')).then((m) => { if (on) setMembers(m); });
    return () => { on = false; };
  }, [idsKey]);

  const entry = useMemo(
    () => (game && member ? scoreEntry(game, { viewer: member, members, flight: asked, hole: viewHole, t }) : null),
    [game, member, members, asked, viewHole],
  );

  // The format's own reading of the strokes, under the rows: the flight's players by the names on their rows, or in their team's.
  const panel = useMemo(() => {
    if (!game || !entry || !member || entry.refusal) return null;
    const names = rowNames(entry.rows);
    return formatPanel(game, { viewer: member, flight: entry.flight, nameOf: id => names.get(id) ?? '—', t });
  }, [game, entry, member]);

  // The flight's card under the rows: the Scorecard's own tables, the flight on the screen.
  const lang = getLang();
  const card = useMemo(
    () => (game && entry && member && !entry.refusal ? scorecard(game, { viewer: member, members, flight: entry.flight, t, lang }) : null),
    [game, entry, member, members, lang],
  );

  // The screen opens on the first hole the flight has not finished, and from
  // then on stays where the member is: it never steps on by itself. V1's
  // scorer follows the round until its first tap, and until then a stroke
  // entered on another phone can move the hole under a finger about to tap
  // — and that tap lands on the wrong hole.
  if (viewHole === null && entry && !entry.refusal) setViewHole(entry.hole);

  // The question whose score is entered is put once a phone, when score entry first opens on a game where others in
  // the member's flight could mark them; not where they chose already, on this phone or another.
  const asks = !!entry && !entry.refusal && !!entry.own?.ask && !entry.own.on;
  if (asks && mode === null && over === null) setOver({ kind: 'mode' });

  // Opened from the game's page or from the home screen, that is underneath; opened by its address alone, the games list is put there.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/play'));
  const plainHeader = (
    <View style={[s.header, { paddingTop: insets.top, paddingBottom: 0 }]}>
      <View style={s.bar}>
        <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
        <Text style={[s.whereText, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">{t('mpEnterScore').toUpperCase()}</Text>
      </View>
    </View>
  );

  if (!game || !entry || !member) {
    return (
      <View style={s.screen}>
        {plainHeader}
        <View style={{ paddingTop: 8 }}>
          {game === undefined ? <Skeleton page /> : (
            <Tile>
              <T kind="muted">{t('gameNotFound')}</T>
              {game === null && <Button kind="outline" label={t('toGamesList')} onPress={back} />}
            </Tile>
          )}
        </View>
      </View>
    );
  }

  /** The game's card: over this screen, so «back» returns to the hole; in its place once the round is ended. */
  const openCard = (replace = false) => {
    const to = { pathname: '/scorecard/[id]' as const, params: { id: game.id, flight: String(entry.flight) } };
    if (replace) router.replace(to); else router.push(to);
  };

  if (entry.refusal) {
    return (
      <View style={s.screen}>
        {plainHeader}
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{t(entry.refusal === 'empty' ? 'scoreEmptyFlight' : 'scoreNoAccess')}</T>
            <Button kind="outline" label={t('scorecard')} onPress={() => openCard()} />
          </Tile>
        </View>
      </View>
    );
  }

  /** A write on its way: said if the database refused it, until the next one it takes. */
  const track = (write: Promise<void>) => {
    write.then(
      () => { if (alive.current) setFailed(false); },
      () => { if (alive.current) setFailed(true); },
    );
  };

  const step = (playerId: string, dir: 1 | -1) => {
    const now = live.current;
    if (!now) return;
    const hole = entry.hole;
    const write = tapScore(now, member, playerId, hole, dir);
    if (write) track(saveScoreHole({ gameId: now.id, playerId, hole, by: member.id, ...write }));
  };
  // A team's ball, in scramble and foursome.
  const stepTeam = (teamKey: string, dir: 1 | -1) => {
    const now = live.current;
    if (!now) return;
    const hole = entry.hole;
    const write = tapTeamScore(now, member, entry.flight, teamKey, hole, dir);
    if (write) track(saveTeamScoreHole({ gameId: now.id, teamKey, hole, by: member.id, ...write }));
  };

  const setHcp = (playerId: string, hcp: number | null) => {
    setOver(null);
    const now = live.current;
    if (!now || !canSetHcp(now, member, playerId)) return;
    const held = typeof now.hcp?.[playerId] === 'number' ? now.hcp[playerId] : null;
    if (hcp !== held) track(saveGameHcp(now.id, playerId, hcp));
  };

  // Ending the round moves the game to «Дууссан» for everyone in it, so it is
  // asked about first; the card is where a finished round is read. Opening it
  // again stays here, to carry on.
  const finish = () => {
    setOver(null);
    if (!entry.canFinish) return;
    track(saveGameFinished(game.id, true));
    openCard(true);
  };
  const resume = () => { if (entry.canFinish) track(saveGameFinished(game.id, false)); };

  // A match's hole set by hand, or given back to the strokes: worked out from the game as the database last gave it.
  const setHand = (key: string, hole: number, choice: HandChoice) => {
    setOver(null);
    const now = live.current;
    if (!now) return;
    const write = handSetWrite(now, member, entry.flight, key, hole, choice);
    if (write) track(saveHoleOverride({ gameId: now.id, key, hole, by: member.id, ...write }));
  };
  // «⇄ Хос солих»: the flight's next split into matches.
  const swap = () => {
    const now = live.current;
    const order = now ? swapWrite(now, member, entry.flight) : null;
    if (now && order) track(saveGamePairing(now.id, entry.flight, order));
  };

  // «Зөвхөн өөрийн оноо» locks the member's row for everyone else in the game; «Бүх тоглогчийн оноо» takes the lock off.
  const choose = (m: ScoreMode) => {
    setMode(m);
    saveScoreMode(game.id, m);
    setOver(null);
    if (entry.own && entry.own.on !== (m === 'own')) track(saveOwnScore(game.id, member.id, m === 'own'));
  };
  const release = (playerId: string) => {
    setOver(null);
    const now = live.current;
    const row = now ? entry.rows.find(r => r.id === playerId && r.release) : undefined;
    if (now && row) track(saveOwnScore(now.id, playerId, false));
  };
  // Alone in the flight, the member's own score is theirs anyway: the shots are there to mark, with nothing to lock.
  const own = entry.own;
  const ownMode: ScoreMode | null = !own ? null : own.on || !own.ask ? 'own' : 'all';
  // What the map's page sent for the hole it was opened on: the shots kept, and the hole's strokes they make.
  const takeShots = (hole: number) => (data: unknown) => {
    const now = live.current;
    const list = now ? readShotsMessage(data, now, hole) as number[][] | null : null;
    const write = now && list ? shotsWrite(now, member, member.id, hole, list) : null;
    if (!now || !write) return;
    track(saveShotsHole({ gameId: now.id, playerId: member.id, hole, shots: write.shots }));
    if (write.strokes) track(saveScoreHole({ gameId: now.id, playerId: member.id, hole, by: member.id, ...write.strokes }));
    setOver(null);
  };

  const state = saveState({ pending, failed, offline });
  // The hole's name fills the room between the arrows on a phone of the design's width, and is drawn smaller on a narrower one.
  const titleSize = Math.min(60, Math.floor((width - 140) / 3.9));
  const fit = rowFit(width);
  const compact = fit.compact;
  // A player's handicap is set from their row, or from their team's: either way, only by whoever may mark the row.
  const hcpRow = over?.kind === 'hcp'
    ? entry.rows.filter(r => r.editable).flatMap(r => (r.kind === 'team' ? r.partners : [r])).find(p => p.id === over.playerId)
    : undefined;
  const teamRow = over?.kind === 'team' ? entry.rows.find(r => r.kind === 'team' && r.id === over.teamId && r.editable) : undefined;
  const handCard = over?.kind === 'hand' && panel?.kind === 'match' ? panel.cards.find(c => c.key === over.key && c.editable) : undefined;
  const map = entry.map;

  return (
    <View style={s.screen}>
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          <View style={s.where}>
            <Text style={[s.whereText, { flexShrink: 1 }]} numberOfLines={1}>{entry.course.toUpperCase()}</Text>
            {/* A long course name is cut short; the flight is always said whole. */}
            {entry.flightLabel ? <Text style={[s.whereText, s.flight]} numberOfLines={1}>{`· ${entry.flightLabel.toUpperCase()}`}</Text> : null}
          </View>
          <Text style={s.count}>{entry.count}</Text>
        </View>
        <View style={s.holeRow}>
          <HoleArrow label={t('prevHole')} disabled={!entry.canPrev} onPress={() => setViewHole(entry.hole - 1)}>
            <BackIcon color={color.white} />
          </HoleArrow>
          <View style={s.holeMid}>
            <Text
              style={[s.hole, { fontSize: titleSize, lineHeight: titleSize + 2 }]} numberOfLines={1}
              accessibilityRole="header" accessibilityLiveRegion="polite"
            >
              {entry.title.toUpperCase()}
            </Text>
            {entry.facts ? <Text style={s.facts}>{entry.facts.toUpperCase()}</Text> : null}
          </View>
          <HoleArrow label={t('nextHole')} disabled={!entry.canNext} onPress={() => setViewHole(entry.hole + 1)}>
            <ChevronRightIcon size={22} color={color.white} />
          </HoleArrow>
        </View>
        {map ? <HoleMapRow map={map} onOpen={url => setOver({ kind: 'map', url })} /> : null}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 8 }}>
        {entry.rows.map(row => (row.kind === 'team' ? (
          <PlayerRow key={row.id} row={row} fit={fit} onStep={dir => stepTeam(row.id, dir)} onHcp={() => setOver({ kind: 'team', teamId: row.id })} />
        ) : (
          <PlayerRow
            key={row.id} row={row} fit={fit} onStep={dir => step(row.id, dir)} onHcp={() => setOver({ kind: 'hcp', playerId: row.id })}
            onRelease={() => setOver({ kind: 'release', playerId: row.id, name: row.name })}
          />
        )))}
        {own && ownMode && (own.ask || own.shots) ? (
          <OwnShotsBar
            shots={own.shots ? own.shots.count : null} mode={ownMode} canChoose={own.ask}
            onMark={() => own.shots && setOver({ kind: 'mark', url: own.shots.url, hole: entry.hole })}
            onChoose={() => setOver({ kind: 'mode' })}
          />
        ) : null}

        {/* The flight's card, nine holes a page, as V1's scorer has it (the owner's choice, 2026.12.13); a nine is as wide as the screen. */}
        {card ? (
          <View style={s.cardGap}>
            <FlightCard
              tables={card.tables} hole={entry.hole} current={entry.strip[entry.hole - 1]?.label ?? entry.hole}
              width={width} markScale={markScaleFor(width)} onPick={() => setOver({ kind: 'holes' })}
            />
          </View>
        ) : null}
        <View style={s.holes}>
          <View style={s.saveRow}>
            {entry.finished ? <Tag label={t('tagFinished')} tone="navy" /> : null}
            <SaveLine state={state} />
            {entry.canFinish ? (
              // With no connection the round is neither ended nor opened again: everyone in the game reads that at once, or not at all.
              <Pressable
                accessibilityRole="button" accessibilityState={{ disabled: offline }} disabled={offline}
                onPress={() => (entry.finished ? resume() : setOver({ kind: 'finish' }))}
                style={({ pressed }) => [s.finish, offline && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}
              >
                <PennantIcon color={color.ink} />
                <Text style={s.finishText}>{t(entry.finished ? 'gsResume' : 'gsFinish')}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {panel ? (
          <FormatPanelView
            panel={panel} width={width} onSwap={swap}
            onHole={(key, hole) => setOver({ kind: 'hand', key, hole })}
          />
        ) : null}
      </ScrollView>

      {/* Held over the bottom bar, not in the list: seen on a phone of any height, wherever the list is scrolled to. */}
      <SaveNote state={state} />
      <View style={s.bottom}>
        {entry.canNext ? (
          <>
            <Pressable accessibilityRole="button" onPress={() => openCard()} style={({ pressed }) => [s.card, compact && s.cardCompact, pressed && { opacity: 0.7 }]}>
              <Text style={[s.cardText, compact && s.textCompact]} numberOfLines={1}>{t('scorecard').toUpperCase()}</Text>
            </Pressable>
            <NextButton label={t('nextHole')} compact={compact} onPress={() => setViewHole(entry.hole + 1)} />
          </>
        ) : (
          // After the last hole there is no next one: the card is where the round is read.
          <NextButton label={t('scorecard')} onPress={() => openCard()} />
        )}
      </View>
      {panel ? (
        <EdgeStrip title={panel.title} text={panel.edge ?? t('scNoScores')} bottom={insets.bottom} onPress={() => openCard()} />
      ) : (
        <BoardStrip board={entry.board} bottom={insets.bottom} onPress={() => openCard()} />
      )}

      <Overlay onClose={() => setOver(null)}>
        {hcpRow ? (
          <HcpSheet name={hcpRow.name} hcp={hcpRow.hcp} onSave={hcp => setHcp(hcpRow.id, hcp)} onClose={() => setOver(null)} />
        ) : teamRow ? (
          <TeamHcpSheet name={teamRow.name} partners={teamRow.partners} onPick={id => setOver({ kind: 'hcp', playerId: id })} onClose={() => setOver(null)} />
        ) : over?.kind === 'holes' ? (
          <HolesSheet cells={entry.strip} onPick={(n) => { setViewHole(n); setOver(null); }} onClose={() => setOver(null)} />
        ) : handCard && over?.kind === 'hand' ? (
          <HandSheet card={handCard} hole={over.hole} onPick={choice => setHand(handCard.key, over.hole, choice)} onClose={() => setOver(null)} />
        ) : over?.kind === 'finish' ? (
          <Dialog title={t('finishAsk')} text={t('finishAskText')} onClose={() => setOver(null)}>
            <MainButton label={t('finishYes')} onPress={finish} />
            <SideButton wide label={t('notNow')} onPress={() => setOver(null)} />
          </Dialog>
        ) : over?.kind === 'map' ? (
          <HoleMapFrame url={over.url} onClose={() => setOver(null)} />
        ) : over?.kind === 'mark' ? (
          <HoleMapFrame url={over.url} title={t('shotsMark')} onMessage={takeShots(over.hole)} onClose={() => setOver(null)} />
        ) : over?.kind === 'mode' ? (
          <Dialog title={t('smAsk')} text={t(own?.shots ? 'smAskText' : 'smAskNoMap')} onClose={() => choose(ownMode ?? 'all')}>
            <MainButton label={t('smOwn')} onPress={() => choose('own')} />
            <SideButton wide label={t('smAll')} onPress={() => choose('all')} />
          </Dialog>
        ) : over?.kind === 'release' ? (
          <Dialog title={t('ownReleaseAsk', { name: over.name })} text={t('ownReleaseText')} onClose={() => setOver(null)}>
            <MainButton label={t('ownRelease')} onPress={() => release(over.playerId)} />
            <SideButton wide label={t('notNow')} onPress={() => setOver(null)} />
          </Dialog>
        ) : null}
      </Overlay>
    </View>
  );
}

/** One of the two arrows beside the hole's name; dimmed on the first and the last hole. */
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
  cardGap: { marginTop: 8 },
  holes: { backgroundColor: color.tile, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingVertical: 6 },
  saveRow: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  finish: { height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  finishText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  bottom: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line },
  card: { width: 124, height: 50, borderRadius: radius.button, borderWidth: 1.5, borderColor: color.navyInk, backgroundColor: color.tile, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  cardText: { fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.navyInk },
  // On a narrow phone the two buttons' words are set a size down, and the card's button gives room to the next hole's.
  cardCompact: { width: 100 },
  textCompact: { fontSize: 13, letterSpacing: 0.26 },
  next: { flex: 1, minWidth: 0, height: 50, borderRadius: radius.button, backgroundColor: color.navy, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  nextText: { flexShrink: 1, fontFamily: font.textBold, fontSize: 14, letterSpacing: 0.56, color: color.white, textTransform: 'uppercase' },
});
