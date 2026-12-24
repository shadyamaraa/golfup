// 04 · Тоглолтын хуудас — one game. Blocks, in order (screen decisions): the
// navy header (day, tee time, course, format, organiser; share and edit);
// what waits on the member (a place on the waiting list, their green fee, a
// tee-time booking the club has not been told a change of); the organiser's
// booking code; joining; the flights, the member's own opened; the waiting
// list; the weather at tee time, one line that opens into the hours of the
// round; the organiser's notes; the invitations (the organiser's own list);
// the scorecard and the food order; leaving.
//
// The page is read live and follows V1's rules for what a member may do
// (src/play/game-model.ts). Following a player is done here, and a
// stroke-play flight's scores are entered on the app's own screen (09).
//
// Joining and leaving are done here too, and they are real: the roster is
// changed, the others in the game are told, and a tee-time booking is given
// the game's players (src/data/roster.ts). A game with no tee time booked is
// joined at one press, as on V1's page; one with a booking goes through the
// step that shows what the seat costs (04b, /join/[id]). Leaving asks first.
// What the page shows afterwards is the game itself, read live — nothing is
// drawn ahead of the database.
//
// The money of a tee-time booking — the member's own green fee, and for the
// organiser the booking's total — is what the club last said, kept on the
// game. While the page is looked at the club is asked again, and its answer
// is written on the game for every player's page (src/play/
// use-booking-money.ts): that is how a seat taken in the app gets its price.
//
// The organiser's hand on the players is here as well, and as real: a
// member put into a flight («Нэмэх»), a player taken out (the row's «⋯»),
// members invited («Урих»). The rules are @ubgolf/core/game-manage, bound to
// the database in src/data/roster.ts; each is chosen or asked in a panel
// first. Once the game is written the organiser goes on to the next player:
// the club is told behind that, and the page says so while it is.
//
// The pencil opens the game in the wizard's three steps, to be edited or
// deleted (/edit-game/[id]). «Хоол захиалах» opens the restaurant's menu
// with this game named as the one the food is for (14, /menu), for a game at
// the restaurant's course only. «Оноо
// оруулах» opens a flight's score entry (09), in every format.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addableMembers, invitableToGame } from '@ubgolf/core/game-manage';
import { WEATHER_SOURCE } from '@ubgolf/core/weather';
import { MainButton, SideButton, Trouble } from '../../../create/parts';
import { PlayersSheet } from '../../../create/sheets';
import { courseFeeLine } from '../../../create/wizard-model';
import { BUILTIN_CIRCLES, loadCircles, type Circle } from '../../../data/circles';
import { onGame, type Game, type Player } from '../../../data/games';
import { addFlightVerdict } from '@ubgolf/core/flight-booking';
import { follow, loadMembers, onFollowers, onFollows, unfollow, type PublicMember } from '../../../data/members';
import { addToFlight, bookFlight, flightsOfGame, invite, join, leave, moveInGame, removeFromGame, resendPlayers } from '../../../data/roster';
import type { TeeSlot } from '../../../data/booking';
import { BookFlightSheet } from '../../../play/book-flight-sheet';
import { useSession } from '../../../data/use-session';
import { getForecast, type Forecast } from '../../../data/weather';
import { V1_URL, openWeb } from '../../../data/web';
import { getLang, t } from '../../../i18n';
import { dayHeading, dayLine } from '../../../i18n/dates';
import { money } from '../../../i18n/money';
import { RulesShelf } from '../../../play/format-rules';
import { gamePage, memberIdsOf, moveTargets, playerMenu, removal, shareText, type Flight, type PlayerRow } from '../../../play/game-model';
import { foodAtCourse } from '../../../food/food-model';
import { refusalText } from '../../../play/join-model';
import { manageRefusalText, removeAskText, type ManageRefusal } from '../../../play/manage-model';
import { shortName } from '../../../play/names';
import { useBookingMoney } from '../../../play/use-booking-money';
import { wantsWeather, weatherBlock, type WeatherBlock } from '../../../play/weather-model';
import { cardBox, color, font, touch } from '../../../theme/tokens';
import { BackIcon, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, DropIcon, EditIcon, FoodIcon, LockIcon, MoreIcon, PlusIcon, ShareIcon, SkyIcon, StarIcon, WindIcon } from '../../../ui/icons';
import { Button, IconButton, Initials, T, Tag, Tile } from '../../../ui/kit';
import { Dialog, Overlay, Sheet } from '../../../ui/sheet';
import { UNDER_BAR } from '../../../ui/tab-bar-model';
import { useSlow } from '../../../ui/use-slow';
import { Skeleton } from '../../../ui/skeleton';

/** A change to who is in the game, made from this page: the member's own, or the organiser's. */
type Change = 'join' | 'leave' | 'add' | 'remove' | 'invite' | 'move' | 'flights';
/** Where on the page a change was asked for, and so where it is said why it did not happen. */
type Place = 'join' | 'leave' | 'flights' | 'waiting' | 'invite';
/** What is open over the page: a question, a picker, a player's menu. One at a time. */
type Panel =
  | { kind: 'leave'; from: 'seat' | 'waiting' }
  // The flight as the organiser saw it when they pressed: its number, and who sat in it.
  | { kind: 'add'; flight: number; beside: string[]; free: number }
  | { kind: 'invite' }
  | { kind: 'player'; id: string }
  | { kind: 'remove'; id: string }
  // Where a player goes: a flight with a free seat (the owner's word of 2026-12-21).
  | { kind: 'move'; id: string }
  // At the club's own course: a flight on a tee time of its own, for players from the waiting list (2026-12-22).
  | { kind: 'book' };

// The pickers start with nobody chosen.
const NOBODY: string[] = [];

