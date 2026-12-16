// 08 · Тэмцээний үр дүн — a tournament's results, read and never written
// here. Opened from the row «Үр дүн» under a tournament's board (06) and
// under a match-play tournament's matches (06b). Blocks, in order (screen
// decisions, 08): the navy head — the name, the days and the course, what is
// played; who won each board or leads it, and the button that shares the
// results; a table for each board — the place, the name, the rounds, the
// total, the strokes; the field's numbers.
//   A cup has its two teams where the champions stand, and under them every
//     session with its matches, each the Match Center's own row
//     (src/play/match-view.tsx): it opens the match's page.
//   A draw of singles has who heads it, and its standings.
// «Хуваалцах» under who won brings a panel with the results as a picture and
// the two ways to share — the picture, or the words and the link — on a
// phone (src/play/use-picture.tsx); in a browser it shares the words and the
// link at once.
// Under them the sponsors, «Хэвлэх / PDF» — the results laid out for paper
// by the app on a phone (src/play/card-print: resultsSheet), printed or saved
// as a PDF and shared; V1's page in a browser — and the way to V1's page of
// the same results, which has the pictures the app does not draw: the story
// and the carousel.
//
// Everything on it is worked out in src/play/results-model.ts, by the rules
// V1's own results stand on (@ubgolf/core/tournament-results). A line of a
// table leads to the card behind it (07: src/play/player-card-screen.tsx).
//
// The words are the language's the app was opened in: a change of language
// builds every screen anew (src/app/_layout.tsx).
import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ColorValue } from 'react-native';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { TN_PAGE_SIZE } from '@ubgolf/core/tournament-page';
import { useSession } from '../data/use-session';
import { V1_URL, openV1 } from '../data/web';
import { getLang, t } from '../i18n';
import { color, font, radius, touch } from '../theme/tokens';
import { BackIcon, ShareIcon, TrophyIcon } from '../ui/icons';
import { Button, IconButton, T, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { resultsSheet } from './card-print';
import type { MatchRow } from './match-model';
import { MatchLine } from './match-view';
import {
  TABLE, resultsPage, resultsShare, unbroken,
  type Champion, type CupTeam, type CupTeams, type FieldStats, type ResultsCut, type ResultsPage, type ResultsRow,
  type ResultsSession, type ResultsTable, type StandingRow, type TableColumns,
} from './results-model';
import { You } from './tournament-list';
import { resultsPicture } from './results-picture-model';
import { LONG_NAME } from './tournament-model';
import { Sponsors } from './tournament-under';
import { tournamentId, type Tone } from './tournaments-model';
import { usePaper } from './use-paper';
import { usePicture } from './use-picture';
import { useTournament } from './use-tournament';

const PAD_X = TABLE.padX;
// The statistics' columns, as the design draws them: the round, and the field's average at the row's end.
const STAT_ROUND = 36;
const STAT_AVG = 124;

// Under par is the red one, as golf writes it; a dash for nothing yet is quiet.
const inkOf = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'none' ? color.muted : color.ink);
// A round beside the total is the quieter of the two: red under par and ink over it, level par as quiet as nothing yet.
const roundInk = (tone: Tone): ColorValue => (tone === 'under' ? color.red : tone === 'over' ? color.ink : color.muted);
const openOnV1 = (path: string) => { openV1(path).catch(() => {}); };
// The room the results are worked out for on paper: wide enough that every round has a column.
const PAPER_WIDTH = 2000;

export default function ResultsScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  // What the address names — if it can be a tournament's id at all. Nothing else is asked of the database.
  const id = tournamentId(params.id);
  // How far down its tables a page has been opened is that tournament's own: another in its place starts as itself.
  return <Results key={id ?? ''} id={id} />;
}

