// 18 · Чансаа ба статистик — under the Club tab, with the bottom bar. Blocks,
// top to bottom (design canvas, 18): the tabs — «Чансаа», «Eagle · Birdie»,
// «Статистик»; when the ranking was uploaded; the member's own place; the
// list, a page at a time.
//
// «Чансаа» is V1's page (src/app.js, renderRankingPage) by the rules both
// follow (@ubgolf/core/club-ranking), with these differences, each in the
// README: the member's own row is found and marked, and their place stands
// over the list; the list comes a page at a time; a ranking that cannot be
// read is told, and not shown as one that is not there.
//
// The two other tabs are not the app's own yet: a press on either opens
// V1's statistics page, which has both.
//
// Nothing here is written: the ranking is only read.
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSession } from '../data/use-session';
import { openV1 } from '../data/web';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color } from '../theme/tokens';
import { Button, T, Tile } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { RANK_PAGE, RANK_TABS, STATS_PAGE, rankingPage, type RankTab } from './ranking-model';
import { MineBand, RankTable, RankTabs, UpdatedLine } from './ranking-parts';
import { useRanking } from './use-ranking';

export default function RankingScreen() {
  const { member } = useSession();
  const router = useRouter();
  const lang = getLang();
  const { ranking, at, failed, slow, again } = useRanking(member?.id || '');
  // How many rows of the list are shown: «Цааш үзэх» brings a page more.
  const [limit, setLimit] = useState(RANK_PAGE);

  const page = useMemo(
    () => (ranking ? rankingPage({ ranking, viewer: member, at, lang, limit, t }) : null),
    [ranking, member, at, lang, limit],
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club'));
  const choose = (tab: RankTab) => {
    if (!RANK_TABS.find(k => k.key === tab)?.own) openV1(STATS_PAGE);
  };

  if (!member) return null;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('clubRanking')} onBack={back} />
      <RankTabs tab="ranking" onChoose={choose} />
      {!page ? (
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
      ) : page.state === 'empty' ? (
        <View style={{ paddingTop: 8 }}>
          <Tile><T kind="muted">{t('rankingEmpty')}</T></Tile>
        </View>
      ) : (
        <>
          {page.updated ? <UpdatedLine text={page.updated} /> : null}
          {page.mine ? <MineBand mine={page.mine} /> : null}
          <ScrollView contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
            <RankTable page={page} onMore={() => setLimit(n => n + RANK_PAGE)} />
          </ScrollView>
        </>
      )}
    </View>
  );
}
