// 06 · Тэмцээн — a tournament's own page. Blocks, in order (screen
// decisions, 06 and 06b): the navy head — the mark, the name, where, when
// and what is played, the organiser's logo, and a cup's two teams with their
// points — and the tabs under it.
//   «Match Center», a match-play tournament's first tab: the member's own
//     record with the way to their match's holes; the matches by what they
//     are doing; the session scores, the records, the results, the cups that
//     are over (src/play/match-view.tsx); a match opens its own page, hole by
//     hole (src/play/match-screen.tsx).
//   «Тэргүүлэгчид»: the member's own place with the way to their card; how
//     the board is read — gross or net, a division, a name looked for; the
//     board with its movement and its cut; the sponsors; the way to the
//     results; the wish to be told of the tournament's news.
//   «Флайтууд», once a round is drawn: the flights by what they are doing,
//     each with how its players stand (src/play/flights-view.tsx); a flight
//     opens its own page, the card hole by hole (src/play/flight-screen.tsx).
//   «Хуваарь»: a round's flights, a card for each; in match play the
//     sessions, each with its matches.
//   «Мэдээлэл»: the facts, the description, the «Удирдамж» and the format's
//     rulebook, «Форматын дүрэм» (src/play/format-rules.tsx).
//
// Everything on it is worked out in src/play/tournament-model.ts and
// src/play/match-model.ts, by V1's rules (@ubgolf/core/tournament-page,
// @ubgolf/core/tournament-match). The page is the app's own for every kind
// of tournament, and so are a player's card behind a line of the board (07:
// src/play/player-card-screen.tsx), the results (08:
// src/play/results-screen.tsx) and score entry for a flight or a card (10:
// src/score/tournament-score-screen.tsx) and for a match (11:
// src/score/match-score-screen.tsx).
//
// Two things are written here, and they are real: the member's wish to be
// told (src/play/tournament-under.tsx; src/data/tournaments.ts,
// setSubscribed) — and, for a member who plays in a tournament scored in the
// app, for a scorer a match names and for an official, this phone's place in
// the club's list of devices (src/data/device.ts), which the database asks of
// a phone before it takes a stroke or a hole from it. It is asked for here,
// while there is a connection to ask with, so that score entry opens ready
// out on the course.
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type ColorValue,
} from 'react-native';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { TN_PAGE_SIZE } from '@ubgolf/core/tournament-page';
import { listDevice } from '../data/device';
import type { Tournament } from '../data/tournaments';
import { useSession } from '../data/use-session';
import { openV1 } from '../data/web';
import { getLang, t, type Key, type Lang } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { BackIcon, CloseIcon, SearchIcon } from '../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { useStill } from '../ui/use-still';
import { FlightHead, FlightLink, flightFrame } from './flight-card';
import { FlightsView } from './flights-view';
import { RulesTile } from './format-rules';
import { MatchCenterView, MatchScheduleView } from './match-view';
import { You } from './tournament-list';
import {
  BOARD, BOARD_SPACING, LONG_NAME, boardTab, boardType, infoTab, mayScore, pageHead, scheduleTab, shortLines, underBoard,
  type BoardRow, type BoardTab, type BoardTable, type CutRow, type Door, type FlightCard, type Move, type MyPlace,
  type PageHead, type PageViewer, type Scoreboard, type Tab, type TeamSide,
} from './tournament-model';
import { Sponsors, Subscribe } from './tournament-under';
import { tournamentId, type Mark, type State, type Tone } from './tournaments-model';
import { useTournament } from './use-tournament';

const TAB_KEY: Record<Tab, Key> = { match: 'mpMatchCenter', board: 'tnLeaderboard', flights: 'flights', schedule: 'spSchedule', info: 'tnInfo' };
const MARK_KEY: Record<Mark, Key> = { live: 'tagLive', open: 'tnRegOpen', soon: 'tnSoon', final: 'tnFinal' };
// The screen's side padding.
const PAD_X = 16;
// Narrower than this, the board has no room for round columns beside a name,
// and the choices over it stand closer together.
const WIDE_FROM = 360;
// The navy head keeps this much clear at each side; what stands in it adds its own.
const HEAD_PAD = 4;
// The place column: as wide as «T11 ▲4» as the design draws it, and as wide as its
// longest line where a board has a longer one — «T124 ▼79», far down a field of over
// a hundred. Counted in letters, each with a little to spare: the phone is not asked
// to measure a line before it draws it.
const POS_WIDTH = 46;
const posWidthOf = (tables: BoardTable[]): number => Math.max(POS_WIDTH, ...tables.flatMap(table => table.rows.map(row => (
  row.kind !== 'row' ? 0
    : row.pos.length * 9 + (!row.move ? 0 : row.move.dir === 'same' ? 10 : 12 + String(row.move.n).length * 7)
))));

// Under par is the red one, as golf writes it; a dash for nothing yet is quiet.
const inkOf = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'none' ? color.muted : color.ink);
// A round beside a total is the quieter figure: red under par and ink over it, level par as quiet as nothing yet.
const roundInk = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'over' ? color.ink : color.muted);

