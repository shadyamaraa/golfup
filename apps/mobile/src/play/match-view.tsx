// The «Match Center» tab of a match-play tournament's page (06b), and that
// page's «Хуваарь» tab. The Match Center, in order: the member's own record
// with the way to their next match's holes; the matches on the course, those
// stopped for a while, those still to tee off and those decided, each a row
// that opens the match's own page; a cup's score session by session; every
// player's record, unfolded where it stands; the way to the results; the
// sponsors; the wish to be told as matches finish; the cups that are over.
// «Хуваарь» is the draw: every session with its matches, in the draw's order.
//
// Everything on them is worked out in src/play/match-model.ts, by V1's rules
// (@ubgolf/core/tournament-match). Nothing is written here but the member's
// wish to be told (src/play/tournament-under.tsx). The results are the app's
// own page (08: src/play/results-screen.tsx), and so is where a match's
// holes are entered (11: src/score/match-score-screen.tsx), over the tabs.
import { memo, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { tournamentsHeld, watchTournaments, type Tournament } from '../data/tournaments';
import { t, type Lang } from '../i18n';
import { color, font, touch } from '../theme/tokens';
import { ChevronDownIcon, ChevronRightIcon, ChevronUpIcon } from '../ui/icons';
import { Button, DotLine, T, Tag, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { UNDER_BAR } from '../ui/tab-bar-model';
import {
  cupHistory, matchSchedule, matchTab,
  type DrawBlock, type MatchBanner, type MatchChunk, type MatchDoor, type MatchRow, type MatchShelf, type PastCup, type RecordLine,
  type RowSide, type SessionTable, type Side, type StatsBlock,
} from './match-model';
import { You } from './tournament-list';
import { underBoard, type PageViewer } from './tournament-model';
import { Sponsors, Subscribe } from './tournament-under';
import { tournamentId, type State } from './tournaments-model';

// The screen's side padding.
const PAD_X = 16;
// Between a row's two sides: the match's number, how far it has got and how it stands — «WELLCOM 1 UP», as the design draws it.
const CENTRE = 104;

type Props = {
  tn: Tournament; state: State; viewer: PageViewer; now: number; lang: Lang; width: number;
  /** The page is what the member is looking at: no other page or tab of the app is in front. */
  focused: boolean;
  /** This tab is the one chosen. */
  shown: boolean;
};

// A tab that is not the one chosen is not drawn again: it stays as the member
// left it — what was unfolded — and catches up when it is chosen.
const asLeft = (was: Props, is: Props) => !was.shown && !is.shown;

const doorLabel = (door: MatchDoor) => (door.opens ? `${t('mpEnterScore')} · ${door.opens}` : t('mpEnterScore'));

// ---- «Match Center» ----

export const MatchCenterView = memo(function MatchCenterView({ tn, state, viewer, now, lang, width, focused, shown, onSchedule }: Props & {
  /** To the «Хуваарь» tab, where every match of the draw is. */
  onSchedule: () => void;
}) {
  const router = useRouter();
  // The decided sessions the member unfolded: they stay open while results come in.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const [records, setRecords] = useState(false);
  const tab = useMemo(() => matchTab(tn, { viewer, now, t, lang }), [tn, viewer, now, lang]);
  const under = useMemo(() => underBoard(tn, state, { t, lang }), [tn, state, lang]);
  if (!tab) return null;
  const open = (row: MatchRow) => { if (row.route) router.push(row.route); };
  const fold = (key: string) => setOpened(was => ({ ...was, [key]: !was[key] }));
  const memberId = viewer?.id;
  const { stats } = tab;
  const { results } = under;
  return (
    <View style={s.fill}>
      {(tab.banner || tab.door) && <Banner banner={tab.banner} door={tab.door} />}
      <ScrollView contentContainerStyle={s.page}>
        {tab.shelves.length === 0 && <Tile><T kind="muted">{t('mpNoMatches')}</T></Tile>}
        {tab.shelves.map(shelf => (
          <Shelf key={shelf.state} shelf={shelf} opened={opened} onFold={fold} onOpen={open} onSchedule={onSchedule} />
        ))}
        {tab.sessions && <Sessions table={tab.sessions} />}
        {tab.standings.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionTitle} accessibilityRole="header">{t('mpStandings')}</Text>
            <Records rows={tab.standings} />
          </View>
        )}
        {(stats || results) && (
          <View style={s.section}>
            {stats && (
              // Every player's record stands behind its row until it is asked for: mid-cup the score and the matches come first.
              <Pressable
                accessibilityRole="button" accessibilityState={{ expanded: records }} onPress={() => setRecords(was => !was)}
                style={({ pressed }) => [s.unfold, pressed && { opacity: 0.6 }]}
              >
                <View style={s.unfoldWords}>
                  <Text style={s.unfoldTitle} numberOfLines={1}>{t('mpStats')}</Text>
                  <Text style={s.unfoldSub} numberOfLines={2}>{t('mpStatsSub')}</Text>
                </View>
                {records ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
              </Pressable>
            )}
            {stats && records && <Stats stats={stats} />}
            {results && (
              <View style={[s.padded, stats && s.rule]}>
                <NavRow first title={t('tnResults')} sub={results.sub} onPress={() => router.push(results.route)} />
              </View>
            )}
          </View>
        )}
        {under.sponsors.length > 0 && <Sponsors list={under.sponsors} width={width} live={shown && focused} />}
        {under.canSubscribe && memberId && (
          <View style={[s.section, s.padded]}>
            <Subscribe tournamentId={tn.id} memberId={memberId} watching={shown && focused} first sub={under.subscribeSub} />
          </View>
        )}
        {tab.kind === 'cup' && <History current={tn.id} lang={lang} watching={shown && focused} />}
      </ScrollView>
    </View>
  );
}, asLeft);

/**
 * The member's own record over the matches, with the way to their next
 * match's holes. On a phone too narrow for the two side by side — or while
 * the button has the tee time to say as well — the button goes under the
 * record, at full width.
 */
function Banner({ banner, door }: { banner: MatchBanner | null; door: MatchDoor | null }) {
  const router = useRouter();
  return (
    <View style={s.strip}>
      {banner && (
        // Read out as one line: «Таны үзүүлэлт · ALTAI: 0.5 оноо, 0 ялалт, 0 ялагдал, 1 тэнцээ».
        <View style={s.stripWords} accessible accessibilityLabel={banner.spoken}>
          <Text style={s.stripCaption} numberOfLines={2}>{banner.caption}</Text>
          <View style={s.stripLine}>
            <Text style={s.stripValue}>{banner.points}</Text>
            <Text style={s.stripSub} numberOfLines={1}>{banner.line}</Text>
          </View>
        </View>
      )}
      {door && (
        // Before the match's tee time its holes are not open yet: the button says when they will be.
        <View style={s.stripDoor}>
          <Button label={doorLabel(door)} off={door.opens !== null} onPress={() => router.push(door.route)} />
        </View>
      )}
    </View>
  );
}

function Shelf({ shelf, opened, onFold, onOpen, onSchedule }: {
  shelf: MatchShelf; opened: Record<string, boolean>; onFold: (key: string) => void; onOpen: (row: MatchRow) => void;
  onSchedule: () => void;
}) {
  const rest = shelf.rest;
  return (
    <View style={s.section}>
      <View style={s.shelfHead}>
        {/* Read out as one heading: «Шууд, 5 матч». */}
        <View style={s.shelfTitle} accessible accessibilityRole="header" accessibilityLabel={`${shelf.mark}, ${shelf.count}`}>
          <Tag label={shelf.mark} tone={shelf.state === 'LIVE' ? 'live' : 'outline'} />
          <Text style={s.count} numberOfLines={1}>{shelf.count}</Text>
        </View>
        {/* The session's line stands at the head's end where it fits beside the count, and under the count, whole, where
            it does not. */}
        {shelf.side ? <Text style={s.side} numberOfLines={3}>{shelf.side}</Text> : null}
      </View>
      {shelf.chunks.map(chunk => (
        <Chunk key={chunk.key} chunk={chunk} open={!!opened[chunk.key]} onFold={() => onFold(chunk.key)} onOpen={onOpen} />
      ))}
      {rest && (
        <Pressable accessibilityRole="button" onPress={onSchedule} style={({ pressed }) => [s.rest, pressed && { opacity: 0.6 }]}>
          <Text style={s.restText} numberOfLines={2}>{rest}</Text>
          <ChevronRightIcon color={color.muted} />
        </Pressable>
      )}
    </View>
  );
}

/** One session's matches on a shelf: under the session's line, or — every match of it decided — behind its score. */
function Chunk({ chunk, open, onFold, onOpen }: { chunk: MatchChunk; open: boolean; onFold: () => void; onOpen: (row: MatchRow) => void }) {
  const rows = chunk.matches.map(row => <MatchLine key={row.key} row={row} onOpen={() => onOpen(row)} />);
  if (chunk.fold) {
    return (
      <View>
        <Fold label={chunk.label ?? ''} score={chunk.fold} open={open} onPress={onFold} />
        {open && rows}
      </View>
    );
  }
  return (
    <View>
      {chunk.label ? <Text style={s.chunkLabel} accessibilityRole="header">{chunk.label}</Text> : null}
      {rows}
    </View>
  );
}

/** The row a decided session stands behind: what it is, and its score. */
function Fold({ label, score, open, onPress }: { label: string; score: string; open: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={[label, score].filter(Boolean).join(', ')}
      onPress={onPress} style={({ pressed }) => [s.fold, pressed && { opacity: 0.6 }]}
    >
      {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
      <Text style={s.foldLabel} numberOfLines={3}>{label}</Text>
      <Text style={s.foldScore} numberOfLines={2}>{score}</Text>
    </Pressable>
  );
}

/**
 * A match: its two sides, and between them its number, how far it has got
 * and how it stands. It opens the match's own page. A long name goes on to
 * a second line and a third, and the row grows; only one longer than that is
 * cut short. A cup's results set the same row out session by session
 * (src/play/results-screen.tsx). With no `onOpen` the row is only read: the
 * other matches behind a match's score entry are (src/score/match-sheets.tsx).
 */
export function MatchLine({ row, onOpen }: { row: MatchRow; onOpen?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onOpen ? 'button' : undefined} accessibilityLabel={row.spoken} disabled={!row.route || !onOpen} onPress={onOpen}
      style={({ pressed }) => [s.match, row.mine && s.matchMine, pressed && { opacity: 0.7 }]}
    >
      <Names side={row.a} />
      <View style={s.centre}>
        {row.top ? <Text style={s.top} numberOfLines={2}>{row.top.toUpperCase()}</Text> : null}
        {/* The team and the standing share a line where they fit on one — «WELLCOM 1 UP». Where they do not, the
            standing goes under the name, whole: a long name is cut short, the standing never. */}
        <View style={s.standing}>
          {row.pointer === 'a' && <Pointer to="a" />}
          {row.team ? <Text style={[s.main, s.team]} numberOfLines={1}>{row.team}</Text> : null}
          <Text style={s.main} numberOfLines={1}>{row.main}</Text>
          {row.pointer === 'b' && <Pointer to="b" />}
        </View>
        {row.note ? <Text style={s.top} numberOfLines={2}>{row.note.toUpperCase()}</Text> : null}
      </View>
      <Names side={row.b} end />
    </Pressable>
  );
}

/** One side of a match: a line for each player, the member's own name marked; under them the strokes the side receives. */
function Names({ side, end = false }: { side: RowSide; end?: boolean }) {
  const ink = [side.won && s.nameWon, side.lost && s.nameLost, end && s.toEnd];
  return (
    <View style={[s.names, end && { alignItems: 'flex-end' }]}>
      {side.names.length === 0 && <Text style={[s.name, s.nameLost, end && s.toEnd]}>—</Text>}
      {side.names.map(name => (name.you ? (
        // The mark stands on the side of the name that is towards the middle of the row. Where the two do not fit on
        // one line the mark goes under the name, so that the name keeps the column's whole width.
        <View key={name.key} style={[s.nameLine, end && s.nameLineEnd]}>
          <Text style={[s.name, ...ink, s.nameYou]} numberOfLines={3}>{name.text}</Text>
          <You />
        </View>
      ) : (
        <Text key={name.key} style={[s.name, ...ink]} numberOfLines={3}>{name.text}</Text>
      )))}
      {side.strokes ? <Text style={[s.strokes, end && s.toEnd]}>{side.strokes}</Text> : null}
    </View>
  );
}

/** In a draw of singles, which has no team to name: a pointer at the side that is up, or took the match. */
export function Pointer({ to, size = 8 }: { to: Side; size?: number }) {
  return (
    <Svg width={size * 0.75} height={size} viewBox="0 0 6 8" aria-hidden>
      <Path d={to === 'a' ? 'M6 0v8L0 4z' : 'M0 0l6 4-6 4z'} fill={color.ink} />
    </Svg>
  );
}

// A team's column in the session table: as wide as the design draws «ALTAI» and «WELLCOM», and as wide as a longer name
// needs — counted in letters, each with a little to spare, up to where the session's own name would be squeezed.
const teamColumn = (name: string) => Math.min(112, Math.max(64, Array.from(name).length * 8.5 + 16));

/** A cup's score session by session: the side that took more of a session's points is the dark figure. */
function Sessions({ table }: { table: SessionTable }) {
  const widths = { a: teamColumn(table.columns.a), b: teamColumn(table.columns.b) };
  const figure = (row: SessionTable['rows'][number], k: Side) => {
    // A session nobody has a point in yet, and the side with fewer of its points, are the quiet figures.
    const quiet = !row.played || (row.ahead !== null && row.ahead !== k);
    return <Text style={[s.figure, quiet && s.figureQuiet, { width: widths[k] }]}>{row[k]}</Text>;
  };
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle} accessibilityRole="header">{t('mpSessionResults')}</Text>
      <View style={s.thead}>
        <Text style={[s.th, s.grow]} numberOfLines={1}>{t('mpSession').toUpperCase()}</Text>
        <Text style={[s.th, s.toEnd, { width: widths.a }]} numberOfLines={2}>{table.columns.a}</Text>
        <Text style={[s.th, s.toEnd, { width: widths.b }]} numberOfLines={2}>{table.columns.b}</Text>
      </View>
      {table.rows.map(row => (
        // Read out as one line: «1 дэх өдөр — FOURSOMES: ALTAI 3.5, WELLCOM 2.5».
        <View
          key={row.key} style={s.tr} accessible
          accessibilityLabel={`${row.label}: ${table.columns.a} ${row.a}, ${table.columns.b} ${row.b}`}
        >
          <Text style={[s.cellText, s.grow]} numberOfLines={2}>{row.label}</Text>
          {figure(row, 'a')}
          {figure(row, 'b')}
        </View>
      ))}
      {table.playoff && (
        // The playoff pays no point: its line says how it stands, across both columns.
        <View style={s.tr} accessible accessibilityLabel={`${t('mpPlayoff')}: ${table.playoff}`}>
          <Text style={[s.cellText, s.grow]} numberOfLines={1}>{t('mpPlayoff')}</Text>
          <Text style={[s.figure, { flexShrink: 1 }]} numberOfLines={2}>{table.playoff}</Text>
        </View>
      )}
    </View>
  );
}

