// 16c · A program's own page, under the Club tab with the bottom bar. Blocks,
// top to bottom: for a member who has asked to join, what they asked for,
// the coach's number and the way to take the request back; the poster, the
// program's name, for whom it is and whose it is — a row that leads to the
// coach; what the program says of itself; its prices, and under them
// «Бүртгүүлэх»; and for its own coach the ways to change it — and, at the
// top, what a change just made in the form came to. The design canvas does
// not draw this page: it is put together in the coaching page's language
// (program-parts.tsx).
//
// It is V1's page (src/coaching-program-page.js, renderProgramPage) by the
// rules both follow (@ubgolf/core/program-joining). The program, its
// coach's record, the member's own request and the program on their own
// list are read live, only while the page is looked at; the poster is read
// once and by itself, and the coach's number only once a request stands.
//
// One thing is changed from here, for real: «Бүртгэлээ цуцлах» — asked
// about first — takes the member's request away, and the program off their
// own list, where V1 writes them; then the coach is sent a notice.
// «Бүртгүүлэх» writes nothing: it opens the step that asks
// (join-program-screen.tsx). For its own coach a row leads to their desk
// (16d: desk-screen.tsx), and another to the form the program is changed
// with (program-form-screen.tsx): saved there, the form closes and this
// page says so once (desk-news.ts).
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { seesAdmin } from '../account/account-model';
import { LinkWord, MainButton, SideButton, Trouble } from '../create/parts';
import { leave } from '../data/coaching-changes';
import { useSession } from '../data/use-session';
import { openDialler } from '../data/web';
import { TopBar } from '../food/food-parts';
import { t } from '../i18n';
import { color, font, space, touch } from '../theme/tokens';
import { ClockIcon, EditIcon } from '../ui/icons';
import { Button, T, Tag, Tile } from '../ui/kit';
import { NavRow } from '../ui/rows';
import { Dialog, Overlay } from '../ui/sheet';
import { UNDER_BAR } from '../ui/tab-bar-model';
import { useSlow } from '../ui/use-slow';
import { COACHING_ROUTES } from './coaching-model';
import { takeDeskNews } from './desk-news';
import { takeProgramJoined } from './program-joined';
import { POSTER_WIDEST, leaveAskText, leaveNotice, leaveTrouble, programState, type ProgramView } from './program-model';
import { CoachLink, Poster, PosterView, PriceLine } from './program-parts';
import { useProgramReads } from './use-program';

const WANTS = { entry: true, poster: true, phone: true } as const;

