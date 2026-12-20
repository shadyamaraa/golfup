// The two tabs of the ranking's screen (18 · Чансаа ба статистик) that are
// told of a season. «Eagle · Birdie»: how many of each were made, the best
// hole of them all, and a table for each course a card was kept on.
// «Статистик»: the season in numbers — its tournaments, the people in them,
// the rounds and the matches —, its lowest round, its formats, and its
// champions, the latest first, a page at a time.
//
// Both are what V1's statistics page shows (#/stats), read by the shared
// rule (@ubgolf/core/club-seasons, whose test runs V1's own model beside
// it), with the differences that are listed in src/ranking/season-model.ts
// and in the README. Which season is shown is the screen's to hold
// (src/ranking/ranking-screen.tsx), and so are the tournaments, which it
// watches for both.
//
// Nothing here is written: tournaments are only read. A champion's row opens
// the tournament's page and the lowest round its results, both under the
// «Тоглох» tab, as a notice opens them.
import { memo, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { Tournament } from '../data/tournaments';
import { t } from '../i18n';
import type { Lang } from '../i18n/dates';
import { tournamentId } from '../play/tournaments-model';
import { T, Tile } from '../ui/kit';
import { cardWidth } from '../theme/tokens';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { CHAMPIONS_PAGE, holesPage, many, statsPage, type Champion, type SeasonViewer } from './season-model';
import { BestRow, ChampionRow, CourseTable, Formats, More, Note, Section, SectionHead, Tiles } from './season-parts';

type ViewProps = {
  /** The tournaments; null until the app has them. */
  all: Tournament[] | null;
  /** The season shown. */
  year: number;
  /** The member looking. */
  viewer: SeasonViewer;
  now: number;
  lang: Lang;
  /** The screen's width. */
  width: number;
  /** The wait for the tournaments has gone on long. */
  slow: boolean;
  /** This tab is the one chosen. */
  shown: boolean;
};

// A tab that is not the one chosen is not drawn again: it stays as the member
// left it, and catches up when it is chosen (the tournament page's tabs do
// the same). So a stroke entered somewhere costs the tab that is put aside
// nothing.
const asLeft = (was: ViewProps, is: ViewProps) => !was.shown && !is.shown;

/** One line in a tile: the wait for the tournaments, or that a season has nothing to show. */
function Said({ text }: { text: string }) {
  return (
    <View style={{ paddingTop: 8 }}>
      <Tile><T kind="muted">{text}</T></Tile>
    </View>
  );
}

// ---- «Eagle · Birdie» ----

export const HolesView = memo(function HolesView({ all, year, now, width, slow }: ViewProps) {
  // (Another language draws every screen again from the start: the words are never left over from the one before.)
  const page = useMemo(() => (all ? holesPage(all, { year, now, t }) : null), [all, year, now]);
  if (!page) return <Said text={t(slow ? 'slowNetwork' : 'loading')} />;
  if (page.state === 'empty') return <Said text={t('pubHoleNone')} />;
  return (
    // Another season begins at its top.
    <ScrollView key={page.year} contentContainerStyle={s.page}>
      <Section>
        <SectionHead title={t('pubHoles')} aside={String(page.year)} />
        <Tiles tiles={page.tiles} />
        {page.best ? <BestRow best={page.best} /> : null}
      </Section>
      {page.courses.map(course => <CourseTable key={course.key} course={course} width={cardWidth(width)} />)}
    </ScrollView>
  );
}, asLeft);

// ---- «Статистик» ----

export const StatsView = memo(function StatsView(props: ViewProps) {
  // Another season is another page from its start: its first champions, at its top.
  return <StatsOf key={props.year} {...props} />;
}, asLeft);

function StatsOf({ all, year, viewer, now, lang, slow }: ViewProps) {
  const router = useRouter();
  // How many champions are shown: «Цааш үзэх» brings a page more.
  const [limit, setLimit] = useState(CHAMPIONS_PAGE);
  const page = useMemo(
    () => (all ? statsPage(all, { year, viewer, now, t, lang, limit }) : null),
    [all, year, viewer, now, lang, limit],
  );
  if (!page) return <Said text={t(slow ? 'slowNetwork' : 'loading')} />;
  if (page.state === 'empty') return <Said text={t('pubNoSeason')} />;

  const openChampion = (row: Champion) => {
    const id = tournamentId(row.id);
    if (id) router.push({ pathname: '/play/tournament/[id]', params: { id } }, { withAnchor: true });
  };
  const low = page.low;
  const lowRoute = low?.route;
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Section>
        <SectionHead title={t('pubSeasonStats')} aside={String(page.year)} />
        <Tiles tiles={page.tiles} />
        {low ? <BestRow best={low} onOpen={lowRoute ? () => router.push(lowRoute, { withAnchor: true }) : undefined} /> : null}
        {page.formats.length > 0 && <Formats formats={page.formats} />}
      </Section>
      <Section>
        <SectionHead title={t('pubChampions')} aside={page.championCount ? many(page.championCount) : undefined} />
        {page.championCount === 0 && <Note text={t('statNoChampions')} />}
        {page.champions.map(row => <ChampionRow key={row.key} row={row} onOpen={openChampion} />)}
        {page.rest > 0 && <More rest={page.rest} onMore={() => setLimit(limit + CHAMPIONS_PAGE)} />}
      </Section>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR },
});