/** Players' records as a table: the matches each has decided, won-lost-halved, and the points. */
function Records({ rows }: { rows: RecordLine[] }) {
  return (
    <View>
      <View style={s.thead}>
        <Text style={[s.th, s.grow]} numberOfLines={1}>{t('tnPlayer').toUpperCase()}</Text>
        <Text style={[s.th, s.cPlayed]} numberOfLines={1}>{t('mpPlayedHead').toUpperCase()}</Text>
        <Text style={[s.th, s.cWlh]} numberOfLines={1}>W-L-H</Text>
        <Text style={[s.th, s.cPoints]} numberOfLines={1}>{t('spPoints').toUpperCase()}</Text>
      </View>
      {rows.map(row => (
        <View key={row.key} style={[s.tr, row.you && s.trMine]} accessible accessibilityLabel={row.spoken}>
          {/* «ТА» shares the name's line where the two fit, and goes under the name where they do not. */}
          <View style={[s.grow, s.recordName]}>
            <Text style={[s.cellText, { flexShrink: 1 }, row.you && s.nameYou]} numberOfLines={3}>{row.name}</Text>
            {row.you && <You />}
          </View>
          <Text style={[s.cellFigure, s.cPlayed]}>{row.played}</Text>
          <Text style={[s.cellFigure, s.cWlh]}>{row.wlh}</Text>
          <Text style={[s.figure, s.cPoints]}>{row.points}</Text>
        </View>
      ))}
    </View>
  );
}