function Results({ id }: { id: string | null }) {
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const focused = useIsFocused();
  const tn = useTournament(id);
  const now = useMinute();
  const slow = useSlow(id !== null && tn === undefined, 0);
  // How many lines of a table are shown: «Цааш үзэх» brings a page more, to every table at once (as on the board, 06).
  const [limit, setLimit] = useState<number>(TN_PAGE_SIZE);
  const lang = getLang();
  const page = useMemo(
    () => (tn ? resultsPage(tn, { viewer: member, now, t, lang, width, limit }) : null),
    [tn, member, now, lang, width, limit],
  );
  // The results on paper: every line of every table, and a column for every round.
  const paper = usePaper(() => {
    const whole = tn ? resultsPage(tn, { viewer: member, now, t, lang, width: PAPER_WIDTH }) : null;
    return whole?.web ? resultsSheet(whole, { t, lang, link: `${V1_URL}/#${whole.web.path}` }) : null;
  }, page?.web?.path ?? null);
  // The results as a picture, and the words they were shared by before it: nobody's own line is marked in either.
  const picture = usePicture(
    () => (tn ? resultsPicture(tn, V1_URL, { now, t, lang }) : null),
    () => (tn ? resultsShare(tn, V1_URL, { now, t }) : null),
  );

  // Opened from the tournament's page, that is underneath. Opened by its address alone, the «Тоглох» list is — the
  // stack's anchor (app/(tabs)/play/_layout). With nothing underneath at all, the tournament's page is where it belongs.
  const back = () => {
    if (router.canGoBack()) router.back();
    else if (id) router.replace({ pathname: '/play/tournament/[id]', params: { id } });
    else router.replace('/play');
  };
  const bar = (
    <View style={s.bar}>
      <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
      <Text style={s.barTitle} numberOfLines={1}>{(page ? page.bar : t('tnResults')).toUpperCase()}</Text>
    </View>
  );

  if (!tn || !page) {
    // An address that names no tournament. No such tournament. Or one still being read.
    const none = id === null || tn === null;
    return (
      <View style={s.screen}>
        <View style={[s.header, { paddingTop: top }]}>{bar}</View>
        <View style={{ paddingTop: 8 }}>
          <Tile>
            <T kind="muted">{none ? t('tnNotFound') : t(slow ? 'slowNetwork' : 'loading')}</T>
            {none && <Button kind="outline" label={t('back')} onPress={back} />}
          </Tile>
        </View>
      </View>
    );
  }

  const open = (row: MatchRow) => { if (row.route) router.push(row.route); };
  const columns = page.columns;
  const web = page.web;
  const lead = page.champions.length > 0 || page.teams !== null;
  return (
    <View style={s.screen}>
      <View style={[s.header, s.headerFull, { paddingTop: top }]}>
        {bar}
        <Hero page={page} />
      </View>
      <ScrollView contentContainerStyle={s.page}>
        {page.empty ? <Tile><T kind="muted">{page.empty}</T></Tile> : null}
        {(lead || page.share) && (
          <View style={[s.lead, !lead && { paddingTop: 14 }]}>
            {page.champions.map((c, i) => <ChampionRow key={c.key} champion={c} first={i === 0} />)}
            {page.teams && <Teams teams={page.teams} />}
            {page.share && (
              <Pressable
                accessibilityRole="button" onPress={picture.start}
                style={({ pressed }) => [s.share, lead && { marginTop: 4 }, pressed && { opacity: 0.8 }]}
              >
                <ShareIcon size={18} color={color.white} />
                <Text style={s.shareText} numberOfLines={1}>{t('share')}</Text>
              </Pressable>
            )}
          </View>
        )}
        {columns && page.tables.map(table => (
          <Table
            key={table.key} table={table} columns={columns}
            onOpen={(row) => { if (row.card) router.push(row.card); }} onMore={() => setLimit(n => n + TN_PAGE_SIZE)}
          />
        ))}
        {page.stats && <Statistics stats={page.stats} />}
        {page.sessions.map(session => <Session key={session.key} session={session} onOpen={open} />)}
        {page.standings.length > 0 && <Standings rows={page.standings} />}
        {page.sponsors.length > 0 && <Sponsors list={page.sponsors} width={width} live={focused} />}
        {web && (
          <View style={s.rows}>
            <NavRow first role="button" title={t('scPrint')} onPress={paper.start} />
            <NavRow leaves title={t('openInWeb')} sub={web.sub} onPress={() => openOnV1(web.path)} />
          </View>
        )}
      </ScrollView>
      <Overlay onClose={() => { paper.close(); picture.close(); }}>{paper.sheet ?? picture.sheet}</Overlay>
    </View>
  );
}

