// «Миний статистик» — the member's own figures (the owner's ask of
// 2026-12-20, in the place of the menu on the home: "toglogchiin overview
// statistic"; then, the same day: as GHIN®'s stats, with «Overview»,
// «Scores», «Handicap», «Hole by hole», «Courses» as tabs that slide like a
// carousel, alike in content but not a copy). Tabs: «Тойм» — the rounds,
// the 18-hole mean and best, the par 3/4/5 means, how the holes went;
// «Оноо» — every round, each opening its card, with a bar of the last ones;
// «Хандикап» — the Handicap Index® and its 20 scores for a member shown
// GHIN®, and the handicap each game carried (the app works none out);
// «Нүх бүрээр» — one course's holes, their mean, best and mean to par;
// «Талбай» — each course played. A year at a time or every year. Worked
// out from the games (stats/player-stats.ts); nothing is written. Behind the
// home's «Статистик», over the Account tab, so «back» leads to the member's
// screen.
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fmtToPar } from '@ubgolf/core/game-card';
import { onGames, type Game } from '../../../data/games';
import { loadGhinFor } from '../../../data/ghin';
import { useSession } from '../../../data/use-session';
import { handicapBlock, seesHandicapIndex } from '../../../home/home-model';
import { getLang, t, type Lang } from '../../../i18n';
import { plainDay } from '../../../i18n/dates';
import { MARK } from '../../../i18n/marks';
import {
  HOLE_KINDS, courseRows, holeRows, parAverages, playerStats, shareText, statYears,
  type HoleKind, type PlayerStats, type Span, type StatRound,
} from '../../../stats/player-stats';
import { color, font, radius, touch } from '../../../theme/tokens';
import { BackIcon, ChevronRightIcon } from '../../../ui/icons';
import { haptic } from '../../../ui/motion';
import { Chip, IconButton, T, Tile } from '../../../ui/kit';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

const KIND_WORD: Record<HoleKind, string> = { eagle: 'Eagle', birdie: 'Birdie', par: 'Par', bogey: 'Bogey', other: '' };
// Under par in red, as golf writes it; par in navy; over it quieter.
const KIND_INK: Record<HoleKind, string> = { eagle: color.red, birdie: color.red, par: color.navyInk, bogey: color.dash, other: color.field };

const TABS = ['overview', 'scores', 'handicap', 'holes', 'courses'] as const;
type Tab = typeof TABS[number];
const TAB_WORD = { overview: 'statsTabOverview', scores: 'statsTabScores', handicap: 'statsTabHandicap', holes: 'statsTabHoles', courses: 'statsTabCourses' } as const;
const two = (n: number | null) => (n === null ? '—' : n.toFixed(2));
const one = (n: number | null) => (n === null ? '—' : n.toFixed(1));