/** Every player's record in a cup, team by team, and how each pair has done together. */
function Stats({ stats }: { stats: StatsBlock }) {
  return (
    <View>
      {stats.teams.map(team => (
        <View key={team.key}>
          <View style={s.teamHead}>
            <View style={[s.square, { backgroundColor: team.color }]} />
            <Text style={s.teamTitle} accessibilityRole="header" numberOfLines={1}>{team.title}</Text>
          </View>
          <Records rows={team.rows} />
        </View>
      ))}
      {stats.pairs.length > 0 && (
        <View>
          <View style={s.teamHead}>
            <Text style={s.teamTitle} accessibilityRole="header" numberOfLines={1}>{t('mpPairs')}</Text>
          </View>
          <View style={s.thead}>
            <Text style={[s.th, s.grow]} numberOfLines={1}>{t('mpPairHead').toUpperCase()}</Text>
            <Text style={[s.th, s.cPlayed]} numberOfLines={1}>{t('mpPlayedHead').toUpperCase()}</Text>
            <Text style={[s.th, s.cWlh]} numberOfLines={1}>W-L-H</Text>
          </View>
          {stats.pairs.map(pair => (
            <View key={pair.key} style={s.tr} accessible accessibilityLabel={pair.spoken}>
              <View style={[s.square, { backgroundColor: pair.color }]} />
              <Text style={[s.cellText, s.grow]} numberOfLines={3}>{pair.names}</Text>
              <Text style={[s.cellFigure, s.cPlayed]}>{pair.played}</Text>
              <Text style={[s.cellFigure, s.cWlh]}>{pair.wlh}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * «Өмнөх тэмцээнүүд»: the cups that are over, each with its score, and a way
 * to its page. They are read from the list of every tournament — the whole
 * of it, pictures and all — so they are shown at once only where the app has
 * that list already, as it does once the «Тэмцээн» list has been opened. A
 * page opened another way, from a notice, asks for the list when the member
 * asks for the cups.
 */
function History({ current, lang, watching }: { current: string; lang: Lang; watching: boolean }) {
  const router = useRouter();
  const [asked, setAsked] = useState(false);
  const [all, setAll] = useState<Tournament[] | null>(null);
  const wanted = asked || tournamentsHeld();
  useEffect(() => (wanted && watching ? watchTournaments(setAll) : undefined), [wanted, watching]);
  const cups = useMemo(() => (all ? cupHistory(all, current, { t, lang }) : null), [all, current, lang]);
  const open = (cup: PastCup) => {
    const id = tournamentId(cup.id);
    if (id) router.push({ pathname: '/play/tournament/[id]', params: { id } });
  };

  if (!wanted) {
    return (
      <View style={[s.section, s.padded]}>
        <Pressable
          accessibilityRole="button" accessibilityState={{ expanded: false }} onPress={() => setAsked(true)}
          style={({ pressed }) => [s.ask, pressed && { opacity: 0.6 }]}
        >
          <Text style={s.askTitle} numberOfLines={2}>{t('mpHistory')}</Text>
          <ChevronDownIcon color={color.muted} />
        </Pressable>
      </View>
    );
  }
  // Nobody asked: with no cup over yet there is nothing to say, as on V1's page. Asked, the member has an answer.
  if (!cups || cups.length === 0) {
    return !asked ? null : (
      <View style={s.section}>
        <Text style={s.sectionTitle} accessibilityRole="header">{t('mpHistory')}</Text>
        <Text style={s.none} accessibilityLiveRegion="polite">{cups ? t('mpNoHistory') : t('loading')}</Text>
      </View>
    );
  }
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle} accessibilityRole="header">{t('mpHistory')}</Text>
      {cups.map(cup => (
        <Pressable
          key={cup.key} accessibilityRole={cup.opens ? 'link' : undefined} accessibilityLabel={cup.spoken}
          disabled={!cup.opens} onPress={() => open(cup)} style={({ pressed }) => [s.past, pressed && { opacity: 0.6 }]}
        >
          <Text style={s.pastTitle} numberOfLines={2}>{cup.title}</Text>
          {/* The side that took the cup is the dark one. */}
          <Text style={s.pastScore} numberOfLines={2}>
            <Text style={cup.a.won && s.pastWon}>{`${cup.a.short} ${cup.a.points}`}</Text>
            {' – '}
            <Text style={cup.b.won && s.pastWon}>{`${cup.b.points} ${cup.b.short}`}</Text>
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

// ---- «Хуваарь» ----

export const MatchScheduleView = memo(function MatchScheduleView({ tn, viewer, now, lang }: Props) {
  const router = useRouter();
  // The decided sessions the member unfolded.
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  const schedule = useMemo(() => matchSchedule(tn, { viewer, now, t, lang }), [tn, viewer, now, lang]);
  const door = schedule.door;
  const open = (row: MatchRow) => { if (row.route) router.push(row.route); };
  const fold = (key: string) => setOpened(was => ({ ...was, [key]: !was[key] }));
  return (
    <ScrollView contentContainerStyle={s.page}>
      {door && (
        <Tile>
          <Button label={doorLabel(door)} off={door.opens !== null} onPress={() => router.push(door.route)} />
        </Tile>
      )}
      {schedule.blocks.length === 0 && <Tile title={t('spSchedule')}><T kind="muted">{t('mpNoMatches')}</T></Tile>}
      {schedule.blocks.map(block => (
        <Block key={block.key} block={block} open={!!opened[block.key]} onFold={() => fold(block.key)} onOpen={open} />
      ))}
    </ScrollView>
  );
}, asLeft);

/** A session of the draw: what it is, its day and the time it starts, and its matches — behind its score, once every one is decided. */
function Block({ block, open, onFold, onOpen }: { block: DrawBlock; open: boolean; onFold: () => void; onOpen: (row: MatchRow) => void }) {
  const rows = block.matches.map(row => <MatchLine key={row.key} row={row} onOpen={() => onOpen(row)} />);
  return (
    <View style={s.section}>
      <View style={s.blockHead}>
        <View style={s.blockTop}>
          <Text style={s.blockTitle} accessibilityRole="header">{block.title ?? t('spSchedule')}</Text>
          {block.finished && <Tag label={t('tagFinished')} tone="outline" />}
        </View>
        {block.when ? <DotLine line={block.when} style={s.when} /> : null}
      </View>
      {block.fold && <Fold label={block.count} score={block.fold} open={open} onPress={onFold} />}
      {(!block.fold || open) && rows}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  fill: { flex: 1 },
  // The screen reaches under the bottom bar: what it scrolls ends clear of the part of the bar that lies over it.
  page: { gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR },
  // A white block from edge to edge. Its rows reach the edges too, so each keeps the side padding itself.
  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  padded: { paddingHorizontal: PAD_X },
  rule: { borderTopWidth: 1, borderTopColor: color.line },
  sectionTitle: { paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 10, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  grow: { flex: 1, minWidth: 0 },
  toEnd: { textAlign: 'right' },
  none: { paddingHorizontal: PAD_X, paddingBottom: 14, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },

  // The record keeps its width and takes what room there is; the button has what is left, or the row under it.
  strip: {
    minHeight: 64, paddingHorizontal: PAD_X, paddingVertical: 10, backgroundColor: color.ask, borderBottomWidth: 1, borderBottomColor: color.askLine,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, rowGap: 8,
  },
  stripWords: { flexGrow: 1000, flexShrink: 1, minWidth: 0 },
  stripDoor: { flexGrow: 1 },
  stripCaption: { fontFamily: font.textBold, fontSize: 12, lineHeight: 16, color: color.ink },
  stripLine: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  stripValue: { fontFamily: font.display, fontSize: 26, lineHeight: 28, color: color.ink, ...numbers },
  stripSub: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },

  // A row that goes on to a second line: with the two on one line the session's line is at the end, and by itself on
  // the second it starts where the mark does.
  shelfHead: {
    minHeight: 48, paddingHorizontal: PAD_X, paddingVertical: 8,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 2,
  },
  shelfTitle: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  count: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  side: { flexShrink: 1, minWidth: 0, maxWidth: '100%', fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  chunkLabel: {
    paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 8, borderTopWidth: 1, borderTopColor: color.line,
    fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted,
  },
  fold: { minHeight: 48, paddingHorizontal: PAD_X, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  foldLabel: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.ink },
  foldScore: { flexShrink: 1, maxWidth: '62%', textAlign: 'right', fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, ...numbers },
  rest: {
    minHeight: touch, paddingHorizontal: PAD_X, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
    borderTopWidth: 1, borderTopColor: color.line,
  },
  restText: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.ink },

  match: { minHeight: 56, paddingHorizontal: PAD_X, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderTopWidth: 1, borderTopColor: color.line },
  matchMine: { backgroundColor: color.ask },
  names: { flex: 1, minWidth: 0 },
  nameLine: { alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  // On the far side the line runs from the row's end towards its middle.
  nameLineEnd: { flexDirection: 'row-reverse' },
  recordName: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },
  nameYou: { fontFamily: font.textBold },
  // Once a match is decided: the side that took it stands out, the other is quiet.
  nameWon: { fontFamily: font.textSemi },
  nameLost: { fontFamily: font.text, color: color.muted },
  strokes: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.muted, ...numbers },
  centre: { width: CENTRE, alignItems: 'center' },
  top: { textAlign: 'center', fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.44, color: color.muted, ...numbers },
  standing: { maxWidth: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 5 },
  main: { textAlign: 'center', fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  team: { flexShrink: 1, minWidth: 0, maxWidth: '100%' },

  thead: { minHeight: 30, paddingHorizontal: PAD_X, paddingVertical: 6, backgroundColor: color.cell, flexDirection: 'row', alignItems: 'center', gap: 8 },
  th: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  tr: { minHeight: 40, paddingHorizontal: PAD_X, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  trMine: { backgroundColor: color.ask },
  cellText: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },
  cellFigure: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  figure: { textAlign: 'right', fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  figureQuiet: { fontFamily: font.displaySemi, color: color.muted },
  // A record's columns after the name: the matches decided, won-lost-halved, the points.
  cPlayed: { width: 56, textAlign: 'center' },
  cWlh: { width: 54, textAlign: 'center' },
  cPoints: { width: 44, textAlign: 'right' },

  unfold: { minHeight: 52, paddingHorizontal: PAD_X, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 },
  unfoldWords: { flex: 1, minWidth: 0 },
  unfoldTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  unfoldSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  teamHead: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: color.line },
  teamTitle: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 13, lineHeight: 18, color: color.ink },
  square: { flexShrink: 0, width: 10, height: 10, borderRadius: 2 },

  ask: { minHeight: 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  askTitle: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  past: { minHeight: touch, paddingHorizontal: PAD_X, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  pastTitle: { flex: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },
  pastScore: { flexShrink: 1, maxWidth: '62%', textAlign: 'right', fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  pastWon: { fontFamily: font.textBold, color: color.ink },

  blockHead: { paddingHorizontal: PAD_X, paddingTop: 14, paddingBottom: 12, gap: 2 },
  blockTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  blockTitle: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  when: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
});
