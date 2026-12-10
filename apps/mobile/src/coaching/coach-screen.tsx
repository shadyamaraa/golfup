// 16b · A coach's own page, under the Club tab with the bottom bar: who the
// coach is, where they teach and what a lesson costs; what they say of
// themselves; their programs; and their times still to come, day by day —
// each time a cell that leads to the step that books it, and one that
// cannot be taken on grey. The design canvas does not draw this page: it is
// put together in the coaching page's language (coach-parts.tsx).
//
// It is V1's page (src/coaching-page.js, renderCoach) by the rules both
// follow (@ubgolf/core/lesson-booking). Nothing is written here: the
// coach's record, their member's record, their times and their programs
// are only read, and only while the page is looked at. Pressing a time
// opens the step that books it (book-screen.tsx), and a program's row the
// program's own page (16c: program-screen.tsx); a coach's own desk is still
// V1's page, opened over the app.
import { memo, useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSession } from '../data/use-session';
import { openV1 } from '../data/web';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { ClockIcon } from '../ui/icons';
import { Button, DotLine, T, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { coachState, type CoachState, type DayRow } from './coach-model';
import { Cells, DayBlock, PersonHead, TimeCell } from './coach-parts';
import { COACHING_PAGES, COACHING_ROUTES } from './coaching-model';
import { ProgramLine } from './coaching-parts';
import { useCoachReads } from './use-coach';

// Under this width three cells in a row have no room for «Захиалагдсан»: a
// row holds two (the design is 390 wide).
const NARROW_UNDER = 350;
const WANTS = { coach: true, programs: true } as const;
const READING: CoachState = { state: 'reading' };

/** A day's title and its times. `onPick` is left out on the coach's own page: nobody books a lesson with themselves. */
const DayTimes = memo(function DayTimes({ row, per, onPick }: { row: DayRow; per: number; onPick?: (slotId: string) => void }) {
  return (
    <View style={s.day}>
      <DayBlock title={row.title}>
        <Cells per={per}>
          {row.times.map(cell => (
            <TimeCell key={cell.id} cell={cell} taken={!cell.free} off={!cell.free || !onPick} onPress={onPick ? () => onPick(cell.id) : undefined} />
          ))}
        </Cells>
      </DayBlock>
    </View>
  );
});

export default function CoachScreen() {
  const params = useLocalSearchParams<{ id: string }>();
  const coachId = typeof params.id === 'string' ? params.id : '';
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const lang = getLang();
  const per = useWindowDimensions().width < NARROW_UNDER ? 2 : 3;

  const { read, failed, again, run, ahead, now } = useCoachReads({ memberId, coachId }, WANTS);
  const shown = useMemo(
    () => (ahead === null ? READING : coachState(read, coachId, { memberId, now, lang, t })),
    [ahead, read, coachId, memberId, now, lang],
  );
  // An address that names no coach is told so at once: nothing is asked about it.
  const state = failed && shown.state !== 'none' ? null : shown;
  const slow = useSlow(state?.state === 'reading', run);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club/coaching'));
  const book = useCallback((slotId: string) => router.push(COACHING_ROUTES.book(coachId, slotId)), [router, coachId]);
  const own = state?.state === 'page' && state.page.own;
  const renderDay = useCallback(
    ({ item }: { item: DayRow }) => <DayTimes row={item} per={per} onPick={own ? undefined : book} />,
    [per, own, book],
  );

  if (!member) return null;
  const web = t('opensInBrowser');

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('coTitle')} onBack={back} />
      {state?.state !== 'page' ? (
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {!state ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : state.state === 'none' ? <T kind="muted">{t('coNotCoach')}</T>
              : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : (
        <FlatList
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}
          data={state.page.days}
          keyExtractor={row => row.day}
          renderItem={renderDay}
          ListHeaderComponent={(
            <View style={{ gap: 8 }}>
              <Tile>
                <PersonHead big initials={state.page.initials} name={state.page.name} said={state.page.said}>
                  {state.page.place ? <Text style={s.place} numberOfLines={2}>{state.page.place}</Text> : null}
                  <DotLine line={state.page.prices} style={s.prices} quiet />
                </PersonHead>
              </Tile>

              {state.page.bio ? (
                <Tile title={t('coBio')} style={{ gap: 8 }}>
                  <T>{state.page.bio}</T>
                </Tile>
              ) : null}

              {state.page.own ? (
                <Tile style={{ paddingVertical: 4, gap: 0 }}>
                  <NavRow
                    first icon={<ClockIcon size={20} color={color.navy} />} title={t('coMyDesk')} sub={t('coMyDeskSub')}
                    label={`${t('coMyDesk')}, ${t('coMyDeskSub')}, ${web}`}
                    onPress={() => openV1(COACHING_PAGES.desk)}
                  />
                </Tile>
              ) : null}

              {state.page.programs.length > 0 ? (
                <Tile title={t('cpPrograms')} style={{ paddingBottom: 0, gap: 8 }}>
                  <View>
                    {state.page.programs.map(row => (
                      <ProgramLine key={row.key} row={row} onPress={() => router.push(COACHING_ROUTES.program(row.coachId, row.id))} />
                    ))}
                  </View>
                </Tile>
              ) : null}

              {/* The head of the times: one block with the days under it, drawn across the list's rows. */}
              <View style={s.timesHead}>
                <Text style={s.title} accessibilityRole="header">{t('coFreeTimes')}</Text>
              </View>
            </View>
          )}
          ListFooterComponent={(
            <View style={s.timesFoot}>
              {state.page.days.length === 0 ? <T kind="muted">{t('coNoFree')}</T> : null}
              <T kind="small">{t('coPayNote')}</T>
            </View>
          )}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  place: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  prices: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  title: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  timesHead: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  day: { backgroundColor: color.tile, paddingHorizontal: 16, paddingBottom: 14 },
  timesFoot: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line, paddingHorizontal: 16, paddingBottom: 14, gap: 8 },
});