export default function StatsScreen() {
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  const { width } = useWindowDimensions();
  const { member } = useSession();
  const id = member?.id || '';
  const [games, setGames] = useState<Game[] | null>(null);
  useEffect(() => onGames(setGames), []);
  const [now] = useState(() => Date.now());
  const lang = getLang();
  const years = useMemo(() => statYears(games, id, now), [games, id, now]);
  // Untouched, this year where the member has a round in it; else every year.
  const [chosen, setChosen] = useState<number | 'all' | null>(null);
  const thisYear = new Date(now).getFullYear();
  const pick: number | 'all' = chosen ?? (years.includes(thisYear) ? thisYear : 'all');
  const span: Span = pick === 'all' ? 'all' : { year: pick };
  const st = useMemo(() => playerStats(games, id, { now, span: pick === 'all' ? 'all' : { year: pick } }), [games, id, now, pick]);
  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  const openCard = (gameId: string) => router.push({ pathname: '/play/scorecard/[id]', params: { id: gameId } }, { withAnchor: true });

  // GHIN®'s index and scores, for a member who is shown GHIN® (as the home reads them).
  const seesHi = seesHandicapIndex(member);
  const [ghin, setGhin] = useState<{ hi: unknown; scores: unknown } | null>(null);
  useEffect(() => {
    if (!member || !seesHi) return;
    let alive = true;
    loadGhinFor(member).then(g => { if (alive) setGhin(g); }).catch(() => { if (alive) setGhin(null); });
    return () => { alive = false; };
  }, [member, seesHi]);
  const hcp = seesHi && ghin ? handicapBlock(ghin.hi, ghin.scores) : null;

  // The tabs slide like a carousel: a tab pressed moves the pages, a page slid to chooses its tab.
  const [tab, setTab] = useState<Tab>('overview');
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const choose = (k: Tab) => { haptic.select(); setTab(k); pager.current?.scrollTo({ x: TABS.indexOf(k) * width, animated: true }); };
  const settled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / Math.max(1, width));
    const k = TABS[Math.max(0, Math.min(TABS.length - 1, i))];
    if (k !== tab) { haptic.select(); setTab(k); }
  };
  useEffect(() => { tabRow.current?.scrollTo({ x: Math.max(0, TABS.indexOf(tab) * 96 - 96), animated: true }); }, [tab]);

  const empty = games !== null && st.rounds.length === 0 && st.holesCounted === 0;
  const page = (k: Tab) => {
    if (games === null) return <Tile><T kind="muted">{t('loading')}</T></Tile>;
    if (k === 'handicap') return <HandicapPage hcp={hcp} rounds={st.rounds} now={now} lang={lang} onOpen={openCard} />;
    if (empty) return <Tile><T kind="muted">{t('statsNone')}</T></Tile>;
    if (k === 'overview') return <OverviewPage st={st} now={now} lang={lang} onOpen={openCard} />;
    if (k === 'scores') return <ScoresPage rounds={st.rounds} now={now} lang={lang} onOpen={openCard} />;
    if (k === 'holes') return <HolesPage rounds={st.rounds} />;
    return <CoursesPage rounds={st.rounds} now={now} lang={lang} onOpen={openCard} />;
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          <Text style={s.title} accessibilityRole="header" numberOfLines={1}>{t('statsTitle')}</Text>
        </View>
        <ScrollView ref={tabRow} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.tabs} accessibilityRole="tablist">
          {TABS.map(k => (
            <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => choose(k)} style={s.tab}>
              <Text style={[s.tabText, tab === k && s.tabTextOn]} numberOfLines={1}>{t(TAB_WORD[k])}</Text>
              {tab === k && <View style={s.tabLine} />}
            </Pressable>
          ))}
        </ScrollView>
      </View>
      {years.length > 0 && (
        <View style={s.yearsBox}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
            {years.map(y => <Chip key={y} label={String(y)} on={span !== 'all' && span.year === y} onPress={() => setChosen(y)} />)}
            <Chip label={t('statsAll')} on={span === 'all'} onPress={() => setChosen('all')} />
          </ScrollView>
        </View>
      )}
      <ScrollView
        ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={settled} onScrollEndDrag={settled} scrollEventThrottle={32} style={{ flex: 1 }}
      >
        {TABS.map(k => (
          <ScrollView key={k} style={{ width }} contentContainerStyle={{ gap: 12, paddingTop: 12, paddingBottom: 24 + UNDER_BAR }} accessibilityElementsHidden={tab !== k} importantForAccessibility={tab === k ? 'auto' : 'no-hide-descendants'}>
            {page(k)}
          </ScrollView>
        ))}
      </ScrollView>
    </View>
  );
}

type PageProps = { now: number; lang: Lang; onOpen: (id: string) => void };

