// 18 · Чансаа ба статистик — under the Club tab, with the bottom bar. Three
// tabs (design canvas, 18): «Чансаа», «Eagle · Birdie», «Статистик».
//
// «Чансаа»: when the ranking was uploaded; the member's own place; the list,
// a page at a time. It is V1's page (src/app.js, renderRankingPage) by the
// rules both follow (@ubgolf/core/club-ranking), with these differences,
// each in the README: the member's own row is found and marked, and their
// place stands over the list; the list comes a page at a time; a ranking
// that cannot be read is told, and not shown as one that is not there.
//
// «Eagle · Birdie» and «Статистик» are told of a season (src/ranking/
// season-views.tsx): one season is chosen over both, in a strip under the
// tabs where the club has played more than one.
//
// A tab is drawn when it is first opened and then kept as the member left
// it. What each reads it reads only while it is the one looked at: the
// ranking for «Чансаа», the tournaments for the other two.
//
// Nothing here is written: the ranking and the tournaments are only read.
import { memo, useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import type { Member } from '../data/session';
import { watchTournaments, type Tournament } from '../data/tournaments';
import { useSession } from '../data/use-session';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import type { Lang } from '../i18n/dates';
import { color } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useMinute } from '../ui/use-minute';
import { useSlow } from '../ui/use-slow';
import { RANK_PAGE, rankingPage, type RankTab } from './ranking-model';
import { MineBand, RankTable, RankTabs, UpdatedLine } from './ranking-parts';
import { seasonChoice } from './season-model';
import { YearStrip } from './season-parts';
import { HolesView, StatsView } from './season-views';
import { useRanking } from './use-ranking';

export default function RankingScreen() {
  const { member } = useSession();
  const router = useRouter();
  const focused = useIsFocused();
  const now = useMinute();
  const { width } = useWindowDimensions();
  const lang = getLang();
  // The tab chosen. A tab is drawn when it is first opened, and then kept as the member left it.
  const [tab, setTab] = useState<RankTab>('ranking');
  const [opened, setOpened] = useState<Partial<Record<RankTab, boolean>>>({ ranking: true });
  // The season the member chose, for both of the tabs that are told of one; none chosen, the one they open on.
  const [chosen, setChosen] = useState<number | null>(null);

  // The tournaments, watched only while one of those two tabs is what the member is looking at: the list is every
  // tournament the club has played, and the app is told of each stroke entered in any of them.
  const ofSeason = tab !== 'ranking';
  const [all, setAll] = useState<Tournament[] | null>(null);
  useEffect(() => (ofSeason && focused ? watchTournaments(setAll) : undefined), [ofSeason, focused]);
  const slow = useSlow(ofSeason && all === null, 0);
  const choice = useMemo(() => (all ? seasonChoice(all, chosen, now) : null), [all, chosen, now]);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club'));
  const choose = (next: RankTab) => {
    setTab(next);
    setOpened(o => (o[next] ? o : { ...o, [next]: true }));
  };

  if (!member) return null;

  const season = { all, year: choice ? choice.year : 0, viewer: member, now, lang, width, slow };
  return (
    <View style={s.screen}>
      <TopBar title={t('clubRanking')} onBack={back} />
      <RankTabs tab={tab} onChoose={choose} />
      {ofSeason && choice && choice.years.length > 1 && <YearStrip years={choice.years} year={choice.year} onChoose={setChosen} />}
      <View style={tab === 'ranking' ? s.fill : s.aside}><RankingView member={member} lang={lang} shown={tab === 'ranking'} /></View>
      {opened.holes && <View style={tab === 'holes' ? s.fill : s.aside}><HolesView {...season} shown={tab === 'holes'} /></View>}
      {opened.stats && <View style={tab === 'stats' ? s.fill : s.aside}><StatsView {...season} shown={tab === 'stats'} /></View>}
    </View>
  );
}

// ---- «Чансаа» ----

type RankingProps = {
  member: Member;
  lang: Lang;
  /** This tab is the one chosen. */
  shown: boolean;
};

// Put aside, the tab is not drawn again: it stays as the member left it.
const asLeft = (was: RankingProps, is: RankingProps) => !was.shown && !is.shown;

const RankingView = memo(function RankingView({ member, lang, shown }: RankingProps) {
  const { ranking, at, failed, slow, again } = useRanking(member.id || '', shown);
  // How many rows of the list are shown: «Цааш үзэх» brings a page more.
  const [limit, setLimit] = useState(RANK_PAGE);

  const page = useMemo(
    () => (ranking ? rankingPage({ ranking, viewer: member, at, lang, limit, t }) : null),
    [ranking, member, at, lang, limit],
  );

  if (!page) {
    return (
      <View style={{ paddingTop: 8 }}>
        <Tile>
          {failed ? (
            <>
              <T kind="muted" accessibilityRole="alert">{t('rankingFailed')}</T>
              <Button kind="outline" label={t('tryAgain')} onPress={again} />
            </>
          ) : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
        </Tile>
      </View>
    );
  }
  if (page.state === 'empty') {
    return (
      <View style={{ paddingTop: 8 }}>
        <Tile><T kind="muted">{t('rankingEmpty')}</T></Tile>
      </View>
    );
  }
  return (
    <>
      {page.updated ? <UpdatedLine text={page.updated} /> : null}
      {page.mine ? <MineBand mine={page.mine} /> : null}
      <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        <RankTable page={page} onMore={() => setLimit(n => n + RANK_PAGE)} />
      </ScrollView>
    </>
  );
}, asLeft);

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.ground },
  fill: { flex: 1 },
  aside: { display: 'none' },   // a tab that is not the one chosen: kept as it was left, and not drawn
});