export default function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const gameId = String(id || '');
  const { member } = useSession();
  const router = useRouter();
  const top = useSafeAreaInsets().top;
  // undefined: still being read; null: no such game.
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  const [members, setMembers] = useState<Record<string, PublicMember>>({});
  const [follows, setFollows] = useState<Record<string, boolean>>({});
  const [followers, setFollowers] = useState<Record<string, boolean>>({});
  const [circles, setCircles] = useState<Circle[]>(BUILTIN_CIRCLES);
  const [opened, setOpened] = useState<Record<number, boolean>>({});
  const [forecast, setForecast] = useState<{ of: string; data: Forecast | null } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // The change to who is in the game that is on its way from this page, if one is.
  const [busy, setBusy] = useState<Change | null>(null);
  // What an organiser's change on its way is about: where it was asked for, the flight it adds to, the player it removes.
  const [busyOn, setBusyOn] = useState<{ at: Place; flight?: number; id?: string } | null>(null);
  // Each such change is a run: a wait of its own, slow or not.
  const [run, setRun] = useState(0);
  const slow = useSlow(busy !== null, run);
  // The organiser's changes that are written, and whose list of players is still on its way to the club.
  const [telling, setTelling] = useState(0);
  // Why the last one did not happen, said where it was asked for.
  const [trouble, setTrouble] = useState<{ at: Place; text: string } | null>(null);
  // What is open over the page. A question remembers what stood to be given up when it was asked.
  const [panel, setPanel] = useState<Panel | null>(null);
  // The club being sent the game's players once more.
  const [resending, setResending] = useState(false);
  const [resendTrouble, setResendTrouble] = useState<string | null>(null);
  const changing = useRef(false);
  const sending = useRef(false);
  const alive = useRef(true);
  const memberId = member?.id;

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => onGame(gameId, setGame), [gameId]);
  useEffect(() => (memberId ? onFollows(memberId, setFollows) : undefined), [memberId]);
  useEffect(() => (memberId ? onFollowers(memberId, setFollowers) : undefined), [memberId]);
  useEffect(() => { loadCircles().then(setCircles); }, []);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60_000); return () => clearInterval(timer); }, []);
  // The club is asked what the tee-time booking costs and who has paid, and
  // its answer is kept on the game — which is where the page reads it from.
  const { ask: moneyAsk, readAt: moneyReadAt } = useBookingMoney(game, member);

  // The names on the page: only the members this game mentions are read, and
  // read again when who they are changes — not on every score entered.
  const idsKey = useMemo(() => (game ? memberIdsOf(game, memberId).join(',') : ''), [game, memberId]);
  useEffect(() => {
    if (!idsKey) return;
    let alive = true;
    loadMembers(idsKey.split(',')).then((m) => { if (alive) setMembers(m); });
    return () => { alive = false; };
  }, [idsKey]);

  // The forecast: asked for once per course and tee time, and only for a game
  // that can have one (not yet teed off, within the forecast's reach).
  const place = game?.location;
  const wxKey = game && wantsWeather(game, now) ? `${place || ''}|${game.date}|${game.time}` : null;
  useEffect(() => {
    if (!wxKey) return;
    let alive = true;
    getForecast(place).then((data) => { if (alive) setForecast({ of: wxKey, data }); });
    return () => { alive = false; };
  }, [wxKey, place]);

  const lang = getLang();
  const weather = useMemo(
    () => (game && forecast && forecast.of === wxKey ? weatherBlock(game, forecast.data, { now, t, lang }) : null),
    [game, forecast, wxKey, now, lang],
  );
  const page = useMemo(
    () => (game && member ? gamePage(game, { viewer: member, members, follows, followers, circles, now, money: moneyAsk, moneyReadAt, t }) : null),
    [game, member, members, follows, followers, circles, now, moneyAsk, moneyReadAt],
  );
  const words = { today: t('today'), tomorrow: t('tomorrow') };
  // Opened from the list or from the home screen, the list is underneath; opened by its address alone, it is put there.
  const back = () => (router.canGoBack() ? router.back() : router.replace('/play'));
  // Who the organiser's pickers offer, of the members they read: the game as it stands decides, so a member who joins meanwhile drops out of the list.
  const addable = useCallback((list: PublicMember[]) => addableMembers(list, game, memberId || '') as PublicMember[], [game, memberId]);
  const invitable = useCallback((list: PublicMember[]) => invitableToGame(list, game, memberId || '') as PublicMember[], [game, memberId]);

  if (!game || !page || !member) {
    return (
      <View style={{ flex: 1, backgroundColor: color.ground }}>
        <View style={[s.header, { paddingTop: top }]}>
          <View style={s.bar}>
            <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          </View>
        </View>
        <View style={{ paddingTop: 8 }}>
          {game === undefined ? <Skeleton page /> : (
            <Tile>
              <T kind="muted">{t('gameNotFound')}</T>
              {game === null && <Button kind="outline" label={t('toGamesList')} onPress={back} />}
            </Tile>
          )}
        </View>
      </View>
    );
  }

  const share = () => Share.share({ message: shareText(game, dayHeading(game.date, new Date(now), words, lang), V1_URL, t) }).catch(() => {});
  const toggleFollow = (p: PlayerRow) => {
    if (!member) return;
    (p.following ? unfollow(member.id, p.id) : follow(member.id, p.id)).catch(() => {});
  };
  // A flight is open when the member opened it; left alone, their own flight is, and a game's only flight.
  const isOpen = (f: Flight) => opened[f.n] ?? (f.mine || page.flights.length === 1);

  // Joining and leaving, for real. One at a time; the button that asked says
  // so until the answer comes — the club's too, when a tee time is booked.
  // What became of the roster is not taken from the answer: the page reads
  // the game live, and shows it as the database has it.
  const change = async (what: 'join' | 'leave') => {
    if (changing.current || !member) return;
    changing.current = true;
    setTrouble(null);
    setRun(r => r + 1);
    setBusy(what);
    try {
      const out = what === 'join' ? await join({ me: member, game }) : await leave({ me: member, game });
      if (!alive.current || out.ok) return;
      const text = refusalText(out, t);
      if (text) setTrouble({ at: what, text });
      // The page looks at the clock once a minute; a refusal on the clock is shown now.
      if (out.why === 'locked') setNow(Date.now());
    } catch {
      // The database could not be reached, or the member's other games could not be read: nothing was written.
      if (alive.current) setTrouble({ at: what, text: t('svErrNetwork') });
    } finally {
      changing.current = false;
      if (alive.current) setBusy(null);
    }
  };
  const pressJoin = () => {
    if (!page.join) return;
    if (page.join.step === 'pay') router.push({ pathname: '/join/[id]', params: { id: game.id, from: 'game' } });
    else change('join');
  };
  // The organiser's own changes: a member added to a flight, a player
  // removed, members invited. One at a time, as joining is — but only until
  // the game is written (`saved`). The club is told after that, in its own
  // time, and the organiser goes on to the next player meanwhile; `telling`
  // counts the lists still on their way.
  const manage = async (
    what: 'add' | 'remove' | 'invite' | 'move' | 'flights', at: Place, on: { flight?: number; id?: string } | null, name: string,
    work: (saved: () => void) => Promise<{ ok: true } | ({ ok: false } & ManageRefusal)>,
  ) => {
    if (changing.current || !member) return;
    changing.current = true;
    setTrouble(null);
    setRun(r => r + 1);
    setBusy(what);
    setBusyOn({ at, ...on });
    // Whether this change has let the page go — by then the next one may be on its way, and is not this one's to end.
    let written = false;
    const letGo = () => {
      changing.current = false;
      if (alive.current) { setBusy(null); setBusyOn(null); }
    };
    const saved = () => {
      if (written) return;
      written = true;
      letGo();
      if (alive.current) setTelling(n => n + 1);
    };
    try {
      const out = await work(saved);
      if (!alive.current || out.ok) return;
      // A refusal may name whom it is about (of several added at once, the one who could not be).
      const text = manageRefusalText(what, out, t, (out as { name?: string }).name ?? name);
      if (text) setTrouble({ at, text });
      if (out.why === 'locked' || out.why === 'closed') setNow(() => Date.now());
    } catch {
      // The database could not be reached, or the member's other games could not be read: nothing was written.
      if (alive.current && !written) setTrouble({ at, text: t('svErrNetwork') });
    } finally {
      if (!written) letGo();
      else if (alive.current) setTelling(n => n - 1);
    }
  };
  const closePanel = () => setPanel(null);
  // Members added to the flight that was pressed — several at once (the owner's word of 2026-12-21), one
  // after another, each to the game as the last one left it. Should one not be seated, those before stay,
  // and the refusal names who was not.
  const addChosen = (to: { flight: number; beside: string[] }, people: PublicMember[]) => {
    closePanel();
    if (!people.length || !member) return;
    const name = people.length === 1 ? shortName(people[0]) : t('addN', { n: people.length });
    manage('add', 'flights', { flight: to.flight }, name, async (saved) => {
      let now: Game = game;
      const beside = [...to.beside];
      for (const [i, them] of people.entries()) {
        const out = await addToFlight({ me: member, game: now, member: them, flight: to.flight, beside, onSaved: i === people.length - 1 ? saved : undefined });
        if (!out.ok) return { ...out, name: shortName(them) };
        if (out.game) now = out.game as Game;
        beside.push(them.id);
      }
      return { ok: true };
    });
  };
  const removeAsked = (id: string, ask: { name: string; from: 'seat' | 'waiting' }) => {
    closePanel();
    if (!member) return;
    manage('remove', ask.from === 'seat' ? 'flights' : 'waiting', { id }, ask.name, saved => removeFromGame({ me: member, game, playerId: id, onSaved: saved }));
  };
  // A player put into another flight, or off the waiting list into one with a free seat.
  // With `swapId`, they change places with that player of a full flight.
  const moveChosen = (id: string, name: string, from: number | 'waiting', to: Flight, swapId: string | null = null) => {
    closePanel();
    if (!member) return;
    const beside = to.players.map(p => p.id);
    manage('move', from === 'waiting' ? 'waiting' : 'flights', { id, flight: to.n }, name,
      saved => moveInGame({ me: member, game, playerId: id, flight: to.n, beside, swapId, onSaved: saved }));
  };
  // A flight added to the game, or its empty last one taken away.
  const changeFlightCount = (what: 'add' | 'drop') => {
    if (!member) return;
    manage('flights', 'flights', null, '', () => flightsOfGame({ me: member, game, what }));
  };
  // A flight booked with the club on its own tee time: a REAL booking.
  const bookChosen = (slot: TeeSlot, ids: string[]) => {
    closePanel();
    if (!member) return;
    manage('flights', 'flights', null, '', () => bookFlight({ me: member, game, slot, ids }));
  };
  const inviteChosen = (ids: string[]) => {
    closePanel();
    if (!ids.length || !member) return;
    manage('invite', 'invite', null, '', () => invite({ me: member, game, ids }));
  };
  // The club is sent the players again. Whether it has them now is read from the game's booking log, as the tile is.
  const resend = async () => {
    if (sending.current || !member) return;
    sending.current = true;
    setResendTrouble(null);
    setResending(true);
    try {
      const sent = await resendPlayers({ me: member, game });
      if (alive.current && (sent === 'failed' || sent === 'offline')) setResendTrouble(t(sent === 'offline' ? 'offlineError' : 'syncResendFailed'));
    } catch {
      if (alive.current) setResendTrouble(t('syncResendFailed'));
    } finally {
      sending.current = false;
      if (alive.current) setResending(false);
    }
  };
  // The member's own change keeps its button until it is answered, wherever
  // the roster has them by then: the club is still being told. While an
  // organiser's change is on its way the buttons stay where they are, and
  // wait for it.
  const joinTile = busy === 'join' || (busy !== 'leave' && !!page.join);
  const leaveTile = busy === 'leave' || (busy !== 'join' && !!page.leave);
  // Once the roster has the change, what is still waited for is the club's answer about the tee time.
  const busyLabel = busy !== 'join' && busy !== 'leave' ? ''
    : page.booked && page.joined === (busy === 'join') ? t('tellingClub')
    : t(busy === 'join' ? 'joining' : 'leavingGame');
  // The question is asked of the place the member had when they pressed; if that has changed, it is asked again.
  const leaveAsked = panel?.kind === 'leave' && page.leave?.from === panel.from ? page.leave : null;
  const leaveText = leaveAsked
    ? [
      t(leaveAsked.from === 'waiting' ? 'leaveAskWaiting' : page.booked ? 'leaveAskBooked' : 'leaveAskSeat'),
      leaveAsked.next ? t('leaveAskNext') : null,
    ].filter(Boolean).join(' ')
    : '';
  // The organiser's panels, each for as long as the game still lets it be done.
  const adding = panel?.kind === 'add' && page.manages ? panel : null;
  const inviting = panel?.kind === 'invite' && page.can.invite;
  const menuOf = panel?.kind === 'player' ? playerMenu(page, panel.id) : null;
  const removeOf = panel?.kind === 'remove' ? removal(page, panel.id) : null;
  const moveOf = panel?.kind === 'move' ? moveTargets(page, panel.id) : null;
  const bookVerdict = panel?.kind === 'book' && member ? addFlightVerdict(game, member, now) : null;
  const booking = bookVerdict?.ok ? bookVerdict : null;
  // A panel whose subject is gone — the player left, the game closed, the member's place changed — is closed
  // for good: it does not come back up by itself when they return.
  if (panel && !(leaveAsked || adding || inviting || menuOf || removeOf || moveOf || booking)) setPanel(null);
  // What the organiser's change on its way is doing, said in the shelf it was asked in: the flights, or the waiting list.
  const removingWaiter = (busy === 'remove' || busy === 'move') && busyOn?.at === 'waiting';
  const flightsWait = busy === 'add' ? t('adding')
    : busy === 'move' || busy === 'flights' ? t('moving')
    : busy === 'remove' && !removingWaiter ? t('removing')
    : telling > 0 && page.booked ? t('tellingClub')
    : null;
  const openAdd = (f: Flight) => setPanel({ kind: 'add', flight: f.n, beside: f.players.map(p => p.id), free: f.free });

  return (
    <View style={{ flex: 1, backgroundColor: color.ground }}>
      <View style={[s.header, { paddingTop: top }]}>
        <View style={s.bar}>
          <IconButton label={t('back')} onPress={back}><BackIcon color={color.white} /></IconButton>
          <Text style={s.day} numberOfLines={1}>{dayLine(page.date, new Date(now), words, lang).toUpperCase()}</Text>
          <IconButton label={t('share')} onPress={share}><ShareIcon color={color.white} /></IconButton>
          {page.can.edit && (
            <IconButton label={t('edit')} onPress={() => router.push({ pathname: '/edit-game/[id]', params: { id: game.id } })}>
              <EditIcon color={color.white} />
            </IconButton>
          )}
        </View>
        <View style={s.headBody}>
          <View style={s.headRow}>
            <Text style={s.time}>{page.time}</Text>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={s.place} numberOfLines={2} accessibilityRole="header">{page.location}</Text>
              <Text style={s.headLine} numberOfLines={1}>{page.facts}</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {page.locked && <View accessibilityLabel={t('gamePrivate')}><LockIcon color={color.onNavyMuted} /></View>}
            <Text style={[s.headLine, { flexShrink: 1 }]} numberOfLines={1}>{page.line2}</Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ gap: 8, paddingTop: 8, paddingBottom: 24 + UNDER_BAR }}>
        {page.waitingPos !== null && (
          <Tile tone="ask">
            <T style={s.askText}>
              {[t('waitlistPos', { pos: page.waitingPos }), page.waitingPos > 1 ? t('waitlistAhead', { n: page.waitingPos - 1 }) : null].filter(Boolean).join(' — ')}
            </T>
          </Tile>
        )}

        {courseFeeLine(game.location, t) && (
          // A course the app does not book: what a round costs there, to read only.
          <Tile><T kind="small">{courseFeeLine(game.location, t)}</T></Tile>
        )}

        {page.mySeat && (typeof page.mySeat === 'object' ? (
          <Tile tone={page.mySeat.paid ? 'plain' : 'ask'}>
            <View style={{ gap: 2 }}>
              <Text style={s.tileTitle} accessibilityRole="header">{t('yourGreenFee')}</Text>
              <Text style={s.fee}>{money(page.mySeat.amount)}</Text>
              {page.mySeat.paid
                ? <T kind="small" style={{ fontFamily: font.textSemi }}>{t('bookSeatPaid')}</T>
                : <T kind="small" style={{ fontFamily: font.textSemi, color: color.red }}>{`${t('bookSeatUnpaid')} · ${t('bookPayAtClubhouse')}`}</T>}
            </View>
          </Tile>
        ) : (
          // A seat taken since the club's seats were last read: its price is on its way, or could not be had.
          <Tile tone="ask">
            <View style={{ gap: 2 }}>
              <View style={s.codeRow}>
                <Text style={s.tileTitle} accessibilityRole="header">{t('yourGreenFee')}</Text>
                {page.mySeat === 'asking' && <ActivityIndicator color={color.muted} />}
              </View>
              <Text style={s.feeState} accessibilityLiveRegion="polite">{t(page.mySeat === 'asking' ? 'feeAsking' : 'feeUnknown')}</Text>
            </View>
          </Tile>
        ))}

        {page.syncFailed && (
          <Tile tone="ask">
            <View style={{ gap: 2 }}>
              <Text style={s.tileTitle} accessibilityRole="header">{t('syncFailedTitle')}</Text>
              <T kind="small" style={{ color: color.ink }}>{t('syncFailedText')}</T>
            </View>
            {resendTrouble ? <Trouble text={resendTrouble} /> : null}
            <Button kind="outline" label={t(resending ? 'syncResending' : 'syncResend')} busy={resending} onPress={resend} />
          </Tile>
        )}

        {page.bookingCode && (
          <Tile>
            <View style={s.codeRow}>
              <Text style={s.tileTitle} accessibilityRole="header">{t('bookCode')}</Text>
              <Text style={s.code} selectable>{page.bookingCode}</Text>
            </View>
            {page.bookingCancelled && <Text style={s.feeState}>{t('bookCancelledAtClub')}</Text>}
            {page.bookingMoney && (typeof page.bookingMoney === 'object' ? (
              <View style={{ gap: 2 }}>
                <View style={s.codeRow}>
                  <Text style={s.totalLabel}>{t('orderTotal')}</Text>
                  <Text style={s.total}>{money(page.bookingMoney.total)}</Text>
                </View>
                {page.bookingMoney.detail ? <T kind="small">{page.bookingMoney.detail}</T> : null}
              </View>
            ) : (
              <View style={s.codeRow}>
                <Text style={[s.feeState, { flex: 1 }]} accessibilityLiveRegion="polite">{t(page.bookingMoney === 'asking' ? 'feeAsking' : 'feeUnknown')}</Text>
                {page.bookingMoney === 'asking' && <ActivityIndicator color={color.muted} />}
              </View>
            ))}
          </Tile>
        )}

        {page.notice && <Tile><T kind="muted">{t(page.notice)}</T></Tile>}

        {joinTile && (
          <Tile>
            {trouble?.at === 'join' ? <Trouble text={trouble.text} /> : null}
            <Button
              label={busy === 'join' ? busyLabel : t(page.join?.to === 'waiting' ? 'joinWaitlist' : 'join')}
              busy={busy === 'join'} off={busy !== null} onPress={pressJoin}
            />
            {slow && busy === 'join' ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
          </Tile>
        )}

        <View style={s.shelf}>
          <View style={s.shelfHead}>
            <Text style={s.tileTitle} accessibilityRole="header">{t('flights')}</Text>
            <Text style={s.count}>{`${page.seats} ${t('players')}`}</Text>
          </View>
          {trouble?.at === 'flights' ? <View style={s.shelfNote}><Trouble text={trouble.text} /></View> : null}
          {flightsWait ? <Waiting text={flightsWait} slow={slow && busy !== null} /> : null}
          {page.flights.map(f => (isOpen(f) ? (
            <View key={f.n} style={s.card}>
              <View style={s.cardHead}>
                <Pressable
                  accessibilityRole="button" accessibilityState={{ expanded: true }} accessibilityLabel={t('flightN', { n: f.n })}
                  onPress={() => setOpened(o => ({ ...o, [f.n]: false }))} style={s.cardTitle}
                >
                  <Text style={s.flightName}>{t('flightN', { n: f.n })}</Text>
                  {f.mine && <Tag label={t('yours')} tone="navy" />}
                  <Text style={s.small}>{f.count}</Text>
                  {page.flights.length > 1 && <ChevronUpIcon color={color.muted} />}
                </Pressable>
                {f.canScore && (
                  <ScoreButton
                    onPress={() => router.push({ pathname: '/score/[id]', params: { id: game.id, flight: String(f.n) } })}
                  />
                )}
              </View>
              {f.tee ? <Text style={s.teeLine}>{teeLine(f.tee)}</Text> : null}
              {f.players.map(p => (
                <PlayerLine
                  key={p.id} p={p} onFollow={() => toggleFollow(p)}
                  more={page.manages} moreOff={busy !== null} removing={(busy === 'remove' || busy === 'move') && busyOn?.id === p.id}
                  onMore={() => setPanel({ kind: 'player', id: p.id })}
                />
              ))}
              {Array.from({ length: f.free }, (_, i) => (
                <View key={`free-${i}`} style={s.player}>
                  <View style={s.emptySeat} />
                  <Text style={[s.sub, { flex: 1 }]}>{t('emptySlot')}</Text>
                  {i === 0 && f.canAdd && (
                    <AddButton n={f.n} busy={busy === 'add' && busyOn?.flight === f.n} off={busy !== null} onPress={() => openAdd(f)} />
                  )}
                </View>
              ))}
            </View>
          ) : (
            <View key={f.n} style={s.folded}>
              <Pressable
                accessibilityRole="button" accessibilityState={{ expanded: false }} accessibilityLabel={t('flightN', { n: f.n })}
                onPress={() => setOpened(o => ({ ...o, [f.n]: true }))} style={s.foldedMain}
              >
                <View style={{ width: 74 }}>
                  <Text style={[s.flightName, { fontSize: 15, lineHeight: 18 }]}>{t('flightN', { n: f.n })}</Text>
                  <Text style={s.small}>{f.tee ? `${f.tee.time} · ${f.count}` : f.count}</Text>
                </View>
                <View style={{ flex: 1, flexDirection: 'row', gap: 3 }}>
                  {f.players.map(p => <Initials key={p.id} text={p.initials} size={24} tone={p.you ? 'navy' : 'plain'} />)}
                  {Array.from({ length: f.free }, (_, i) => <View key={`free-${i}`} style={[s.emptySeat, { width: 24, height: 24 }]} />)}
                </View>
              </Pressable>
              {f.canAdd && <AddButton n={f.n} busy={busy === 'add' && busyOn?.flight === f.n} off={busy !== null} onPress={() => openAdd(f)} />}
              <IconButton label={t('flightN', { n: f.n })} onPress={() => setOpened(o => ({ ...o, [f.n]: true }))}>
                <ChevronDownIcon color={color.muted} />
              </IconButton>
            </View>
          )))}
          {/* The organiser's hand on the flights themselves, on a course not booked through the app (the owner's word of 2026-12-21). */}
          {page.flightTools && (page.flightTools.add || page.flightTools.drop) ? (
            <View style={s.flightTools}>
              {page.flightTools.add && (
                <Button
                  kind="outline" label={t('addFlight')} busy={busy === 'flights'} off={busy !== null}
                  onPress={() => changeFlightCount('add')}
                />
              )}
              {page.flightTools.drop && (
                <Button kind="link" label={t('dropFlight')} off={busy !== null} onPress={() => changeFlightCount('drop')} />
              )}
            </View>
          ) : null}
          {/* At the club's own course: another tee time of the day, booked on its own (the owner's word of 2026-12-22). */}
          {page.bookFlight ? (
            <View style={s.flightTools}>
              <Button
                kind="outline" label={t('addFlight')} busy={busy === 'flights'} off={busy !== null}
                onPress={() => setPanel({ kind: 'book' })}
              />
            </View>
          ) : null}
          <View style={{ height: 14 }} />
        </View>

        {page.waiting.length > 0 && (
          <View style={s.shelf}>
            <View style={s.shelfHead}>
              <Text style={s.tileTitle} accessibilityRole="header">{t('waitingList')}</Text>
              <Text style={s.count}>{page.waiting.length}</Text>
            </View>
            {trouble?.at === 'waiting' ? <View style={s.shelfNote}><Trouble text={trouble.text} /></View> : null}
            {removingWaiter ? <Waiting text={t(busy === 'move' ? 'moving' : 'removing')} slow={slow} /> : null}
            {page.waiting.map((p, i) => (
              <View key={p.id} style={s.player}>
                <Text style={[s.count, { width: 16 }]}>{i + 1}</Text>
                <Initials text={p.initials} tone={p.you ? 'navy' : 'plain'} />
                {/* The member's own row: the navy initials and the name alone (the owner's word of 2026-12-20: no «ТА» in a game). */}
                <Text style={[s.name, { flex: 1 }]} numberOfLines={1} accessibilityLabel={p.you ? `${p.name}, ${t('you')}` : undefined}>{p.name}</Text>
                {(p.canRemove || p.canMove) && (
                  <View style={s.rowEnd}>
                    <MoreButton name={p.name} off={busy !== null} turning={(busy === 'remove' || busy === 'move') && busyOn?.id === p.id} onPress={() => setPanel({ kind: 'player', id: p.id })} />
                  </View>
                )}
              </View>
            ))}
            <View style={{ height: 6 }} />
          </View>
        )}

        {weather && <WeatherShelf w={weather} />}

        {page.description && (
          <Tile title={t('description')}><T>{page.description}</T></Tile>
        )}

        {page.rules && <RulesShelf doc={page.rules} />}

        {(page.invites || page.can.invite) && (
          <View style={s.shelf}>
            <View style={[s.shelfHead, { marginBottom: page.invites ? 10 : 14 }]}>
              <Text style={s.tileTitle} accessibilityRole="header">{page.invites ? `${t('invite')} · ${page.invites.length}` : t('invite')}</Text>
              {page.can.invite && (
                <Button
                  kind="outline" label={t(busy === 'invite' ? 'inviting' : 'inviteBtn')}
                  busy={busy === 'invite'} off={busy !== null} onPress={() => setPanel({ kind: 'invite' })}
                />
              )}
            </View>
            {trouble?.at === 'invite' ? <View style={s.shelfNote}><Trouble text={trouble.text} /></View> : null}
            {slow && busy === 'invite' ? <Text style={[s.slow, s.shelfNote]} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
            {page.invites?.map(inv => (
              <View key={inv.id} style={[s.player, { minHeight: 44 }]}>
                <Text style={[s.name, { flex: 1, fontFamily: font.textSemi }]} numberOfLines={1}>{inv.name}</Text>
                <Tag
                  label={t(inv.status === 'joined' ? 'statusJoined' : inv.status === 'waiting' ? 'statusWaiting' : 'statusInvited')}
                  tone={inv.status === 'joined' ? 'navy' : inv.status === 'waiting' ? 'plain' : 'outline'}
                />
              </View>
            ))}
          </View>
        )}

        {(page.scorecard || foodAtCourse(game.location)) && (
          <View style={[s.shelf, { paddingTop: 0 }]}>
            {page.scorecard && (
              <LinkRow
                label={t('scorecard')} first
                onPress={() => router.push({ pathname: '/play/scorecard/[id]', params: { id: game.id } })}
              />
            )}
            {/* Food only for a game at the restaurant's course (the owner's word of 2026-12-20). */}
            {foodAtCourse(game.location) && (
              <LinkRow
                label={t('orderFood')} first={!page.scorecard} icon={<FoodIcon color={color.muted} />}
                onPress={() => router.push({ pathname: '/menu', params: { game: game.id } })}
              />
            )}
          </View>
        )}

        {leaveTile && (
          <Tile>
            {trouble?.at === 'leave' ? <Trouble text={trouble.text} /> : null}
            <Button
              kind="danger"
              label={busy === 'leave' ? busyLabel : t('leaveGame')}
              busy={busy === 'leave'} off={busy !== null}
              onPress={() => { if (page.leave) setPanel({ kind: 'leave', from: page.leave.from }); }}
            />
            {slow && busy === 'leave' ? <Text style={s.slow} accessibilityLiveRegion="polite">{t('slowNetwork')}</Text> : null}
          </Tile>
        )}
      </ScrollView>

      <Overlay onClose={closePanel}>
        {leaveAsked ? (
          <Dialog title={t('leaveAsk')} text={leaveText} onClose={closePanel}>
            <MainButton label={t('leaveYes')} onPress={() => { closePanel(); change('leave'); }} />
            <SideButton wide label={t('notNow')} onPress={closePanel} />
          </Dialog>
        ) : adding ? (
          // One member for the flight that was pressed. Nothing is written until the button under the list is.
          <PlayersSheet
            key="add" one={adding.free <= 1} most={adding.free} must title={t('addToFlight', { n: adding.flight })}
            hint={adding.free > 1 ? t('addHintMany', { n: adding.free }) : t('addHint')} among={addable}
            doneLabel={names => (names.length > 1 ? t('addN', { n: names.length }) : names.length ? `${t('addPlayer')} · ${names[0]}` : t('addPlayer'))}
            memberId={member.id} invitedIds={NOBODY} known={members}
            onDone={(ids, people) => addChosen(adding, ids.map(id => people[id]).filter((p): p is PublicMember => !!p))} onClose={closePanel}
          />
        ) : inviting ? (
          <PlayersSheet
            key="invite" must title={t('inviteMembers')} hint={t('inviteHint')} among={invitable}
            doneLabel={names => (names.length ? t('inviteN', { n: names.length }) : t('inviteBtn'))}
            memberId={member.id} invitedIds={NOBODY} known={members}
            onDone={ids => inviteChosen(ids)} onClose={closePanel}
          />
        ) : menuOf && panel?.kind === 'player' ? (
          // What can be done with a player's row: move them to another flight, take them out.
          <Sheet title={menuOf.name} onClose={closePanel}>
            {menuOf.move && (
              <Pressable
                accessibilityRole="button" onPress={() => setPanel({ kind: 'move', id: panel.id })}
                style={({ pressed }) => [s.menuRow, pressed && { opacity: 0.7 }]}
              >
                <Text style={s.menuPlain}>{t('moveToFlight')}</Text>
              </Pressable>
            )}
            {menuOf.remove && (
              <Pressable
                accessibilityRole="button" onPress={() => setPanel({ kind: 'remove', id: panel.id })}
                style={({ pressed }) => [s.menuRow, pressed && { opacity: 0.7 }]}
              >
                <Text style={s.menuDanger}>{t('removeFromGame')}</Text>
              </Pressable>
            )}
          </Sheet>
        ) : moveOf && panel?.kind === 'move' ? (
          // The other flights: one with a free seat moves them at a press; a full one offers its players to swap with.
          <Sheet title={t('moveWhere', { name: moveOf.name })} onClose={closePanel}>
            {moveOf.to.map(f => (f.free > 0 ? (
              <Pressable
                key={f.n} accessibilityRole="button" onPress={() => moveChosen(panel.id, moveOf.name, moveOf.from, f)}
                style={({ pressed }) => [s.menuRow, { gap: 10 }, pressed && { opacity: 0.7 }]}
              >
                <Text style={[s.menuPlain, { flex: 1 }]}>{t('flightN', { n: f.n })}</Text>
                <Text style={s.small}>{f.count}</Text>
              </Pressable>
            ) : (
              <View key={f.n}>
                <View style={[s.menuRow, { gap: 10 }]}>
                  <Text style={[s.menuPlain, { flex: 1 }]}>{t('flightN', { n: f.n })}</Text>
                  <Text style={s.small}>{f.count}</Text>
                </View>
                {f.players.map(o => (
                  <Pressable
                    key={o.id} accessibilityRole="button" onPress={() => moveChosen(panel.id, moveOf.name, moveOf.from, f, o.id)}
                    style={({ pressed }) => [s.menuRow, { paddingLeft: 16 }, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={s.menuPlain}>{t('swapWith', { name: o.name })}</Text>
                  </Pressable>
                ))}
              </View>
            )))}
          </Sheet>
        ) : booking ? (
          <BookFlightSheet
            game={game} n={booking.index + 1} waiting={booking.waiting as Player[]} most={booking.most}
            names={p => shortName(members[String(p.id || '')], p.name)}
            onDone={bookChosen} onClose={closePanel}
          />
        ) : removeOf && panel?.kind === 'remove' ? (
          <Dialog title={t('removeAsk')} text={removeAskText(removeOf, page.booked, t)} onClose={closePanel}>
            <MainButton label={t('remove')} onPress={() => removeAsked(panel.id, removeOf)} />
            <SideButton wide label={t('notNow')} onPress={closePanel} />
          </Dialog>
        ) : null}
      </Overlay>
    </View>
  );
}

/** A flight's own tee time, and to the organiser its booking's code and what it costs: «09:20 · Код C2 · 760,000₮». */
function teeLine(tee: NonNullable<Flight['tee']>): string {
  return [tee.time, tee.code ? t('flightTeeCode', { code: tee.code }) : null, tee.money ? money(tee.money.total) : null, tee.money?.detail ?? null]
    .filter(Boolean).join(' · ');
}

/**
 * A player in a flight. `more`: the member looking manages the game's
 * players, so each row keeps a place for «⋯» after the star — the scores
 * stand in one column — and has it where the player can be taken out.
 */
function PlayerLine({ p, onFollow, more, moreOff, removing, onMore }: {
  p: PlayerRow; onFollow: () => void; more: boolean; moreOff: boolean; removing: boolean; onMore: () => void;
}) {
  const sub = [p.hcp !== null ? t('hcpN', { n: p.hcp }) : null, p.followsYou ? t('followsYou') : null].filter(Boolean).join(' · ');
  return (
    <View style={s.player}>
      <Initials text={p.initials} tone={p.you ? 'navy' : 'plain'} />
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          {/* The member's own row: the navy initials and the bolder name alone (the owner's word of 2026-12-20: no «ТА» in a game). */}
          <Text style={[s.name, { flexShrink: 1 }, !p.you && { fontFamily: font.textSemi }]} numberOfLines={1} accessibilityLabel={p.you ? `${p.name}, ${t('you')}` : undefined}>{p.name}</Text>
        </View>
        {sub ? <Text style={s.sub} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {p.score && (
        <View style={{ alignItems: 'flex-end' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <Text style={s.score}>{p.score.total}</Text>
            {p.score.toPar !== null && <Text style={s.count}>{p.score.toPar}</Text>}
          </View>
          {!p.score.done && <Text style={s.small}>{t('thruN', { n: p.score.thru })}</Text>}
        </View>
      )}
      <View style={more ? s.rowEnd : undefined}>
        {p.you ? (
          // The member's own row keeps the star's place, so the scores stand in one column.
          <View style={s.starSlot} />
        ) : (
          <IconButton label={`${p.name}: ${t(p.following ? 'stopFollowing' : 'follow')}`} accessibilityState={{ selected: p.following }} onPress={onFollow}>
            <StarIcon color={p.following ? color.navyInk : color.muted} filled={p.following} />
          </IconButton>
        )}
        {more ? (p.canRemove || p.canMove ? <MoreButton name={p.name} off={moreOff} turning={removing} onPress={onMore} /> : <View style={s.starSlot} />) : null}
      </View>
    </View>
  );
}

/** «⋯» on a player's row: what else the organiser can do with it. It turns while that player is being taken out. */
function MoreButton({ name, off, turning, onPress }: { name: string; off: boolean; turning: boolean; onPress: () => void }) {
  if (turning) return <View style={[s.starSlot, s.centred]}><ActivityIndicator color={color.muted} /></View>;
  return (
    <IconButton label={t('playerMore', { name })} disabled={off} accessibilityState={{ disabled: off }} onPress={onPress}>
      <MoreIcon color={off ? color.field : color.muted} />
    </IconButton>
  );
}

/** What is on its way, said in the shelf it was asked in; a screen reader says it as it appears. */
function Waiting({ text, slow }: { text: string; slow: boolean }) {
  return (
    <View style={[s.waitingNote, s.shelfNote]} accessibilityLiveRegion="polite">
      <ActivityIndicator color={color.muted} />
      <Text style={[s.slow, { flex: 1 }]}>{slow ? `${text} ${t('slowNetwork')}` : text}</Text>
    </View>
  );
}

/**
 * The weather at tee time. Folded: the sky, the temperature and the wind, or
 * a warning in the wind's place. Opened: the hour in full, then the hours of
 * the round, and where the forecast comes from.
 */
function WeatherShelf({ w }: { w: WeatherBlock }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={[s.shelf, { paddingTop: 0 }]}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={`${t('weatherLabel')}: ${w.temp}, ${w.sky}, ${w.line}`}
        onPress={() => setOpen(o => !o)} style={s.wxRow}
      >
        <Text style={[s.tileTitle, { flex: 1 }]} numberOfLines={1}>{t('weatherLabel')}</Text>
        <SkyIcon name={w.icon} size={26} color={color.muted} />
        <Text style={s.wxTemp}>{w.temp}</Text>
        <Text style={[s.wxLine, w.alert && s.wxAlert]} numberOfLines={1}>{w.line}</Text>
        {open ? <ChevronUpIcon color={color.muted} /> : <ChevronDownIcon color={color.muted} />}
      </Pressable>
      {open && (
        <View style={s.wxFold}>
          <View style={{ gap: 2 }}>
            <Text style={s.wxTitle} numberOfLines={1}>{w.title}</Text>
            <Text style={s.sub} numberOfLines={1}>{w.sub}</Text>
          </View>
          <View style={s.wxFacts}>
            <View style={s.wxFact}><WindIcon color={color.muted} /><Text style={s.wxFactText}>{w.wind}</Text></View>
            {w.rain && <View style={s.wxFact}><DropIcon color={color.muted} /><Text style={s.wxFactText}>{w.rain}</Text></View>}
          </View>
          {w.warnings.length > 0 && (
            <View style={s.wxWarnings}>
              {w.warnings.map(warning => <Tag key={warning} label={warning} tone="warn" />)}
            </View>
          )}
          <View style={s.wxHours}>
            {w.hours.map(h => (
              <View key={h.time} accessible accessibilityLabel={`${h.time}: ${h.temp}, ${h.wind}`} style={[s.wxHour, h.tee && { backgroundColor: color.navy }]}>
                <Text style={[s.wxHourSmall, h.tee && { color: color.onNavyMuted }]}>{h.time}</Text>
                <Text style={[s.wxHourTemp, h.tee && { color: color.white }]}>{h.temp}</Text>
                <Text style={[s.wxHourSmall, h.tee && { color: color.onNavyMuted }]}>{h.wind}</Text>
              </View>
            ))}
          </View>
          <Pressable accessibilityRole="link" hitSlop={6} onPress={() => { openWeb(WEATHER_SOURCE.url).catch(() => {}); }} style={s.wxSource}>
            <Text style={s.wxSourceText}>{t('wxSource', { name: WEATHER_SOURCE.name })}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function ScoreButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.scoreBtn, pressed && { opacity: 0.7 }]}>
      <Text style={s.scoreBtnText}>{t('mpEnterScore')}</Text>
    </Pressable>
  );
}

/**
 * «Нэмэх» on a flight with a free seat. `busy`: a member is being added to
 * this flight; `off`: some other change is on its way, and this waits for it.
 */
function AddButton({ n, busy, off, onPress }: { n: number; busy: boolean; off: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={t('addToFlight', { n })} accessibilityState={{ disabled: off, busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.addBtn, off && !busy && { opacity: 0.5 }, pressed && { opacity: 0.7 }]}
    >
      {busy ? <ActivityIndicator size="small" color={color.ink} /> : <PlusIcon size={16} color={color.ink} />}
      <Text style={s.addBtnText}>{t('addPlayer')}</Text>
    </Pressable>
  );
}

function LinkRow({ label, icon, first, onPress }: { label: string; icon?: ReactNode; first?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={({ pressed }) => [s.link, !first && { borderTopWidth: 1, borderTopColor: color.line }, pressed && { opacity: 0.7 }]}>
      {icon}
      <Text style={[s.name, { flex: 1, fontFamily: font.textSemi }]} numberOfLines={1}>{label}</Text>
      <ChevronRightIcon color={color.muted} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: color.navy, paddingHorizontal: 4, paddingBottom: 14 },
  bar: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 2 },
  day: { flex: 1, minWidth: 0, fontFamily: font.textSemi, fontSize: 12, letterSpacing: 0.72, color: color.onNavyMuted },
  headBody: { paddingHorizontal: 12, gap: 8 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  time: { fontFamily: font.display, fontSize: 44, lineHeight: 46, color: color.white, fontVariant: ['tabular-nums'] },
  place: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.white, textTransform: 'uppercase', letterSpacing: 0.4 },
  headLine: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.onNavyMuted },
  askText: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  tileTitle: { fontFamily: font.textBold, fontSize: 16, lineHeight: 22, color: color.ink },
  fee: { fontFamily: font.display, fontSize: 24, lineHeight: 28, color: color.ink, fontVariant: ['tabular-nums'] },
  codeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  code: { fontFamily: font.display, fontSize: 20, lineHeight: 24, letterSpacing: 2, color: color.ink },
  feeState: { fontFamily: font.textMedium, fontSize: 13, lineHeight: 18, color: color.ink },
  totalLabel: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  total: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  shelf: { ...cardBox, paddingHorizontal: 16, paddingTop: 14 },
  shelfHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  count: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 22, color: color.muted, fontVariant: ['tabular-nums'] },
  card: { borderWidth: 1, borderColor: color.line, borderRadius: 8, paddingHorizontal: 12, marginBottom: 8 },
  cardHead: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  flightName: { fontFamily: font.display, fontSize: 16, lineHeight: 20, color: color.ink, letterSpacing: 0.32 },
  small: { fontFamily: font.textSemi, fontSize: 12, lineHeight: 16, color: color.muted, fontVariant: ['tabular-nums'] },
  player: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: color.line },
  name: { fontFamily: font.textBold, fontSize: 14, lineHeight: 20, color: color.ink },
  sub: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted },
  score: { fontFamily: font.display, fontSize: 18, lineHeight: 20, color: color.ink, fontVariant: ['tabular-nums'] },
  starSlot: { width: touch, height: touch },
  // The star and «⋯» side by side at a row's end, drawn out to the shelf's own edge so the name keeps its room.
  rowEnd: { flexDirection: 'row', alignItems: 'center', marginRight: -8 },
  centred: { alignItems: 'center', justifyContent: 'center' },
  shelfNote: { marginBottom: 10 },
  waitingNote: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  menuRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center' },
  menuDanger: { fontFamily: font.textSemi, fontSize: 15, lineHeight: 20, color: color.red },
  menuPlain: { fontFamily: font.textSemi, fontSize: 15, lineHeight: 20, color: color.ink },
  teeLine: { fontFamily: font.textSemi, fontSize: 13, lineHeight: 18, color: color.navyInk, marginTop: -8, paddingBottom: 8 },
  flightTools: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingTop: 2 },
  emptySeat: { width: 28, height: 28, borderRadius: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: color.dash },
  folded: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: 1, borderTopColor: color.line },
  foldedMain: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10 },
  scoreBtn: { height: 44, borderRadius: 6, borderWidth: 1, borderColor: color.navyInk, backgroundColor: color.tile, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' },
  scoreBtnText: { fontFamily: font.textBold, fontSize: 13, color: color.navyInk },
  addBtn: { height: 44, borderRadius: 6, borderWidth: 1, borderColor: color.field, backgroundColor: color.tile, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4 },
  addBtnText: { fontFamily: font.textSemi, fontSize: 13, color: color.ink },
  link: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10 },
  wxRow: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 8 },
  wxTemp: { fontFamily: font.display, fontSize: 20, lineHeight: 24, color: color.ink, fontVariant: ['tabular-nums'] },
  wxLine: { flexShrink: 1, fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
  wxAlert: { fontFamily: font.textSemi, color: color.red },
  wxFold: { gap: 10, paddingTop: 2, paddingBottom: 6 },
  wxTitle: { fontFamily: font.textSemi, fontSize: 14, lineHeight: 20, color: color.ink },
  wxFacts: { minHeight: 18, flexDirection: 'row', alignItems: 'center', gap: 14 },
  wxWarnings: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  wxFact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  wxFactText: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.ink },
  wxHours: { flexDirection: 'row', gap: 2 },
  wxHour: { flex: 1, height: 60, backgroundColor: color.cell, alignItems: 'center', justifyContent: 'center', gap: 1 },
  wxHourSmall: { fontFamily: font.text, fontSize: 11, lineHeight: 13, color: color.muted, fontVariant: ['tabular-nums'] },
  wxHourTemp: { fontFamily: font.display, fontSize: 16, lineHeight: 18, color: color.ink, fontVariant: ['tabular-nums'] },
  wxSource: { alignSelf: 'flex-start', paddingVertical: 8 },
  wxSourceText: { fontFamily: font.text, fontSize: 12, lineHeight: 16, color: color.muted, textDecorationLine: 'underline' },
  slow: { fontFamily: font.textMedium, fontSize: 12, lineHeight: 16, color: color.muted },
});