function OverviewPage({ st, now, lang, onOpen }: PageProps & { st: PlayerStats }) {
  const pa = parAverages(st.rounds);
  return (
    <>
      <View style={s.figures}>
        <Figure label={t('statsRounds')} value={String(st.rounds.length)} sub={st.full ? `${st.full} × ${t('statsOf18')}` : ' '} />
        <Figure label={t('statsAverage')} value={one(st.average)} sub={t('statsOf18')} />
        <Figure
          label={t('statsBest')} value={st.best ? String(st.best.total) : '—'}
          sub={st.best ? [st.best.toPar === null ? null : fmtToPar(st.best.toPar), plainDay(st.best.at, new Date(now), lang)].filter(Boolean).join(' · ') : t('statsOf18')}
          onPress={st.best ? () => onOpen(st.best!.id) : undefined}
        />
      </View>
      {(pa[3].holes + pa[4].holes + pa[5].holes) > 0 && (
        <Tile title={t('statsParAvg')}>
          <View style={s.parRow}>
            {([3, 4, 5] as const).map(p => (
              <View key={p} style={s.parBox} accessible accessibilityLabel={`Par ${p}: ${two(pa[p].avg)}`}>
                <Text style={s.parLabel}>{`Par ${p}`}</Text>
                <Text style={s.parValue}>{two(pa[p].avg)}</Text>
                <Text style={s.parSub}>{pa[p].avg === null ? ' ' : fmtToPar(Math.round((pa[p].avg! - p) * 100) / 100)}</Text>
              </View>
            ))}
          </View>
        </Tile>
      )}
      {st.holesCounted > 0 && (
        <Tile title={t('statsHoles')} aside={<T kind="small">{t('statsHolesOf', { n: st.holesCounted })}</T>}>
          {HOLE_KINDS.map(k => {
            const n = st.holes[k];
            const share = shareText(n, st.holesCounted);
            const word = k === 'other' ? t('statsOther') : KIND_WORD[k];
            return (
              <View key={k} style={s.kind} accessible accessibilityLabel={`${word} ${n}, ${share}`}>
                <Text style={s.kindWord}>{word}</Text>
                <View style={s.track}><View style={[s.fill, { width: `${(n / st.holesCounted) * 100}%`, backgroundColor: KIND_INK[k] }]} /></View>
                <Text style={s.kindShare}>{share}</Text>
                <Text style={s.kindCount}>{n}</Text>
              </View>
            );
          })}
        </Tile>
      )}
      <Text style={s.note}>{t('statsNote')}</Text>
    </>
  );
}

