// 03 · Тоглох — the games list, and the tab's two halves: Тоглолт, drawn
// here, and Тэмцээн (03b), which is src/play/tournament-list.tsx. Blocks of
// the games half, in order (screen decisions): the six filters in one
// scrolling row; the games still to play, a tile per day; the last 7 days,
// where a played game shows the member's own score; the archive, folded.
// Which games a member sees, the filters and the order are V1's own rules,
// shared through @ubgolf/core/game-list — see src/play/list-model.ts.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { BUILTIN_CIRCLES, loadCircles, type Circle } from '../../../data/circles';
import { onGames, type Game } from '../../../data/games';
import { onFollows } from '../../../data/members';
import { useSession } from '../../../data/use-session';
import { openV1 } from '../../../data/web';
import { getLang, t } from '../../../i18n';
import { dayHeading, shortDay } from '../../../i18n/dates';
import { FILTERS, feed, type Filter, type GameRow, type PastRow, type Tag as RowTag } from '../../../play/list-model';
import { scorecardPath } from '../../../play/scorecard-model';
import { TournamentList } from '../../../play/tournament-list';
import { color, font } from '../../../theme/tokens';
import { ArchiveIcon, ChevronDownIcon, ChevronUpIcon, ClockIcon, LockIcon } from '../../../ui/icons';
import { Button, Chip, T, TabHeader, Tag, Tile } from '../../../ui/kit';
import { UNDER_BAR } from '../../../ui/tab-bar-model';

// The archive grows for ever: it is drawn a page at a time.
const ARCHIVE_PAGE = 30;

const TAG: Record<RowTag, { key: 'tagLive' | 'invite' | 'full' | 'open'; tone: 'live' | 'navy' | 'plain' | 'outline' }> = {
  live: { key: 'tagLive', tone: 'live' },
  invite: { key: 'invite', tone: 'navy' },
  full: { key: 'full', tone: 'plain' },
  open: { key: 'open', tone: 'outline' },
};

const HALVES = [{ id: 'games', label: 'playGames' }, { id: 'tournaments', label: 'playTournaments' }] as const;
type Half = (typeof HALVES)[number]['id'];

