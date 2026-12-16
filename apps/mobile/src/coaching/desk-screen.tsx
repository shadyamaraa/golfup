// 16d · Миний хуваарь — a coach's own desk, under the Club tab with the
// bottom bar. Blocks, top to bottom: how many lessons are to come and how
// many requests wait, with the way to the step that opens times; «Миний
// цагууд», the coach's times still to come, day by day — a time nobody has
// booked with the ✕ that takes it back; a lesson with who booked it, what
// they wrote, their number, «Цуцлах» and, on yellow, a request to move it
// with «Зөвшөөрөх» and «Татгалзах»; «Миний сургалтууд», the coach's
// programs with who asked to join each; and «Миний танилцуулга», what the
// members read of the coach, with the way to the form that changes it. The
// design canvas does not draw the desk: it is put together from the
// coaching pages' own pieces (desk-parts.tsx).
//
// It is V1's desk (src/coaching-page.js, renderDesk, and
// src/coaching-program-page.js) by the rules both follow
// (@ubgolf/core/coach-desk). Seven things are changed from here, each for
// real the moment it is pressed: a time taken back, and a program shown or
// hidden — neither asked about first, as in V1; a lesson cancelled, a
// program removed and a request to join taken off — each asked about
// first, for none of them comes back; and a request to move a lesson
// granted or turned down. The member whose lesson, request or program it
// was is sent a notice. Opening times is a step of its own
// (open-times-screen.tsx), and the coach's own words a form of its own
// (own-words-screen.tsx); adding a program and changing one are still V1's
// form, opened over the app (coaching-model.ts: COACHING_PAGES).
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { MainButton, SideButton, Trouble } from '../create/parts';
import { cancel, decline, drop, grant, remove, show, withdraw } from '../data/desk-changes';
import { useSession } from '../data/use-session';
import { openDialler, openV1 } from '../data/web';
import { TopBar } from '../food/food-parts';
import { getLang, t } from '../i18n';
import { color, font } from '../theme/tokens';
import { EditIcon, PlusIcon } from '../ui/icons';
import { Button, DotLine, T, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { Dialog, Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { DayBlock } from './coach-parts';
import { COACHING_PAGES, COACHING_ROUTES } from './coaching-model';
import {
  DESK_KEYS, answerNotice, cancelledNotice, deskTrouble, doneLine, lessonOn, programNotice, programOn, questionOf, standsOn,
  type AskedRow, type Asking, type DayRow, type DeskAct, type DeskWhy, type LessonRow, type OpenRow, type ProgramBlock,
} from './desk-model';
import { takeDeskNews } from './desk-news';
import { LessonLine, OpenLine, ProgramCard, type Busy, type Told } from './desk-parts';
import { useDesk } from './use-desk';

/** What a change answers with: made, or why not. */
type Out = { ok: true } | { ok: false; why: DeskWhy };

/** A day's title, and its times under it. */
function DayTimes({ row, busy, slow, trouble, onWithdraw, onCancel, onGrant, onDecline, onCall }: {
  row: DayRow; busy: Busy; slow: boolean; trouble: Told;
  onWithdraw: (row: OpenRow) => void; onCancel: (row: LessonRow) => void; onGrant: (row: LessonRow) => void;
  onDecline: (row: LessonRow) => void; onCall: (phone: string) => void;
}) {
  const off = busy !== null;
  return (
    <View style={s.day}>
      <DayBlock title={row.title}>
        <View>
          {row.times.map((time, i) => {
            const key = DESK_KEYS.time(time.id);
            const mine = busy?.key === key;
            const told = trouble?.key === key ? trouble.text : null;
            return time.kind === 'open' ? (
              <OpenLine key={time.id} row={time} first={i === 0} busy={mine} off={off} slow={slow && mine} trouble={told} onWithdraw={onWithdraw} />
            ) : (
              <LessonLine
                key={time.id} row={time} first={i === 0} busy={mine ? busy.act : null} off={off} slow={slow && mine} trouble={told}
                onCancel={onCancel} onGrant={onGrant} onDecline={onDecline} onCall={onCall}
              />
            );
          })}
        </View>
      </DayBlock>
    </View>
  );
}

export default function DeskScreen() {
  const { member } = useSession();
  const memberId = member?.id || '';
  const router = useRouter();
  const lang = getLang();

  // The change on its way from the desk, if one is: which, and of which row.
  const [busy, setBusy] = useState<Busy>(null);
  // Each change is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slowChange = useSlow(busy !== null, run);
  // Why the last one was not made, said under the row it was asked of.
  const [trouble, setTrouble] = useState<Told>(null);
  // What a question is being asked about, before a change that cannot be taken back.
  const [asking, setAsking] = useState<Asking | null>(null);
  // What the last change came to: said at the top until the next change, or until the desk is left.
  const [done, setDone] = useState<string | null>(null);
  const changing = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // Back from the step that opened times (open-times-screen.tsx): the desk
  // says what the press came to, and begins at its top, where that is said.
  const list = useRef<FlatList<DayRow>>(null);
  useFocusEffect(useCallback(() => {
    const news = takeDeskNews();
    if (news) {
      setTrouble(null);
      setDone(news);
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }
    return () => setDone(null);
  }, []));

  const { page, none, failed, slow, again, ahead, read } = useDesk(memberId, busy !== null);

  // The question is about a row as the desk stands now: when there is no longer anything to ask about, the question goes.
  const question = asking !== null && page ? questionOf(page, asking, t) : null;
  if (asking !== null && !question) setAsking(null);

  const change = async (act: DeskAct, key: string, send: (now: number) => Promise<Out>) => {
    if (changing.current || !member || ahead === null) return;
    changing.current = true;
    setTrouble(null);
    setDone(null);
    setRun(r => r + 1);
    setBusy({ act, key });
    try {
      // The moment by the database's clock: what is still to come is told by it.
      const out = await send(Date.now() + ahead);
      if (!alive.current) return;
      if (out.ok) setDone(doneLine(act, t));
      else setTrouble({ key, text: deskTrouble(act, out.why, t) });
    } catch {
      // Nothing here is known to fail this way; if it does, the change is said not to have been made.
      if (alive.current) setTrouble({ key, text: deskTrouble(act, 'refused', t) });
    } finally {
      changing.current = false;
      if (alive.current) setBusy(null);
    }
  };

  // Every change is checked against the six places as the desk reads them
  // at the press, and against the row as it was pressed on (`shown`): a
  // lesson that has become another member's, or a request that now asks for
  // another moment, is left alone and said to have changed.
  const own = { coach: read.coach, coachId: memberId };
  const times = { slots: read.slots, bookings: read.bookings, changes: read.changes };
  const programs = { programs: read.programs, enrollments: read.enrollments };

  const takeBack = (row: OpenRow) => {
    change('withdraw', DESK_KEYS.time(row.id), now => withdraw({ ...own, now, slots: read.slots, bookings: read.bookings, slotId: row.id }));
  };
  const cancelLesson = (row: LessonRow) => {
    if (!member) return;
    change('cancel', DESK_KEYS.time(row.id), now => cancel({
      ...own, ...times, now, slotId: row.id, shown: row.shown, notice: cancelledNotice(member, row, now, lang, t),
    }));
  };
  const answer = (row: LessonRow, granted: boolean) => {
    const { ask } = row;
    if (!member || !ask) return;
    const sent = (now: number) => ({
      ...own, ...times, now, slotId: row.id, shown: ask.shown, notice: answerNotice(member, row, granted, now, lang, t),
    });
    change(granted ? 'grant' : 'decline', DESK_KEYS.time(row.id), now => (granted ? grant(sent(now)) : decline(sent(now))));
  };
  const showOrHide = (block: ProgramBlock) => {
    change(block.active ? 'hide' : 'show', DESK_KEYS.program(block.id), now => show({
      ...own, now, programs: read.programs, programId: block.id, show: !block.active,
    }));
  };
  const removeProgram = (block: ProgramBlock) => {
    change('remove', DESK_KEYS.program(block.id), now => remove({
      ...own, ...programs, now, programId: block.id, notice: programNotice('removed', block.title, t),
    }));
  };
  const dropAsked = (block: ProgramBlock, playerId: string) => {
    change('drop', DESK_KEYS.asked(block.id, playerId), now => drop({
      ...own, ...programs, now, programId: block.id, playerId, notice: programNotice('dropped', block.title, t),
    }));
  };

  const ask = (about: Asking) => { setTrouble(null); setAsking(about); };
  const closeAsk = () => setAsking(null);
  /** «Yes» to the question: the change is made of the row as the desk has it now. */
  const agree = () => {
    if (!asking || !page) return;
    closeAsk();
    if (asking.kind === 'cancel') {
      const row = lessonOn(page, asking.slotId);
      if (row) cancelLesson(row);
      return;
    }
    const block = programOn(page, asking.programId);
    if (!block) return;
    if (asking.kind === 'remove') removeProgram(block); else dropAsked(block, asking.playerId);
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club/coaching'));
  // A number the phone has nothing to call with stays on the line, to be read.
  const call = (phone: string) => { openDialler(phone).catch(() => {}); };

  if (!member) return null;

  // A change that was refused of a row the desk no longer has is said at the top.
  const stray = trouble && !(page && standsOn(page, trouble.key)) ? trouble.text : null;
  const web = t('opensInBrowser');

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('coMyDesk')} onBack={back} />
      {!page ? (
        <View style={{ gap: 8, paddingTop: 8 }}>
          {stray ? <Tile><Trouble text={stray} /></Tile> : null}
          <Tile>
            {failed ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : none ? <T kind="muted">{t('coNotCoachMe')}</T>
              : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : (
        <FlatList
          ref={list}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}
          data={page.days}
          keyExtractor={row => row.day}
          renderItem={({ item }) => (
            <DayTimes
              row={item} busy={busy} slow={slowChange} trouble={trouble}
              onWithdraw={takeBack}
              onCancel={row => ask({ kind: 'cancel', slotId: row.id, playerId: row.shown.playerId })}
              onGrant={row => answer(row, true)} onDecline={row => answer(row, false)} onCall={call}
            />
          )}
          ListHeaderComponent={(
            <View style={{ gap: 8 }}>
              {done ? <Tile><T kind="muted" accessibilityRole="alert" accessibilityLiveRegion="polite">{done}</T></Tile> : null}
              {stray ? <Tile><Trouble text={stray} /></Tile> : null}

              <Tile style={{ paddingBottom: 4, gap: 8 }}>
                <DotLine line={page.summary} style={s.summary} />
                <View>
                  <NavRow
                    icon={<PlusIcon size={20} color={color.navy} />} title={t('coOpenTimes')} sub={t('coOpenTimesSub')}
                    onPress={() => router.push(COACHING_ROUTES.openTimes)}
                  />
                </View>
              </Tile>

              {/* The head of the times: one block with the days under it, drawn across the list's rows. */}
              <View style={s.timesHead}>
                <Text style={s.title} accessibilityRole="header">{t('coSchedule')}</Text>
              </View>
            </View>
          )}
          ListFooterComponent={(
            <View style={{ gap: 8 }}>
              <View style={[s.timesFoot, page.days.length === 0 && s.timesNone]}>
                {page.days.length === 0 ? <T kind="muted">{t('coNoSlotsYet')}</T> : null}
              </View>

              <Tile title={t('cpMine')} style={{ paddingBottom: 4, gap: 8 }}>
                <View>
                  <NavRow
                    first icon={<PlusIcon size={20} color={color.navy} />} title={t('cpAddNew')} sub={t('cpEditSub')}
                    label={`${t('cpAddNew')}, ${t('cpEditSub')}, ${web}`}
                    onPress={() => openV1(COACHING_PAGES.add)}
                  />
                  {page.programs.map(block => (
                    <ProgramCard
                      key={block.id} block={block} busy={busy} slow={slowChange} trouble={trouble}
                      onOpen={b => router.push(COACHING_ROUTES.program(memberId, b.id))}
                      onEdit={b => openV1(COACHING_PAGES.edit(b.id))}
                      onShow={showOrHide}
                      onRemove={b => ask({ kind: 'remove', programId: b.id })}
                      onDrop={(b, row: AskedRow) => ask({ kind: 'drop', programId: b.id, playerId: row.playerId })}
                      onCall={call}
                    />
                  ))}
                </View>
                {page.programs.length === 0 ? <T kind="muted" style={{ paddingBottom: 10 }}>{t('cpNone')}</T> : null}
              </Tile>

              <Tile title={t('coProfile')} style={{ paddingBottom: 4, gap: 8 }}>
                {page.profile.bio ? <T>{page.profile.bio}</T> : <T kind="muted">{t('coProfileEmpty')}</T>}
                {page.profile.place ? <Text style={s.place}>{page.profile.place}</Text> : null}
                {page.profile.prices ? <DotLine line={page.profile.prices} style={s.prices} /> : <T kind="muted">{t('coPriceUnset')}</T>}
                <View>
                  <NavRow
                    icon={<EditIcon size={20} color={color.navy} />} title={t('cpEdit')} sub={t('coProfileSub')}
                    onPress={() => router.push(COACHING_ROUTES.words)}
                  />
                </View>
              </Tile>
            </View>
          )}
        />
      )}

      <Overlay onClose={closeAsk}>
        {question ? (
          <Dialog title={question.title} text={question.text} onClose={closeAsk}>
            <MainButton label={question.yes} onPress={agree} />
            <SideButton wide label={t('notNow')} onPress={closeAsk} />
          </Dialog>
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  summary: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  title: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  timesHead: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 },
  day: { backgroundColor: color.tile, paddingHorizontal: 16, paddingBottom: 14 },
  timesFoot: { backgroundColor: color.tile, borderBottomWidth: 1, borderBottomColor: color.line, paddingHorizontal: 16 },
  timesNone: { paddingBottom: 14 },
  place: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  prices: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
});