export default function ProgramScreen() {
  const params = useLocalSearchParams<{ coach: string; id: string }>();
  const coachId = typeof params.coach === 'string' ? params.coach : '';
  const programId = typeof params.id === 'string' ? params.id : '';
  const { member } = useSession();
  const memberId = member?.id || '';
  const admin = seesAdmin(member);
  const router = useRouter();
  // The poster is as wide as a tile's words are, and no wider than V1 draws it.
  const posterWidth = Math.min(useWindowDimensions().width - 2 * space.padX, POSTER_WIDEST);

  // The request is being taken back.
  const [busy, setBusy] = useState(false);
  // The page as it stood at the press: what is drawn while that is on its way.
  const [pressed, setPressed] = useState<ProgramView | null>(null);
  // Each press is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slowChange = useSlow(busy, run);
  // Why the request was not taken back.
  const [trouble, setTrouble] = useState<string | null>(null);
  // Taking the request back is being asked about.
  const [asking, setAsking] = useState(false);
  // The request was taken back: said until the page is left.
  const [left, setLeft] = useState(false);
  // The poster that is looked at over the whole phone.
  const [open, setOpen] = useState<string | null>(null);
  const changing = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  // The program was saved in its form a moment ago: what that came to, said until the page is left.
  const [saved, setSaved] = useState<string | null>(null);
  // What a press came to is said until the page is left: on the next visit the page speaks for itself.
  useFocusEffect(useCallback(() => () => { setLeft(false); setTrouble(null); setSaved(null); }, []));
  // Back from a request just made (join-program-screen.tsx), or from the form the program was saved in
  // (program-form-screen.tsx): the page begins at its top, where that is said.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useFocusEffect(useCallback(() => {
    const news = takeDeskNews();
    if (news) setSaved(news);
    if (takeProgramJoined() || news) scroll.current?.scrollTo({ y: 0, animated: false });
  }, []));

  const { read, failed, again, run: readRun } = useProgramReads({ memberId, coachId, programId }, WANTS);
  const shown = useMemo(
    () => programState(read, { coachId, programId }, { memberId, admin, t }),
    [read, coachId, programId, memberId, admin],
  );
  // An address that names no program is told so at once: nothing is asked about it.
  const state = failed && shown.state !== 'none' ? null : shown;
  const slow = useSlow(state?.state === 'reading', readRun);
  const live = state?.state === 'page' ? state.page : null;
  // A request on its way back keeps the page as it stood at the press. The
  // database's client shows the request as gone the moment the change is
  // sent, and brings it back if the database refuses it: drawn from that,
  // the page would offer «Бүртгүүлэх» for a moment.
  const page = busy && pressed ? pressed : live;

  // The question is about a request that stands as the page is now: when none does, the question goes.
  if (asking && !live?.asked) setAsking(false);
  // The poster looked at is the one the page has now: when that is another, or none, it closes.
  const viewing = open !== null && page?.picture?.whole === open ? open : null;
  if (open !== null && !viewing) setOpen(null);

  const withdraw = async () => {
    if (changing.current || !member || !live?.asked) return;
    changing.current = true;
    setTrouble(null);
    setLeft(false);
    setRun(r => r + 1);
    setPressed(live);
    setBusy(true);
    try {
      const out = await leave({
        request: read.request, entry: read.entry, coachId, programId, memberId: member.id, notice: leaveNotice(member, live.title, t),
      });
      if (!alive.current) return;
      if (out.ok) setLeft(true);
      else setTrouble(leaveTrouble(out.why, t));
    } catch {
      // Nothing here is known to fail this way; if it does, the request is said not to have been taken back.
      if (alive.current) setTrouble(leaveTrouble('refused', t));
    } finally {
      changing.current = false;
      if (alive.current) setBusy(false);
    }
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace('/club/coaching'));
  const closeAsk = () => setAsking(false);
  const closeOver = () => { setAsking(false); setOpen(null); };
  const ask = () => { setTrouble(null); setAsking(true); };
  // A number the phone has nothing to call with stays on the line, to be read.
  const call = (number: string) => { openDialler(number).catch(() => {}); };

  if (!member) return null;
  const phone = page?.asked?.phone;
  // A press that was turned down because the request was gone already — the coach took it off the list a moment
  // before — is not told as a failure: the request no longer stands, which is what the member asked for. Either
  // way it is said only while none stands: one made since, on another phone of the member's, speaks for itself.
  const gone = (left || trouble !== null) && !busy && read.request === null ? (
    <Tile><T kind="muted" accessibilityRole="alert" accessibilityLiveRegion="polite">{t('cpLeft')}</T></Tile>
  ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <TopBar title={t('cpTitle')} onBack={back} />
      {!page ? (
        <View style={{ paddingTop: 8, gap: 8 }}>
          {gone}
          <Tile>
            {!state ? (
              <>
                <T kind="muted" accessibilityRole="alert">{t('coFailed')}</T>
                <Button kind="outline" label={t('tryAgain')} onPress={again} />
              </>
            ) : state.state === 'none' ? <T kind="muted">{t('cpNotFound')}</T>
              : <T kind="muted">{t(slow ? 'slowNetwork' : 'loading')}</T>}
          </Tile>
        </View>
      ) : (
        <ScrollView ref={scroll} style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
          {gone}
          {saved && page.own ? <Tile><T kind="muted" accessibilityRole="alert" accessibilityLiveRegion="polite">{saved}</T></Tile> : null}

          {page.asked ? (
            <Tile style={{ gap: 8 }}>
              <View style={{ gap: 2 }}>
                <Text style={s.asked}>{page.asked.line}</Text>
                <T kind="muted">{t('cpCoachWillCall')}</T>
              </View>
              {/* The coach's number has a line to itself from the start: the button under it does not move when the number comes. */}
              {phone === undefined ? <View style={s.callRoom} /> : phone ? (
                <View style={s.call}><LinkWord label={t('coCall', { n: phone })} size={13} onPress={() => call(phone)} /></View>
              ) : null}
              <Button kind="outline" label={t(busy ? 'cpLeaving' : 'cpLeave')} busy={busy} onPress={ask} />
              {trouble ? <Trouble text={trouble} /> : null}
              {slowChange ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
            </Tile>
          ) : null}

          <Tile style={{ gap: 12 }}>
            {page.picture ? <Poster picture={page.picture} width={posterWidth} onOpen={setOpen} /> : null}
            <View style={{ gap: 8 }}>
              <Text style={s.title} accessibilityRole="header" accessibilityLabel={page.said}>{page.title}</Text>
              {page.level || page.hidden ? (
                // Said with the title.
                <View style={s.tags} aria-hidden>
                  {page.level ? <Tag label={page.level} /> : null}
                  {page.hidden ? <Tag label={t('cpHidden')} tone="outline" /> : null}
                </View>
              ) : null}
            </View>
            <CoachLink
              initials={page.initials} name={page.coach}
              onPress={page.coachPage ? () => router.push(COACHING_ROUTES.coach(coachId)) : undefined}
            />
          </Tile>

          {page.summary ? (
            <Tile title={t('coBio')} style={{ gap: 8 }}>
              <T>{page.summary}</T>
            </Tile>
          ) : null}

          <Tile title={t('cpPrices')} style={{ gap: 8 }}>
            {page.prices.length > 0 ? (
              <View>{page.prices.map((row, i) => <PriceLine key={row.key} row={row} first={i === 0} />)}</View>
            ) : null}
            {page.askCoach ? <T kind="muted">{t('coPriceAsk')}</T> : null}
            {page.people ? <T kind="muted">{page.people}</T> : null}
            <T kind="small">{t('coPayNote')}</T>
            {page.mayAsk ? (
              <View style={{ paddingTop: 4 }}>
                <MainButton label={t('cpJoin')} onPress={() => router.push(COACHING_ROUTES.join(coachId, programId))} />
              </View>
            ) : null}
          </Tile>

          {page.own ? (
            <Tile style={{ paddingBottom: 4, gap: 8 }}>
              <T kind="muted">{t('cpOwn')}</T>
              <View>
                <NavRow
                  icon={<EditIcon size={20} color={color.navyInk} />} title={t('cpEdit')} sub={t('cpEditSub')}
                  onPress={() => router.push(COACHING_ROUTES.editProgram(programId))}
                />
                <NavRow
                  icon={<ClockIcon size={20} color={color.navyInk} />} title={t('coMyDesk')} sub={t('coMyDeskSub')}
                  onPress={() => router.push(COACHING_ROUTES.desk)}
                />
              </View>
            </Tile>
          ) : null}
        </ScrollView>
      )}

      <Overlay onClose={closeOver}>
        {asking && live?.asked ? (
          <Dialog title={t('cpLeaveConfirm')} text={leaveAskText(live.asked.what, t)} onClose={closeAsk}>
            <MainButton label={t('cpLeave')} onPress={() => { closeAsk(); withdraw(); }} />
            <SideButton wide label={t('notNow')} onPress={closeAsk} />
          </Dialog>
        ) : viewing ? (
          <PosterView uri={viewing} label={`${t('cpPoster')}: ${page?.title ?? ''}`} onClose={() => setOpen(null)} />
        ) : null}
      </Overlay>
    </View>
  );
}

const s = StyleSheet.create({
  asked: { fontFamily: font.textSemi, fontSize: 15, lineHeight: 21, color: color.ink, fontVariant: ['tabular-nums'] },
  // The link's own 44 px to press begin at the line's left edge, as its words do.
  call: { alignSelf: 'flex-start', marginLeft: -8 },
  callRoom: { height: touch },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  title: { fontFamily: font.textBold, fontSize: 18, lineHeight: 24, color: color.ink },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
