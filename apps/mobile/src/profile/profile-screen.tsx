// 19 · Профайл ба гандикап — the member's own page, under the Account tab
// with the bottom bar. Blocks, in order (screen decisions): the member's
// card; for a member who is shown GHIN® — the Handicap Index® card, the
// Course Handicap™ from each tee, the scores the index is worked out from,
// and the index over the last year; and the six figures of their time in
// the club. A member who is not shown GHIN® has the card and the figures:
// the app works out no handicap of its own (docs/handicap-terms.md).
//
// What is shown is V1's profile (src/app.js: renderProfile) by the rules
// both follow, laid out as the design draws it; where the page parts from
// V1 is listed in profile-model.ts and in the README. The pencil opens
// V1's form for the member's own details, until the app has its own (20).
//
// Nothing here is written. The records are read from the database; where
// what the server keeps of GHIN® is a day old or not there, the server is
// asked to read GHIN® again (src/profile/use-profile.ts).
import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ACCOUNT_PAGES } from '../account/account-model';
import { useSession } from '../data/use-session';
import { openV1Form } from '../data/web';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color } from '../theme/tokens';
import { EditIcon } from '../ui/icons';
import { IconButton } from '../ui/kit';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { profilePage } from './profile-model';
import { CourseBlock, HistoryBlock, IndexCard, MemberCard, PlainBlock, ScoresBlock, StatsBlock } from './profile-parts';
import { useProfile } from './use-profile';

export default function ProfileScreen() {
  const router = useRouter();
  const { member } = useSession();
  const { viewer, ghin, games, follows, followers, slow, again } = useProfile(member);
  // The scores unfolded: all of them, and not the first eight.
  const [open, setOpen] = useState(false);
  // The moment the page was opened: a member is «since» the year of a day that has been.
  const [now] = useState(() => Date.now());
  const lang = getLang();

  // The words are the language's: when it changes every screen is drawn anew (the root layout), this one with it.
  const page = useMemo(
    () => profilePage({ viewer, ghin, games, follows, followers, now, t, open }),
    [viewer, ghin, games, follows, followers, now, open],
  );

  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  // V1's form, over the app. Where the phone tells when it was closed, everything is read again then; where it does
  // not, the page reads again when the app comes back in front (use-profile.ts).
  const edit = () => { openV1Form(ACCOUNT_PAGES.settings).then((closed) => { if (closed) again(); }, () => {}); };

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar
        title={t('profileHandicap')} onBack={back}
        aside={<IconButton label={t('pfEdit')} accessibilityHint={t('opensInBrowser')} onPress={edit}><EditIcon color={color.white} /></IconButton>}
      />
      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        <MemberCard card={page.card} />
        {page.ghin === null ? null : page.ghin.state === 'reading' ? (
          <PlainBlock title={page.ghin.title} words={t(slow ? 'slowNetwork' : 'loading')} />
        ) : page.ghin.state === 'failed' ? (
          <PlainBlock title={page.ghin.title} words={page.ghin.words} failed onAgain={again} />
        ) : (
          <>
            <IndexCard tile={page.ghin.index} onAgain={again} />
            {page.ghin.courses ? <CourseBlock tile={page.ghin.courses} /> : null}
            <ScoresBlock tile={page.ghin.scores} onMore={() => setOpen(on => !on)} onAgain={again} />
            {page.ghin.history ? <HistoryBlock tile={page.ghin.history} lang={lang} /> : null}
          </>
        )}
        <StatsBlock title={page.stats.title} cells={page.stats.cells} />
      </ScrollView>
    </View>
  );
}
