// 03 · Тоглох — the games list. Blocks, in order (screen decisions): the two
// sections (Тоглолт here, Тэмцээн still on the web); the six filters in one
// scrolling row; the games still to play, a tile per day; the last 7 days,
// where a played game shows the member's own score; the archive, folded.
// Which games a member sees, the filters and the order are V1's own rules,
// shared through @ubgolf/core/game-list — see src/play/list-model.ts.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BUILTIN_CIRCLES, loadCircles, type Circle } from '../../../data/circles';
import { onGames, type Game } from '../../../data/games';
import { onFollows } from '../../../data/members';
import { useSession } from '../../../data/use-session';
import { openV1 } from '../../../data/web';
import { getLang, t } from '../../../i18n';
import { dayHeading, shortDay } from '../../../i18n/dates';
import { FILTERS, feed, type Filter, type GameRow, type PastRow, type Tag as RowTag } from '../../../play/list-model';
import { scorecardPath } from '../../../play/scorecard-model';
import { color, font } from '../../../theme/tokens';
import { ArchiveIcon, ChevronDownIcon, ChevronUpIcon, ClockIcon, LockIcon } from '../../../ui/icons';
import { Button, Chip, T, Tag, Tile } from '../../../ui/kit';

// The archive grows for ever: it is drawn a page at a time.
const ARCHIVE_PAGE = 30;

const TAG: Record<RowTag, { key: 'tagLive' | 'invite' | 'full' | 'open'; tone: 'live' | 'navy' | 'plain' | 'outline' }> = {
  live: { key: 'tagLive', tone: 'live' },
  invite: { key: 'invite', tone: 'navy' },
  full: { key: 'full', tone: 'plain' },
  open: { key: 'open', tone: 'outline' },
};

export default function Play() {
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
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
      <View style={[s.header, { paddingTop: top }]}>
        <Text style={s.title} accessibilityRole="header">{t('tabPlay')}</Text>
      </View>

      <View style={s.sections} accessibilityRole="tablist">
        <View style={s.section} accessibilityRole="tab" accessibilityState={{ selected: true }}>
          <Text style={[s.sectionText, { color: color.ink }]}>{t('playGames').toUpperCase()}</Text>
          <View style={s.sectionLine} />
        </View>
        <Pressable style={s.section} accessibilityRole="tab" accessibilityState={{ selected: false }} onPress={() => openV1('/tournaments')}>
          <Text style={s.sectionText}>{t('playTournaments').toUpperCase()}</Text>
        </Pressable>
      </View>

      <View style={s.filters}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>
          {FILTERS.map(f => (
            <Chip key={f.id} label={t(f.label)} on={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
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
  header: { backgroundColor: color.navy, paddingHorizontal: 16 },
  title: { fontFamily: font.display, fontSize: 22, lineHeight: 56, color: color.white, textTransform: 'uppercase', letterSpacing: 0.44 },
  sections: { height: 44, flexDirection: 'row', backgroundColor: color.white, borderBottomWidth: 1, borderBottomColor: color.line },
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
