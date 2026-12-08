// 06 · Тэмцээн — a tournament's own page. Blocks, in order (screen
// decisions, 06): the navy head — the mark, the name, where, when and what
// is played, the organiser's logo — and the tabs under it.
//   «Тэргүүлэгчид»: the member's own place with the way to their card; how
//     the board is read — gross or net, a division, a name looked for; the
//     board with its movement and its cut; the sponsors; the way to the
//     results; the wish to be told of the tournament's news.
//   «Флайтууд», once a round is drawn: the flights by what they are doing,
//     each with how its players stand (src/play/flights-view.tsx); a flight
//     opens its own page, the card hole by hole (src/play/flight-screen.tsx).
//   «Хуваарь»: a round's flights, a card for each.
//   «Мэдээлэл»: the facts, the description and the «Удирдамж».
//
// Everything on it is worked out in src/play/tournament-model.ts, by V1's
// rules (@ubgolf/core/tournament-page). The page is the app's own for what
// is ranked on a board. Match play's Match Center is still V1's, and so are
// the pages the links here lead to — a player's card (07), where a flight's
// strokes are entered (10), the results (08): they open on V1's site, in the
// browser inside the app.
//
// One thing is written here, and it is real: the member's wish to be told
// (src/data/tournaments.ts, setSubscribed).
import { memo, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Image, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View, useWindowDimensions,
  type ColorValue, type NativeScrollEvent, type NativeSyntheticEvent,
} from 'react-native';
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { TN_PAGE_SIZE } from '@ubgolf/core/tournament-page';
import { setSubscribed, watchSubscribed, type Tournament } from '../data/tournaments';
import { useSession } from '../data/use-session';
import { openV1, openWeb } from '../data/web';
import { getLang, t, type Key, type Lang } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { BackIcon, CloseIcon, SearchIcon } from '../ui/icons';
import { Button, IconButton, T, Tag, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { useStill } from '../ui/use-still';
import { FlightHead, FlightLink, flightFrame } from './flight-card';
import { FlightsView } from './flights-view';
import { You } from './tournament-list';
import {
  LONG_NAME, boardTab, infoTab, pageHead, scheduleTab, underBoard,
  type BoardRow, type BoardTab, type BoardTable, type CutRow, type Door, type FlightCard, type Move, type MyPlace,
  type PageHead, type PageViewer, type Sponsor, type Tab,
} from './tournament-model';
import { tournamentId, type Mark, type State, type Tone } from './tournaments-model';
import { useTournament } from './use-tournament';

const TAB_KEY: Record<Tab, Key> = { board: 'tnLeaderboard', flights: 'flights', schedule: 'spSchedule', info: 'tnInfo' };
const MARK_KEY: Record<Mark, Key> = { live: 'tagLive', open: 'tnRegOpen', soon: 'tnSoon', final: 'tnFinal' };
const MINUTE = 60_000;
// The sponsors take the card in turn, as on V1's page: one gives way after
// this long, and waits this long after a finger was last on it.
const TURN_MS = 3500;
const RESUME_MS = 5000;
// The screen's side padding, which the sponsors' plaques are measured against.
const PAD_X = 16;
// Narrower than this, the board has no room for round columns beside a name,
// and the choices over it stand closer together.
const WIDE_FROM = 360;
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
 * The time, to the minute, for as long as the page is looked at: the way to
 * a card opens at the flight's tee time, and today becomes tomorrow, with
 * no reload.
 */
function useMinute(): number {
  const [now, setNow] = useState(() => Date.now());
  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      const at = Date.now();
      setNow(was => (Math.floor(was / MINUTE) === Math.floor(at / MINUTE) ? was : at));
      // Again just after the phone's clock turns the minute, so «08:00-д нээгдэнэ» gives way at 08:00.
      timer = setTimeout(tick, MINUTE - (at % MINUTE) + 50);
    };
    tick();
    return () => clearTimeout(timer);
  }, []));
  return now;
}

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
  const [chosen, setTab] = useState<Tab>('board');
  // A tab is drawn when it is first opened, and then kept as the member left it.
  const [opened, setOpened] = useState<Record<Tab, boolean>>({ board: true, flights: false, schedule: false, info: false });
  // The round the «Хуваарь» tab shows: the one the member chose there, or was sent to from «Флайтууд»; none chosen, the round of the day.
  const [drawRound, setDrawRound] = useState<number | null>(null);

  const lang = getLang();
  const head = useMemo(() => (tn ? pageHead(tn, { now, t, lang }) : null), [tn, now, lang]);

  // Opened from the list or from a notice, that is underneath; opened by its address alone, the «Тоглох» tab is.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/play'));
  const choose = (next: Tab) => {
    setTab(next);
    setOpened(o => (o[next] ? o : { ...o, [next]: true }));
  };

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

  const webPath = head.webPath;
  // «Флайтууд» is there only while a round is drawn: should the draw be taken away while it is looked at, the board is.
  const tab: Tab = head.tabs.includes(chosen) ? chosen : 'board';
  const shared = { tn, state: head.state, viewer: member, now, lang, width, focused };
  return (
    <View style={s.screen}>
      <Head head={head} top={top} onBack={back} />
      {head.kind === 'web' ? (
        // Match play: the Match Center is V1's until the app has its own (06b).
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{t('tnMatchOnWeb')}</T>
            {webPath && <Button label={t('openInWeb')} onPress={() => { openV1(webPath).catch(() => {}); }} />}
          </Tile>
        </View>
      ) : (
        <>
          <TabRow tabs={head.tabs} tab={tab} onChoose={choose} />
          {opened.board && (
            // The board has a field to type a name into: its list ends where the keyboard begins.
            <KeyboardAvoidingView behavior="padding" style={tab === 'board' ? s.fill : s.aside}>
              <BoardView {...shared} shown={tab === 'board'} />
            </KeyboardAvoidingView>
          )}
          {opened.flights && head.tabs.includes('flights') && (
            <View style={tab === 'flights' ? s.fill : s.aside}>
              <FlightsView
                tn={tn} viewer={member} lang={lang} shown={tab === 'flights'}
                onSchedule={(round) => { if (round !== null) setDrawRound(round); choose('schedule'); }}
              />
            </View>
          )}
          {opened.schedule && (
            <View style={tab === 'schedule' ? s.fill : s.aside}>
              <ScheduleView {...shared} shown={tab === 'schedule'} chosen={drawRound} onChoose={setDrawRound} />
            </View>
          )}
          {opened.info && <View style={tab === 'info' ? s.fill : s.aside}><InfoView {...shared} shown={tab === 'info'} /></View>}
        </>
      )}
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

function Head({ head, top, onBack }: { head: PageHead; top: number; onBack: () => void }) {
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
            {head.status ? <Text style={s.heroStatus} numberOfLines={1}>{head.status.toUpperCase()}</Text> : null}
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
    </View>
  );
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
              <NavRow first leaves title={t('tnResults')} sub={under.results.sub} onPress={() => openOnV1(under.results!.path)} />
            )}
            {under.canSubscribe && memberId && (
              <Subscribe tournamentId={tn.id} memberId={memberId} watching={shown && focused} first={!under.results} />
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
          <Button label={doorLabel(door)} off={door.opens !== null} onPress={() => openOnV1(door.path)} />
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

/** A line of the board. One with a card behind it leads there — V1's page, until the app has its own (07). */
function Line({ row, columns, posWidth }: { row: BoardRow; columns: BoardTab['columns']; posWidth: number }) {
  const path = row.cardPath;
  const quiet = row.out;
  return (
    <Pressable
      accessibilityRole={path ? 'link' : undefined} accessibilityLabel={spoken(row, columns)} accessibilityHint={path ? t('openInWeb') : undefined}
      disabled={!path} onPress={() => { if (path) openOnV1(path); }}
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

/**
 * The sponsors, in the organiser's order. One is a plaque; two or more take
 * the plaque in turn (V1: mountSponsorCarousel) — swiped by hand, and moving
 * on by themselves while the page is looked at, unless the phone asks for
 * the screen to keep still.
 */
function Sponsors({ list, width, live }: { list: Sponsor[]; width: number; live: boolean }) {
  const still = useStill();
  const track = useRef<ComponentRef<typeof ScrollView>>(null);
  const at = useRef(0);          // the plaque in view
  const held = useRef(false);    // a finger is on the track
  const lifted = useRef(0);      // when it was last taken off
  const [index, setIndex] = useState(0);
  const count = list.length;
  const page = Math.max(1, width - 2 * PAD_X);

  useEffect(() => {
    if (!live || still || count < 2) return;
    const timer = setInterval(() => {
      if (held.current || Date.now() - lifted.current < RESUME_MS) return;
      track.current?.scrollTo({ x: ((at.current + 1) % count) * page, animated: true });
    }, TURN_MS);
    return () => clearInterval(timer);
  }, [live, still, count, page]);

  if (count === 1) {
    return (
      <View style={s.sponsors}>
        <Text style={s.caption}>{t('tnSponsors')}</Text>
        <Plaque sponsor={list[0]} />
      </View>
    );
  }
  // The dots follow the track, whoever moved it.
  const see = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.x / page)));
    if (i !== at.current) { at.current = i; setIndex(i); }
  };
  const hold = () => { held.current = true; };
  const lift = () => { held.current = false; lifted.current = Date.now(); };
  return (
    <View style={s.sponsors}>
      <Text style={s.caption}>{t('tnSponsors')}</Text>
      <ScrollView
        ref={track} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={32}
        onScroll={see} onMomentumScrollEnd={(e) => { see(e); lift(); }}
        onTouchStart={hold} onTouchEnd={lift} onTouchCancel={lift} onScrollBeginDrag={hold} onScrollEndDrag={lift}
      >
        {list.map(sponsor => <View key={sponsor.key} style={{ width: page }}><Plaque sponsor={sponsor} /></View>)}
      </ScrollView>
      <View style={s.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {list.map((sponsor, i) => <View key={sponsor.key} style={[s.dot, i === Math.min(index, count - 1) && s.dotOn]} />)}
      </View>
    </View>
  );
}

/** A sponsor's mark, or their name where there is no mark a phone can draw. One with an address leads to it. */
function Plaque({ sponsor }: { sponsor: Sponsor }) {
  const [failed, setFailed] = useState<string | null>(null);
  const logo = sponsor.logo && sponsor.logo !== failed ? sponsor.logo : null;
  const link = sponsor.link;
  return (
    <Pressable
      accessibilityRole={link ? 'link' : 'image'} accessibilityLabel={sponsor.name || t('tnSponsors')}
      disabled={!link} onPress={() => { if (link) openWeb(link).catch(() => {}); }}
      style={({ pressed }) => [s.plaque, pressed && { opacity: 0.7 }]}
    >
      {logo
        ? <Image source={{ uri: logo }} style={s.plaqueLogo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
        : <Text style={s.plaqueName} numberOfLines={2}>{sponsor.name}</Text>}
    </Pressable>
  );
}

/**
 * «Мэдэгдэл авах»: the member's wish to be told of the tournament's news —
 * the server sends a notice to whoever is listed when a round's draw is
 * published. It is read while the row is looked at, and written for real.
 */
function Subscribe({ tournamentId: tnId, memberId, watching, first }: { tournamentId: string; memberId: string; watching: boolean; first: boolean }) {
  const key = `${tnId}/${memberId}`;
  const [told, setTold] = useState<{ key: string; on: boolean } | null>(null);
  // What the member just asked for, while it is being written: the switch stays where their finger left it.
  const [wish, setWish] = useState<boolean | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const here = useRef(true);
  useEffect(() => { here.current = true; return () => { here.current = false; }; }, []);
  // The wishes made so far: an answer that comes late speaks only for the latest.
  const asked = useRef(0);
  useEffect(
    () => (watching ? watchSubscribed(tnId, memberId, on => setTold({ key, on })) : undefined),
    [watching, tnId, memberId, key],
  );
  // null: the database has not said yet, and the switch waits for it.
  const on = told && told.key === key ? told.on : null;

  const change = async (want: boolean) => {
    if (on === null || wish !== null) return;
    const mine = ++asked.current;
    setWish(want);
    setTrouble(null);
    const answer = await setSubscribed(tnId, memberId, want, (late) => {
      // The wish the network was slow with has its answer at last: the line that asked for patience goes, or says it failed.
      if (here.current && asked.current === mine) setTrouble(late === 'done' ? null : t('tnSubTrouble'));
    });
    if (!here.current) return;
    // Written or not, the switch is the database's again: back where it was, if the wish was not kept.
    setWish(null);
    if (answer !== 'done') setTrouble(t(answer === 'offline' ? 'svErrNetwork' : answer === 'slow' ? 'slowNetwork' : 'tnSubTrouble'));
  };

  return (
    <View style={[s.subscribe, !first && s.rule]}>
      <View style={s.rowWords}>
        <Text style={s.rowTitle}>{t('mpSub')}</Text>
        <Text style={s.rowSub}>{t('spSubOn')}</Text>
        {trouble ? <Text style={s.trouble} accessibilityLiveRegion="polite">{trouble}</Text> : null}
      </View>
      <Switch
        value={wish ?? on === true} onValueChange={change} disabled={on === null || wish !== null}
        trackColor={{ false: color.field, true: color.navy }} thumbColor={color.white} ios_backgroundColor={color.field}
        accessibilityLabel={t('mpSub')} accessibilityHint={t('spSubOn')}
      />
    </View>
  );
}

// ---- «Хуваарь» ----

const ScheduleView = memo(function ScheduleView({ tn, viewer, now, lang, chosen, onChoose }: ViewProps & {
  /** The round chosen; none chosen, the round of the day is shown. */
  chosen: number | null;
  onChoose: (round: number) => void;
}) {
  const schedule = useMemo(() => scheduleTab(tn, { viewer, now, chosen, t, lang }), [tn, viewer, now, chosen, lang]);
  const door = schedule.door;
  const rounds = schedule.rounds;
  return (
    <ScrollView contentContainerStyle={s.page}>
      {door && (
        <Tile>
          <Button label={doorLabel(door)} off={door.opens !== null} onPress={() => openOnV1(door.path)} />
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
  const path = f.cardPath;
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
      {/* The flight's card, for its own players and the officials: V1's page, where its strokes are entered. */}
      {path && <FlightLink label={t('scorecard')} onPress={() => openOnV1(path)} />}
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
      {web && (
        <View style={s.rows}>
          <NavRow first leaves title={t('openInWeb')} sub={web.sub} onPress={() => openOnV1(web.path)} />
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

  header: { backgroundColor: color.navy, paddingHorizontal: 4, paddingBottom: 14 },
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

  sponsors: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 14, gap: 6 },
  caption: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  plaque: { height: 100, borderRadius: 8, borderWidth: 1, borderColor: color.line, backgroundColor: color.white, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  plaqueLogo: { width: '100%', height: '100%' },
  plaqueName: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.navy, textAlign: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingTop: 2 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.field },
  dotOn: { backgroundColor: color.ink },

  rows: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X },
  subscribe: { minHeight: 56, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowWords: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  rowSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  trouble: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.red, paddingTop: 2 },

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
