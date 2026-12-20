// 04b · Нэгдэх ба төлбөр — the step before joining a game that has a tee
// time booked at the club. Blocks, top to bottom (design canvas, 04b): the
// game in three lines with who is in it; on yellow, what one seat costs as
// the club says it now, and what joining does to the booking; how the seat is
// paid; and, held at the bottom edge, «Болих» and «Нэгдэх». The screen stands
// over the tabs, with no bottom bar.
//
// It is V1's payment step (src/app.js, renderJoinPay). A seat is paid at the
// clubhouse: paying it by QPay is switched off in V1 too, so the canvas's
// QPay block — the bank buttons, the QR code — is not drawn until it is
// switched on.
//
// Pressing «Нэгдэх» is real. The member takes a seat in the game (or the end
// of its waiting list), the others in it are told, and with a seat the club's
// booking is given the game's players, this member among them — by the rules
// V1's page follows (@ubgolf/core/game-join). Nothing is written before that
// press; the price is only read.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Choice, Choices, MainButton, SideButton, Trouble } from '../../create/parts';
import { loadSeatPrice, type SeatPrice } from '../../data/booking';
import { onGame, type Game } from '../../data/games';
import { loadMembers, type PublicMember } from '../../data/members';
import { join } from '../../data/roster';
import { useSession } from '../../data/use-session';
import { getLang, t } from '../../i18n';
import { briefDay } from '../../i18n/dates';
import { money } from '../../i18n/money';
import { memberIdsOf } from '../../play/game-model';
import { feeOf, joinPage, refusalText, type JoinPage } from '../../play/join-model';
import { color, font } from '../../theme/tokens';
import { BackIcon } from '../../ui/icons';
import { Button, IconButton, Initials, T, Tag, Tile } from '../../ui/kit';
import { useSlow } from '../../ui/use-slow';
import { Skeleton } from '../../ui/skeleton';

// Under this width the longest button's words are set a size smaller and the
// summary's last line may take a second line (the design is 390 wide).
const NARROW_UNDER = 350;