function RoundRow({ r, i, now, lang, onOpen, lo, hi }: PageProps & { r: StatRound; i: number; lo: number; hi: number }) {
  return (
    <Pressable accessibilityRole="link" onPress={() => onOpen(r.id)} style={({ pressed }) => [s.round, i > 0 && s.roundLine, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={s.roundPlace} numberOfLines={1}>{r.location}</Text>
        <Text style={s.roundDay}>{[plainDay(r.at, new Date(now), lang), r.holeCount === 9 ? t('holes9') : null].filter(Boolean).join(' · ')}</Text>
      </View>
      {/* The longer the bar, the higher the score: the best is the shortest. */}
      {r.holeCount === 18 && (
        <View style={s.roundTrack}>
          <View style={[s.roundFill, { width: `${40 + (hi === lo ? 60 : ((r.total - lo) / (hi - lo)) * 60)}%` }, r.total === lo && s.roundBest]} />
        </View>
      )}
      <Text style={s.roundTotal}>{r.total}</Text>
      <Text style={s.roundPar}>{r.toPar === null ? '' : fmtToPar(r.toPar)}</Text>
      <ChevronRightIcon color={color.muted} />
    </Pressable>
  );
}

function ScoresPage({ rounds, now, lang, onOpen }: PageProps & { rounds: StatRound[] }) {
  const full = rounds.filter(r => r.holeCount === 18);
  const lo = full.length ? Math.min(...full.map(r => r.total)) : 0;
  const hi = full.length ? Math.max(...full.map(r => r.total)) : 0;
  // The last 20 18-hole rounds as columns, oldest on the left: how the scores go.
  const trend = full.slice(0, 20).reverse();
  return (
    <>
      {trend.length > 1 && (
        <Tile title={t('statsTrend', { n: trend.length })}>
          <View style={s.trend} accessibilityLabel={trend.map(r => r.total).join(', ')}>
            {trend.map(r => (
              <Pressable key={r.id} onPress={() => onOpen(r.id)} style={s.trendCol} accessibilityRole="link" accessibilityLabel={String(r.total)}>
                <View style={[s.trendBar, { height: `${30 + (hi === lo ? 70 : ((r.total - lo) / (hi - lo)) * 70)}%` }, r.total === lo && { backgroundColor: color.navy }]} />
              </Pressable>
            ))}
          </View>
          <View style={[s.kind, { justifyContent: 'space-between' }]}>
            <T kind="small">{`${t('statsBest')} ${lo}`}</T>
            <T kind="small">{`${t('statsAverage')} ${one(full.length ? full.reduce((a, r) => a + r.total, 0) / full.length : null)}`}</T>
          </View>
        </Tile>
      )}
      <Tile title={t('statsAllRounds', { n: rounds.length })}>
        {rounds.map((r, i) => <RoundRow key={r.id} r={r} i={i} now={now} lang={lang} onOpen={onOpen} lo={lo} hi={hi} />)}
      </Tile>
    </>
  );
}

function HandicapPage({ hcp, rounds, now, lang, onOpen }: PageProps & { hcp: ReturnType<typeof handicapBlock> | null; rounds: StatRound[] }) {
  const withHcp = rounds.filter(r => r.hcp !== null);
  return (
    <>
      {hcp ? (
        <Tile>
          <View style={[s.kind, { justifyContent: 'space-between' }]}>
            <View style={{ gap: 2, flex: 1 }}>
              <Text style={s.tileTitle} accessibilityRole="header">{MARK.handicapIndex}</Text>
              {hcp.trial && <T kind="small" style={{ fontFamily: font.textBold }}>{t('ghinTrial')}</T>}
              <T kind="small">{t('hiCountedFrom', { n: hcp.cells.length })}</T>
            </View>
            <Text style={s.index}>{hcp.index}</Text>
          </View>
          {hcp.cells.length > 0 && (
            <View style={s.grid} accessibilityLabel={t('hiCellHint')}>
              {hcp.cells.map((c, i) => (
                <View key={i} style={[s.cell, c.used && s.cellUsed]}>
                  <Text style={[s.cellScore, c.used && { color: color.white }]}>{c.score}</Text>
                  <Text style={[s.cellDiff, c.used && { color: color.onNavyMuted }]}>{c.diff}</Text>
                </View>
              ))}
            </View>
          )}
          <T kind="small">{t('hiCellHint')}</T>
        </Tile>
      ) : (
        <Tile><T kind="muted">{t('statsNoIndex', { mark: MARK.handicapIndex })}</T></Tile>
      )}
      <Tile title={t('statsGameHcp')}>
        {withHcp.length === 0 ? <T kind="muted">{t('statsGameHcpNone')}</T> : withHcp.map((r, i) => (
          <Pressable key={r.id} accessibilityRole="link" onPress={() => onOpen(r.id)} style={({ pressed }) => [s.round, i > 0 && s.roundLine, pressed && { opacity: 0.6 }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.roundPlace} numberOfLines={1}>{r.location}</Text>
              <Text style={s.roundDay}>{plainDay(r.at, new Date(now), lang)}</Text>
            </View>
            <Text style={s.hcpValue}>{`HCP ${r.hcp}`}</Text>
            <ChevronRightIcon color={color.muted} />
          </Pressable>
        ))}
      </Tile>
      <Text style={s.note}>{t('statsHcpNote')}</Text>
    </>
  );
}

function HolesPage({ rounds }: { rounds: StatRound[] }) {
  const courses = useMemo(() => courseRows(rounds).map(c => c.course), [rounds]);
  const [course, setCourse] = useState<string | null>(null);
  const on = course && courses.includes(course) ? course : courses[0];
  const rows = useMemo(() => (on ? holeRows(rounds, on).filter(r => r.played > 0) : []), [rounds, on]);
  if (!on) return <Tile><T kind="muted">{t('statsNone')}</T></Tile>;
  return (
    <>
      {courses.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
          {courses.map(c => <Chip key={c} label={c} on={c === on} onPress={() => setCourse(c)} />)}
        </ScrollView>
      )}
      <Tile title={on}>
        <View style={[s.holeRow, s.holeHead]}>
          <Text style={[s.holeN, s.headText]}>#</Text>
          <Text style={[s.holeCell, s.headText]}>Par</Text>
          <Text style={[s.holeCell, s.headText]}>{t('statsAverage')}</Text>
          <Text style={[s.holeCell, s.headText]}>+/−</Text>
          <Text style={[s.holeCell, s.headText]}>{t('statsBest')}</Text>
          <Text style={[s.holeCell, s.headText]}>{t('statsTimes')}</Text>
        </View>
        {rows.map(r => (
          <View key={r.hole} style={[s.holeRow, s.roundLine]} accessible accessibilityLabel={`${r.hole}: par ${r.par ?? '—'}, ${two(r.average)}`}>
            <Text style={s.holeN}>{r.hole}</Text>
            <Text style={s.holeCell}>{r.par ?? '—'}</Text>
            <Text style={[s.holeCell, s.holeAvg]}>{two(r.average)}</Text>
            <Text style={[s.holeCell, r.toPar !== null && r.toPar < 0 && { color: color.red }, r.toPar !== null && r.toPar <= 0.3 && { fontFamily: font.textBold }]}>
              {r.toPar === null ? '—' : (r.toPar > 0 ? `+${r.toPar.toFixed(2)}` : r.toPar.toFixed(2))}
            </Text>
            <Text style={s.holeCell}>{r.best ?? '—'}</Text>
            <Text style={[s.holeCell, { color: color.muted }]}>{r.played}</Text>
          </View>
        ))}
      </Tile>
    </>
  );
}

function CoursesPage({ rounds, now, lang, onOpen }: PageProps & { rounds: StatRound[] }) {
  const rows = courseRows(rounds);
  return (
    <Tile title={t('statsCoursesN', { n: rows.length })}>
      {rows.map((c, i) => (
        <View key={c.course} style={[s.courseRow, i > 0 && s.roundLine]}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={s.roundPlace} numberOfLines={1}>{c.course}</Text>
            <Text style={s.roundDay}>{`${t('statsRoundsN', { n: c.rounds })} · ${plainDay(c.lastAt, new Date(now), lang)}`}</Text>
          </View>
          <View style={s.courseFig}>
            <Text style={s.courseLabel}>{t('statsAverage')}</Text>
            <Text style={s.courseValue}>{one(c.average)}</Text>
          </View>
          <Pressable accessibilityRole="link" disabled={!c.best} onPress={() => c.best && onOpen(c.best.id)} style={({ pressed }) => [s.courseFig, pressed && { opacity: 0.6 }]}>
            <Text style={s.courseLabel}>{t('statsBest')}</Text>
            <Text style={[s.courseValue, { color: color.navyInk }]}>{c.best ? c.best.total : '—'}</Text>
          </Pressable>
        </View>
      ))}
    </Tile>
  );
}

function Figure({ label, value, sub, onPress }: { label: string; value: string; sub: string; onPress?: () => void }) {
  const inside = (
    <>
      <Text style={s.figLabel} numberOfLines={1}>{label}</Text>
      <Text style={s.figValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={s.figSub} numberOfLines={1}>{sub}</Text>
    </>
  );
  if (!onPress) return <View style={s.figure} accessible accessibilityLabel={`${label} ${value} ${sub}`}>{inside}</View>;
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${label} ${value} ${sub}`} onPress={onPress} style={({ pressed }) => [s.figure, pressed && { opacity: 0.7 }]}>
      {inside}
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 4 },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, textTransform: 'uppercase', color: color.white },
  chips: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  tabs: { paddingHorizontal: 8 },
  tab: { height: 44, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontFamily: font.textBold, fontSize: 13, color: color.onNavyMuted },
  tabTextOn: { color: color.white },
  tabLine: { position: 'absolute', left: 10, right: 10, bottom: 0, height: 3, borderRadius: 2, backgroundColor: color.accent },
  yearsBox: { paddingTop: 12 },
  parRow: { flexDirection: 'row', gap: 8 },
  parBox: { flex: 1, borderRadius: 12, backgroundColor: color.cell, paddingVertical: 10, alignItems: 'center', gap: 2 },
  parLabel: { fontFamily: font.textSemi, fontSize: 12, color: color.muted },
  parValue: { fontFamily: font.display, fontSize: 26, lineHeight: 30, color: color.ink, fontVariant: ['tabular-nums'] },
  parSub: { fontFamily: font.textSemi, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  trend: { height: 96, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  trendCol: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  trendBar: { borderRadius: 3, backgroundColor: color.dash },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  index: { fontFamily: font.display, fontSize: 44, lineHeight: 46, color: color.ink, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  cell: { width: '9.4%', height: 40, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center' },
  cellUsed: { backgroundColor: color.navy },
  cellScore: { fontFamily: font.display, fontSize: 15, lineHeight: 17, color: color.ink },
  cellDiff: { fontFamily: font.text, fontSize: 11, lineHeight: 13, color: color.muted },
  hcpValue: { fontFamily: font.display, fontSize: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  holeRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center' },
  holeHead: { minHeight: 28 },
  headText: { fontFamily: font.textBold, fontSize: 11, color: color.muted },
  holeN: { width: 28, fontFamily: font.display, fontSize: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  holeCell: { flex: 1, textAlign: 'right', fontFamily: font.textSemi, fontSize: 13, color: color.ink, fontVariant: ['tabular-nums'] },
  holeAvg: { fontFamily: font.textBold },
  courseRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  courseFig: { width: 56, alignItems: 'flex-end' },
  courseLabel: { fontFamily: font.textSemi, fontSize: 11, color: color.muted },
  courseValue: { fontFamily: font.display, fontSize: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  figures: { flexDirection: 'row', gap: 8, marginHorizontal: 12 },
  figure: { flex: 1, minWidth: 0, borderRadius: radius.card, backgroundColor: color.navy, paddingHorizontal: 12, paddingVertical: 12, gap: 2 },
  figLabel: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  figValue: { fontFamily: font.display, fontSize: 36, lineHeight: 40, color: color.white, fontVariant: ['tabular-nums'] },
  figSub: { fontFamily: font.textMedium, fontSize: 11, lineHeight: 14, color: color.onNavyMuted },
  kind: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 10 },
  kindWord: { width: 64, fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  track: { flex: 1, height: 10, borderRadius: 5, backgroundColor: color.cell, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 5 },
  kindShare: { width: 40, textAlign: 'right', fontFamily: font.display, fontSize: 16, color: color.ink, fontVariant: ['tabular-nums'] },
  kindCount: { width: 32, textAlign: 'right', fontFamily: font.text, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  round: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  roundLine: { borderTopWidth: 1, borderTopColor: color.line },
  roundPlace: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  roundDay: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  roundTrack: { width: 64, height: 8, borderRadius: 4, backgroundColor: color.cell, overflow: 'hidden' },
  roundFill: { height: '100%', borderRadius: 4, backgroundColor: color.dash },
  roundBest: { backgroundColor: color.navy },
  roundTotal: { width: 32, textAlign: 'right', fontFamily: font.display, fontSize: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  roundPar: { width: 30, textAlign: 'right', fontFamily: font.textSemi, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  note: { marginHorizontal: 16, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
});