// ---- The head ----

function Hero({ page }: { page: ResultsPage }) {
  // A logo the phone could not draw is left out, and the name has the room.
  const [failed, setFailed] = useState<string | null>(null);
  const logo = page.logo && page.logo !== failed ? page.logo : null;
  return (
    <View style={s.hero}>
      <View style={s.heroWords}>
        <Text style={[s.heroName, page.name.length > LONG_NAME && s.heroNameLong]} numberOfLines={3} accessibilityRole="header">{page.name}</Text>
        {page.where ? <Text style={s.heroLine} numberOfLines={2}>{page.where}</Text> : null}
        {page.facts ? <Text style={s.heroLine} numberOfLines={2}>{page.facts}</Text> : null}
      </View>
      {logo && (
        <View style={s.logoBox}>
          <Image source={{ uri: logo }} style={s.logo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
        </View>
      )}
    </View>
  );
}

// ---- Who won, or who leads ----

/**
 * Who won a board or leads it, as the design draws it: the cup, what the
 * line is of, the name, the rounds, and at the row's end the total with the
 * strokes under it. Two level are named one under the other, a team with its
 * members under its name; more than two are counted. A long name goes on to
 * a second line, and the row grows.
 */
function ChampionRow({ champion: c, first }: { champion: Champion; first: boolean }) {
  return (
    // Read out as one line: «Аварга · эрэгтэй, Б. Ганбат, R1 −2 · R2 −4 · R3 −1, −7, 209 цохилт».
    <View style={[s.champion, !first && s.rule]} accessible accessibilityLabel={c.spoken}>
      <TrophyIcon color={color.navy} />
      <View style={s.championWords}>
        <Text style={s.championCaption} numberOfLines={2}>{c.caption}</Text>
        {c.tied ? <Text style={s.championName}>{c.tied}</Text> : null}
        {c.names.map((name, i) => (
          <View key={i}>
            <View style={s.nameLine}>
              <Text style={s.championName} numberOfLines={2}>{name.text}</Text>
              {name.mine && <You />}
            </View>
            {name.members ? <Text style={s.championSub} numberOfLines={3}>{name.members}</Text> : null}
          </View>
        ))}
        {c.rounds ? <Text style={s.championSub} numberOfLines={2}>{unbroken(c.rounds)}</Text> : null}
      </View>
      <View style={s.championEnd}>
        <Text style={[s.championFigure, { color: inkOf(c.total.tone) }]}>{c.total.text}</Text>
        {c.under ? <Text style={s.championUnder} numberOfLines={1}>{c.under}</Text> : null}
      </View>
    </View>
  );
}

/**
 * A cup's two teams, where the champions stand on a board's page: each its
 * mark, the name a scoreboard has room for with the whole name under it, and
 * its points — the side that is behind drawn quieter. Once the cup is taken
 * the cup stands before the side that took it.
 */
function Teams({ teams }: { teams: CupTeams }) {
  const taken = teams.a.won || teams.b.won;
  return (
    // Read out as one line: «ALTAI 3.5, WELLCOM 4.5, Ялагч WELLCOM».
    <View accessible accessibilityLabel={teams.spoken}>
      <TeamRow side={teams.a} taken={taken} first />
      <TeamRow side={teams.b} taken={taken} />
      {teams.note ? <Text style={s.teamsNote}>{teams.note}</Text> : null}
    </View>
  );
}

function TeamRow({ side, taken, first = false }: { side: CupTeam; taken: boolean; first?: boolean }) {
  // A mark the phone could not draw gives way to the square of the team's colour.
  const [failed, setFailed] = useState<string | null>(null);
  const logo = side.logo && side.logo !== failed ? side.logo : null;
  return (
    <View style={[s.champion, !first && s.rule]}>
      {/* The cup keeps its column on both rows, so that the two names start in line. */}
      {taken && <View style={s.trophy}>{side.won && <TrophyIcon color={color.navy} />}</View>}
      <View style={s.championWords}>
        {side.caption ? <Text style={s.championCaption} numberOfLines={1}>{side.caption}</Text> : null}
        <View style={s.nameLine}>
          {logo
            ? <Image source={{ uri: logo }} style={s.teamLogo} resizeMode="contain" accessible={false} onError={() => setFailed(logo)} />
            : <View style={[s.teamSquare, { backgroundColor: side.color }]} />}
          <Text style={s.championName} numberOfLines={2}>{side.short}</Text>
        </View>
        {side.name ? <Text style={s.championSub} numberOfLines={2}>{side.name}</Text> : null}
      </View>
      <Text style={[s.championFigure, side.behind && s.figureBehind]}>{side.points}</Text>
    </View>
  );
}

// ---- A board's table ----

/**
 * A table of results, by the model's own measures (TABLE): the place, the
 * name, the rounds that have columns of their own, the total and the strokes.
 * Every column after the name is set to the right, as figures are.
 */
function Table({ table, columns, onOpen, onMore }: {
  table: ResultsTable; columns: TableColumns; onOpen: (row: ResultsRow) => void; onMore: () => void;
}) {
  return (
    <View style={s.section}>
      <View style={s.tableHead}>
        <Text style={s.title} numberOfLines={2} accessibilityRole="header">{table.heading}</Text>
        <Text style={s.count} numberOfLines={1}>{table.count}</Text>
      </View>
      <View style={s.thead}>
        <Text style={[s.th, { width: columns.posWidth }]} numberOfLines={1}>{columns.pos.toUpperCase()}</Text>
        <Text style={[s.th, s.grow]} numberOfLines={1}>{columns.who.toUpperCase()}</Text>
        {columns.rounds.map(r => <Text key={r} style={[s.th, s.toEnd, { width: columns.roundWidth }]} numberOfLines={1}>{r}</Text>)}
        <Text style={[s.th, s.toEnd, { width: columns.totalWidth }]} numberOfLines={1}>{columns.total.toUpperCase()}</Text>
        {columns.strokes !== null && (
          <Text style={[s.th, s.toEnd, { width: columns.strokesWidth }]} numberOfLines={1}>{columns.strokes.toUpperCase()}</Text>
        )}
      </View>
      {table.rows.map(row => (row.kind === 'cut'
        ? <CutLine key={row.key} row={row} />
        : <Line key={row.key} row={row} columns={columns} onOpen={() => onOpen(row)} />))}
      {table.rest > 0 && (
        <View style={s.tableFoot}>
          <Button kind="outline" label={`${t('showMore')} (${table.rest})`} onPress={onMore} />
        </View>
      )}
    </View>
  );
}

/** A line of a table. One with a card behind it leads there (07). */
function Line({ row, columns, onOpen }: { row: ResultsRow; columns: TableColumns; onOpen: () => void }) {
  const quiet = row.out;
  // What stands where a total would be for one who is out — «WD», or a dash — is a size smaller than a total, as the design draws it.
  const status = row.total.tone === 'none';
  return (
    <Pressable
      accessibilityRole={row.card ? 'link' : undefined} accessibilityLabel={row.spoken} disabled={!row.card} onPress={onOpen}
      style={({ pressed }) => [s.tr, row.mine && s.trMine, pressed && { opacity: 0.7 }]}
    >
      <Text style={[s.pos, { width: columns.posWidth }, quiet && s.quiet]} numberOfLines={1}>{row.pos}</Text>
      <View style={s.grow}>
        <View style={s.nameLine}>
          <Text style={[s.name, row.first && s.nameFirst, row.mine && s.nameMine, quiet && s.quiet]} numberOfLines={2}>{row.name}</Text>
          {row.mine && <You />}
        </View>
        {row.sub ? <Text style={s.sub} numberOfLines={4}>{unbroken(row.sub)}</Text> : null}
      </View>
      {row.rounds.map((c, i) => (
        <Text key={i} style={[s.round, s.toEnd, { width: columns.roundWidth, color: quiet ? color.muted : roundInk(c.tone) }]} numberOfLines={1}>{c.text}</Text>
      ))}
      <Text
        style={[status ? s.status : s.total, s.toEnd, { width: columns.totalWidth, color: quiet ? color.muted : inkOf(row.total.tone) }]}
        numberOfLines={1}
      >
        {row.total.text}
      </Text>
      {columns.strokes !== null && <Text style={[s.strokes, s.toEnd, { width: columns.strokesWidth }]} numberOfLines={1}>{row.strokes}</Text>}
    </Pressable>
  );
}

function CutLine({ row }: { row: ResultsCut }) {
  return (
    <View style={s.cut}>
      <Text style={s.cutText} numberOfLines={1}>{row.left.toUpperCase()}</Text>
      {row.right ? <Text style={[s.cutText, { flexShrink: 0 }]}>{row.right.toUpperCase()}</Text> : null}
    </View>
  );
}

// ---- The field's numbers ----

function Statistics({ stats }: { stats: FieldStats }) {
  return (
    <View style={s.section}>
      <View style={s.tableHead}>
        <Text style={s.title} accessibilityRole="header">{t('statsTab')}</Text>
      </View>
      <View style={s.tiles}>
        {stats.tiles.map((tile, i) => (
          // Read out as one: «Тоглогч 13».
          <View key={tile.key} style={[s.tile, i > 0 && s.tileRule]} accessible accessibilityLabel={`${tile.label} ${tile.value}`}>
            <Text style={s.caption} numberOfLines={1}>{tile.label.toUpperCase()}</Text>
            <Text style={s.tileValue}>{tile.value}</Text>
          </View>
        ))}
      </View>
      {stats.rounds.length > 0 && (
        <View style={s.thead}>
          <View style={{ width: STAT_ROUND }} />
          <Text style={[s.th, s.wide, s.grow]} numberOfLines={1}>{t('tnLowRound').toUpperCase()}</Text>
          <Text style={[s.th, s.wide, s.toEnd, { width: STAT_AVG }]} numberOfLines={1}>{t('spFieldAvg').toUpperCase()}</Text>
        </View>
      )}
      {stats.rounds.map(r => (
        // Read out as one line: «R1, Шилдэг тойрог 67 (−5), Д. Энхжин, Талбайн дундаж 71.7».
        <View key={r.key} style={s.tr} accessible accessibilityLabel={r.spoken}>
          <Text style={[s.statRound, { width: STAT_ROUND }]}>{r.round}</Text>
          <View style={[s.grow, s.low]}>
            <Text style={s.statFigure}>{r.gross}</Text>
            {/* A name is kept whole where the line turns: two level on a round's lowest score do not fit a narrow phone's one line. */}
            <Text style={s.lowWho} numberOfLines={3}>{unbroken(`${r.toPar} · ${r.who}`)}</Text>
          </View>
          <Text style={[s.statFigure, s.toEnd, { width: 48 }]}>{r.avg}</Text>
        </View>
      ))}
      {stats.note ? <Text style={s.note}>{stats.note}</Text> : null}
    </View>
  );
}

// ---- A cup's sessions, a draw's standings ----

/** A session of a cup: what it is, what the two teams took in it, and its matches — each opens the match's own page. */
function Session({ session, onOpen }: { session: ResultsSession; onOpen: (row: MatchRow) => void }) {
  return (
    <View style={s.section}>
      {/* The score stands at the head's end where it fits beside the session's name, and under the name, whole, where it does not. */}
      <View style={s.sessionHead}>
        <Text style={s.title} accessibilityRole="header">{session.title}</Text>
        {session.score ? <Text style={s.sessionScore}>{session.score}</Text> : null}
      </View>
      {session.matches.map(row => <MatchLine key={row.key} row={row} onOpen={() => onOpen(row)} />)}
    </View>
  );
}

/** A draw of singles' standings: the place, the player, the matches decided, won-lost-halved, and the points. */
function Standings({ rows }: { rows: StandingRow[] }) {
  return (
    <View style={s.section}>
      <View style={s.tableHead}>
        <Text style={s.title} accessibilityRole="header">{t('mpStandings')}</Text>
      </View>
      <View style={s.thead}>
        <Text style={[s.th, { width: TABLE.pos }]} numberOfLines={1}>{t('tnPosShort').toUpperCase()}</Text>
        <Text style={[s.th, s.grow]} numberOfLines={1}>{t('tnPlayer').toUpperCase()}</Text>
        <Text style={[s.th, s.cPlayed]} numberOfLines={1}>{t('mpPlayedHead').toUpperCase()}</Text>
        <Text style={[s.th, s.cWlh]} numberOfLines={1}>W-L-H</Text>
        <Text style={[s.th, s.cPoints]} numberOfLines={1}>{t('spPoints').toUpperCase()}</Text>
      </View>
      {rows.map(row => (
        <View key={row.key} style={[s.tr, row.you && s.trMine]} accessible accessibilityLabel={row.spoken}>
          <Text style={[s.pos, { width: TABLE.pos }]} numberOfLines={1}>{row.pos}</Text>
          {/* «ТА» shares the name's line where the two fit, and goes under the name where they do not. */}
          <View style={[s.grow, s.standingName]}>
            <Text style={[s.name, row.first && s.nameFirst, row.you && s.nameMine]} numberOfLines={3}>{row.name}</Text>
            {row.you && <You />}
          </View>
          <Text style={[s.strokes, s.cPlayed]}>{row.played}</Text>
          <Text style={[s.strokes, s.cWlh]}>{row.wlh}</Text>
          <Text style={[s.statFigure, s.cPoints]}>{row.points}</Text>
        </View>
      ))}
    </View>
  );
}

const numbers = { fontVariant: ['tabular-nums' as const] };
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  // The screen reaches under the bottom bar: what it scrolls ends clear of the part of the bar that lies over it.
  page: { gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR },
  rule: { borderTopWidth: 1, borderTopColor: color.line },
  grow: { flex: 1, minWidth: 0 },
  toEnd: { textAlign: 'right' },
  quiet: { color: color.muted },

  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  headerFull: { paddingBottom: 14 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 2, paddingRight: 12 },
  barTitle: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  hero: { paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroWords: { flex: 1, minWidth: 0, gap: 4 },
  heroName: { fontFamily: font.display, fontSize: 26, lineHeight: 30, letterSpacing: 0.26, color: color.white, textTransform: 'uppercase' },
  heroNameLong: { fontSize: 22, lineHeight: 26, letterSpacing: 0.22 },
  heroLine: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.onNavyMuted, ...numbers },
  logoBox: { flexShrink: 0, width: 56, height: 56, borderRadius: 4, borderWidth: 1, borderColor: color.line, backgroundColor: color.cell, overflow: 'hidden' },
  logo: { width: '100%', height: '100%' },

  // Who won or leads, and the button that shares: one tile, a line between its rows.
  lead: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X, paddingBottom: 14 },
  champion: { minHeight: 72, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  trophy: { flexShrink: 0, width: 22, height: 22 },
  championWords: { flex: 1, minWidth: 0, gap: 1 },
  championCaption: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted },
  championName: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  championSub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  championEnd: { flexShrink: 0, alignItems: 'flex-end' },
  championFigure: { flexShrink: 0, fontFamily: font.display, fontSize: 32, lineHeight: 34, color: color.ink, ...numbers },
  championUnder: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.muted, ...numbers },
  figureBehind: { fontFamily: font.displaySemi, color: color.muted },
  teamSquare: { flexShrink: 0, width: 12, height: 12, borderRadius: 2, borderWidth: 1, borderColor: color.line },
  teamLogo: { flexShrink: 0, width: 22, height: 22 },
  teamsNote: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink },
  share: {
    height: touch, borderRadius: radius.button, backgroundColor: color.navy, paddingHorizontal: 18,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  shareText: { flexShrink: 1, fontFamily: font.textBold, fontSize: 14, color: color.white },

  // A list under a title: a line across the tile between its rows.
  section: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line },
  rows: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: PAD_X },
  tableHead: { minHeight: 48, paddingHorizontal: PAD_X, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  count: { flexShrink: 0, fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  thead: {
    minHeight: 30, paddingHorizontal: PAD_X, backgroundColor: color.cell, borderTopWidth: 1, borderTopColor: color.line,
    flexDirection: 'row', alignItems: 'center', gap: TABLE.gap,
  },
  th: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.44, color: color.muted },
  // A heading that has its column to itself is spaced as the design spaces the statistics'.
  wide: { letterSpacing: 0.66 },
  tr: {
    minHeight: 40, paddingHorizontal: PAD_X, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: TABLE.gap,
    borderTopWidth: 1, borderTopColor: color.line,
  },
  trMine: { backgroundColor: color.ask },
  pos: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, minWidth: 0, fontFamily: font.textMedium, fontSize: 14, lineHeight: 20, color: color.ink },
  nameFirst: { fontFamily: font.textSemi },
  nameMine: { fontFamily: font.textBold },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, ...numbers },
  round: { fontFamily: font.text, fontSize: 13, lineHeight: 18, ...numbers },
  total: { fontFamily: font.display, fontSize: 18, lineHeight: 22, ...numbers },
  status: { fontFamily: font.display, fontSize: 16, lineHeight: 22, ...numbers },
  strokes: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.muted, ...numbers },
  cut: {
    height: 26, paddingHorizontal: PAD_X, backgroundColor: color.cell, borderTopWidth: 2, borderTopColor: color.ink,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8,
  },
  cutText: { flexShrink: 1, minWidth: 0, fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.ink },
  tableFoot: { paddingHorizontal: PAD_X, paddingTop: 12, paddingBottom: 14, borderTopWidth: 1, borderTopColor: color.line },

  tiles: { minHeight: 60, flexDirection: 'row', borderTopWidth: 1, borderTopColor: color.line },
  tile: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 8 },
  tileRule: { borderLeftWidth: 1, borderLeftColor: color.line },
  // The small upper-case word over a figure.
  caption: { fontFamily: font.textBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.66, color: color.muted },
  tileValue: { fontFamily: font.display, fontSize: 22, lineHeight: 26, color: color.ink, ...numbers },
  statRound: { fontFamily: font.display, fontSize: 14, lineHeight: 20, color: color.ink, ...numbers },
  statFigure: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, ...numbers },
  low: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  lowWho: { flexShrink: 1, minWidth: 0, fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.ink, ...numbers },
  note: { paddingHorizontal: PAD_X, paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },

  // A row that goes on to a second line: with the two on one line the score is at the end, and by itself on the second it
  // starts where the name does.
  sessionHead: {
    minHeight: 48, paddingHorizontal: PAD_X, paddingVertical: 8,
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 8, rowGap: 2,
  },
  sessionScore: { flexShrink: 1, minWidth: 0, maxWidth: '100%', fontFamily: font.display, fontSize: 15, lineHeight: 20, color: color.ink, ...numbers },
  standingName: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 2 },
  // A record's columns after the name: the matches decided, won-lost-halved, the points.
  cPlayed: { width: 56, textAlign: 'center' },
  cWlh: { width: 54, textAlign: 'center' },
  cPoints: { width: 44, textAlign: 'right' },
});