export default function Play() {
  const { member } = useSession();
  const router = useRouter();
  const focused = useIsFocused();
  const [half, setHalf] = useState<Half>('games');
  // The tournaments are asked for when their half is first opened, and not before: a
  // member who came for a game is not made to wait for them. Once opened the half
  // stays where it was left, as the games do, when the other one is looked at.
  const [tournamentsOpened, setTournamentsOpened] = useState(false);
  const choose = (next: Half) => {
    setHalf(next);
    if (next === 'tournaments') setTournamentsOpened(true);
  };
  const [games, setGames] = useState<Game[] | null>(null);
  const [follows, setFollows] = useState<Record<string, boolean>>({});
  const [circles, setCircles] = useState<Circle[]>(BUILTIN_CIRCLES);
  const [filter, setFilter] = useState<Filter>('all');
  const [historyOpen, setHistoryOpen] = useState(true);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveShown, setArchiveShown] = useState(ARCHIVE_PAGE);
  const [now, setNow] = useState(() => Date.now());
  const memberId = member?.id;

  useEffect(() => onGames(setGames), []);
  useEffect(() => (memberId ? onFollows(memberId, setFollows) : undefined), [memberId]);
  useEffect(() => { loadCircles().then(setCircles); }, []);
  // «Шууд» begins and ends, and tomorrow becomes today, without a reload.
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(id); }, []);

  const lang = getLang();
  const list = useMemo(
    () => feed(games || [], { filter, viewer: member, follows, circles, now, t }),
    [games, filter, member, follows, circles, now],
  );
  const words = { today: t('today'), tomorrow: t('tomorrow') };
  const openGame = (id: string) => router.push({ pathname: '/play/[id]', params: { id } });
  // A played game with the member's score on it opens the scorecard (12), the
  // round's history: stroke play on the app's own screen, any other format
  // still on V1's page.
  const openPast = (row: PastRow) => {
    if (row.card === 'app') router.push({ pathname: '/play/scorecard/[id]', params: { id: row.id } });
    else if (row.card === 'web') openV1(scorecardPath(row.id));
    else openGame(row.id);
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TabHeader title={t('tabPlay')} />

      <View style={s.sections} accessibilityRole="tablist">
        {HALVES.map(h => (
          <Pressable key={h.id} style={s.section} accessibilityRole="tab" accessibilityState={{ selected: half === h.id }} onPress={() => choose(h.id)}>
            <Text style={[s.sectionText, half === h.id && { color: color.ink }]}>{t(h.label).toUpperCase()}</Text>
            {half === h.id && <View style={s.sectionLine} />}
          </Pressable>
        ))}
      </View>

      {tournamentsOpened && (
        <View style={half === 'tournaments' ? s.half : s.aside}>
          <TournamentList viewer={member} now={now} shown={focused && half === 'tournaments'} />
        </View>
      )}

      <View style={half === 'games' ? s.half : s.aside}>
        <View style={s.filters}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
            {FILTERS.map(f => (
              <Chip key={f.id} label={t(f.label)} on={filter === f.id} onPress={() => setFilter(f.id)} />
            ))}
          </ScrollView>
        </View>

        <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
          {games === null ? (
            <Tile><T kind="muted">{t('loading')}</T></Tile>
          ) : list.days.length === 0 ? (
            <Tile><T kind="muted">{t(filter === 'all' ? 'noGames' : 'noGamesInFilter')}</T></Tile>
          ) : list.days.map(day => (
            <View key={day.date} style={s.shelf}>
              <View style={s.dayHead}>
                <Text style={s.dayTitle} accessibilityRole="header">{dayHeading(day.date, new Date(now), words, lang)}</Text>
                {day.rows.length > 1 && <Text style={s.dayCount}>{t('gamesCount', { n: day.rows.length })}</Text>}
              </View>
              {day.rows.map(row => <ActiveRow key={row.id} row={row} onPress={() => openGame(row.id)} />)}
            </View>
          ))}

          {games !== null && (
            <View style={[s.shelf, { paddingTop: 0 }]}>
              <ShelfHead
                icon={<ClockIcon color={color.muted} />} title={t('gameHistory')} count={list.past.length}
                open={historyOpen} onPress={() => setHistoryOpen(o => !o)}
              />
              {historyOpen && (list.past.length === 0
                ? <Text style={s.none}>{t('noHistory')}</Text>
                : list.past.map(row => <HistoryRow key={row.id} row={row} lang={lang} onPress={() => openPast(row)} />))}
            </View>
          )}

          {games !== null && (
            <View style={[s.shelf, { paddingTop: 0 }]}>
              <ShelfHead
                icon={<ArchiveIcon color={color.muted} />} title={t('gameArchive')} count={list.archive.length}
                open={archiveOpen} onPress={() => setArchiveOpen(o => !o)}
              />
              {archiveOpen && (list.archive.length === 0
                ? <Text style={s.none}>{t('noArchive')}</Text>
                : list.archive.slice(0, archiveShown).map(row => <HistoryRow key={row.id} row={row} lang={lang} onPress={() => openPast(row)} />))}
              {archiveOpen && list.archive.length > archiveShown && (
                <View style={s.more}>
                  <Button kind="link" label={t('showMore')} onPress={() => setArchiveShown(n => n + ARCHIVE_PAGE)} />
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

function ActiveRow({ row, onPress }: { row: GameRow; onPress: () => void }) {
  const tag = TAG[row.tag];
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
      <Text style={s.time}>{row.time}</Text>
      <View style={s.mid}>
        <Text style={s.place} numberOfLines={1}>{row.location}</Text>
        <View style={s.subRow}>
          {row.locked && <View accessibilityLabel={t('gamePrivate')}><LockIcon color={color.muted} /></View>}
          <Text style={s.sub} numberOfLines={1}>{row.sub}</Text>
        </View>
      </View>
      <View style={s.right}>
        <Tag label={t(tag.key)} tone={tag.tone} />
        <Text style={s.count}>{row.count}</Text>
      </View>
    </Pressable>
  );
}

function HistoryRow({ row, lang, onPress }: { row: PastRow; lang: 'mn' | 'en'; onPress: () => void }) {
  const d = shortDay(row.date, lang);
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [s.row, pressed && { opacity: 0.7 }]}>
      <View style={{ width: 52, gap: 1 }}>
        <Text style={s.day}>{d.day}</Text>
        <Text style={s.weekday}>{d.weekday}</Text>
      </View>
      <View style={s.mid}>
        <Text style={s.place} numberOfLines={1}>{row.location}</Text>
        <Text style={s.sub} numberOfLines={1}>{[row.time, row.who].filter(Boolean).join(' · ')}</Text>
      </View>
      {row.score ? (
        <View style={[s.right, { gap: 2 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={s.score}>{row.score.total}</Text>
            {row.score.toPar !== null && <Text style={s.count}>{row.score.toPar}</Text>}
          </View>
          <Text style={s.count}>{t('yourScore')}</Text>
        </View>
      ) : (
        <View style={s.right}>
          <Tag label={t('tagFinished')} />
          <Text style={s.count}>{row.count}</Text>
        </View>
      )}
    </Pressable>
  );
}

function ShelfHead({ icon, title, count, open, onPress }: { icon: ReactNode; title: string; count: number; open: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={onPress} style={s.shelfHead}>
      {icon}
      <Text style={[s.dayTitle, { flex: 1 }]} numberOfLines={1}>{title}</Text>
      <Text style={s.dayCount}>{count}</Text>
      {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
    </Pressable>
  );
}

const s = StyleSheet.create({
  sections: { height: 44, flexDirection: 'row', backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  half: { flex: 1 },
  aside: { display: 'none' },   // the half that is not looked at: kept as it was left, and not drawn
  section: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sectionText: { fontFamily: font.textBold, fontSize: 12, letterSpacing: 0.72, color: color.muted },
  sectionLine: { position: 'absolute', left: 16, right: 16, bottom: 0, height: 3, backgroundColor: color.accent },
  filters: { backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
  filterRow: { paddingHorizontal: 16, paddingTop: 5, paddingBottom: 6, gap: 6 },
  shelf: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingTop: 14 },
  dayHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  dayTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  dayCount: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 22, color: color.muted, fontVariant: ['tabular-nums'] },
  shelfHead: { height: 50, flexDirection: 'row', alignItems: 'center', gap: 8 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line, paddingVertical: 8 },
  time: { width: 52, fontFamily: font.display, fontSize: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  mid: { flex: 1, minWidth: 0, gap: 1 },
  place: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sub: { flexShrink: 1, fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  right: { alignItems: 'flex-end', gap: 4 },
  count: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  day: { fontFamily: font.display, fontSize: 16, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  weekday: { fontFamily: font.textSemi, fontSize: 11, lineHeight: 14, color: color.muted },
  score: { fontFamily: font.display, fontSize: 18, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  none: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted, borderTopWidth: 1, borderTopColor: color.line, paddingVertical: 14 },
  more: { borderTopWidth: 1, borderTopColor: color.line, alignItems: 'center' },
});