/**
 * The page's tabs. While their names fit they share the row's width, as the
 * design draws them. Where they do not — four names on a narrow phone, or
 * large type — no name is cut short: the row slides sideways, and brings the
 * chosen one into sight.
 */
function TabRow({ tabs, tab, onChoose }: { tabs: Tab[]; tab: Tab; onChoose: (tab: Tab) => void }) {
  const still = useStill();
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  // Where each name stands in the row; how wide the row is, and all the names together.
  const spots = useRef<Partial<Record<Tab, { x: number; width: number }>>>({});
  const size = useRef({ row: 0, all: 0 });
  const show = useCallback((k: Tab, animated: boolean) => {
    const spot = spots.current[k];
    const { row: seen, all } = size.current;
    if (!seen) return;
    // The chosen name in the middle, as far as the row's two ends allow; a row that holds every name does not slide.
    const x = !spot || all <= seen ? 0 : Math.max(0, Math.min(all - seen, spot.x + spot.width / 2 - seen / 2));
    row.current?.scrollTo({ x, animated });
  }, []);
  useEffect(() => { show(tab, !still); }, [tab, still, show]);
  return (
    <View style={s.tabs}>
      <ScrollView
        ref={row} horizontal bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist" contentContainerStyle={s.tabsRow}
        onLayout={(e) => { size.current.row = e.nativeEvent.layout.width; show(tab, false); }}
        onContentSizeChange={(all) => { size.current.all = all; show(tab, false); }}
      >
        {tabs.map(k => (
          <Pressable
            key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => onChoose(k)} style={s.tab}
            onLayout={(e) => { spots.current[k] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }; }}
          >
            <Text style={[s.tabText, tab === k && { color: color.ink }]} numberOfLines={1}>{t(TAB_KEY[k]).toUpperCase()}</Text>
            {tab === k && <View style={s.tabLine} />}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export default function TournamentScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  // What the address names — if it can be a tournament's id at all. Nothing else is asked of the database.
  const id = tournamentId(params.id);
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const tn = useTournament(id);
  const now = useMinute();
  const slow = useSlow(id !== null && tn === undefined, 0);
  // The tab the member chose; none chosen, the page's first — the board, or a match-play tournament's Match Center.
  const [chosen, setTab] = useState<Tab | null>(null);
  // A tab is drawn when it is first opened, and then kept as the member left it.
  const [opened, setOpened] = useState<Partial<Record<Tab, boolean>>>({});
  // The round the «Хуваарь» tab shows: the one the member chose there, or was sent to from «Флайтууд»; none chosen, the round of the day.
  const [drawRound, setDrawRound] = useState<number | null>(null);

  const lang = getLang();
  const head = useMemo(() => (tn ? pageHead(tn, { now, t, lang }) : null), [tn, now, lang]);

  // Whoever may come to enter strokes, or a match's holes, here has the phone listed for it now (see the head of this file).
  const scores = useMemo(() => !!tn && mayScore(tn, member), [tn, member]);
  useEffect(() => { if (scores) void listDevice(member); }, [scores, member]);

  // Opened from the list or from a notice, that is underneath; opened by its address alone, the «Тоглох» tab is.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/play'));

  if (!tn || !head) {
    const none = id === null || tn === null;
    return (
      <View style={s.screen}>
        <View style={[s.header, { paddingTop: top }]}><Bar onBack={back} /></View>
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{none ? t('tnNotFound') : t(slow ? 'slowNetwork' : 'loading')}</T>
            {none && <Button kind="outline" label={t('back')} onPress={back} />}
          </Tile>
        </View>
      </View>
    );
  }

  // A tab is there only while the tournament has it — «Флайтууд» while a round is drawn: should the one being looked at be
  // taken away, the page's first is. (Every tournament has «Хуваарь» and «Мэдээлэл», so there is always a first.)
  const tab: Tab = chosen && head.tabs.includes(chosen) ? chosen : head.tabs[0];
  const has = (k: Tab) => head.tabs.includes(k) && (tab === k || !!opened[k]);
  const choose = (next: Tab) => {
    setTab(next);
    // The tab that is left is kept too — the page's first one, which nobody chose, like the rest.
    setOpened(o => (o[next] && o[tab] ? o : { ...o, [tab]: true, [next]: true }));
  };
  const match = head.kind !== 'board';
  const shared = { tn, state: head.state, viewer: member, now, lang, width, focused };
  return (
    <View style={s.screen}>
      <Head head={head} top={top} width={width} onBack={back} />
      <TabRow tabs={head.tabs} tab={tab} onChoose={choose} />
      {has('match') && (
        <View style={tab === 'match' ? s.fill : s.aside}>
          <MatchCenterView {...shared} shown={tab === 'match'} onSchedule={() => choose('schedule')} />
        </View>
      )}
      {has('board') && (
        // The board has a field to type a name into: its list ends where the keyboard begins.
        <KeyboardAvoidingView behavior="padding" style={tab === 'board' ? s.fill : s.aside}>
          <BoardView {...shared} shown={tab === 'board'} />
        </KeyboardAvoidingView>
      )}
      {has('flights') && (
        <View style={tab === 'flights' ? s.fill : s.aside}>
          <FlightsView
            tn={tn} viewer={member} lang={lang} shown={tab === 'flights'}
            onSchedule={(round) => { if (round !== null) setDrawRound(round); choose('schedule'); }}
          />
        </View>
      )}
      {has('schedule') && (
        <View style={tab === 'schedule' ? s.fill : s.aside}>
          {match
            // Match play is drawn by session, not by round.
            ? <MatchScheduleView {...shared} shown={tab === 'schedule'} />
            : <ScheduleView {...shared} shown={tab === 'schedule'} chosen={drawRound} onChoose={setDrawRound} />}
        </View>
      )}
      {has('info') && <View style={tab === 'info' ? s.fill : s.aside}><InfoView {...shared} shown={tab === 'info'} /></View>}
    </View>
  );
}

// ---- The head ----

function Bar({ onBack }: { onBack: () => void }) {
  return (
    <View style={s.bar}>
      <IconButton label={t('back')} onPress={onBack}><BackIcon color={color.white} /></IconButton>
      <Text style={s.barTitle} numberOfLines={1}>{t('playTournaments').toUpperCase()}</Text>
    </View>
  );
}

function Head({ head, top, width, onBack }: { head: PageHead; top: number; width: number; onBack: () => void }) {
  // A logo the phone could not draw is left out, and the name has the room.
  const [failed, setFailed] = useState<string | null>(null);
  const logo = head.logo && head.logo !== failed ? head.logo : null;
  const live = head.mark === 'live';
  return (
    <View style={[s.header, { paddingTop: top }]}>
      <Bar onBack={onBack} />
      <View style={s.hero}>
        <View style={s.heroWords}>
          <View style={s.heroTop}>
            <View style={[s.mark, live ? s.markLive : s.markQuiet]}>
              <Text style={[s.markText, !live && { color: color.onNavyMuted }]}>{t(MARK_KEY[head.mark]).toUpperCase()}</Text>
            </View>
            {/* A cup's line — its session, or what settles it — is longer than a round's, and is not cut short. */}
            {head.status ? <Text style={s.heroStatus} numberOfLines={2}>{head.status.toUpperCase()}</Text> : null}
          </View>
          <Text style={[s.heroName, head.name.length > LONG_NAME && s.heroNameLong]} numberOfLines={3} accessibilityRole="header">{head.name}</Text>
          {head.where ? <Text style={s.heroLine} numberOfLines={1}>{head.where}</Text> : null}
          {head.facts ? <Text style={s.heroLine} numberOfLines={1}>{head.facts}</Text> : null}
        </View>
        {logo && (
          <View style={s.logoBox}>
            <Image source={{ uri: logo }} style={s.logo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
          </View>
        )}
      </View>
      {head.scoreboard && <Board board={head.scoreboard} width={width} />}
    </View>
  );
}

/**
 * A cup's two teams and their points, in the head whichever tab is open: each
 * side its mark, the name a scoreboard has room for and the whole name under
 * it, and its points — the side that is behind drawn quieter.
 */
function Board({ board, width }: { board: Scoreboard; width: number }) {
  // The design's sizes where the two halves have room for them, and the next ones down where they have not.
  const type = useMemo(() => boardType(board, width), [board, width]);
  const pointsType = { fontSize: type.points, lineHeight: type.points + 2 };
  const shortType = { fontSize: type.short, lineHeight: type.short + 4, letterSpacing: type.short * BOARD_SPACING };
  const points = (side: TeamSide) => (
    <Text style={[s.boardPoints, pointsType, side.behind && s.boardBehind]}>{side.points}</Text>
  );
  const who = (side: TeamSide, end: boolean) => (
    <View style={s.boardWho}>
      <View style={[s.boardShortRow, end && { justifyContent: 'flex-end' }]}>
        {!end && <TeamMark side={side} />}
        <Text style={[s.boardShort, shortType, end && s.toEnd]} numberOfLines={shortLines(side)}>{side.short}</Text>
        {end && <TeamMark side={side} />}
      </View>
      {side.name ? <Text style={[s.boardName, end && s.toEnd]} numberOfLines={2}>{side.name}</Text> : null}
    </View>
  );
  return (
    // Read out as one line: «ALTAI 3.5, WELLCOM 2.5».
    <View style={s.board} accessible accessibilityLabel={board.spoken}>
      <View style={s.boardHalf}>{who(board.a, false)}{points(board.a)}</View>
      <View style={s.boardSplit} />
      <View style={s.boardHalf}>{points(board.b)}{who(board.b, true)}</View>
    </View>
  );
}

/** A team's mark beside its name: its logo, where the record holds one a phone can draw, and a square of its colour otherwise. */
function TeamMark({ side }: { side: TeamSide }) {
  const [failed, setFailed] = useState<string | null>(null);
  const logo = side.logo && side.logo !== failed ? side.logo : null;
  return logo
    ? <Image source={{ uri: logo }} style={s.boardLogo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
    : <View style={[s.boardSquare, { backgroundColor: side.color }]} />;
}

// ---- The tabs ----

type ViewProps = {
  tn: Tournament; state: State; viewer: PageViewer; now: number; lang: Lang; width: number;
  /** The page is what the member is looking at: no other page or tab of the app is in front. */
  focused: boolean;
  /** This tab is the one chosen. */
  shown: boolean;
};

// A tab that is not the one chosen is not drawn again: it stays as the member
// left it — what was chosen on it, what was typed — and catches up when it is
// chosen. (Put aside with `display: none`, a list keeps its place on a phone;
// a browser forgets it.)
const asLeft = (was: ViewProps, is: ViewProps) => !was.shown && !is.shown;

const openOnV1 = (path: string) => { openV1(path).catch(() => {}); };
const doorLabel = (door: Door) => (door.opens ? `${t('mpEnterScore')} · ${door.opens}` : t('mpEnterScore'));

// ---- «Тэргүүлэгчид» ----

const BoardView = memo(function BoardView({ tn, state, viewer, now, lang, width, focused, shown }: ViewProps) {
  const router = useRouter();
  const [net, setNet] = useState(false);
  const [division, setDivision] = useState('all');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  // How many lines of a table are shown: «Цааш үзэх» brings a page more, to every table at once (V1's way).
  const [limit, setLimit] = useState<number>(TN_PAGE_SIZE);
  // The field has the keyboard.
  const [typing, setTyping] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const narrow = width < WIDE_FROM;
  const looking = query.trim() !== '';

  const board = useMemo(
    // A name is looked for in the whole field, whichever division was chosen before.
    () => boardTab(tn, { t, lang, viewer, now, net, division: looking ? 'all' : division, query, limit, wide: !narrow }),
    [tn, lang, viewer, now, net, division, looking, query, limit, narrow],
  );
  const under = useMemo(() => underBoard(tn, state, { t, lang }), [tn, state, lang]);
  // One width for every table of the board, so that the divisions' columns stand in line.
  const posWidth = useMemo(() => posWidthOf(board.tables), [board.tables]);

  // Each of these starts the board again: its first page, from its first line.
  const restart = () => {
    setLimit(TN_PAGE_SIZE);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };
  const chooseNet = (next: boolean) => { setNet(next); restart(); };
  const chooseDivision = (next: string) => { setDivision(next); restart(); };
  const type = (text: string) => { setQuery(text); restart(); };
  // A field that goes while it has the keyboard may not say that it lost it.
  const closeSearch = () => { setSearching(false); setTyping(false); type(''); };

  // With nothing else to choose over the board, the row is the search field itself.
  const bare = board.net === null && !board.label && board.divisions.length === 0;
  // The field is there when it is asked for, where it is all the row has, and for as long as it holds a name.
  const field = board.state !== 'empty' && (searching || bare || looking);
  // While a name is looked for, the member's own place gives its room to what is found:
  // under a keyboard there is little of it.
  const seeking = field && (searching || typing || looking);
  const memberId = viewer?.id;
  const last = board.tables.length - 1;

  return (
    <View style={s.fill}>
      {(board.mine || board.door) && !seeking && <Strip mine={board.mine} door={board.door} />}
      {board.state !== 'empty' && (field ? (
        <View style={[s.filter, bare && { paddingRight: PAD_X }]}>
          <View style={s.search}>
            <SearchIcon color={color.muted} />
            <TextInput
              style={s.searchInput} value={query} onChangeText={type} autoFocus={!bare}
              placeholder={t('tnSearchPlayer')} placeholderTextColor={color.muted} accessibilityLabel={t('tnSearchPlayer')}
              autoCorrect={false} autoCapitalize="none" returnKeyType="search"
              onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
            />
            {bare && query ? (
              <IconButton label={t('clear')} onPress={() => type('')}><CloseIcon size={16} color={color.muted} /></IconButton>
            ) : null}
          </View>
          {!bare && <IconButton label={t('close')} onPress={closeSearch}><CloseIcon color={color.ink} /></IconButton>}
        </View>
      ) : (
        <View style={s.filter}>
          {board.net !== null ? (
            <View style={s.segments}>
              <Segment label={t('spGross')} on={!board.net} minWidth={narrow ? 60 : 68} first onPress={() => chooseNet(false)} />
              <Segment label={t('spNet')} on={board.net} minWidth={narrow ? 52 : 60} onPress={() => chooseNet(true)} />
            </View>
          ) : board.label ? (
            <Text style={s.reading} numberOfLines={1}>{board.label.toUpperCase()}</Text>
          ) : <View />}
          <View style={s.filterEnd}>
            {board.divisions.map(d => (
              <Pick key={d.id} label={d.label} on={d.on} minWidth={d.id === 'all' ? (narrow ? 44 : 52) : (narrow ? 36 : 44)} onPress={() => chooseDivision(d.id)} />
            ))}
            <IconButton label={t('tnSearchPlayer')} onPress={() => setSearching(true)}><SearchIcon size={20} color={color.ink} /></IconButton>
          </View>
        </View>
      ))}

      <ScrollView ref={scroll} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {board.warn && <Tile><T kind="muted">{board.warn}</T></Tile>}
        {board.state === 'empty' && <Tile><T kind="muted">{t('tnEmpty')}</T></Tile>}
        {board.state === 'none' && <Tile><T kind="muted">{t('tnNoMatch')}</T></Tile>}
        {board.tables.map((table, i) => (
          <Table
            key={table.key} table={table} columns={board.columns} posWidth={posWidth} updated={i === last ? board.updated : null}
            onMore={() => setLimit(n => n + TN_PAGE_SIZE)}
          />
        ))}
        {under.sponsors.length > 0 && <Sponsors list={under.sponsors} width={width} live={shown && focused} />}
        {(under.results || (under.canSubscribe && memberId)) && (
          <View style={s.rows}>
            {under.results && (
              <NavRow first title={t('tnResults')} sub={under.results.sub} onPress={() => router.push(under.results!.route)} />
            )}
            {under.canSubscribe && memberId && (
              <Subscribe tournamentId={tn.id} memberId={memberId} watching={shown && focused} first={!under.results} sub={under.subscribeSub} />
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}, asLeft);

/**
 * The member's own place over the board, with the way to their card. On a
 * phone too narrow for the two side by side — or while the button has the
 * tee time to say as well — the button goes under the numbers, at full width.
 */
function Strip({ mine, door }: { mine: MyPlace | null; door: Door | null }) {
  const router = useRouter();
  return (
    <View style={s.strip}>
      {mine && (
        // Read out as one line: «Таны байр T5, Нийт −1, Нүх 12».
        <View
          style={s.stripNumbers} accessible
          accessibilityLabel={`${mine.caption} ${mine.pos}, ${mine.totalLabel} ${mine.total.text}, ${mine.thruLabel} ${mine.thru}`}
        >
          <View>
            <Text style={s.stripCaption}>{mine.caption}</Text>
            <Text style={s.stripValue}>{mine.pos}</Text>
          </View>
          <View>
            <Text style={s.stripLabel}>{mine.totalLabel.toUpperCase()}</Text>
            <Text style={[s.stripValue, { color: inkOf(mine.total.tone) }]}>{mine.total.text}</Text>
          </View>
          <View>
            <Text style={s.stripLabel}>{mine.thruLabel.toUpperCase()}</Text>
            <Text style={s.stripValue}>{mine.thru}</Text>
          </View>
        </View>
      )}
      {door && (
        // Before the flight's tee time the card is not open yet: the button says when it will be.
        <View style={s.stripDoor}>
          <Button label={doorLabel(door)} off={door.opens !== null} onPress={() => router.push(door.route)} />
        </View>
      )}
    </View>
  );
}

function Segment({ label, on, minWidth, first = false, onPress }: { label: string; on: boolean; minWidth: number; first?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={[s.segment, { minWidth }, first ? s.segmentFirst : s.segmentLast, on && s.segmentOn]}
    >
      <Text style={[s.pickText, on && { color: color.white }]}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

/** One of a row of words to choose from, the chosen one underlined: a division, a round. */
function Pick({ label, on, minWidth, onPress }: { label: string; on: boolean; minWidth: number; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.pick, { minWidth }]}>
      <Text style={[s.pickText, on && { color: color.ink }]}>{label.toUpperCase()}</Text>
      {on && <View style={s.pickLine} />}
    </Pressable>
  );
}

function Table({ table, columns, posWidth, updated, onMore }: {
  table: BoardTable; columns: BoardTab['columns']; posWidth: number; updated: string | null; onMore: () => void;
}) {
  return (
    <View style={s.table}>
      {table.heading && <Text style={s.tableHeading} accessibilityRole="header">{table.heading}</Text>}
      <View style={s.thead}>
        <Text style={[s.th, { width: posWidth }]} numberOfLines={1}>{t('tnPos').toUpperCase()}</Text>
        <Text style={[s.th, s.cName]} numberOfLines={1}>{table.who.toUpperCase()}</Text>
        <Text style={[s.th, s.cTotal]} numberOfLines={1}>{columns.total.toUpperCase()}</Text>
        <Text style={[s.th, s.cThru]} numberOfLines={1}>{columns.thru.toUpperCase()}</Text>
        {columns.rounds.map(r => <Text key={r} style={[s.th, s.cRound]} numberOfLines={1}>{r}</Text>)}
      </View>
      {table.rows.map(row => (row.kind === 'cut'
        ? <CutLine key={row.key} row={row} />
        : <Line key={row.key} row={row} columns={columns} posWidth={posWidth} />))}
      {(table.rest > 0 || updated) && (
        <View style={s.tableFoot}>
          {table.rest > 0 && <Button kind="outline" label={`${t('showMore')} (${table.rest})`} onPress={onMore} />}
          {updated && <Text style={s.updated}>{updated}</Text>}
        </View>
      )}
    </View>
  );
}

// A line of the board as a screen reader says it: the place, the name, the total, how far round, and how it moved.
function spoken(row: BoardRow, columns: BoardTab['columns']): string {
  return [
    row.out ? null : `${t('tnPos')} ${row.pos}`,
    row.name,
    row.mine ? t('you') : null,
    `${columns.total} ${row.total.text}`,
    `${columns.thru} ${row.thru}`,
    row.move && row.move.dir !== 'same' ? t(row.move.dir === 'up' ? 'tnMovedUp' : 'tnMovedDown', { n: row.move.n }) : null,
    row.sub,
  ].filter(Boolean).join(', ');
}

/** A line of the board. One with a card behind it leads there (07: src/play/player-card-screen.tsx). */
function Line({ row, columns, posWidth }: { row: BoardRow; columns: BoardTab['columns']; posWidth: number }) {
  const router = useRouter();
  const card = row.card;
  const quiet = row.out;
  return (
    <Pressable
      accessibilityRole={card ? 'link' : undefined} accessibilityLabel={spoken(row, columns)}
      disabled={!card} onPress={() => { if (card) router.push(card); }}
      style={({ pressed }) => [s.tr, row.mine && s.trMine, pressed && { opacity: 0.7 }]}
    >
      <View style={[s.posCell, { width: posWidth }]}>
        <Text style={[s.pos, quiet && s.quiet]}>{row.pos}</Text>
        {row.move && <Moved move={row.move} />}
      </View>
      <View style={s.cName}>
        <View style={s.nameLine}>
          <Text style={[s.name, row.first && s.nameFirst, row.mine && s.nameMine, quiet && s.quiet]} numberOfLines={1}>{row.name}</Text>
          {row.mine && <You />}
        </View>
        {row.sub ? <Text style={s.sub} numberOfLines={2}>{row.sub}</Text> : null}
      </View>
      <Text style={[s.total, s.cTotal, { color: quiet ? color.muted : inkOf(row.total.tone) }]}>{row.total.text}</Text>
      <Text style={[s.thru, s.cThru]}>{row.thru}</Text>
      {row.rounds.map((c, i) => (
        <Text key={i} style={[s.round, s.cRound, { color: quiet ? color.muted : roundInk(c.tone) }]}>{c.text}</Text>
      ))}
    </Pressable>
  );
}

/** How a line moved since the round before: a dash for one that kept its place, a pointer and the places for one that did not. */
function Moved({ move }: { move: Move }) {
  if (move.dir === 'same') return <Text style={s.moveSame}>–</Text>;
  const ink = move.dir === 'up' ? color.ink : color.muted;
  return (
    <View style={s.move}>
      <Svg width={7} height={6} viewBox="0 0 7 6" aria-hidden>
        <Path d={move.dir === 'up' ? 'M3.5 0 7 6H0z' : 'M0 0h7L3.5 6z'} fill={ink} />
      </Svg>
      <Text style={[s.moveText, { color: ink }]}>{move.n}</Text>
    </View>
  );
}

function CutLine({ row }: { row: CutRow }) {
  return (
    <View style={s.cut}>
      <Text style={s.cutText} numberOfLines={1}>{row.left.toUpperCase()}</Text>
      {row.right ? <Text style={[s.cutText, { flexShrink: 0 }]}>{row.right.toUpperCase()}</Text> : null}
    </View>
  );
}

// ---- «Хуваарь» ----

const ScheduleView = memo(function ScheduleView({ tn, viewer, now, lang, chosen, onChoose }: ViewProps & {
  /** The round chosen; none chosen, the round of the day is shown. */
  chosen: number | null;
  onChoose: (round: number) => void;
}) {
  const router = useRouter();
  const schedule = useMemo(() => scheduleTab(tn, { viewer, now, chosen, t, lang }), [tn, viewer, now, chosen, lang]);
  const door = schedule.door;
  const rounds = schedule.rounds;
  return (
    <ScrollView contentContainerStyle={s.page}>
      {door && (
        <Tile>
          <Button label={doorLabel(door)} off={door.opens !== null} onPress={() => router.push(door.route)} />
        </Tile>
      )}
      <View style={[s.shelf, rounds.length > 0 && { paddingTop: 3 }]}>
        <View style={[s.shelfHead, rounds.length > 0 && { marginBottom: 3 }]}>
          <Text style={s.shelfTitle} accessibilityRole="header">{schedule.title}</Text>
          {rounds.length > 0 && (
            <View style={s.roundPicks}>
              {rounds.map(r => <Pick key={r.n} label={r.label} on={r.on} minWidth={touch} onPress={() => onChoose(r.n)} />)}
            </View>
          )}
        </View>
        {schedule.flights.length === 0
          ? <Text style={s.none}>{t('tnNoDraw')}</Text>
          : schedule.flights.map(f => <Flight key={f.gid} flight={f} />)}
      </View>
    </ScrollView>
  );
}, asLeft);

/** A flight of the draw: its number, when it tees off and from where, and who is in it. */
function Flight({ flight: f }: { flight: FlightCard }) {
  const router = useRouter();
  const enter = f.enter;
  return (
    <View style={flightFrame}>
      <FlightHead title={f.title} mine={f.mine} division={f.division} teeTime={f.teeTime} from={f.from} />
      {f.players.map(p => (
        <View key={p.key} style={s.player}>
          <Text style={s.playerName} numberOfLines={1}>{p.name}</Text>
          {p.division && <Tag label={p.division} tone="outline" />}
          {p.hcp && <Text style={s.playerHcp}>{p.hcp}</Text>}
        </View>
      ))}
      {/* For the flight's own players and the officials: where its strokes are entered (10). */}
      {enter && <FlightLink label={t('mpEnterScore')} onPress={() => router.push(enter)} />}
    </View>
  );
}

// ---- «Мэдээлэл» ----

const InfoView = memo(function InfoView({ tn, now, lang }: ViewProps) {
  const info = useMemo(() => infoTab(tn, { now, t, lang }), [tn, now, lang]);
  const web = info.web;
  return (
    <ScrollView contentContainerStyle={s.page}>
      {info.rows.length > 0 && (
        <View style={s.rows}>
          {info.rows.map((row, i) => (
            <View key={row.label} style={[s.fact, i > 0 && s.rule]}>
              <Text style={s.factLabel}>{row.label}</Text>
              <Text style={s.factValue}>{row.value}</Text>
            </View>
          ))}
        </View>
      )}
      {info.description ? <Tile><T>{info.description}</T></Tile> : null}
      {info.guide && (
        <Tile title={t('tnGuide')}>
          {info.guide.text ? <T>{info.guide.text}</T> : null}
          {info.guide.image && <Picture uri={info.guide.image} label={t('tnGuide')} />}
        </Tile>
      )}
      {info.rules && <RulesTile doc={info.rules} />}
      {web && (
        <View style={s.rows}>
          <NavRow first leaves title={t('openInWeb')} onPress={() => openOnV1(web.path)} />
        </View>
      )}
      {info.updated && <Text style={[s.updated, { paddingTop: 4 }]}>{info.updated}</Text>}
    </ScrollView>
  );
}, asLeft);

/** A picture at the width of its tile and its own height, once the phone has measured it. One it cannot read is left out. */
function Picture({ uri, label }: { uri: string; label: string }) {
  // The picture's width over its height; 0 for one that could not be read.
  const [shape, setShape] = useState<{ uri: string; ratio: number } | null>(null);
  useEffect(() => {
    let alive = true;
    Image.getSize(
      uri,
      (w, h) => { if (alive) setShape({ uri, ratio: w > 0 && h > 0 ? w / h : 0 }); },
      () => { if (alive) setShape({ uri, ratio: 0 }); },
    );
    return () => { alive = false; };
  }, [uri]);
  const ratio = shape && shape.uri === uri ? shape.ratio : 0;
  if (!ratio) return null;
  return (
    <Image
      source={{ uri }} style={[s.picture, { aspectRatio: ratio }]} resizeMode="contain"
      accessibilityLabel={label} onError={() => setShape({ uri, ratio: 0 })}
    />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  fill: { flex: 1 },
  aside: { display: 'none' },   // a tab that is not the one chosen: kept as it was left, and not drawn
  page: { gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR },
  rule: { borderTopWidth: 1, borderTopColor: color.line },

  header: { backgroundColor: color.navy, paddingHorizontal: HEAD_PAD, paddingBottom: 14 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 2 },
  barTitle: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  hero: { paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroWords: { flex: 1, minWidth: 0, gap: 4 },
  heroTop: { minHeight: 18, flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { flexShrink: 0, borderRadius: radius.tag, paddingHorizontal: 6, paddingVertical: 2 },
  markLive: { backgroundColor: color.red },
  markQuiet: { borderWidth: 1, borderColor: color.onNavyLine, paddingHorizontal: 5, paddingVertical: 1 },
  markText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.white },
  heroStatus: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.onNavyMuted },
  heroName: { fontFamily: font.display, fontSize: 30, lineHeight: 34, letterSpacing: 0.3, color: color.white, textTransform: 'uppercase' },
  heroNameLong: { fontSize: 24, lineHeight: 28, letterSpacing: 0.24 },
  heroLine: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  logoBox: { width: 56, height: 56, borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, overflow: 'hidden' },
  logo: { width: '100%', height: '100%' },

  // The measures are the model's (BOARD): the sizes of the board's type are worked out from them.
  board: { height: 64, marginHorizontal: BOARD.inset - HEAD_PAD, marginTop: 12, borderRadius: 6, backgroundColor: color.navyRaised, flexDirection: 'row', overflow: 'hidden' },
  boardSplit: { width: BOARD.split, backgroundColor: color.navy },
  boardHalf: { flex: 1, minWidth: 0, paddingHorizontal: BOARD.pad, flexDirection: 'row', alignItems: 'center', gap: BOARD.gap },
  // The points keep their room; the team has the rest of its half. Its whole name goes on to a second line where one
  // is not enough, and is cut short only after that.
  boardWho: { flex: 1, minWidth: 0 },
  boardShortRow: { flexDirection: 'row', alignItems: 'center', gap: BOARD.gap },
  boardSquare: { flexShrink: 0, width: BOARD.mark, height: BOARD.mark, borderRadius: 2, borderWidth: 1, borderColor: color.white },
  boardLogo: { flexShrink: 0, width: BOARD.logo, height: BOARD.logo },
  boardShort: { flexShrink: 1, minWidth: 0, fontFamily: font.display, color: color.white },
  boardName: { fontFamily: font.text, fontSize: 11, lineHeight: 14, color: color.onNavyMuted },
  boardPoints: { flexShrink: 0, fontFamily: font.display, color: color.white, fontVariant: ['tabular-nums'] },
  boardBehind: { fontFamily: font.displaySemi, color: color.onNavyMuted },
  toEnd: { textAlign: 'right' },

  tabs: { height: 44, backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  // At least as wide as the row, so that names that fit share it; as wide as the names where they do not.
  tabsRow: { flexGrow: 1 },
  tab: { flexGrow: 1, height: 43, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: font.textBold, fontSize: 11, letterSpacing: 0.44, color: color.muted },
  tabLine: { position: 'absolute', left: 8, right: 8, bottom: 0, height: 3, backgroundColor: color.accent },

  // The numbers keep their width and take what room there is; the button has what is left, or the row under them.
  strip: {
    minHeight: 64, paddingHorizontal: PAD_X, paddingVertical: 10, backgroundColor: color.ask, borderBottomWidth: 1, borderBottomColor: color.askLine,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8,
  },
  stripNumbers: { flexGrow: 1000, flexShrink: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 18 },
  stripDoor: { flexGrow: 1 },
  stripCaption: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink },
  stripLabel: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  stripValue: { fontFamily: font.display, fontSize: 26, lineHeight: 28, color: color.ink, fontVariant: ['tabular-nums'] },

  filter: {
    height: 56, paddingLeft: PAD_X, paddingRight: 4, backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4,
  },
  filterEnd: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 2 },
  segments: { flexShrink: 0, flexDirection: 'row' },
  segment: { height: touch, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: color.field, backgroundColor: color.white },
  segmentFirst: { borderTopLeftRadius: 4, borderBottomLeftRadius: 4 },
  segmentLast: { borderTopRightRadius: 4, borderBottomRightRadius: 4, marginLeft: -1 },
  segmentOn: { backgroundColor: color.navy, borderColor: color.navy },
  reading: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  pick: { height: touch, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  pickText: { fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  pickLine: { position: 'absolute', left: 8, right: 8, bottom: 4, height: 3, backgroundColor: color.accent },
  search: { flex: 1, minWidth: 0, height: touch, borderRadius: radius.button, borderWidth: 1, borderColor: color.field, backgroundColor: color.white, paddingLeft: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchInput: { flex: 1, minWidth: 0, height: 42, fontFamily: font.text, fontSize: 15, color: color.ink, padding: 0 },

  table: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  tableHeading: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 8, fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink },
  thead: { height: 30, paddingHorizontal: PAD_X, backgroundColor: color.cell, flexDirection: 'row', alignItems: 'center', gap: 6 },
  th: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  // The columns after the place (posWidthOf): the name with what room is left, the total, the holes played, the rounds.
  cName: { flex: 1, minWidth: 0 },
  cTotal: { width: 46, textAlign: 'right' },
  cThru: { width: 40, textAlign: 'right' },
  cRound: { width: 30, textAlign: 'right' },
  tr: { minHeight: 42, paddingHorizontal: PAD_X, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: color.line },
  trMine: { backgroundColor: color.ask },
  posCell: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  pos: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  move: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  moveText: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] },
  moveSame: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.muted },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  nameFirst: { fontFamily: font.textSemi },
  nameMine: { fontFamily: font.textBold },
  quiet: { color: color.muted },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  total: { fontFamily: font.display, fontSize: 19, lineHeight: 22, fontVariant: ['tabular-nums'] },
  thru: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, fontVariant: ['tabular-nums'] },
  round: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, fontVariant: ['tabular-nums'] },
  cut: {
    height: 26, paddingHorizontal: PAD_X, backgroundColor: color.cell, borderTopWidth: 2, borderTopColor: color.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  cutText: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.ink },
  tableFoot: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 14, gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  updated: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, textAlign: 'center' },

  rows: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X },

  shelf: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 6 },
  shelfHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  shelfTitle: { flexShrink: 1, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  roundPicks: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 2, marginRight: -6 },
  none: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, paddingBottom: 8 },
  player: { minHeight: touch, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  playerName: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  playerHcp: { flexShrink: 0, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },

  fact: { minHeight: touch, paddingVertical: 12, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  factLabel: { flexShrink: 0, maxWidth: '45%', fontFamily: font.textMedium, fontSize: 13, lineHeight: 20, color: color.muted },
  factValue: { flex: 1, minWidth: 0, textAlign: 'right', fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  picture: { width: '100%', borderRadius: 4 },
});