export default function JoinScreen() {
  const params = useLocalSearchParams<{ id: string; from?: string }>();
  const gameId = String(params.id || '');
  // Opened from the game's own page, that page is underneath.
  const fromGame = params.from === 'game';
  const { member } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // On the narrowest phones «Хүлээлгийн жагсаалтад орох» in capitals does not
  // fit its button, nor the organiser's name the summary's last line.
  const narrow = useWindowDimensions().width < NARROW_UNDER;
  // undefined: still being read; null: no such game.
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [members, setMembers] = useState<Record<string, PublicMember>>({});
  // What the club answered about the booking named in `of`.
  const [price, setPrice] = useState<{ of: string; value: SeatPrice | null | 'failed' } | null>(null);
  // When the step last looked at the clock: the roster closes an hour after the tee time.
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [pressed, setPressed] = useState<JoinPage | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  // Each press of «Нэгдэх» is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy, run);
  const sending = useRef(false);
  const alive = useRef(true);
  const left = useRef(false);
  const memberId = member?.id;
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  useEffect(() => onGame(gameId, setGame), [gameId]);

  const idsKey = useMemo(() => (game ? memberIdsOf(game, memberId).join(',') : ''), [game, memberId]);
  useEffect(() => {
    if (!idsKey) return;
    let on = true;
    loadMembers(idsKey.split(',')).then((m) => { if (on) setMembers(m); });
    return () => { on = false; };
  }, [idsKey]);

  const live = useMemo(() => (game && member ? joinPage(game, { viewer: member, members, now, t }) : null), [game, member, members, now]);
  // What is drawn. A join on its way keeps the step as it stood when «Нэгдэх»
  // was pressed: by the time it is answered the game has the member in it,
  // and a step drawn from that would have nothing left to ask.
  const page = busy && pressed ? pressed : live;

  // The price is asked of the club once per booking, only where it is shown, and only read.
  const bookingId = game && page?.booked && page.state === 'open' ? String(game.bookingId) : null;
  useEffect(() => {
    if (!bookingId) return;
    let on = true;
    loadSeatPrice(bookingId).then(
      (value) => { if (on) setPrice({ of: bookingId, value }); },
      () => { if (on) setPrice({ of: bookingId, value: 'failed' }); },
    );
    return () => { on = false; };
  }, [bookingId]);
  const fee = feeOf(price && price.of === bookingId ? price.value : undefined);

  const gamePath = { pathname: '/play/[id]', params: { id: gameId } } as const;
  /** Out of the step, to wherever it was opened from. */
  const close = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back(); else router.replace(gamePath);
  };
  /** Out of the step and onto the game's page, in the «Тоглох» tab with the list under it. */
  const toGame = () => {
    if (left.current) return;
    left.current = true;
    if (!router.canGoBack()) { router.replace(gamePath); return; }
    router.back();
    if (!fromGame) router.push(gamePath, { withAnchor: true });
  };

  // A member who is in the game already has nothing to be asked here — they
  // joined on another phone, or came back to this address. While this
  // screen's own join is on its way, its answer is what is waited for.
  const joined = live?.state === 'joined';
  useEffect(() => {
    if (joined && !sending.current) toGame();
  });

  const back = () => {
    // A join on its way is made whatever the member does next. Once it is
    // slow they may leave the step — which the button then calls closing it,
    // not «Болих»: nothing is taken back.
    if (busy && !slow) return;
    close();
  };
  // The phone's own back button does what the header's arrow does.
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  });

  const submit = async () => {
    if (sending.current || !member || !game || !live) return;
    sending.current = true;
    let done = false;
    setTrouble(null);
    setRun(r => r + 1);
    setPressed(live);
    setBusy(true);
    try {
      // How the seat is paid is kept with the member's place, as V1 keeps it.
      const out = await join({ me: member, game, paymentMethod: live.booked ? 'clubhouse' : null });
      if (!alive.current) return;
      // In the game — now, or as it turns out already: its page says the rest
      // (the place on the waiting list, a booking the club could not be told of).
      if (out.ok || out.why === 'in') { done = true; toGame(); return; }
      // Closed while the step stood open: the step says so itself, once it has looked at the clock again.
      if (out.why === 'locked') setNow(Date.now());
      else setTrouble(refusalText(out, t));
    } catch {
      // The database or the member's other games could not be read: nothing was written.
      if (alive.current) setTrouble(t('svErrNetwork'));
    } finally {
      if (!done) {
        sending.current = false;
        if (alive.current) setBusy(false);
      }
    }
  };

  if (!member) return null;

  const header = (title: string) => (
    <View style={[s.header, { paddingTop: insets.top }]}>
      <View style={s.bar}>
        <IconButton label={t('back')} onPress={back} accessibilityState={{ disabled: busy && !slow }}>
          <BackIcon color={color.white} />
        </IconButton>
        <Text style={s.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      </View>
    </View>
  );

  if (!game || !page) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        {header(t('join'))}
        <View style={{ paddingTop: 8 }}>
          {game === undefined ? <Skeleton page /> : (
            <Tile>
              <T kind="muted">{t('gameNotFound')}</T>
              {game === null && <Button kind="outline" label={t('toGamesList')} onPress={() => router.replace('/play')} />}
            </Tile>
          )}
        </View>
      </View>
    );
  }

  const lang = getLang();
  const open = page.state === 'open';
  const waits = page.to === 'waiting';

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      {/* A swipe from the edge leaves the step only where the arrow would. */}
      <Stack.Screen options={{ gestureEnabled: !busy }} />
      {header(page.booked ? t('joinPayTitle') : t('join'))}

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 }}>
        <View style={s.summary}>
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text style={s.when} numberOfLines={1}>{[briefDay(page.date, lang), page.time].filter(Boolean).join(' · ')}</Text>
            <Text style={s.place} numberOfLines={1}>{page.place}</Text>
            <Text style={s.facts} numberOfLines={narrow ? 2 : 1}>{page.facts}</Text>
          </View>
          <View style={s.who}>
            {waits && <Tag label={t('full')} />}
            <View style={s.whoRow}>
              <View style={{ flexDirection: 'row', gap: 3 }}>
                {page.squares.map(p => <Initials key={p.id} text={p.initials} size={24} />)}
              </View>
              <Text style={s.count}>{page.seats}</Text>
            </View>
          </View>
        </View>

        {page.state === 'locked' && <Tile><T kind="muted">{t('rosterClosed')}</T></Tile>}

        {open && page.booked && (
          <View style={s.fee}>
            {fee.state === 'seat' ? (
              <>
                <View style={s.feeRow}>
                  <Text style={s.tileTitle} accessibilityRole="header">{t('yourGreenFee')}</Text>
                  <Text style={s.feeBig}>{money(fee.unit)}</Text>
                </View>
                {fee.memberUnit !== null && (
                  <View style={s.memberRow}>
                    <Text style={s.memberLabel}>{t('bookMemberSeat')}</Text>
                    <Text style={s.memberFee}>{money(fee.memberUnit)}</Text>
                  </View>
                )}
              </>
            ) : fee.state === 'total' ? (
              <View style={s.feeRow}>
                <Text style={s.tileTitle} accessibilityRole="header">{t('orderTotal')}</Text>
                <Text style={s.feeBig}>{money(fee.total)}</Text>
              </View>
            ) : (
              <>
                <View style={s.feeRow}>
                  <Text style={s.tileTitle} accessibilityRole="header">{t('yourGreenFee')}</Text>
                  {fee.state === 'asking' && <ActivityIndicator color={color.muted} />}
                </View>
                <Text style={s.feeState} accessibilityLiveRegion="polite">{t(fee.state === 'asking' ? 'feeAsking' : 'feeUnknown')}</Text>
              </>
            )}
            <Text style={s.note}>
              {[t(waits ? 'joinWaitsForSeat' : 'joinAddsToBooking'), fee.state === 'total' ? null : t('eachPaysOwnFee')].filter(Boolean).join(' ')}
            </Text>
          </View>
        )}

        {open && page.booked && (
          // A seat is paid at the clubhouse until paying it by QPay is switched on.
          <Tile title={t('payment')} style={{ gap: 10 }}>
            <Choices label={t('payment')}>
              <Choice words label={t('payClubhouse')} on />
              <Choice words label={t('payQpay')} note={t('payComingSoon')} on={false} disabled />
            </Choices>
          </Tile>
        )}
      </ScrollView>

      <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
        {trouble ? <Trouble text={trouble} /> : null}
        {/* A join that was sent is made, however long it takes: leaving the step then is not taking it back. */}
        {slow ? <Text style={s.slow} accessibilityLiveRegion="polite">{`${t('slowNetwork')} ${t('joinStillSent')}`}</Text> : null}
        {!open ? (
          <SideButton wide quiet label={t('close')} onPress={close} />
        ) : waits ? (
          // «Хүлээлгийн жагсаалтад орох» needs the whole width; the way out goes under it.
          <View style={{ gap: 8 }}>
            <MainButton label={busy ? t('joining') : t('joinWaitlist')} onPress={submit} busy={busy} tight={narrow} />
            <SideButton wide quiet label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />
          </View>
        ) : (
          <View style={s.buttons}>
            <SideButton quiet label={t(busy ? 'close' : 'notNow')} onPress={back} disabled={busy && !slow} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <MainButton label={busy ? t('joining') : t('join')} onPress={submit} busy={busy} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy },
  bar: { height: 56, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4 },
  title: { flex: 1, minWidth: 0, fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 0.4, color: color.white, textTransform: 'uppercase' },
  summary: { backgroundColor: color.tile, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line, paddingHorizontal: 16, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  when: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  place: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  facts: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  who: { alignItems: 'flex-end', gap: 8 },
  whoRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontFamily: font.textSemi, fontSize: 12, color: color.muted, fontVariant: ['tabular-nums'] },
  fee: { backgroundColor: color.ask, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.askLine, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 6 },
  feeRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  feeBig: { fontFamily: font.display, fontSize: 28, lineHeight: 32, color: color.ink, fontVariant: ['tabular-nums'] },
  memberRow: { minHeight: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  memberLabel: { fontFamily: font.text, fontSize: 13, lineHeight: 18, color: color.muted },
  memberFee: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  feeState: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },
  note: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  bottom: { backgroundColor: color.tile, borderTopWidth: 1, borderTopColor: color.line, paddingHorizontal: 16, paddingTop: 10, gap: 8 },
  buttons: { flexDirection: 'row', gap: 8 },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
