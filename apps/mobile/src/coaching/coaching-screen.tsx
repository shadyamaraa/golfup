// 16 · Дасгалжуулагч — coaching as a member meets it, under the Club tab
// with the bottom bar. Blocks, top to bottom (design canvas, 16): for a
// member who is a coach, the way to their own desk; «Миний хичээлүүд», the
// lessons to come, each with what can be done about it; «Миний бүртгүүлсэн
// сургалт», the programs the member asked to join; «Сургалтууд», the
// programs on offer; «Дасгалжуулагчид», the coaches, the one with the
// soonest open time first.
//
// It is V1's page (src/coaching-page.js, renderHome) by the rules both
// follow (@ubgolf/core/member-coaching). Three things are changed from
// here, each for real: a lesson cancelled — asked about first; the time
// opens again and the coach is sent a notice — a request to move a lesson
// taken back, and a lesson whose time the coach withdrew taken off the list.
// A coach's row opens that coach's own page, with the times to book, and
// «Цаг солих» the step that moves the lesson (16b: coach-screen.tsx,
// move-screen.tsx); a program's row opens the program's own page (16c:
// program-screen.tsx). A coach's desk is still V1's page, opened over the
// app (coaching-model.ts: COACHING_PAGES).
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MainButton, SideButton, Trouble } from '../create/parts';
import { cancel, drop, takeBack } from '../data/coaching-changes';
import { useSession } from '../data/use-session';
import { openDialler, openV1 } from '../data/web';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color } from '../theme/tokens';
import { ClockIcon } from '../ui/icons';
import { Button, T, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { Dialog, Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { COACHING_PAGES, COACHING_ROUTES, cancelAskText, cancelNotice, troubleOf, type Act, type LessonRow } from './coaching-model';
import { CoachLine, LessonCard, ProgramLine } from './coaching-parts';
import { takeLessonBooked } from './lesson-booked';
import { useCoaching } from './use-coaching';

export default function CoachingScreen() {
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const lang = getLang();

  // The change on its way from this page, if one is: which, and of which lesson.
  const [busy, setBusy] = useState<{ act: Act; key: string } | null>(null);
  // Each change is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slowChange = useSlow(busy !== null, run);
  // Why the last one was not made, said under the lesson it was asked of.
  const [trouble, setTrouble] = useState<{ key: string; text: string } | null>(null);
  // The lesson a cancel is being asked about.
  const [asking, setAsking] = useState<string | null>(null);
  // A lesson was cancelled: said until the next change, or until the page is left.
  const [cancelled, setCancelled] = useState(false);
  const changing = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useFocusEffect(useCallback(() => () => setCancelled(false), []));
  // Back from a lesson just booked (book-screen.tsx): the page begins at its top, where the member's lessons are.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useFocusEffect(useCallback(() => { if (takeLessonBooked()) scroll.current?.scrollTo({ y: 0, animated: false }); }, []));

  const { page, failed, slow, again, ahead } = useCoaching(memberId, busy !== null);

  // The question is about a lesson that can be cancelled as the page stands now: when it no longer can, the question goes.
  const askRow = asking !== null ? page?.lessons.find(l => l.key === asking && !l.gone && l.mayCancel) ?? null : null;
  if (asking !== null && !askRow) setAsking(null);

  const change = async (act: Act, row: LessonRow) => {
    if (changing.current || !member || ahead === null) return;
    changing.current = true;
    setTrouble(null);
    setCancelled(false);
    setRun(r => r + 1);
    setBusy({ act, key: row.key });
    try {
      // The moment by the database's clock: the twelve hours before a lesson are counted on it.
      const now = Date.now() + ahead;
      const out = act === 'cancel'
        ? await cancel({ lesson: row.lesson, memberId: member.id, notice: cancelNotice(member, row.lesson, now, lang, t), now })
        : act === 'unask' ? await takeBack({ lesson: row.lesson, memberId: member.id })
          : await drop({ lesson: row.lesson, memberId: member.id });
      if (!alive.current) return;
      if (!out.ok) setTrouble({ key: row.key, text: troubleOf(act, out.why, t) });
      else if (act === 'cancel') setCancelled(true);
    } catch {
      // Nothing here is known to fail this way; if it does, the change is said not to have been made.
      if (alive.current) setTrouble({ key: row.key, text: troubleOf(act, 'refused', t) });
    } finally {
      changing.current = false;
      if (alive.current) setBusy(null);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club'));
  const closeAsk = () => setAsking(null);
  const web = t('opensInBrowser');
  // What a lesson's buttons do, each handed the lesson it was pressed on.
  // Only a lesson whose time stands is offered the move, and that one names its coach and its time.
  const move = (row: LessonRow) => {
    const { coachId, slotId } = row.lesson;
    if (coachId && slotId) router.push(COACHING_ROUTES.move(coachId, slotId));
  };
  const unask = (row: LessonRow) => { change('unask', row); };
  const ask = (row: LessonRow) => { setTrouble(null); setAsking(row.key); };
  const remove = (row: LessonRow) => { change('drop', row); };
  // A number the phone has nothing to call with stays on the line, to be read.
  const call = (row: LessonRow) => { if (row.phone) openDialler(row.phone).catch(() => {}); };

  if (!member) return null;

  // A change that was refused of a lesson the page no longer lists is said at the top.
  const stray = trouble && page && !page.lessons.some(l => l.key === trouble.key) ? trouble.text : null;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('coTitle')} onBack={back} />
      {!page ? (
        <View style={{ paddingTop: 8 }}>
          <Tile>
            {failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : (
        <ScrollView ref={scroll} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
          {cancelled ? (
            <Tile><T kind="muted" accessibilityRole="alert" accessibilityLiveRegion="polite">{t('coLessonCancelled')}</T></Tile>
          ) : null}
          {stray ? <Tile><Trouble text={stray} /></Tile> : null}

          {page.desk ? (
            <Tile style={{ paddingVertical: 4, gap: 0 }}>
              <NavRow
                first icon={<ClockIcon size={20} color={color.navy} />} title={t('coMyDesk')} sub={t('coMyDeskSub')}
                label={`${t('coMyDesk')}, ${t('coMyDeskSub')}, ${web}`}
                onPress={() => openV1(COACHING_PAGES.desk)}
              />
            </Tile>
          ) : null}

          {page.lessons.length > 0 ? (
            <Tile title={t('coMyLessons')} style={{ gap: 10 }}>
              {page.lessons.map((row, i) => (
                <LessonCard
                  key={row.key} row={row} first={i === 0}
                  busy={busy?.key === row.key ? busy.act : null} off={busy !== null}
                  slow={slowChange && busy?.key === row.key}
                  trouble={trouble?.key === row.key ? trouble.text : null}
                  onMove={move} onUnask={unask} onCancel={ask} onDrop={remove} onCall={call}
                />
              ))}
            </Tile>
          ) : null}

          {page.joined.length > 0 ? (
            <Tile title={t('cpMyPrograms')} style={{ paddingBottom: 0, gap: 8 }}>
              <View>
                {page.joined.map(row => (
                  <ProgramLine key={row.key} row={row} onPress={() => router.push(COACHING_ROUTES.program(row.coachId, row.id))} />
                ))}
              </View>
            </Tile>
          ) : null}

          {page.programs.length > 0 ? (
            <Tile title={t('cpPrograms')} style={{ paddingBottom: 0, gap: 8 }}>
              <View>
                {page.programs.map(row => (
                  <ProgramLine key={row.key} row={row} onPress={() => router.push(COACHING_ROUTES.program(row.coachId, row.id))} />
                ))}
              </View>
            </Tile>
          ) : null}

          {page.coaches.length > 0 ? (
            <Tile title={t('coCoaches')} style={{ paddingBottom: 0, gap: 8 }}>
              <View>
                {page.coaches.map(row => (
                  <CoachLine key={row.id} row={row} onPress={() => router.push(COACHING_ROUTES.coach(row.id))} />
                ))}
              </View>
            </Tile>
          ) : (
            <Tile title={t('coCoaches')}><T kind="muted">{t('coNoCoaches')}</T></Tile>
          )}
        </ScrollView>
      )}

      <Overlay onClose={closeAsk}>
        {askRow ? (
          <Dialog title={t('coCancelConfirm')} text={cancelAskText(askRow, t)} onClose={closeAsk}>
            <MainButton label={t('coCancelYes')} onPress={() => { closeAsk(); change('cancel', askRow); }} />
            <SideButton wide label={t('notNow')} onPress={closeAsk} />
          </Dialog>
        ) : null}
      </Overlay>
    </View>
  );
}
